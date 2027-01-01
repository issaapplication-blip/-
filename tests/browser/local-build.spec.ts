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
  await page.waitForFunction(() => (window as any).__RAFIQ_INSTALL_CONTROLLER_V103__ === true);
  await page.locator("[data-rafiq-install]").first().click();
  await expect(page.locator("#installHint")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(page.locator("[data-rafiq-install]")).toBeHidden();
  await expect(page.locator("#installHint")).toBeHidden();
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
  const swSource = await sw.text();
  expect(swSource).toMatch(/var CACHE = ["']rafig-v\d{3}-\d{8}["']/);
  expect(swSource).toContain('"/steps-to-calories.html"');
  expect(swSource).toContain('"/js/steps-to-calories.js?v=1"');
  expect(swSource).toContain('"/js/locales/es.js?v=80"');
});

test("built public pages use the canonical RAFIQ logo asset", async ({ request, browser }) => {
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
  expect(logo.headers()["content-type"] || "").toContain("image/png");
  const retired = await request.get(ORIGIN + "/assets/rafig-logo.png");
  expect(retired.status()).toBe(404);

  const context = await browser.newContext({ locale: "ar-LB", viewport: { width: 390, height: 844 } });
  for (const path of ["/join-laboratory.html", "/join-radiology.html", "/join-physiotherapy.html", "/join-medical-equipment.html"]) {
    const page = await context.newPage();
    await page.goto(ORIGIN + path, { waitUntil: "domcontentloaded" });
    await expect(page.locator(".rafig-join-brand img[src='/assets/rafiq/logo-rafiq.png']")).toBeVisible();
    await expect(page.locator('header.card img[src="/assets/rafiq/logo-rafiq.png"]')).toHaveCount(0);
    await page.close();
  }
  await context.close();
});

test("built Cloudflare headers keep no-referrer scoped to private pages", () => {
  const headers = readFileSync(resolve(process.cwd(), "dist/_headers"), "utf8");
  expect(headers).toContain("Referrer-Policy: no-referrer");
  expect(headers).not.toContain("Referrer-Policy: strict-origin-when-cross-origin");
  for (const path of ["/admin.html", "/dashboard.html", "/manager.html", "/partner-management.html", "/partner-portal.html", "/agent.html"]) {
    const start = headers.indexOf(path + "\n");
    expect(start, path).toBeGreaterThanOrEqual(0);
    const next = headers.indexOf("\n\n", start);
    const block = headers.slice(start, next < 0 ? undefined : next);
    expect(block, path).toContain("Referrer-Policy: no-referrer");
  }
});


test("Spanish can be selected as an additional locale while the other language options remain available", async ({ page }) => {
  await page.goto(ORIGIN + "/?lang=es", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.lang === "es" && document.documentElement.dir === "ltr");
  await expect(page.locator(".ra-lang-btn")).toContainText("Español");
  await expect(page.locator('[data-i18n="home.mission.access.title"]')).toHaveText("🔎 Acceso a la información");
  await page.locator('[data-bottom-action="language"]').click();
  for (const code of ["ar", "en", "fr", "it", "de", "es"]) {
    await expect(page.locator(`.ra-lang-menu button[data-lang="${code}"]`)).toBeVisible();
  }
  await page.locator('.ra-lang-menu button[data-lang="fr"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await page.locator('[data-bottom-action="language"]').click();
  await page.locator('.ra-lang-menu button[data-lang="es"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("Spanish locale bundle loads, switches the document to LTR, and translates the shared navigation", async ({ page }) => {
  await page.goto(ORIGIN + "/?lang=es", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.lang === "es" && document.documentElement.dir === "ltr");
  await expect(page.locator(".ra-lang-btn")).toContainText("Español");
  await expect(page.locator('[data-bottom-action="services"]')).toBeVisible();
  await expect(page.locator('#rafiq-service-overview')).toBeVisible();
  await expect(page.locator('#rafiq-service-overview a[href="/radiology.html"]')).toBeVisible();
  await page.locator('[data-bottom-action="services"]').click();
  await expect(page.locator('#rafiq-services-dialog a[href="/radiology.html"]')).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator('#rafiq-services-dialog')).not.toBeVisible();
  await page.locator('[data-bottom-action="language"]').click();
  await expect(page.locator('.ra-lang-menu button[data-lang="es"]')).toBeVisible();
  await page.locator('.ra-lang-menu button[data-lang="es"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("homepage is informational and routes users to all four unchanged specialty pages", async ({ page }) => {
  await page.goto(ORIGIN + "/?lang=ar", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#rafigPartnerApplication")).toHaveCount(0);
  await expect(page.locator("#rafigPartnerApplicationForm")).toHaveCount(0);
  await expect(page.locator("#rafiq-service-overview")).toBeVisible();
  await expect(page.locator("#dailyWelcome")).not.toBeEmpty();
  for (const path of ["/laboratories.html", "/radiology.html", "/physiotherapy.html", "/medical-equipment.html"]) {
    await expect(page.locator('#rafiq-service-overview a[href="' + path + '"]')).toBeVisible();
  }
  await page.locator('[data-bottom-action="services"]').click();
  for (const path of ["/laboratories.html", "/radiology.html", "/physiotherapy.html", "/medical-equipment.html"]) {
    await expect(page.locator('#rafiq-services-dialog a[href="' + path + '"]')).toHaveCount(0);
  }
  for (const path of ["/caregiver-work.html", "/nursing-work.html", "/home-physiotherapy.html"]) {
    await expect(page.locator('#rafiq-services-dialog a[href="' + path + '"]')).toBeVisible();
  }
});

test("homepage keeps search at the upper left, RAFIQ assistant at the upper right, and language in the bottom navigation", async ({ page }) => {
  await page.goto(ORIGIN + "/?lang=ar", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.lang === "ar");
  await expect(page.locator("#rafiq-search-open")).toBeVisible();
  const assistant = page.locator("#rafig-nav-assistant .fab");
  await expect(assistant).toBeVisible();
  await expect(assistant).toContainText("مساعد RAFIQ");
  await expect(page.locator('.rafiq-bottom-nav [data-bottom-action="language"]')).toBeVisible();
  const navItems = page.locator(".rafiq-bottom-nav > *");
  await expect(navItems).toHaveCount(4);
  const navTops = await navItems.evaluateAll(items => items.map(item => Math.round(item.getBoundingClientRect().top)));
  expect(Math.max(...navTops) - Math.min(...navTops)).toBeLessThanOrEqual(1);
  await expect(page.locator(".topbar-menu")).toHaveCount(0);
  const searchBox = await page.locator("#rafiq-search-open").boundingBox();
  const assistantBox = await assistant.boundingBox();
  const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
  expect(searchBox).not.toBeNull();
  expect(assistantBox).not.toBeNull();
  expect(searchBox!.x).toBeLessThan(viewportWidth / 2);
  expect(assistantBox!.x + assistantBox!.width).toBeGreaterThan(viewportWidth / 2);
});

test("partner intake forms stay separate from informational specialty pages and provide local Arabic writing help", async ({ browser }) => {
  const cases = [
    { path: "/laboratories.html", form: "/join-laboratory.html", formPage: "/join-laboratory.html", title: /المختبرات الطبية/, hasIntakeLink: false },
    { path: "/radiology.html", form: "/join-radiology", formPage: "/join-radiology.html", title: /مراكز الأشعة والتصوير الطبي/, hasIntakeLink: false },
    { path: "/medical-equipment.html", form: "/join-medical-equipment", formPage: "/join-medical-equipment.html", title: /بيع وتأجير المعدات الطبية/, hasIntakeLink: false },
    { path: "/physiotherapy.html", form: "/join-physiotherapy", formPage: "/join-physiotherapy.html", title: /مراكز العلاج الفيزيائي/, hasIntakeLink: false }
  ];
  for (const item of cases) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "ar-LB" });
    const response = await page.goto(ORIGIN + item.path, { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toContainText(item.title);
    if (item.hasIntakeLink === false) {
      await expect(page.locator('a[href="' + item.form + '"]')).toHaveCount(0);
    } else {
      await expect(page.locator('a[href="' + item.form + '"]')).toBeVisible();
    }
    await expect(page.locator("#rafigPartnerApplication")).toHaveCount(0);
    await page.goto(ORIGIN + item.formPage, { waitUntil: "domcontentloaded" });
    await expect(page.locator("#rafigPartnerApplicationForm")).toBeVisible();
    await expect(page.locator("#rafigPartnerApplicationForm input[name=name]")).toBeVisible();
    await expect(page.locator("#rafigPartnerApplicationForm input[name=contact_email]")).toBeVisible();
    await expect(page.locator("#rafigPartnerApplicationForm textarea[name=services]")).toBeVisible();
    await expect(page.locator("#rafigPartnerApplicationForm input[name=terms_accepted]")).toBeVisible();
    await expect(page.locator("#rafigPartnerApplication")).toContainText("تراجع إدارة RAFIQ");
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
    await page.close();
  }

});


test("Match with Care guide is featured without collecting care requests, and walking remains in the three-dot menu", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ar-LB", viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const care = await page.goto(ORIGIN + "/elderly-care.html", { waitUntil: "domcontentloaded" });
  expect(care?.status()).toBe(200);
  await expect(page.locator("h1")).toContainText("رعاية كبار السن والعائلة");
  await expect(page.getByText(/تخص المملكة المتحدة/)).toBeVisible();
  await expect(page.locator('a[href="https://matchwithcare.co.uk/"]')).toBeVisible();
  await expect(page.locator('form[action*="care"], form#careRequestForm, form[data-care-request]')).toHaveCount(0);
  await expect(page.getByText(/لا يختار RAFIQ مقدم رعاية/)).toBeVisible();

  await page.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#elderly-care-feature")).toBeHidden();
  await page.locator('[data-bottom-action="services"]').click();
  const menu = page.locator("#rafiq-services-dialog");
  await expect(menu.locator('a[href="/elderly-care.html"]')).toBeVisible();
  await expect(menu.locator('a[href="/walking-challenge.html"]')).toBeVisible();
  await menu.locator('a[href="/walking-challenge.html"]').click();
  await expect(page).toHaveURL(/walking-challenge\.html$/);
  await expect(page.locator("h1")).toContainText("تحدّي المشي المجتمعي");
  await context.close();
});


test("steps-to-calories page calculates estimates, records locally, and stays responsive", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ar-LB", viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.stack || error.message));
  const response = await page.goto(ORIGIN + "/steps-to-calories.html", { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "حاسبة الخطوات والسعرات" })).toBeVisible();
  await page.locator("#steps").fill("5000");
  await page.locator("#weightKg").fill("70");
  await page.locator("#heightCm").fill("170");
  await page.locator("#pace").selectOption("moderate");
  await page.locator("#saveHistory").check();
  await page.locator('#walkingForm button[type="submit"]').click();
  await expect(page.locator("#walkingResults")).toBeVisible();
  await expect(page.locator("#distanceResult")).not.toHaveText("—");
  await expect(page.locator("#durationResult")).not.toHaveText("—");
  await expect(page.locator("#caloriesResult")).not.toHaveText("—");
  await expect(page.locator("#historyList")).toContainText(/5000|5,000|٥٬٠٠٠/);
  await page.locator("#targetCalories").fill("100");
  await page.locator('#calorieForm button[type="submit"]').click();
  await expect(page.locator("#stepsEstimateResult")).toBeVisible();
  await expect(page.locator("#stepsEstimate")).not.toHaveText("—");
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(widths.content).toBeLessThanOrEqual(widths.viewport + 2);
  expect(errors).toEqual([]);
  await context.close();
});

