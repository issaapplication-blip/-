import { expect, test } from "bun:test";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");
const webAgent = read("functions/api/agent/chat.ts");
const legacyTelegram = read("functions/api/telegram/webhook.ts");
const cvAdmin = read("public/admin.html");
const legacyDashboard = read("public/dashboard.html");
const build = read("ops/build-cloudflare-pages.sh");
const wrangler = read("wrangler.toml");
const privateHeadersMiddleware = existsSync(resolve(import.meta.dir, "../../functions/_middleware.ts")) ? read("functions/_middleware.ts") : "";
const adminHtml = read("public/admin.html");
const backend = read("src/index.ts");
const adminMigration = read("supabase/migrations/20261120110000_require_active_admin_profile.sql");
const partnerVerificationMigration = read("supabase/migrations/20261209190000_rafiq_partner_verification_workflow.sql");
const workflow = read(".github/workflows/rafiq-edge-function-tests.yml");
const manifest = JSON.parse(read("public/manifest.webmanifest"));
const sitemap = read("public/sitemap.xml");
const mapPage = read("public/map.html");
const homepage = read("public/index.html");
const aboutPage = read("public/about-rafiq.html");
const partnerPortal = read("public/partner-portal.html");
const partnerManagement = read("public/partner-management.html");
const barcodePage = read("public/barcode.html");
const globalI18n = read("public/i18n.js");
const spanishLocale = read("public/js/locales/es.js");
const arabicLocale = read("public/js/locales/ar.js");
const serviceWorker = read("public/sw.js");
const installApp = read("public/install-app.js");
const installPwa = read("public/install-pwa.js");
const adminReports = read("public/js/rafiq-admin-reports.js");
const publicIntakeFunction = read("supabase/functions/public-application-intake/index.ts");
const publicUploadFunction = read("supabase/functions/public-application-upload/index.ts");
const publicPwaInstallFunction = read("supabase/functions/public-pwa-install/index.ts");
const partnerIntakeFunction = read("supabase/functions/partner-application-intake/index.ts");
const redirects = read("public/_redirects");
const pwaIconsWorkflow = read(".github/workflows/rafig-pwa-icons.yml");
const backupVerify = read("ops/verify.sh");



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
  expect(build).toContain('test -f "$OUT_DIR/map.html"');
  expect(mapPage).toContain('https://www.openstreetmap.org/export/embed.html');
  expect(mapPage).toContain('title="خريطة تفاعلية للبنان من OpenStreetMap"');
  expect(mapPage).toContain('href="/regions.html"');
  expect(serviceWorker).toContain('"/map.html"');
  expect(serviceWorker).toMatch(/var CACHE = "rafig-v\d{3}-\d{8}";/);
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

test("public guide assistant uses optional free Cloudflare AI without database access or outbound messaging", () => {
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
  expect(webAgent).toContain("env.AI.run(WORKERS_AI_MODEL");
  expect(webAgent).toContain("@cf/meta/llama-3.1-8b-instruct-fp8-fast");
  expect(wrangler).toContain("[ai]");
  expect(wrangler).toContain('binding = "AI"');
  expect(webAgent).toContain("privateDataPattern");
  expect(webAgent).toContain("phonePattern");
  expect(webAgent).toContain("emailPattern");
  expect(webAgent).toContain("rafiq-privacy-guard");
  expect(webAgent).toContain("cloudflare-workers-ai");
  expect(webAgent).toContain("medicalAdvicePattern");
  expect(webAgent).toContain("emergencyPattern");
  expect(webAgent).not.toContain("api.openai.com");
  expect(webAgent).not.toContain("generativelanguage.googleapis.com");
  expect(webAgent).not.toContain("localStorage");
  expect(webAgent).not.toContain("sessionStorage");
});


test("Cloudflare Pages source and bundle exclude the retired legacy admin client and keep the Google OAuth gate", () => {
  expect(existsSync(resolve(import.meta.dir, "../../public/admin.js"))).toBe(false);
  expect(build).toContain('rm -f "$OUT_DIR/admin.js"');
  expect(build).toContain('test ! -e "$OUT_DIR/admin.js"');
  expect(adminHtml).toContain('/js/rafiq-admin-mfa.js?v=2');
  expect(adminHtml).not.toContain('<script src="/admin.js"');
});

