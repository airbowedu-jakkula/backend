const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");

function section(file, start, end) {
  const src = fs.readFileSync(require.resolve("../../extension/" + file), "utf8");
  const i = src.indexOf(start), j = src.indexOf(end, i);
  assert.ok(i >= 0 && j > i);
  return src.slice(i, j);
}

test("first opening, bounded retries, Recheck, reopening and location changes", async () => {
  const stored = {}, requests = [], errors = [];
  let loc = "DELHI VAC", captures = 0;
  let now = Date.now(), status = 503, date = "", available = true;
  const yes = () => true, no = () => false, noop = () => {};
  const ctx = vm.createContext({
    console: { log: noop, warn: (...args) => errors.push(args) },
    chrome: {
      storage: {local: {get: () => stored, set: data => Object.assign(stored, data)}},
      runtime: {id: "mock", sendMessage: msg => msg.type === "CHANGE_DETECTED"
        ? ctx.handleChange(msg.payload, {}) : Promise.resolve()}
    },
    fetch: async (_, opts) => {
      requests.push(JSON.parse(opts.body));
      if (!status) throw Error("offline");
      return {status, ok: status < 400, json: async () => ({ignored:"loading"})};
    },
    Date: class extends Date { static now() { return now; } }, AbortSignal,
    location: {href:"https://test-portal/ofc"}, document:{getElementById:noop}, setTimeout:noop,
    vsmGetConfig: () => ({backendUrl:"https://mock.invalid", apiKey:"mock", telegramAlerts:true, playAlertSound:false}),
    busy:false, stopped:false, regionObserver:true, isConfirmationPage:no, runCategoryAutoDetection:()=>"B1/B2",
    isUnwantedOrNonAppointmentPage:no, hasActiveSchedulingElements:yes, renderAvailableSlotsOverviewWidget:noop,
    pageType:()=>"OFC", readLocation:()=>loc, pageUsable:yes,
    snapshot:()=>({location:loc,available}), normalizeLoc:s=>s,
    alertStateByCategory:new Map(), captureLocation:"", pendingLocationCapture:null, lastObservedLocation:"",
    networkScheduleState:{dates:["mock"]}, loadTimes:{}, userManuallySelectedDate:true,
    pendingLocationRecheck:null, isExplicitlyNoSlotsOnPage:()=>!available, locationAllowed:yes,
    waitForReady:yes, isStrictAppointmentScreenshotAllowed:yes, captureCardWithHtml2Canvas:()=>{captures++;return "mock"}, captureRect:noop, redactRects:noop, dismissLocationReminderBanner:noop, startFastDatePoller:noop, schedule:noop,
    parseCalendarAndSlots:()=>({earliestDate:date, slots:"2", earliestLabel:date}), readTimestamp:noop
  });
  vm.runInContext(section("content.js","function observeCaptureLocation","\n  }\n") + "\n}",ctx);
  vm.runInContext(section("background.js","async function post(","// Jump to the portal tab"),ctx);
  vm.runInContext(section("content.js","async function tick(","function schedule("),ctx);
  const scan = async () => {
    await ctx.tick(false);
    assert.equal(errors.some(e=>String(e[0]).includes("tick error")),false, String(errors));
  };
  const key = "state:OFC:B1/B2";
  await scan();
  assert.equal(requests.length,0);
  date = "20 Dec 2026";
  now += 210000;
  await scan();
  assert.equal(captures,1);
  await scan();
  assert.equal(captures,1);
  now += 10000;
  await scan();
  now += 30000;
  await scan();
  now += 30000;
  await scan();
  assert.equal(captures,3);
  loc = "MUMBAI VAC";
  date = "";
  await scan();
  assert.equal(captures,3);
  date = "20 Dec 2026";
  await scan();
  assert.equal(stored.lastAlertAttempt.accepted,false);
  status = 201;
  now += 310000;
  await scan();
  assert.equal(captures,5);
  ctx.pendingLocationRecheck = {location:loc, refreshed:false, expiresAt:now+30000};
  await scan();
  assert.equal(captures,5);
  ctx.pendingLocationRecheck.refreshed = true;
  await scan();
  assert.equal(stored[key].available,true);
  assert.equal(requests.at(-1).telegram,true);
  available = false;
  await scan();
  available = true;
  now += 210000;
  await scan();
  assert.equal(captures,7);
  await scan();
  assert.equal(requests.length,7);
  date = "21 Dec 2026";
  await scan();
  await scan();
  assert.equal(requests.length,8);
  loc = "DELHI VAC";
  await scan();
  await scan();
  assert.equal(captures,9);
  assert.equal(requests.length,9);

  // Hold the first backend response while a second center becomes available.
  let release;
  const send = ctx.chrome.runtime.sendMessage;
  ctx.chrome.runtime.sendMessage = msg => {
    if (msg.type === "CHANGE_DETECTED" && msg.payload.location === "CHENNAI VAC") {
      return new Promise(resolve => { release = resolve; });
    }
    return send(msg);
  };
  loc = "CHENNAI VAC";
  const slowUpload = scan();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ctx.busy,false);
  await scan();
  assert.equal(captures,10);
  loc = "HYDERABAD VAC";
  await scan();
  assert.equal(captures,11);
  assert.equal(stored[key].location,loc);
  release({ok:true});
  await slowUpload;
  assert.equal(stored[key].location,loc);

  let finish;
  const fetchNow = ctx.fetch;
  ctx.fetch = () => new Promise(resolve => { finish = resolve; });
  const late = ctx.handleChange({...requests.at(-1), location:"CHENNAI VAC", pageUrl:"https://test-portal/ofc"},{});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(stored.lastAlertAttempt.pending,true);
  ctx.fetch = fetchNow;
  await ctx.handleChange({...requests.at(-1), location:loc, pageUrl:"https://test-portal/ofc"},{});
  finish({ok:false,status:503,json:async()=>({})});
  await late;
  assert.equal(stored.lastDetected.location,loc);
  assert.equal(stored.lastAlertAttempt.accepted,true);
});

