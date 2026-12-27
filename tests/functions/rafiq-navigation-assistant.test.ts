import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");
const assistant = read("public/js/rafiq-navigation-assistant.js");
const build = read("ops/build-cloudflare-pages.sh");
const worker = read("public/sw.js");
const admin = read("public/admin.html");
const homepage = read("public/index.html");
const approvedOffers = read("public/js/rafiq-approved-offers.js");
const partnerManagement = read("public/partner-management.html");
const partnerApplicationForm = read("public/js/rafiq-partner-application.js");
test("universal RAFIQ assistant is a navigation-only local widget", () => {
  for (const route of ["/services.html","/hospitals.html","/laboratories.html","/radiology.html","/physiotherapy.html","/medical-equipment.html","/regions.html","/map.html","/#approved-announcements","/caregivers.html#cv-service","/allergen-safety.html","/faq.html","/guide.html"]) expect(assistant).toContain('url:"' + route + '"');
  expect(assistant).toContain("RAFIQ navigation assistant");
  expect(assistant).not.toContain("fetch(");
  expect(assistant).not.toContain("localStorage");
  expect(assistant).not.toContain("sessionStorage");
  expect(assistant).not.toContain("api/agent/chat");
  for (const language of ["ar:","en:","fr:","it:","de:","es:"]) expect(assistant).toContain(language);
});
test("Pages build injects assistant into public pages and excludes protected dashboards", () => {
  expect(build).toContain("/js/rafiq-navigation-assistant.js?v=1");
  expect(build).toContain('{"admin.html","dashboard.html","partner-management.html","partner-portal.html","agent.html"}');
  expect(build).toContain("assistant_tag");
});
test("PWA pre-caches assistant and rotates RAFIQ cache version", () => {
  expect(worker).toContain('"/js/rafiq-navigation-assistant.js"');
  expect(worker).toContain('var CACHE = "rafig-v110-20261227"');
});
test("four specialty application forms remain on dedicated pages and separate from public directory pages", () => {
  for (const route of ["join-laboratory.html","join-radiology.html","join-physiotherapy.html","join-medical-equipment.html"]) {
    const page = read("public/" + route);
    expect(page).toContain('id="rafigPartnerApplication"');
    expect(page).toContain("rafiq-partner-application.js");
    expect(page).toContain("لا يعني الموافقة أو النشر");
  }
  for (const [route, joinRoute] of [["laboratories.html","/join-laboratory.html"],["radiology.html","/join-radiology.html"],["physiotherapy.html","/join-physiotherapy.html"],["medical-equipment.html","/join-medical-equipment.html"]]) {
    const page = read("public/" + route);
    expect(page).not.toContain('id="rafigPartnerApplication"');
    expect(page).not.toContain("rafiq-partner-application.js");
    expect(page).not.toContain(joinRoute);
    expect(page).toContain('data-rafiq-install');
    expect(page).toContain('rel="manifest"');
  }
  expect(partnerApplicationForm).toContain("rafiq_submit_partner_application");
  expect(admin).toContain("rafiq_partner_applications");
  expect(admin).toContain("rafiq_approve_partner_application");
  expect(admin).toContain('id="partner-applications-laboratory"');
  expect(admin).toContain('id="partner-applications-radiology_center"');
  expect(admin).toContain('id="partner-applications-medical_equipment_center"');
  expect(admin).toContain('id="partner-applications-physiotherapy"');
  expect(admin).not.toContain("/join-laboratory.html");
  expect(admin).toContain("id=\"servicesHubSection\"");
  expect(partnerManagement).not.toContain("rafiq_partner_applications");
  expect(partnerManagement).not.toContain("applicationRows");
  expect(partnerManagement).not.toContain("/join-laboratory.html");
  for (const route of ["/join-laboratory.html","/join-radiology.html","/join-physiotherapy.html","/join-medical-equipment.html"]) expect(worker).toContain(route);
  expect(worker).not.toContain("/js/rafiq-partner-join.js");
  expect(worker).toContain('"/js/rafiq-partner-application.js?v=5"');
  expect(build).toContain('rm -f "$OUT_DIR/js/rafiq-partner-join.js"');
});

test("new partner registration and admin review scripts are syntactically valid", () => {
  const inlineAdminScript = admin.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1] || "";
  expect(() => new Function(partnerApplicationForm)).not.toThrow();
  expect(inlineAdminScript.length).toBeGreaterThan(0);
  expect(() => new Function(inlineAdminScript)).not.toThrow();
});

test("public directory pages keep institution application links off public pages", () => {
  const routes = [["laboratories.html","/join-laboratory.html"],["radiology.html","/join-radiology.html"],["physiotherapy.html","/join-physiotherapy.html"],["medical-equipment.html","/join-medical-equipment.html"]];
  for (const [pageName, joinRoute] of routes) {
    const page = read("public/" + pageName);
    expect(page).not.toContain(joinRoute);
    for (const otherRoute of routes.map(x=>x[1]).filter(x=>x!==joinRoute)) expect(page).not.toContain(otherRoute);
    expect(page).not.toContain('id="rafigPartnerApplication"');
    expect(page).toContain('data-rafiq-install');
    expect(page).toContain("wa.me/96181506299");
  }
});

test("approved Jotform discounts are shown publicly only after admin approval and publication", () => {
  expect(homepage).toContain('id="approved-announcements"');
  expect(homepage).toContain('id="approvedDiscountOffers"');
  expect(homepage).toContain('/js/rafiq-approved-offers.js?v=1');
  expect(homepage).toContain("supabase-js@2");
  expect(homepage.indexOf("/i18n.js") < homepage.indexOf("/js/rafiq-approved-offers.js?v=1")).toBe(true);
  expect(approvedOffers).toContain('from("rafig_discount_offers")');
  expect(approvedOffers).toContain('.eq("review_status","approved")');
  expect(approvedOffers).toContain('.eq("publication_status","published")');
  expect(approvedOffers).toContain('approved_discount_label');
  expect(approvedOffers).toContain('coupon_code');
  expect(approvedOffers).not.toContain('center_contact_phone');
  expect(approvedOffers).not.toContain('center_contact_name');
  expect(approvedOffers).not.toContain('offer_description');
  expect(worker).toContain('"/js/rafiq-approved-offers.js"');
  expect(admin).toContain('id="discountOffersSection"');
  expect(admin).toContain("loadDiscountOffers");
  expect(admin).toContain("rafig_discount_manager_decide_offer");
  expect(admin).toContain("rafig_discount_offers");
});

test("Spanish navigation assistant recognizes medical equipment terminology", () => {
  expect(assistant).toContain('es:{open:"Asistente RAFIQ"');
  for (const term of ["equipos médicos","equipamiento médico","material médico","venta de equipos médicos","alquiler de equipos médicos"]) {
    expect(assistant).toContain(term);
  }
});

test("navigation assistant normalizes Spanish accents and refreshes existing results on language changes", () => {
  expect(assistant).toContain('.normalize("NFKC").normalize("NFD")');
  expect(assistant).toContain('replace(/[\\u0300-\\u036f]/g,"")');
  expect(assistant).toContain('if(input.value.trim())showResults(input.value.trim())');
});
