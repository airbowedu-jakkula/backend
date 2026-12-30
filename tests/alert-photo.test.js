const test = require("node:test");
const assert = require("node:assert/strict");
const axios = require("axios");
const { alertPhoto } = require("../utils/alertPhoto");
const { sendTelegramPhoto } = require("../utils/telegram");
const env = require("../config/env");
const fs = require("node:fs");
const vm = require("node:vm");
const { MessageMedia } = require("whatsapp-web.js");

const source = "https://drive.google.com/thumbnail?id=example_file_123&sz=w1600";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");

test("Drive and inline screenshots reach both message payloads intact", async t => {
  t.mock.method(axios, "get", async (url, options) => {
    assert.equal(url, "https://drive.google.com/thumbnail");
    assert.equal(options.params.id, "example_file_123");
    assert.throws(() => options.beforeRedirect({protocol:"https:", hostname:"example.com"}));
    return { data: png };
  });
  const previous = env.telegram;
  env.telegram = {botToken:"test",channels:{},defaultChannel:"mock"};
  t.after(() => { env.telegram = previous; });
  const post = t.mock.method(axios, "post", async (_, form) => form.getBuffer());
  const code = fs.readFileSync(require.resolve("../whatsappPublisher"), "utf8");
  const messages = [];
  const processJob = vm.runInNewContext(code.slice(code.indexOf("async function processJob("),
    code.indexOf("async function runTestAdminDispatch(")) + "\nprocessJob", {
    alertPhoto, MessageMedia, reportAck: async () => {}, reportFail: assert.fail,
    client: {sendMessage: async (_, media) => messages.push(media)}
  });
  for (const screenshot of [source, "data:image/png;base64," + png.toString("base64")]) {
    await processJob({screenshot, recipient:"mock@g.us",text:"caption"});
    const media = messages.at(-1);
    assert.equal(media.mimetype, "image/png");
    assert.deepEqual(Buffer.from(media.data,"base64"),png);
    await sendTelegramPhoto(screenshot, "caption", "mock");
    assert.ok((await post.mock.calls.at(-1).result).includes(png));
  }
});

test("reject unrelated URLs and Drive login pages", async t => {
  const get = t.mock.method(axios,"get", async () => ({data:Buffer.from("<html>login</html>")}));
  await assert.rejects(alertPhoto("https://example.com/thumbnail?id=example_file_123"));
  assert.equal(get.mock.callCount(), 0);
  await assert.rejects(alertPhoto(source), /PNG or JPEG/);
});

test("the queue supplies legacy publishers with inline bytes without changing storage", async t => {
  const Job = require("../models/WhatsAppJob");
  const router = require("../routes/whatsappQueue");
  const next = router.stack.find(layer => layer.route?.path === "/next").route.stack.at(-1).handle;
  const job = { _id: "test", screenshot: source, customText: "sample" };
  t.mock.method(Job, "findOneAndUpdate", () => ({ lean: async () => job }));
  t.mock.method(axios, "get", async () => ({ data: png }));
  let response;
  await next({}, { set() {}, json(payload) { response = payload.job; } });
  assert.equal(response.screenshot, "data:image/png;base64," + png.toString("base64"));
  assert.equal(job.screenshot, source);
});