test("screenshots wait for stable visible portal times and stop on timeout or location change", async () => {
  let now = 0, location = "Delhi", paint = () => {};
  const panel = {innerText:"Time Availability", visible:true, matches:()=>true, closest:()=>null};
  const ctx = vm.createContext({
    Date:{now:()=>now}, document:{querySelectorAll:()=>[panel]},
    readLocation:()=>location, normalizeLoc:s=>s, norm:s=>s.trim(),
    isElVisible:p=>p.visible, autoSelectedDateIso:"", userManuallySelectedDate:true,
    networkScheduleState:{dates:["2026-12-20"],entries:[{time:"08:30"}]},
    setTimeout(fn,ms){now+=ms; paint(); fn();}
  });
  vm.runInContext(section("content.js","function visibleSlotText","  // 2"),ctx);
  assert.equal(await ctx.waitForReady({},1000),false);
  panel.innerText += " 08:30 3";
  panel.visible = false;
  assert.equal(await ctx.waitForReady({},1000),false);
  paint = () => {
    if (now >= 2500) panel.visible = true;
    if (now === 2720) panel.innerText += " 09:30 2";
  };
  assert.equal(await ctx.waitForReady({},2000),true);
  assert.equal(now,2960);
  assert.match(panel.innerText, /09:30/);
  paint = () => { location = "Mumbai"; };
  assert.equal(await ctx.waitForReady({},1000),false);
  assert.equal(await ctx.waitForReady({},1000,()=>false),false);
});

test("month navigation clicks once and repeated calendar updates do not rescan a clicked date", () => {
  let moves = 0, scans = 0, clicks = 0;
  const button = {getAttribute:()=>null, click:()=>moves++};
  const root = {querySelector:q=>q.startsWith("a.") ? button : null};
  const ctx = vm.createContext({
    window:{__VSM_NETWORK_DATA_MODE__:true}, document:{querySelector:()=>null},
    getVisibleCalendarRoot:()=>root, getSelectedCalendarMonth:()=>"January",
    getSelectedCalendarYear:()=>"2027", MONTHS:{january:0}, isElVisible:()=>true,
    networkScheduleState:{earliestDate:"2027-02-05"}, autoSelectedDateIso:"",
    userManuallySelectedDate:false, userManuallyNavigatedCalendar:false,
    networkDateSelectTimer:null, networkDateSelectTarget:"",
    isDateCurrentlySelectedInCalendar:()=>false, renderNetworkScheduleWidget:()=>{},
    clickDateElement:()=>{ clicks++; ctx.autoSelectedDateIso="2027-02-05"; }
  });
  vm.runInContext(section("content.js","function setNetworkCalendarMonthYear","function safeStorageSet"),ctx);
  ctx.setNetworkCalendarMonthYear("2027-02-05");
  ctx.setNetworkCalendarMonthYear("2026-12-05");
  assert.equal(moves,2);
  ctx.findNetworkDateElement=()=>{ scans++; return {cell:{},target:{}}; };
  for(let i=0;i<20;i++) assert.equal(ctx.selectNetworkEarliestDate(),true);
  assert.equal(scans,1);
  assert.equal(clicks,1);
});

