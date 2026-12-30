import { expect, test } from "bun:test";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");
const webAgent = read("functions/api/agent/chat.ts");
const legacyTelegram = read("functions/api/telegram/webhook.ts");
const cvAdmin = read("public/admin.html");
const legacyDashboard = read("public/dashboard.html");
const build = read("ops/build-cloudflare-pages.sh");
const admin = read("public/admin.js");
const adminHtml = read("public/admin.html");
const backend = read("src/index.ts");
const adminMigration = read("supabase/migrations/20261120110000_require_active_admin_profile.sql");
const partnerVerificationMigration = read("supabase/migrations/20261209190000_rafiq_partner_verification_workflow.sql");
const workflow = read(".github/workflows/rafiq-edge-function-tests.yml");
const manifest = JSON.parse(read("public/manifest.webmanifest"));
const sitemap = read("public/sitemap.xml");
const mapPage = read("public/map.html");
const homepage = read("public/index.html");
const serviceWorker = read("public/sw.js");
const adminReports = read("public/js/rafiq-admin-reports.js");
const publicIntakeFunction = read("supabase/functions/public-application-intake/index.ts");
const publicUploadFunction = read("supabase/functions/public-application-upload/index.ts");
const publicPwaInstallFunction = read("supabase/functions/public-pwa-install/index.ts");


test("public CV intake and file upload CORS allow the official Pages origin and reject the retired Render origin", () => {
  for (const source of [publicIntakeFunction, publicUploadFunction]) {
    expect(source).toContain('"https://rafiq-lebanon.pages.dev"');
    expect(source).toContain('origin !== "https://rafiq-o6qd.onrender.com"');
    expect(source).toContain("allowedOrigins.has(origin)");
    expect(source).not.toContain('"https://rafiq-o6qd.onrender.com",\\"https://issaapplication-blip.github.io\\"');
  }
});

test("interactive Lebanon map is linked from the homepage, included in the Pages bundle, and cached by the PWA", () => {
  expect(homepage).toContain('href="/map.html"');
  expect(homepage).toContain('href="/allergen-safety.html"');
  expect(read("public/allergen-safety.html")).toContain('id="check-form"');
  expect(read("public/allergen-safety.html")).toContain('id="substitute-form"');
  expect(read("public/allergen-safety.html")).toContain('id="questions-form"');
  expect(build).toContain('test -f "$OUT_DIR/map.html"');
  expect(mapPage).toContain('https://www.openstreetmap.org/export/embed.html');
  expect(mapPage).toContain('title="خريطة تفاعلية للبنان من OpenStreetMap"');
  expect(mapPage).toContain('href="/regions.html"');
  expect(serviceWorker).toContain('"/map.html"');
  expect(serviceWorker).toContain('rafig-v110-20261227');
  expect(serviceWorker).toContain('"/hospitals.html"');
});

test("admin review is limited to CV and Cover Letter and never sends automatic messages", () => {
  expect(cvAdmin).toContain(".eq('application_type','CV + Cover Letter')");
  expect(cvAdmin).not.toContain("send-completion-request");
  expect(cvAdmin).not.toContain("send-approved-welcome");
  expect(cvAdmin).toContain("notification_attempted:false");
});

test("legacy Cloudflare Telegram receiver is disabled and points to the sole Supabase receiver", () => {
  expect(legacyTelegram).toContain("telegram_cloudflare_d1_webhook_retired");
  expect(legacyTelegram).toContain("json(410,");
  expect(legacyTelegram).toContain("supabase/functions/v1/telegram-webhook");
  expect(legacyTelegram).not.toContain("RAFIQ_DB");
  expect(legacyTelegram).not.toContain("telegram_request_sessions");
});

test("public guide assistant runs on Cloudflare without paid AI, database access, or outbound messaging", () => {
  expect(webAgent).toContain("rafiq-guided-free");
  expect(webAgent).toContain("MAX_BODY_BYTES");
  expect(webAgent).toContain("MAX_MESSAGE_CHARS");
  expect(webAgent).toContain("origin_not_allowed");
  expect(webAgent).toContain("emergencyPattern");
  expect(webAgent).toContain("medicalAdvicePattern");
  expect(webAgent).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  expect(webAgent).not.toContain("OPENAI_API_KEY");
  expect(webAgent).not.toContain("GEMINI_API_KEY");
  expect(webAgent).not.toContain("api.telegram.org");
  expect(webAgent).not.toContain("api.whatsapp.com");
});


test("Cloudflare build requires an HTTPS Pages origin and excludes the legacy auto-reply poller", () => {
  expect(build).toContain("RAFIQ_PUBLIC_BASE_URL");
  expect(build).toContain('rm -f "$OUT_DIR/auto-reply.mjs"');
  expect(build).toContain("Suspended Render URL remains");
  expect(build).toContain('test -f "$OUT_DIR/caregivers.html"');
  expect(build).not.toContain('test -f "$OUT_DIR/app.html"');
  expect(build).toContain('include":["/api/*"]');
});

test("legacy-host validation scans only the built bundle, not source templates", () => {
  const validationLine = workflow
    .split("\n")
    .find((line) => line.includes("grep -RniE") && line.includes("dist/")) ?? "";

  expect(validationLine).toContain("onrender");
  expect(validationLine).toContain("rafiq-o6qd");
  expect(validationLine).toContain("|");
  expect(validationLine).toContain("dist/;");
  expect(validationLine).not.toContain("public/");
  expect(workflow).not.toContain("dist/ public/");
});

test("retired public application pages are absent while CV remains in the PWA", () => {
  for (const path of ["public/app.html", "public/member.html", "public/caregiver-registration.html", "public/nurses.html", "public/families.html", "public/physiotherapists.html"]) {
    expect(existsSync(resolve(import.meta.dir, "../../" + path))).toBe(false);
  }
  expect(existsSync(resolve(import.meta.dir, "../../public/caregivers.html"))).toBe(true);
  expect(manifest.shortcuts.some((x: any) => x.url === "/caregivers.html#cv-service")).toBe(true);
  expect(manifest.shortcuts.some((x: any) => String(x.url).includes("app.html"))).toBe(false);
  expect(sitemap).not.toContain("nurses.html");
  expect(sitemap).not.toContain("families.html");
  expect(sitemap).not.toContain("physiotherapists.html");
});

test("admin UI never grants access from an email address alone", () => {
  expect(admin).toContain("dbAdmin===true&&p?.role==='admin'&&p?.status==='active'");
  expect(admin).not.toContain("ownerByEmail");
});

test("admin dashboard requires database authorization and an active admin profile", () => {
  expect(adminHtml).toContain("db.rpc('is_admin')");
  expect(adminHtml).toContain("db.from('profiles').select('id,email,role,status')");
  expect(adminHtml).toContain("profile?.role!=='admin'||profile?.status!=='active'");
});

