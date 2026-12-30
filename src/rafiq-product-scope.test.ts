import { describe, expect, test } from "bun:test";
import { answerRafiqKnowledge, RAFIQ_SERVICE_KNOWLEDGE } from "./rafiq-service-knowledge";

const agentHtml = await Bun.file(new URL("../public/agent.html", import.meta.url)).text();
const homepage = await Bun.file(new URL("../public/index.html", import.meta.url)).text();
const adminHtml = await Bun.file(new URL("../public/admin.html", import.meta.url)).text();
const partnerPortal = await Bun.file(new URL("../public/partner-portal.html", import.meta.url)).text();
const partnerApplicationForm = await Bun.file(new URL("../public/js/rafiq-partner-application.js", import.meta.url)).text();
const serviceWorker = await Bun.file(new URL("../public/sw.js", import.meta.url)).text();
const cloudflareHeaders = await Bun.file(new URL("../public/_headers", import.meta.url)).text();
const cloudflareBuild = await Bun.file(new URL("../ops/build-cloudflare-pages.sh", import.meta.url)).text();
const partnerManagement = await Bun.file(new URL("../public/partner-management.html", import.meta.url)).text();
const qrMigration = await Bun.file(new URL("../supabase/migrations/20261207150000_rafiq_partner_coupon_center_binding.sql", import.meta.url)).text();
const contractMigration = await Bun.file(new URL("../supabase/migrations/20261207151000_rafiq_partner_contract_archive.sql", import.meta.url)).text();
const telegramSource = await Bun.file(new URL("./index.ts", import.meta.url)).text();
const publicIntake = await Bun.file(new URL("../supabase/functions/public-intake/index.ts", import.meta.url)).text();
const applicationIntake = await Bun.file(new URL("../supabase/functions/public-application-intake/index.ts", import.meta.url)).text();

