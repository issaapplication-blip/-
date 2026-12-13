interface Env {
  GPTZERO_API_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

const MAX_BODY_BYTES = 24_000;
const MAX_DOCUMENT_CHARS = 10_000;

const json = (status: number, body: Record<string, unknown>): Response =>
  Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store, private",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "vary": "Origin",
    },
  });

const isSameOrigin = (request: Request): boolean => {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
};

export const onRequestPost = async ({ request, env }: PagesContext): Promise<Response> => {
  if (!isSameOrigin(request)) return json(403, { ok: false, error: "origin_not_allowed" });

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return json(415, { ok: false, error: "application_json_required" });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) return json(413, { ok: false, error: "request_too_large" });

  const authorization = request.headers.get("authorization") || "";
  const tokenMatch = authorization.match(/^Bearer\s+([^\s]+)$/i);
  if (!tokenMatch) return json(401, { ok: false, error: "admin_session_required" });

  const supabaseUrl = (env.SUPABASE_URL || "").replace(/\/+$/, "");
  const anonKey = env.SUPABASE_ANON_KEY || "";
  const apiKey = env.GPTZERO_API_KEY || "";
  if (!supabaseUrl || !anonKey) return json(503, { ok: false, error: "admin_auth_not_configured" });
  if (!apiKey) return json(503, { ok: false, error: "gptzero_not_configured" });

  let payload: unknown;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return json(413, { ok: false, error: "request_too_large" });
    }
    payload = JSON.parse(raw);
  } catch {
    return json(400, { ok: false, error: "invalid_json" });
  }

  const document = typeof payload === "object" && payload !== null
    ? (payload as Record<string, unknown>).document
    : undefined;
  if (typeof document !== "string" || !document.trim()) {
    return json(400, { ok: false, error: "document_required" });
  }
  if (document.length > MAX_DOCUMENT_CHARS) {
    return json(413, { ok: false, error: "document_too_long", maxCharacters: MAX_DOCUMENT_CHARS });
  }

  const userHeaders = {
    apikey: anonKey,
    authorization: `Bearer ${tokenMatch[1]}`,
    accept: "application/json",
  };

  try {
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: userHeaders,
    });
    if (!userResponse.ok) return json(401, { ok: false, error: "invalid_admin_session" });

    const adminResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/is_admin`, {
      method: "POST",
      headers: { ...userHeaders, "content-type": "application/json" },
      body: "{}",
    });
    if (!adminResponse.ok) return json(403, { ok: false, error: "admin_access_check_failed" });
    const isAdmin = await adminResponse.json().catch(() => false);
    if (isAdmin !== true) return json(403, { ok: false, error: "admin_only" });

    const scanResponse = await fetch("https://api.gptzero.me/v2/predict/text", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        accept: "application/json",
      },
      body: JSON.stringify({ document }),
    });

    if (scanResponse.status === 401 || scanResponse.status === 403) {
      return json(502, { ok: false, error: "gptzero_credentials_rejected" });
    }
    if (scanResponse.status === 429) return json(429, { ok: false, error: "gptzero_quota_or_rate_limit" });
    if (!scanResponse.ok) return json(502, { ok: false, error: "gptzero_scan_failed" });

    const result = await scanResponse.json().catch(() => null);
    if (!result || typeof result !== "object") return json(502, { ok: false, error: "gptzero_invalid_response" });
    return json(200, { ok: true, result });
  } catch {
    return json(502, { ok: false, error: "scan_service_unavailable" });
  }
};

export const onRequestGet = (): Response =>
  json(405, { ok: false, error: "method_not_allowed" });
