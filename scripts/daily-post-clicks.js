const fs = require("node:fs");
const path = require("node:path");
const mongoose = require("mongoose");
const Click = require("../models/PostClick");

function bounds(now) {
  const end = Math.floor((now + 19800000) / 86400000) * 86400000 - 19800000;
  return { $gte: new Date(end - 86400000), $lt: new Date(end) };
}

const Event = require("../models/Event");
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

function dateKey(value) {
  const s = String(value || "").trim().replace(/,/g,"").replace(/\s+/g," ");
  let key = s;
  const m = s.match(/^(\d{1,2})[ -]([a-z]{3,9})[ -](\d{4})$/i);
  if (m) {
    const month = months.findIndex(x=>x.toLowerCase()===m[2].slice(0,3).toLowerCase())+1;
    key = [m[3], String(month).padStart(2,"0"), m[1].padStart(2,"0")].join("-");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !Number.isFinite(Date.parse(key))) return "";
  return new Date(key).toISOString().slice(0,10) === key ? key : "";
}
function label(key) {
  const [y,m,d] = key.split("-");
  return Number(d)+" "+months[Number(m)-1]+" "+y;
}

function report(day, rows, openings) {
  const cities = new Map();
  function city(raw) {
    const name = String(raw || "").toUpperCase().replace(/ (VAC|CONSULAR|OFC|CONSULATE)$/,"")
      .replace(/[^A-Z0-9 .()/-]/g,"").trim().replace(/^DELHI$/,"NEW DELHI") || "UNKNOWN";
    if (!cities.has(name)) cities.set(name,{name,count:0,ofc:new Map(),interview:new Map()});
    return cities.get(name);
  }
  let total = 0, incomplete = false;
  for (const r of rows) {
    city(r._id).count += r.count;
    total += r.count;
  }
  for (const e of openings) {
    const kind = /consular|interview/i.test(e.pageType || e.location) ? "interview"
      : /ofc|vac/i.test(e.pageType || e.location) ? "ofc" : "";
    if (!kind || !e.location) { incomplete = true; continue; }
    const at = new Date(e.detectedAt ?? e.at).getTime();
    for (const raw of e.dates || [e.earliestDate]) {
      const date = dateKey(raw);
      if (!date || date < day) { incomplete = true; continue; }
      const times = city(e.location)[kind];
      times.set(date, Math.min(times.get(date) ?? Infinity, Number.isFinite(at) ? at : Infinity));
    }
  }
  const list = [...cities.values()].sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name));
  const hits = list.filter(c=>c.ofc.size || c.interview.size).length;
  const status = hits ? hits+" of "+list.length+" cities with dates detected"
    : incomplete ? "Slot details incomplete" : total ? "No slots detected" : "No records received";
  return {total, list, hits, status, incomplete};
}

function dateLines(times) {
  const lines = [];
  for (const [date, at] of [...times].sort((a,b)=>a[1]-b[1] || a[0].localeCompare(b[0]))) {
    const minute = Math.floor(at/60000);
    const month = date.slice(0,7);
    const prev = lines.at(-1);
    if (prev && prev.minute===minute && prev.month===month && prev.days.length<4) {
      prev.days.push(Number(date.slice(-2)));
    } else {
      const time = Number.isFinite(at) ? new Date(at).toLocaleTimeString("en-US", {
        timeZone:"Asia/Kolkata", hour:"numeric", minute:"2-digit", hour12:true
      }) : "Time unavailable";
      lines.push({minute,month,time,days:[Number(date.slice(-2))],suffix:label(date).split(" ").slice(1).join(" ")});
    }
  }
  return lines;
}