test("steps calculator is linked from the homepage and shared three-dot menu", async ({ page }) => {
  await page.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
  await page.locator('[data-bottom-action="services"]').click();
  await expect(page.locator('#rafiq-services-dialog a[href="/steps-to-calories.html"]')).toBeVisible();
});


test("steps calculator keeps opt-out activity in session without writing local history", async ({ page }) => {
  await page.goto(ORIGIN + "/steps-to-calories.html", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#saveHistory")).not.toBeChecked();
  await page.locator("#steps").fill("5000");
  await page.locator("#weightKg").fill("70");
  await page.locator("#heightCm").fill("170");
  await page.locator('#walkingForm button[type="submit"]').click();
  await expect(page.locator("#goalProgress")).toHaveAttribute("aria-valuenow", "83");
  const savedLog = await page.evaluate(() => localStorage.getItem("rafiq.steps-calories.log.v1"));
  expect(savedLog).toBeNull();
});


test("Spanish translates headings and document titles across the public route set", async ({ page }) => {
  const cases = [
    { path: "/", phrase: "Acceso a la información" },
    { path: "/laboratories.html", phrase: "Laboratorios médicos" },
    { path: "/radiology.html", phrase: "Centros de radiología e imágenes médicas" },
    { path: "/physiotherapy.html", phrase: "Centros de fisioterapia y rehabilitación" },
    { path: "/medical-equipment.html", phrase: "Venta y alquiler de equipos médicos" },
    { path: "/hospitals.html", phrase: "Hospitales en Líbano" },
    { path: "/pharmacies.html", phrase: "Directorio de medicamentos y farmacias en Líbano" },
    { path: "/clinical-studies.html", phrase: "Estudios clínicos en Líbano" },
    { path: "/elderly-care.html", phrase: "Atención a personas mayores y familias" },
    { path: "/walking-challenge.html", phrase: "Reto comunitario de caminata" },
    { path: "/research-library.html", phrase: "Biblioteca médica y científica" },
    { path: "/nutrition.html", phrase: "Seguimiento nutricional y cálculo de calorías" },
    { path: "/faq.html", phrase: "Preguntas frecuentes sobre el directorio de RAFIQ" },
    { path: "/guide.html", phrase: "¿Cómo se utiliza el directorio de RAFIQ?" },
    { path: "/search.html", phrase: "Buscar en el directorio médico de RAFIQ" },
    { path: "/join-laboratory.html", phrase: "Solicitar la inclusión de un laboratorio médico" },
    { path: "/join-radiology.html", phrase: "Centros de radiología e imágenes médicas" },
    { path: "/join-physiotherapy.html", phrase: "Solicitar la inclusión de un centro de fisioterapia" },
    { path: "/join-medical-equipment.html", phrase: "Solicitar la inclusión de un proveedor de equipos médicos" }
  ];
  for (const item of cases) {
    const response = await page.goto(ORIGIN + item.path + "?lang=es", { waitUntil: "domcontentloaded" });
    expect(response?.status(), item.path).toBe(200);
    await page.waitForFunction(() => document.documentElement.lang === "es" && document.documentElement.dir === "ltr");
    await expect(page.locator("main"), item.path).toContainText(item.phrase);
    if (item.path === "/research-library.html") {
      await expect(page.locator("main")).toContainText("Biblioteca médica y científica");
      await expect(page.locator("main .ra-untranslated")).toHaveCount(0);
      await expect(page.locator("main")).toContainText("Límites de uso y privacidad");
    }
  }
  await page.goto(ORIGIN + "/?lang=es", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.lang === "es");
  await page.locator('[data-bottom-action="language"]').click();
  await page.locator('.ra-lang-menu button[data-lang="ar"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});


test("Spanish translates full specialty-page introductions, dynamic directory states, and install hints", async ({ page }) => {
  const cases = [
    { path: "/laboratories.html", phrase: "Esta página ofrece un directorio informativo de laboratorios médicos" },
    { path: "/radiology.html", phrase: "Esta página ofrece un directorio informativo de centros de radiología" },
    { path: "/physiotherapy.html", phrase: "Esta página ofrece un directorio informativo de centros de fisioterapia" },
    { path: "/medical-equipment.html", phrase: "Esta página ofrece un directorio informativo de proveedores" }
  ];
  for (const item of cases) {
    await page.goto(ORIGIN + item.path + "?lang=es", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".lead")).toContainText(item.phrase);
    const lead = await page.locator(".lead").innerText();
    expect(lead).not.toMatch(/[\u0600-\u06FF]/);
  }
  await page.goto(ORIGIN + "/?lang=es", { waitUntil: "domcontentloaded" });
  await expect.poll(() => page.evaluate(() => (window as any).RAFIQ_I18N?.current)).toBe("es");
  const translations = await page.evaluate(() => {
    const i18n = (window as any).RAFIQ_I18N;
    return {
      directory: i18n.translate("دليل الجهات والخدمات", "es"),
      ads: i18n.translate("الإعلانات المعتمدة لهذا الاختصاص", "es"),
      noPartners: i18n.translate("لا توجد جهات معتمدة منشورة حالياً ضمن هذه الفئة.", "es"),
      install: i18n.translate("أصبح RAFIQ جاهزاً للتثبيت على هذا الجهاز. اضغط زر «تثبيت الصفحة» لفتح نافذة التثبيت المباشرة.", "es")
    };
  });
  expect(translations.directory).toBe("Directorio de proveedores y servicios");
  expect(translations.ads).toBe("Anuncios aprobados para esta especialidad");
  expect(translations.noPartners).toContain("no hay proveedores aprobados");
  expect(translations.install).toContain("RAFIQ está listo para instalarse");
  await page.evaluate(() => window.dispatchEvent(new Event("beforeinstallprompt", { cancelable: true })));
  await expect(page.locator("#installHint")).toContainText("RAFIQ está listo para instalarse");
});


test("pharmacy search groups the same medicine card while preserving distinct official registration variants", async ({ page }) => {
  const records = [
    { id: "med-1", name: "TESTMED", brand_name: "TESTMED", active_ingredient: "Ingredient X", strength: "10mg", dosage_form: "tablet", presentation: "30 tablets", atc_code: "A01AA01", registration_number: "REG-111", moph_code: "MOPH-111", manufacturer: "Company A", country: "Lebanon", public_price_lbp: 1000, public_price_usd: 1, price_effective_date: "2026-12-03", registration_verified_at: "2026-12-19T10:00:00Z" },
    { id: "med-2", name: "TESTMED", brand_name: "TESTMED", active_ingredient: "Ingredient X", strength: "10mg", dosage_form: "tablet", presentation: "30 tablets", atc_code: "A01AA01", registration_number: "REG-222", moph_code: "MOPH-222", manufacturer: "Company B", country: "France", public_price_lbp: 1000, public_price_usd: 1, price_effective_date: "2026-12-03", registration_verified_at: "2026-12-19T11:00:00Z" },
    { id: "med-3", name: "TESTMED", brand_name: "TESTMED", active_ingredient: "Ingredient X", strength: "20mg", dosage_form: "tablet", presentation: "30 tablets", atc_code: "A01AA01", registration_number: "REG-333", moph_code: "MOPH-333", manufacturer: "Company C", country: "Lebanon", public_price_lbp: 1500, public_price_usd: 1.5, price_effective_date: "2026-12-03", registration_verified_at: "2026-12-19T12:00:00Z" },
    { id: "med-4", name: "TESTMED", brand_name: "TESTMED", active_ingredient: null, strength: "10mg", dosage_form: "tablet", presentation: "30 tablets", atc_code: "A01AA01", registration_number: "REG-444", moph_code: "MOPH-444", manufacturer: "Company D", country: "Lebanon", public_price_lbp: 1000, public_price_usd: 1, price_effective_date: "2026-12-03", registration_verified_at: "2026-12-19T13:00:00Z" }
  ];
  await page.addInitScript((seed) => {
    const makeQuery = (table: string) => {
      const result = { data: table === "rafiq_medication_catalog" ? seed : [], error: null };
      const query: any = {
        select() { return this; }, eq() { return this; }, not() { return this; },
        neq() { return this; }, order() { return this; }, limit() { return Promise.resolve(result); },
        ilike() { return this; }, gte() { return this; }, in() { return this; }, gt() { return this; }
      };
      return query;
    };
    (window as any).supabase = { createClient: () => ({ from: (table: string) => makeQuery(table) }) };
  }, records);
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2", route => route.abort());
  const response = await page.goto(ORIGIN + "/pharmacies.html", { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await page.waitForFunction(() => document.querySelectorAll("#results .result").length === 3);
  await expect(page.locator("#results .result h3")).toHaveCount(3);
  const text = await page.locator("#results").innerText();
  expect(text).toContain("REG-111");
  expect(text).toContain("REG-222");
  expect(text).toContain("MOPH-111");
  expect(text).toContain("MOPH-222");
  expect(text).toContain("Company A");
  expect(text).toContain("Company B");
  expect(text).toContain("REG-333");
  expect(text).toContain("REG-444");
  expect(text).toContain("تم توحيد بطاقة الدواء");
});


test("premium design system loads on all nine templates at mobile, tablet and desktop widths", async ({ browser }) => {
  const routes = [
    "/",
    "/laboratories.html",
    "/radiology.html",
    "/physiotherapy.html",
    "/medical-equipment.html",
    "/partner-portal.html",
    "/admin.html",
    "/manager.html",
    "/research-library.html"
  ];
  const widths = [390, 768, 1440];
  const context = await browser.newContext({ locale: "ar-LB" });
  const page = await context.newPage();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      const response = await page.goto(ORIGIN + route, { waitUntil: "domcontentloaded" });
      expect(response?.status(), route + " at " + width + "px").toBe(200);
      await expect(page.locator('link[rel="stylesheet"][href*="rafig-premium.css"]'), route).toHaveCount(1);
      await page.waitForFunction(() => Array.from(document.styleSheets).some(sheet => sheet.href?.includes("rafig-premium.css")));
      expect(await page.locator("html").getAttribute("dir"), route).toBe("rtl");
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth
      }));
      expect(dimensions.document, route + " horizontal overflow at " + width + "px").toBeLessThanOrEqual(dimensions.viewport + 2);
    }
  }
  await context.close();
});