// Regression coverage for the separated specialty application routes and PWA controls.
describe("RAFIQ current product scope", () => {
  test("care and nursing requests are not collected or accepted", () => {
    const answer = answerRafiqKnowledge("أريد مقدم رعاية منزلية لوالدتي");
    expect(answer).toContain("لا يوفر RAFIQ");
    expect(answer).toContain("لا يستقبل طلبات حالات");
    expect(RAFIQ_SERVICE_KNOWLEDGE).toContain("لا تستقبل RAFIQ طلبات رعاية منزلية");
  });

  test("provider and institution registration is not accepted", () => {
    const answer = answerRafiqKnowledge("أريد انتساب كمقدم رعاية");
    expect(answer).toContain("لا يستقبل RAFIQ");
    expect(answer).toContain("طلبات انتساب");
  });

  test("CV and Cover Letter remain available", () => {
    const answer = answerRafiqKnowledge("أريد خدمة CV وCover Letter");
    expect(answer).toContain("CV وCover Letter");
    expect(answer).toContain("caregivers.html");
  });

  test("discounts remain case-by-case and management-approved", () => {
    const answer = answerRafiqKnowledge("هل لديكم كود خصم؟");
    expect(answer).toContain("لا توجد نسبة خصم");
    expect(answer).toContain("السعر الفعلي");
    expect(answer).toContain("استخدام واحد");
  });

  test("public assistant has no structured care intake flow", () => {
    expect(agentHtml).not.toContain("function isCare");
    expect(agentHtml).not.toContain("function start(q)");
    expect(agentHtml).not.toContain("function finish()");
    expect(agentHtml).not.toContain("طلب متابعة حالة");
    expect(agentHtml).toContain("خدمة CV وCover Letter");
  });

  test("homepage navigation is directory and CV only", () => {
    expect(homepage).toContain("/laboratories.html");
    expect(homepage).toContain("/radiology.html");
    expect(homepage).toContain("/physiotherapy.html");
    expect(homepage).toContain("/medical-equipment.html");
    expect(homepage).toContain("/caregivers.html");
    expect(homepage).not.toContain("/caregiver-work.html");
    expect(homepage).not.toContain("/nursing-work.html");
    expect(homepage).not.toContain("/home-physiotherapy.html");
  });

  test("admin interface retains CV review but removes institution intake review", () => {
    expect(adminHtml).toContain("طلبات CV وCover Letter");
    expect(adminHtml).toContain("admin_approve_application_intake");
    expect(adminHtml).not.toContain("institution_intakes");
    expect(adminHtml).not.toContain("loadInstitutions");
  });

  test("legacy Telegram care-request sessions are no longer created", () => {
    expect(telegramSource).not.toContain("rafiq_telegram_request_sessions");
    expect(telegramSource).not.toContain("natural_care_intake_started");
    expect(telegramSource).not.toContain("request_submitted");
    expect(telegramSource).toContain("submissions_not_supported");
    expect(telegramSource).not.toContain("telegramAdminCommand");
    expect(telegramSource).not.toContain("telegramAdminApprove");
    expect(telegramSource).not.toContain("telegramSendContactRequest");
  });

  test("WhatsApp inbound is forwarded to Telegram only with no automated replies", () => {
    const kapsoStart = telegramSource.indexOf("const processKapsoMessageCore=");
    const metaStart = telegramSource.indexOf("const processMetaMessageCore=");
    const metaEnd = telegramSource.indexOf("const processMetaMessage=", metaStart);
    const kapsoCore = telegramSource.slice(kapsoStart, metaStart);
    const metaCore = telegramSource.slice(metaStart, metaEnd);
    expect(kapsoCore).toContain("forwardWhatsAppToTelegramManager");
    expect(metaCore).toContain("forwardWhatsAppToTelegramManager");
    expect(kapsoCore).not.toContain("draftInboundReply");
    expect(metaCore).not.toContain("draftInboundReply");
    expect(telegramSource).not.toContain("RAFIQ_WHATSAPP_AUTO_REPLY");
    expect(telegramSource).not.toContain("kapsoSendText");
  });

  test("generic public intake endpoint is retired while CV intake is restricted to CV + Cover Letter", () => {
    expect(publicIntake).toContain("status:410");
    expect(applicationIntake).toContain('new Set(["CV + Cover Letter"])');
  });

  test("admin dashboard reviews institution registration requests inside their matching service files", () => {
    expect(adminHtml).toContain('id="partnerInvitesSection"');
    expect(adminHtml).toContain('id="servicesHubSection"');
    expect(adminHtml).toContain('id="service-laboratory"');
    expect(adminHtml).toContain('id="service-radiology_center"');
    expect(adminHtml).toContain('id="service-medical_equipment_center"');
    expect(adminHtml).toContain('id="service-physiotherapy"');
    expect(adminHtml).toContain('id="partner-applications-laboratory"');
    expect(adminHtml).toContain('id="partner-applications-radiology_center"');
    expect(adminHtml).toContain('id="partner-applications-medical_equipment_center"');
    expect(adminHtml).toContain('id="partner-applications-physiotherapy"');
    expect(adminHtml).toContain("db.from('rafiq_partner_applications')");
    expect(adminHtml).toContain("db.rpc('rafiq_approve_partner_application'");
    expect(adminHtml).toContain("publication==='published'&&contract!=='active'");
    expect(adminHtml).toContain("profile?.role!=='admin'||profile?.status!=='active'");
    expect(adminHtml).toContain("data-copy-path=\"/partner-portal.html\"");
    expect(adminHtml).not.toContain("/join-laboratory.html");
    expect(adminHtml).not.toContain("institution_intakes");
  });

  test("partner application pages remain separate from the public informational directory", async () => {
    const routes = [
      ["join-laboratory.html", "laboratories.html", "laboratory", "/join-laboratory"],
      ["join-radiology.html", "radiology.html", "radiology_center", "/join-radiology"],
      ["join-medical-equipment.html", "medical-equipment.html", "medical_equipment_center", "/join-medical-equipment"]
    ];
    const redirects = await Bun.file(new URL("../public/_redirects", import.meta.url)).text();
    const homepage = await Bun.file(new URL("../public/index.html", import.meta.url)).text();
    expect(homepage).not.toContain("<form");
    expect(homepage).not.toContain('id="rafigPartnerApplication"');
    for (const [joinPath, servicePath, category, cleanRoute] of routes) {
      const applicationPage = await Bun.file(new URL("../public/" + joinPath, import.meta.url)).text();
      const servicePage = await Bun.file(new URL("../public/" + servicePath, import.meta.url)).text();
      expect(applicationPage).toContain('id="rafigPartnerApplication"');
      expect(applicationPage).toContain('data-category="' + category + '"' );
      expect(applicationPage).toContain("rafiq-partner-application.js");
      expect(applicationPage).toContain("لا يعني الموافقة أو النشر");
      // All specialty application links belong only to their dedicated intake pages.
      expect(servicePage).not.toContain('href="' + cleanRoute + '.html"' );
      expect(servicePage).not.toContain('id="rafigPartnerApplication"');
      expect(servicePage).not.toContain("rafiq-partner-application.js");
      expect(redirects).toContain("/" + joinPath + " " + cleanRoute + " 301");
      expect(servicePage).toContain('/install-app.js?v=103');
      expect(servicePage).toContain('rel="manifest"');
      expect(servicePage).toContain("/install-app.js?v=103");
    }
    const physiotherapy = await Bun.file(new URL("../public/physiotherapy.html", import.meta.url)).text();
    expect(physiotherapy).not.toContain('href="/join-physiotherapy.html"');
    expect(physiotherapy).not.toContain('id="rafigPartnerApplication"');
    const installController = await Bun.file(new URL("../public/install-app.js", import.meta.url)).text();
    const cacheVersion = serviceWorker.match(/var CACHE = "rafig-v(\d+)-\d{8}";/)?.[1];
    const registrationVersion = installController.match(/sw\.js\?v=(\d+)/)?.[1];
    expect(cacheVersion).toBeTruthy();
    expect(registrationVersion).toBe(cacheVersion);
    expect(partnerApplicationForm).toContain("/functions/v1/partner-application-intake");
    expect(partnerApplicationForm).toContain("const pagePath=location.pathname");
    expect(partnerApplicationForm).toContain("categoryKey=script&&script.dataset?script.dataset.category");
    expect(adminHtml).toContain("db.from('rafiq_partner_applications')");
    expect(partnerManagement).not.toContain("rafiq_partner_applications");
    expect(partnerManagement).not.toContain("applicationRows");
    expect(adminHtml).toContain('id="partner-applications-laboratory"');
    expect(adminHtml).toContain('id="partner-applications-radiology_center"');
    expect(adminHtml).toContain('id="partner-applications-medical_equipment_center"');
    expect(adminHtml).toContain('id="partner-applications-physiotherapy"');
    expect(adminHtml).toContain("db.rpc('rafiq_approve_partner_application'");
    expect(adminHtml).toContain("servicesHubSection");
  });
  test("admin issues center-bound one-time QR coupons and manages offers and contract files", () => {
    expect(adminHtml).toContain('id="qrManagementSection"');
    expect(adminHtml).toContain("db.rpc('rafiq_issue_partner_coupon'");
    expect(adminHtml).toContain("QRCode.toCanvas");
    expect(adminHtml).toContain("qrcode@1.5.4/lib/browser.min.js");
    expect(adminHtml).toContain("rafiq_partner_coupons");
    expect(adminHtml).toContain('id="contractDocsSection"');
    expect(adminHtml).toContain("db.storage.from('rafiq-contracts').upload");
    expect(adminHtml).toContain("data-cancel-coupon");
  });

  test("partner supervisor Google entry reports auth and runtime failures instead of failing silently", () => {
  expect(partnerPortal).toContain("تعذر التحقق من صلاحية المدير حالياً");
  expect(partnerPortal).toContain("تعذر إكمال تسجيل الدخول إلى بوابة الإشراف");
  expect(partnerPortal).toContain("catch(error)");
});

test("partner QR scanner can request same-origin camera access without enabling microphone or geolocation", () => {
    expect(partnerPortal).toContain("navigator.mediaDevices.getUserMedia");
    for (const policy of [cloudflareHeaders, cloudflareBuild]) {
      expect(policy).toContain("Permissions-Policy: camera=(self), microphone=(), geolocation=()");
      expect(policy).not.toContain("Permissions-Policy: camera=()");
    }
  });

  test("partner portal requires a single assigned center and sends that center to redemption", () => {
    expect(partnerPortal).toContain("links.length!==1");
    expect(partnerPortal).toContain("rafiq_redeem_partner_coupon_at_center");
    expect(partnerPortal).toContain("p_partner_id:partner.id");
  });

  test("database redemption is bound to the supplied center and disables the old endpoint", () => {
    expect(qrMigration).toContain("c.partner_id=p_partner_id");
    expect(qrMigration).toContain("private.is_partner_user(p_partner_id)");
    expect(qrMigration).toContain("for update of c");
    expect(qrMigration).toContain("revoke all on function public.rafiq_redeem_partner_coupon(text,numeric)");
    expect(qrMigration).toContain("grant update on public.rafiq_partner_coupons,public.rafiq_referrals to authenticated");
  });

  test("contract files are stored privately and are admin-only", () => {
    expect(contractMigration).toContain("public=false");
    expect(contractMigration).toContain("rafiq_contracts_admin_select");
    expect(contractMigration).toContain("public.is_admin()");
    expect(contractMigration).toContain("15728640");
  });

  test("legacy home-care URLs remain available as noindex notices while regional URLs become medical directories", async () => {
    const regionalRoutes = ["tripoli", "dinniyeh", "koura", "batroun", "beirut", "lebanon", "zgharta"];
    const categories = ["/laboratories.html", "/radiology.html", "/physiotherapy.html", "/medical-equipment.html"];
    const sitemap = await Bun.file(new URL("../public/sitemap.xml", import.meta.url)).text();
    for (const route of regionalRoutes) {
      const page = await Bun.file(new URL("../public/" + route + ".html", import.meta.url)).text();
      expect(page).toContain("الدليل الطبي");
      for (const category of categories) expect(page).toContain('href="' + category + '"');
      expect(page).not.toContain("طلبات التمريض المنزلي");
      expect(page).not.toContain("تنظيم طلبات الرعاية المنزلية");
      expect(sitemap).toContain("https://rafiq-lebanon.pages.dev/" + route + ".html");
    }
    const nursing = await Bun.file(new URL("../public/home-nursing.html", import.meta.url)).text();
    const homePhysio = await Bun.file(new URL("../public/home-physiotherapy.html", import.meta.url)).text();
    expect(nursing).toContain('content="noindex,follow"');
    expect(nursing).toContain("لا يقدم RAFIQ حالياً خدمات التمريض المنزلي");
    expect(homePhysio).toContain('content="noindex,follow"');
    expect(homePhysio).toContain("لا يقدم RAFIQ حالياً علاجاً منزلياً");
    expect(homePhysio).not.toContain("اطلب الخدمة عبر واتساب");
    expect(homePhysio).not.toContain("RAFIQ_Care_Bot");
    expect(sitemap).not.toContain("/home-nursing.html");
    expect(sitemap).not.toContain("/home-physiotherapy.html");
    expect(serviceWorker).toContain('var CACHE = "rafig-v137-20261230"');
    const installController = await Bun.file(new URL("../public/install-app.js", import.meta.url)).text();
    expect(installController).toContain("sw.js?v=137");
  });

});

// CI trigger for the RAFIQ specialty registration release verification.
