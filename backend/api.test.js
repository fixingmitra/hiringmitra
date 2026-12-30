import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { app } from "./app.js";
import { env, User, Code, Live, Asset, Promo, day, sign } from "./core.js";
import { createHmac } from "node:crypto";
env.JWT_SECRET = "test".repeat(12);
env.NODE_ENV = "development";
env.OTP_ENABLED = "true";
test("marketplace permissions and concurrency", async (t) => {
  const db = await MongoMemoryServer.create();
  t.after(async () => {
    await mongoose.disconnect();
    await db.stop();
  });
  await mongoose.connect(db.getUri());
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  const api = request(app),
    email = "pilot@example.org";
  await api.post("/auth/code").send({ email }).expect(200);
  await api.post("/auth/login").send({ email, code: "000000" }).expect(400);
  await Code.updateOne(
    { email },
    {
      hash: createHmac("sha256", env.JWT_SECRET)
        .update(email + ":123456")
        .digest("hex"),
    },
  );
  const login = async (role) =>
    (
      await api
        .post("/auth/login")
        .send({ email, code: "123456", role })
        .expect(200)
    ).body;
  assert.equal((await login()).choose, true);
  const token = (await login("seeker")).token;
  const a = await User.findOne({ email });
  const auth = (method, path, who) =>
    api[method](path).set(
      "Authorization",
      "Bearer " + (who === a ? token : sign({ sub: who.id, sid: who.sid })),
    );
  const common = {
    name: "Pilot",
    phone: "9876543210",
    city: "Delhi",
    designation: "Developer",
    mode: "Remote",
    terms: true,
  };
  const p = {
    ...common,
    exp: 2,
    skills: ["React"],
    other: ["Engineer"],
    min: 20000,
    max: 30000,
    bio: "",
    history: [],
    education: "",
    certificates: [],
    negotiable: false,
    visible: true,
    share: true,
    contact: true,
    intro: false,
  };
  await auth("put", "/me", a)
    .send({ ...p, min: 40000 })
    .expect(400);
  await auth("put", "/me", a).send(p).expect(200);
  const create = (role, email, p) =>
    User.create({ role, email, sid: "test", p, confirmed: new Date() });
  const r = await create("recruiter", "r@example.org", {
    ...common,
    company: "Studio",
  });
  const admin = await create("admin", "admin@example.org");
  const list = (
    await api.get("/candidates?role=engineer&q=react&budget=20000").expect(200)
  ).body;
  assert.equal(list.total, 1);
  assert(!JSON.stringify(list).includes(common.phone));
  assert.equal((await api.get("/candidates?budget=19999")).body.total, 0);
  const contact = "/contact/" + a.id;
  await api.post(contact).expect(401);
  await auth("post", contact, a).expect(403);
  await auth("post", contact, r).expect(200);
  await auth("post", "/save/" + a.id, r).expect(200);
  const b = await create("seeker", "b@example.org", p);
  await auth("post", "/live", r)
    .send({
      ...common,
      company: "Studio",
      designation: "Engineer",
      skills: ["REACT"],
      min: 30000,
      max: 40000,
      from: 1,
      to: 2,
      cap: 1,
      consent: true,
    })
    .expect(200);
  const sessions = (await auth("get", "/live", a).expect(200)).body;
  assert.equal(sessions.length, 1);
  assert(!sessions[0].p.phone);
  const unlock = "/live/" + sessions[0].id + "/unlock";
  const results = await Promise.all([a, b].map((u) => auth("post", unlock, u)));
  assert.equal(
    results.filter((r) => r.status === 200).length,
    1,
    JSON.stringify(results.map((r) => r.body)),
  );
  assert.equal((await Live.findOne()).used.length, 1);
  const file = await Asset.create({
    owner: a.id,
    ext: "txt",
    parts: [Buffer.from("File")],
    expires: new Date(Date.now() + day),
  });
  await User.updateOne({ _id: a.id }, { resume: file.id });
  await auth("get", "/media/resume", a).expect(200);
  await auth("get", "/media/resume", r).expect(403);
  const path = (await auth("post", "/resume/" + a.id, r).expect(200)).body.path;
  await auth("get", path, r).expect(200);
  await auth("post", "/promotions", r)
    .send({ channel: "LinkedIn", evidence: "Example evidence", consent: true })
    .expect(200);
  const promo = await Promo.findOne();
  const bulk = () =>
    auth("post", "/bulk/" + promo.id, r).send({ ids: [a.id, b.id] });
  await bulk().expect(403);
  await auth("post", "/admin", r).send({}).expect(403);
  await auth("post", "/admin", admin)
    .send({ action: "approved", target: promo.id, reason: "reviewed" })
    .expect(200);
  await bulk().expect(200).expect("X-Omitted", b.id);
  await bulk().expect(403);
  await auth("post", "/confirm", a).send({ visible: false }).expect(200);
  await auth("get", path, r).expect(403);
  await auth("post", contact, r).expect(403);
  await User.updateOne(
    { _id: b.id },
    { confirmed: new Date(Date.now() - 8 * day) },
  );
  assert.equal((await api.get("/candidates")).body.total, 0);
  await auth("post", "/confirm", a).send({ visible: true }).expect(200);
  await auth("put", "/me", a)
    .send({ ...p, share: false, contact: false })
    .expect(200);
  await auth("get", path, r).expect(403);
  await auth("post", contact, r).expect(403);
  await auth("put", "/media/resume", a)
    .attach("file", Buffer.from("bad format"), "file.exe")
    .expect(400);
  await auth("put", "/me", a).send(p).expect(200);
  await auth("post", "/reports", a)
    .send({ subject: r.id, reason: "unwanted calls", block: true })
    .expect(200);
  await auth("post", contact, r).expect(403);
  await auth("delete", "/blocks/" + r.id, a).expect(200);
  await auth("post", contact, r).expect(200);
  const adminAction = (action, target) =>
    auth("post", "/admin", admin).send({ action, target, reason: "reviewed" });
  await adminAction("suspend", r.id).expect(200);
  await auth("post", contact, r).expect(403);
  await adminAction("restore", r.id).expect(200);
  await adminAction("hide", a.id).expect(200);
  await api.get("/candidates/" + a.id).expect(404);
  await adminAction("show", a.id).expect(200);
  await api.get("/candidates/" + a.id).expect(200);
  const promotion = (evidence) =>
    auth("post", "/promotions", r).send({
      channel: "LinkedIn",
      evidence,
      consent: true,
    });
  await promotion("Example evidence").expect(409);
  await promotion("Alternative evidence").expect(200);
  const pending = await Promo.findOne({ state: "pending" });
  await adminAction("rejected", pending.id).expect(200);
  await adminAction("approved", pending.id).expect(409);
  await promotion("Revised promotion proof").expect(200);
  const revised = await Promo.findOne({ state: "pending" });
  await auth("delete", "/promotions/" + revised.id, r).expect(200);
  await adminAction("approved", revised.id).expect(409);
  await auth("delete", "/me", b).expect(200);
  assert.equal(await User.findById(b.id), null);
  await auth("post", "/auth/logout", a).expect(200);
  await auth("get", "/me", a).expect(401);
});

