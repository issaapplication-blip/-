import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { sendRafiqManagerReport, type RafiqManagerReport } from "../_shared/rafiq-manager-whatsapp.ts";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const MANAGER_REPORTS_ENABLED = Deno.env.get("RAFIQ_KAPSO_MANAGER_REPORTS_ENABLED") || "false";
const KAPSO_API_KEY = Deno.env.get("KAPSO_API_KEY") || "";
const KAPSO_PHONE_NUMBER_ID = Deno.env.get("KAPSO_PHONE_NUMBER_ID") || "1324609540731383";
const KAPSO_GRAPH_API_VERSION = Deno.env.get("KAPSO_GRAPH_API_VERSION") || "v24.0";
const MAX_BODY_BYTES = 16 * 1024;
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
  });

async function verifyAdmin(authorization: string) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: authorization,
    "Content-Type": "application/json",
  };
  const userResponse = await fetch(SUPABASE_URL + "/auth/v1/user", { headers });
  if (!userResponse.ok) return null;
  const user = await userResponse.json().catch(() => null);
  if (!user?.id) return null;

  const [adminResponse, profileResponse] = await Promise.all([
    fetch(SUPABASE_URL + "/rest/v1/rpc/is_admin", {
      method: "POST",
      headers,
      body: "{}",
    }),
    fetch(
      SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(String(user.id)) +
        "&select=role,status&limit=1",
      { headers },
    ),
  ]);
  if (!adminResponse.ok || !profileResponse.ok) return null;
  const isAdmin = await adminResponse.json().catch(() => false);
  const profiles = await profileResponse.json().catch(() => []);
  const profile = Array.isArray(profiles) ? profiles[0] : null;
  if (isAdmin !== true || profile?.role !== "admin" || profile?.status !== "active") return null;
  return { id: String(user.id) };
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (request.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });

  const authorization = request.headers.get("Authorization") || "";
  if (!/^Bearer\s+\S+$/i.test(authorization)) {
    return json(401, { ok: false, error: "authentication_required" });
  }

  const admin = await verifyAdmin(authorization).catch(() => null);
  if (!admin) return json(403, { ok: false, error: "active_admin_access_required" });

  if (MANAGER_REPORTS_ENABLED !== "true") {
    return json(503, { ok: false, error: "manager_reports_disabled" });
  }
  if (!KAPSO_API_KEY.trim() || !/^\d{8,24}$/.test(KAPSO_PHONE_NUMBER_ID)) {
    return json(503, { ok: false, error: "kapso_manager_report_configuration_incomplete" });
  }

  const declaredLength = Number(request.headers.get("content-length") || "0");
  if (declaredLength > MAX_BODY_BYTES) return json(413, { ok: false, error: "payload_too_large" });
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: "payload_too_large" });
  }

  let input: any;
  try {
    input = JSON.parse(raw);
  } catch {
    return json(400, { ok: false, error: "invalid_json" });
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return json(400, { ok: false, error: "invalid_report" });
  }

  const allowed = new Set([
    "requestReference", "patientName", "patientPhone", "age", "district",
    "serviceCategory", "requestedServices", "prescriptionMentioned",
  ]);
  if (Object.keys(input).some((key) => !allowed.has(key))) {
    return json(400, { ok: false, error: "unsupported_or_medical_attachment_field" });
  }
  const validCategories = new Set(["laboratory", "radiology", "physiotherapy", "medical_equipment", "other"]);
  if (!validCategories.has(input.serviceCategory)) {
    return json(400, { ok: false, error: "invalid_service_category" });
  }
  if (!Array.isArray(input.requestedServices) ||
      input.requestedServices.length > 12 ||
      input.requestedServices.some((item: unknown) => typeof item !== "string")) {
    return json(400, { ok: false, error: "invalid_requested_services" });
  }

  const report: RafiqManagerReport = {
    requestReference: typeof input.requestReference === "string" ? input.requestReference : undefined,
    patientName: typeof input.patientName === "string" ? input.patientName : "",
    patientPhone: typeof input.patientPhone === "string" ? input.patientPhone : "",
    age: typeof input.age === "number" ? input.age : undefined,
    district: typeof input.district === "string" ? input.district : "",
    serviceCategory: input.serviceCategory,
    requestedServices: input.requestedServices,
    prescriptionMentioned: input.prescriptionMentioned === true,
  };

  try {
    const result = await sendRafiqManagerReport(report, {
      RAFIQ_KAPSO_MANAGER_REPORTS_ENABLED: MANAGER_REPORTS_ENABLED,
      KAPSO_API_KEY,
      KAPSO_PHONE_NUMBER_ID,
      KAPSO_GRAPH_API_VERSION,
    });
    return json(200, { ok: true, status: "manager_report_sent", messageId: result.messageId });
  } catch (error) {
    const reason = String(error).slice(0, 180);
    const status = reason === "manager_report_invalid_fields" ? 400 :
      reason === "manager_reports_disabled" || reason.includes("configuration_incomplete") ? 503 : 502;
    console.error(JSON.stringify({
      event: "rafig_manager_report_send_failed",
      adminUserId: admin.id,
      reason,
    }));
    return json(status, { ok: false, error: reason });
  }
});
