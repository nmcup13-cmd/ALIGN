// Records the Demo Day screen capture of the REAL ALIGN system with Playwright.
//
// Setup (once, in align-app/):
//   npm i -D playwright
//   npx playwright install chromium
//
// Run (PowerShell, from align-app/):
//   $env:ALIGN_EMAIL="<test instructor email>"; $env:ALIGN_PASSWORD="<password>"
//   node ../docs/demo-day/tools/record-demo.mjs
//
// Optional env: ALIGN_URL (default production), COURSE (default 2565/127242),
//   DO_RECORD=1  -> also create a NEW teaching record + wait for AI (writes real data!)
//   WEEK (default 6), EVIDENCE (path to a small file to attach; a sample .txt is made if omitted)
//
// Output: demo-out/demo-raw.webm (1920x1080). The password is typed in a SEPARATE context that is
// not recorded, so it never appears on video. Convert + trim afterwards:
//   ffmpeg -i demo-out/demo-raw.webm -c:v libx264 -pix_fmt yuv420p -crf 22 -r 30 demo-out/demo-raw.mp4
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.ALIGN_URL ?? "https://align-app-sage.vercel.app";
const EMAIL = process.env.ALIGN_EMAIL;
const PASSWORD = process.env.ALIGN_PASSWORD;
const COURSE = process.env.COURSE ?? "2565/127242"; // curriculumId/code
const WEEK = process.env.WEEK ?? "6";
const DO_RECORD = process.env.DO_RECORD === "1";
const OUT = path.resolve("demo-out");
if (!EMAIL || !PASSWORD) throw new Error("Set ALIGN_EMAIL and ALIGN_PASSWORD first.");
if (!EMAIL.includes("@")) throw new Error("ALIGN_EMAIL must be a full email address (no < > brackets), e.g. name@gmail.com");
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/^page@.*\.webm$/.test(f)) fs.rmSync(path.join(OUT, f), { force: true }); // leftovers of failed runs

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: process.env.HEADED !== "1" }); // HEADED=1 to watch it run

// 1) Sign in in a context WITHOUT video, keep only the session.
const loginCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const lp = await loginCtx.newPage();
await lp.goto(`${BASE}/login`);
await lp.fill('input[type="email"]', EMAIL);
await lp.fill('input[type="password"]', PASSWORD);
await lp.click('button[type="submit"]');
try {
  await lp.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
} catch (e) {
  const shot = path.join(OUT, "login-fail.png");
  await lp.screenshot({ path: shot });
  const msg = (await lp.locator("body").innerText()).slice(0, 400);
  console.error("Login did not complete. Page says:\n" + msg + "\nScreenshot: " + shot);
  await browser.close();
  process.exit(1);
}
const statePath = path.join(OUT, "state.json");
await loginCtx.storageState({ path: statePath });
await loginCtx.close();

// 2) Recording context.
const ctx = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  storageState: statePath,
  recordVideo: { dir: OUT, size: { width: 1920, height: 1080 } },
});
// Bigger, crisper UI for the camera: CSS zoom (default 1.5 -> the 1920px frame lays out like 1280px).
const ZOOM = Number(process.env.ZOOM ?? 1.5);
// visible cursor dot (headless video has no pointer)
await ctx.addInitScript((zoom) => {
  addEventListener("DOMContentLoaded", () => {
    document.documentElement.style.zoom = String(zoom);
    const d = document.createElement("div");
    d.style.cssText =
      "position:fixed;z-index:99999;width:26px;height:26px;border-radius:50%;background:rgba(184,134,60,.55);border:3px solid #B8863C;pointer-events:none;transform:translate(-50%,-50%);left:-50px;top:-50px;transition:left .05s,top .05s";
    document.body.appendChild(d);
    addEventListener("mousemove", (e) => { d.style.left = e.clientX / zoom + "px"; d.style.top = e.clientY / zoom + "px"; });
  });
}, ZOOM);
const page = await ctx.newPage();
const click = async (locator) => {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 25 });
  await sleep(350);
  await locator.click();
};
const slowScroll = async (px, ms = 2500) => {
  const steps = 25;
  for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, px / steps); await sleep(ms / steps); }
};