test("homepage search uses the public directory API, renders safe results, and opens the selected service", async ({ page }) => {
  let requestedQuery = "";
  await page.route("**/api/search**", async route => {
    const requestUrl = new URL(route.request().url());
    requestedQuery = requestUrl.searchParams.get("q") || "";
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        count: 2,
        results: [
          { title: "المختبرات الطبية", url: "/laboratories.html", description: "دليل المختبرات الطبية في لبنان." },
          { title: "نتيجة خارجية غير مسموحة", url: "//evil.example/path", description: "يجب عدم عرضها." }
        ]
      })
    });
  });
  await page.goto(ORIGIN + "/?lang=ar", { waitUntil: "domcontentloaded" });
  await page.locator("#rafiq-search-open").click();
  await page.locator("#rafiq-search-input").fill("مختبرات");
  await expect(page.locator("#rafiq-search-results a[href='/laboratories.html']")).toBeVisible();
  await expect(page.locator("#rafiq-search-results li")).toHaveCount(1);
  await expect(page.locator("#rafiq-search-status")).toHaveText("عدد النتائج: 1");
  expect(requestedQuery).toBe("مختبرات");
  await page.locator("#rafiq-search-results a[href='/laboratories.html']").click();
  await expect(page).toHaveURL(/laboratories\.html$/);
});



