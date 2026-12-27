import { describe, expect, test } from "bun:test";
import {
  RAFIQ_MANAGER_WHATSAPP,
  buildRafiqManagerReportText,
  sendRafiqManagerReport,
  type RafiqManagerReport,
} from "../../src/rafiq-manager-whatsapp";

const report: RafiqManagerReport = {
  requestReference: "RFQ-TEST-01",
  patientName: "مستخدم تجريبي",
  patientPhone: "+96170123456",
  age: 42,
  district: "طرابلس",
  serviceCategory: "laboratory",
  requestedServices: ["CBC", "HbA1c"],
  prescriptionMentioned: true,
};

describe("RAFIQ isolated Kapso manager report", () => {
  test("uses the fixed manager destination and includes review details", () => {
    const message = buildRafiqManagerReportText(report);
    expect(RAFIQ_MANAGER_WHATSAPP).toBe("96170600157");
    expect(message).toContain("طرابلس");
    expect(message).toContain("CBC");
    expect(message).toContain("HbA1c");
    expect(message).toContain("لا ترسل سعراً أو خصماً أو QR");
  });

  test("does not include or forward prescription images or medical files", () => {
    const message = buildRafiqManagerReportText(report);
    expect(message).toContain("لا توجد صورة مرفقة");
    expect(message).toContain("لم تُرفق أو تُنقل أي وصفة");
    expect(message).not.toContain("data:");
    expect(message).not.toContain("https://");
  });

  test("fails closed while the manager-report feature flag is disabled", async () => {
    await expect(sendRafiqManagerReport(report, {
      RAFIQ_KAPSO_MANAGER_REPORTS_ENABLED: "false",
      KAPSO_API_KEY: "test-key",
      KAPSO_PHONE_NUMBER_ID: "1324609540731383",
    }, fetch)).rejects.toThrow("manager_reports_disabled");
  });

  test("sends exactly once to the fixed manager number through Kapso", async () => {
    let calls = 0;
    let sentBody: any;
    const fetcher: typeof fetch = async (input, init) => {
      calls += 1;
      expect(String(input)).toBe(
        "https://api.kapso.ai/meta/whatsapp/v24.0/1324609540731383/messages",
      );
      expect(new Headers(init?.headers).get("X-API-Key")).toBe("test-key");
      sentBody = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ messages: [{ id: "wamid.test" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const result = await sendRafiqManagerReport(report, {
      RAFIQ_KAPSO_MANAGER_REPORTS_ENABLED: "true",
      KAPSO_API_KEY: "test-key",
      KAPSO_PHONE_NUMBER_ID: "1324609540731383",
    }, fetcher);

    expect(calls).toBe(1);
    expect(sentBody.to).toBe("96170600157");
    expect(sentBody.text.body).toContain("CBC");
    expect(result).toEqual({ ok: true, messageId: "wamid.test" });
  });

  test("rejects invalid phone numbers and missing request details", () => {
    expect(() => buildRafiqManagerReportText({
      ...report,
      patientPhone: "not-a-phone",
    })).toThrow("manager_report_invalid_fields");
    expect(() => buildRafiqManagerReportText({
      ...report,
      requestedServices: [],
    })).toThrow("manager_report_invalid_fields");
  });

  test("does not retry an ambiguous failed send", async () => {
    let calls = 0;
    const fetcher: typeof fetch = async () => {
      calls += 1;
      return new Response("{}", { status: 503 });
    };
    await expect(sendRafiqManagerReport(report, {
      RAFIQ_KAPSO_MANAGER_REPORTS_ENABLED: "true",
      KAPSO_API_KEY: "test-key",
      KAPSO_PHONE_NUMBER_ID: "1324609540731383",
    }, fetcher)).rejects.toThrow("kapso_manager_report_send_failed_503");
    expect(calls).toBe(1);
  });
});
