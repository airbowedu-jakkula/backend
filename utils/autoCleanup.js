const Event = require("../models/Event");
const Update = require("../models/Update");
const WhatsAppJob = require("../models/WhatsAppJob");

/**
 * Automatically purges stale screenshot-heavy documents older than 7 days
 * and completed WhatsApp jobs older than 1 day to ensure MongoDB Atlas
 * stays well within free tier storage limits (512 MB).
 */
async function pruneOldRecords() {
  try {
    const d7 = new Date(Date.now() - 7 * 24 * 3600 * 1000);
    const d1 = new Date(Date.now() - 1 * 24 * 3600 * 1000);

    const wj = await WhatsAppJob.deleteMany({
      status: "sent",
      createdAt: { $lt: d1 },
    });

    const ev = await Event.deleteMany({
      createdAt: { $lt: d7 },
    });

    const up = await Update.deleteMany({
      createdAt: { $lt: d7 },
    });

    if (ev.deletedCount > 0 || up.deletedCount > 0 || wj.deletedCount > 0) {
      console.log(
        `[autoCleanup] Pruned ${ev.deletedCount} events, ${up.deletedCount} updates, and ${wj.deletedCount} sent WhatsApp jobs.`
      );
    }
  } catch (err) {
    console.error("[autoCleanup] Warning during storage pruning:", err.message);
  }
}

module.exports = { pruneOldRecords };