test("all six locale bundles preload after the selected language applies, without blocking startup", async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  const requests = new Map<string, number>();
  const finished = new Set<string>();
  let germanFinished = false;
  const localeCode = (url: string) => {
    if (!url.includes("v=80")) return null;
    return url.match(/\/js\/locales\/(ar|en|fr|it|de|es)\.js(?:\?|$)/)?.[1] || null;
  };
  page.on("request", request => {
    const code = localeCode(request.url());
    if (code) requests.set(code, (requests.get(code) || 0) + 1);
  });
  page.on("requestfinished", request => {
    const code = localeCode(request.url());
    if (code) finished.add(code);
    if (code === "de") germanFinished = true;
  });
  await page.route("**/js/locales/de.js*", async route => {
    if (!route.request().url().includes("v=80")) return route.continue();
    await new Promise(resolve => setTimeout(resolve, 1200));
    await route.continue();
  });
  await page.goto(ORIGIN + "/?lang=fr", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.lang === "fr");
  expect(germanFinished).toBe(false);
  await expect.poll(() => finished.size, { timeout: 15000 }).toBe(6);
  for (const code of ["ar", "en", "fr", "it", "de", "es"]) {
    expect(requests.get(code), code + " locale requests").toBe(1);
  }
  const germanRequests = requests.get("de") || 0;
  await page.locator('[data-bottom-action="language"]').click();
  await page.locator('.ra-lang-menu button[data-lang="de"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  expect(requests.get("de")).toBe(germanRequests);
  await context.close();
});

test("a failed background locale preload is retried when the visitor selects that language", async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  let germanAttempts = 0;
  let arabicAttempts = 0;
  await page.route("**/js/locales/de.js*", async route => {
    if (!route.request().url().includes("v=80")) return route.continue();
    germanAttempts++;
    if (germanAttempts === 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      await route.abort();
    } else {
      await route.continue();
    }
  });
  page.on("request", request => {
    if (request.url().includes("/js/locales/ar.js") && request.url().includes("v=80")) arabicAttempts++;
  });
  await page.goto(ORIGIN + "/?lang=ar", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.lang === "ar");
  await expect.poll(() => germanAttempts).toBe(1);
  expect(arabicAttempts).toBe(1);
  await page.locator('[data-bottom-action="language"]').click();
  await page.locator('.ra-lang-menu button[data-lang="de"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  expect(germanAttempts).toBe(2);
  await context.close();
});

test("built HTML pages use one current cache key for the shared language engine", async ({ request }) => {
  for (const path of ["/", "/services.html", "/laboratories.html", "/radiology.html", "/admin.html", "/manager.html", "/join-laboratory.html", "/partner-portal.html"]) {
    const response = await request.get(ORIGIN + path);
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html, path).toContain('/i18n.js?v=18');
    expect(html, path).not.toMatch(/\/i18n\.js\?v=(?:6|7|8|9|11|12|13|14|15|16)\b/);
  }
});



test("homepage mission, service, family and CV offer copy is translated in all six languages", async ({ page }) => {
  const expected = [
    { code: "ar", mission: "🔎 الوصول للمعلومة", lab: "تحاليل الدم والفحوص المخبرية والتخصصية.", family: "👨‍👩‍👧‍👦 عضوية عائلية", cv: "3 نسخ CV + Cover Letter باللغة الإنجليزية", price: "بدلاً من $16 — الإجمالي $42" },
    { code: "en", mission: "🔎 Access to information", lab: "Blood tests and specialized laboratory examinations.", family: "👨‍👩‍👧‍👦 Family membership", cv: "Three CV versions + an English cover letter", price: "Instead of $16 — total $42" },
    { code: "fr", mission: "🔎 Accès à l’information", lab: "Analyses sanguines et examens de laboratoire spécialisés.", family: "👨‍👩‍👧‍👦 Adhésion familiale", cv: "Trois versions du CV + une lettre de motivation en anglais", price: "Au lieu de 16 $ — total : 42 $" },
    { code: "it", mission: "🔎 Accesso alle informazioni", lab: "Esami del sangue e analisi di laboratorio specialistiche.", family: "👨‍👩‍👧‍👦 Iscrizione familiare", cv: "Tre versioni del CV + lettera di presentazione in inglese", price: "Invece di 16 $ — totale: 42 $" },
    { code: "de", mission: "🔎 Zugang zu Informationen", lab: "Bluttests und spezialisierte Laboruntersuchungen.", family: "👨‍👩‍👧‍👦 Familienmitgliedschaft", cv: "Drei CV-Versionen + ein Anschreiben auf Englisch", price: "Statt 16 $ — Gesamtpreis: 42 $" },
    { code: "es", mission: "🔎 Acceso a la información", lab: "Análisis de sangre y pruebas de laboratorio especializadas.", family: "👨‍👩‍👧‍👦 Membresía familiar", cv: "Tres versiones del CV + carta de presentación en inglés", price: "En lugar de 16 $ — total: 42 $" }
  ];
  await page.goto(ORIGIN + "/?lang=ar", { waitUntil: "domcontentloaded" });
  for (const language of expected) {
    if (language.code !== "ar") {
      await page.locator('[data-bottom-action="language"]').click();
      await page.locator('.ra-lang-menu button[data-lang="' + language.code + '"]').click();
    }
    await expect(page.locator("html")).toHaveAttribute("lang", language.code);
    await expect(page.locator('[data-i18n="home.mission.access.title"]')).toHaveText(language.mission);
    await expect(page.locator('[data-i18n="home.services.lab.description"]')).toHaveText(language.lab);
    await expect(page.locator('[data-i18n="home.family.benefit.family.title"]')).toHaveText(language.family);
    await expect(page.locator('[data-i18n="home.cv.offer.title"]')).toHaveText(language.cv);
    await expect(page.locator('[data-i18n="home.cv.price.french_letter.note"]')).toHaveText(language.price);
  }
});


