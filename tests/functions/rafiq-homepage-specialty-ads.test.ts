import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "bun:test";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");

test("the homepage uses the official logo and displays separate specialty ad folders", () => {
  const home = read("public/index.html");
  const ads = read("public/js/rafiq-approved-offers.js");
  expect(home).toContain("/assets/rafig-logo-official.webp");
  expect(home).toContain("id=\"approvedAdsByService\"");
  expect(home).toContain("home-knowledge-grid");
  for (const path of ["/laboratories.html", "/radiology.html", "/physiotherapy.html", "/medical-equipment.html"]) {
    expect(home).toContain(path);
    expect(ads).toContain(path);
  }
  expect(ads).toContain('from("rafiq_partner_ads")');
  expect(ads).toContain('.eq("status","approved")');
  expect(ads).toContain('SPECIALTIES.map(x=>x.key)');
  expect(ads).toContain('await loadSpecialtyAds(db)');
  expect(ads).not.toContain(';\\n      await loadSpecialtyAds(db);');
  expect(home).toContain('rafiq-approved-offers.js?v=2');
  expect(read("ops/build-cloudflare-pages.sh")).toContain('rafig-logo-official.webp');
  expect(read(".github/workflows/rafiq-edge-function-tests.yml")).toContain('/js/rafiq-approved-offers.js?v=2');
});

test("the four registration forms, administrator ad review, and center portal retain their shared workflow", () => {
  const intake = read("public/js/rafiq-partner-application.js");
  const admin = read("public/admin.html");
  const portal = read("public/partner-portal.html");
  expect(intake).toContain("/functions/v1/partner-application-intake");
  for (const category of ["laboratory", "radiology_center", "physiotherapy", "medical_equipment_center"]) {
    expect(intake).toContain("key:'" + category + "'");
  }
  expect(admin).toContain("/js/rafiq-admin-ads.js");
  expect(admin).toContain("window.RAFIQAdsAdmin?.open(category,page)");
  expect(portal).toContain("rafiq_partner_users");
  expect(portal).toContain("rafiq_partners");
  expect(portal).toContain("contract_status==='active'");
  expect(portal).toContain("rafig-logo-official.webp");
});
