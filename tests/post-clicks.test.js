const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const { bounds, poster } = require("../scripts/daily-post-clicks");
const Click = require("../models/PostClick");

test("rapid H changes, no opening data, redraw, paused and other categories", async () => {
  const src = fs.readFileSync(require.resolve("../../extension/content.js"),"utf8");
  const entries = {};
  const ctx = vm.createContext({ crypto:require("node:crypto"), console,
    networkScheduleState:{}, detectVisaCategoryFromPage:()=>null,
    chrome:{ storage:{local:{set:data=>Object.assign(entries,data)}}, runtime:{sendMessage:()=>{}} } });
  vm.runInContext(src.slice(src.indexOf("function normalizeDetectedVisaCategory"),src.indexOf("function detectVisaCategoryFromPage")) +
    src.slice(src.indexOf("let clickLocation"),src.indexOf("function updateStopwatchHUD")),ctx);
  const track = (loc, selected=true, category="H4", monitoring=true) =>
    ctx.trackPost(loc+" VAC",selected,{category,monitoring});
  track("NEW DELHI",false);
  track("MUMBAI");
  track("MUMBAI",false);
  track("NEW DELHI",true,"H1B");
  track("MUMBAI",true,"H1B/H4");
  track("CHENNAI",true,"F1");
  track("MUMBAI",true,"H4",false);
  await new Promise(setImmediate);
  assert.deepEqual(Object.values(entries).map(c=>c.location),["MUMBAI VAC","NEW DELHI VAC","MUMBAI VAC"]);
  assert.ok(Object.values(entries).every(c=>Click.validClick(c)));
});
test("IST midnight and city rollup",()=>{
  const range = bounds(Date.parse("2026-12-22T18:30:00Z"));
  assert.equal(range.$gte.toISOString(),"2026-12-21T18:30:00.000Z");
  assert.equal(range.$lt.toISOString(),"2026-12-22T18:30:00.000Z");
  const svg=poster("2026-12-22",[{_id:"MUMBAI VAC",count:2},{_id:"MUMBAI CONSULAR",count:3}]);
  assert.equal(svg.match(/>5</g).length,2);
  assert.match(poster("2026-12-22",[]),/No records received/);
});
test("failed sync retains the same ID until acknowledged", async ()=>{
  const src = fs.readFileSync(require.resolve("../../extension/background.js"),"utf8");
  const cfg = {backendUrl:"https://example.invalid",apiKey:"test","postClick:1":{id:"1"}};
  const bodies = [];
  const ctx = vm.createContext({ AbortSignal, vsmGetConfig:async()=>cfg,
    chrome:{storage:{local:{remove:keys=>keys.forEach(k=>delete cfg[k])}}},
    fetch:async(_,options)=>{
      bodies.push(options.body);
      return {ok:bodies.length>1,json:async()=>({received:1})};
    }});
  vm.runInContext(src.slice(src.indexOf("async function flushClicks"),src.indexOf("function syncClicks")),ctx);
  await ctx.flushClicks();
  assert.ok(cfg["postClick:1"]);
  await ctx.flushClicks();
  assert.equal(bodies[0],bodies[1]);
  assert.equal(cfg["postClick:1"],undefined);
});
test("daily poster distinguishes quiet days, incomplete data and separate date types",()=>{
  const day="2026-12-22", rows=[{_id:"NEW DELHI VAC",count:10}];
  const e={location:"NEW DELHI VAC",pageType:"OFC",earliestDate:"5 Jan, 2027"};
  assert.match(poster(day,rows),/No slots detected/);
  assert.doesNotMatch(poster(day,[]),/No slots detected/);
  assert.match(poster(day,rows,[{...e,earliestDate:"31 Feb 2027"}]),/Slot details incomplete/);
  const svg=poster(day,rows,[e,e,{...e,pageType:"Consular",earliestDate:"2027-01-21"}]);
  assert.equal(svg.match(/5 Jan 2027/g).length,1);
  assert.match(svg,/21 Jan 2027/);
  assert.doesNotMatch(svg,/No slots detected/);
});
test("calendar sightings keep each date's first IST minute separately from clicks",()=>{
  const day="2026-12-22";
  const first={location:"MUMBAI VAC",at:"2026-12-22T04:42:00Z",dates:[14,15,16,17].map(n=>"2027-01-"+n)};
  const later={...first,at:"2026-12-22T10:00:00Z",dates:["2027-01-14","2027-01-19"]};
  const svg=poster(day,[{_id:first.location,count:1}],[later,first]);
  assert.match(svg,/14, 15, 16, 17 Jan 2027/);
  assert.match(svg,/10:12 AM/);
  assert.match(svg,/19 Jan 2027/);
  assert.match(svg,/3:30 PM/);
  assert.equal(svg.match(/14, /g).length,1);
  assert.equal(require("../scripts/daily-post-clicks").report(day,[],[first]).total,0);
});
