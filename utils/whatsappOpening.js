const { createHash } = require("node:crypto");
const WhatsAppJob = require("../models/WhatsAppJob");
const { whatsapp } = require("../config/env");

const REGULAR_DELAY_MS = 10 * 60 * 1000;

async function queueOpening(opening, now = Date.now()) {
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
      await WhatsAppJob.updateOne({ dedupeKey }, {
        $setOnInsert: {
          ...opening, tier, dedupeKey, recipient, scheduledAt: new Date(now + delay),
          status: "pending", attempts: 0
        }
      }, { upsert: true });
      if (screenshot) {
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
    enqueue("premium", "premium:" + key, whatsapp.premiumGroups[group], 0),
    enqueue("regular", key, "", REGULAR_DELAY_MS)
  ]);
}

module.exports = { queueOpening };
