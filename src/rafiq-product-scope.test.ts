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

  test("all four directory category replies include the verified-status wording and official follow-up links", () => {
    const cases = [
      ["هل بدأ التعامل مع مختبرات ضمن الضنية؟", "laboratories.html"],
      ["هل لديكم مراكز تصوير طبي؟", "radiology.html"],
      ["هل بدأتم التعامل مع مراكز العلاج الفيزيائي؟", "physiotherapy.html"],
      ["أين أجد بيع وتأجير المعدات الطبية؟", "medical-equipment.html"],
    ] as const;
    for (const [question, page] of cases) {
      const answer = answerRafiqKnowledge(question) ?? "";
      expect(answer).toContain("تعريفية حالياً");
      expect(answer).toContain("لا أستطيع تأكيد");
      expect(answer).toContain(page);
      expect(answer).toContain("https://t.me/+a7CDblNyGKw1Yjg8");
      expect(answer).toContain("https://whatsapp.com/channel/0029Vb90gxSC6Zvj6gjLWs1K");
      expect(answer).toContain("https://chat.whatsapp.com/GYzi4ZfJSx0KAUIPIycp1Z");
      expect(answer).toContain("https://chat.whatsapp.com/EG1B0hPBtTt5rGVEGqv6Kc");
      expect(answer).toContain("https://wa.me/96181506299");
    }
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
});
