import express from "express";
import cors from "cors";
import helmet from "helmet";
import { randomInt, randomUUID, createHmac } from "node:crypto";
import { z } from "zod";
import mongoose from "mongoose";
import {
  User,
  Code,
  Event,
  Inquiry,
  Report,
  Promo,
  Tag,
  Live,
  env,
  day,
  check,
  mail,
  verify,
  sign,
  allow,
  A,
  R,
  S,
  id,
  str,
  note,
  seeker,
  recruiter,
  active,
  eligible,
  disclose,
  audit,
  throttle,
  erase,
  slots,
  limit,
} from "./core.js";
import { otpEnabled, passwordLogin, hashPassword } from "./password.js";
import hiring from "./hiring.js";
import files from "./files.js";
export const app = express();
app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);
app.use(
  helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }),
  cors({
    origin:
      env.NODE_ENV === "development"
        ? [
            env.CLIENT_URL,
            "http://localhost:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5173",
            "http://127.0.0.1:5174",
          ].filter(Boolean)
        : env.CLIENT_URL,
    exposedHeaders: ["Content-Disposition", "X-Omitted"],
  }),
  express.json({ limit: "48kb" }),
);
app.get("/health", (r, res) =>
  res.sendStatus(mongoose.connection.readyState === 1 ? 200 : 503),
);
app.use(throttle(300, 5), async (r, res, next) => {
  res.set("Cache-Control", "no-store");
  r.body ??= {};
  const token = r.get("authorization");
  if (token) {
    const { sub, sid } = verify(token.replace(/^Bearer /, ""));
    check(sub && sid, "Invalid session", 401);
    r.user = check(
      await User.findOne({ _id: sub, sid }),
      "Session expired",
      401,
    );
  }
  next();
});
const email = z.string().trim().toLowerCase().email().max(254);
const digest = (e, c) =>
  createHmac("sha256", env.JWT_SECRET)
    .update(e + ":" + c)
    .digest("hex");
