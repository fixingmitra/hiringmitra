import mongoose from "mongoose";
import { z } from "zod";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import nodemailer from "nodemailer";
export const env = process.env,
  day = 86400000,
  slots = Math.min(50, Number(env.MAX_SLOTS || 50)),
  limit = Math.min(20, Number(env.MAX_EXPORT || 20));
export function check(value, message = "Access denied", status = 403) {
  if (!value) throw Object.assign(new Error(message), { status, public: true });
  return value;
}
export function throttle(n, minutes = 10, user = false) {
  return rateLimit({
    limit: n,
    windowMs: minutes * 60000,
    ...(user ? { keyGenerator: (r) => String(r.user._id) } : {}),
    message: { error: "Too many requests. Try later." },
  });
}
const model = (name, fields, indexes = []) => {
  const schema = new mongoose.Schema(fields, {
    timestamps: true,
    versionKey: false,
  });
  for (const index of indexes) schema.index(index);
  if (name === "Live")
    schema.index(
      { owner: 1, current: 1 },
      { unique: true, partialFilterExpression: { current: true } },
    );
  return mongoose.model(name, schema);
};
export const User = model(
  "User",
  {
    email: { type: String, unique: true },
    passwordHash: { type: String, select: false },
    emailVerified: Boolean,
    role: String,
    sid: String,
    p: Object,
    confirmed: Date,
    reminded: Boolean,
    hidden: Boolean,
    suspended: Boolean,
    saved: [String],
    blocked: [String],
    resume: String,
    video: String,
  },
  [{ role: 1, "p.visible": 1, confirmed: -1 }, { blocked: 1 }],
);
export const Code = model("Code", {
  email: { type: String, unique: true },
  hash: String,
  attempts: Number,
  expires: { type: Date, expires: 0 },
});
export const Event = model(
  "Event",
  {
    actor: String,
    subject: String,
    action: String,
    info: Object,
    key: { type: String, unique: true, sparse: true },
    createdAt: { type: Date, expires: 180 * 86400 },
  },
  [
    { actor: 1, action: 1 },
    { subject: 1, action: 1 },
  ],
);
export const Live = model(
  "Live",
  {
    owner: String,
    current: Boolean,
    p: Object,
    until: Date,
    state: String,
    used: [String],
    purge: { type: Date, expires: 0 },
  },
  [{ state: 1, until: 1 }, { owner: 1 }],
);
export const Promo = model(
  "Promo",
  {
    owner: String,
    channel: String,
    evidence: String,
    fingerprint: { type: String, unique: true },
    state: String,
    reason: String,
    reviewer: String,
    expires: { type: Date, expires: 0 },
    files: [String],
  },
  [{ owner: 1, state: 1 }],
);
export const Inquiry = model(
  "Inquiry",
  {
    name: String,
    email: String,
    message: String,
    handled: Boolean,
    expires: { type: Date, expires: 0 },
  },
  [{ createdAt: -1 }],
);
export const Report = model("Report", {
  actor: String,
  subject: String,
  reason: String,
  resolution: String,
  expires: { type: Date, expires: 0 },
});
export const Tag = model("Tag", { kind: String, value: String });
export const Asset = model("Asset", {
  owner: String,
  ext: String,
  parts: [Buffer],
  expires: { type: Date, expires: 0 },
});
export const id = z.string().regex(/^[0-9a-f]{24}$/),
  str = z.string().trim().min(1).max(100),
  note = z.string().trim().max(2000),
  phone = z.string().regex(/^\+?[0-9]{8,15}$/),
  num = z.number().nonnegative().max(1e8);
const common = {
  name: str,
  phone,
  city: str,
  designation: str,
  mode: z.enum(["Remote", "On-site", "Hybrid", "Freelance"]),
};
const bounds = { min: num.int(), max: num.int() };
const accepted = z.literal(true);
export const seeker = z
  .object({
    ...common,
    ...bounds,
    terms: accepted,
    exp: num.max(80),
    skills: z.array(str).min(1).max(5),
    other: z.array(str).max(2),
    bio: note,
    education: note,
    history: z
      .array(
        z.object({ title: str, company: str, period: str, highlights: note }),
      )
      .max(20),
    certificates: z
      .array(
        z.object({ name: str, issuer: str, year: z.string().regex(/^\d{4}$/) }),
      )
      .max(20),
    visible: z.boolean(),
    contact: z.boolean(),
    share: z.boolean(),
    intro: z.boolean(),
    negotiable: z.boolean(),
  })
  .refine((p) => p.min <= p.max, "Check salary range");
export const recruiter = z.object({
  ...common,
  company: str,
  size: str,
  website: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]),
  terms: accepted,
});
export const session = z
  .object({
    ...common,
    ...bounds,
    company: str,
    skills: z.array(str).max(5),
    from: num.max(80),
    to: num.max(80),
    cap: num.int().min(1).max(slots),
    consent: accepted,
  })
  .refine(
    (p) => p.min <= p.max && p.from <= p.to,
    "Check salary and experience ranges",
  );
export const norm = (s) => s.trim().replace(/\s+/g, " ").toLowerCase();
export function matches(p, s) {
  return (
    [p.designation, ...p.other].map(norm).includes(norm(s.designation)) &&
    p.exp >= s.from &&
    p.exp <= s.to &&
    p.max >= s.min &&
    p.min <= s.max &&
    p.mode === s.mode &&
    (["Remote", "Freelance"].includes(s.mode) ||
      norm(p.city) === norm(s.city)) &&
    s.skills.every((k) => p.skills.map(norm).includes(norm(k)))
  );
}
export const active = (u) => ({
  role: "seeker",
  suspended: { $ne: true },
  hidden: { $ne: true },
  confirmed: { $gt: new Date(Date.now() - 7 * day) },
  "p.visible": true,
  ...(u ? { blocked: { $ne: String(u._id) }, _id: { $nin: u.blocked } } : {}),
});
export const eligible = (u, target) =>
  User.findOne({ $and: [active(u), { _id: id.parse(target) }] });
export function disclose(u) {
  const { phone, terms, share, intro, ...p } = u.p;
  return {
    id: u._id,
    ...p,
    confirmed: u.confirmed,
    resume: !!(share && u.resume),
    video: !!(intro && u.video),
  };
}
export const audit = (u, action, subject = "", info = {}) =>
  Event.create({ actor: u ? String(u._id) : "", action, subject, info });
export const sign = (data, expiresIn = "8h") =>
  jwt.sign(data, env.JWT_SECRET, { expiresIn });
export function verify(token) {
  try {
    return jwt.verify(token, env.JWT_SECRET);
  } catch {
    check(false, "Sign in again", 401);
  }
}
export const allow =
  (...roles) =>
  ({ user: u }, res, next) => {
    check(u, "Please log in", 401);
    check(
      roles.includes(u.role) &&
        (!u.suspended || u.role === "admin") &&
        (u.role === "admin" || u.p),
    );
    next();
  };
export const R = allow("recruiter"),
  S = allow("seeker"),
  A = allow("admin");
export async function mail(to, subject, text) {
  if (!env.SMTP_URL && env.NODE_ENV === "development")
    return console.log(to, text);
  await nodemailer.createTransport(env.SMTP_URL).sendMail({
    from: env.MAIL_FROM,
    to,
    subject: "Hiring Mitra · " + subject,
    text,
  });
}
export async function erase(u) {
  const owner = String(u._id);
  await User.deleteOne({ _id: owner });
  await Promise.all([Asset, Promo, Live].map((m) => m.deleteMany({ owner })));
  await Code.deleteMany({ email: u.email });
}
