const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const WhatsAppJob = require("../models/WhatsAppJob");

async function check() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("=== WHATSAPP QUEUE & WORKER STATUS ===");

  const [pending, sending, sent, failed] = await Promise.all([
    WhatsAppJob.countDocuments({ status: "pending" }),
    WhatsAppJob.countDocuments({ status: "sending" }),
    WhatsAppJob.countDocuments({ status: "sent" }),
    WhatsAppJob.countDocuments({ status: "failed" }),
  ]);

  console.log(`\nJob Status Overview:`);
  console.log(`  • Pending:  ${pending}`);
  console.log(`  • Sending:  ${sending}`);
  console.log(`  • Sent:     ${sent}`);
  console.log(`  • Failed:   ${failed}`);

  const recent = await WhatsAppJob.find().sort({ updatedAt: -1, createdAt: -1 }).limit(10).lean();
  console.log(`\nMost Recent 10 WhatsApp Jobs:`);
  for (const j of recent) {
    const time = j.updatedAt || j.createdAt;
    const timeStr = time
      ? new Date(time).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST"
      : "N/A";
    const loc = j.location || "N/A";
    const err = j.lastError ? ` (Error: ${j.lastError})` : "";
    console.log(`  [${j.status.toUpperCase()}] ${j.group} @ ${loc} — ${timeStr}${err}`);
  }

  // Check if there are any pending or stalled jobs
  const now = new Date();
  const stalled = await WhatsAppJob.find({
    status: "pending",
    scheduledAt: { $lte: new Date(now.getTime() - 15 * 60 * 1000) },
  }).countDocuments();

  if (stalled > 0) {
    console.log(`\n⚠️ Note: ${stalled} pending jobs have been waiting > 15 minutes. The worker might be offline or polling another backend.`);
  } else {
    console.log(`\n✔ No stalled jobs found in the queue.`);
  }

  await mongoose.disconnect();
}

check().catch(console.error);

