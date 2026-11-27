const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const env = require("../config/env");

async function check() {
  await mongoose.connect(env.mongoUri);
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  console.log("Collections in database:");
  for (const c of collections) {
    const coll = db.collection(c.name);
    const count = await coll.countDocuments();
    let stats = {};
    try {
      stats = await db.command({ collStats: c.name });
    } catch (e) {
      stats = { error: e.message };
    }
    const sizeMb = ((stats.size || 0) / (1024 * 1024)).toFixed(2);
    const storageMb = ((stats.storageSize || 0) / (1024 * 1024)).toFixed(2);
    console.log(` - ${c.name}: ${count} docs, data: ${sizeMb} MB, storage: ${storageMb} MB`);
  }
  await mongoose.disconnect();
}
check().catch(console.error);

