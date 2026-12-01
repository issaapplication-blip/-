import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const FORM_ID = Deno.env.get("JOTFORM_FORM_ID") || "263336649985071";
const JOTFORM_API_KEY = Deno.env.get("JOTFORM_API_KEY") || "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const WEBHOOK_SECRET = Deno.env.get("JOTFORM_WEBHOOK_SECRET") || "";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });

function safeEqual(a: string, b: string): boolean {
  const aa = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  if (aa.length !== bb.length || aa.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= aa[i] ^ bb[i];
  return diff === 0;
}

const normalize = (value: unknown) =>
  String(value ?? "").normalize("NFKC").replace(/[\u064B-\u065F\u0670]/g, "").replace(/ـ/g, "").replace(/\s+/g, " ").trim().toLowerCase();

function flatten(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value).trim();
  if (Array.isArray(value)) return value.map(flatten).filter(Boolean).join(", ");
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if ("answer" in obj) return flatten(obj.answer);
    if ("text" in obj) return flatten(obj.text);
    return Object.values(obj).map(flatten).filter(Boolean).join(", ");
  }
  return "";
}

function parseSubmissionId(payload: Record<string, unknown>): string {
  const direct = payload.submissionID ?? payload.submissionId ?? payload.submission_id;
  if (direct) return String(direct).trim();
  const raw = payload.rawRequest;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return String(parsed.submissionID ?? parsed.submissionId ?? "").trim();
    } catch {
      const params = new URLSearchParams(raw);
      return String(params.get("submissionID") ?? params.get("submissionId") ?? "").trim();
    }
  }
  return "";
}

async function readPayload(req: Request): Promise<Record<string, unknown>> {
  const type = req.headers.get("content-type") || "";
  if (type.includes("multipart/form-data")) {
    const form = await req.formData();
    return Object.fromEntries([...form.entries()].map(([key, value]) => [key, typeof value === "string" ? value : value.name]));
  }
  const raw = await req.text();
  if (type.includes("application/json")) {
    try { return JSON.parse(raw) as Record<string, unknown>; } catch { return {}; }
  }
  return Object.fromEntries(new URLSearchParams(raw).entries());
}

function safeDate(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return v;
  const dmy = v.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (!dmy) return null;
  const a = Number(dmy[1]), b = Number(dmy[2]), year = Number(dmy[3]);
  // Accept only unambiguous day/month/year values. Ambiguous dates are left for admin correction.
  if (a > 12 && b <= 12) return new Date(Date.UTC(year, b - 1, a)).toISOString().slice(0, 10);
  if (b > 12 && a <= 12) return new Date(Date.UTC(year, a - 1, b)).toISOString().slice(0, 10);
  return null;
}

function parseNumber(value: string): number | null {
  const normalized = value.replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/,/g, ".").replace(/[^0-9.\-]/g, "");
  if (!normalized || normalized === "." || normalized === "-") return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

