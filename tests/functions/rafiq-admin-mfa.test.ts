import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");
const mfa = read("public/js/rafiq-admin-mfa.js");

test("admin gate requires Google OAuth session and an active admin profile without forcing TOTP", () => {
  expect(mfa).toContain('db.auth.getClaims()');
  expect(mfa).toContain('providers.includes("google")');
  expect(mfa).toContain('item.method === "oauth"');
  expect(mfa).toContain('from("profiles")');
  expect(mfa).toContain('profile.role !== "admin"');
  expect(mfa).toContain('profile.status !== "active"');
  expect(mfa).not.toContain("getAuthenticatorAssuranceLevel");
  expect(mfa).not.toContain("mfa.enroll");
  expect(mfa).not.toContain("mfa.challenge");
  expect(mfa).not.toContain("mfa.verify");
  const adminPage = read("public/admin.html");
  expect(adminPage).toContain("sessionStorage.removeItem('rafiq_admin_return_path')");
  expect(adminPage).not.toContain("includes(adminReturnPath)");
  expect(adminPage).not.toContain("window.location.replace(new URL(adminReturnPath");
  expect(mfa).not.toContain("signInWithPassword");
  expect(mfa).not.toContain("localStorage");
  expect(mfa).not.toContain("sessionStorage");
});

test("all admin entry pages expose Google OAuth and no password sign-in", () => {
  for (const path of ["public/admin.html", "public/dashboard.html", "public/partner-management.html"]) {
    const page = read(path);
    expect(page).toContain("signInWithOAuth");
    expect(page).toContain("provider:'google'");
    expect(page).not.toContain("signInWithPassword");
  }
});

test("all administrative dashboards load the active-admin gate before checking admin privileges", () => {
  for (const path of ["public/admin.html", "public/dashboard.html", "public/partner-management.html"]) {
    const page = read(path);
    expect(page).toContain('/js/rafiq-admin-mfa.js?v=2');
    expect(page).toContain('id="adminMfaGate"');
    expect(page).toContain("RAFIQAdminMFA.ensure");
    expect(page.indexOf("rafiq-admin-mfa.js") < page.indexOf("supabase.createClient")).toBe(true);
  }
});

test("admin access gate uses DOM text APIs for user-facing messages", () => {
  expect(mfa).toContain("textContent =");
  expect(mfa).not.toContain("innerHTML");
  expect(mfa).toContain('window.RAFIQAdminMFA = { ensure }');
});

test("database admin authorization requires Google OAuth and an active admin profile, with a safe rollback", () => {
  const migration = read("supabase/migrations/20261208090000_require_google_oauth_for_admin.sql");
  const rollback = read("supabase/rollback/20261208090000_require_google_oauth_for_admin.sql");
  expect(migration).toContain("public.is_admin()");
  expect(migration).toContain("'providers'");
  expect(migration).toContain("'google'");
  expect(migration).toContain("'amr'");
  expect(migration).toContain('"oauth"');
  expect(migration).toContain("p.role");
  expect(migration).toContain("p.status");
  expect(rollback).toContain("public.is_admin()");
  expect(rollback).toContain("p.role");
  expect(rollback).toContain("p.status");
  expect(rollback).not.toContain("'aal2'");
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