// Scene A — dashboard (KPI, to-do, week strip)
await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
await sleep(3000);
await slowScroll(500);
await sleep(1500);

// Scene B — course page + CLO/PLO linking with AI suggestions
await page.goto(`${BASE}/courses/${COURSE}`, { waitUntil: "networkidle" });
await sleep(2500);
await slowScroll(900);
await sleep(2000);

// Scene C — teaching record + AI review
if (DO_RECORD) {
  await page.goto(`${BASE}/courses/${COURSE}/teaching-records/new`, { waitUntil: "networkidle" });
  await page.selectOption("select >> nth=0", WEEK);
  await click(page.getByPlaceholder(/Workshop/));
  await page.keyboard.type("การเล่าเรื่องด้วยสื่อใหม่และจริยธรรมการนำเสนอ", { delay: 60 });
  let evidence = process.env.EVIDENCE;
  if (!evidence) {
    evidence = path.join(OUT, "evidence-sample.txt");
    fs.writeFileSync(evidence, "หลักฐานตัวอย่างการสอน: สไลด์และใบงานการเล่าเรื่องด้วยสื่อใหม่");
  }
  await page.setInputFiles('input[type="file"]', evidence);
  await sleep(1200);
  await click(page.getByRole("button", { name: "บันทึกและให้ AI ประมวลผล" }));
  await page.waitForURL(/\/review/, { timeout: 120000 });
  await page.getByText("ผลจาก AI").first().waitFor({ timeout: 120000 });
} else {
  await page.goto(`${BASE}/courses/${COURSE}/teaching-records`, { waitUntil: "networkidle" });
  await sleep(1500);
  const reviewLink = page.getByRole("link", { name: /ยืนยันผล AI/ }).first();
  try {
    await reviewLink.waitFor({ timeout: 10000 });
  } catch {
    const msg = (await page.locator("body").innerText()).slice(0, 300);
    await ctx.close();
    await browser.close();
    throw new Error(
      "No teaching record found for course " + COURSE + " with this account. Use the account that OWNS the course " +
        "(instructors only see their own courses) or set COURSE=<curriculumId>/<code>. Page says: " + msg,
    );
  }
  // Hover the link for the camera, then open it by URL (more reliable than a synthetic click).
  const href = await reviewLink.getAttribute("href");
  const lb = await reviewLink.boundingBox();
  if (lb) await page.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2, { steps: 25 });
  await sleep(500);
  await page.goto(new URL(href, BASE).toString(), { waitUntil: "networkidle" });
  if (!/\/review/.test(page.url())) {
    const shot = path.join(OUT, "review-fail.png");
    await page.screenshot({ path: shot });
    console.error("Expected a /review page but landed on " + page.url() + " (screenshot: " + shot + ")");
    await ctx.close();
    await browser.close();
    process.exit(1);
  }
}
await sleep(2500);
const confirmBtn = page.getByRole("button", { name: "ยืนยัน", exact: true }).first();
if (await confirmBtn.count()) { await click(confirmBtn); await sleep(2500); }

// Scene D — CLO x week map
await page.goto(`${BASE}/courses/${COURSE}/clo-week-map`, { waitUntil: "networkidle" });
await sleep(4000);

// Scene E — back to dashboard
await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
await sleep(3000);

const video = page.video();
await ctx.close(); // flushes the video file
const raw = await video.path();
const dest = path.join(OUT, "demo-raw.webm");
fs.renameSync(raw, dest);
fs.rmSync(statePath, { force: true }); // session cookie — do not leave it around
await browser.close();
console.log("Saved", dest);