app.post("/auth/code", throttle(8), async (r, res) => {
  check(otpEnabled(), "Email codes are temporarily disabled", 403);
  const e = email.parse(r.body.email),
    c = String(randomInt(100000, 1000000));
  check(
    !(await Code.exists({
      email: e,
      updatedAt: { $gt: new Date(Date.now() - 45000) },
    })),
    "Wait 45 seconds before requesting another code",
    429,
  );
  await Code.findOneAndUpdate(
    { email: e },
    { hash: digest(e, c), attempts: 0, expires: new Date(Date.now() + 600000) },
    { upsert: true },
  );
  await mail(
    e,
    "Sign in",
    "Your single-use code is " + c + ". It expires in 10 minutes.",
  );
  res.json({});
});
app.post("/auth/login", throttle(20), async (r, res) => {
  const e = email.parse(r.body.email);
  if (!otpEnabled()) return passwordLogin(e, r.body, res);
  const hash = digest(
    e,
    z
      .string()
      .regex(/^\d{6}$/)
      .parse(r.body.code),
  );
  const code = await Code.findOneAndUpdate(
    { email: e, expires: { $gt: new Date() }, attempts: { $lt: 5 } },
    { $inc: { attempts: 1 } },
  );
  check(code && code.hash === hash, "Invalid or expired code", 400);
  let u = await User.findOne({ email: e });
  const role =
    u?.role ||
    (env.ADMIN_EMAIL?.toLowerCase() === e
      ? "admin"
      : z.enum(["seeker", "recruiter"]).optional().parse(r.body.role));
  if (!role) return res.json({ choose: true });
  check(
    await Code.findOneAndDelete({ _id: code._id, hash }),
    "Request another code",
    400,
  );
  const sid = randomUUID();
  u = await User.findOneAndUpdate(
    { email: e },
    {
      $set: { sid, emailVerified: true },
      $unset: { passwordHash: 1 },
      $setOnInsert: { role },
    },
    { upsert: true, returnDocument: "after" },
  );
  await audit(u, "login");
  res.json({ token: sign({ sub: String(u._id), sid }) });
});
const signed = (r, res, next) => {
  check(r.user, "Log in first", 401);
  next();
};
app.post(
  "/auth/set-password",
  signed,
  throttle(5, 60, true),
  async ({ user, body }, res) => {
    check(!otpEnabled() && user.role !== "admin" && !user.suspended);
    const passwordHash = await hashPassword(body.password);
    check(
      await User.findOneAndUpdate(
        { _id: user._id, sid: user.sid, passwordHash: { $exists: false } },
        { passwordHash },
      ),
      "Password already configured",
      409,
    );
    await audit(user, "password-set");
    res.json({});
  },
);
app.post("/auth/logout", signed, async ({ user: u }, res) => {
  await User.updateOne({ _id: u._id }, { $unset: { sid: 1 } });
  res.json({});
});
app.get("/me", async ({ user: u }, res) => {
  const tags = await Tag.find().sort("value").limit(500);
  const data = { tags, slots, limit, otpEnabled: otpEnabled() };
  if (!u) return res.json(data);
  const owner = String(u._id);
  const { sid, passwordHash, ...me } = u.toObject();
  if (!otpEnabled() && u.role !== "admin")
    data.needsPassword = !!(await User.exists({
      _id: u._id,
      passwordHash: { $exists: false },
    }));
  if (me.video) me.video = true;
  if (me.resume) me.resume = true;
  const events = await Event.find({
    $or: [{ subject: owner }, { actor: owner }],
    action: { $in: ["contact", "download", "unlock", "view", "bulkDownload"] },
  })
    .sort("-createdAt")
    .limit(100);
  const stats = await Event.aggregate([
    {
      $match: {
        subject: owner,
        action: { $in: ["view", "contact", "download", "unlock"] },
      },
    },
    { $group: { _id: "$action", count: { $sum: 1 } } },
  ]);
  const reports = await Report.find({ actor: owner })
    .sort("-createdAt")
    .limit(30);
  const promos =
    u.role === "recruiter"
      ? await Promo.find({ owner, expires: { $gt: new Date() } })
          .sort("-createdAt")
          .limit(100)
      : [];
  res.json({ ...data, me, events, promos, reports, stats });
});
app.put("/me", signed, async ({ user: u, body }, res) => {
  check(!u.suspended && u.role !== "admin");
  const p = (u.role === "seeker" ? seeker : recruiter).parse(body);
  const changes = { p };
  if (p.visible && !u.p?.visible) {
    changes.confirmed = new Date();
    changes.reminded = false;
  }
  await User.updateOne({ _id: u._id }, changes);
  await audit(u, "profile", u._id, {
    visible: p.visible,
    contact: p.contact,
    share: p.share,
    intro: p.intro,
  });
  res.json({});
});
app.post("/confirm", S, async ({ user: u, body }, res) => {
  const visible = z.boolean().parse(body.visible);
  await User.updateOne(
    { _id: u._id },
    {
      "p.visible": visible,
      confirmed: visible ? new Date() : null,
      reminded: false,
    },
  );
  await audit(u, visible ? "confirmed" : "paused");
  res.json({});
});
app.delete("/me", signed, async ({ user: u }, res) => {
  await erase(u);
  await audit(u, "deleted");
  res.json({});
});
const regex = (s, exact = false) =>
  new RegExp(
    (exact ? "^" : "") +
      str.parse(s).replace(/[.*+?^$()|[\]\\]/g, "\\$&") +
      (exact ? "$" : ""),
    "i",
  );
