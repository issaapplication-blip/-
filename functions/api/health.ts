export const onRequestGet = () => Response.json(
  {
    ok: true,
    service: "RAFIQ",
    hosting: "Cloudflare Pages + Supabase Edge Functions",
    checks: {
      pages_function: "ok",
      supabase_project: "configured",
    },
  },
  {
    headers: {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  },
);
