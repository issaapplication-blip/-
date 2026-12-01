interface Env {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
}
interface Context { request: Request; env: Env; }
const headers = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers });
export const onRequestOptions = () =>
  new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 8192) return json(413, { ok: false, error: "message_too_large" });
  let body: unknown;
  try { body = await request.json(); }
  catch { return json(400, { ok: false, error: "invalid_json" }); }
  const locale = typeof (body as any)?.locale === "string" ? (body as any).locale.trim().slice(0, 12) : "ar";
  const message = typeof (body as any)?.message === "string"
    ? (body as any).message.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, 1200)
    : "";
  if (!message) return json(400, { ok: false, error: "message_required" });
  const supabaseUrl = (env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  const anonKey = (env.SUPABASE_ANON_KEY || "").trim();
  if (!supabaseUrl || !anonKey) return json(503, { ok: false, error: "agent_backend_not_configured" });
  try {
    const upstream = await fetch(supabaseUrl + "/functions/v1/rafiq-agent", {
      method: "POST",
      headers: { apikey: anonKey, authorization: "Bearer " + anonKey, "content-type": "application/json" },
      body: JSON.stringify({ message, channel: "web", locale }),
      signal: AbortSignal.timeout(12000),
    });
    const payload: any = await upstream.json().catch(() => ({}));
    const reply = typeof payload?.reply === "string" ? payload.reply.trim().slice(0, 3000) : "";
    if (!upstream.ok || !reply) return json(503, { ok: false, error: "agent_provider_unavailable" });
    return json(200, { ok: true, reply, mode: payload.mode || "guided" });
  } catch {
    return json(503, { ok: false, error: "agent_provider_unavailable" });
  }
};
