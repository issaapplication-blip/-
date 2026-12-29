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
  expect(swSource).toContain('"/js/locales/es.js?v=78"');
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
  await expect(page.locator("main")).toContainText("Directorio RAFIQ de centros y servicios médicos en Líbano");
  await page.locator(".ra-lang-btn").click();
  for (const code of ["ar", "en", "fr", "it", "de", "es"]) {
    await expect(page.locator(`.ra-lang-menu button[data-lang="${code}"]`)).toBeVisible();
  }
  await page.locator('.ra-lang-menu button[data-lang="fr"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await page.locator(".ra-lang-btn").click();
  await page.locator('.ra-lang-menu button[data-lang="es"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("Spanish locale bundle loads, switches the document to LTR, and translates the shared navigation", async ({ page }) => {
  await page.goto(ORIGIN + "/?lang=es", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.lang === "es" && document.documentElement.dir === "ltr");
  await expect(page.locator(".ra-lang-btn")).toContainText("Español");
  await expect(page.locator('.rafiq-settings-menu a[href="/"]')).toHaveText("Inicio");
  await page.locator(".ra-lang-btn").click();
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
  for (const path of ["/laboratories.html", "/radiology.html", "/physiotherapy.html", "/medical-equipment.html"]) {
    await expect(page.locator('#rafiq-service-overview a[href="' + path + '"]')).toBeVisible();
  }
  await expect(page.locator("#rafiq-service-overview")).toContainText("لا تُرسل طلبات انضمام من الصفحة الرئيسية");
});

test("partner intake forms stay separate from informational specialty pages and provide local Arabic writing help", async ({ browser }) => {
  const cases = [
    { path: "/laboratories.html", form: "/join-laboratory.html", title: /المختبرات الطبية/, hasIntakeLink: false },
    { path: "/radiology.html", form: "/join-radiology.html", title: /مراكز الأشعة والتصوير الطبي/ },
    { path: "/medical-equipment.html", form: "/join-medical-equipment.html", title: /بيع وتأجير المعدات الطبية/ }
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
    await page.goto(ORIGIN + item.form, { waitUntil: "domcontentloaded" });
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
  const physiotherapy = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "ar-LB" });
  const response = await physiotherapy.goto(ORIGIN + "/physiotherapy.html", { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect(physiotherapy.locator("#rafigPartnerApplication")).toHaveCount(0);
  await expect(physiotherapy.locator('a[href="/join-physiotherapy.html"]')).toBeVisible();
  await expect(physiotherapy.getByRole("heading", { name: /مراكز العلاج الفيزيائي/ })).toBeVisible();
  await physiotherapy.close();
});


test("Match with Care guide is featured without collecting care requests, and walking remains in the bottom settings menu", async ({ browser }) => {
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
  await expect(page.locator("#elderly-care-feature a[href='/elderly-care.html']")).toBeVisible();
  const menu = page.locator(".rafiq-settings-menu");
  await menu.locator("summary").click();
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

test("steps calculator is linked from the homepage and bottom settings menu", async ({ page }) => {
  await page.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
  const menu = page.locator(".rafiq-settings-menu");
  await menu.locator("summary").click();
  await expect(menu.locator('a[href="/steps-to-calories.html"]')).toBeVisible();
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
    { path: "/", phrase: "Directorio RAFIQ de centros y servicios médicos en Líbano" },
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
  await page.locator(".ra-lang-btn").click();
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


test("homepage presents RAFIQ purpose, CV service, search and five-control bottom navigation without partner application links", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const response = await page.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect(page.locator("#rafiq-about-home")).toBeVisible();
  await expect(page.locator("#rafiq-family-membership")).toBeVisible();
  await expect(page.locator("#cv-service")).toBeVisible();
  await expect(page.locator("#cv-service a[href='/caregivers.html#cv-service']")).toBeVisible();
  await expect(page.locator(".topbar-search[href='/search.html']")).toBeVisible();
  await expect(page.locator(".rafiq-bottom-nav a[href='/#home']")).toBeVisible();
  await expect(page.locator("#rafiq-bottom-language")).toBeVisible();
  await expect(page.locator("#rafiq-bottom-share")).toBeVisible();
  await expect(page.locator(".rafiq-bottom-nav > a[href='/services.html']")).toBeVisible();
  await expect(page.locator(".topbar .topbar-menu")).toHaveCount(0);
  await expect(page.locator(".rafiq-bottom-nav .rafiq-settings-menu")).toBeVisible();
  await expect(page.locator(".rafiq-bottom-nav .rafiq-settings-menu > summary")).toContainText("الإعدادات");
  const controls = page.locator(".rafiq-bottom-nav > a, .rafiq-bottom-nav > button, .rafiq-bottom-nav > details");
  await expect(controls).toHaveCount(5);
  const controlTops = await controls.evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().top)));
  expect(new Set(controlTops).size).toBe(1);

  for (const path of ["/join-laboratory.html", "/join-radiology.html", "/join-physiotherapy.html", "/join-medical-equipment.html"]) {
    await expect(page.locator(`a[href="${path}"]`)).toHaveCount(0);
  }
  const homepageActions = await page.locator("a, button, summary").allTextContents();
  expect(homepageActions.join(" ")).not.toMatch(/طلب\s*إدراج|تقديم\s*طلب|تسجيل\s*المؤسسة|إدراج\s*(?:مختبر|مركز)/);
  const homepageLinks = await page.locator("a[href]").evaluateAll(nodes => nodes.map(node => node.getAttribute("href") || ""));
  expect(homepageLinks.filter(href => /join-(?:laboratory|radiology|physiotherapy|medical-equipment)/i.test(href))).toEqual([]);
  await page.close();
});



test("homepage language control translates the new introduction and bottom navigation", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(ORIGIN + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".ra-lang-btn");
  await page.locator("#rafiq-bottom-language").click({ force: true });
  await expect(page.locator(".ra-lang-menu")).toBeVisible();
  await page.locator(".ra-lang-menu button[data-lang='en']").click();
  await expect(page.locator("#rafiq-about-home-title")).toHaveText("What is RAFIQ?");
  await expect(page.locator(".rafiq-bottom-nav small").filter({ hasText: "Home" })).toBeVisible();
  await expect(page.locator(".rafiq-settings-menu > summary small")).toHaveText("Settings");
  await page.close();
});

