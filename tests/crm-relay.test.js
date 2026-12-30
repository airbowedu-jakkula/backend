const test = require("node:test");
const assert = require("node:assert/strict");
const { mapOpening, deliver } = require("../scripts/crmRelay");
const base = {
  _id: "abc",
  available: true,
  source: "extension",
  reason: "slot-opened",
  pageType: "OFC",
  location: "NEW DELHI VAC",
  category: "B2",
  earliestDate: "05 NOV 2027",
  slots: "1",
  totalDates: "3",
  detectedAt: "2027-01-01T00:00:00Z",
  capturedByEmail: "hidden",
  screenshotUrl: "hidden",
};
const map = (patch) =>
  mapOpening({ ...base, ...patch }, Date.parse(base.detectedAt) + 1000);
test("projects only slot data and normalizes dates, stages and categories", () => {
  const e = map({});
  assert.equal(e.earliestDate, "2027-11-05");
  assert.equal(e.biometricsLocation, "DELHI");
  assert.equal(e.visaCategory, "B1/B2");
  assert.equal(e.eventId, map({}).eventId);
  assert.ok(!JSON.stringify(e).includes("hidden"));
  assert.equal(
    map({
      location: "MUMBAI CONSULAR",
      pageType: "Consular",
      earliestDate: "5 Nov, 2027",
    }).interviewLocation,
    "MUMBAI",
  );
});
test("ignores test, stale, invalid, unavailable and wrong-stage events", () => {
  for (const bad of [
    { reason: "manual-test" },
    { slots: "0" },
    { available: false },
    { pageType: "Consular" },
    { earliestDate: "31 Feb 2027" },
    { detectedAt: "2026-01-01T00:00:00Z" },
  ])
    assert.equal(map(bad), undefined);
});
test("rejects insecure destinations and retries with the same event ID", async (t) => {
  const e = map({});
  let count = 0;
  t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(options.headers.Authorization, "Bearer test");
    assert.deepEqual(JSON.parse(options.body), e);
    return ++count === 1
      ? new Response("", { status: 503 })
      : Response.json({ duplicate: true });
  });
  await assert.rejects(deliver("http://example.invalid", "test", e), /Unsafe/);
  await assert.rejects(deliver("http://127.0.0.1:5001", "test", e), /503/);
  assert.ok((await deliver("http://127.0.0.1:5001", "test", e)).duplicate);
});