test("temporary password mode protects existing accounts and admin", async (t) => {
  env.OTP_ENABLED = "false";
  env.ADMIN_EMAIL = "owner@example.org";
  env.ADMIN_PASSWORD = "a separate test passphrase";
  const db = await MongoMemoryServer.create();
  t.after(async () => {
    await mongoose.disconnect();
    await db.stop();
  });
  await mongoose.connect(db.getUri());
  await User.init();
  const api = request(app);
  const email = "user@example.org",
    password = "a unique test passphrase";
  const login = (body) => api.post("/auth/login").send(body);
  await api.post("/auth/code").send({ email }).expect(403);
  await login({ email, code: "123456" }).expect(400);
  await login({ email, password, role: "admin" }).expect(400);
  const created = await login({ email, password, role: "seeker" }).expect(200);
  const me = await api
    .get("/me")
    .set("Authorization", "Bearer " + created.body.token)
    .expect(200);
  assert.equal(me.body.me.role, "seeker");
  assert.equal(me.body.otpEnabled, false);
  assert(!me.text.includes("passwordHash"));
  await login({
    email,
    password: "another test credential",
    role: "recruiter",
  }).expect(401);
  await login({ email, password }).expect(200);
  await login({ email: env.ADMIN_EMAIL, password, role: "recruiter" }).expect(
    401,
  );
  const admin = await login({
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  }).expect(200);
  await api
    .get("/admin")
    .set("Authorization", "Bearer " + admin.body.token)
    .expect(200);
  const old = await User.create({
    email: "legacy@example.org",
    role: "seeker",
    sid: "old",
  });
  await login({ email: old.email, password, role: "recruiter" }).expect(401);
  const set = () =>
    api
      .post("/auth/set-password")
      .set("Authorization", "Bearer " + sign({ sub: old.id, sid: "old" }))
      .send({ password });
  await set().expect(200);
  await set().expect(409);
  await login({ email: old.email, password }).expect(200);
});
