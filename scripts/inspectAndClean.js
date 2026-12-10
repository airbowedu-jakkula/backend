const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const env = require("../config/env");

async function run() {
  await mongoose.connect(env.mongoUri);
  const db = mongoose.connection.db;

  const now = Date.now();
  const d3 = new Date(now - 3 * 24 * 3600 * 1000);
  const d7 = new Date(now - 7 * 24 * 3600 * 1000);
  const d14 = new Date(now - 14 * 24 * 3600 * 1000);

  const evOld7 = await db.collection("events").countDocuments({ createdAt: { $lt: d7 } });
  const upOld7 = await db.collection("updates").countDocuments({ createdAt: { $lt: d7 } });
  const wjOld3 = await db.collection("whatsappjobs").countDocuments({ createdAt: { $lt: d3 } });
  const wjDone = await db.collection("whatsappjobs").countDocuments({ status: "sent" });

  console.log(`Events older than 7 days: ${evOld7} (out of ${await db.collection("events").countDocuments()})`);
  console.log(`Updates older than 7 days: ${upOld7} (out of ${await db.collection("updates").countDocuments()})`);
  console.log(`WhatsApp jobs older than 3 days: ${wjOld3}`);
  console.log(`WhatsApp jobs already sent: ${wjDone}`);

  await mongoose.disconnect();
}

run().catch(console.error);

