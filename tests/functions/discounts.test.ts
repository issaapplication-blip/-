import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { onRequestGet } from "../../functions/api/discounts";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");
const migration = read("supabase/migrations/20261201090000_rafig_discount_campaigns.sql");
const webhook = read("supabase/functions/jotform-discount-webhook/index.ts");
const admin = read("public/discounts-admin.html");
const homepage = read("public/index.html");
const client = read("public/discounts.js");

test("public discounts endpoint fails closed when Supabase public API settings are missing", async () => {
  const response = await onRequestGet({ request: new Request("https://rafiq-lebanon.pages.dev/api/discounts"), env: {} });
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({ ok: false, items: [] });
});

test("public discounts endpoint reads only the public-safe view using the publishable key", async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = "";
  let requestedHeaders: Headers | null = null;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    requestedUrl = String(input);
    requestedHeaders = new Headers(init?.headers);
    return new Response(JSON.stringify([]), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    const response = await onRequestGet({
      request: new Request("https://rafiq-lebanon.pages.dev/api/discounts"),
      env: { SUPABASE_URL: "https://qmuxaehrahfsnabyjens.supabase.co", SUPABASE_ANON_KEY: "sb_publishable_test" },
    });
    expect(response.status).toBe(200);
    expect(requestedUrl).toContain("/rest/v1/rafig_public_discounts");
    expect(requestedUrl).toContain("select=");
    expect(requestedHeaders?.get("apikey")).toBe("sb_publishable_test");
    expect(requestedHeaders?.get("authorization")).toBe("Bearer sb_publishable_test");
    expect(await response.json()).toMatchObject({ ok: true, items: [] });
    expect(response.headers.get("cache-control")).toContain("max-age=60");
  } finally {
    globalThis.fetch = originalFetch;
  }
  expect(read("functions/api/discounts.ts")).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
});

test("discount database keeps proposals private and exposes only approved published offers", () => {
  expect(migration).toContain("alter table public.rafig_discount_offers enable row level security");
  expect(migration).toContain("public.rafig_can_review_discounts()");
  expect(migration).toContain("public.is_admin()");
  expect(migration).toContain("revoke all on public.rafig_discount_offers from anon, authenticated");
  expect(migration).toContain("grant select on public.rafig_discount_offers to authenticated");
  expect(migration).toContain("grant select, insert on public.rafig_discount_offers to service_role");
  expect(migration).toContain("grant insert on public.rafig_discount_audit to service_role");
  expect(migration).toContain("grant select on public.rafig_public_discounts to anon, authenticated");
  expect(migration).toContain("where review_status = 'approved'");
  expect(migration).toContain("and publication_status = 'published'");
  expect(migration).toContain("and starts_on <= current_date");
  expect(migration).toContain("and ends_on >= current_date");
  expect(migration).toContain("on public.rafig_discount_offers (lower(coupon_code))");
  expect(migration).toContain("rafig_discount_manager_decide_offer");
  expect(migration).toContain("rafig_discount_review_offer");
});

test("reviewers can recommend but only the manager can make the final publication decision", () => {
  expect(admin).toContain("db.rpc(\"rafig_can_review_discounts\")");
  expect(admin).toContain("db.rpc(\"is_admin\")");
  expect(admin).toContain("rafig_discount_review_offer");
  expect(admin).toContain("rafig_discount_manager_decide_offer");
  expect(admin).toContain("rafig_discount_assign_reviewer");
  expect(admin).toContain("rafig_discount_remove_reviewer");
  expect(admin).toContain('name="robots" content="noindex,nofollow,noarchive"');
  expect(admin).not.toContain("service_role");
});

test("Jotform webhook verifies the real submission and imports proposals as unpublished", () => {
  expect(webhook).toContain("JOTFORM_API_KEY");
  expect(webhook).toContain("APIKEY: JOTFORM_API_KEY");
  expect(webhook).toContain("submission.form_id");
  expect(webhook).toContain('review_status: "pending_review"');
  expect(webhook).toContain('publication_status: "draft"');
  expect(webhook).toContain("on_conflict");
  expect(webhook).toContain("rafig_discount_audit");
  expect(webhook).not.toContain("\n      coupon_code: get(");
  expect(webhook).not.toContain("review_status: get(");
});

test("homepage includes a translated public discount section and never links to Jotform", () => {
  expect(homepage).toContain('id="discounts"');
  expect(homepage).toContain('id="discountsGrid"');
  expect(homepage).toContain('data-i18n="current.home.discounts.title"');
  expect(homepage).toContain('src="/discounts.js?v=1"');
  expect(homepage).not.toContain("form.jotform.com/263336649985071");
  expect(client).toContain('fetch("/api/discounts"');
  expect(client).toContain("current.home.discounts.copy");
  for (const language of ["ar", "en", "fr", "it", "de"]) {
    const bundle = read("public/js/locales/" + language + ".js");
    for (const key of [
      "current.home.discounts.title",
      "current.home.discounts.subtitle",
      "current.home.discounts.loading",
      "current.home.discounts.empty",
      "current.home.discounts.unavailable",
      "current.home.discounts.copy",
      "current.home.discounts.expires",
    ]) expect(bundle).toContain(JSON.stringify(key));
  }
});