test("medical specialty directory copy translates in all six languages without changing links or form actions", async ({ page }) => {
  const cases = [
    { path: "/laboratories.html", source: "تقدم هذه الصفحة دليلاً تعريفياً بالمختبرات الطبية وخدمات التحاليل والفحوصات في لبنان. يمكن للزائر مراجعة المعلومات المنشورة عن كل مختبر ووسائل التواصل الرسمية، ثم التأكد مباشرة من المختبر والطبيب من نوع الفحص ومتطلبات التحضير والسعر والتوفر.", expected: {
      en: "This page is an informational directory of medical laboratories and testing services in Lebanon.",
      fr: "Cette page est un annuaire informatif des laboratoires médicaux et des services d’analyses au Liban.",
      it: "Questa pagina è un elenco informativo di laboratori medici e servizi di analisi in Libano.",
      de: "Diese Seite ist ein Informationsverzeichnis medizinischer Labore und Untersuchungsdienste im Libanon.",
      es: "Esta página ofrece un directorio informativo de laboratorios médicos y servicios de análisis y pruebas en Líbano."
    } },
    { path: "/radiology.html", source: "تقدم هذه الصفحة دليلاً تعريفياً بمراكز الأشعة والتصوير الطبي في لبنان، وتوضح أنواع خدمات التصوير التي يمكن أن تقدمها المراكز ومعلومات التواصل المنشورة. تختلف التجهيزات والخدمات من مركز إلى آخر؛ لذلك يجب تأكيد نوع التصوير والتوفر والسعر والتحضير مباشرة مع المركز وبحسب توجيه الطبيب.", expected: {
      en: "This page is an informational directory of radiology and medical imaging centres in Lebanon.",
      fr: "Cette page est un annuaire informatif des centres de radiologie et d’imagerie médicale au Liban.",
      it: "Questa pagina è un elenco informativo dei centri di radiologia e diagnostica per immagini in Libano.",
      de: "Diese Seite ist ein Informationsverzeichnis für Radiologie- und Bildgebungszentren im Libanon.",
      es: "Esta página ofrece un directorio informativo de centros de radiología e imágenes médicas en Líbano,"
    } },
    { path: "/physiotherapy.html", source: "تقدم هذه الصفحة دليلاً تعريفياً بمراكز العلاج الفيزيائي والتأهيل في لبنان، بما يشمل مجالات التأهيل الحركي ومعلومات التواصل والخدمات المنشورة لكل مركز. تختلف البرامج والتجهيزات ومؤهلات مقدمي الخدمة؛ لذلك ينبغي التأكد من التفاصيل مباشرة مع المركز ومناقشة ملاءمة العلاج مع الطبيب أو المعالج المختص.", expected: {
      en: "This page is an informational directory of physiotherapy and rehabilitation centres in Lebanon.",
      fr: "Cette page est un annuaire informatif des centres de physiothérapie et de rééducation au Liban.",
      it: "Questa pagina è un elenco informativo dei centri di fisioterapia e riabilitazione in Libano.",
      de: "Diese Seite ist ein Informationsverzeichnis für Physiotherapie- und Rehabilitationszentren im Libanon.",
      es: "Esta página ofrece un directorio informativo de centros de fisioterapia y rehabilitación en Líbano."
    } },
    { path: "/medical-equipment.html", source: "تقدم هذه الصفحة دليلاً تعريفياً بالجهات التي توفر المعدات والأجهزة الطبية للبيع أو التأجير في لبنان، مثل وسائل الحركة وتجهيزات الرعاية المنزلية وأجهزة القياس. تختلف الأسعار والمخزونات وشروط التسليم والصيانة؛ لذلك يجب تأكيد المواصفات والتوفر والتكلفة مباشرة مع المورد قبل الشراء أو الاستئجار.", expected: {
      en: "This page is an informational directory of providers offering medical equipment and devices for sale or rental in Lebanon,",
      fr: "Cette page est un annuaire informatif des fournisseurs proposant du matériel et des appareils médicaux à la vente ou à la location au Liban,",
      it: "Questa pagina è un elenco informativo di fornitori che vendono o noleggiano attrezzature e dispositivi medici in Libano,",
      de: "Diese Seite ist ein Informationsverzeichnis von Anbietern medizinischer Geräte und Hilfsmittel zum Kauf oder zur Miete im Libanon,",
      es: "Esta página ofrece un directorio informativo de proveedores que venden o alquilan equipos y dispositivos médicos en Líbano,"
    } }
  ];
  for (const item of cases) {
    await page.goto(ORIGIN + item.path + "?lang=ar", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => (window as any).RAFIQ_I18N?.current === "ar");
    const before = await page.evaluate(() => ({
      links: Array.from(document.querySelectorAll("a")).map(a => a.getAttribute("href")),
      forms: Array.from(document.querySelectorAll("form")).map(f => [f.getAttribute("action"), f.getAttribute("method")])
    }));
    await page.evaluate(source => {
      const root = document.querySelector("main") || document.body;
      const probe = document.createElement("p");
      probe.id = "rafiq-i18n-translation-probe";
      probe.textContent = source;
      root.appendChild(probe);
    }, item.source);
    for (const code of ["en", "fr", "it", "de", "es"]) {
      const translated = await page.evaluate(async ({ language }) => {
        await (window as any).RAFIQ_I18N.setLanguage(language);
        return document.querySelector("#rafiq-i18n-translation-probe")?.textContent;
      }, { language: code });
      await expect(page.locator("html")).toHaveAttribute("lang", code);
      expect(translated).toContain(item.expected[code as keyof typeof item.expected]);
      const after = await page.evaluate(() => ({
        links: Array.from(document.querySelectorAll("a")).map(a => a.getAttribute("href")),
        forms: Array.from(document.querySelectorAll("form")).map(f => [f.getAttribute("action"), f.getAttribute("method")])
      }));
      expect(after, item.path + " links/forms changed for " + code).toEqual(before);
    }
  }
});


