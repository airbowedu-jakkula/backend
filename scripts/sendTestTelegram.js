const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const { sendTelegramMessage } = require("../utils/telegram");

async function main() {
  const groups = ["B1/B2", "F1/F2", "H1B/H4"];
  const now = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  console.log(`Sending Telegram test messages at ${now} IST...`);

  for (const group of groups) {
    try {
      const msg = `🔔 [TEST ALERT] USA Visa Slot Alerts System\n\n` +
        `• Category: ${group}\n` +
        `• Status: System Online & Fully Operational\n` +
        `• Time: ${now} IST\n\n` +
        `All systems, database, and notification pipelines are functioning normally.`;

      await sendTelegramMessage(msg, group);
      console.log(`✔ Telegram test message sent successfully to [${group}]!`);
    } catch (e) {
      console.error(`❌ Failed to send Telegram message to [${group}]:`, e.response?.data || e.message);
    }
  }
}

main().catch(console.error);