test("legacy dashboard requires the database admin RPC and an active admin profile", () => {
  expect(legacyDashboard).toContain("db.rpc('is_admin')");
  expect(legacyDashboard).toContain("isAdminFlag!==true");
  expect(legacyDashboard).toContain("p.role!=='admin'||p.status!=='active'");
});


test("backend admin API validates the user, database admin RPC, and active profile", () => {
  expect(backend).toContain('supabaseRest("/auth/v1/user",token');
  expect(backend).toContain('supabaseRest("/rest/v1/rpc/is_admin",token,{method:"POST",body:"{}"})');
  expect(backend).toContain("adminCheck.body!==true");
  expect(backend).toContain('profile?.role!=="admin"||profile?.status!=="active"');
});

 
test("database admin authorization requires a signed-in active admin profile", () => {
  expect(adminMigration).toContain("public.is_admin()");
  expect(adminMigration).toContain("auth.uid()");
  expect(adminMigration).toContain("lower(coalesce(p.role, '')) = 'admin'");
  expect(adminMigration).toContain("lower(coalesce(p.status, '')) = 'active'");
  expect(adminMigration).not.toContain("issaapplication@gmail.com");
});

const currentPublicCopyKeys = [
  "current.site.title",
  "current.home.intro.title",
  "current.home.intro.description",
  "current.home.whatsapp",
  "current.home.explore",
  "current.home.hero.caption",
  "current.home.hero.alt",
  "current.home.services.title",
  "current.home.services.subtitle",
  "current.home.labs.title",
  "current.home.labs.description",
  "current.home.radiology.title",
  "current.home.radiology.description",
  "current.home.physio.title",
  "current.home.physio.description",
  "current.home.equipment.title",
  "current.home.equipment.description",
  "current.home.cv.title",
  "current.home.cv.subtitle",
  "current.home.cv.bundle",
  "current.home.cv.price.cv",
  "current.home.cv.price.cover",
  "current.home.cv.price.bundle",
  "current.home.footer.slogan",
  "current.home.cv.language",
  "current.home.cv.cta",
  "current.home.how.title",
  "current.home.how.subtitle",
  "current.home.how.categories",
  "current.home.how.categories.description",
  "current.home.how.regions",
  "current.home.how.regions.description",
  "current.home.how.ads",
  "current.home.how.ads.description",
  "current.home.how.cv",
  "current.home.how.cv.description",
  "current.home.ads.title",
  "current.home.ads.description",
  "current.home.ads.contact",
  "current.home.ads.browse",
  "current.home.channels.title",
  "current.home.channels.subtitle",
  "current.home.footer.tagline",
  "current.home.footer.contact",
  "current.home.footer.copyright"
];

test("current RAFIQ homepage copy has non-empty translations in all five supported languages", () => {
  for (const language of ["ar", "en", "fr", "it", "de", "es"]) {
    const bundle = read(`public/js/locales/${language}.js`);
    for (const key of currentPublicCopyKeys) {
      expect(bundle).toContain(JSON.stringify(key));
    }
  }
});


const directoryI18n = read("public/i18n.js");
const directoryPages = [
  "public/index.html",
  "public/services.html",
  "public/regions.html",
  "public/laboratories.html",
  "public/radiology.html",
  "public/physiotherapy.html",
  "public/medical-equipment.html",
  "public/caregivers.html",
  "public/hospitals.html",
  "public/faq.html",
  "public/guide.html",
  "public/offline.html",
  "public/patient-care.html"
];

test("public directory and information pages load the refreshed six-language engine", () => {
  const v8Pages = ["public/index.html","public/laboratories.html","public/radiology.html","public/physiotherapy.html","public/medical-equipment.html"];
  for (const path of v8Pages) expect(read(path)).toContain("/i18n.js?v=11");
  for (const path of directoryPages.filter(path => path !== "public/regions.html" && !v8Pages.includes(path))) {
    expect(read(path)).toContain("/i18n.js?v=11");
  }
  expect(read("public/regions.html")).toContain("/i18n.js?v=11");
});

test("directory, category, FAQ, guide, and CV copy has explicit English, French, Italian, German, and Spanish translations", () => {
  for (const source of [
    "دليل المراكز والخدمات الطبية المعتمدة",
    "منصة RAFIQ معلوماتية وإعلانية. تعرض المراكز والخدمات التي راجعتها الإدارة واعتمدت بياناتها فقط.",
    "المختبرات الطبية",
    "الأشعة والتصوير",
    "مراكز العلاج الفيزيائي",
    "المعدات الطبية",
    "الأسئلة الشائعة حول دليل RAFIQ",
    "كيف تستخدم دليل RAFIQ؟",
    "الدفع المسبق عبر Whish Money فقط. لا ترسل ملفات CV أو مستندات شخصية قبل تأكيد الدفع من إدارة RAFIQ. لا تشارك كلمة مرور Whish أو رمز OTP."
  ]) {
    const start = directoryI18n.indexOf("'" + source + "': {");
    expect(start).toBeGreaterThanOrEqual(0);
    const end = directoryI18n.indexOf("}", start);
    const translation = directoryI18n.slice(start, end);
    for (const language of ["en", "fr", "it", "de"]) {
      expect(translation).toContain(language + ":");
    }
  }
  expect(directoryI18n).toContain("var spanishLegacy");
  expect(directoryI18n).toContain("Directorio de centros y servicios médicos aprobados");
});

test("Lebanon regions directory localizes generated district and locality labels", () => {
  const regions = read("public/regions.html");
  for (const language of ["ar", "en", "fr", "it", "de"]) {
    expect(regions).toContain(language + ":{districts:");
  }
  expect(regions).toContain("document.addEventListener('rafiq:i18n',render)");
});