function poster(day, rows, openings=[], sample=false) {
  const {total,list,hits,status,incomplete} = report(day,rows,openings);
  const ink="#102746", teal="#79ead5", muted="#506780";
  const parts=[];
  function text(x,y,size,value,color=ink,weight=600,width=0) {
    const fit=width && String(value).length*size*.62>width ? ' textLength="'+width+'" lengthAdjust="spacingAndGlyphs"' : "";
    parts.push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+'"'+fit+'>'+value+'</text>');
  }
  function rect(x,y,w,h,fill) {
    parts.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>');
  }
  rect(0,0,1080,460,ink);
  text(60,88,31,"USA VISA SLOTS UPDATES",teal,700);
  if (sample) text(812,88,24,"SAMPLE DATA",teal);
  text(60,188,60,"H1B / H4 appointment dates","#fff",700);
  text(60,247,28,"Observed on "+label(day)+"  ·  Full day, IST","#cedbee",400);
  text(60,353,73,total ? total.toLocaleString("en-IN") : "—","#fff",700,320);
  text(60,406,26,total?"Location changes":"Click data unavailable",teal,400);
  text(424,351,hits?68:48,hits?hits+" of "+list.length:status,"#fff",700,596);
  text(424,406,26,hits?"Cities with dates detected":incomplete?"Some dates could not be verified":total?"Across recorded H1B / H4 checks":"Tracking coverage unverified",teal,400);
  const columns=[58,293,435,730];
  ["CITY","CLICKS","OFC DATES","INTERVIEW DATES"].forEach((v,i)=>text(columns[i],544,22,v,muted));
  let y=573;
  rect(58,y,964,2,"#dae4ee");
  for (const c of list) {
    const groups=[dateLines(c.ofc),dateLines(c.interview)];
    const lines=Math.max(1,...groups.map(g=>g.length));
    const mid=y+57;
    text(58,mid,27,c.name.toLowerCase().replace(/\b\w/g,x=>x.toUpperCase()),ink,600,218);
    text(293,mid,27,c.count?c.count.toLocaleString("en-IN"):"—");
    groups.forEach((dates,i)=>{
      if (!dates.length) text(columns[i+2],mid,23,incomplete?"Unverified":"None detected",muted,400);
      dates.forEach((g,j)=>{
        text(columns[i+2],mid+80*j,25,g.days.join(", ")+" "+g.suffix,"#007568",700,272);
        text(columns[i+2],mid+80*j+32,22,g.time,muted,500);
      });
    });
    y+=120+80*(lines-1);
    rect(58,y,964,2,"#dae4ee");
  }
  y+=36;
  rect(58,y,964,126,"#dff4f1");
  rect(58,y,6,126,"#078877");
  text(85,y+49,25,hits?"Times show when each date was first detected that day (IST).":status+".",ink,600);
  text(85,y+91,24,incomplete?"Some alert details could not be verified.":hits?"OFC and interview dates are independent. Availability can change.":total?"This covers synced reports only. Availability can change.":"Tracking coverage is unverified. Availability is unknown.",ink,400);
  text(58,y+196,21,"Every location change counts, even when no dates appear.",muted,400);
  if (sample) text(835,y+196,21,"EXAMPLE ONLY",muted);
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="'+(y+248)+'" font-family="Segoe UI,Arial,sans-serif"><rect width="100%" height="100%" fill="#f3f7fc"/>'+parts.join("\n")+"</svg>";
}
async function main() {
  const range = bounds(Date.now());
  const day = new Date(+range.$gte + 19800000).toISOString().slice(0,10);
  const uri = require("../config/env").mongoUri;
  if (!uri) throw Error("Missing database configuration");
  await mongoose.connect(uri, { autoCreate:false, autoIndex:false, serverSelectionTimeoutMS:8000 });
  const rows = await Click.aggregate([{ $match:{ at:range } }, { $group:{ _id:"$location", count:{ $sum:1 } } }]);
  const openings = await Event.find({
    detectedAt:range, group:"H1B/H4", available:true, source:"extension",
    reason:{ $nin:["manual-test","test"] }
  }).select("location pageType earliestDate detectedAt -_id").lean();
  const sightings = await Click.Sighting.find({ at:range }).select("location at dates -_id").lean();
  for (const sighting of sightings) openings.push(sighting);
  const dest = path.resolve(__dirname, "../../.local-reports");
  fs.mkdirSync(dest, { recursive:true });
  const file = path.join(dest, "h1b-h4-"+day+".svg");
  fs.writeFileSync(file, poster(day, rows, openings));
  console.log(JSON.stringify({ day, file, status:report(day,rows,openings).status, recorded:rows.reduce((n,r)=>n+r.count,0) }));
}
if (require.main === module) {
  const timeout = setTimeout(() => {
    console.error("Report unavailable: database timeout");
    process.exit(1);
  }, 30000);
  main().catch(err => {
  console.error("Report unavailable:", err.name);
  process.exitCode = 1;
  }).finally(async () => {
    await mongoose.disconnect();
    clearTimeout(timeout);
  });
}
module.exports = { bounds, poster, report };

