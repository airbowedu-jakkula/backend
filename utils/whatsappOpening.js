const { createHash } = require("node:crypto");
const WhatsAppJob = require("../models/WhatsAppJob");
const { whatsapp } = require("../config/env");

const { notifyOpening } = require("./whatsappWake");
const REGULAR_DELAY_MS = 10 * 60 * 1000;

// Only automatic, fully populated extension reports can precede vision review.
// Dates and counts must agree with the portal summary captured in the same frame.
function isFastOpening(event, now = Date.now()) {
  if (!["slot-opened", "location-changed", "location-rechecked"].includes(event.reason) ||
      !["OFC", "Consular"].includes(event.pageType) || event.available !== true ||
      !Object.hasOwn(whatsapp.groups, event.group) ||
      !/\b(chennai|delhi|mumbai|kolkata|hyderabad|bengaluru|bangalore)\b/i.test(event.location) ||
      !/^ext-v\d+\.\d+\.\d+$/.test(event.screenshotNote) ||
      typeof event.screenshot !== "string" || event.screenshot.length < 1024 ||
      !/^data:image\/(png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/)/.test(event.screenshot) ||
      !/^[1-9]\d{0,4}$/.test(event.slots) || !/^[1-9]\d{0,3}$/.test(event.totalDates) ||
      !Number.isFinite(Date.parse(event.detectedAt))) return false;
  const date = /^(\d{1,2}) ([A-Za-z]{3,4}),? (\d{4})$/.exec(event.earliestDate);
  if (!date) return false;
  const month = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ")
    .indexOf(date[2].toUpperCase().replace(/^SEPT$/, "SEP"));
  if (month < 0) return false;
  const parsed = new Date(Date.UTC(+date[3], month, +date[1]));
  const todayIST = Math.floor((now + 19800000) / 86400000) * 86400000;
  if (parsed.getUTCDate() !== +date[1] || parsed.getTime() < todayIST) return false;
  const summary = String(event.currentAvailability || "").toLowerCase();
  const prefix = "earliest " + event.earliestDate.toLowerCase();
  return summary.startsWith(prefix) &&
    new RegExp("^\\s*[·-]\\s*" + event.slots + " slots?$").test(summary.slice(prefix.length));
}

async function queueOpening(opening, now = Date.now(), tierOnly) {
  const { group, location, pageType, earliestDate, screenshot } = opening;
  if (!Object.hasOwn(whatsapp.groups, group)) return;

  // Preserve the old regular key during rolling deployments.
  const key = createHash("sha256").update([
    group, location, pageType || "", String(earliestDate), Math.floor(now / 60000)
  ].join("|")).digest("hex");

  async function enqueue(tier, dedupeKey, recipient, delay) {
    try {
      if (tier === "premium" && (!/^\d+@g\.us$/.test(recipient) ||
          Object.values(whatsapp.groups).includes(recipient) ||
          Object.values(whatsapp.premiumGroups).filter(id => id === recipient).length !== 1)) {
        throw new Error("Missing, invalid or overlapping premium group ID");
      }
      const result = await WhatsAppJob.updateOne({ dedupeKey }, {
        $setOnInsert: {
          ...opening, tier, dedupeKey, recipient, scheduledAt: new Date(now + delay),
          status: "pending", attempts: 0
        }
      }, { upsert: true });
      if (tier === "premium" && result?.upsertedCount) notifyOpening();
      if (screenshot && !result?.upsertedCount) {
        await WhatsAppJob.updateOne(
          { dedupeKey, status: "pending", screenshot: null },
          { $set: { screenshot } }
        );
      }
    } catch (err) {
      if (err.code !== 11000) console.error("[WhatsApp queue]", group, tier, err.message);
    }
  }

  await Promise.all([
    tierOnly !== "regular" && enqueue("premium", "premium:" + key, whatsapp.premiumGroups[group], 0),
    tierOnly !== "premium" && enqueue("regular", key, "", REGULAR_DELAY_MS)
  ]);
}

module.exports = { queueOpening, isFastOpening };
