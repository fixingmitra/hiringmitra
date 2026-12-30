import {
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { User, audit, check, env, sign } from "./core.js";

const derive = promisify(scrypt);
const password = z.string().min(15).max(128);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
export const otpEnabled = () => env.OTP_ENABLED === "true";

export async function hashPassword(value) {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(password.parse(value), salt, 64, options);
  return salt + ":" + key.toString("hex");
}
async function matches(value, encoded) {
  const [salt, hex] = encoded.split(":");
  const key = await derive(value, salt, 64, options);
  return timingSafeEqual(key, Buffer.from(hex, "hex"));
}
const digest = (value) => createHash("sha256").update(value).digest();
export async function passwordLogin(email, body, res) {
  const value = password.parse(body.password);
  const sid = randomUUID();
  let user = await User.findOne({ email }).select("+passwordHash");
  const admin = env.ADMIN_EMAIL?.trim().toLowerCase() === email;
  const invalid =
    "Invalid email or password. If your account only used codes, contact support.";
  if (admin || user?.role === "admin") {
    check(
      admin &&
        (!user || user.role === "admin") &&
        env.ADMIN_PASSWORD?.length >= 15 &&
        timingSafeEqual(digest(value), digest(env.ADMIN_PASSWORD)),
      invalid,
      401,
    );
    user = await User.findOneAndUpdate(
      { email, role: "admin" },
      { sid },
      { upsert: true, returnDocument: "after" },
    );
  } else if (user) {
    check(
      user.passwordHash && (await matches(value, user.passwordHash)),
      invalid,
      401,
    );
    user = check(
      await User.findOneAndUpdate(
        { _id: user._id, passwordHash: user.passwordHash },
        { sid },
        { returnDocument: "after" },
      ),
      invalid,
      401,
    );
  } else {
    const role = z.enum(["seeker", "recruiter"]).optional().parse(body.role);
    if (!role) return res.json({ choose: true });
    // Insert only. A competing signup cannot replace an existing credential.
    user = await User.create({
      email,
      role,
      sid,
      passwordHash: await hashPassword(value),
      emailVerified: false,
    });
  }
  await audit(user, "login");
  res.json({ token: sign({ sub: user.id, sid }) });
}
