"use strict";
const { MongoClient, ObjectId } = require("mongoose").mongo;
const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: sleep } = require("node:timers/promises");
const windowMs = 15 * 60 * 1000;
const months = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");
function dateOnly(value) {
  const text = String(value || "")
    .trim()
    .toUpperCase();
  const parts = /^(\d{1,2})[\s-]+([A-Z]{3,9}),?[\s-]+(\d{4})$/.exec(text);
  const iso = parts
    ? parts[3] +
      "-" +
      String(1 + months.indexOf(parts[2].slice(0, 3))).padStart(2, "0") +
      "-" +
      parts[1].padStart(2, "0")
    : text;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(Date.parse(iso)))
    return;
  if (new Date(iso).toISOString().slice(0, 10) === iso) return iso;
}
function mapOpening(r, now = Date.now()) {
  if (
    r.available !== true ||
    r.source !== "extension" ||
    ![
      "slot-opened",
      "location-changed",
      "location-rechecked",
      "availability-changed",
    ].includes(r.reason)
  )
    return;
  const when = new Date(r.detectedAt).getTime();
  if (!Number.isFinite(when) || when > now || now - when > windowMs) return;
  const date = dateOnly(r.earliestDate);
  if (!date || date < new Date(now + 19800000).toISOString().slice(0, 10))
    return;
  if (!/^[1-9]\d{0,5}$/.test(String(r.slots))) return;
  const stage = r.pageType;
  if (!["OFC", "Consular"].includes(stage)) return;
  const city = String(r.location || "")
    .trim()
    .toUpperCase()
    .match(
      /^(NEW DELHI|DELHI|HYDERABAD|CHENNAI|KOLKATA|MUMBAI|BENGALURU|BANGALORE)(?: (VAC|OFC|CONSULAR|CONSULATE|INTERVIEW))?$/,
    );
  if (
    !city ||
    (city[2] && ["VAC", "OFC"].includes(city[2]) !== (stage === "OFC"))
  )
    return;
  const location = city[1]
    .replace(/^NEW DELHI$/, "DELHI")
    .replace(/^BANGALORE$/, "BENGALURU");
  const category = String(r.category || "")
    .trim()
    .toUpperCase()
    .replace(/\s+[–—-].*$/, "")
    .replace(/[\s-]/g, "");
  if (!/^[A-Z0-9/]{1,24}$/.test(category)) return;
  const group = ["B1/B2", "F1/F2", "H1B/H4", "L1/L2", "J1/J2", "O1/O3"].find(
    (x) => x.split("/").includes(category),
  );
  return {
    eventId: "alerts_" + String(r._id),
    visaCategory: group || category,
    appointmentType: stage,
    [stage === "OFC" ? "biometricsLocation" : "interviewLocation"]: location,
    earliestDate: date,
    availableDates: [date],
    slotsOnDate: Number(r.slots),
    totalDatesOpen: /^[1-9]\d{0,4}$/.test(String(r.totalDates))
      ? Number(r.totalDates)
      : 1,
    detectedAt: new Date(when).toISOString(),
    source: "USA Visa Alerts",
    feedDelay: Math.floor((now - when) / 1000),
    monitoringStatus: "Healthy",
  };
}
async function deliver(url, token, event) {
  const target = new URL(url);
  if (
    target.protocol !== "https:" &&
    !(target.protocol === "http:" && target.hostname === "127.0.0.1")
  )
    throw Error("Unsafe CRM URL");
  const response = await fetch(target, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(event),
  });
  if (!response.ok) throw Error("CRM HTTP " + response.status);
  const result = await response.json();
  if (!result.duplicate && result.key !== event.eventId)
    throw Error("Unexpected CRM response");
  return result;
}
async function run() {
  require("dotenv").config({ path: path.join(__dirname, "../.env") });
  const { CRM_ENABLED, CRM_API_URL, CRM_INTEGRATION_TOKEN, MONGO_URI } =
    process.env;
  if (
    CRM_ENABLED !== "true" ||
    !CRM_API_URL ||
    !MONGO_URI ||
    !CRM_INTEGRATION_TOKEN ||
    CRM_INTEGRATION_TOKEN.length < 32
  )
    throw Error("Missing CRM settings");
  const client = new MongoClient(MONGO_URI, {
    maxPoolSize: 2,
    serverSelectionTimeoutMS: 10000,
  });
  const events = client.db().collection("events");
  const file = path.join(__dirname, "../.crm-cursor");
  let last = fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim() : "";
  let delay = 5000;
  let stopping = false;
  for (const sig of ["SIGINT", "SIGTERM"])
    process.on(sig, () => {
      stopping = true;
    });
  console.log("CRM relay started");
  while (!stopping) {
    try {
      const floor = ObjectId.createFromTime(
        Math.floor((Date.now() - windowMs) / 1000),
      );
      const start =
        ObjectId.isValid(last) && last > floor.toHexString()
          ? new ObjectId(last)
          : floor;
      const rows = await events
        .find(
          { _id: { $gt: start }, available: true, source: "extension" },
          {
            projection: {
              category: 1,
              pageType: 1,
              location: 1,
              reason: 1,
              earliestDate: 1,
              slots: 1,
              totalDates: 1,
              available: 1,
              source: 1,
              detectedAt: 1,
            },
          },
        )
        .sort({ _id: 1 })
        .limit(50)
        .toArray();
      for (const row of rows) {
        const data = mapOpening(row);
        if (data) {
          const result = await deliver(
            CRM_API_URL,
            CRM_INTEGRATION_TOKEN,
            data,
          );
          console.log(
            new Date().toISOString(),
            result.duplicate ? "Already received" : "Delivered",
            data.eventId,
          );
        }
        last = row._id.toString();
        fs.writeFileSync(file + ".tmp", last);
        fs.renameSync(file + ".tmp", file);
      }
      delay = 5000;
      if (process.argv.includes("--once")) break;
      if (rows.length < 50) await sleep(10000);
    } catch (e) {
      console.error(
        new Date().toISOString(),
        /^CRM HTTP \d+$/.test(e.message) ? e.message : e.name,
        "Delivery cycle failed",
      );
      if (process.argv.includes("--once")) {
        process.exitCode = 1;
        break;
      }
      await sleep(delay);
      delay = Math.min(60000, delay * 2);
    }
  }
  await client.close();
}
module.exports = { mapOpening, deliver };
if (require.main === module)
  run().catch((e) => {
    console.error("CRM relay startup failed", e.name);
    process.exitCode = 1;
  });
