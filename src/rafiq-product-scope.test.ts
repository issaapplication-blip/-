import { describe, expect, test } from "bun:test";
import { answerRafiqKnowledge, RAFIQ_SERVICE_KNOWLEDGE } from "./rafiq-service-knowledge";

const agentHtml = await Bun.file(new URL("../public/agent.html", import.meta.url)).text();
const homepage = await Bun.file(new URL("../public/index.html", import.meta.url)).text();
const adminHtml = await Bun.file(new URL("../public/admin.html", import.meta.url)).text();
const telegramSource = await Bun.file(new URL("./index.ts", import.meta.url)).text();
const publicIntake = await Bun.file(new URL("../supabase/functions/public-intake/index.ts", import.meta.url)).text();
const applicationIntake = await Bun.file(new URL("../supabase/functions/public-application-intake/index.ts", import.meta.url)).text();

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
    expect(homepage).toContain("/caregivers.html#cv-service");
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

  test("admin dashboard includes authenticated directory contracting and partner review workflows", () => {
    expect(adminHtml).toContain('id="partnerInvitesSection"');
    expect(adminHtml).toContain('id="partnerApplicationsSection"');
    expect(adminHtml).toContain('id="directoryPartnersSection"');
    expect(adminHtml).toContain("db.from('rafiq_partner_applications')");
    expect(adminHtml).toContain("db.rpc('rafiq_approve_partner_application'");
    expect(adminHtml).toContain("db.from('rafiq_partners').update");
    expect(adminHtml).toContain("publication==='published'&&contract!=='active'");
    expect(adminHtml).toContain("profile?.role!=='admin'||profile?.status!=='active'");
    expect(adminHtml).toContain("directoryPartnersSection'].forEach");
    expect(adminHtml).not.toContain("institution_intakes");
  });

  test("partner approval creates a draft partner and does not publish it automatically", () => {
    expect(adminHtml).toContain("اعتماد وإنشاء سجل");
    expect(adminHtml).toContain("بحالة عقد بانتظار الاتفاق ومسودة غير منشورة");
    expect(adminHtml).toContain("لا يُنشر المركز إلا إذا كان العقد سارياً");
    expect(adminHtml).toContain("data-copy-path=\"/join-laboratory.html\"");
    expect(adminHtml).toContain("data-copy-path=\"/join-radiology.html\"");
    expect(adminHtml).toContain("data-copy-path=\"/join-physiotherapy.html\"");
    expect(adminHtml).toContain("data-copy-path=\"/join-medical-equipment.html\"");
  });

});