test("dates alone and zero capacity are not openings, visible counts can fill missing entries", () => {
  const state = {dates:["2027-01-02"], earliestDate:"2027-01-02", entries:[], totalSlots:0};
  const ctx = vm.createContext({
    networkScheduleState:state, window:{__VSM_NETWORK_DATA_MODE__:true},
    formatNetworkDate:x=>x, findCardEl:()=>({querySelectorAll:()=>[]}),
    getCurrentlyActiveDate:()=>null
  });
  vm.runInContext(section("content.js","function parseAppointmentSlotTable(","function readAvailability("),ctx);
  assert.equal(ctx.parseCalendarAndSlots({}).slots,"0");
  state.entries=[{time:"08:30",available:0}];
  assert.equal(ctx.parseCalendarAndSlots({}).slots,"0");
  state.entries.push({time:"09:30",available:3});
  state.totalSlots=3;
  assert.equal(ctx.parseCalendarAndSlots({}).slots,"3");
  assert.match(ctx.parseCalendarAndSlots({}).earliestLabel,/09:30/);
  state.entries=[];
  ctx.parseAppointmentSlotTable=(_,visible)=>({found:visible,slots:"5"});
  assert.equal(ctx.parseCalendarAndSlots({}).slots,"5");
});

test("heartbeat sends availability changes immediately and recovers after failure", async () => {
  const stored={}, calls=[];
  const ctx=vm.createContext({
    chrome:{storage:{local:{get:()=>stored,set:data=>Object.assign(stored,data),remove:k=>delete stored[k]}}},
    vsmGetConfig:()=>({}), post:(_,hb)=>({ok:calls.push(hb.available)!==2})
  });
  const src = fs.readFileSync(require.resolve("../../extension/background.js"),"utf8");
  vm.runInContext(src.slice(src.indexOf("async function handleHeartbeat(")),ctx);
  for(const available of [false,false,true,true,true]) await ctx.handleHeartbeat({category:"B1/B2",available});
  assert.deepEqual(calls,[false,true,true]);
  assert.equal(stored.lastMonitorCheck.available,true);
});

test("early and later member responses supply normalized category without replaying member details", () => {
  const messages = [], listeners = {}, stored = {};
  const ctx = vm.createContext({
    window: {addEventListener:(name, fn)=>listeners[name]=fn, postMessage:m=>messages.push(m)},
    location:{origin:"https://example.test"}, extractBiometrics:()=>({}),
    networkScheduleState:{category:"",entries:[]}, renderNetworkScheduleWidget:()=>{},
    safeStorageSet:obj=>Object.assign(stored,obj)
  });
  vm.runInContext([
    section("network-hook.js","const parseJson =","function extractValidDate"),
    section("network-hook.js","const sanitize =","function extractUniversalOfcAppointment"),
    section("content.js","function normalizeDetectedVisaCategory","async function runCategoryAutoDetection"),
    section("content.js","function applyNetworkData","window.addEventListener(\"message\"")
  ].join("\n"),ctx);
  for (const [kind, data, expected] of [
    ["members",{Members:[{VisaClassName:"F-1"}]},"F1/F2"],
    ["consularMembers",{Applicants:[{visaClassName:"H-4"}]},"H1B/H4"],
    ["members",{VisaClassName:"B2"},"B1/B2"]
  ]) {
    ctx.data=data;ctx.kind=kind;
    vm.runInContext("emit(kind, {...sanitize(kind,data),ofcTime:'10:00'})",ctx);
    listeners.VSM_CATEGORY_READY();
    const {payload}=messages.at(-1);
    assert.deepEqual(Object.keys(payload),["visaClassName"]);
    ctx.applyNetworkData("members",payload);
    assert.equal(ctx.detectVisaCategoryFromPage({autoDetectedCategory:"R1/R2"}),expected);
    assert.equal(stored.autoDetectedCategory,expected);
  }
  // The overview keeps the priority, while the community stays B1/B2.
  for (const member of [
    {VisaClassName:"B1/B2", VisaPriorityName:"Professional"},
    {VisaClassName:"B1/B2"},
    {VisaClassName:"B1/B2 Professional"},
    {VisaClassName:"B2"}
  ]) {
    ctx.data={Members:[member]};
    vm.runInContext('applyNetworkData("members",sanitize("members",data))',ctx);
    assert.equal(ctx.networkScheduleState.displayCategory,"B1/B2 Professional");
    assert.equal(ctx.networkScheduleState.category,"B1/B2");
  }
  ctx.applyNetworkData("members",{visaClassName:"B1/B2",visaPriority:"Business"});
  ctx.applyNetworkData("members",{visaClassName:"B1/B2"});
  assert.equal(ctx.networkScheduleState.displayCategory,"B1/B2 Business");
  assert.equal(ctx.networkScheduleState.category,"B1/B2");
  ctx.applyNetworkData("members",{visaClassName:"F1"});
  ctx.applyNetworkData("members",{visaClassName:"B1/B2"});
  assert.equal(ctx.networkScheduleState.displayCategory,"B1/B2");
});

