const test = require("node:test");
const assert = require("node:assert/strict");
const env = require("../config/env");
const Job = require("../models/WhatsAppJob");
const { queueOpening } = require("../utils/whatsappOpening");

function handler(router, path) {
  return router.stack.find(layer => layer.route?.path === path).route.stack.at(-1).handle;
}

function captureJobs(t) {
  const jobs = new Map();
  t.mock.method(Job, "updateOne", async ({ dedupeKey }, update) => {
    if (!jobs.has(dedupeKey) && update.$setOnInsert) {
      const job = new Job(update.$setOnInsert);
      assert.ifError(job.validateSync());
      jobs.set(dedupeKey, job.toObject());
    }
  });
  return jobs;
}

test("each category gets separate immediate and ten-minute jobs, including the AWS queue response", async t => {
  const jobs = captureJobs(t);
  const next = handler(require("../routes/whatsappQueue"), "/next");
  const source = require("node:fs").readFileSync(require.resolve("../whatsappPublisher"), "utf8");
  const sent = [];
  const worker = {
    process: {env: process.env}, console: {log() {}, error() {}},
    client: {sendMessage: async id => sent.push(id)}, reportAck() {},
    reportFail() { throw new Error("Unexpected routing failure"); }
  };
  require("node:vm").runInNewContext(
    source.slice(source.indexOf("const DESTINATIONS ="), source.indexOf("// Locate Chrome")) +
    source.slice(source.indexOf("async function processJob("), source.indexOf("async function runTestAdminDispatch(")), worker
  );
  const now = 1800000000000;
  let current;
  t.mock.method(Job, "findOneAndUpdate", () => ({ lean: async () => current }));
  for (const group of ["B1/B2", "F1/F2", "H1B/H4"]) {
    const opening = { group, category: group, location: "CHENNAI VAC", earliestDate: "6 Feb 2027",
      slots: "3", detectedAt: new Date(now), screenshot: "mock" };
    await queueOpening(opening, now);
    await queueOpening(opening, now + 1000);
    const pair = [...jobs.values()].filter(j => j.group === group);
    assert.equal(pair.length, 2);
    for (current of pair) {
      const premium = current.tier === "premium";
      assert.equal(current.scheduledAt.getTime(), now + (premium ? 0 : 600000));
      let response;
      await next({}, { json: data => { response = data.job; } });
      assert.equal(response.recipient, premium ? env.whatsapp.premiumGroups[group] : "");
      assert.equal(response.group, premium ? "premium:" + group : group);
      await worker.processJob(response);
      assert.equal(sent.pop(), premium ? env.whatsapp.premiumGroups[group] : env.whatsapp.groups[group]);
      if (premium) {
        await assert.rejects(worker.processJob({...response, recipient: ""}), /routing failure/);
        assert.equal(sent.length, 0);
      }
      assert.equal(response.screenshot, "mock");
      assert.equal(response.text.includes("Feed Delay"), !premium);
      if (!premium) assert.match(response.text, /10 Minutes/);
    }
  }
  assert.equal(jobs.size, 6);
});

test("only confirmed positive non-test events enter WhatsApp delivery", async t => {
  const jobs = captureJobs(t);
  const post = handler(require("../routes/events"), "/");
  for (const [model, method] of [["Event","create"],["Update","create"],
    ["MonitorStatus","deleteMany"],["MonitorStatus","findOneAndUpdate"]]) {
    t.mock.method(require("../models/" + model), method, async () => ({}));
  }
  t.mock.method(global, "setTimeout", () => 0);
  const res = {status: () => res, json: () => {}};
  const send = patch => post({ user: { name: "mock" }, body: {
    category: "F1", location: "Delhi VAC", currentAvailability: "Open", available: true,
    earliestDate: "10 Feb 2027", slots: "2", ...patch
  }}, res);
  for (const patch of [{reason:"manual-test"}, {slots:"0"}, {available:false},
    {earliestDate:"No Dates Available"}, {category:"Other"}]) await send(patch);
  assert.equal(jobs.size, 0);
  await send({});
  assert.equal(jobs.size, 2);
});
