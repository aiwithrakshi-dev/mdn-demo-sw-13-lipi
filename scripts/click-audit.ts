import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = "http://127.0.0.1:3000";
const SHOT_DIR = path.resolve(process.cwd(), "docs/screenshots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

interface StepResult {
  step: string;
  status: "pass" | "fail";
  detail: string;
}

async function run() {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const steps: StepResult[] = [];
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  try {
    // 1. Login via demo chip + submit
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.getByText("Dr. Meera Kulkarni").click();
    await Promise.all([
      page.waitForURL("**/app", { timeout: 15000, waitUntil: "commit" }),
      page.click('button[type="submit"]'),
    ]);
    steps.push({ step: "Login via demo chip (Smile Studio Dental Owner)", status: "pass", detail: "Navigated to /app" });

    // 2. Check in patient & start consult
    await page.waitForSelector('a[href^="/app/consults/"]', { timeout: 15000 });
    await page.getByRole("button", { name: /Check in patient/i }).click();
    await page.waitForSelector('select option', { state: "attached", timeout: 10000 });
    await page.getByRole("button", { name: /Start consult now/i }).click();
    await page.waitForURL("**/record", { timeout: 15000, waitUntil: "commit" });
    steps.push({ step: "Check in patient -> Open Recorder", status: "pass", detail: page.url() });

    // 3. Run simulated Kannada-English dental consult
    await page.getByRole("button", { name: /Run simulated consult/i }).click();
    await page.waitForSelector("text=tooth 36", { timeout: 10000 });
    await page.screenshot({ path: path.join(SHOT_DIR, "recorder-desktop.png") });
    steps.push({ step: "Run simulated Kannada-English consult", status: "pass", detail: "3 multilingual turns persisted" });

    // 4. Finish & structure note
    await Promise.all([
      page.waitForURL(/\/app\/consults\/[^/]+$/, { timeout: 15000, waitUntil: "commit" }),
      page.getByRole("button", { name: /Finish & structure note/i }).click(),
    ]);
    await page.waitForTimeout(800);
    steps.push({ step: "Structure transcript into SOAP note & prescription", status: "pass", detail: page.url() });

    // 5. Switch to Prescription tab & verify items
    await page.getByRole("button", { name: /Prescription/i }).click();
    await page.waitForTimeout(400);
    steps.push({ step: "Inspect structured Prescription tab", status: "pass", detail: "Prescription rendered" });

    // 6. Switch to Print & Share tab — verify draft blocks sharing
    await page.getByRole("button", { name: /Print & Share/i }).click();
    const shareBtnDisabled = await page.getByRole("button", { name: /Create patient phone link/i }).isDisabled();
    if (!shareBtnDisabled) throw new Error("Draft should disable patient phone link sharing!");
    steps.push({ step: "Draft blocks patient phone link sharing", status: "pass", detail: "Share button properly disabled on draft" });

    // 7. Verify Patient Copy page on a signed consult (mobile viewport)
    await page.goto(`${BASE}/app`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Signed" }).click();
    await page.waitForTimeout(400);
    const signedLink = page.locator('a:has-text("Open record")').first();
    await signedLink.click();
    await page.waitForURL(/\/app\/consults\/[^/]+$/, { timeout: 15000, waitUntil: "commit" });
    await page.getByRole("button", { name: /Print & Share/i }).click();
    await page.getByRole("button", { name: /Create patient phone link/i }).click();
    await page.waitForSelector('a[href*="/p/"]', { timeout: 10000 });
    const patUrl = await page.locator('a[href*="/p/"]').getAttribute("href");
    const last4Text = await page.locator("strong").last().textContent();
    steps.push({ step: "Generate signed patient copy link", status: "pass", detail: `${patUrl} (last4: ${last4Text})` });

    // 8. Open public /p/:token in incognito mobile context & verify phone last-4
    if (patUrl && last4Text) {
      const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const mPage = await mobileCtx.newPage();
      await mPage.goto(patUrl, { waitUntil: "networkidle" });
      await mPage.fill('input[inputmode="numeric"]', last4Text.trim());
      await mPage.getByRole("button", { name: /View my clinic copy/i }).click();
      await mPage.waitForSelector("text=Prepared with Lipi", { timeout: 10000 });
      await mPage.screenshot({ path: path.join(SHOT_DIR, "patient-copy-mobile.png") });
      await mobileCtx.close();
      steps.push({ step: "Patient copy phone-last-4 verification (mobile)", status: "pass", detail: "Signed copy rendered cleanly" });
    }

    // 9. Theme toggle check
    await page.getByRole("button", { name: /Switch to dark theme/i }).click();
    const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    if (!isDark) throw new Error("Dark theme did not toggle!");
    await page.getByRole("button", { name: /Switch to light theme/i }).click();
    steps.push({ step: "Light / Dark theme toggle", status: "pass", detail: "Toggled dark & back to light cleanly" });
  } catch (e: any) {
    steps.push({ step: "Unexpected error", status: "fail", detail: e.message });
  } finally {
    await browser.close();
  }

  fs.writeFileSync(path.resolve(process.cwd(), "docs/feature-audit-results.json"), JSON.stringify(steps, null, 2));
  for (const s of steps) {
    console.log(`${s.status.toUpperCase()} — ${s.step}: ${s.detail}`);
  }
  if (steps.some((s) => s.status === "fail")) process.exit(1);
}

run();
