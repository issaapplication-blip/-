import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");
const assistant = read("public/js/rafiq-navigation-assistant.js");
const build = read("ops/build-cloudflare-pages.sh");
const worker = read("public/sw.js");
const admin = read("public/admin.html");
const partnerManagement = read("public/partner-management.html");
test("universal RAFIQ assistant is a navigation-only local widget", () => {
  for (const route of ["/services.html","/hospitals.html","/laboratories.html","/radiology.html","/physiotherapy.html","/medical-equipment.html","/regions.html","/map.html","/#approved-announcements","/caregivers.html#cv-service","/faq.html","/guide.html"]) expect(assistant).toContain('url:"' + route + '"');
  expect(assistant).toContain("RAFIQ navigation assistant");
  expect(assistant).not.toContain("fetch(");
  expect(assistant).not.toContain("localStorage");
  expect(assistant).not.toContain("sessionStorage");
  expect(assistant).not.toContain("api/agent/chat");
  for (const language of ["ar:","en:","fr:","it:","de:"]) expect(assistant).toContain(language);
});
test("Pages build injects assistant into public pages and excludes protected dashboards", () => {
  expect(build).toContain("/js/rafiq-navigation-assistant.js?v=1");
  expect(build).toContain('{"admin.html","dashboard.html","partner-management.html","partner-portal.html","agent.html"}');
  expect(build).toContain("assistant_tag");
});
test("PWA pre-caches assistant and rotates RAFIQ cache version", () => {
  expect(worker).toContain('"/js/rafiq-navigation-assistant.js"');
  expect(worker).toContain('var CACHE = "rafig-v95-20261207"');
});
test("retired partner registration forms are disabled and not shipped as client code", () => {
  for (const route of ["join-laboratory.html","join-radiology.html","join-physiotherapy.html","join-medical-equipment.html"]) {
    const page = read("public/" + route);
    expect(page).not.toContain("<form");
    expect(page).not.toContain("rafiq-partner-join.js");
    expect(page).toContain("تم إيقاف نماذج الانضمام");
  }
  expect(admin).not.toContain("partnerApplicationsSection");
  expect(admin).not.toContain("rafiq_partner_applications");
  expect(admin).not.toContain("/join-laboratory.html");
  expect(admin).toContain("id=\"directoryPartnersSection\"");
  expect(partnerManagement).not.toContain("rafiq_partner_applications");
  expect(partnerManagement).not.toContain("applicationRows");
  expect(partnerManagement).not.toContain("/join-laboratory.html");
  expect(worker).not.toContain("/join-laboratory.html");
  expect(worker).not.toContain("/js/rafiq-partner-join.js");
  expect(build).toContain('rm -f "$OUT_DIR/js/rafiq-partner-join.js"');
});

test("public directory category pages no longer expose partner application links", () => {
  for (const pageName of ["laboratories.html","radiology.html","physiotherapy.html","medical-equipment.html"]) {
    const page = read("public/" + pageName);
    expect(page).not.toContain("/join-laboratory.html");
    expect(page).not.toContain("/join-radiology.html");
    expect(page).not.toContain("/join-physiotherapy.html");
    expect(page).not.toContain("/join-medical-equipment.html");
    expect(page).not.toContain("تعبئة طلب الانضمام");
    expect(page).toContain("wa.me/96181506299");
  }
});
