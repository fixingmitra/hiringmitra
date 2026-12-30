import { Router } from "express";
import { createHash } from "node:crypto";
import { z } from "zod";
import {
  User,
  Live,
  Promo,
  R,
  S,
  day,
  session,
  check,
  id,
  note,
  active,
  matches,
  audit,
  norm,
  throttle,
} from "./core.js";
const router = Router();
export default router;
const open = () => ({ until: { $gt: new Date() }, state: "active" });
const companyFilter = (u) => ({
  role: "recruiter",
  suspended: { $ne: true },
  hidden: { $ne: true },
  blocked: { $ne: String(u._id) },
  _id: { $nin: u.blocked },
});
function present(l, owner = false) {
  const { phone, ...p } = l.p;
  return {
    id: l._id,
    owner: l.owner,
    p: owner ? l.p : p,
    until: l.until,
    state: l.until <= new Date() ? "expired" : l.state,
    left: l.p.cap - l.used.length,
  };
}
router.get("/live", async ({ user: u }, res) => {
  check(u?.p && !u.suspended);
  if (u.role === "recruiter")
    return res.json(
      (
        await Live.find({ owner: String(u._id) })
          .sort("-createdAt")
          .limit(50)
      ).map((l) => present(l, true)),
    );
  if (!(await User.exists({ $and: [active(), { _id: u._id }] })))
    return res.json([]);
  const rows = (
    await Live.find({
      ...open(),
      "p.mode": u.p.mode,
      "p.min": { $lte: u.p.max },
      "p.max": { $gte: u.p.min },
      "p.from": { $lte: u.p.exp },
      "p.to": { $gte: u.p.exp },
    }).lean()
  ).filter((l) => matches(u.p, l.p));
  const owners = new Set(
    (
      await User.find({
        $and: [companyFilter(u), { _id: { $in: rows.map((l) => l.owner) } }],
      }).distinct("_id")
    ).map(String),
  );
  res.json(rows.filter((l) => owners.has(l.owner)).map((l) => present(l)));
});
router.post(
  "/live",
  R,
  throttle(5, 1440, true),
  async ({ user: u, body }, res) => {
    check(!u.hidden);
    const p = session.parse(body),
      owner = String(u._id);
    check(
      !(await Live.exists({
        owner,
        until: { $gt: new Date() },
        state: { $in: ["active", "paused"] },
      })),
      "Close your current session first",
      409,
    );
    await Live.updateMany(
      { owner, until: { $lte: new Date() }, current: true },
      { $unset: { current: 1 } },
    );
    const row = await Live.create({
      owner,
      current: true,
      p,
      state: "active",
      until: new Date(Date.now() + day),
      purge: new Date(Date.now() + 31 * day),
    });
    await audit(u, "live", row._id);
    res.json({});
  },
);
router.patch("/live/:id", R, async ({ user: u, params, body }, res) => {
  const state = z.enum(["active", "paused", "closed"]).parse(body.state);
  check(
    await Live.findOneAndUpdate(
      {
        _id: id.parse(params.id),
        owner: String(u._id),
        until: { $gt: new Date() },
        state: { $in: ["active", "paused"] },
      },
      state === "closed"
        ? { $set: { state }, $unset: { current: 1 } }
        : { state },
    ),
    "Session unavailable",
  );
  await audit(u, state, params.id);
  res.json({});
});
router.post(
  "/live/:id/unlock",
  S,
  throttle(25, 60, true),
  async ({ user: u, params }, res) => {
    const key = String(u._id),
      query = { ...open(), _id: id.parse(params.id) };
    const l = await Live.findOne(query);
    check(
      l &&
        (await User.exists({ $and: [active(), { _id: key }] })) &&
        matches(u.p, l.p) &&
        (await User.exists({ $and: [companyFilter(u), { _id: l.owner }] })),
      "Session unavailable",
    );
    // Evaluate membership and quota in a single document write.
    const row = await Live.findOneAndUpdate(
      { ...query, $expr: { $lt: [{ $size: "$used" }, "$p.cap"] } },
      [
        { $set: { used: { $setUnion: ["$used", [key]] } } },
        {
          $set: {
            current: {
              $cond: [
                { $gte: [{ $size: "$used" }, "$p.cap"] },
                "$$REMOVE",
                true,
              ],
            },
            state: {
              $cond: [
                { $gte: [{ $size: "$used" }, "$p.cap"] },
                "full",
                "active",
              ],
            },
          },
        },
      ],
      { updatePipeline: true },
    );
    check(row, "Session full or closed", 409);
    if (!row.used.includes(key))
      await audit(u, "unlock", l.owner, { session: params.id });
    res.json({ phone: l.p.phone });
  },
);
router.post(
  "/promotions",
  R,
  throttle(8, 1440, true),
  async ({ user: u, body }, res) => {
    const { channel, evidence } = z
      .object({
        channel: z.enum([
          "LinkedIn",
          "Company careers page",
          "WhatsApp community",
        ]),
        evidence: note.min(10),
        consent: z.literal(true),
      })
      .parse(body);
    const fingerprint = createHash("sha256")
      .update(norm(evidence))
      .digest("hex");
    const row = await Promo.create({
      owner: String(u._id),
      state: "pending",
      channel,
      evidence,
      fingerprint,
      expires: new Date(Date.now() + 90 * day),
    });
    await audit(u, "promotion", row._id);
    res.json({});
  },
);
router.delete("/promotions/:id", R, async ({ user: u, params }, res) => {
  check(
    await Promo.findOneAndUpdate(
      { _id: id.parse(params.id), owner: String(u._id), state: "pending" },
      { state: "withdrawn" },
    ),
  );
  await audit(u, "withdrawn", params.id);
  res.json({});
});
