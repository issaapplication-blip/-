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

test("public discounts endpoint uses the project's safe public defaults when Pages bindings are missing", async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = "";
  let requestedKey = "";
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    requestedUrl = String(input);
    requestedKey = new Headers(init?.headers).get("apikey") || "";
    return Response.json([]);
  }) as typeof fetch;
  try {
    const response = await onRequestGet({ request: new Request("https://rafiq-lebanon.pages.dev/api/discounts"), env: {} });
    expect(response.status).toBe(200);
    expect(requestedUrl).toContain("https://qmuxaehrahfsnabyjens.supabase.co/rest/v1/rafig_public_discounts");
    expect(requestedKey.startsWith("sb_publishable_")).toBe(true);
    expect(await response.json()).toMatchObject({ ok: true, items: [] });
  } finally {
    globalThis.fetch = originalFetch;
  }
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

test("public discounts endpoint paginates beyond the first page so every approved offer is listed", async () => {
  const originalFetch = globalThis.fetch;
  const offsets: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    offsets.push(url.searchParams.get("offset") || "0");
    const offset = Number(url.searchParams.get("offset") || 0);
    const rows = offset === 0
      ? Array.from({ length: 500 }, (_, i) => ({ id: "offer-" + i }))
      : [{ id: "offer-500" }];
    return Response.json(rows);
  }) as typeof fetch;
  try {
    const response = await onRequestGet({
      request: new Request("https://rafiq-lebanon.pages.dev/api/discounts"),
      env: { SUPABASE_URL: "https://qmuxaehrahfsnabyjens.supabase.co", SUPABASE_ANON_KEY: "sb_publishable_test" },
    });
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload.items).toHaveLength(501);
    expect(offsets).toEqual(["0", "500"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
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
  expect(migration).toContain("security_invoker = true");
  expect(migration).toContain("grant select (");
  expect(migration).toContain('create policy "Public can read approved current discount offers"');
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


function loadJotformWebhook(
  env: Record<string, string>,
  fetchImpl: (url: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
) {
  const raw = read("supabase/functions/jotform-discount-webhook/index.ts").replace(/^import .*$/gm, "");
  const src = new Bun.Transpiler({ loader: "ts" }).transformSync(raw);
  let handler: (request: Request) => Promise<Response>;
  const Deno = {
    env: { get: (key: string) => env[key] },
    serve: (fn: (request: Request) => Promise<Response>) => { handler = fn; },
  };
  new Function("Deno", "fetch", "console", src)(Deno, fetchImpl, { error() {}, log() {} });
  return (request: Request) => handler(request);
}

test("Jotform webhook re-fetches the submission, imports only pending fields, and is idempotent", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  let inserted: Record<string, unknown> | null = null;
  const questions = {
    "1": { text: "اسم المركز" },
    "2": { text: "عنوان العرض" },
    "3": { text: "نوع الخدمة" },
    "4": { text: "نسبة الخصم المقترحة (%)" },
    "5": { text: "رمز الكوبون المقترح فريد لهذا العرض" },
    "6": { text: "تاريخ بداية العرض" },
    "7": { text: "تاريخ انتهاء العرض" },
    "8": { text: "شروط الاستخدام" },
  };
  const answers = {
    "1": { answer: "مركز الضنية الطبي" },
    "2": { answer: "خصم تحاليل الربيع" },
    "3": { answer: "مختبر" },
    "4": { answer: "15%" },
    "5": { answer: "RAFIQ15" },
    "6": { answer: "2026-12-02" },
    "7": { answer: "2026-12-31" },
    "8": { answer: "يطبق على التحاليل المحددة فقط" },
  };
  const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.includes("/submission/")) {
      return Response.json({ content: { form_id: "263336649985071", status: "ACTIVE", answers } });
    }
    if (url.includes("/questions")) return Response.json({ content: questions });
    if (url.includes("/rest/v1/rafig_discount_offers")) {
      inserted = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return Response.json([{ id: "offer-1" }], { status: 201 });
    }
    if (url.includes("/rest/v1/rafig_discount_audit")) return new Response(null, { status: 201 });
    throw new Error("Unexpected mocked URL: " + url);
  };
  const handler = loadJotformWebhook({
    JOTFORM_API_KEY: "read-only-test-key",
    JOTFORM_FORM_ID: "263336649985071",
    SUPABASE_URL: "https://qmuxaehrahfsnabyjens.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "server-only-test-key",
    JOTFORM_WEBHOOK_SECRET: "webhook-test-secret",
  }, mockFetch);

  const response = await handler(new Request("https://example.test/webhook?token=webhook-test-secret", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ submissionID: "123456789" }),
  }));
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ ok: true, duplicate_safe: true });
  expect(calls.some((call) => call.url.includes("/submission/123456789"))).toBe(true);
  expect(calls.some((call) => new Headers(call.init?.headers).get("APIKEY") === "read-only-test-key")).toBe(true);
  expect(inserted).toMatchObject({
    center_name: "مركز الضنية الطبي",
    offer_title: "خصم تحاليل الربيع",
    proposed_discount_value: 15,
    proposed_coupon_code: "RAFIQ15",
    review_status: "pending_review",
    publication_status: "draft",
  });
  expect(inserted).not.toHaveProperty("coupon_code");
  expect(inserted).not.toHaveProperty("reviewer_note");
  expect(calls.some((call) => call.url.includes("/rest/v1/rafig_discount_audit"))).toBe(true);
});