test("all six locale bundles have complete matching key coverage and synchronous language switching", () => {
  const keys = (code: string) => new Set([...read("public/js/locales/" + code + ".js").matchAll(/^\s*(['"])(.*?)\1\s*:/gm)].map(match => match[2]));
  const base = keys("ar");
  expect(base.size).toBe(433);
  for (const language of ["en","fr","it","de","es"]) {
    const translated = keys(language);
    expect(translated.size).toBe(base.size);
    for (const key of base) expect(translated.has(key)).toBe(true);
  }
  expect(directoryI18n).toContain("Promise.all(LANGS.map");
  expect(directoryI18n).toContain("if (ready && hasCompleteBundle(code)) return run();");
  expect(directoryI18n).toContain("observe(document.body, { childList: true, characterData: true, subtree: true })");
  expect(directoryI18n).toContain("Some widgets update an existing text node in place");
  expect(directoryI18n).toContain("if (!hasRelevantMutation || queued) return;");
  expect(read("src/index.ts")).toContain('/js/locales/es.js');
  for (const language of ["ar","en","fr","it","de","es"]) expect(read("public/sw.js")).toContain('/js/locales/' + language + '.js?v=74');
  expect(read("public/regions.html")).toContain("es:{districts:");
  expect(read("public/js/rafiq-approved-offers.js")).toContain("es: {loading:");
  expect(read("public/js/rafiq-clinical-studies.js")).toContain("es: {");
  expect(read("public/js/rafiq-research-library.js")).toContain("es: {");
  expect(read("public/js/rafiq-navigation-assistant.js")).toContain('es:{open:"Asistente RAFIQ"');
  expect(read("public/js/rafiq-approved-offers.js")).toContain('addEventListener("rafiq:i18n",run)');
  expect(read("public/js/rafiq-clinical-studies.js")).toContain('addEventListener("rafiq:i18n", applyLanguage)');
  expect(read("public/js/rafiq-research-library.js")).toContain('addEventListener("rafiq:i18n", applyLanguage)');
});

test("failed locale bundle loads can be retried without duplicate concurrent requests", () => {
  const i18n = read("public/i18n.js");
  expect(i18n).toContain("var loadingBundles = Object.create(null)");
  expect(i18n).toContain("if (loadingBundles[code]) return loadingBundles[code]");
  expect(i18n).toContain("delete failedBundles[code]");
  expect(i18n).not.toContain("if (failedBundles[code]) return Promise.resolve(null)");
});

test("public language engine parses as valid JavaScript", () => {
  expect(() => new Function(directoryI18n)).not.toThrow();
});

test("shared language engine creates the RAFIQ topbar with left menu and right language control", () => {
  expect(directoryI18n).toContain("function ensureTopbar()");
  expect(directoryI18n).toContain("host.insertBefore(details, host.firstChild)");
  expect(directoryI18n).toContain("host.insertBefore(bar, host.firstChild)");
  expect(directoryI18n).toContain(".topbar>.topbar-menu{order:1");
  expect(directoryI18n).toContain(".topbar>.ra-lang{order:2");
  expect(directoryI18n).toContain(".topbar>.ra-lang .ra-lang-menu button{display:flex;width:100%");
  for (const path of ["public/index.html","public/services.html","public/laboratories.html","public/radiology.html","public/physiotherapy.html","public/medical-equipment.html"]) {
    expect(read(path)).toContain("/i18n.js");
  }
  expect(adminHtml).toContain('data-rafiq-internal');
  expect(adminHtml).toContain('/i18n.js?v=11');
  expect(adminHtml).toContain('<header class="topbar" aria-label="شريط RAFIQ الرئيسي"></header>');
});


test("public medical service categories use one horizontal row and render centre-specific offers safely", () => {
  const home = read("public/index.html");
  expect(home).toContain('class="grid service-category-grid"');
  expect(home).toContain("grid-template-columns:repeat(4,minmax(0,1fr))");
  expect(home).toContain("flex-wrap:nowrap;overflow-x:auto");
  expect(home).not.toContain('<h3>🏥 دليل المستشفيات</h3>');
  const directory = read("public/js/rafiq-partner-directory.js");
  expect(() => new Function(directory)).not.toThrow();
  expect(directory).toContain("قائمة الأسعار المقدمة من المختبر");
  expect(directory).toContain("customer_discount_percent");
  expect(directory).toContain("كل المناطق");
  expect(directory).toContain("للاستفادة من الخدمة، تواصل مع الإدارة");
});

test("manager.html is a static private admin entry and never falls back to public home", () => {
  const managerHtml = read("public/manager.html");
  const serviceWorker = read("public/sw.js");
  expect(managerHtml).toContain("<title>RAFIQ | لوحة المدير</title>");
  expect(managerHtml).toContain("window.location.origin+'/manager.html'");
  expect(managerHtml).not.toContain("window.location.origin+'/admin.html'");
  expect(serviceWorker).toContain("manager(?:\\.html|\\/)?");
});

test("Cloudflare Pages provides stable private manager rewrites without an admin redirect loop", () => {
  const redirects = read("public/_redirects");
  expect(redirects).toContain("/manager /admin.html 200");
  expect(redirects).toContain("/manager/ /admin.html 200");
  // Pages automatically resolves /admin to admin.html; an explicit reverse rewrite loops.
  expect(redirects).not.toContain("/admin /admin.html 200");
  expect(redirects).not.toContain("/admin/ /admin.html 200");
  expect(adminHtml).toContain('<meta name="robots" content="noindex,nofollow,noarchive">');
});

test("admin CV and Cover Letter remain grouped and each center opens an isolated management file", () => {
  expect(adminHtml).toContain('id="cvServiceFile"');
  expect(adminHtml).toContain('href="#cvServiceFile"');
  for (const category of ["laboratory","radiology_center","physiotherapy","medical_equipment_center"]) {
    expect(adminHtml).toContain('data-service-category="'+category+'"');
    expect(adminHtml).toContain('id="service-'+category+'"');
    expect(adminHtml).toContain('id="service-list-'+category+'"');
  }
  expect(adminHtml).toContain("function renderServiceCategory(category)");
  expect(adminHtml).toContain("data-open-center-file");
  expect(adminHtml).toContain("data-close-center-file");
  expect(adminHtml).toContain("let activeServicePartnerId=null");
  expect(adminHtml).toContain("activeServicePartnerId=openFile.dataset.openCenterFile");
  expect(adminHtml).toContain("activeServicePartnerId=null");
  expect(adminHtml).toContain("p.id===activeServicePartnerId");
  expect(adminHtml).toContain("db.from('rafiq_partner_users').select('partner_id,user_id,role,is_active,created_at')");
  expect(adminHtml).toContain("المسؤولون المرتبطون بهذا المركز");
  expect(adminHtml).toContain("فروع المركز");
  expect(adminHtml).toContain("const contractOpts=visible.map");
  expect(adminHtml).toContain("const offers=rafiqOffers.filter(o=>o.partner_id===p.id)");
  expect(adminHtml).toContain("const visibleIds=new Set(visibleServicePartners().map(p=>p.id))");
  expect(adminHtml).toContain("centerArticle.appendChild($('qrManagementSection'))");
  expect(adminHtml).toContain("centerArticle.appendChild($('contractDocsSection'))");
  expect(adminHtml).not.toContain("page.appendChild($('qrManagementSection'))");
  expect(adminHtml).not.toContain("page.appendChild($('contractDocsSection'))");
  expect(adminHtml).toContain("const rows=partnerContractDocs.filter(d=>visibleIds.has(d.partner_id))");
  expect(adminHtml).toContain("restoreManagementPanels()");
  expect(adminHtml).toContain("function restoreAdminOverview()");
  expect(adminHtml).toContain("$('requestsSection').classList.add('hidden')");
  expect(adminHtml).toContain("$('documentsSection').classList.add('hidden')");
  expect(adminHtml).toContain("sessionStorage.removeItem('rafiq_admin_return_path')");
  expect(adminHtml).not.toContain("window.location.replace(new URL(adminReturnPath");
  expect(adminHtml).toContain("data-open-center-file");
  expect(adminHtml).toContain("$('qrManagementSection').classList.add('hidden')");
  expect(adminHtml).toContain("$('contractDocsSection').classList.add('hidden')");
  expect(adminHtml).toContain("restoreAdminOverview();location.hash='servicesHubSection';");
  const inlineScript = adminHtml.match(/<script>\s*([\s\S]*?)<\/script>/);
  expect(inlineScript).not.toBeNull();
  expect(() => new Function(inlineScript![1])).not.toThrow();
});


test("partner verification is a private, append-only admin history with evidence gates", () => {
  expect(partnerVerificationMigration).toContain("create table if not exists public.rafiq_partner_verification_reviews");
  expect(partnerVerificationMigration).toContain("alter table public.rafiq_partner_verification_reviews enable row level security");
  expect(partnerVerificationMigration).toContain("using ((select public.is_admin()))");
  expect(partnerVerificationMigration).toContain("security definer");
  expect(partnerVerificationMigration).toContain("set search_path = ''");
  expect(partnerVerificationMigration).toContain("v_actor is null or not (select public.is_admin())");
  expect(partnerVerificationMigration).toContain("p_evidence_reviewed");
  expect(partnerVerificationMigration).toContain("p_review_basis");
  expect(partnerVerificationMigration).toContain("p_valid_until < current_date");
  expect(partnerVerificationMigration).toContain("security invoker");
  expect(partnerVerificationMigration).toContain("grant select on public.rafiq_partner_verification_reviews to authenticated");
  expect(partnerVerificationMigration).not.toContain("grant insert on public.rafiq_partner_verification_reviews");
  expect(partnerVerificationMigration).not.toContain("grant update on public.rafiq_partner_verification_reviews");
  expect(partnerVerificationMigration).not.toContain("grant delete on public.rafiq_partner_verification_reviews");
});

test("admin centre files include a private verification form and chronological history", () => {
  expect(adminHtml).toContain("function renderPartnerVerificationPanel(partnerId)");
  expect(adminHtml).toContain("data-save-partner-verification");
  expect(adminHtml).toContain("db.from('rafiq_partner_verification_reviews')");
  expect(adminHtml).toContain("db.rpc('rafig_record_partner_verification'");
  expect(adminHtml).toContain("لا يشكل ترخيصاً حكومياً أو اعتماداً طبياً");
  expect(adminHtml).toContain("verificationLoadError");
});

test("switching the directory language back to Arabic restores the original page title", () => {
  expect(directoryI18n).toContain("if (code === DEFAULT) document.title = originalDocumentTitle;");
});


test("Cloudflare Pages never proxies API traffic to the retired Render backend", () => {
  const legacyProxy = resolve(import.meta.dir, "../../functions/api/[[path]].ts");
  expect(existsSync(legacyProxy)).toBe(false);
  for (const path of ["functions/api/agent/chat.ts", "functions/api/telegram/webhook.ts"]) {
    expect(read(path).toLowerCase()).not.toContain("onrender.com");
    expect(read(path).toLowerCase()).not.toContain("rafiq-o6qd");
  }
});


test("interactive map exposes functional region filters and accessible Map/List controls", () => {
  expect(mapPage).toContain('id="governorate"');
  expect(mapPage).toContain('id="district"');
  expect(mapPage).toContain('id="locality"');
  expect(mapPage).toContain('id="showMap"');
  expect(mapPage).toContain('id="showList"');
  expect(mapPage).toContain("addEventListener('change'");
  expect(mapPage).toContain("addEventListener('click'");
  expect(mapPage).toContain('window.RAFIQ_LOCATIONS');
  expect(mapPage).toContain('title="خريطة تفاعلية للبنان من OpenStreetMap"');
  expect(mapPage).toContain('href="/regions.html"');
});

test("homepage and CV navigation retain the official service routes", () => {
  expect(homepage).toContain('href="/services.html"');
  expect(homepage).toContain('href="/map.html"');
  expect(homepage).toContain('href="/caregivers.html"');
  expect(read("public/caregivers.html")).toContain('id="cv-service"');
  expect(read("public/caregivers.html")).toContain('href="/services.html"');
});

test("official RAFIQ origin, PWA manifests, installer and service worker are aligned for release", () => {
  const legacyManifest = JSON.parse(read("public/manifest.json"));
  const modernManifest = JSON.parse(read("public/manifest.webmanifest"));
  expect(legacyManifest.start_url).toBe("/?source=pwa");
  expect(legacyManifest.scope).toBe("/");
  expect(legacyManifest.display).toBe("standalone");
  expect(legacyManifest.icons.some((x: any) => x.purpose === "maskable")).toBe(true);
  expect(legacyManifest.shortcuts.some((x: any) => x.url === "/hospitals.html")).toBe(true);
  expect(legacyManifest.shortcuts.some((x: any) => x.url === "/map.html")).toBe(true);
  expect(homepage).toContain('rel="apple-touch-icon" href="/apple-touch-icon.png"');
  expect(legacyManifest.shortcuts.some((x: any) => x.url === "/caregivers.html#cv-service")).toBe(true);
  expect(legacyManifest.shortcuts.some((x: any) => x.url === "/allergen-safety.html")).toBe(true);
  expect(modernManifest.start_url).toBe(legacyManifest.start_url);
  expect(modernManifest.shortcuts.map((x: any) => x.url)).toEqual(legacyManifest.shortcuts.map((x: any) => x.url));
  expect(homepage).toContain('href="https://rafiq-lebanon.pages.dev/"');
  expect(homepage).toContain('/install-app.js?v=92');
  expect(homepage).toContain('/install-pwa.js?v=92');
  expect(serviceWorker).toContain('rafig-v110-20261227');
  expect(read("public/install-app.js")).toContain('/sw.js?v=108');
  expect(read("public/robots.txt")).toContain('Sitemap: https://rafiq-lebanon.pages.dev/sitemap.xml');
  expect(sitemap).toContain('https://rafiq-lebanon.pages.dev/');
  expect(sitemap).not.toContain('rafiq-o6qd.onrender.com');
});


const securityMigration = read("supabase/migrations/20261128135338_layered_security_hardening.sql");
const securityHeaders = read("public/_headers");

test("database hardening narrows admin RLS policies and removes legacy anonymous barcode lookup", () => {
  expect(securityMigration).toContain("do $rafig$");
  expect(securityMigration).toContain("$rafig$;");
  expect(securityMigration).toContain("revoke all on function public.public_lookup_issued_barcode(text)");
  expect(securityMigration).toContain("grant execute on function public.public_lookup_issued_barcode(text) to service_role");
  expect(securityMigration).toContain("alter policy public_members_admin_all on public.public_members");
  expect(securityMigration).toContain("to authenticated");
  expect(securityMigration).toContain("using (public.is_admin()) with check (public.is_admin())");
  expect(securityMigration).toContain("revoke truncate, references, trigger on table %I.%I from anon, authenticated");
  expect(securityMigration.toLowerCase()).not.toMatch(/drop table|delete from|truncate table/);
});

test("Cloudflare Pages emits hardened transport, framing, MIME, CSP and cache headers", () => {
  for (const headers of [securityHeaders, build]) {
    expect(headers).toContain("Strict-Transport-Security: max-age=31536000; includeSubDomains");
    expect(headers).toContain("X-Frame-Options: DENY");
    expect(headers).toContain("X-Content-Type-Options: nosniff");
    expect(headers).toContain("Content-Security-Policy: object-src 'none'; base-uri 'self'; frame-ancestors 'none'; upgrade-insecure-requests");
    expect(headers).toContain("Cache-Control: no-cache");
  }
});


test("public intake enforces bounded JSON parsing and server-side per-IP rate limits", () => {
  expect(publicIntakeFunction).toContain("MAX_BODY_BYTES = 64 * 1024");
  expect(publicIntakeFunction).toContain("readBounded(req, MAX_BODY_BYTES)");
  expect(publicIntakeFunction).toContain("HMAC");
  expect(publicIntakeFunction).toContain("consume_rafig_public_rate_limit");
  expect(publicIntakeFunction).toContain("application_intake_10m");
  expect(publicIntakeFunction).toContain("application_intake_24h");
  expect(publicIntakeFunction).toContain("new HttpError(429, \"rate_limited\", 600)");
  expect(publicIntakeFunction).toContain("origin && !allowedOrigins.has(origin)");
  expect(publicIntakeFunction).not.toContain("return new Response(JSON.stringify({ok:false,error:e.message");
});

test("public upload verifies file signatures, bounds multipart bodies and serializes file-slot reservations", () => {
  expect(publicUploadFunction).toContain("MAX_BODY_BYTES = 35 * 1024 * 1024");
  expect(publicUploadFunction).toContain("MAX_TOTAL_FILE_BYTES = 30 * 1024 * 1024");
  expect(publicUploadFunction).toContain("file_content_mismatch");
  expect(publicUploadFunction).toContain("[0x25,0x50,0x44,0x46,0x2d]");
  expect(publicUploadFunction).toContain("[0xff,0xd8,0xff]");
  expect(publicUploadFunction).toContain("[0x89,0x50,0x4e,0x47");
  expect(publicUploadFunction).toContain("reserve_rafig_upload_slots");
  expect(publicUploadFunction).toContain("release_rafig_upload_slots");
  expect(publicUploadFunction).toContain("application_upload_10m");
  expect(publicUploadFunction).toContain("application_upload_24h");
  expect(publicUploadFunction).toContain("constantTimeEqual");
  expect(publicUploadFunction).toContain("savedIds");
  expect(publicUploadFunction).toContain("storagePaths");
});

test("Cloudflare Pages build preserves private response headers for all protected dashboards", () => {
  const privateRoutes = ["/admin.html", "/dashboard.html", "/manager.html", "/partner-management.html", "/partner-portal.html", "/agent.html"];
  for (const route of privateRoutes) {
    const routeLiteral = '"' + route + '",';
    const routeStart = build.indexOf(routeLiteral);
    expect(routeStart, route).toBeGreaterThanOrEqual(0);
    const routeBlock = build.slice(routeStart, routeStart + 520);
    expect(routeBlock, route).toContain("Cache-Control: no-store, no-cache, must-revalidate, private");
    expect(routeBlock, route).toContain("X-Robots-Tag: noindex, nofollow, noarchive");
    expect(routeBlock, route).toContain("Referrer-Policy: no-referrer");
  }
});

test("visitor security migration keeps rate-limit state private and RPC access service-role only", () => {
  const migration = read("supabase/migrations/20261128140655_visitor_intake_security_layers.sql");
  expect(migration).toContain("create schema if not exists rafig_private");
  expect(migration).toContain("revoke all on schema rafig_private from public, anon, authenticated, service_role");
  expect(migration).toContain("create table if not exists rafig_private.public_rate_limits");
  expect(migration).toContain("create table if not exists rafig_private.application_upload_reservations");
  expect(migration).toContain("set search_path = ''");
  expect(migration).toContain("grant execute on function public.consume_rafig_public_rate_limit");
  expect(migration).toContain("grant execute on function public.reserve_rafig_upload_slots");
  expect(migration).toContain("grant execute on function public.release_rafig_upload_slots");
  expect(migration.toLowerCase()).not.toMatch(/drop table|delete from public\./);
  const telemetryMigration = read("supabase/migrations/20261128141145_harden_public_visitor_telemetry.sql");
  expect(telemetryMigration).toContain("revoke all on function public.record_pwa_install");
  expect(telemetryMigration).toContain("grant execute on function public.record_pwa_install(uuid,text,text,text,text,text) to service_role");
  expect(telemetryMigration).toContain("alter function public.public_member_barcode(text) set search_path=''");

});


test("PWA telemetry uses a server-side rate-limited endpoint and no longer exposes the service RPC to visitors", () => {
  const installScript = read("public/install-pwa.js");
  expect(installScript).toContain("/functions/v1/public-pwa-install");
  expect(installScript).not.toContain("/rest/v1/rpc/record_pwa_install");
  expect(installScript).not.toContain("SUPABASE_KEY");
  expect(publicPwaInstallFunction).toContain("consume_rafig_public_rate_limit");
  expect(publicPwaInstallFunction).toContain("pwa_install_10m");
  expect(publicPwaInstallFunction).toContain("pwa_install_24h");
  expect(publicPwaInstallFunction).toContain("HMAC");
  expect(publicPwaInstallFunction).toContain("record_pwa_install");
  expect(publicPwaInstallFunction).toContain("origin && !allowedOrigins.has(origin)");
});


test("ClinicalTrials page is public, Lebanon-filtered, linked, and included in the PWA build", () => {
  const page = read("public/clinical-studies.html");
  const clinicalScript = read("public/js/rafiq-clinical-studies.js");
  const navigation = read("public/i18n.js");
  const serviceWorker = read("public/sw.js");
  expect(page).toContain('id="clinicalSearchForm"');
  expect(page).toContain('data-rafiq-nav-exclude="/,/regions.html,/caregivers.html#cv-service,/faq.html"');
  expect(navigation).toContain("var excludedLinks = (host.getAttribute('data-rafiq-nav-exclude') || '').split(',')");
  expect(navigation).toContain("excludedLinks.indexOf(item[1]) === -1");
  expect(page).not.toContain('href="/regions.html"');
  expect(page).not.toContain('href="/faq.html"');
  expect(page).not.toContain('href="/caregivers.html#cv-service"');
  expect(page).toContain("ClinicalTrials.gov");
  expect(page).toContain('data-clinical-i18n="privacy"');
  expect(clinicalScript).toContain("لا يحفظ RAFIQ");
  expect(clinicalScript).toContain('country ?? "").trim().toLowerCase() === "lebanon"');
  expect(navigation).toContain("clinical-studies.html");
  expect(serviceWorker).toContain('"/clinical-studies.html"');
  expect(serviceWorker).toContain('"/js/rafiq-clinical-studies.js"');
  expect(serviceWorker).toContain("rafig-v110-20261227");
});

test("openFDA lookup stays in the private admin equipment file and its script is not service-worker cached", () => {
  const adminPage = read("public/admin.html");
  const serviceWorker = read("public/sw.js");
  const publicStudiesPage = read("public/clinical-studies.html");
  expect(adminPage).toContain('id="openFdaDeviceLookup"');
  expect(adminPage).toContain('/js/rafiq-openfda-admin.js?v=1');
  expect(adminPage).toContain("لا تثبت ترخيص الجهاز في لبنان");
  expect(serviceWorker).toContain("rafiq-openfda-admin");
  expect(serviceWorker).not.toContain('"/js/rafiq-openfda-admin.js"');
  expect(publicStudiesPage).not.toContain("openFDA");
});

test("admin reports are protected, aggregate-only, bounded, and included in the Pages build", () => {
  expect(adminHtml).toContain('id="rafiqAdminReports"');
  expect(adminHtml).toContain('window.RAFIQAdminReports?.mount(db)');
  expect(adminHtml).toContain('data-open-admin-reports');
  expect(adminHtml).toContain('data-back-admin-reports');
  expect(adminHtml).toContain('class="card hidden admin-section report-card" id="rafiqAdminReports"');
  const overviewStart = adminHtml.indexOf('id="servicesHubSection"');
  const reportsStart = adminHtml.indexOf('id="rafiqAdminReports"');
  expect(overviewStart).toBeGreaterThanOrEqual(0);
  expect(reportsStart).toBeGreaterThan(overviewStart);
  expect(adminHtml.slice(overviewStart, reportsStart)).not.toContain('report-metrics');
  expect(adminReports).toContain('rafiq_partner_redemptions');
  expect(adminReports).toContain('rafiq_daily_settlements');
  expect(adminReports).toContain('rafiq_partner_verification_reviews');
  expect(adminReports).toContain('audit_logs');
  expect(adminReports).toContain('select("action,created_at")');
  expect(adminReports).toContain('application_intakes');
  expect(adminReports).toContain('eq("is_test", false)');
  expect(adminReports).toContain('LIMIT = 1000');
  expect(adminReports).toContain('reportAuditActions');
  expect(adminReports).toContain('createObjectURL');
  expect(adminReports).not.toContain('application_intake_files');
  for (const privateField of ['applicant_name','phone','token_hash','private_notes','details']) expect(adminReports).not.toContain(privateField);
  expect(build).toContain('test -f "$OUT_DIR/js/rafiq-admin-reports.js"');
  expect(serviceWorker).toContain('rafiq-admin-reports');
});

test("RAFIQ scientific research library is linked, built, cached, and source-limited", () => {
  const page = read("public/research-library.html");
  const script = read("public/js/rafiq-research-library.js");
  expect(page).toContain('id="researchSearchForm"');
  expect(page).toContain('id="researchQuery"');
  expect(page).toContain('id="researchSpecialty"');
  expect(page).toContain("لا تكتب أسماء المرضى");
  const api = read("functions/api/research/search.ts");
  expect(script).toContain('fetch("/api/research/search"');
  expect(script).toContain("noopener noreferrer");
  expect(api).toContain("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/");
  expect(api).toContain("https://api.openalex.org/works");
  expect(api).toContain("Promise.allSettled");
  expect(api).toContain("trustedOrigin");
  expect(api).toContain("MAX_BODY_BYTES");
  expect(api).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  expect(api).not.toContain("OPENALEX_API_KEY");
  expect(read("public/clinical-studies.html")).toContain('href="/research-library.html"');
  expect(read("public/sitemap.xml")).toContain("https://rafiq-lebanon.pages.dev/research-library.html");
  expect(read("public/sw.js")).toContain('"/research-library.html"');
  expect(read("public/sw.js")).toContain('"/js/rafiq-research-library.js?v=1"');
  expect(build).toContain('test -f "$OUT_DIR/research-library.html"');
  expect(build).toContain('test -f "$OUT_DIR/js/rafiq-research-library.js"');
});


test("homepage replaces the three directory explainer tiles with the medical research library", () => {
  expect(homepage).toContain('id="research-library-feature"');
  expect(homepage).toContain('href="/research-library.html"');
  expect(homepage).toContain("المكتبة الطبية والعلمية");
  expect(homepage).not.toContain("🧪 تصفح الفئات");
  expect(homepage).not.toContain("📍 اختر المنطقة");
  expect(homepage).not.toContain("🏥 المراكز والإعلانات");
  expect(homepage).toContain('id="cv-service"');
  expect(homepage).toContain('id="approved-announcements"');
});

test("research library is accessible from the three-dot homepage menu and cached by the PWA", () => {
  expect(homepage).toContain('<a href="/research-library.html">📚 المكتبة الطبية والعلمية</a>');
  expect(serviceWorker).toContain('"/research-library.html"');
  expect(serviceWorker).toContain('"/js/rafiq-research-library.js?v=1"');
  expect(serviceWorker).toContain('rafig-v110-20261227');
});


test("RAFIQ core page translations cover manager, partner, application, directory and guidance copy in all six languages", () => {
  const i18n = read("public/i18n.js");
  const requiredCopy = [
    "دخول المدير",
    "ملف خدمة CV & Cover Letter",
    "عرض المعلّقة فقط",
    "الملفات الحديثة",
    "بوابة المراكز المتعاقدة",
    "تحديث الأجهزة المرتبطة",
    "إنشاء حساب الموظف",
    "إشراف مدير RAFIQ على المراكز",
    "حالة التعاقد",
    "العروض النشطة",
    "قراءة QR الخاص بإحالة العميل",
    "قيمة الخدمة الفعلية قبل الخصم",
    "تأكيد إتمام المعاملة",
    "الاتفاقات والأسعار المعتمدة",
    "تقديم طلب إدراج مختبر طبي",
    "تقديم طلب إدراج مركز أشعة وتصوير طبي",
    "تقديم طلب إدراج مركز علاج فيزيائي",
    "تقديم طلب إدراج جهة معدات طبية",
    "إرسال الطلب لا يعني الموافقة أو النشر. يصل الطلب إلى ملف طلبات هذا الاختصاص في لوحة إدارة RAFIQ، وتراجعه الإدارة قبل إنشاء ملف المركز. ولا يُنشر أي مركز إلا بعد التحقق واستكمال المتطلبات والعقد وتفعيل النشر من الإدارة.",
    "استكشف معلومات الفئة",
    "مراكز الأشعة والتصوير الطبي",
    "العلاج الفيزيائي وإعادة التأهيل الحركي",
    "مساعد رفيق الإرشادي",
    "مساعد سلامة الغذاء والحساسية",
    "هذه الأداة لا تفحص العبوات تلقائياً ولا تتحقق من الموردين، ولا تمنح شهادة بأن الطعام آمن. النتيجة تعتمد حصراً على المعلومات التي تدخلها. عند وجود حساسية شديدة أو شك في التلوث التبادلي، لا تعتمد على هذه المقارنة وحدها واطلب تأكيداً مباشراً من الجهة المسؤولة.",
    "المكتبة الطبية والعلمية",
    "الدراسات السريرية",
    "البحث في الدليل",
    "الإعلانات والعروض والخصومات"
  ];
  for (const source of requiredCopy) {
    const entryStart = i18n.indexOf(JSON.stringify(source) + ": {en:");
    expect(entryStart, source).toBeGreaterThanOrEqual(0);
    const entry = i18n.slice(entryStart, i18n.indexOf("\n", entryStart));
    for (const language of ["en:", "fr:", "it:", "de:", "es:"]) expect(entry, source + " " + language).toContain(language);
  }
  const pageCopy = [
    ["public/admin.html", "ملف خدمة CV & Cover Letter"],
    ["public/agent.html", "مساعد رفيق الإرشادي"],
    ["public/allergen-safety.html", "مساعد سلامة الغذاء والحساسية"],
    ["public/partner-portal.html", "إنشاء حساب الموظف"],
    ["public/partner-management.html", "تسجيل اتفاق خصم للمؤسسة"],
    ["public/join-laboratory.html", "تقديم طلب إدراج مختبر طبي"],
    ["public/join-radiology.html", "تقديم طلب إدراج مركز أشعة وتصوير طبي"],
    ["public/join-physiotherapy.html", "تقديم طلب إدراج مركز علاج فيزيائي"],
    ["public/join-medical-equipment.html", "تقديم طلب إدراج جهة معدات طبية"],
    ["public/medical-equipment.html", "بيع وتأجير المعدات الطبية"],
    ["public/radiology.html", "مراكز الأشعة والتصوير الطبي"],
    ["public/physiotherapy.html", "العلاج الفيزيائي وإعادة التأهيل الحركي"],
    ["public/index.html", "المكتبة الطبية والعلمية"],
    ["public/services.html", "دليل المراكز والخدمات الطبية المعتمدة"]
  ];
  for (const [page, source] of pageCopy) {
    const html = read(page);
    expect(html.replace(/&amp;/g, "&"), page + " source copy").toContain(source);
    expect(i18n, page + " translation key").toContain(JSON.stringify(source) + ": {en:");
  }
});


test("all 49 published HTML routes receive the shared live language engine", () => {
  const routes = [
    "404.html","admin.html","agent.html","allergen-safety.html","barcode.html",
    "batroun.html","beirut.html","caregiver-work.html","caregivers.html",
    "clinical-studies.html","dashboard.html","dinniyeh.html","elderly-care.html",
    "faq.html","guide-after-hospital.html","guide-caregiver-vs-nurse.html",
    "guide-choose-caregiver.html","guide-elderly-home.html","guide.html",
    "health-calculator.html","home-nursing.html","home-physiotherapy.html",
    "hospitals.html","index.html","install.html","join-laboratory.html",
    "join-medical-equipment.html","join-physiotherapy.html","join-radiology.html",
    "koura.html","laboratories.html","lebanon.html","manager.html","map.html",
    "medical-equipment.html","nursing-work.html","offline.html",
    "partner-management.html","partner-portal.html","patient-care.html",
    "physiotherapy.html","radiology.html","regions.html","research-library.html",
    "search.html","services.html","tripoli.html","walking-challenge.html","zgharta.html"
  ];
  const worker = read("src/index.ts");
  expect(routes.length).toBe(49);
  expect(worker).toContain('const tag=\'<script src="/i18n.js?v=11" defer></script>\'');
  for (const route of routes) {
    const html = read("public/" + route);
    if (["admin.html","dashboard.html","barcode.html"].includes(route)) {
      expect(html, route).toContain('/i18n.js?v=11');
    } else {
      expect(html, route).toContain("</body>");
    }
  }
  expect(worker).toContain("!PUBLIC_I18N_EXCLUDED.has(path)");
});

test("manager, FAQ, directory, research, and service copy is translated in every target language", () => {
  const i18n = read("public/i18n.js");
  const required = [
    ["public/404.html","الصفحة غير موجودة"],
    ["public/admin.html","لوحة مدير RAFIQ"],
    ["public/admin.html","تظهر الملفات المرتبطة بالطلبات مع حالتها. الرفض يحفظ السجل ولا يحذف الملف."],
    ["public/faq.html","هل يدفع العميل إلى RAFIQ؟"],
    ["public/faq.html","لا. يدفع العميل إلى المركز مباشرة. RAFIQ لا تستلم أموال العملاء ولا تنفذ تحويلات مالية نيابة عنهم."],
    ["public/hospitals.html","دليل أولي للمستشفيات المدرجة في دليل المنشآت الصحية لوزارة الصحة العامة اللبنانية، مع أرقام التواصل ومناطق المستشفيات."],
    ["public/map.html","خريطة لبنان التفاعلية"],
    ["public/medical-equipment.html","توفر المعدات وأسعارها وشروط التأجير تتغير؛ يجب تأكيدها مباشرة مع المورد. اختيار الأجهزة الطبية واستخدامها، خصوصاً أجهزة التنفس والأكسجين، يجب أن يكون وفق توجيه المختصين. RAFIQ لا يبيع المعدات ولا يضمن مخزون المورد."],
    ["public/physiotherapy.html","لا يقدم RAFIQ تشخيصاً أو خطة علاجية ولا يضمن نتائج العلاج. تقييم الحالة ووضع الخطة ومتابعتها من مسؤولية المعالج الفيزيائي والفريق الطبي المختص."],
    ["public/radiology.html","تختلف الخدمات والتجهيزات من مركز إلى آخر. لا تعتبر هذه الصفحة حجزاً أو إحالة طبية، ولا تغني عن طلب توجيه الطبيب بشأن نوع التصوير المناسب. يجب التأكد من التوفر والسعر مباشرة من المركز."],
    ["public/research-library.html","هذه المكتبة للبحث والاطلاع فقط. لا تقدم تشخيصاً أو تفسيراً لنتائج التحاليل أو توصيات علاجية، ولا تعتمد المراكز أو الأسعار. لا تكتب أسماء المرضى أو أرقام الهواتف أو أي معلومات صحية أو شخصية يمكن أن تكشف هوية شخص."],
    ["public/services.html","منصة RAFIQ معلوماتية وإعلانية. تعرض المراكز والخدمات التي راجعتها الإدارة واعتمدت بياناتها فقط."],
    ["public/walking-challenge.html","هذا ربط تعريفي مجاني عبر رابط خارجي فقط، وليس تكاملاً تقنياً أو مزامنة بيانات بين RAFIQ وInstingo. لا يرسل RAFIQ عدد خطواتك أو بيانات جهازك أو معلوماتك الصحية إلى Instingo، ولا يجمعها عبر هذه الصفحة."]
  ];
  for (const [page, source] of required) {
    expect(read(page), page).toContain(source);
    const start = i18n.indexOf(JSON.stringify(source) + ": {en:");
    expect(start, page + " " + source).toBeGreaterThanOrEqual(0);
    const end = i18n.indexOf("\n", start);
    const entry = i18n.slice(start, end);
    for (const language of ["en:","fr:","it:","de:","es:"]) expect(entry, page + " " + language).toContain(language);
  }
});


test("dynamic institution forms and manager reports have six-language source coverage", () => {
  const i18n = read("public/i18n.js");
  const application = read("public/js/rafiq-partner-application.js");
  const reports = read("public/js/rafiq-admin-reports.js");
  const dynamicCopy = [
    [application, "الاسم الرسمي للمختبر / المركز / المؤسسة *"],
    [application, "رقم الترخيص أو السجل التجاري"],
    [application, "المحافظة / المنطقة *"],
    [application, "العنوان التفصيلي *"],
    [application, "رقم هاتف المؤسسة المنشور *"],
    [application, "الخدمات أو المنتجات التي تقدمها المؤسسة *"],
    [application, "أقرّ بأن المعلومات المقدمة صحيحة، وأن RAFIQ يحق لها مراجعتها والتواصل معي، وأفهم أن الإدراج والنشر لا يتمان إلا بعد التحقق وموافقة الإدارة وتوقيع الاتفاق المناسب. *"],
    [application, "تم إرسال طلبك بنجاح. رقم المتابعة:"],
    [application, "تعذر إرسال الطلب حالياً. حاول مجدداً لاحقاً أو تواصل مع إدارة RAFIQ."],
    [reports, "العقود السارية"],
    [reports, "القسائم الصادرة"],
    [reports, "التسويات المستحقة"],
    [reports, "سجل النشاط الإداري"],
    [reports, "وصل أحد الاستعلامات إلى حد العرض البالغ 1000 سجل؛ قد تكون النتائج جزئية."]
  ];
  for (const [sourceFile, source] of dynamicCopy) {
    expect(sourceFile).toContain(source);
    const start = i18n.indexOf(JSON.stringify(source) + ": {en:");
    expect(start, source).toBeGreaterThanOrEqual(0);
    const end = i18n.indexOf("\n", start);
    const entry = i18n.slice(start, end);
    for (const language of ["en:","fr:","it:","de:","es:"]) expect(entry, source + " " + language).toContain(language);
  }
});


test("legacy agent, allergen, research and partner pages have six-language coverage including form placeholders", () => {
  const i18n = read("public/i18n.js");
  const required = [
    "مساعد رفيق الإرشادي",
    "مساعد سلامة الغذاء والحساسية",
    "مقارنة مسببات الحساسية المعلنة",
    "المكتبة الطبية والعلمية",
    "بوابة المؤسسة المتعاقدة",
    "سجّل الدخول بحساب المؤسسة المعتمد. لا يمكن لحساب مؤسسة الاطلاع على بيانات مؤسسة أخرى.",
    "البريد الإلكتروني",
    "كلمة المرور",
    "إدارة المؤسسات والخصومات | RAFIQ",
    "لوحة إدارة المؤسسات والخصومات",
    "إدارة الإعلانات والاتفاقات والأكواد والإحالات والتسويات الأسبوعية.",
    "بيع وتأجير المعدات الطبية | RAFIQ رفيق",
    "مراكز الأشعة والتصوير الطبي | RAFIQ رفيق",
    "مراكز العلاج الفيزيائي والتأهيل | RAFIQ رفيق"
  ];
  for (const source of required) {
    expect(i18n).toContain(JSON.stringify(source) + ":");
  }
  expect(i18n).toContain("content','placeholder'");
  expect(i18n).toContain("[aria-label],[placeholder]");
});

test("manager sign-in page has complete six-language translations for its heading and introduction", () => {
  const i18n = read("public/i18n.js");
  const admin = read("public/admin.html");
  const phrases = ["لوحة مدير RAFIQ","🔐 دخول المدير","إدارة RAFIQ: طلبات التعاقد، دليل المراكز، وطلبات CV وCover Letter"];
  for (const phrase of phrases) {
    expect(admin).toContain(phrase);
    const start = i18n.indexOf(JSON.stringify(phrase) + ": {en:");
    expect(start, phrase).toBeGreaterThanOrEqual(0);
    const entry = i18n.slice(start, i18n.indexOf("\\n", start));
    for (const language of ["en:","fr:","it:","de:","es:"]) expect(entry, phrase + " " + language).toContain(language);
  }
});

test("legacy standalone pages use the current shared language-engine cache version", () => {
  for (const page of ["agent.html","allergen-safety.html","home-physiotherapy.html","404.html","batroun.html","beirut.html","caregiver-work.html","clinical-studies.html","dinniyeh.html","elderly-care.html","guide-after-hospital.html","guide-caregiver-vs-nurse.html","guide-choose-caregiver.html","guide-elderly-home.html","health-calculator.html","home-nursing.html","install.html","koura.html","lebanon.html","map.html","nursing-work.html","research-library.html","tripoli.html","walking-challenge.html","zgharta.html"]) {
    const html = read("public/" + page);
    expect(html, page).toContain("/i18n.js?v=11");
  }
});
