// Scratch (demo video plan, Task 4): live captures of the real site for the demo video. Not part of the build.
// Every page is captured at 1920 px wide and double sharpness, in tiles (a tall page would pass the browser's image limit),
// with the places the video points at (steps, decisions, counts) measured from the page itself, never typed by hand.
//   ego-browser nodejs < spikes/demo_capture.mjs        (HOUR=2026-11-28/0800 picks the newscast hour for the news beat)
const fs = await import("node:fs/promises");
const B = "https://patient-mountain-3400.fly.storage.tigris.dev";
const OUT = "/Users/tarikmoody/Projects/station-one/video/public/demo/shots";
const HOUR = "2026-11-28/0800";  // the news beat's hour: a lead story that is low-stakes and attributed
const TABLE_DAY = "2026-11-27";
const TILE = 2160;  // CSS px per tile; at 2x that is 3840 x 4320 px

const H = "main h1, main h2, main h3";
const PAGES = [
  { name: "front", path: "/index.html", marks: { heads: H, count: ".count", box: ".box", lead: ".lead", item: ".item" } },
  { name: "hour", path: `/h/${HOUR}/index.html`, marks: { heads: H, lead: ".lead", item: ".item", count: ".count", box: ".box" } },
  { name: "control", path: "/control-room/index.html", marks: { heads: H, tile: ".tile", step: ".step", tool: ".step .tool", post: ".post", score: ".post .score", card: ".card" } },
  { name: "rhythm", path: "/radio/rhythm-lab/index.html", marks: { heads: "main h1, main h2", onnow: ".onnow", brk: ".brk", trk: ".trk", box: ".box" } },
  { name: "meeting", path: "/radio/rhythm-lab/meeting/index.html", marks: { heads: H, act: ".act", p: ".act .p, .p", board: ".board", row: "main table tbody tr", rowTitle: "main table tbody tr td:first-child b" } },
  { name: "how", path: "/radio/rhythm-lab/how-it-works/index.html", marks: { heads: H, clocks: ".clocks", never: ".never", split: ".split" } },
  { name: "jazz", path: "/radio/jazz/index.html", marks: { heads: "main h1, main h2", onnow: ".onnow", brk: ".brk" } },
  { name: "shows", path: "/shows/index.html", marks: { heads: H, show: ".show" } },
  { name: "tableshow", path: "/shows/the-table/index.html", marks: { heads: H, ep: ".ep", record: ".record" } },
  { name: "table", path: `/table/${TABLE_DAY}/index.html`, marks: { heads: H, listen: ".listen", round: ".round", verdict: ".verdict", claim: ".claim" } },
  { name: "about", path: "/about/index.html", marks: { heads: H, agent: ".agent", rule: ".rule div" } },
];
const PHONE = [
  { name: "front-phone", path: "/index.html", marks: { heads: H, lead: ".lead", item: ".item" } },
  { name: "hour-phone", path: `/h/${HOUR}/index.html`, marks: { heads: H, lead: ".lead", item: ".item" } },
];

const task = await taskSpace("demo captures");
const page = task.page("p1");

async function settle() {
  await page.waitForSelector("main");
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.evaluate(async () => {  // walk the page so lazy images load, then wait for them
    for (let y = 0; y < document.documentElement.scrollHeight; y += 800) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
    scrollTo(0, 0);
    await Promise.race([  // an image that never loads must not hold the capture: 4 s at most
      Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))),
      new Promise((r) => setTimeout(r, 4000))]);
    return true;
  });
}

async function capture({ name, path, marks }, w, h, dpr, mobile) {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile });
  await page.goto(B + path);
  await settle();
  const bar = await page.evaluate(() => {  // the pinned player bar is captured on its own, then hidden for the tiles
    const el = document.querySelector("#wone-player");
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  const shot = async (file, clip) => {
    const r = await page.cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { ...clip, scale: 1 } });
    await fs.writeFile(`${OUT}/${file}`, Buffer.from(r.data, "base64"));
    return file;
  };
  const out = { name, path, w, dpr, captured: new Date().toISOString() };
  if (bar && bar.h > 0) out.bar = { src: await shot(`${name}-bar.png`, { x: 0, y: bar.y, width: w, height: bar.h }), h: bar.h };
  await page.evaluate(() => { const s = document.createElement("style"); s.textContent = "#wone-player{display:none!important}"; document.head.append(s); return true; });
  const info = await page.evaluate((sel) => {
    const rect = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height), text: e.textContent.replace(/\s+/g, " ").trim().slice(0, 400) }; };
    const marks = {};
    for (const [k, s] of Object.entries(sel)) marks[k] = [...document.querySelectorAll(s)].slice(0, 400).map(rect).filter((r) => r.w > 0 && r.h > 0);
    return { h: document.documentElement.scrollHeight, title: document.title, marks, text: document.querySelector("main").innerText.replace(/\s+/g, " ").slice(0, 8000) };
  }, marks);
  out.h = info.h; out.title = info.title; out.marks = info.marks; out.text = info.text; out.tiles = [];
  for (let y = 0, i = 0; y < info.h; y += TILE, i++) out.tiles.push({ src: await shot(`${name}-${i}.png`, { x: 0, y, width: w, height: Math.min(TILE, info.h - y) }), y, h: Math.min(TILE, info.h - y) });
  return out;
}

await fs.mkdir(OUT, { recursive: true });
const shots = {};
for (const p of PAGES) { shots[p.name] = await capture(p, 1920, 1080, 2, false); console.log(p.name, shots[p.name].h, shots[p.name].tiles.length, "tiles"); }
for (const p of PHONE) { shots[p.name] = await capture(p, 390, 844, 3, true); console.log(p.name, shots[p.name].h, shots[p.name].tiles.length, "tiles"); }
// The story the news beat taps: the hour's first story page, and where its source link sits.
const story = shots.hour.marks.lead.length ? await page.evaluate(() => true) : null;
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 2, mobile: false });
await page.goto(`${B}/h/${HOUR}/index.html`);
await settle();
const storyPath = await page.evaluate(() => { const a = document.querySelector('main a[href*="/s/"]'); return a ? new URL(a.href).pathname : null; });
if (storyPath) {
  shots.story = await capture({ name: "story", path: storyPath, marks: { heads: H, source: ".sources a, .source a, a[rel~='noopener']", score: ".score, .jev", listen: "[data-play]" } }, 1920, 1080, 2, false);
  shots["story-phone"] = await capture({ name: "story-phone", path: storyPath, marks: { heads: H, source: ".sources a, .source a, a[rel~='noopener']" } }, 390, 844, 3, true);
  console.log("story", storyPath, shots.story.h);
}
await page.cdp("Emulation.clearDeviceMetricsOverride", {});
await fs.writeFile(`${OUT}/shots.json`, JSON.stringify(shots, null, 1));
console.log("wrote shots.json", Object.keys(shots).length, "pages", story);
