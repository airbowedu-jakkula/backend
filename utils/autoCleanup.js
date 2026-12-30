const Event = require("../models/Event");
const Update = require("../models/Update");
const WhatsAppJob = require("../models/WhatsAppJob");
const { deleteFromDriveByUrl, extractDriveFileId } = require("./googleDrive");

/**
 * Automatically purges stale documents older than 7 days (plus any linked
 * Google Drive screenshots) and completed WhatsApp jobs older than 1 day to
 * keep MongoDB Atlas and Drive storage clean.
 */
async function pruneOldRecords() {
  try {
    const d7 = new Date(Date.now() - 7 * 24 * 3600 * 1000);
    const d1 = new Date(Date.now() - 1 * 24 * 3600 * 1000);

    // Collect Drive URLs before deleting old records so we clean up Drive files too.
    const [oldEvents, oldUpdates] = await Promise.all([
      Event.find({ createdAt: { $lt: d7 }, screenshotUrl: /^https?:\/\//i }).select("screenshotUrl").lean(),
      Update.find({ createdAt: { $lt: d7 }, screenshotUrl: /^https?:\/\//i }).select("screenshotUrl").lean(),
    ]);
    const driveUrls = new Map();
    for (const doc of [...oldEvents, ...oldUpdates]) {
      const id = extractDriveFileId(doc.screenshotUrl);
      if (id) driveUrls.set(id, doc.screenshotUrl);
    }
    let deletedDriveFiles = 0;
    for (const url of driveUrls.values()) {
      const ok = await deleteFromDriveByUrl(url);
      if (ok) deletedDriveFiles++;
    }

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

    if (ev.deletedCount > 0 || up.deletedCount > 0 || wj.deletedCount > 0 || deletedDriveFiles > 0) {
      console.log(
        `[autoCleanup] Pruned ${ev.deletedCount} events, ${up.deletedCount} updates, ${wj.deletedCount} sent WhatsApp jobs, and ${deletedDriveFiles} Drive files.`
      );
    }
  } catch (err) {
    console.error("[autoCleanup] Warning during storage pruning:", err.message);
  }
}

module.exports = { pruneOldRecords };

