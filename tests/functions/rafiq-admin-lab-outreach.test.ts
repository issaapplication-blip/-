import { describe, expect, test } from "bun:test";

const adminHtml = await Bun.file(new URL("../../public/admin.html", import.meta.url)).text();
const outreachScript = await Bun.file(new URL("../../public/js/rafiq-admin-lab-outreach.js", import.meta.url)).text();

describe("RAFIQ administrator laboratory outreach", () => {
  test("outreach module is reachable from the administrator services hub", () => {
    expect(adminHtml).toContain('data-open-lab-outreach');
    expect(adminHtml).toContain('id="labOutreachSection"');
    expect(adminHtml).toContain('/js/rafiq-admin-lab-outreach.js');
  });

  test("the module contains 44 remaining laboratory and diagnostic contacts", () => {
    const start = outreachScript.indexOf("const contacts = [") + "const contacts = ".length;
    const end = outreachScript.indexOf(";\nconst STORAGE_KEY", start);
    const contacts = JSON.parse(outreachScript.slice(start, end));
    expect(contacts).toHaveLength(44);
    for (const contact of contacts) {
      expect(contact.name).toBeTruthy();
      expect(contact.name).not.toMatch(/[\\u0600-\\u06FF]/);
      expect(contact.phones.length).toBeGreaterThan(0);
    }
  });

  test("messages preserve the Arabic cooperation offer and RAFIQ canonical links", () => {
    expect(outreachScript).toContain("مجاناً، دون رسوم اشتراك أو مقابل للإعلان الأساسي");
    expect(outreachScript).toContain("https://rafiq-lebanon.pages.dev/");
    expect(outreachScript).toContain("https://rafiq-lebanon.pages.dev/join-laboratory?utm_source=chatgpt.com");
    expect(outreachScript).toContain("https://wa.me/96181506299");
    expect(outreachScript).toContain("encodeURIComponent(message)");
  });

  test("the module opens WhatsApp drafts without automatic sending", () => {
    expect(outreachScript).toContain('target="_blank"');
    expect(outreachScript).toContain("لا تُرسل الرسالة تلقائياً");
    expect(outreachScript).not.toContain("sendWhatsAppText");
    expect(outreachScript).not.toContain("fetch(");
  });
});