test("Cloudflare build requires an HTTPS Pages origin and excludes the legacy auto-reply poller", () => {
  expect(build).toContain("RAFIQ_PUBLIC_BASE_URL");
  expect(build).toContain('rm -f "$OUT_DIR/auto-reply.mjs"');
  expect(build).toContain("Suspended Render URL remains");
  expect(build).toContain('test -f "$OUT_DIR/caregivers.html"');
  expect(build).not.toContain('test -f "$OUT_DIR/app.html"');
  expect(build).toContain('include":["/*"]');
  expect(privateHeadersMiddleware).toContain("no-store, no-cache, must-revalidate, private");
  expect(privateHeadersMiddleware).toContain("X-Robots-Tag");
  expect(privateHeadersMiddleware).toContain("Referrer-Policy");
});

test("Cloudflare Pages build confines destructive output cleanup to dist and scopes cache headers by asset type", () => {
  expect(build).toContain('OUT_DIR="$(realpath -m -- "$OUT_DIR_INPUT")"');
  expect(build).toContain('"$REPO_ROOT/dist"|"$REPO_ROOT/dist/"*');
  expect(build).toContain('refusing OUT_DIR outside the dedicated repository dist/ directory');
  expect(build).toContain('"/*.html"');
  expect(build).toContain('"  Cache-Control: no-store"');
  expect(build).toContain('"/js/*"');
  expect(build).toContain('"/css/*"');
  const globalHeaders = build.slice(build.indexOf("headers = ["), build.indexOf('"  Cache-Control: no-store"'));
  expect(globalHeaders).not.toContain("Cache-Control: no-store");
  for (const page of ["laboratory", "radiology", "physiotherapy", "medical-equipment"]) {
    expect(build).toContain('grep -Eq "^[[:space:]]*/join-' + page + '\\\\.html[[:space:]]+/join-' + page + '[[:space:]]+301[[:space:]]*$"');
  }
});

test("canonical RAFIQ logo path is enforced across Pages, backend, PWA icons and redirects", () => {
  expect(build).toContain('test -f "$OUT_DIR/assets/rafiq/logo-rafiq.png"');
  expect(build).toContain('if [[ -e "$OUT_DIR/assets/rafig-logo.png" ]]');
  expect(backend).toContain('/assets/rafiq/logo-rafiq.png');
  expect(backend).not.toContain('/assets/rafig-logo.png');
  expect(pwaIconsWorkflow).toContain('public/assets/rafiq/logo-rafiq.png');
  expect(pwaIconsWorkflow).not.toContain('public/assets/rafig-logo.png');
  expect(redirects).toContain('/assets/rafig-logo.png /assets/rafiq/logo-rafiq.png 301');
});

test("legacy-host validation scans only the built bundle, not source templates", () => {
  expect(workflow).toContain("grep -RniE 'onrender\\.com|rafiq-o6qd' dist/;");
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
  expect(adminHtml).toContain("isAdminFlag!==true||profile?.role!=='admin'||profile?.status!=='active'");
  expect(adminHtml).not.toContain("ownerByEmail");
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
  const v8Pages = ["public/laboratories.html","public/radiology.html","public/physiotherapy.html","public/medical-equipment.html"];
  for (const path of v8Pages) expect(read(path)).toContain("/i18n.js?v=8");
  expect(read("public/index.html")).toContain("/i18n.js?v=11");
  for (const path of directoryPages.filter(path => path !== "public/regions.html" && path !== "public/index.html" && !v8Pages.includes(path))) {
    expect(read(path)).toContain("/i18n.js?v=6");
  }
  expect(read("public/regions.html")).toContain("/i18n.js?v=7");
});

test("directory, category, FAQ, guide, and CV copy has explicit English, French, Italian, and German translations", () => {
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
});

test("Lebanon regions directory localizes generated district and locality labels", () => {
  const regions = read("public/regions.html");
  for (const language of ["ar", "en", "fr", "it", "de"]) {
    expect(regions).toContain(language + ":{districts:");
  }
  expect(regions).toContain("document.addEventListener('rafiq:i18n',render)");
});

