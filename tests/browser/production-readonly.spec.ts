import { test, expect } from "@playwright/test";

const BASE = process.env.BASE_URL || "https://rafiq-lebanon.pages.dev";
const ORIGIN = "https://rafiq-lebanon.pages.dev";
const routes = [
  "/", "/404.html", "/admin.html", "/agent.html", "/barcode.html", "/laboratories.html", "/join-laboratory", "/join-radiology", "/join-physiotherapy", "/join-medical-equipment", "/manager",
  "/batroun.html", "/beirut.html", "/caregiver-work.html", "/caregivers.html",
  "/clinical-studies.html", "/dashboard.html", "/dinniyeh.html", "/elderly-care.html",
  "/faq.html", "/guide-after-hospital.html", "/guide-caregiver-vs-nurse.html",
  "/guide-choose-caregiver.html", "/guide-elderly-home.html", "/guide.html",
  "/home-nursing.html", "/home-physiotherapy.html", "/hospitals.html", "/index.html",
  "/install.html", "/join-laboratory.html", "/join-medical-equipment.html",
  "/join-physiotherapy.html", "/join-radiology.html", "/koura.html", "/lebanon.html",
  "/manager.html", "/map.html", "/medical-equipment.html", "/nursing-work.html",
  "/offline.html", "/partner-management.html", "/partner-portal.html", "/patient-care.html",
  "/physiotherapy.html", "/radiology.html", "/regions.html", "/research-library.html",
  "/services.html", "/tripoli.html", "/zgharta.html"
];

test.beforeAll(() => {
  const target = new URL(BASE);
  if (target.origin !== ORIGIN || target.protocol !== "https:" || target.pathname !== "/") {
    throw new Error("Production QA is pinned to the official RAFIQ origin only.");
  }
});

test.describe("Read-only production HTTP route inventory", () => {
  for (const route of routes) {
    test(`HTTP 200 and same-origin response: ${route}`, async ({ request }) => {
      const response = await request.get(new URL(route, ORIGIN).toString(), { timeout: 30000 });
      expect(response.status(), route).toBe(200);
      expect(new URL(response.url()).origin, route).toBe(ORIGIN);
      const type = response.headers()["content-type"] || "";
      expect(type, route).toMatch(/text\/html/i);
      const body = await response.text();
      expect(body.length, route).toBeGreaterThan(250);
    });
  }
});


