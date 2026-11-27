const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const env = require("../config/env");

async function cleanup() {
  console.log("Connecting to MongoDB Atlas...");
  await mongoose.connect(env.mongoUri);
  const db = mongoose.connection.db;

  const d7 = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const d1 = new Date(Date.now() - 1 * 24 * 3600 * 1000);

  // 1. Delete sent/completed WhatsApp jobs older than 1 day
  const resWj = await db.collection("whatsappjobs").deleteMany({
    status: "sent",
    createdAt: { $lt: d1 },
  });
  console.log(`Deleted ${resWj.deletedCount} old sent WhatsApp jobs.`);

  // 2. Delete events older than 7 days
  const resEv = await db.collection("events").deleteMany({
    createdAt: { $lt: d7 },
  });
  console.log(`Deleted ${resEv.deletedCount} events older than 7 days.`);

  // 3. Delete updates older than 7 days
  const resUp = await db.collection("updates").deleteMany({
    createdAt: { $lt: d7 },
  });
  console.log(`Deleted ${resUp.deletedCount} updates older than 7 days.`);

  console.log("\nRe-checking collection storage after cleanup:");
  const collections = ["whatsappjobs", "events", "updates"];
  for (const name of collections) {
    try {
      const stats = await db.command({ collStats: name });
      const sizeMb = ((stats.size || 0) / (1024 * 1024)).toFixed(2);
      const storageMb = ((stats.storageSize || 0) / (1024 * 1024)).toFixed(2);
      console.log(` - ${name}: count=${stats.count}, dataSize=${sizeMb} MB, storageSize=${storageMb} MB`);
    } catch (e) {
      console.log(` - ${name}: ${e.message}`);
    }
  }

  await mongoose.disconnect();
  console.log("\nCleanup finished successfully!");
}

cleanup().catch(console.error);

