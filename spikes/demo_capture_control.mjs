// Scratch (demo video plan, Task 4): the control room as it was published for an earlier build (one with stories).
// The live control room only shows the latest build; a quiet hour shows none aired. This loads the live page and swaps in
// the <main> the station itself published for that hour (pulled from the Sprite's run folder, read only), the same swap
// shell.js does on navigation, then captures it like the other pages. The video labels it with its own hour.
//   ego-browser nodejs < spikes/demo_capture_control.mjs
const fs = await import("node:fs/promises");
const B = "https://patient-mountain-3400.fly.storage.tigris.dev";
const DEMO = "/Users/tarikmoody/Projects/station-one/video/public/demo";
const html = await fs.readFile(`${DEMO}/raw/control-0800.html`, "utf8");
const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
const task = await taskSpace("demo captures");
const page = task.page("p1");
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 2, mobile: false });
await page.goto(B + "/control-room/index.html");
await page.waitForSelector("main");
await page.evaluate((m) => { document.querySelector("main").innerHTML = m; const s = document.createElement("style"); s.textContent = "#wone-player{display:none!important}"; document.head.append(s); return true; }, main);
await page.evaluate(() => document.fonts.ready.then(() => true));
const info = await page.evaluate(() => {
  const rect = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height), text: e.textContent.replace(/\s+/g, " ").trim().slice(0, 400) }; };
  const marks = {};
  for (const [k, s] of Object.entries({ heads: "main h1, main h2, main h3", tile: ".tile", step: ".step", tool: ".step .tool", post: ".post", score: ".post .score", card: ".card", badge: ".badge" }))
    marks[k] = [...document.querySelectorAll(s)].slice(0, 400).map(rect).filter((r) => r.w > 0 && r.h > 0);
  return { h: document.documentElement.scrollHeight, marks };
});
const r = await page.cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1920, height: info.h, scale: 1 } });
await fs.writeFile(`${DEMO}/shots/control8-0.png`, Buffer.from(r.data, "base64"));
const shots = JSON.parse(await fs.readFile(`${DEMO}/shots/shots.json`, "utf8"));
shots.control8 = { name: "control8", path: "/control-room/index.html (8:00 am build, Nov 28)", w: 1920, dpr: 2, captured: new Date().toISOString(), h: info.h, marks: info.marks, tiles: [{ src: "control8-0.png", y: 0, h: info.h }] };
await fs.writeFile(`${DEMO}/shots/shots.json`, JSON.stringify(shots, null, 1));
await page.cdp("Emulation.clearDeviceMetricsOverride", {});
console.log("control8", info.h, info.marks.tile.map((t) => t.text).join(" | "));
