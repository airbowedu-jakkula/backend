const express = require("express");
const crypto = require("crypto");
const gzip = require("node:util").promisify(require("node:zlib").gzip);
const WhatsAppJob = require("../models/WhatsAppJob");
const env = require("../config/env");

const { alertPhoto } = require("../utils/alertPhoto");
const wake = require("../utils/whatsappWake");
const router = express.Router();

function safeTokenMatch(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(expected));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function requirePublisher(req, res, next) {
  if (!env.whatsapp.publisherToken) {
    return res.status(503).json({ ok: false, error: "WhatsApp publisher is not configured" });
  }
  const header = String(req.headers.authorization || "");
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!safeTokenMatch(provided, env.whatsapp.publisherToken)) {
    return res.status(401).json({ ok: false, error: "Unauthorized publisher" });
  }
  next();
}

// Publisher claims one due job. A lease allows recovery if the publisher crashes.
async function claimDueJob() {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + 2 * 60 * 1000);
  return WhatsAppJob.findOneAndUpdate(
    {
      scheduledAt: { $lte: now },
      attempts: { $lt: 5 },
      $or: [
        { status: "pending" },
        { status: "sending", leaseUntil: { $lte: now } },
      ],
    },
    {
      $set: { status: "sending", claimedAt: now, leaseUntil, lastError: "" },
      $inc: { attempts: 1 },
    },
    // Legacy/admin jobs have no tier. Premium sorts ahead of regular.
    { sort: { tier: 1, scheduledAt: 1, createdAt: 1 }, new: true }
  ).lean();
}

