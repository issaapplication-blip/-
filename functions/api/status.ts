import { checkSupabase } from "../_shared/supabase-health";

export const onRequestGet = async ({ env }: { env: Record<string, string | undefined> }) => {
  const checks = await checkSupabase(env);
  const ok = checks.supabase_database === "connected" &&
    checks.partner_intake_function === "reachable_and_configured";

  return Response.json(
    {
      ok,
      service: "RAFIQ",
      hosting: "Cloudflare Pages + Supabase",
      checks: {
        pages_function: "ok",
        ...checks,
      },
    },
    {
      status: ok ? 200 : 503,
      headers: {
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    },
  );
};
