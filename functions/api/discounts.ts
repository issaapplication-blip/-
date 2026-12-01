interface Env {
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_ANON_KEY?: string;
}

// This is a Supabase publishable key (public by design), not a service-role
// credential. Keep safe fallbacks so the public directory does not fail closed
// solely because a Pages environment binding was omitted from a preview deploy.
const DEFAULT_SUPABASE_URL = "https://qmuxaehrahfsnabyjens.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_AYoQSOTwTF1w3RT6CglKmA_WVcYUVlD";

interface Context {
  request: Request;
  env: Env;
}

export const onRequestGet = async ({ env }: Context): Promise<Response> => {
  const base = (env.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/$/, "");
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) {
    return Response.json(
      { ok: false, error: "discounts_service_not_configured", items: [] },
      { status: 503, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } },
    );
  }

  const pageSize = 500;
  const maxPages = 100;
  const items: unknown[] = [];

  try {
    for (let page = 0; page < maxPages; page++) {
      const url = new URL(`${base}/rest/v1/rafig_public_discounts`);
      url.searchParams.set("select", "id,center_name,service_type,offer_title,discount_label,coupon_code,currency,branches,regions,terms,starts_on,ends_on");
      // A unique tie-breaker keeps offset pagination deterministic when offers share an expiry date.
      url.searchParams.set("order", "ends_on.asc,id.asc");
      url.searchParams.set("limit", String(pageSize));
      url.searchParams.set("offset", String(page * pageSize));

      const upstream = await fetch(url, {
        headers: {
          apikey: key,
          authorization: `Bearer ${key}`,
          accept: "application/json",
        },
      });
      if (!upstream.ok) {
        return Response.json(
          { ok: false, error: "discounts_source_unavailable", items: [] },
          { status: 503, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } },
        );
      }

      const batch: unknown = await upstream.json();
      if (!Array.isArray(batch)) throw new Error("invalid_discounts_response");
      items.push(...batch);
      if (batch.length < pageSize) {
        return Response.json(
          { ok: true, items },
          { headers: { "cache-control": "public, max-age=60, stale-while-revalidate=180", "x-content-type-options": "nosniff" } },
        );
      }
    }

    // Fail closed rather than silently claiming that a capped partial list is complete.
    return Response.json(
      { ok: false, error: "discounts_result_limit_reached", items: [] },
      { status: 503, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } },
    );
  } catch {
    return Response.json(
      { ok: false, error: "discounts_source_unavailable", items: [] },
      { status: 503, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } },
    );
  }
};