test("about, services, FAQ, regions, and institution intake copy translate without changing links or form actions", async ({ page }) => {
  const cases = [
    { path: "/about-rafiq.html", source: "منصة معلوماتية وإعلانية تساعد العائلات على الوصول إلى معلومات منظمة عن الجهات والخدمات الصحية في لبنان، وتساعد المؤسسات على عرض خدماتها بعد مراجعة بياناتها وفق سياسة RAFIQ.", expected: {
      en: "RAFIQ is an information and advertising platform that helps families access organized information about healthcare providers and services in Lebanon.",
      fr: "RAFIQ est une plateforme d’information et de publicité qui aide les familles à accéder à des informations organisées sur les prestataires et services de santé au Liban.",
      it: "RAFIQ è una piattaforma informativa e pubblicitaria che aiuta le famiglie ad accedere a informazioni organizzate sui fornitori e servizi sanitari in Libano.",
      de: "RAFIQ ist eine Informations- und Werbeplattform, die Familien den Zugang zu geordneten Informationen über Gesundheitsanbieter und -leistungen im Libanon erleichtert.",
      es: "RAFIQ es una plataforma informativa y publicitaria que ayuda a las familias a acceder a información organizada sobre proveedores y servicios sanitarios en el Líbano."
    } },
    { path: "/services.html", source: "أصبحت لكل فئة صفحة تعريفية وإعلانية مستقلة مرتبطة مباشرة بأزرار هذا الدليل والصفحة الرئيسية. أما قوائم المختبرات ومراكز الأشعة والعلاج الفيزيائي وموردي المعدات، فتُضاف بعد استلام بيانات الجهات والتحقق منها وموافقة الإدارة؛ لذلك لا نعرض حالياً أسماء أو أسعاراً غير معتمدة. لا يستقبل الموقع طلبات رعاية منزلية أو انتساب أو حجوزات.", expected: {
      en: "Each category now has its own informational and advertising page, linked directly from this directory and the homepage.",
      fr: "Chaque catégorie dispose désormais de sa propre page d’information et de publicité, directement liée depuis cet annuaire et la page d’accueil.",
      it: "Ogni categoria dispone ora di una propria pagina informativa e pubblicitaria, collegata direttamente da questo elenco e dalla homepage.",
      de: "Jede Kategorie verfügt nun über eine eigene Informations- und Werbeseite, die direkt mit diesem Verzeichnis und der Startseite verknüpft ist.",
      es: "Cada categoría cuenta ahora con una página informativa y publicitaria propia, enlazada directamente desde este directorio y la página de inicio."
    } },
    { path: "/faq.html", source: "تغطية جميع الأراضي اللبنانية.", expected: {
      en: "Coverage throughout Lebanon.", fr: "Couverture sur tout le territoire libanais.", it: "Copertura su tutto il territorio libanese.", de: "Abdeckung im gesamten Libanon.", es: "Cobertura en todo el territorio libanés."
    } },
    { path: "/regions.html", source: "تصفح المراكز الطبية بحسب المنطقة:", expected: {
      en: "Browse medical centres by area:", fr: "Parcourir les centres médicaux par région :", it: "Esplora i centri medici per zona:", de: "Medizinische Zentren nach Region durchsuchen:", es: "Explorar centros médicos por zona:"
    } },
    { path: "/join-laboratory.html", source: "النموذج مخصص للمختبرات الطبية الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.", expected: {
      en: "This form is for medical laboratories that wish to request a listing and have their details reviewed by RAFIQ management.",
      fr: "Ce formulaire est destiné aux laboratoires médicaux souhaitant demander leur inscription et faire examiner leurs informations par l’administration de RAFIQ.",
      it: "Questo modulo è destinato ai laboratori medici che desiderano richiedere l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",
      de: "Dieses Formular richtet sich an medizinische Labore, die einen Eintrag beantragen und ihre Angaben von der RAFIQ-Verwaltung prüfen lassen möchten.",
      es: "Este formulario está destinado a laboratorios médicos que desean solicitar su inclusión y que la administración de RAFIQ revise sus datos."
    } },
    { path: "/join-radiology.html", source: "النموذج مخصص لمراكز الأشعة والتصوير الطبي الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.", expected: {
      en: "This form is for radiology and medical imaging centres that wish to request a listing and have their details reviewed by RAFIQ management.",
      fr: "Ce formulaire est destiné aux centres de radiologie et d’imagerie médicale souhaitant demander leur inscription et faire examiner leurs informations par l’administration de RAFIQ.",
      it: "Questo modulo è destinato ai centri di radiologia e diagnostica per immagini che desiderano richiedere l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",
      de: "Dieses Formular richtet sich an Radiologie- und Bildgebungszentren, die einen Eintrag beantragen und ihre Angaben von der RAFIQ-Verwaltung prüfen lassen möchten.",
      es: "Este formulario está destinado a centros de radiología e imagen médica que desean solicitar su inclusión y que la administración de RAFIQ revise sus datos."
    } },
    { path: "/join-physiotherapy.html", source: "النموذج مخصص لمراكز العلاج الفيزيائي والتأهيل الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.", expected: {
      en: "This form is for physiotherapy and rehabilitation centres that wish to request a listing and have their details reviewed by RAFIQ management.",
      fr: "Ce formulaire est destiné aux centres de physiothérapie et de rééducation souhaitant demander leur inscription et faire examiner leurs informations par l’administration de RAFIQ.",
      it: "Questo modulo è destinato ai centri di fisioterapia e riabilitazione che desiderano richiedere l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",
      de: "Dieses Formular richtet sich an Physiotherapie- und Rehabilitationszentren, die einen Eintrag beantragen und ihre Angaben von der RAFIQ-Verwaltung prüfen lassen möchten.",
      es: "Este formulario está destinado a centros de fisioterapia y rehabilitación que desean solicitar su inclusión y que la administración de RAFIQ revise sus datos."
    } },
    { path: "/join-medical-equipment.html", source: "النموذج مخصص للمؤسسات العاملة في بيع وتأجير المعدات الطبية والراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.", expected: {
      en: "This form is for organizations selling or renting medical equipment that wish to request a listing and have their details reviewed by RAFIQ management.",
      fr: "Ce formulaire est destiné aux organismes qui vendent ou louent du matériel médical et souhaitent demander leur inscription et faire examiner leurs informations par l’administration de RAFIQ.",
      it: "Questo modulo è destinato alle organizzazioni che vendono o noleggiano attrezzature mediche e desiderano richiedere l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",
      de: "Dieses Formular richtet sich an Unternehmen, die medizinische Geräte verkaufen oder vermieten und einen Eintrag sowie die Prüfung ihrer Angaben durch die RAFIQ-Verwaltung beantragen möchten.",
      es: "Este formulario está destinado a organizaciones que venden o alquilan equipos médicos y desean solicitar su inclusión y que la administración de RAFIQ revise sus datos."
    } }
  ];
  for (const item of cases) {
    await page.goto(ORIGIN + item.path + "?lang=ar", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => (window as any).RAFIQ_I18N?.current === "ar");
    const before = await page.evaluate(() => ({
      links: Array.from(document.querySelectorAll("a")).map(a => a.getAttribute("href")),
      forms: Array.from(document.querySelectorAll("form")).map(f => [f.getAttribute("action"), f.getAttribute("method")])
    }));
    await page.evaluate(source => {
      const root = document.querySelector("main") || document.body;
      const probe = document.createElement("p");
      probe.id = "rafiq-i18n-translation-probe";
      probe.textContent = source;
      root.appendChild(probe);
    }, item.source);
    for (const code of ["en", "fr", "it", "de", "es"]) {
      const translated = await page.evaluate(async ({ language }) => {
        await (window as any).RAFIQ_I18N.setLanguage(language);
        return document.querySelector("#rafiq-i18n-translation-probe")?.textContent;
      }, { language: code });
      await expect(page.locator("html")).toHaveAttribute("lang", code);
      expect(translated).toContain(item.expected[code as keyof typeof item.expected]);
      const after = await page.evaluate(() => ({
        links: Array.from(document.querySelectorAll("a")).map(a => a.getAttribute("href")),
        forms: Array.from(document.querySelectorAll("form")).map(f => [f.getAttribute("action"), f.getAttribute("method")])
      }));
      expect(after, item.path + " links/forms changed for " + code).toEqual(before);
    }
  }
});