app.get("/candidates", async ({ query: q, user: u }, res) => {
  const base = active(u),
    where = {};
  if (q.q)
    where.$or = ["name", "designation", "other", "skills", "city"].map((k) => ({
      ["p." + k]: regex(q.q),
    }));
  if (q.role)
    where.$and = [
      {
        $or: [
          { "p.designation": regex(q.role, true) },
          { "p.other": regex(q.role, true) },
        ],
      },
    ];
  if (q.city) where["p.city"] = regex(q.city, true);
  if (q.mode) where["p.mode"] = str.parse(q.mode);
  if (q.budget)
    where["p.min"] = { $lte: z.coerce.number().nonnegative().parse(q.budget) };
  if (q.exp)
    where["p.exp"] = new Map([
      ["0–1", { $lte: 1 }],
      ["1–3", { $gte: 1, $lte: 3 }],
      ["3+", { $gte: 3 }],
    ]).get(str.parse(q.exp));
  if (q.ids) where._id = { $in: z.array(id).max(200).parse(strIds(q.ids)) };
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(10000)
    .parse(q.page || 1);
  const sort =
    q.sort === "Salary"
      ? { "p.min": 1 }
      : q.sort === "Experience"
        ? { "p.exp": -1 }
        : { confirmed: -1 };
  const match = { $and: [base, where] };
  const [rows, total, cities, roles, other] = await Promise.all([
    User.find(match)
      .select("p confirmed resume video")
      .sort({ ...sort, _id: 1 })
      .skip((page - 1) * 12)
      .limit(12)
      .lean(),
    User.countDocuments(match),
    ...["city", "designation", "other"].map((k) =>
      User.distinct("p." + k, base),
    ),
  ]);
  await audit(u, "search");
  const available = q.ids
    ? new Set(
        (await User.distinct("_id", { $and: [base, { _id: where._id }] })).map(
          String,
        ),
      )
    : null;
  res.json({
    unavailable: available
      ? where._id.$in.filter((k) => !available.has(k))
      : [],
    items: rows.map(disclose),
    total,
    cities,
    roles: [...new Set([...roles, ...other])].sort(),
  });
});
function strIds(v) {
  return z.string().parse(v).split(",");
}
app.get("/candidates/:id", async ({ user: u, params }, res) => {
  const c = check(await eligible(u, params.id), "Profile unavailable", 404);
  await audit(u, "view", c._id);
  res.json(disclose(c));
});
app.post("/save/:id", R, async ({ user: u, params }, res) => {
  const target = id.parse(params.id),
    remove = u.saved.includes(target);
  if (!remove)
    check(
      (await eligible(u, target)) && u.saved.length < 200,
      "Unavailable or shortlist full",
    );
  await User.updateOne(
    { _id: u._id },
    { [remove ? "$pull" : "$addToSet"]: { saved: target } },
  );
  res.json({});
});
app.post(
  "/contact/:id",
  R,
  throttle(30, 60, true),
  async ({ user: u, params }, res) => {
    const c = await eligible(u, params.id);
    check(c?.p.contact, "Contact unavailable");
    await Event.updateOne(
      { key: "contact:" + u._id + ":" + c._id },
      {
        $setOnInsert: {
          actor: String(u._id),
          subject: params.id,
          action: "contact",
          info: { company: u.p.company },
        },
      },
      { upsert: true },
    );
    res.json({ phone: c.p.phone });
  },
);
app.post(
  "/reports",
  signed,
  throttle(12, 60, true),
  async ({ user: u, body }, res) => {
    const subject = id.parse(body.subject),
      actor = String(u._id);
    const reason = note.min(3).parse(body.reason);
    if (subject !== actor && body.block === true)
      await User.updateOne({ _id: u._id }, { $addToSet: { blocked: subject } });
    await Report.create({
      actor,
      subject,
      reason,
      expires: new Date(Date.now() + 180 * day),
    });
    await audit(u, "report", subject);
    res.json({});
  },
);
app.delete("/blocks/:id", signed, async ({ user: u, params }, res) => {
  await User.updateOne(
    { _id: u._id },
    { $pull: { blocked: id.parse(params.id) } },
  );
  res.json({});
});
app.use(hiring, files);
app.post("/inquiries", throttle(5, 60), async ({ body }, res) => {
  const input = z
    .object({ name: str, email, message: note.min(10) })
    .parse(body);
  await Inquiry.create({
    ...input,
    handled: false,
    expires: new Date(Date.now() + 90 * day),
  });
  res.status(201).json({ received: true });
});
app.get("/admin", A, async ({ query: q }, res) => {
  const filter = q.q
    ? {
        $or: [
          { email: regex(q.q) },
          { "p.name": regex(q.q) },
          ...(id.safeParse(q.q).success ? [{ _id: q.q }] : []),
        ],
      }
    : {};
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .parse(q.page || 1);
  const list = (query) =>
    query
      .sort("-createdAt")
      .skip((page - 1) * 50)
      .limit(50);
  const [users, inbox, reports, promos, sessions, events, metrics] =
    await Promise.all([
      list(User.find(filter).select("email role p.name suspended hidden")),
      list(Inquiry.find()),
      list(Report.find()),
      list(Promo.find()),
      list(Live.find().select("-p.phone").lean()).then((rows) =>
        rows.map(({ used, ...row }) => ({ ...row, count: used.length })),
      ),
      list(Event.find()),
      Event.aggregate([{ $group: { _id: "$action", count: { $sum: 1 } } }]),
    ]);
  const [online, recruiters, profiles] = await Promise.all([
    User.countDocuments(active()),
    User.countDocuments({ role: "recruiter" }),
    User.countDocuments({ p: { $exists: true } }),
  ]);
  metrics.unshift(
    { _id: "Active seekers", count: online },
    { _id: "Recruiter accounts", count: recruiters },
    { _id: "Completed profiles", count: profiles },
  );
  res.json({ users, inbox, reports, promos, sessions, events, metrics });
});
app.post("/admin", A, async ({ user: u, body: b }, res) => {
  const action = str.parse(b.action),
    target = b.target ? id.parse(b.target) : undefined;
  const reason = note.parse(b.reason || "");
  let result;
  if (action === "add") {
    result = await Tag.create({
      kind: z.enum(["city", "designation", "skills"]).parse(b.kind),
      value: str.parse(b.value),
    });
  } else {
    check(target);
    if (["suspend", "restore", "hide", "show", "delete"].includes(action)) {
      const person = check(
        await User.findOne({ _id: target, role: { $ne: "admin" } }),
      );
      if (action === "delete") {
        await erase(person);
        result = true;
      } else
        result = await User.findByIdAndUpdate(
          target,
          ["hide", "show"].includes(action)
            ? { hidden: action === "hide" }
            : { suspended: action === "suspend" },
        );
    }
    if (action === "handled")
      result = await Inquiry.findByIdAndUpdate(target, { handled: true });
    if (action === "resolve")
      result = await Report.findByIdAndUpdate(target, {
        resolution: note.min(1).parse(reason),
      });
    if (action === "remove") result = await Tag.findByIdAndDelete(target);
    if (action === "close")
      result = await Live.findByIdAndUpdate(target, {
        $set: { state: "closed" },
        $unset: { current: 1 },
      });
    if (["approved", "rejected", "revoked"].includes(action))
      result = await Promo.findOneAndUpdate(
        { _id: target, state: action === "revoked" ? "approved" : "pending" },
        {
          state: action,
          reason: note.min(1).parse(reason),
          reviewer: String(u._id),
        },
      );
  }
  check(result, "Record unavailable or already updated", 409);
  await audit(u, action, target || result._id, { reason });
  res.json({});
});
app.use((err, r, res, next) => {
  if (err instanceof z.ZodError)
    return res.status(400).json({
      error: err.issues
        .map((i) => i.path.join(".") + " " + i.message)
        .join(", "),
    });
  if (err.code === 11000)
    return res.status(409).json({ error: "Duplicate submission" });
  if (!err.public) console.error(err.name, err.code);
  res.status(err.status || (err.name === "MulterError" ? 400 : 500)).json({
    error: err.public
      ? err.message
      : "Request failed. Check your input or try again later.",
  });
});
