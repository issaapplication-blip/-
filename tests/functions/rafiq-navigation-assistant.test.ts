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
  expect(worker).toMatch(/var CACHE = "rafig-v\d{3}-\d{8}";/);
});
test("existing home-care page routes and navigation links remain available", () => {
  for (const legacyPage of ["caregiver-work.html", "nursing-work.html", "home-physiotherapy.html"]) {
    const page = read("public/" + legacyPage);
    expect(page).toContain('href="/caregiver-work.html"');
    expect(page).toContain('href="/nursing-work.html"');
    expect(page).toContain('href="/home-physiotherapy.html"');
  }
  const menu = read("public/home-services-menu.js");
  for (const route of ["/caregiver-work.html", "/nursing-work.html", "/home-physiotherapy.html"]) {
    expect(menu).toContain(route);
  }
  const worker = read("public/sw.js");
  expect(worker).toContain('"/home-services-menu.js"');
});

test("specialty intake remains bounded and appears inside the three approved directory pages", () => {
  const routes = [
    ["join-laboratory.html", "laboratories.html", "laboratory", "/join-laboratory", true],
    ["join-radiology.html", "radiology.html", "radiology_center", "/join-radiology", true],
    ["join-physiotherapy.html", "physiotherapy.html", "physiotherapy", "/join-physiotherapy", false],
    ["join-medical-equipment.html", "medical-equipment.html", "medical_equipment_center", "/join-medical-equipment", true]
  ];
  for (const [route, categoryPage, category, cleanRoute, embedded] of routes) {
    const page = read("public/" + route);
    const directory = read("public/" + categoryPage);
    expect(page).toContain('id="rafigPartnerApplication"');
    expect(page).toContain('data-category="' + category + '"' );
    expect(page).toContain("rafiq-partner-application.js");
    expect(page).toContain("لا يعني الموافقة أو النشر");
    expect(page).not.toContain("rafiq-partner-join.js");
    if (embedded) {
      expect(directory).toContain('href="#join-request"');
      expect(directory).toContain('id="rafigPartnerApplication"');
      expect(directory).toContain('data-category="' + category + '"' );
      expect(directory).toContain("rafiq-partner-application.js");
    } else {
      expect(directory).toContain('href="' + cleanRoute + '"' );
      expect(directory).not.toContain('id="rafigPartnerApplication"');
      expect(directory).not.toContain("rafiq-partner-application.js");
    }
  }
  expect(partnerApplicationForm).toContain("/functions/v1/partner-application-intake");
  expect(partnerApplicationForm).not.toContain("rafiq_submit_partner_application");
  expect(admin).toContain("rafiq_partner_applications");
  expect(admin).toContain("rafiq_approve_partner_application");
  expect(admin).toContain('id="partner-applications-laboratory"');
  expect(admin).toContain('id="partner-applications-radiology_center"');
  expect(admin).toContain('id="partner-applications-medical_equipment_center"');
  expect(admin).toContain('id="partner-applications-physiotherapy"');
  expect(admin).not.toContain("/join-laboratory.html");
  expect(admin).toContain('id="servicesHubSection"');
  expect(partnerManagement).not.toContain("rafiq_partner_applications");
  expect(partnerManagement).not.toContain("applicationRows");
  for (const route of ["/join-laboratory.html", "/join-radiology.html", "/join-physiotherapy.html", "/join-medical-equipment.html"]) {
    expect(worker).toContain('"' + route + '"' );
  }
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

test("public specialty pages keep their routes and embed only approved application forms", () => {
  const routes = [
    ["laboratories.html", "laboratory", true, "/join-laboratory"],
    ["radiology.html", "radiology_center", true, "/join-radiology"],
    ["physiotherapy.html", "physiotherapy", false, "/join-physiotherapy"],
    ["medical-equipment.html", "medical_equipment_center", true, "/join-medical-equipment"]
  ];
  const redirects = read("public/_redirects");
  for (const [pageName, category, embedded, cleanRoute] of routes) {
    const page = read("public/" + pageName);
    if (embedded) {
      expect(page).toContain('href="#join-request"');
      expect(page).toContain('id="rafigPartnerApplication"');
      expect(page).toContain('data-category="' + category + '"' );
      expect(page).toContain("rafiq-partner-application.js?v=5");
    } else {
      expect(page).toContain('href="' + cleanRoute + '"' );
      expect(page).not.toContain('id="rafigPartnerApplication"');
      expect(page).not.toContain("rafiq-partner-application.js");
    }
    expect(page).toContain('href="' + cleanRoute + '"' );
    if (embedded) expect(page).toContain("فتح رابط التقديم السابق");
    expect(page).toContain("wa.me/96181506299");
    if (embedded) expect(page).toContain("فتح رابط التقديم السابق");
  }
  for (const route of ["/join-laboratory", "/join-radiology", "/join-physiotherapy", "/join-medical-equipment"]) {
    expect(redirects).toContain(route);
  }
  expect(homepage).not.toContain("<form");
  expect(homepage).not.toContain('id="rafigPartnerApplication"');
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
