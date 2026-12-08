import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = "http://127.0.0.1:3000";
const TMP_DIR = "/tmp/lipi-video-raw";
fs.rmSync(TMP_DIR, { recursive: true, force: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

async function run() {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  // Pre-authenticate in a temporary context to get the session cookie cleanly so the recording starts right on the product!
  const authCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const authPage = await authCtx.newPage();
  await authPage.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await authPage.getByText("Dr. Meera Kulkarni").click();
  await Promise.all([
    authPage.waitForURL("**/app", { timeout: 15000, waitUntil: "commit" }),
    authPage.click('button[type="submit"]'),
  ]);
  await authPage.waitForSelector('a[href^="/app/consults/"]', { timeout: 15000 });
  const storageState = await authCtx.storageState();

  // Also grab a fresh signed patient link so scene 4 is instant
  await authPage.getByRole("button", { name: "Signed" }).click();
  await authPage.waitForTimeout(400);
  await authPage.locator('a:has-text("Open record")').first().click();
  await authPage.waitForURL(/\/app\/consults\/[^/]+$/, { timeout: 15000, waitUntil: "commit" });
  await authPage.getByRole("button", { name: /Print & Share/i }).click();
  await authPage.getByRole("button", { name: /Create patient phone link/i }).click();
  await authPage.waitForSelector('a[href*="/p/"]', { timeout: 10000 });
  const patUrl = (await authPage.locator('a[href*="/p/"]').getAttribute("href"))!;
  const last4 = ((await authPage.locator("strong").last().textContent()) || "0101").trim();
  await authCtx.close();

  // Now open the RECORDING context at crisp 1280x720
  const recCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState,
    recordVideo: { dir: TMP_DIR, size: { width: 1280, height: 720 } },
  });
  const page = await recCtx.newPage();

  // Scene 1 (0–5s): Today's OPD Queue
  await page.goto(`${BASE}/app`, { waitUntil: "networkidle" });
  await page.waitForSelector('a[href^="/app/consults/"]', { timeout: 15000 });
  await page.waitForTimeout(2800);

  // Scene 2 (5–10s): Check in patient -> Open Recorder
  await page.getByRole("button", { name: /Check in patient/i }).click();
  await page.waitForSelector("select option", { state: "attached", timeout: 10000 });
  await page.waitForTimeout(1400);
  await page.getByRole("button", { name: /Start consult now/i }).click();
  await page.waitForURL("**/record", { timeout: 15000, waitUntil: "commit" });
  await page.waitForTimeout(1400);

  // Scene 3 (10–16s): Run simulated Kannada-English consult
  await page.getByRole("button", { name: /Run simulated consult/i }).click();
  await page.waitForSelector("text=tooth 36", { timeout: 10000 });
  await page.waitForTimeout(3200);

  // Scene 4 (16–24s): Structure into SOAP Note -> Evidence Highlight -> Prescription -> Instructions
  await Promise.all([
    page.waitForURL(/\/app\/consults\/[^/]+$/, { timeout: 15000, waitUntil: "commit" }),
    page.getByRole("button", { name: /Finish & structure note/i }).click(),
  ]);
  await page.waitForTimeout(2200);

  const evidenceChip = page.locator('button[title="Jump to transcript evidence"]').first();
  if (await evidenceChip.isVisible()) {
    await evidenceChip.click();
    await page.waitForTimeout(1800);
  }

  await page.getByRole("button", { name: /Prescription/i }).click();
  await page.waitForTimeout(2200);

  await page.getByRole("button", { name: /Patient Instructions/i }).click();
  await page.waitForTimeout(2000);

  // Scene 5 (24–30s): Signed Patient Copy in Kannada (phone verification -> handout)
  await page.goto(patUrl, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  await page.fill('input[inputmode="numeric"]', last4);
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: /View my clinic copy/i }).click();
  await page.waitForSelector("text=Prepared with Lipi", { timeout: 10000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.scrollBy({ top: 260, behavior: "smooth" }));
  await page.waitForTimeout(2500);

  const videoPath = await page.video()?.path();
  await recCtx.close();
  await browser.close();

  console.log("RECORDED_WEBM=" + videoPath);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
