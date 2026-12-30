import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { randomBytes, createHmac } from "node:crypto";
import { app } from "./app.js";
import { User, Code, env } from "./core.js";
export async function fixture() {
  const db = await MongoMemoryServer.create();
  env.JWT_SECRET = randomBytes(32).toString("hex");
  env.NODE_ENV = "development";
  delete env.SMTP_URL;
  env.ADMIN_EMAIL = "admin@example.org";
  await mongoose.connect(db.getUri());
  const server = app.listen(4175, "127.0.0.1");
  await User.create({
    email: "candidate@example.org",
    role: "seeker",
    confirmed: new Date(),
    p: {
      name: "Example Candidate",
      designation: "Engineer",
      city: "Pune",
      phone: "9876543210",
      mode: "Remote",
      skills: ["JavaScript"],
      other: [],
      history: [],
      certificates: [],
      min: 30000,
      max: 45000,
      exp: 3,
      visible: true,
      contact: true,
    },
  });
  return {
    async code(email) {
      await Code.updateOne(
        { email },
        {
          hash: createHmac("sha256", env.JWT_SECRET)
            .update(email + ":123456")
            .digest("hex"),
        },
      );
    },
    async stop() {
      server.close();
      await mongoose.disconnect();
      await db.stop();
    },
  };
}
const instance = await fixture();
process.send("ready");
process.on("message", async (email) => {
  if (email) await instance.code(email);
  else await instance.stop();
  process.send("done");
  if (!email) process.disconnect();
});
process.on("disconnect", () => process.exit());
