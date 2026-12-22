import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "bun:test";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");
const targets = [
  "index.html",
  "laboratories.html",
  "radiology.html",
  "physiotherapy.html",
  "medical-equipment.html",
  "partner-portal.html",
  "admin.html",
  "manager.html",
  "research-library.html",
];

test("premium design system is injected into the nine RAFIQ template pages", () => {
  const build = read("ops/build-cloudflare-pages.sh");
  const css = read("public/css/rafig-premium.css");
  expect(build).toContain('href="/css/rafig-premium.css?v=2"');
  expect(build).toContain("RAFIQ premium stylesheet applied to all 9 target pages.");
  expect(css).toContain("--ra-primary:#075b46");
  expect(css).toContain("@media(max-width:760px)");
  expect(css).toContain("@media(prefers-reduced-motion:reduce)");
  for (const page of targets) {
    const html = read("public/" + page);
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('name="viewport"');
  }
});

test("presentation rollout preserves live scripts, forms, routes and protected admin entry points", () => {
  const intake = read("public/js/rafiq-partner-application.js");
  const partner = read("public/partner-portal.html");
  const admin = read("public/admin.html");
  const manager = read("public/manager.html");
  const library = read("public/research-library.html");
  const redirects = read("public/_redirects");
  expect(intake).toContain("/functions/v1/partner-application-intake");
  expect(partner).toContain("rafiq_partner_users");
  expect(partner).toContain("rafiq_partners");
  expect(admin).toContain("rafiq-admin-mfa.js");
  expect(admin).toContain("supabase-js@2");
  expect(manager).toContain("rafiq-admin-mfa.js");
  expect(library).toContain("/js/rafiq-research-library.js");
  expect(library).toContain('id="researchSearchForm"');
  expect(redirects).toContain("/manager");
  expect(redirects).toContain("/join-laboratory");
  expect(redirects).toContain("/join-radiology");
  expect(redirects).toContain("/join-physiotherapy");
  expect(redirects).toContain("/join-medical-equipment");
});
test("premium design system defines page-specific layouts for all RAFIQ templates", () => {
  const css = read("public/css/rafig-premium.css");
  for (const selector of [
    ".rafiq-reference-hero",
    ".service-category-grid",
    "body:has(#directory)",
    "body:has(#portal)",
    "body:has(#adminBrandIntro)",
    "body:has(#researchSearchForm)",
    "@media(max-width:760px)"
  ]) expect(css).toContain(selector);
  expect(css.length).toBeGreaterThan(12000);
});
