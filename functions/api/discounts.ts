interface Env {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
}

interface Context {
  request: Request;
  env: Env;
}

export const onRequestGet = async ({ env }: Context): Promise<Response> => {
  const base = (env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = env.SUPABASE_ANON_KEY || "";
  if (!base || !key) {
    return Response.json(
      { ok: false, error: "discounts_service_not_configured", items: [] },
      { status: 503, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } },
    );
  }

  const url = new URL(`${base}/rest/v1/rafig_public_discounts`);
  url.searchParams.set("select", "id,center_name,service_type,offer_title,discount_label,coupon_code,currency,branches,regions,terms,starts_on,ends_on");
  url.searchParams.set("order", "ends_on.asc");
  url.searchParams.set("limit", "60");

  try {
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
    const items = await upstream.json();
    return Response.json(
      { ok: true, items: Array.isArray(items) ? items : [] },
      { headers: { "cache-control": "public, max-age=60, stale-while-revalidate=180", "x-content-type-options": "nosniff" } },
    );
  } catch {
    return Response.json(
      { ok: false, error: "discounts_source_unavailable", items: [] },
      { status: 503, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } },
    );
  }
};
