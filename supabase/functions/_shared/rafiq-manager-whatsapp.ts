/**
 * Isolated RAFIQ manager-report adapter for Kapso WhatsApp.
 *
 * This module is intentionally NOT wired into the existing customer agent or
 * webhook routes. A caller must explicitly invoke it, and the feature flag
 * must be enabled. It sends review requests only to the fixed manager number.
 * It never sends prices, discounts, QR codes, prescription images, reports,
 * test results, or diagnoses.
 */

export const RAFIQ_MANAGER_WHATSAPP = "96170600157";
const KAPSO_API_BASE = "https://api.kapso.ai/meta/whatsapp";
const DEFAULT_GRAPH_VERSION = "v24.0";
const MAX_MESSAGE_LENGTH = 4000;

export type RafiqManagerReport = {
  requestReference?: string;
  patientName: string;
  patientPhone: string;
  age?: number;
  district: string;
  serviceCategory: "laboratory" | "radiology" | "physiotherapy" | "medical_equipment" | "other";
  requestedServices: string[];
  prescriptionMentioned?: boolean;
};

export type RafiqKapsoManagerEnv = {
  RAFIQ_KAPSO_MANAGER_REPORTS_ENABLED?: string;
  KAPSO_API_KEY?: string;
  KAPSO_PHONE_NUMBER_ID?: string;
  KAPSO_GRAPH_API_VERSION?: string;
};

const clean = (value: unknown, max: number) =>
  String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

const categoryLabel: Record<RafiqManagerReport["serviceCategory"], string> = {
  laboratory: "مختبرات",
  radiology: "أشعة وتصوير",
  physiotherapy: "علاج فيزيائي",
  medical_equipment: "معدات طبية",
  other: "أخرى",
};

export function buildRafiqManagerReportText(report: RafiqManagerReport): string {
  const name = clean(report.patientName, 100);
  const phone = clean(report.patientPhone, 24);
  const district = clean(report.district, 100);
  const services = report.requestedServices.map((item) => clean(item, 120)).filter(Boolean).slice(0, 12);
  const validCategory = Object.prototype.hasOwnProperty.call(categoryLabel, report.serviceCategory);
  if (!name || !/^\+?[0-9]{7,15}$/.test(phone.replace(/[\s().-]/g, "")) || !district || services.length === 0 || !validCategory) {
    throw new Error("manager_report_invalid_fields");
  }
  const age = Number.isInteger(report.age) && Number(report.age) > 0 && Number(report.age) < 121
    ? String(report.age)
    : "غير محدد";
  const lines = [
    "طلب جديد للمراجعة — RAFIQ",
    report.requestReference ? "المرجع: " + clean(report.requestReference, 64) : "",
    "الاسم: " + name,
    "رقم العميل: " + phone,
    "العمر: " + age,
    "المنطقة: " + district,
    "الخدمة: " + categoryLabel[report.serviceCategory],
    "التفاصيل المطلوبة: " + services.join("، "),
    "ذكر وجود وصفة: " + (report.prescriptionMentioned ? "نعم (لا توجد صورة مرفقة)" : "لا / غير محدد"),
    "",
    "الإجراء المطلوب: مراجعة الطلب وتحديد المركز والسعر والخصم المعتمد.",
    "تنبيه: لا ترسل سعراً أو خصماً أو QR إلى العميل قبل موافقة المدير.",
    "لم تُرفق أو تُنقل أي وصفة أو صورة أو نتيجة فحص أو تقرير طبي.",
  ].filter(Boolean);
  const message = lines.join("\n");
  if (message.length > MAX_MESSAGE_LENGTH) throw new Error("manager_report_too_long");
  return message;
}

/**
 * Sends one manager-review message. No retry is attempted because a retry
 * after an ambiguous network failure could create a duplicate WhatsApp message.
 */
export async function sendRafiqManagerReport(
  report: RafiqManagerReport,
  env: RafiqKapsoManagerEnv,
  fetcher: typeof fetch = fetch,
): Promise<{ ok: true; messageId: string | null }> {
  if (env.RAFIQ_KAPSO_MANAGER_REPORTS_ENABLED !== "true") {
    throw new Error("manager_reports_disabled");
  }
  const apiKey = String(env.KAPSO_API_KEY ?? "").trim();
  const phoneNumberId = String(env.KAPSO_PHONE_NUMBER_ID ?? "").trim();
  if (!apiKey || !/^\d{8,24}$/.test(phoneNumberId)) {
    throw new Error("kapso_manager_report_configuration_incomplete");
  }

  const version = String(env.KAPSO_GRAPH_API_VERSION ?? DEFAULT_GRAPH_VERSION).trim();
  if (!/^v\d+\.\d+$/.test(version)) throw new Error("kapso_graph_version_invalid");

  const response = await fetcher(
    KAPSO_API_BASE + "/" + version + "/" + phoneNumberId + "/messages",
    {
      method: "POST",
      headers: {
        "X-API-Key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: RAFIQ_MANAGER_WHATSAPP,
        type: "text",
        text: { preview_url: false, body: buildRafiqManagerReportText(report) },
      }),
    },
  );

  if (!response.ok) throw new Error("kapso_manager_report_send_failed_" + response.status);
  const result = await response.json().catch(() => ({}));
  const messageId = typeof result?.messages?.[0]?.id === "string"
    ? result.messages[0].id
    : typeof result?.data?.messages?.[0]?.id === "string"
      ? result.data.messages[0].id
      : null;
  return { ok: true, messageId };
}
