import { describe, expect, test } from "bun:test";

const adminHtml = await Bun.file(new URL("../../public/admin.html", import.meta.url)).text();
const outreachScript = await Bun.file(new URL("../../public/js/rafiq-admin-lab-outreach.js", import.meta.url)).text();

describe("RAFIQ administrator laboratory outreach", () => {
  test("outreach module is reachable from the administrator services hub", () => {
    expect(adminHtml).toContain('data-open-lab-outreach');
    expect(adminHtml).toContain('id="labOutreachSection"');
    expect(adminHtml).toContain('/js/rafiq-admin-lab-outreach.js');
  });

  test("the module contains only WhatsApp-reachable or pending-correction contacts", () => {
    const names = [...outreachScript.matchAll(/\{ id: "c\d+", name: "([^"]+)",/g)].map(match => match[1]);
    expect(names).toHaveLength(10);
    for (const name of names) {
      expect(name).toBeTruthy();
      expect(name).not.toMatch(/[\u0600-\u06FF]/);
    }
  });

  test("messages preserve the Arabic cooperation offer and RAFIQ canonical links", () => {
    expect(outreachScript).toContain("الموضوع: دعوة للتعاون مع منصة RAFIQ – إعلان مجاني لمختبركم");
    expect(outreachScript).toContain("إدراج وإعلان مجاني");
    expect(outreachScript).toContain("خصومات للمستفيدين");
    expect(outreachScript).toContain("آلية التعامل");
    expect(outreachScript).toContain("الترويج والتعريف");
    expect(outreachScript).toContain("اتفاق واضح ومسبق");
    expect(outreachScript).toContain("https://rafiq-lebanon.pages.dev/");
    expect(outreachScript).toContain("https://rafiq-lebanon.pages.dev/join-laboratory?utm_source=chatgpt.com");
    expect(outreachScript).toContain("https://wa.me/96181506299");
    expect(outreachScript).toContain("encodeURIComponent(message)");\n    expect(outreachScript).toContain("imagingMessageFor");\n    expect(outreachScript).toContain("radiology.html");\n    expect(outreachScript).toContain("معاينة رسالة التعاون للمختبر والتصوير الطبي");\n    expect(outreachScript).toContain("Wissam Mansour Laboratory");\n    expect(outreachScript).not.toContain("+961 6 445 455");\n    expect(outreachScript).not.toContain("+961 1 344 311");\n    expect(outreachScript).not.toContain("+961 7 761 752");
  });

  test("the module opens WhatsApp drafts without automatic sending", () => {
    expect(outreachScript).toContain('target="_blank"');
    expect(adminHtml).toContain("لا تُرسل الرسالة تلقائياً");
    expect(outreachScript).not.toContain("sendWhatsAppText");
    expect(outreachScript).not.toContain("fetch(");
  });
});