test("home physiotherapy education copy translates in all six languages without changing links", async ({ page }) => {
  const item = {
    path: "/home-physiotherapy.html",
    source: "هو تقييم وتأهيل حركي يقدمه اختصاصي علاج فيزيائي مؤهل داخل منزل المريض عندما تكون الزيارة المنزلية مناسبة. يضع الاختصاصي أهدافاً واقعية وبرنامجاً فردياً، ويتابع الاستجابة ويعدّل الخطة وفق تطور الحالة.",
    cvLabel: {
      en: "CV and Cover Letter services",
      fr: "Services de CV et de lettre de motivation",
      it: "Servizi CV e lettera di presentazione",
      de: "Lebenslauf- und Anschreibendienste",
      es: "Servicios de CV y carta de presentación"
    },
    expected: {
      en: "It is a movement assessment and rehabilitation service provided by a qualified physiotherapist in the patient’s home",
      fr: "Il s’agit d’une évaluation du mouvement et d’une rééducation assurées au domicile du patient par un physiothérapeute qualifié",
      it: "È una valutazione del movimento e un percorso riabilitativo svolto a domicilio da un fisioterapista qualificato",
      de: "Dabei handelt es sich um eine Bewegungsbeurteilung und Rehabilitation durch eine qualifizierte Physiotherapeutin",
      es: "Es una evaluación del movimiento y un servicio de rehabilitación realizado en el domicilio por un fisioterapeuta cualificado"
    }
  };
  await page.goto(ORIGIN + item.path + "?lang=ar", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => (window as any).RAFIQ_I18N?.current === "ar");
  const before = await page.evaluate(() => Array.from(document.querySelectorAll("a")).map(a => a.getAttribute("href")));
  await page.evaluate(source => {
    const root = document.querySelector("main") || document.body;
    const probe = document.createElement("p");
    probe.id = "rafiq-i18n-translation-probe";
    probe.textContent = source;
    root.appendChild(probe);
    const cvProbe = document.createElement("span");
    cvProbe.id = "rafiq-i18n-cv-label-probe";
    cvProbe.textContent = "خدمات CV وCover Letters";
    root.appendChild(cvProbe);
  }, item.source);
  for (const code of ["en", "fr", "it", "de", "es"]) {
    const translated = await page.evaluate(async ({ language }) => {
      await (window as any).RAFIQ_I18N.setLanguage(language);
      return document.querySelector("#rafiq-i18n-translation-probe")?.textContent;
    }, { language: code });
    await expect(page.locator("html")).toHaveAttribute("lang", code);
    expect(translated).toContain(item.expected[code as keyof typeof item.expected]);
    const cvLabel = await page.locator("#rafiq-i18n-cv-label-probe").textContent();
    expect(cvLabel).toBe(item.cvLabel[code as keyof typeof item.cvLabel]);
    const after = await page.evaluate(() => Array.from(document.querySelectorAll("a")).map(a => a.getAttribute("href")));
    expect(after, "home physiotherapy links changed for " + code).toEqual(before);
  }
});


