import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");
const mfa = read("public/js/rafiq-admin-mfa.js");

test("admin TOTP gate uses Supabase MFA enrollment, challenge and verification", () => {
  expect(mfa).toContain("getAuthenticatorAssuranceLevel");
  expect(mfa).toContain("listFactors");
  expect(mfa).toContain("mfa.enroll");
  expect(mfa).toContain("mfa.challenge");
  expect(mfa).toContain("mfa.verify");
  expect(mfa).toContain("currentLevel === \"aal2\"");
  expect(mfa).not.toContain("localStorage");
  expect(mfa).not.toContain("sessionStorage");
});

test("all administrative dashboards load the TOTP gate before checking admin privileges", () => {
  for (const path of ["public/admin.html", "public/dashboard.html", "public/partner-management.html"]) {
    const page = read(path);
    expect(page).toContain('/js/rafiq-admin-mfa.js?v=1');
    expect(page).toContain('id="adminMfaGate"');
    expect(page).toContain("RAFIQAdminMFA.ensure");
    expect(page.indexOf("rafiq-admin-mfa.js") < page.indexOf("supabase.createClient")).toBe(true);
  }
});

test("admin MFA gate uses DOM text APIs for user-facing messages", () => {
  expect(mfa).toContain("textContent =");
  expect(mfa).not.toContain("innerHTML");
  expect(mfa).toContain('qrCode.startsWith("data:image/svg+xml")');
});
test("database admin authorization requires AAL2 and has a rollback", () => {
  const migration = read("supabase/migrations/20261207153000_require_aal2_for_admin_access.sql");
  const rollback = read("supabase/rollback/20261207153000_require_aal2_for_admin_access.sql");
  expect(migration).toContain("auth.jwt() ->> 'aal'");
  expect(migration).toContain("'aal2'");
  expect(migration).toContain("public.is_admin()");
  expect(rollback).toContain("public.is_admin()");
  expect(rollback).not.toContain("aal2");
});

test("private RAFIQ dashboards are not cached by browsers or indexed", () => {
  const headers = read("public/_headers");
  for (const route of ["/admin.html", "/dashboard.html", "/partner-management.html", "/partner-portal.html", "/agent.html"]) {
    const i = headers.indexOf(route);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(headers.slice(i, i + 260)).toContain("Cache-Control: no-store");
    expect(headers.slice(i, i + 260)).toContain("X-Robots-Tag: noindex");
  }
});

test("admin pages do not bind event handlers or data to missing DOM ids", () => {
  for (const path of ["public/admin.html", "public/dashboard.html", "public/partner-management.html"]) {
    const page = read(path);
    const ids = new Set([...page.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]));
    const selectors = [...page.matchAll(new RegExp("\\$\\(['\"]([^'\"]+)['\"]\\)", "g"))].map((match) => match[1]);
    const missing = [...new Set(selectors.filter((id) => !ids.has(id)))];
    expect(missing).toEqual([]);
  }
});
