const DEFAULT_SUPABASE_URL = "https://qmuxaehrahfsnabyjens.supabase.co";

export async function checkSupabase(env: Record<string, string | undefined>) {
  let url = env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
  while (url.endsWith("/")) url = url.slice(0, -1);
  const key = env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || "";
  if (!key) {
    return {
      supabase_database: "not_configured",
      partner_intake_function: "not_checked",
      detail: "Cloudflare Pages is missing its Supabase public API key binding.",
    };
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    Accept: "application/json",
  };

  let database = "error";
  let databaseStatus: number | null = null;
  try {
    const response = await fetch(
      `${url}/rest/v1/rafiq_partner_ads?select=id&limit=1`,
      { method: "GET", headers, signal: AbortSignal.timeout(7000) },
    );
    databaseStatus = response.status;
    database = response.ok ? "connected" : "error";
    if (response.body) await response.body.cancel();
  } catch {
    database = "unreachable";
  }

  let intake = "error";
  let intakeStatus: number | null = null;
  try {
    const response = await fetch(
      `${url}/functions/v1/partner-application-intake`,
      {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
          Origin: "https://rafiq-lebanon.pages.dev",
        },
        body: JSON.stringify({ p_data: { fax_number: "RAFIQ_HEALTH_PROBE" } }),
        signal: AbortSignal.timeout(7000),
      },
    );
    intakeStatus = response.status;
    const result = await response.json().catch(() => null);
    intake = response.ok && result?.ok === true ? "reachable_and_configured" : "error";
  } catch {
    intake = "unreachable";
  }

  return {
    supabase_database: database,
    supabase_database_http_status: databaseStatus,
    partner_intake_function: intake,
    partner_intake_http_status: intakeStatus,
  };
}
