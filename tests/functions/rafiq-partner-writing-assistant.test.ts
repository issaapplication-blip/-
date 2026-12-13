import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");
const assistant = read("public/js/rafiq-partner-writing-assistant.js");
const partnerForm = read("public/js/rafiq-partner-application.js");
const worker = read("public/sw.js");
const installer = read("public/install-app.js");

test("Arabic writing assistant is loaded after the partner form on approved onboarding pages", () => {
  const routes = [
    ["public/join-laboratory.html", 'data-category="laboratory"'],
    ["public/join-radiology.html", 'data-category="radiology_center"'],
    ["public/join-medical-equipment.html", 'data-category="medical_equipment_center"']
  ];
  for (const [path, category] of routes) {
    const page = read(path);
    const formIndex = page.indexOf("rafiq-partner-application.js?v=9");
    const assistantIndex = page.indexOf("rafiq-partner-writing-assistant.js?v=1");
    expect(page).toContain(category);
    expect(formIndex).toBeGreaterThan(-1);
    expect(assistantIndex).toBeGreaterThan(formIndex);
  }
});

test("writing helper is local-only and does not transmit or persist institutional form data", () => {
  expect(assistant).toContain('id = "rafigPartnerWritingAssistant"');
  expect(assistant).toContain("navigator.clipboard.writeText");
  expect(assistant).not.toContain("fetch(");
  expect(assistant).not.toContain("XMLHttpRequest");
  expect(assistant).not.toContain("localStorage");
  expect(assistant).not.toContain("sessionStorage");
  expect(assistant).not.toContain("SUPABASE");
  expect(assistant).toContain("targetField.value = current +");
  expect(assistant).toContain("لا يرسل بيانات المؤسسة إلى خدمة خارجية");
  expect(() => new Function(assistant)).not.toThrow();
});

test("writing drafts use only information entered by the institution and keep review disclaimers", () => {
  for (const field of ['"name"', '"region"', '"address"', '"public_phone"', '"services"', '"branches"', '"service_details"']) {
    expect(assistant).toContain("namedItem(" + field + ")");
  }
  expect(assistant).toContain("تشمل الخدمات التي أدرجتها المؤسسة");
  expect(assistant).toContain("لا يتحقق من الترخيص أو الاعتماد");
  expect(assistant).toContain("لا تضف معلومات عن المرضى");
  expect(partnerForm).toContain('name="description"');
  expect(partnerForm).toContain('name="services"');
});

test("PWA precaches the writing helper and uses a matching service-worker version", () => {
  expect(worker).toContain('"/js/rafiq-partner-writing-assistant.js?v=1"');
  const cacheVersion = worker.match(/var CACHE = "rafig-v(\d+)-\d{8}";/)?.[1];
  const registrationVersion = installer.match(/sw\.js\?v=(\d+)/)?.[1];
  expect(cacheVersion).toBe("119");
  expect(registrationVersion).toBe(cacheVersion);
});
