import mongoose from "mongoose";
import { otpEnabled } from "./password.js";
import { app } from "./app.js";
import { Asset, User, active, mail, env, day, check } from "./core.js";
check(
  Number.isInteger(Number(env.MAX_EXPORT || 20)) &&
    Number(env.MAX_EXPORT || 20) > 0 &&
    Number.isInteger(Number(env.MAX_SLOTS || 50)) &&
    Number(env.MAX_SLOTS || 50) > 0,
  "Invalid quota settings",
);
check(
  env.JWT_SECRET?.length >= 32 && env.CLIENT_URL && env.MONGODB_URI,
  "Configure backend environment",
);
check(
  env.NODE_ENV === "development" ||
    (env.CLIENT_URL.startsWith("https://") &&
      (!otpEnabled() || (env.MAIL_FROM && env.SMTP_URL))),
  "Configure SMTP and HTTPS",
);
await mongoose.connect(env.MONGODB_URI);
await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
app.listen(env.PORT || 4000, () => console.log("Hiring Mitra API ready"));
async function reminders() {
  for (const field of ["resume", "video"]) {
    const cursor = User.find({ [field]: { $exists: true } })
      .select(field)
      .cursor();
    for await (const u of cursor) {
      const ids = u[field].split(",");
      if (
        (await Asset.countDocuments({
          _id: { $in: ids },
          expires: { $gt: new Date() },
        })) !== ids.length
      )
        await User.updateOne(
          { _id: u._id, [field]: u[field] },
          { $unset: { [field]: 1 } },
        );
    }
  }
  if (!env.SMTP_URL || !env.MAIL_FROM) return;
  const rows = await User.find({
    emailVerified: { $ne: false },
    ...active(),
    reminded: { $ne: true },
    $and: [{ confirmed: { $lt: new Date(Date.now() - 6 * day) } }],
  }).limit(100);
  for (const row of rows) {
    try {
      await mail(
        row.email,
        "Availability expires soon",
        "Confirm your availability for another week at " + env.CLIENT_URL,
      );
      await User.updateOne(
        { _id: row._id, confirmed: row.confirmed },
        { reminded: true },
      );
    } catch {
      console.error("Reminder failed");
    }
  }
}
setInterval(
  () => reminders().catch(() => console.error("Reminder job failed")),
  3600000,
);
