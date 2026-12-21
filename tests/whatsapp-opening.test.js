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
      return {upsertedCount: 1};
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
      await next({}, { set() {}, json: data => { response = data.job; } });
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

function verifiedReport() {
  return {
    category: "B1/B2", group: "B1/B2", pageType: "OFC", location: "Delhi VAC",
    reason: "slot-opened", available: true, earliestDate: "07 JAN 2090", slots: "3",
    currentAvailability: "Earliest 07 JAN 2090 · 3 slots", totalDates: "2",
    screenshotNote: "ext-v3.2.108", detectedAt: new Date().toISOString(),
    screenshot: "data:image/png;base64,iVBORw0KGgo" + "A".repeat(1200)
  };
}

test("fast delivery requires matching date and slot count, a real calendar date and an automatic report", () => {
  const { isFastOpening } = require("../utils/whatsappOpening");
  const report = verifiedReport();
  assert.equal(isFastOpening(report), true);
  for (const patch of [{slots:"2"}, {reason:"manual-test"}, {available:false}, {screenshot:null},
    {location:"Unknown"}, {currentAvailability:"Loading"}, {totalDates:"0"},
    {earliestDate:"31 FEB 2090",currentAvailability:"Earliest 31 FEB 2090 · 3 slots"},
    {earliestDate:"12 FEB 2020",currentAvailability:"Earliest 12 FEB 2020 · 3 slots"}]) {
    assert.equal(isFastOpening({...report,...patch}),false);
  }
});

test("a waiting publisher receives premium while vision is paused, then regular is scheduled once", async t => {
  const jobs = captureJobs(t);
  const next = handler(require("../routes/whatsappQueue"), "/next");
  const post = handler(require("../routes/events"), "/");
  const res = new (require("node:events").EventEmitter)();
  let claimed;
  res.set = () => {};
  res.json = body => { claimed = body.job; };
  t.mock.method(Job, "findOneAndUpdate", (query, update, opts) => {
    assert.equal(opts.sort.tier, 1);
    assert.ok(update.$set.claimedAt instanceof Date);
    return {lean: async () => [...jobs.values()].find(j => j.scheduledAt <= query.scheduledAt.$lte)};
  });
  for (const [model, method] of [["Event","create"],["Update","create"],
    ["MonitorStatus","deleteMany"],["MonitorStatus","findOneAndUpdate"]]) {
    t.mock.method(require("../models/" + model), method, async () => ({}));
  }
  let finish;
  const vision = new Promise(resolve => { finish = resolve; });
  t.mock.method(require("../utils/visionAnalyzer"), "analyzeScreenshotWithVision", () => vision);
  const pending = next({}, res);
  await new Promise(resolve => setImmediate(resolve));
  const started = Date.now();
  const posted = post({body:verifiedReport()}, {status:()=>({json(){}})});
  await pending;
  assert.ok(Date.now() - started < 1000);
  assert.equal(claimed.tier, "premium");
  assert.equal(jobs.size, 1);
  assert.equal(res.listenerCount("close"), 0);
  t.mock.method(global, "setTimeout", () => 0);
  finish({available:true,earliestDate:"07 Jan, 2090"});
  await posted;
  const [premium, regular] = [...jobs.values()];
  assert.equal(jobs.size, 2);
  assert.equal(regular.tier, "regular");
  assert.equal(regular.scheduledAt - premium.scheduledAt, 600000);
});

test("gzip round-trips the exact screenshot and the publisher recipient", async t => {
  const next = handler(require("../routes/whatsappQueue"), "/next");
  const screenshot = "data:image/png;base64," + require("node:crypto").randomBytes(60000).toString("base64");
  const job = {...verifiedReport(), screenshot, tier:"premium", recipient:env.whatsapp.premiumGroups["B1/B2"]};
  t.mock.method(Job, "findOneAndUpdate", () => ({lean: async () => job}));
  const headers = {};
  const res = {
    set(k,v) { headers[k] = v; return this; }, vary() {}, type() { return this; },
    send(data) {
      assert.equal(headers["Content-Encoding"], "gzip");
      assert.ok(data.length < screenshot.length);
      const {job: decoded} = JSON.parse(require("node:zlib").gunzipSync(data));
      assert.equal(decoded.screenshot, screenshot);
      assert.equal(decoded.recipient, job.recipient);
    }
  };
  await next({acceptsEncodings: () => "gzip"}, res);
});