test("Jotform webhook rejects submissions from any other form before writing to Supabase", async () => {
  const calls: string[] = [];
  const mockFetch = async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("/submission/")) return Response.json({ content: { form_id: "999999999999999", status: "ACTIVE", answers: {} } });
    if (url.includes("/questions")) return Response.json({ content: {} });
    throw new Error("The webhook should not write to Supabase for a mismatched form.");
  };
  const handler = loadJotformWebhook({
    JOTFORM_API_KEY: "read-only-test-key",
    JOTFORM_FORM_ID: "263336649985071",
    SUPABASE_URL: "https://qmuxaehrahfsnabyjens.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "server-only-test-key",
    JOTFORM_WEBHOOK_SECRET: "webhook-test-secret",
  }, mockFetch);
  const response = await handler(new Request("https://example.test/webhook?token=webhook-test-secret", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ submissionID: "123456789" }),
  }));
  expect(response.status).toBe(403);
  expect(calls.some((url) => url.includes("/rest/v1/"))).toBe(false);
});


test("Jotform webhook rejects requests without the shared webhook secret before contacting Jotform", async () => {
  let called = false;
  const handler = loadJotformWebhook({
    JOTFORM_API_KEY: "read-only-test-key",
    JOTFORM_FORM_ID: "263336649985071",
    SUPABASE_URL: "https://qmuxaehrahfsnabyjens.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "server-only-test-key",
    JOTFORM_WEBHOOK_SECRET: "webhook-test-secret",
  }, async () => { called = true; throw new Error("must not fetch"); });
  const response = await handler(new Request("https://example.test/webhook", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ submissionID: "123456789" }),
  }));
  expect(response.status).toBe(401);
  expect(await response.json()).toMatchObject({ error: "unauthorized_webhook" });
  expect(called).toBe(false);
});

test("Jotform webhook refuses to run until the shared secret is configured", async () => {
  const handler = loadJotformWebhook({
    JOTFORM_API_KEY: "read-only-test-key",
    JOTFORM_FORM_ID: "263336649985071",
    SUPABASE_URL: "https://qmuxaehrahfsnabyjens.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "server-only-test-key",
  }, async () => { throw new Error("must not fetch"); });
  const response = await handler(new Request("https://example.test/webhook?token=any", { method: "POST" }));
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({ error: "server_configuration_incomplete" });
});
