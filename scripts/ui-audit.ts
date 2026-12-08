import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = "http://127.0.0.1:3000";
const SHOT_DIR = path.resolve(process.cwd(), "docs/screenshots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

interface AuditRow {
  route: string;
  viewport: string;
  status: "pass" | "fail";
  consoleErrors: number;
  pageErrors: number;
  failedRequests: number;
  overflowX: number;
  screenshot: string;
}

async function run() {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const results: AuditRow[] = [];

  async function auditRoute(
    page: any,
    route: string,
    viewport: { name: string; width: number; height: number },
    shotName: string
  ) {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedReqs: string[] = [];

    const onConsole = (msg: any) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    };
    const onPageError = (err: Error) => pageErrors.push(err.message);
    const onResponse = (res: any) => {
      if (res.status() >= 400 && !res.url().includes("/favicon")) {
        failedReqs.push(`${res.status()} ${res.url()}`);
      }
    };

    page.on("console", onConsole);
    page.on("pageerror", onPageError);
    page.on("response", onResponse);

    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(`${BASE}${route}`, { waitUntil: "networkidle", timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(500);

    const overflowX = await page.evaluate(
      () => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)
    );

    const shotPath = path.join(SHOT_DIR, shotName);
    await page.screenshot({ path: shotPath, fullPage: false });

    page.off("console", onConsole);
    page.off("pageerror", onPageError);
    page.off("response", onResponse);

    const status = consoleErrors.length === 0 && pageErrors.length === 0 && failedReqs.length === 0 && overflowX <= 2 ? "pass" : "fail";
    if (status === "fail") {
      console.log(`FAIL ${route} (${viewport.name}):`, { consoleErrors, pageErrors, failedReqs, overflowX });
    } else {
      console.log(`PASS ${route} (${viewport.name}) overflowX=${overflowX}`);
    }

    results.push({
      route,
      viewport: viewport.name,
      status,
      consoleErrors: consoleErrors.length,
      pageErrors: pageErrors.length,
      failedRequests: failedReqs.length,
      overflowX,
      screenshot: `docs/screenshots/${shotName}`,
    });
  }

  // 1. Public screens
  const pubCtx = await browser.newContext();
  const pubPage = await pubCtx.newPage();
  await auditRoute(pubPage, "/", { name: "desktop-1440", width: 1440, height: 900 }, "landing-desktop.png");
  await auditRoute(pubPage, "/", { name: "mobile-390", width: 390, height: 844 }, "landing-mobile.png");
  await auditRoute(pubPage, "/login", { name: "desktop-1440", width: 1440, height: 900 }, "login-desktop.png");
  await auditRoute(pubPage, "/signup", { name: "desktop-1440", width: 1440, height: 900 }, "signup-desktop.png");
  await auditRoute(pubPage, "/privacy", { name: "desktop-1440", width: 1440, height: 900 }, "privacy-desktop.png");
  await pubCtx.close();

  // 2. Authenticated Clinic Owner (Smile Studio Dental)
  const appCtx = await browser.newContext();
  const appPage = await appCtx.newPage();
  await appPage.setViewportSize({ width: 1440, height: 900 });
  await appPage.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await appPage.fill("#login-email", "owner@smilestudio.demo");
  await appPage.fill("#login-password", "Demo@12345");
  await Promise.all([
    appPage.waitForURL("**/app", { timeout: 15000, waitUntil: "commit" }),
    appPage.click('button[type="submit"]'),
  ]);
  await appPage.waitForTimeout(600);

  await auditRoute(appPage, "/app", { name: "desktop-1440", width: 1440, height: 900 }, "today-queue-desktop.png");
  await auditRoute(appPage, "/app", { name: "mobile-390", width: 390, height: 844 }, "today-queue-mobile.png");
  await auditRoute(appPage, "/app/patients", { name: "desktop-1440", width: 1440, height: 900 }, "patients-desktop.png");
  await auditRoute(appPage, "/app/follow-ups", { name: "desktop-1440", width: 1440, height: 900 }, "followups-desktop.png");
  await auditRoute(appPage, "/app/analytics", { name: "desktop-1440", width: 1440, height: 900 }, "analytics-desktop.png");
  await auditRoute(appPage, "/app/templates", { name: "desktop-1440", width: 1440, height: 900 }, "templates-desktop.png");
  await auditRoute(appPage, "/app/vocabulary", { name: "desktop-1440", width: 1440, height: 900 }, "vocabulary-desktop.png");
  await auditRoute(appPage, "/app/formulary", { name: "desktop-1440", width: 1440, height: 900 }, "formulary-desktop.png");
  await auditRoute(appPage, "/app/activity", { name: "desktop-1440", width: 1440, height: 900 }, "activity-desktop.png");
  await auditRoute(appPage, "/app/settings", { name: "desktop-1440", width: 1440, height: 900 }, "settings-desktop.png");
  await auditRoute(appPage, "/app/design-system", { name: "desktop-1440", width: 1440, height: 900 }, "design-system-desktop.png");

  // Open first consult workspace
  await appPage.goto(`${BASE}/app`, { waitUntil: "networkidle" });
  const firstConsultHref = await appPage.locator('a[href^="/app/consults/"]').first().getAttribute("href");
  if (firstConsultHref) {
    const cleanId = firstConsultHref.replace("/record", "");
    await auditRoute(appPage, cleanId, { name: "desktop-1440", width: 1440, height: 900 }, "consult-workspace-desktop.png");
  }
  await appCtx.close();

  // 3. Platform Admin (Zero PHI)
  const adminCtx = await browser.newContext();
  const adminPage = await adminCtx.newPage();
  await adminPage.setViewportSize({ width: 1440, height: 900 });
  await adminPage.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await adminPage.fill("#login-email", "admin@lipi.demo");
  await adminPage.fill("#login-password", "Demo@12345");
  await Promise.all([
    adminPage.waitForURL("**/admin", { timeout: 15000, waitUntil: "commit" }),
    adminPage.click('button[type="submit"]'),
  ]);
  await auditRoute(adminPage, "/admin", { name: "desktop-1440", width: 1440, height: 900 }, "admin-console-desktop.png");
  await adminCtx.close();

  await browser.close();

  fs.writeFileSync(path.resolve(process.cwd(), "docs/ui-audit-results.json"), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => r.status === "fail");
  console.log(`\nUI Audit complete: ${results.length - failed.length}/${results.length} passed.`);
  if (failed.length > 0) process.exit(1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