test("homepage internal links resolve on the official origin", async ({ request }) => {
  const response = await request.get(ORIGIN + "/");
  expect(response.status()).toBe(200);
  const html = await response.text();
  const hrefs = [...html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map(match => match[1]);
  const urls = [...new Set(hrefs.map(href => new URL(href, ORIGIN)).filter(url => url.origin === ORIGIN && !url.pathname.startsWith("/#")))];
  for (const url of urls) {
    const result = await request.get(url.toString(), { timeout: 30000 });
    expect(result.status(), url.pathname + url.search).toBeLessThan(400);
  }
});

test("PWA manifest and service worker are served with valid metadata", async ({ request }) => {
  const htmlResponse = await request.get(ORIGIN + "/");
  expect(htmlResponse.status()).toBe(200);
  const html = await htmlResponse.text();
  expect(html).toMatch(/<html[^>]*lang=["']ar["']/i);
  expect(html).toMatch(/<html[^>]*dir=["']rtl["']/i);
  expect(html).toMatch(/rel=["']manifest["']/i);

  for (const path of ["/manifest.json", "/manifest.webmanifest"]) {
    const response = await request.get(ORIGIN + path);
    expect(response.status(), path).toBe(200);
    const manifest = await response.json();
    expect(manifest.name).toContain("RAFIQ");
    expect(manifest.dir).toBe("rtl");
    expect(manifest.display).toBe("standalone");
    expect(manifest.scope).toBe("/");
    expect(manifest.start_url).toMatch(/^\//);
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  }

  const sw = await request.get(ORIGIN + "/sw.js");
  expect(sw.status()).toBe(200);
  const source = await sw.text();
  expect(source).toMatch(/var CACHE = ["']rafig-v\d{3}-\d{8}["']/);
  expect(source).toContain("self.clients.claim()");
  expect(source).toContain("Never cache API responses or private/admin surfaces");
});


test("unauthenticated admin and partner surfaces expose only their login gates", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ar-LB" });
  const page = await context.newPage();

  await page.goto(ORIGIN + "/admin.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#auth")).toBeVisible();
  await expect(page.locator("#googleLogin")).toBeVisible();
  await expect(page.locator("#dashboard")).toBeHidden();
  await expect(page.locator("#adminQuickNav")).toBeHidden();

  await page.goto(ORIGIN + "/manager.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#auth")).toBeVisible();
  await expect(page.locator("#googleLogin")).toBeVisible();
  await expect(page.locator("#dashboard")).toBeHidden();

  await page.goto(ORIGIN + "/partner-management.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator("#googleLogin")).toBeVisible();
  await expect(page.locator("#app")).toBeHidden();

  await page.goto(ORIGIN + "/partner-portal.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator("#loginBtn")).toBeVisible();
  await expect(page.locator("#portal")).toBeHidden();

  await context.close();
});

test("private pages carry no-store and noindex metadata", async ({ request }) => {
  const privatePages = ["/admin.html", "/dashboard.html", "/manager.html", "/partner-management.html", "/partner-portal.html"];
  if (process.env.GITHUB_EVENT_NAME === "push") privatePages.push("/agent.html");
  for (const path of privatePages) {
    const response = await request.get(ORIGIN + path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers["x-rafiq-private-page"] || "", path).toBe("protected");
    expect(headers["cache-control"] || "", path).toMatch(/no-store/i);
    const html = await response.text();
    expect(html, path).toMatch(/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i);
    if (headers["x-robots-tag"]) expect(headers["x-robots-tag"], path).toMatch(/noindex/i);
    if (process.env.GITHUB_EVENT_NAME === "push") expect(headers["referrer-policy"] || "", path).toBe("no-referrer");
  }
});

test("homepage renders Arabic RTL and remains within mobile and desktop viewport widths", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ar-LB", viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));
  const response = await page.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect(page.locator("body")).toBeVisible();
  expect(await page.locator("html").getAttribute("lang")).toBe("ar");
  expect(await page.locator("html").getAttribute("dir")).toBe("rtl");
  expect((await page.locator("body").innerText()).trim().length).toBeGreaterThan(50);
  const mobileWidth = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(mobileWidth.content).toBeLessThanOrEqual(mobileWidth.viewport + 2);

  await page.setViewportSize({ width: 1365, height: 900 });
  const desktopWidth = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(desktopWidth.content).toBeLessThanOrEqual(desktopWidth.viewport + 2);
  if (process.env.GITHUB_EVENT_NAME === "push") expect(pageErrors).toEqual([]);
  await context.close();
});

test("deployed PWA install controller parses and responds to the install button", async ({ page }) => {
  test.skip(process.env.GITHUB_EVENT_NAME !== "push", "Production code fix is verified after deployment, not before merge.");
  const script = await page.request.get(ORIGIN + "/install-app.js");
  expect(script.status()).toBe(200);
  const source = await script.text();
  expect(() => new Function(source)).not.toThrow();
  expect(source).toContain('ua.indexOf("version/4.0")');
  await page.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => (window as any).__RAFIQ_INSTALL_CONTROLLER_V103__ === true);
  const button = page.locator("[data-rafiq-install], #installApp, .admin-install-btn").first();
  await expect(button).toBeVisible();
  await button.click();
  await expect(page.locator("[data-rafiq-install-hint], #installHint")).toBeVisible();
});

test("browser can register the production service worker at the existing root scope", async ({ page }) => {
  await page.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
  const registration = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return { supported: false, scope: "", scriptURL: "" };
    let reg = await navigator.serviceWorker.getRegistration("/");
    if (!reg) reg = await navigator.serviceWorker.register("/sw.js");
    return { supported: true, scope: reg.scope, scriptURL: reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || "" };
  });
  expect(registration.supported).toBe(true);
  expect(registration.scope).toBe(ORIGIN + "/");
  expect(registration.scriptURL).toContain("/sw.js");
});


test("production uses only the canonical RAFIQ logo asset", async ({ request }) => {
  const pages = ["/", "/admin.html", "/laboratories.html", "/radiology.html", "/physiotherapy.html", "/medical-equipment.html", "/pharmacies.html"];
  for (const path of pages) {
    const response = await request.get(ORIGIN + path);
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html, path).toContain("/assets/rafiq/logo-rafiq.png");
    expect(html, path).not.toContain("/assets/rafig-logo.png");
  }
  const logo = await request.get(ORIGIN + "/assets/rafiq/logo-rafiq.png");
  expect(logo.status()).toBe(200);
  expect(logo.headers()["content-type"] || "").toMatch(/image\/png/i);
  const retired = await request.get(ORIGIN + "/assets/rafig-logo.png", { maxRedirects: 0 });
  expect(retired.status()).toBe(301);
  const legacyTarget = new URL(retired.headers()["location"] || "", ORIGIN);
  expect(legacyTarget.pathname).toBe("/assets/rafiq/logo-rafiq.png");
});

test("production security headers protect public and private RAFIQ pages", async ({ request }) => {
  const publicResponse = await request.get(ORIGIN + "/");
  expect(publicResponse.status()).toBe(200);
  const publicHeaders = publicResponse.headers();
  expect(publicHeaders["strict-transport-security"] || "").toMatch(/max-age=31536000/i);
  expect(publicHeaders["x-content-type-options"]).toBe("nosniff");
  expect(publicHeaders["x-frame-options"]).toBe("DENY");
  expect(publicHeaders["content-security-policy"] || "").toContain("frame-ancestors 'none'");

  for (const path of ["/admin.html", "/dashboard.html", "/manager.html", "/partner-management.html", "/partner-portal.html", "/agent.html"]) {
    const response = await request.get(ORIGIN + path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers["cache-control"] || "", path).toMatch(/no-store/i);
    if (process.env.GITHUB_EVENT_NAME === "push") expect(headers["referrer-policy"] || "", path).toBe("no-referrer");
    else expect(headers["referrer-policy"] || "", path).not.toBe("");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["content-security-policy"] || "", path).toContain("frame-ancestors 'none'");
  }
});

test("production install controller remains parseable and contains the Android WebView guard", async ({ request }) => {
  const response = await request.get(ORIGIN + "/install-app.js");
  expect(response.status()).toBe(200);
  const source = await response.text();
  expect(() => new Function(source)).not.toThrow();
  expect(source).toContain('ua.indexOf("version/4.0")');
});


test("production homepage is informational and contains no partner application form", async ({ request }) => {
  const response = await request.get(ORIGIN + "/");
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).not.toContain('id="rafigPartnerApplication"');
  expect(html).not.toContain('id="rafigPartnerApplicationForm"');
  expect(html).toContain("لا تُرسل منها طلبات انضمام أو نماذج تسجيل");
  for (const path of ["/laboratories.html", "/radiology.html", "/physiotherapy.html", "/medical-equipment.html"]) {
    expect(html).toContain('href="' + path + '"');
  }
});

test("production partner forms stay separate from informational specialty pages and provide local writing assistance", async ({ browser }) => {
  const approved = [
    { path: "/laboratories.html", form: "/join-laboratory.html", title: /المختبرات الطبية/, hasFormLink: false },
    { path: "/radiology.html", form: "/join-radiology.html", title: /مراكز الأشعة والتصوير الطبي/, hasFormLink: false },
    { path: "/physiotherapy.html", form: "/join-physiotherapy.html", title: /مراكز العلاج الفيزيائي والتأهيل/, hasFormLink: false },
    { path: "/medical-equipment.html", form: "/join-medical-equipment.html", title: /بيع وتأجير المعدات الطبية/, hasFormLink: false }
  ];
  const context = await browser.newContext({ locale: "ar-LB", viewport: { width: 390, height: 844 } });
  for (const item of approved) {
    const page = await context.newPage();
    const response = await page.goto(ORIGIN + item.path, { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toContainText(item.title);
    if (item.hasFormLink === false) {
      // The approved public-directory change keeps the intake route but removes its CTA.
      await expect(page.locator('a[href="' + item.form + '"]')).toHaveCount(0);
    } else {
      await expect(page.locator('a[href="' + item.form + '"]')).toBeVisible();
    }
    await expect(page.locator("#rafigPartnerApplication")).toHaveCount(0);
    await page.goto(ORIGIN + item.form, { waitUntil: "domcontentloaded" });
    await expect(page.locator("#rafigPartnerApplicationForm")).toBeVisible();
    await expect(page.locator('#rafigPartnerApplication input[name="name"]')).toBeVisible();
    await expect(page.locator('#rafigPartnerApplication input[name="contact_email"]')).toBeVisible();
    await expect(page.locator('#rafigPartnerApplication textarea[name="services"]')).toBeVisible();
    await expect(page.locator('#rafigPartnerApplication input[name="terms_accepted"]')).toBeVisible();
    await expect(page.locator("#rafigPartnerWritingAssistant")).toBeVisible();
    await page.locator('input[name="name"]').fill("مؤسسة تجريبية");
    await page.locator('select[name="region"]').selectOption({ label: "طرابلس" });
    await page.locator('input[name="address"]').fill("طرابلس - شارع تجريبي");
    await page.locator('input[name="public_phone"]').fill("+961 70 000 000");
    await page.locator('textarea[name="services"]').fill("تحاليل الدم\nالفحوصات الكيميائية");
    await page.locator("#rafigWritingGenerate").click();
    await expect(page.locator("#rafigWritingOutput")).toHaveValue(/مؤسسة تجريبية/);
    await page.locator("#rafigWritingInsert").click();
    await expect(page.locator('textarea[name="description"]')).toHaveValue(/مؤسسة تجريبية/);
    expect(await page.locator("html").getAttribute("dir")).toBe("rtl");
    await page.close();
  }
  const physio = await context.newPage();
  const response = await physio.goto(ORIGIN + "/physiotherapy.html", { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect(physio.locator("h1")).toContainText(/مراكز العلاج الفيزيائي/);
  await expect(physio.locator("#rafigPartnerApplication")).toHaveCount(0);
  await expect(physio.locator("#rafigPartnerApplicationForm")).toHaveCount(0);
  // The public category page must not expose the dedicated partner intake CTA.
  await expect(physio.locator('a[href="/join-physiotherapy.html"]')).toHaveCount(0);
  await physio.close();
  await context.close();
});

test("the four exact approved specialty URLs remain reachable with their original query strings", async ({ request }) => {
  test.skip(process.env.GITHUB_EVENT_NAME !== "push", "Run after the Pages release is deployed.");
  const aliasOrigin = "https://ui-rafiq-global-header-and-s-es7i.rafiq-lebanon.pages.dev";
  const cases = [
    { path: "/laboratories.html?utm_source=chatgpt.com", title: /المختبرات الطبية/ },
    { path: "/radiology.html?utm_source=chatgpt.com", title: /مراكز الأشعة والتصوير الطبي/ },
    { path: "/physiotherapy.html?utm_source=chatgpt.com", title: /مراكز العلاج الفيزيائي/ },
    { path: "/medical-equipment.html?utm_source=chatgpt.com", title: /بيع وتأجير المعدات الطبية/ }
  ];
  for (const item of cases) {
    const url = aliasOrigin + item.path;
    const response = await request.get(url, { timeout: 30000 });
    expect(response.status(), item.path).toBe(200);
    const requested = new URL(url);
    const resolved = new URL(response.url());
    expect([aliasOrigin, ORIGIN]).toContain(resolved.origin);
    expect([requested.pathname, requested.pathname.replace(/\.html$/, "")]).toContain(resolved.pathname);
    expect(resolved.search).toBe(requested.search);
    const html = await response.text();
    expect(html).toMatch(item.title);
  }
});