test("public language engine parses as valid JavaScript", () => {
  expect(() => new Function(directoryI18n)).not.toThrow();
});

test("shared language engine preserves legacy menus unless a page opts out", () => {
  expect(directoryI18n).toContain("function ensureTopbar()");
  expect(directoryI18n).toContain("!host.hasAttribute('data-rafiq-no-topbar-menu')");
  expect(read("public/index.html")).toContain('data-rafiq-no-topbar-menu="true"');
  expect(directoryI18n).toContain("host.insertBefore(details, host.firstChild)");
  expect(directoryI18n).toContain("host.insertBefore(bar, host.firstChild)");
  expect(directoryI18n).toContain(".topbar>.topbar-menu{order:1");
  expect(directoryI18n).toContain(".topbar>.ra-lang{order:2");
  expect(directoryI18n).toContain(".topbar>.ra-lang .ra-lang-menu button{display:flex;width:100%");
  for (const path of ["public/index.html","public/services.html","public/laboratories.html","public/radiology.html","public/physiotherapy.html","public/medical-equipment.html"]) {
    expect(read(path)).toContain("/i18n.js");
  }
  expect(adminHtml).toContain('data-rafiq-internal');
  expect(adminHtml).toContain('/i18n.js?v=8');
  expect(adminHtml).toContain('<header class="topbar" aria-label="شريط RAFIQ الرئيسي"></header>');
});