test("network hook uses primary applicant priority, replays early data and ignores stale replies", async () => {
  const messages = [], listeners = {};
  const location = new URL("https://localhost/ofc-schedule/");
  class XHR {
    open() {}
    addEventListener(name, fn) { this[name] = fn; }
    send() {}
    reply(data) { this.responseType = "json"; this.response = data; this.load(); }
  }
  const window = {
    addEventListener(name, fn) { listeners[name]=fn; },
    postMessage(msg) { if (msg.kind.endsWith("embers")) messages.push(msg.payload); },
    async fetch(url) {
      return {url,clone:()=>({text:async()=>JSON.stringify({data:{Members:[
        {VisaClassName:"F1",IsPrimaryApplicant:false},
        {ApplicantId:"first",IsPrimaryApplicant:true,VisaClassName:"B1/B2",VisaPriorityName:"Professional"}
      ]}})})};
    }
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../../extension/network-hook.js"), "utf8"),
    {window,location,URL,Request,XMLHttpRequest:XHR,console:{debug(){}}});
  const ofc="/api/v1/schedule-group/query-family-members-ofc";
  await window.fetch(ofc);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(messages.at(-1)?.visaClassName,"B1/B2 Professional");
  function request() {
    const x=new XHR();
    x.open("GET","/api/v1/schedule-group/query-family-members-consular");
    x.send();
    return x;
  }
  const late=request();
  request().reply({Applicants:[{ApplicantId:"first",visaClassName:"B2"}]});
  listeners.VSM_CATEGORY_READY();
  assert.equal(messages.at(-1).visaPriority,"Professional");
  request().reply({result:{applicants:[
    {ApplicantId:"second",visaClassName:"B1/B2",isPrimary:true},
    {visaClassName:"B1/B2 Professional"}
  ]}});
  assert.equal(messages.at(-1).visaPriority,"Regular");
  late.reply({Members:[{VisaClassName:"H1B"}]});
  assert.equal(messages.at(-1).visaClassName,"B1/B2");
  request().reply({Members:[{VisaClassName:"B1/B2 Professional"}]});
  assert.equal(messages.at(-1).visaPriority,"Professional");
  request().reply({Members:[{VisaClassName:"B1/B2",VisaPriorityName:"Regular"}]});
  assert.equal(messages.at(-1).visaPriority,"Regular");
  for (const primary of [
    {VisaClassName:"B1/B2 Business"},
    {VisaClassName:"B1/B2", VisaPriorityName:"Business"},
    {VisaClassName:"B-1/B-2", visaCategoryName:"BUSINESS"},
    {VisaClassName:"B1B2", visaPriority:{Name:"Business"}}
  ]) {
    request().reply({Members:[{...primary, ApplicantId:"business", IsPrimary:true}, {VisaClassName:"B1/B2 Professional"}]});
    assert.equal(messages.at(-1).visaClassName,"B1/B2 Business");
    request().reply({Members:[{ApplicantId:"business",VisaClassName:"B1/B2"}]});
    listeners.VSM_CATEGORY_READY();
    assert.equal(messages.at(-1).visaPriority,"Business");
  }
  request().reply({Members:[{ApplicantId:"regular", VisaClassName:"B1/B2"}]});
  assert.equal(messages.at(-1).visaClassName,"B1/B2");
  for (const msg of messages) assert.ok(Object.keys(msg).every(k=>["visaClassName","visaPriority"].includes(k)));
});

test("tab timings separate portal latency from overview and alert processing", () => {
  const ctx=vm.createContext({performance:{now:()=>1000}});
  vm.runInContext(section("content.js","const loadTimes =","function resetNetworkScheduleDates"),ctx);
  ctx.updateLoadTimes({members:{start:10,end:130},days:{start:240,end:450},entries:{start:460,end:490}});
  vm.runInContext("loadTimes.members.overviewAt=200;loadTimes.entries.handoffAt=540",ctx);
  assert.deepEqual({...ctx.latestLoadTimes()},{members:120,days:210,entries:30,overview:70,handoff:50});
  ctx.updateLoadTimes({days:{start:700,end:850},entries:{start:460,end:490}});
  ctx.updateLoadTimes({days:{start:240,end:450},entries:{start:870,end:1100}});
  assert.deepEqual({...ctx.latestLoadTimes()},{members:120,days:150,overview:70});
});