router.get("/next", requirePublisher, async (req, res) => {
  const observed = wake.revision();
  let job = await claimDueJob();
  // Leave time for both database calls inside the existing 10s HTTP timeout.
  if (!job && await wake.waitForOpening(res, observed, 4000)) {
    job = await claimDueJob();
  }
  if (res.destroyed) return;

  if (!job) return res.status(204).end();

  let text = job.customText;
  if (!text) {
    const date = job.earliestDate || "Check appointment portal";
    const slotCount =
      job.slots && job.slots !== "0" && job.slots !== "N/A"
        ? `${job.slots} Slots Available`
        : "Slots Available";
    const totalDisplay = job.totalDates && job.totalDates !== "0" ? `${job.totalDates} Dates Open` : null;
    const timeStr = new Date(job.detectedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST";
    const delayMins = job.tier === "premium" ? 0 : job.tier === "regular" ? 10 : (env.alertDelayMinutes ?? 10);
    const delayLine =
      delayMins > 0
        ? `*⏳ Feed Delay:*          ${delayMins} Minutes`
        : "";

    text = [
      "🇺🇸 *US VISA APPOINTMENT ALERT*",
      "━━━━━━━━━━━━━━━━━━━━",
      "🟢 *STATUS: SLOTS OPEN & AVAILABLE*",
      "",
      `📋 *Visa Class:*          ${job.category} (${job.group})`,
      `📍 *Center:*              ${job.location}`,
      `📅 *Earliest Date:*       ${date}`,
      `🔢 *Slots on Date:*       ${slotCount}`,
      totalDisplay ? `📊 *Total Dates Open:*    ${totalDisplay}` : null,
      `🕒 *Detected At:*         ${timeStr}`,
      delayLine || null,
      "━━━━━━━━━━━━━━━━━━━━",
      "🌐 *Track Live:* usvisaslotsupdate.com",
      "📞 *For Slot Bookings Contact:* 8143852523",
      "_Visa Slots Updates_",
    ]
      .filter(Boolean)
      .join("\n");
  }

  // Legacy publishers only attach data URLs. Keep the stored job URL-only.
  let screenshot = job.screenshot || null;
  if (screenshot?.startsWith("https://drive.google.com/thumbnail?")) {
    try {
      const { mime, buffer } = await alertPhoto(screenshot);
      screenshot = "data:" + mime + ";base64," + buffer.toString("base64");
    } catch (error) {
      // Newer publishers can retry the Drive URL themselves.
      console.warn("[WhatsApp queue] Drive image unavailable:", error.message);
    }
  }

  const payload = {
    ok: true,
    job: {
      id: String(job._id),
      tier: job.tier,
      category: job.category,
      // A publisher without recipient support must never fall back to a regular group.
      group: job.tier === "premium" ? "premium:" + job.group : job.group,
      location: job.location,
      earliestDate: job.earliestDate || "",
      slots: job.slots || "",
      totalDates: job.totalDates || "",
      screenshot,
      recipient: job.recipient || "",
      text,
      attempts: job.attempts,
      leaseUntil: job.leaseUntil,
      claimedAt: job.claimedAt,
    },
  };
  // Recover the base64 transfer overhead without changing pixels or the QR code.
  res.set("Cache-Control", "no-store");
  if (screenshot?.length > 16384 && req.acceptsEncodings("gzip")) {
    const encoded = await gzip(JSON.stringify(payload), { level: 1 });
    res.vary("Accept-Encoding");
    return res.type("json").set("Content-Encoding", "gzip").send(encoded);
  }
  res.json(payload);
});

// Queue status & monitoring stats
router.get("/status", requirePublisher, async (req, res) => {
  const [pending, sending, sent, failed] = await Promise.all([
    WhatsAppJob.countDocuments({ status: "pending" }),
    WhatsAppJob.countDocuments({ status: "sending" }),
    WhatsAppJob.countDocuments({ status: "sent" }),
    WhatsAppJob.countDocuments({ status: "failed" }),
  ]);
  const nextJob = await WhatsAppJob.findOne({ status: "pending" })
    .sort({ scheduledAt: 1 })
    .select("scheduledAt tier group location category earliestDate")
    .lean();
  res.json({
    ok: true,
    stats: { pending, sending, sent, failed },
    nextScheduledJob: nextJob || null,
  });
});

// Enqueue a safe test alert job for immediate delivery
router.post("/test-job", requirePublisher, async (req, res) => {
  const group = req.body.group || "F1/F2";
  if (!["F1/F2", "B1/B2", "H1B/H4"].includes(group)) {
    return res.status(400).json({ ok: false, error: "Invalid group. Must be F1/F2, B1/B2, or H1B/H4" });
  }

  const dedupeKey = `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const job = await WhatsAppJob.create({
    dedupeKey,
    category: req.body.category || group,
    group,
    location: req.body.location || "MUMBAI VAC",
    pageType: "OFC",
    earliestDate: req.body.earliestDate || "15 Nov 2026",
    slots: req.body.slots || "25",
    totalDates: req.body.totalDates || "4",
    detectedAt: new Date(),
    scheduledAt: new Date(), // Immediate for tests
    status: "pending",
    attempts: 0,
  });

  res.json({
    ok: true,
    jobId: String(job._id),
    group: job.group,
    message: `Test alert job queued for ${group} and scheduled for immediate WhatsApp delivery`,
  });
});

router.post("/:id/ack", requirePublisher, async (req, res) => {
  const job = await WhatsAppJob.findOneAndUpdate(
    { _id: req.params.id, status: "sending" },
    { $set: { status: "sent", sentAt: new Date(), leaseUntil: null, lastError: "",
      ...(Number.isSafeInteger(req.body?.sendMs) && req.body.sendMs >= 0 ? { sendMs: req.body.sendMs } : {}) } },
    { new: true }
  ).select("_id status sentAt").lean();
  if (!job) return res.status(404).json({ ok: false, error: "Job not found or not leased" });
  res.json({ ok: true, job });
});

router.post("/:id/fail", requirePublisher, async (req, res) => {
  const message = String((req.body && req.body.error) || "Publisher failed").slice(0, 500);
  const job = await WhatsAppJob.findById(req.params.id);
  if (!job || job.status !== "sending") {
    return res.status(404).json({ ok: false, error: "Job not found or not leased" });
  }
  job.lastError = message;
  job.leaseUntil = null;
  job.status = job.attempts >= 5 ? "failed" : "pending";
  await job.save();
  res.json({ ok: true, status: job.status, attempts: job.attempts });
});

module.exports = router;
