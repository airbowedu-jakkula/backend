const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const env = require("../config/env");
const WhatsAppJob = require("../models/WhatsAppJob");
const Event = require("../models/Event");

async function checkH1B() {
  await mongoose.connect(env.mongoUri);
  console.log("Connected to MongoDB.");
  console.log("Configured H1B/H4 WhatsApp Group ID:", env.whatsapp.groups["H1B/H4"]);

  const jobs = await WhatsAppJob.find({
    $or: [{ group: "H1B/H4" }, { category: { $regex: /h1/i } }],
  })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  console.log(`\n=== Recent H1B/H4 WhatsApp Jobs (${jobs.length}) ===`);
  for (const j of jobs) {
    console.log({
      id: j._id,
      createdAt: j.createdAt ? j.createdAt.toISOString() : "N/A",
      group: j.group,
      category: j.category,
      location: j.location,
      status: j.status,
      scheduledAt: j.scheduledAt ? j.scheduledAt.toISOString() : "N/A",
      attempts: j.attempts,
      lastError: j.lastError || "None",
      hasPhoto: Boolean(j.screenshotBase64),
    });
  }

  const events = await Event.find({
    $or: [{ group: "H1B/H4" }, { category: { $regex: /h1/i } }],
  })
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();

  console.log(`\n=== Recent H1B/H4 Portal Events Detected (${events.length}) ===`);
  for (const e of events) {
    console.log({
      createdAt: e.createdAt ? e.createdAt.toISOString() : "N/A",
      category: e.category,
      group: e.group,
      location: e.location,
      available: e.available,
      earliestDate: e.earliestDate,
      slots: e.slots,
      hasScreenshot: Boolean(e.screenshot),
    });
  }

  await mongoose.disconnect();
}

checkH1B().catch(console.error);

