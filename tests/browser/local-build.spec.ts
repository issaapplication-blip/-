import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ORIGIN = "http://127.0.0.1:4173";

test("built PWA install controller is valid JavaScript", () => {
  const source = readFileSync(resolve(process.cwd(), "public/install-app.js"), "utf8");
  expect(() => new Function(source)).not.toThrow();
  expect(source).toContain('ua.indexOf("version/4.0")');
});

test("local production build renders Arabic RTL without JavaScript page errors", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ar-LB", viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.stack || error.message));
  const response = await page.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect(page.locator("body")).toBeVisible();
  expect(await page.locator("html").getAttribute("lang")).toBe("ar");
  expect(await page.locator("html").getAttribute("dir")).toBe("rtl");
  expect((await page.locator("body").innerText()).trim().length).toBeGreaterThan(50);
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(widths.content).toBeLessThanOrEqual(widths.viewport + 2);
  await expect(page.locator("[data-rafiq-install]")).toBeVisible();
  await page.waitForFunction(() => (window as any).__RAFIQ_INSTALL_CONTROLLER_V100__ === true);
  await page.locator("[data-rafiq-install]").first().click();
  await expect(page.locator("#installHint")).toBeVisible();
  expect(errors).toEqual([]);
  await context.close();
});

test("built PWA manifests and service worker retain the root scope", async ({ request }) => {
  for (const path of ["/manifest.json", "/manifest.webmanifest"]) {
    const response = await request.get(ORIGIN + path);
    expect(response.status()).toBe(200);
    const manifest = await response.json();
    expect(manifest.dir).toBe("rtl");
    expect(manifest.display).toBe("standalone");
    expect(manifest.scope).toBe("/");
  }
  const sw = await request.get(ORIGIN + "/sw.js");
  expect(sw.status()).toBe(200);
  expect(await sw.text()).toMatch(/var CACHE = ["']rafig-v\d{3}-\d{8}["']/);
});

test("private pages suppress referrer headers in browser-initiated requests", async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  for (const path of ["/admin.html", "/manager.html", "/dashboard.html", "/partner-management.html", "/partner-portal.html", "/agent.html"]) {
    await page.goto(ORIGIN + path, { waitUntil: "domcontentloaded" });
    expect(await page.locator('meta[name="referrer"]').getAttribute("content"), path).toBe("no-referrer");
    const probeUrl = ORIGIN + "/__referrer-policy-probe";
    let observedReferer = "not-requested";
    await page.route(probeUrl, async route => {
      observedReferer = route.request().headers().referer || "";
      await route.fulfill({ status: 200, body: "ok" });
    });
    await page.evaluate(async url => { await fetch(url, { cache: "no-store" }); }, probeUrl);
    expect(observedReferer, path).toBe("");
    await page.unroute(probeUrl);
  }
  await context.close();
});

    expect(await page.locator('meta[name="referrer"]').getAttribute("content"), path).toBe("no-referrer");
    expect(await page.evaluate(() => document.referrerPolicy), path).toBe("no-referrer");
  }
});
