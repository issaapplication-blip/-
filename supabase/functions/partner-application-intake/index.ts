import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const configuredSiteOrigin = (Deno.env.get("RAFIQ_PUBLIC_SITE_URL") || "").trim().replace(/\/+$/, "");
const allowedOrigins = new Set(["https://rafiq-lebanon.pages.dev", "https://ui-rafiq-global-header-and-s.rafiq-lebanon.pages.dev", "https://issaapplication-blip.github.io", configuredSiteOrigin]
  .filter((origin) => Boolean(origin) && origin.startsWith("https://")));
const MAX_BODY_BYTES = 32 * 1024;
const encoder = new TextEncoder();
const categories = new Set(["laboratory", "radiology_center", "physiotherapy", "medical_equipment_center"]);
const allowedKeys = new Set([
  "category", "name", "registration_number", "region", "address", "public_phone", "public_whatsapp",
  "website", "contact_name", "contact_email", "contact_phone", "staff_email", "billing_contact_name",
  "billing_email", "billing_whatsapp", "services", "branches", "service_details", "description", "notes",
  "terms_accepted", "fax_number",
]);

class HttpError extends Error {
  constructor(public status: number, public code: string, public retryAfter?: number) { super(code); }
}
const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const corsHeaders = (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  return {
    ...(allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "content-type, apikey, authorization",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
};
const json = (req: Request, status: number, body: Record<string, unknown>, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8", ...extra } });

function clientIp(req: Request): string {
  const direct = req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip");
  const forwarded = req.headers.get("x-forwarded-for")?.split(",").map((x) => x.trim()).filter(Boolean).at(-1) || "";
  const ip = (direct || forwarded).trim();
  if (!ip || ip.length > 64 || !/^[0-9a-fA-F:.]+$/.test(ip)) throw new HttpError(503, "client_ip_unavailable");
  return ip;
}
async function rateKey(req: Request): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(SERVICE_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode("rafig-partner-intake:" + clientIp(req)));
  return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, "0")).join("");
}
async function rateAllowed(req: Request, scope: string, limit: number, seconds: number): Promise<boolean> {
  const { data, error } = await sb.rpc("consume_rafig_public_rate_limit", {
    p_key_hash: await rateKey(req), p_scope: scope, p_limit: limit, p_window_seconds: seconds,
  });
  if (error) throw new HttpError(503, "rate_limit_unavailable");
  return data === true;
}
async function readBounded(req: Request): Promise<Uint8Array> {
  const contentLength = req.headers.get("content-length");
  if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > MAX_BODY_BYTES)) {
    throw new HttpError(413, "payload_too_large");
  }
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new HttpError(413, "payload_too_large");
    }
    chunks.push(value);
  }
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
  return result;
}
const str = (value: unknown) => typeof value === "string" ? value.trim() : "";
const validEmail = (value: string) => /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(value);
function validatePayload(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "invalid_application");
  const p = value as Record<string, unknown>;
  if (Object.keys(p).length > 24 || Object.keys(p).some((key) => !allowedKeys.has(key))) throw new HttpError(400, "invalid_application_fields");
  if (str(p.fax_number)) return p;
  if (!categories.has(str(p.category))) throw new HttpError(400, "invalid_category");

  const required = [
    ["name", 2, 160], ["region", 2, 120], ["address", 4, 300], ["public_phone", 6, 40],
    ["contact_name", 2, 120], ["contact_phone", 6, 40],
  ] as const;
  for (const [key, min, max] of required) {
    const v = str(p[key]);
    if (v.length < min || v.length > max) throw new HttpError(400, "required_fields_missing");
    p[key] = v;
  }
  const contactEmail = str(p.contact_email).toLowerCase();
  const staffEmail = str(p.staff_email).toLowerCase();
  const billingEmail = str(p.billing_email).toLowerCase();
  if (!validEmail(contactEmail) || !validEmail(staffEmail) || (billingEmail && !validEmail(billingEmail))) {
    throw new HttpError(400, "invalid_email");
  }
  p.contact_email = contactEmail;
  p.staff_email = staffEmail;
  if (billingEmail) p.billing_email = billingEmail;
  const limits: Record<string, number> = {
    registration_number: 120, public_whatsapp: 40, website: 300, billing_contact_name: 120,
    billing_whatsapp: 40, description: 1500, notes: 2000,
  };
  for (const [key, max] of Object.entries(limits)) {
    const v = str(p[key]);
    if (v.length > max) throw new HttpError(400, "invalid_application_fields");
    if (key === "website" && v && !/^https?:\/\//i.test(v)) throw new HttpError(400, "invalid_website");
    if (v) p[key] = v;
  }
  if (p.terms_accepted !== true) throw new HttpError(400, "required_fields_missing");
  if (!Array.isArray(p.services) || p.services.length < 1 || p.services.length > 40 ||
      p.services.some((v) => typeof v !== "string" || !v.trim() || v.trim().length > 120)) {
    throw new HttpError(400, "invalid_services_or_branches");
  }
  if (p.branches !== undefined && (!Array.isArray(p.branches) || p.branches.length > 30 ||
      p.branches.some((v) => typeof v !== "string" || !v.trim() || v.trim().length > 160))) {
    throw new HttpError(400, "invalid_services_or_branches");
  }
  const details = p.service_details === undefined ? {} : p.service_details;
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    throw new HttpError(400, "invalid_service_details");
  }
  const detailRecord = details as Record<string, unknown>;
  const allowedDetailKeys = new Set(["description", "center_discount_percent", "patient_discount_percent"]);
  if (Object.keys(detailRecord).some((key) => !allowedDetailKeys.has(key)) ||
      (Object.hasOwn(detailRecord, "description") &&
        (typeof detailRecord.description !== "string" || detailRecord.description.length > 4000))) {
    throw new HttpError(400, "invalid_service_details");
  }
  for (const key of ["center_discount_percent", "patient_discount_percent"] as const) {
    const value = detailRecord[key];
    if (value !== undefined && value !== null &&
        (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100)) {
      throw new HttpError(400, "invalid_service_details");
    }
  }
  return p;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  if (origin && !allowedOrigins.has(origin)) return json(req, 403, { ok: false, error: "origin_not_allowed" });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, 405, { ok: false, error: "method_not_allowed" }, { Allow: "POST, OPTIONS" });
  if (!SUPABASE_URL || !SERVICE_KEY) return json(req, 503, { ok: false, error: "service_unavailable" });
  if (!(req.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
    return json(req, 415, { ok: false, error: "json_required" });
  }

  try {
    const raw = await readBounded(req);
    let body: unknown;
    try { body = JSON.parse(new TextDecoder().decode(raw)); }
    catch { throw new HttpError(400, "invalid_json"); }
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 1 ||
        !Object.hasOwn(body, "p_data")) throw new HttpError(400, "invalid_application");
    const payload = validatePayload((body as { p_data: unknown }).p_data);
    if (str(payload.fax_number)) return json(req, 200, { ok: true });
    if (!await rateAllowed(req, "partner_intake_10m", 5, 600) ||
        !await rateAllowed(req, "partner_intake_24h", 20, 86400)) {
      throw new HttpError(429, "rate_limited", 600);
    }

    const { data, error } = await sb.rpc("rafiq_submit_partner_application", { p_data: payload });
    if (error) {
      const message = String(error.message || "");
      if (message.includes("duplicate_submission")) throw new HttpError(409, "duplicate_submission");
      if (["invalid_email", "invalid_website", "required_fields_missing", "invalid_category",
        "invalid_services_or_branches", "invalid_application"].some((code) => message.includes(code))) {
        throw new HttpError(400, message.match(/invalid_email|invalid_website|required_fields_missing|invalid_category|invalid_services_or_branches|invalid_application/)?.[0] || "invalid_application");
      }
      throw new HttpError(500, "submission_failed");
    }
    return json(req, 201, { ok: true, application_id: data || null });
  } catch (error) {
    const e = error instanceof HttpError ? error : new HttpError(500, "request_failed");
    return json(req, e.status, { ok: false, error: e.code }, e.retryAfter ? { "Retry-After": String(e.retryAfter) } : {});
  }
});
