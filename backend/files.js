import { Router } from "express";
import multer from "multer";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, extname } from "node:path";
import JSZip from "jszip";
import { z } from "zod";
import {
  User,
  Asset,
  Promo,
  env,
  day,
  id,
  eligible,
  check,
  S,
  R,
  limit,
  throttle,
  sign,
  verify,
  audit,
} from "./core.js";
const router = Router(),
  run = promisify(execFile),
  MB = 1024 * 1024;
export default router;
const upload = multer({ limits: { fileSize: 30 * MB, files: 1, fields: 0 } });
async function validate(buffer, ext, video) {
  const dir = await mkdtemp(join(tmpdir(), "mitra-")),
    path = join(dir, "upload." + ext);
  try {
    await writeFile(path, buffer, { mode: 0o600 });
    try {
      await run(
        env.CLAMSCAN || "clamscan",
        [
          "--no-summary",
          ...(env.CLAM_DB ? ["--database=" + env.CLAM_DB] : []),
          path,
        ],
        { timeout: 90000 },
      );
    } catch (e) {
      check(
        false,
        e.code === 1 ? "Unsafe file" : "Virus scanner unavailable",
        422,
      );
    }
    if (video) {
      check(
        ext === "mp4"
          ? buffer.subarray(4, 8).toString() === "ftyp"
          : buffer.subarray(0, 4).toString("hex") === "1a45dfa3",
        "Invalid video format",
        400,
      );
      const { stdout } = await run(
        env.FFPROBE || "ffprobe",
        [
          "-protocol_whitelist",
          "file",
          "-v",
          "error",
          "-show_entries",
          "format=duration,format_name:stream=codec_type",
          "-of",
          "json",
          path,
        ],
        { timeout: 10000 },
      );
      const { format, streams } = JSON.parse(stdout);
      check(
        format.format_name.split(",").includes(ext) &&
          streams.some((s) => s.codec_type === "video") &&
          format.duration >= 20 &&
          format.duration <= 30,
        "Use a 20–30 second MP4 or WebM",
        400,
      );
    } else {
      const valid =
        ext === "pdf"
          ? buffer.subarray(0, 5).toString() === "%PDF-"
          : ext === "doc"
            ? buffer.subarray(0, 8).toString("hex") === "d0cf11e0a1b11ae1"
            : ext === "docx"
              ? !!(await JSZip.loadAsync(buffer)).file("word/document.xml")
              : !buffer.includes(0) && !buffer.toString().includes("\uFFFD");
      check(valid, "Invalid résumé format", 400);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
const type = z.enum(["video", "resume"]);
router.put(
  "/media/:type",
  S,
  throttle(6, 60, true),
  upload.single("file"),
  async ({ params, user: u, file }, res) => {
    const field = type.parse(params.type),
      video = field === "video";
    check(
      file?.size && file.size <= (video ? 30 : 10) * MB,
      "Check file size",
      400,
    );
    const ext = extname(file.originalname).slice(1).toLowerCase();
    check(
      (video ? ["mp4", "webm"] : ["pdf", "txt", "doc", "docx"]).includes(ext),
      "Unsupported extension",
      400,
    );
    await validate(file.buffer, ext, video);
    const owner = String(u._id),
      expires = new Date(Date.now() + 365 * day);
    // Split large uploads below MongoDB's per-document limit.
    const chunks = [];
    for (let i = 0; i < file.size; i += 8 * MB)
      chunks.push({
        owner,
        ext,
        expires,
        parts: [file.buffer.subarray(i, i + 8 * MB)],
      });
    const assets = await Asset.insertMany(chunks);
    const old = await User.findByIdAndUpdate(owner, {
      [field]: assets.map((a) => a.id).join(","),
    });
    await discard(old, field);
    await audit(u, "upload", owner, { field, ext, bytes: file.size });
    res.json({});
  },
);
async function discard(u, key) {
  if (u?.[key])
    await Asset.deleteMany({
      owner: String(u._id),
      _id: { $in: u[key].split(",") },
    });
}
router.delete("/media/:type", S, async ({ params, user: u }, res) => {
  const field = type.parse(params.type);
  await discard(
    await User.findByIdAndUpdate(u._id, { $unset: { [field]: 1 } }),
    field,
  );
  res.json({});
});
async function read(c, key) {
  if (!c?.[key]) return;
  const ids = c[key].split(",");
  const chunks = await Asset.find({
    _id: { $in: ids },
    owner: String(c._id),
    expires: { $gt: new Date() },
  });
  if (chunks.length !== ids.length) return;
  return {
    ext: chunks[0].ext,
    data: Buffer.concat(
      ids.map((i) => chunks.find((a) => a.id === i).parts[0]),
    ),
  };
}
router.get(
  "/media/:type",
  S,
  throttle(10, 60, true),
  async ({ user, params }, res) => {
    const field = type.parse(params.type);
    const file = check(await read(user, field), "File unavailable", 404);
    res.attachment(field + "." + file.ext).send(file.data);
  },
);
router.get("/video/:id", throttle(80), async ({ params, user: u }, res) => {
  const c = await eligible(u, params.id);
  const file = check(
    c?.p.intro && (await read(c, "video")),
    "Video unavailable",
    404,
  );
  res.type("video/" + file.ext).send(file.data);
});
router.post("/resume/:id", R, async ({ user: u, params }, res) => {
  const c = await eligible(u, params.id);
  check(c?.p.share && c.resume, "Résumé unavailable");
  res.json({
    path:
      "/download/" +
      sign({ candidate: c.id, asset: c.resume, reader: u.id }, "60s"),
  });
});
router.get(
  "/download/:ticket",
  R,
  throttle(20, 60, true),
  async ({ params, user: u }, res) => {
    const t = verify(params.ticket);
    check(t.reader === u.id);
    const c = await eligible(u, t.candidate);
    const file = check(
      c?.p.share && c.resume === t.asset && (await read(c, "resume")),
      "Résumé unavailable",
    );
    await audit(u, "download", c.id);
    res.attachment("resume-" + c.id + "." + file.ext).send(file.data);
  },
);
let preparing = false;
router.post(
  "/bulk/:id",
  R,
  throttle(10, 60, true),
  async ({ user: u, body, params }, res) => {
    const ids = [...new Set(z.array(id).min(1).max(limit).parse(body.ids))];
    const query = {
      _id: id.parse(params.id),
      owner: u.id,
      state: "approved",
      expires: { $gt: new Date() },
    };
    check(await Promo.exists(query), "Approval required");
    check(!preparing, "Another export is in progress. Retry shortly.", 429);
    preparing = true;
    try {
      const zip = new JSZip(),
        files = [],
        omitted = [];
      for (const target of ids) {
        const c = await eligible(u, target);
        const file = c?.p.share && (await read(c, "resume"));
        if (!file) {
          omitted.push(target);
          continue;
        }
        zip.file(target + "." + file.ext, file.data);
        files.push({ target, asset: c.resume });
      }
      check(
        files.length,
        "No eligible files. Approval remains available.",
        409,
      );
      const data = await zip.generateAsync({ type: "nodebuffer" });
      for (const f of files) {
        const c = await eligible(u, f.target);
        check(
          c?.p.share && c.resume === f.asset,
          "Permissions changed. Retry export.",
          409,
        );
      }
      check(
        await Promo.findOneAndUpdate(query, {
          state: "used",
          files: files.map((f) => f.asset),
        }),
        "Approval no longer available",
        409,
      );
      try {
        await audit(u, "bulk", params.id, { files, omitted });
        await Promise.all(
          files.map((f) =>
            audit(u, "bulkDownload", f.target, { approval: params.id }),
          ),
        );
      } catch {
        console.error("Export audit failed for approval", params.id);
      }
      res
        .set("X-Omitted", omitted.join(","))
        .attachment("Hiring-Mitra.zip")
        .send(data);
    } finally {
      preparing = false;
    }
  },
);