test("dynamic institution forms and writing assistant translate all visible controls without changing links", async ({ page }) => {
  const cases = [
    { path: "/join-laboratory.html", title: { en: "Medical laboratory registration", fr: "Inscription d’un laboratoire médical", it: "Registrazione di un laboratorio medico", de: "Registrierung eines medizinischen Labors", es: "Registro de laboratorio médico" }, service: { en: "Laboratory tests and analyses offered by the institution *", fr: "Analyses et examens de laboratoire proposés par l’établissement *", it: "Esami e analisi di laboratorio offerti dall’istituzione *", de: "Von der Einrichtung angebotene Laboruntersuchungen und Analysen *", es: "Pruebas y análisis de laboratorio ofrecidos por la institución *" }, hint: { en: "List the available tests, such as blood, chemistry, hormone, vitamin, and specialized tests.", fr: "Indiquez les examens disponibles, notamment les analyses sanguines, biochimiques, hormonales, vitaminiques et spécialisées.", it: "Elenca gli esami disponibili, come analisi del sangue, biochimiche, ormonali, vitaminiche e specialistiche.", de: "Nennen Sie verfügbare Untersuchungen, z. B. Blut-, klinisch-chemische, Hormon-, Vitamin- und Spezialuntersuchungen.", es: "Enumere las pruebas disponibles, como análisis de sangre, bioquímicos, hormonales, vitamínicos y especializados." } },
    { path: "/join-radiology.html", title: { en: "Radiology and medical imaging centre registration", fr: "Inscription d’un centre de radiologie et d’imagerie médicale", it: "Registrazione di un centro di radiologia e diagnostica per immagini", de: "Registrierung eines Radiologie- und Bildgebungszentrums", es: "Registro de centro de radiología e imagen médica" }, service: { en: "Medical imaging services offered by the institution *", fr: "Services d’imagerie médicale proposés par l’établissement *", it: "Servizi di diagnostica per immagini offerti dall’istituzione *", de: "Von der Einrichtung angebotene medizinische Bildgebungsleistungen *", es: "Servicios de imagen médica ofrecidos por la institución *" }, hint: { en: "List available imaging services, such as X-ray, ultrasound, CT, MRI, and mammography,", fr: "Indiquez les examens d’imagerie disponibles, tels que la radiographie, l’échographie, le scanner, l’IRM et la mammographie,", it: "Elenca i servizi di diagnostica per immagini disponibili, come radiografia, ecografia, TC, risonanza magnetica e mammografia,", de: "Nennen Sie verfügbare Bildgebungsverfahren wie Röntgen, Ultraschall, CT, MRT und Mammographie", es: "Enumere los servicios de imagen disponibles, como radiografía, ecografía, TC, resonancia magnética y mamografía," } },
    { path: "/join-physiotherapy.html", title: { en: "Physiotherapy centre registration", fr: "Inscription d’un centre de physiothérapie", it: "Registrazione di un centro di fisioterapia", de: "Registrierung eines Physiotherapiezentrums", es: "Registro de centro de fisioterapia" }, service: { en: "Physiotherapy and rehabilitation services offered by the institution *", fr: "Services de physiothérapie et de rééducation proposés par l’établissement *", it: "Servizi di fisioterapia e riabilitazione offerti dall’istituzione *", de: "Von der Einrichtung angebotene Physiotherapie- und Rehabilitationsleistungen *", es: "Servicios de fisioterapia y rehabilitación ofrecidos por la institución *" }, hint: { en: "List available treatment and rehabilitation areas, such as orthopaedics, neurology, sports injuries,", fr: "Indiquez les domaines de traitement et de rééducation proposés, tels que l’orthopédie, la neurologie, les blessures sportives,", it: "Elenca le aree di trattamento e riabilitazione disponibili, come ortopedia, neurologia, infortuni sportivi,", de: "Nennen Sie angebotene Behandlungs- und Rehabilitationsbereiche wie Orthopädie, Neurologie, Sportverletzungen,", es: "Enumere las áreas de tratamiento y rehabilitación disponibles, como ortopedia, neurología, lesiones deportivas," } },
    { path: "/join-medical-equipment.html", title: { en: "Medical equipment sales and rental provider registration", fr: "Inscription d’un fournisseur de vente et de location de matériel médical", it: "Registrazione di un fornitore di vendita e noleggio di attrezzature mediche", de: "Registrierung eines Anbieters für Verkauf und Vermietung medizinischer Geräte", es: "Registro de proveedor de venta y alquiler de equipos médicos" }, service: { en: "Medical equipment categories offered by the institution *", fr: "Catégories de matériel médical proposées par l’établissement *", it: "Categorie di attrezzature mediche offerte dall’istituzione *", de: "Von der Einrichtung angebotene Kategorien medizinischer Geräte *", es: "Categorías de equipos médicos ofrecidos por la institución *" }, hint: { en: "List product categories and indicate whether each is for sale or rental,", fr: "Indiquez les catégories de produits et précisez s’ils sont vendus ou loués :", it: "Elenca le categorie di prodotti specificando se sono in vendita o a noleggio,", de: "Nennen Sie Produktkategorien und geben Sie an, ob sie verkauft oder vermietet werden,", es: "Enumere las categorías de productos e indique si son para venta o alquiler," } }
  ];
  const shared = {
    en: { address: "Town, street, building, floor", section: "Centre information", assistant: "✍️ Arabic writing assistant for applicants", generate: "Prepare an initial draft", status: "Enter the information related to this text first, then try again." },
    fr: { address: "Localité, rue, bâtiment, étage", section: "Informations sur le centre", assistant: "✍️ Assistant de rédaction arabe pour les candidats", generate: "Préparer une première version", status: "Saisissez d’abord les informations relatives à ce texte, puis réessayez." },
    it: { address: "Località, via, edificio, piano", section: "Dati del centro", assistant: "✍️ Assistente di scrittura in arabo per i richiedenti", generate: "Prepara una bozza iniziale", status: "Inserisci prima le informazioni relative a questo testo, poi riprova." },
    de: { address: "Ort, Straße, Gebäude, Etage", section: "Angaben zum Zentrum", assistant: "✍️ Arabischer Schreibassistent für Antragsteller", generate: "Ersten Entwurf erstellen", status: "Geben Sie zuerst die zu diesem Text gehörenden Informationen ein und versuchen Sie es erneut." },
    es: { address: "Localidad, calle, edificio, planta", section: "Datos del centro", assistant: "✍️ Asistente de redacción en árabe para solicitantes", generate: "Preparar un borrador inicial", status: "Introduzca primero la información relacionada con este texto y vuelva a intentarlo." }
  };
  for (const item of cases) {
    await page.goto(ORIGIN + item.path + "?lang=ar", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#rafigPartnerApplicationForm");
    await page.waitForSelector("#rafigPartnerWritingAssistant");
    const before = await page.evaluate(() => ({
      links: Array.from(document.querySelectorAll("a")).map(a => a.getAttribute("href")),
      forms: Array.from(document.querySelectorAll("form")).map(f => [f.getAttribute("action"), f.getAttribute("method")])
    }));
    for (const code of ["en", "fr", "it", "de", "es"]) {
      await page.evaluate(async language => await (window as any).RAFIQ_I18N.setLanguage(language), code);
      await expect(page.locator("html")).toHaveAttribute("lang", code);
      await expect(page.locator("#rafigPartnerApplication h2")).toHaveText(item.title[code as keyof typeof item.title]);
      const serviceHint = await page.locator('textarea[name="services"]').getAttribute("placeholder");
      expect(serviceHint).toContain(item.hint[code as keyof typeof item.hint]);
      await expect(page.locator('textarea[name="services"]').locator("xpath=..")).toContainText(item.service[code as keyof typeof item.service]);
      await expect(page.locator('input[name="address"]')).toHaveAttribute("placeholder", shared[code as keyof typeof shared].address);
      await expect(page.locator("#rafigPartnerApplication .partner-section-title").first()).toHaveText(shared[code as keyof typeof shared].section);
      await expect(page.locator("#rafigPartnerWritingAssistant h3")).toHaveText(shared[code as keyof typeof shared].assistant);
      await page.locator("#rafigWritingGenerate").click();
      await expect(page.locator("#rafigWritingStatus")).toHaveText(shared[code as keyof typeof shared].status);
      const after = await page.evaluate(() => ({
        links: Array.from(document.querySelectorAll("a")).map(a => a.getAttribute("href")),
        forms: Array.from(document.querySelectorAll("form")).map(f => [f.getAttribute("action"), f.getAttribute("method")])
      }));
      expect(after, item.path + " links/forms changed for " + code).toEqual(before);
    }
  }
});

test("built homepage and specialty pages provide motion feedback and respect reduced-motion settings", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  for (const route of ["/", "/laboratories.html", "/radiology.html", "/physiotherapy.html", "/medical-equipment.html"]) {
    await page.goto(ORIGIN + route, { waitUntil: "load" });
    await expect(page.locator('link[href^="/css/rafig-premium.css"]')).toHaveCount(1);
    const target = route === "/"
      ? page.locator("#rafiq-service-overview .rafiq-service-tile").first()
      : page.locator("a.btn,button.btn,.item").first();
    await expect(target).toBeVisible();
    const normalDuration = await target.evaluate(el => getComputedStyle(el).transitionDuration);
    expect(Math.max(...normalDuration.split(",").map(value => Number.parseFloat(value))), route + " should have a visible motion duration").toBeGreaterThan(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const reducedDuration = await target.evaluate(el => getComputedStyle(el).transitionDuration);
    expect(reducedDuration.split(",").every(value => Number.parseFloat(value) === 0), route + " should disable motion when reduced motion is requested").toBe(true);
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
  await context.close();
});