test("homepage specialty services render as compact responsive tiles with unchanged destinations", () => {
  const home = read("public/index.html");
  const css = read("public/css/rafig-premium.css");
  expect(home).toContain('id="rafiq-service-overview"');
  expect(home.indexOf('id="rafiq-platform-purpose"')).toBeLessThan(home.indexOf('id="rafiq-family-membership"'));
  expect(home.indexOf('id="rafiq-family-membership"')).toBeLessThan(home.indexOf('id="cv-service"'));
  expect(home.indexOf('id="cv-service"')).toBeLessThan(home.indexOf('id="rafiq-service-overview"'));
  expect(home).toContain("grid-template-columns:repeat(4,minmax(0,1fr))");
  for (const destination of ["/caregivers.html", "https://instant-wizard-strawberry.wordpress.com/"]) {
    expect(home).toContain('href="' + destination + '"' );
  }
  expect(home).not.toContain('href="/partner-portal.html"');
  expect(home).not.toMatch(/href=["\'][^"\']*(?:admin|manager)(?:\.html|\/|\?|#|["\'])/i);
  expect(home).toContain("rafiq-service-tiles");
  for (const path of ["/laboratories.html", "/radiology.html", "/physiotherapy.html", "/medical-equipment.html"]) {
    expect(home).toContain('href="' + path + '"');
  }
  expect(home).toContain("الجهات تُنشر بعد مراجعة الإدارة");
  expect(home).toContain("لا تُرسل منها طلبات انضمام أو نماذج تسجيل");
  expect(css).toContain("#rafiq-service-overview .rafiq-service-tiles");
  expect(css).toContain("grid-template-columns:repeat(4,minmax(0,1fr))");
  expect(css).toContain("@media(max-width:520px)");
  expect(home).not.toContain('class="grid service-category-grid"');
  expect(home).not.toContain("rafigPartnerApplicationForm");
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

test("homepage feature image does not receive a logo overlay", () => {
  expect(homepage).not.toContain(".home-feature-figure:after");
  expect(homepage).toContain('class="rafiq-home-cover-picture"');
  expect(homepage).toContain('class="hero-logo"');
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
  expect(modernManifest.start_url).toBe(legacyManifest.start_url);
  expect(modernManifest.shortcuts.map((x: any) => x.url)).toEqual(legacyManifest.shortcuts.map((x: any) => x.url));
  const workerCacheVersion = serviceWorker.match(/var CACHE = "rafig-v(\d+)-\d{8}";/)?.[1];
  const installerVersion = installApp.match(/serviceWorker\.register\("\/sw\.js\?v=(\d+)"/)?.[1];
  expect(workerCacheVersion).toBeTruthy();
  expect(installerVersion).toBe(workerCacheVersion);
  expect(homepage).toContain('href="https://rafiq-lebanon.pages.dev/"');
  expect(homepage).toContain('/install-app.js?v=103');
  expect(homepage).toContain('/install-pwa.js?v=95');
  expect(serviceWorker).toMatch(/var CACHE = "rafig-v\d{3}-\d{8}";/);
  expect(installApp).toMatch(/serviceWorker\.register\("\/sw\.js\?v=\d+"/);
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
  expect(serviceWorker).toMatch(/var CACHE = "rafig-v\d{3}-\d{8}";/);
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

test("institutional profile from the RAFIQ presentation is published, discoverable, and cached", () => {
  expect(homepage).toContain('href="/about-rafiq.html"');
  expect(globalI18n).toContain("['عن منصة رفيق', '/about-rafiq.html']");
  expect(aboutPage).toContain("رؤيتنا ورسالتنا");
  expect(aboutPage).toContain('href="https://rafiq-lebanon.pages.dev/about-rafiq.html"');
  expect(aboutPage).toContain("الخدمات الطبية الأربع");
  expect(aboutPage).toContain("التحقق والاعتماد");
  expect(aboutPage).toContain("العروض ورموز QR");
  expect(aboutPage).toContain("المكتبة الطبية والدراسات");
  expect(aboutPage).toContain('href="/partner-portal.html?mode=supervisor"');
  expect(serviceWorker).toContain('"/about-rafiq.html"');
  expect(sitemap).toContain("https://rafiq-lebanon.pages.dev/about-rafiq.html");
});

test("homepage feature copy has complete six-language legacy translations", () => {
  const required = [
    "الدراسات السريرية في لبنان",
    "دليل رعاية كبار السن والعائلة",
    "تحدّي المشي المجتمعي",
    "خدمات RAFIQ باختصار",
    "دليل تعريفي لخدمات التحاليل الطبية والفحوص المخبرية، مثل تحاليل الدم والكيمياء والهرمونات والفيتامينات والفحوص المتخصصة بحسب تجهيزات كل مختبر.",
    "عضوية رفيق العائلية السنوية",
    "تشمل بطاقة RAFIQ FAMILY PASS جميع أفراد الأسرة دون حدّ عددي، وتستمر المزايا حتى انتهاء الاشتراك السنوي، وفق الشروط المعتمدة لدى كل مركز شريك.",
    "المكتبة الطبية والعلمية",
    "التغذية الصحية وحساب السعرات",
    "المراكز المتعاقدة والمعتمدة",
    "العروض والخصومات المعتمدة",
    "لا توجد مراكز متعاقدة ومعتمدة للنشر حالياً.",
    "لا توجد عروض معتمدة وسارية حالياً.",
    "دليل الخدمات المنزلية",
    "مقدم الرعاية المنزلية",
    "العلاج الفيزيائي المنزلي"
  ];
  for (const source of required) {
    const start = globalI18n.lastIndexOf(JSON.stringify(source) + ":");
    expect(start, `Missing homepage translation source: ${source}`).toBeGreaterThanOrEqual(0);
    const end = globalI18n.indexOf("}", start);
    const entry = globalI18n.slice(start, end);
    for (const language of ["en", "fr", "it", "de", "es"]) expect(entry).toContain(JSON.stringify(language) + ":");
  }
});

test("allergen safety tools are linked from the homepage and included in the PWA", () => {
  expect(homepage).toContain('<a href="/allergen-safety.html">🛡️ مساعد سلامة الغذاء والحساسية</a>');
  expect(manifest.shortcuts.some((x: any) => x.url === "/allergen-safety.html")).toBe(true);
  expect(serviceWorker).toContain('"/allergen-safety.html"');
  expect(serviceWorker).toContain('"/js/rafiq-allergen-checks.js"');
  expect(serviceWorker).toContain('"/js/rafiq-allergen-safety.js"');
  const page = read("public/allergen-safety.html");
  for (const id of ['id="check-form"','id="substitute-form"','id="questions-form"']) expect(page).toContain(id);
  const allergenClientScript = read("public/js/rafiq-allergen-safety.js").split("\n").filter(line => !line.startsWith("import ")).join("\n");
  expect(() => new Function(allergenClientScript)).not.toThrow();
});

test("research library is accessible from the three-dot homepage menu and cached by the PWA", () => {
  expect(homepage).toContain('<a href="/research-library.html">📚 المكتبة الطبية والعلمية</a>');
  expect(serviceWorker).toContain('"/research-library.html"');
  expect(serviceWorker).toContain('"/js/rafiq-research-library.js?v=1"');
  expect(serviceWorker).toMatch(/var CACHE = "rafig-v\d{3}-\d{8}";/);
});

 
test("partner registration uses bounded Edge intake and dedicated per-IP limits", () => {
  expect(partnerIntakeFunction).toContain("MAX_BODY_BYTES = 32 * 1024");
  expect(partnerIntakeFunction).toContain("readBounded(req)");
  expect(partnerIntakeFunction).toContain("partner_intake_10m");
  expect(partnerIntakeFunction).toContain("partner_intake_24h");
  expect(partnerIntakeFunction).toContain("HMAC");
  expect(partnerIntakeFunction).toContain('"https://ui-rafiq-global-header-and-s.rafiq-lebanon.pages.dev"');
  expect(partnerIntakeFunction).toContain("rafiq_submit_partner_application");
  expect(partnerIntakeFunction).toContain("terms_accepted");
  const form = read("public/js/rafiq-partner-application.js");
  expect(form).toContain("/functions/v1/partner-application-intake");
  expect(form).not.toContain("/rest/v1/rpc/rafiq_submit_partner_application");
  const migration = read("supabase/migrations/20261211190000_rafiq_partner_intake_edge_security.sql");
  expect(migration).toContain("'partner_intake_10m'");
  expect(migration).toContain("'partner_intake_24h'");
  expect(migration).toContain("revoke all on function public.rafiq_submit_partner_application(jsonb) from public, anon, authenticated");
  expect(migration).toContain("grant execute on function public.rafiq_submit_partner_application(jsonb) to service_role");
  expect(read("supabase/config.toml")).toContain("[functions.partner-application-intake]");
  expect(read("supabase/config.toml")).toContain("verify_jwt = false");
});


test("Cloudflare Pages build preserves no-store and noindex headers for every private RAFIQ surface", () => {
  for (const route of ["/admin.html", "/dashboard.html", "/partner-management.html", "/partner-portal.html", "/agent.html"]) {
    expect(build).toContain('"' + route + '"' );
  }
  expect(build).toContain('"  X-Robots-Tag: noindex, nofollow, noarchive"');
  expect(build).toContain('"  Referrer-Policy: no-referrer"');
  expect(workflow).toContain("grep -q 'X-Robots-Tag: noindex, nofollow, noarchive' dist/_headers");
  expect(workflow).toContain("grep -q 'Referrer-Policy: no-referrer' dist/_headers");
});


test("member approval QR payloads use the official Cloudflare Pages origin", () => {
  const migration = read("supabase/migrations/20261212120000_rafiq_approval_qr_official_origin.sql");
  expect(migration).toContain("https://rafiq-lebanon.pages.dev/barcode.html?code=");
  expect(migration).not.toContain("onrender.com");
  expect(migration).toContain("if not public.is_admin() then");
  expect(migration).toContain("SECURITY DEFINER");
  expect(migration).toMatch(/on conflict\(application_id\) do update/i);
  expect(migration).toMatch(/on conflict\(user_id\) do update/i);
});


test("PWA install controller is valid JavaScript and detects embedded Android browsers without malformed regex literals", () => {
  expect(() => new Function(installApp)).not.toThrow();
  expect(installApp).toContain('ua.indexOf("version/4.0")');
  expect(installApp).toContain('ua.indexOf("chrome/")');
});


test("public medical service pages provide category-specific FAQs and clear approval/contact guidance", () => {
  const servicePages = [
    "public/laboratories.html",
    "public/radiology.html",
    "public/physiotherapy.html",
    "public/medical-equipment.html"
  ].map(read);
  for (const html of servicePages) {
    expect(html).toContain('id="faq"');
    expect(html).toContain('href="/about-rafiq.html"');
    expect(html).toContain('href="/faq.html"');
    expect(html).toContain("مباشرة");
  }
  expect(servicePages[0]).toContain("لا تعني المعلومات التعريفية اعتماد المختبر");
  expect(servicePages[1]).toContain("لا تُمنح صفة الاعتماد");
  expect(servicePages[2]).toContain("لا تعني الصفحة التعريفية أن المركز معتمد");
  expect(servicePages[3]).toContain("لا تُعد المعلومات التعريفية اعتماداً");
  expect(servicePages[0]).toContain("لا يستقبل نتائج الفحوصات");
  expect(servicePages[1]).toContain("نوع التصوير المطلوب");
  expect(servicePages[2]).toContain("العلاج المنزلي");
  expect(servicePages[3]).toContain("لا تبيع المعدات");
});

test("public discovery pages use the official Pages origin and complete social metadata", () => {
  const pages = [
    ["public/laboratories.html", "laboratories.html"],
    ["public/radiology.html", "radiology.html"],
    ["public/physiotherapy.html", "physiotherapy.html"],
    ["public/medical-equipment.html", "medical-equipment.html"],
    ["public/services.html", "services.html"],
  ] as const;
  for (const [path, slug] of pages) {
    const html = read(path);
    expect(html).toContain(`https://rafiq-lebanon.pages.dev/${slug}`);
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('property="og:image"');
    expect(html).toContain('name="twitter:card"');
    expect(html).toContain('"@type":"CollectionPage"');
    expect(html).not.toContain("rafiq-o6qd.onrender.com");
  }
  expect(read("public/index.html")).toContain('property="og:image"');
  expect(read("public/index.html")).toContain('name="twitter:card"');
  expect(read("public/llms.txt")).toContain("https://rafiq-lebanon.pages.dev/");
  expect(build).toContain('test -f "$OUT_DIR/llms.txt"');
});


test("explicit language query overrides stored language and accepts only supported codes", () => {
  expect(globalI18n).toContain("new URLSearchParams(window.location.search)");
  expect(globalI18n).toContain("if (isKnown(queryLang)) { write(queryLang); return queryLang; }");
});

test("Spanish is an additional language: all existing locales remain and Spanish covers every Arabic source key", () => {
  expect(globalI18n).toContain("code: 'ar', label: 'العربية'");
  expect(globalI18n).toContain("code: 'en', label: 'English'");
  expect(globalI18n).toContain("code: 'fr', label: 'Français'");
  expect(globalI18n).toContain("code: 'it', label: 'Italiano'");
  expect(globalI18n).toContain("code: 'de', label: 'Deutsch'");
  expect(globalI18n).toContain("code: 'es', label: 'Español'");
  expect(globalI18n).toContain("var DEFAULT = 'ar';");
  expect(globalI18n).toContain("globalThis.RAFIQ_VERSION = '80'");
  expect(spanishLocale).toContain("RAFIQ_I18N.register('es', dict)");
  expect(spanishLocale).toContain("'lang.note': 'Elige un idioma");
  expect(spanishLocale).toContain("'nav.home': 'Inicio'");
  const keys = (source: string) => Array.from(source.matchAll(/^\s*['"]([^'"]+)['"]\s*:/gm), match => match[1]);
  const spanishKeys = new Set(keys(spanishLocale));
  for (const key of keys(arabicLocale)) expect(spanishKeys.has(key), `Missing Spanish translation: ${key}`).toBe(true);
  expect(build).toContain('test -f "$OUT_DIR/js/locales/es.js"');
  expect(serviceWorker).toContain('"/js/locales/es.js?v=80"');
});

test("public membership UI does not call a non-public Supabase count RPC", () => {
  expect(installPwa).not.toContain("public_member_count");
  expect(installPwa).not.toContain("sb_publishable_");
  expect(installPwa).toContain("يُعلن عدد المنتسبين بعد مراجعة طلبات العضوية");
});

test("PWA UI guard checks and sets the same version", () => {
  expect(installPwa).toContain("if (window.__RAFIQ_UI_GUARD_V19__) return;");
  expect(installPwa).toContain("window.__RAFIQ_UI_GUARD_V19__ = true;");
  expect(installPwa).not.toContain("__RAFIQ_UI_GUARD_V18__");
});

test("admin favicon and manifest shortcut icons use the dedicated 192px PNG", () => {
  expect(adminHtml).toContain('<link rel="icon" href="/icon-192.png?v=85" type="image/png">');
  expect(adminHtml).not.toContain("/rafig-approved-logo-192.jpg");
  for (const shortcut of manifest.shortcuts) {
    for (const icon of shortcut.icons || []) {
      if (icon.sizes === "192x192") expect(icon.src).toContain("/icon-192.png");
    }
  }
});

test("Cloudflare Pages branch previews receive noindex without changing production branch behavior", () => {
  expect(build).toContain('pages_branch = os.environ.get("CF_PAGES_BRANCH", "")');
  expect(build).toContain('pages_branch != "ui-rafiq-global-header-and-s"');
  expect(build).toContain('"  X-Robots-Tag: noindex, nofollow, noarchive"');
});


test("Spanish locale translates legacy source copy across all public directory pages", () => {
  expect(spanishLocale).toContain("Spanish legacy-page copy");
  expect(globalI18n).toContain("var localeDirect = translate(normalized, lang || current)");
  const requiredSpanishCopy = [
    "دليل المراكز والخدمات الطبية المعتمدة",
    "المختبرات الطبية، مراكز الأشعة والتصوير، مراكز العلاج الفيزيائي، ومراكز بيع وتأجير المعدات الطبية.",
    "الدراسات السريرية في لبنان",
    "دليل رعاية كبار السن والعائلة",
    "تحدّي المشي المجتمعي",
    "المكتبة الطبية والعلمية",
    "التغذية الصحية وحساب السعرات",
    "العروض والخصومات المعتمدة",
    "الدفع المسبق عبر Whish Money فقط. لا ترسل ملفات CV أو مستندات شخصية قبل تأكيد الدفع من إدارة RAFIQ. لا تشارك كلمة مرور Whish أو رمز OTP."
  ];
  for (const source of requiredSpanishCopy) expect(spanishLocale).toContain(JSON.stringify(source));
  expect(globalI18n).toContain("globalThis.RAFIQ_VERSION = '80'");
  expect(serviceWorker).toContain('"/js/locales/es.js?v=80"');
  expect(serviceWorker).toContain('rafig-v138-20270101');
});

test("all public and partner-facing pages load the shared language engine", () => {
  for (const [name, page] of [
    ["partner portal", partnerPortal],
    ["partner management", partnerManagement],
    ["barcode verification", barcodePage],
    ["legacy dashboard", legacyDashboard],
  ]) {
    expect(page, name).toContain('/i18n.js?v=9');
  }
});

test("homepage legacy Arabic copy has translations for every supported non-Arabic language", () => {
  const requiredCopy = [
    "بوابة المؤسسات المتعاقدة",
    "🏥 دليل المستشفيات",
    "💊 دليل الأدوية والصيدليات",
    "🗺️ خريطة لبنان التفاعلية",
    "يعرّفك بالمستشفيات، والمختبرات، ومراكز الأشعة والتصوير، والعلاج الفيزيائي، وموردي المعدات الطبية. لكل فئة صفحة مستقلة؛ وتُضاف بيانات الجهات والإعلانات بعد التحقق وموافقة الإدارة.",
    "عضوية رفيق العائلية السنوية",
    "تشمل بطاقة RAFIQ FAMILY PASS جميع أفراد الأسرة دون حدّ عددي، وتستمر المزايا حتى انتهاء الاشتراك السنوي، وفق الشروط المعتمدة لدى كل مركز شريك.",
    "لا توجد مراكز متعاقدة ومعتمدة للنشر حالياً.",
    "لا توجد عروض معتمدة وسارية حالياً.",
    "سجّل الدخول بحساب المؤسسة المعتمد. لا يمكن لحساب مؤسسة الاطلاع على بيانات مؤسسة أخرى.",
    "الكشوف اليومية — 16:00 بتوقيت لبنان",
    "لا توجد إشعارات جديدة."
  ];
  for (const source of requiredCopy) expect(globalI18n).toContain(JSON.stringify(source));
  for (const code of ["en", "fr", "it", "de", "es"]) {
    expect(globalI18n).toContain('"'+code+'":');
  }
  expect(serviceWorker).toContain('rafig-v138-20270101');
});


test("refreshed regional and legacy scope copy has translations in all supported languages", () => {
  const required = [
    "الدليل الطبي في طرابلس",
    "الدليل الطبي في الضنية",
    "الدليل الطبي في الكورة",
    "الدليل الطبي في البترون",
    "الدليل الطبي في بيروت",
    "الدليل الطبي في لبنان",
    "الدليل الطبي في زغرتا",
    "فئات الدليل الطبي",
    "تغطية المنطقة ومراجعة البيانات",
    "RAFIQ دليل معلوماتي، ولا يستقبل من خلال هذه الصفحات طلبات تمريض أو رعاية منزلية أو حجز مواعيد أو طلبات علاج منزلي.",
    "تنويه حول التمريض والرعاية المنزلية",
    "لا يقدم RAFIQ حالياً خدمات التمريض المنزلي، ولا يستقبل طلبات العائلات أو طلبات انتساب مقدمي الرعاية لهذه الخدمات.",
    "العلاج الفيزيائي المنزلي: معلومات توعوية فقط",
    "نطاق RAFIQ ودليل العلاج الفيزيائي"
  ];
  for (const source of required) {
    const start = globalI18n.lastIndexOf(JSON.stringify(source) + ":");
    expect(start, `Missing translation for: ${source}`).toBeGreaterThanOrEqual(0);
    const end = globalI18n.indexOf("}", start);
    const entry = globalI18n.slice(start, end);
    for (const language of ["en", "fr", "it", "de", "es"]) {
      expect(entry).toContain(JSON.stringify(language) + ":");
    }
  }
});


test("backup verification is read-only and never recursively starts another backup", () => {
  expect(backupVerify).not.toContain('bash ops/backup.sh');
  expect(backupVerify).not.toContain('bash ops/verify.sh');
  expect(backupVerify).toContain('RESULT=OK project=qmuxaehrahfsnabyjens');
  expect(backupVerify).toContain('pg_restore --list');
});


test("public RAFIQ directories do not expose partner prices, discounts, contracts or commission", () => {
  const directory = read("public/js/rafiq-partner-directory.js");
  const portal = read("public/partner-portal.html");
  const migration = read("supabase/migrations/20270101193335_restrict_public_partner_offer_access.sql");
  expect(() => new Function(directory)).not.toThrow();
  expect(directory).not.toContain("rafiq_partner_offers");
  for (const field of ["agreed_discount_percent", "customer_discount_percent", "platform_fee_percent", "price_details", "terms"]) {
    expect(directory).not.toContain(field);
  }
  expect(directory).toContain("تفاصيل الأسعار والخصومات والعقود والعمولات خاصة بالمؤسسة وإدارة RAFIQ");
  expect(directory).toContain("اختر الفحوصات المطلوبة");
  expect(directory).toContain("فحص آخر (اختياري)");
  expect(portal).toContain(".eq('partner_id',partner.id)");
  expect(portal).toContain(".select('title,service_label,agreed_discount_percent,customer_discount_percent,platform_fee_percent,currency,price_details')");
  expect(migration).toContain("drop policy if exists rafiq_offers_public_read");
  expect(migration).toContain("revoke all privileges on table public.rafiq_partner_offers from anon");
  expect(migration).toContain("revoke select (");
});


test("partner directory script cache is rotated across every public specialty page", () => {
  for (const path of ["public/laboratories.html", "public/radiology.html", "public/physiotherapy.html", "public/medical-equipment.html"]) {
    expect(read(path)).toContain("/js/rafiq-partner-directory.js?v=8");
  }
  expect(read("public/sw.js")).toContain('var CACHE = "rafig-v138-20270101";');
});