function splitList(value: string): string[] {
  return [...new Set(value.split(/[،,;\n]+/).map(x => x.trim()).filter(Boolean))].slice(0, 30);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  if (!JOTFORM_API_KEY || !SUPABASE_URL || !SERVICE_ROLE_KEY || !FORM_ID || !WEBHOOK_SECRET) {
    return json({ ok: false, error: "server_configuration_incomplete" }, 503);
  }

  const requestUrl = new URL(req.url);
  const suppliedSecret =
    req.headers.get("x-rafiq-webhook-secret") ||
    (req.headers.get("authorization") || "").replace(/^Bearer\\s+/i, "") ||
    requestUrl.searchParams.get("token") ||
    "";
  if (!safeEqual(suppliedSecret, WEBHOOK_SECRET)) {
    return json({ ok: false, error: "unauthorized_webhook" }, 401);
  }

  let payload: Record<string, unknown>;
  try { payload = await readPayload(req); } catch { return json({ ok: false, error: "invalid_webhook_payload" }, 400); }
  const submissionId = parseSubmissionId(payload);
  if (!/^\d{8,30}$/.test(submissionId)) return json({ ok: false, error: "submission_id_required" }, 400);

  try {
    // Do not trust values posted to the webhook. Re-fetch the submission from Jotform
    // using the server-side, read-only API key and verify its source form.
    const [submissionResponse, questionsResponse] = await Promise.all([
      fetch(`https://api.jotform.com/submission/${encodeURIComponent(submissionId)}`, { headers: { APIKEY: JOTFORM_API_KEY, accept: "application/json" } }),
      fetch(`https://api.jotform.com/form/${encodeURIComponent(FORM_ID)}/questions`, { headers: { APIKEY: JOTFORM_API_KEY, accept: "application/json" } }),
    ]);
    if (!submissionResponse.ok || !questionsResponse.ok) return json({ ok: false, error: "jotform_verification_failed" }, 502);
    const submissionJson = await submissionResponse.json();
    const questionsJson = await questionsResponse.json();
    const submission = submissionJson?.content;
    if (!submission || String(submission.form_id) !== FORM_ID || submission.status === "DELETED") {
      return json({ ok: false, error: "submission_not_from_configured_form" }, 403);
    }

    const answers = submission.answers || {};
    const questions = questionsJson?.content || {};
    const byLabel = new Map<string, string[]>();
    for (const [qid, question] of Object.entries(questions)) {
      const label = normalize((question as Record<string, unknown>)?.text);
      if (!label) continue;
      const answer = (answers as Record<string, Record<string, unknown>>)[qid];
      const value = flatten(answer?.answer ?? answer?.prettyFormat ?? "");
      if (!value) continue;
      const list = byLabel.get(label) || [];
      list.push(value);
      byLabel.set(label, list);
    }
    const get = (...labels: string[]) => {
      for (const label of labels) {
        const wanted = normalize(label);
        const exact = byLabel.get(wanted);
        if (exact?.length) return exact[0];
        // Jotform can append helper text to a field's visible label.
        for (const [actual, values] of byLabel.entries()) {
          if (actual.startsWith(wanted) && values.length) return values[0];
        }
      }
      return "";
    };

    const centerName = get("اسم المركز");
    const offerTitle = get("عنوان العرض");
    if (!centerName || !offerTitle) return json({ ok: false, error: "required_offer_fields_missing" }, 422);

    const percentage = get("نسبة الخصم المقترحة (%)");
    const fixedAmount = get("قيمة الخصم المقترحة (للمبلغ الثابت)");
    const description = get("قيمة أو تفاصيل الخصم");
    const discountValueText = percentage || fixedAmount;
    const row = {
      jotform_form_id: FORM_ID,
      jotform_submission_id: submissionId,
      center_name: centerName.slice(0, 180),
      center_contact_name: get("مسؤول المركز").slice(0, 180) || null,
      center_contact_phone: get("وسيلة التواصل الإدارية").slice(0, 120) || null,
      service_type: get("نوع الخدمة").slice(0, 180) || null,
      offer_title: offerTitle.slice(0, 220),
      offer_description: get("وصف مختصر للعرض").slice(0, 2000) || null,
      discount_type: get("نوع العرض").slice(0, 100) || null,
      proposed_discount_value: parseNumber(discountValueText),
      proposed_discount_label: (percentage || fixedAmount || description).slice(0, 180) || null,
      proposed_minimum: parseNumber(get("الحد الأدنى المقترح")),
      proposed_maximum: parseNumber(get("الحد الأقصى المقترح")),
      proposed_coupon_code: get("رمز الكوبون المقترح").slice(0, 100) || null,
      branches: splitList(get("الفروع المشمولة")),
      regions: splitList(get("المناطق الجغرافية المشمولة")),
      terms: get("شروط الاستخدام").slice(0, 3000) || null,
      starts_on: safeDate(get("تاريخ بداية العرض")),
      ends_on: safeDate(get("تاريخ انتهاء العرض")),
      review_status: "pending_review",
      publication_status: "draft",
    };

    const insertUrl = new URL(`${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/rafig_discount_offers`);
    insertUrl.searchParams.set("on_conflict", "jotform_submission_id");
    const insertResponse = await fetch(insertUrl, {
      method: "POST",
      headers: {
        apikey: SERVICE_ROLE_KEY,
        authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        "content-type": "application/json",
        prefer: "resolution=ignore-duplicates,return=representation",
      },
      body: JSON.stringify(row),
    });
    if (!insertResponse.ok) return json({ ok: false, error: "discount_record_insert_failed" }, 502);
    const insertedRows = await insertResponse.json();
    if (Array.isArray(insertedRows) && insertedRows[0]?.id) {
      await fetch(`${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/rafig_discount_audit`, {
        method: "POST",
        headers: {
          apikey: SERVICE_ROLE_KEY,
          authorization: `Bearer ${SERVICE_ROLE_KEY}`,
          "content-type": "application/json",
          prefer: "return=minimal",
        },
        body: JSON.stringify({
          offer_id: insertedRows[0].id,
          action: "jotform_submission_imported",
          details: { form_id: FORM_ID, submission_id: submissionId },
        }),
      });
    }
    return json({ ok: true, received: true, duplicate_safe: true });
  } catch {
    return json({ ok: false, error: "discount_webhook_processing_failed" }, 500);
  }
});
