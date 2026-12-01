import { describe, expect, test } from "bun:test";
import { loadFunction } from "./harness";

const BASE = { SUPABASE_URL: "https://example.invalid", SUPABASE_SERVICE_ROLE_KEY: "svc-test-key-0000000000000000" };
const post = (body: any, headers: Record<string, string> = {}) =>
  new Request("https://f.invalid/", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

describe("RAFIQ information-only web agent", () => {
  test("answers directory questions without opening care requests or exposing unapproved offers", async () => {
    const f = loadFunction("rafiq-agent", BASE, async () => { throw new Error("no provider expected"); });
    const response = await f.handler(post({ message: "أين أجد المختبرات والخصومات؟" }));
    expect(response.status).toBe(200);
    const body: any = await response.json();
    expect(body.reply).toContain("https://rafiq-lebanon.pages.dev/");
    expect(body.escalated).toBe(false);
    expect(f.calls.some((call) => call.table === "whatsapp_pending_approvals")).toBe(false);
    const conversation = f.calls.find((call) => call.table === "rafiq_conversations" && call.op === "upsert");
    expect(conversation?.args[0]).toMatchObject({ escalation_state: "none", customer_phone: null });
  });

  test("12/24-hour care is an inquiry-only handoff with no diagnosis collection", async () => {
    const f = loadFunction("rafiq-agent", BASE, async () => { throw new Error("no provider expected"); });
    const response = await f.handler(post({ message: "هل يتوفر مرافق 24 ساعة؟" }));
    const body: any = await response.json();
    expect(response.status).toBe(200);
    expect(body.reply).toContain("نوع الخدمة");
    expect(body.reply).toContain("المنطقة");
    expect(body.reply).toContain("لا ترسل تشخيصًا");
    expect(body.handoff_url).toBe("https://wa.me/96181506299");
    expect(body.escalated).toBe(false);
    expect(f.calls.some((call) => call.table === "whatsapp_pending_approvals")).toBe(false);
  });

  test("financial and payment requests are refused without collecting bank or card details", async () => {
    const f = loadFunction("rafiq-agent", BASE, async () => { throw new Error("no provider expected"); });
    const response = await f.handler(post({ message: "هل يمكنكم تحويل الأموال أو استرداد الدفعة؟" }));
    const body: any = await response.json();
    expect(response.status).toBe(200);
    expect(body.reply).toContain("لا يقدم مساعد RAFIQ نصائح مالية");
    expect(body.reply).toContain("لا ينفذ مدفوعات");
    expect(body.reply).toContain("لا يطلب بيانات مصرفية");
    expect(body.handoff_url).toBe("https://wa.me/96181506299");
    expect(f.calls.some((call) => call.table === "whatsapp_pending_approvals")).toBe(false);
  });

  test("emergency messages direct users to local emergency care and do not create intake records", async () => {
    const f = loadFunction("rafiq-agent", BASE, async () => { throw new Error("no provider expected"); });
    const response = await f.handler(post({ message: "هناك ضيق تنفس شديد" }));
    const body: any = await response.json();
    expect(response.status).toBe(200);
    expect(body.reply).toContain("خدمات الطوارئ المحلية");
    expect(body.escalated).toBe(false);
    expect(f.calls.some((call) => call.table === "whatsapp_pending_approvals")).toBe(false);
  });
});

describe("public intake CORS origin allowlist", () => {
  for (const functionName of ["public-application-intake", "public-application-upload", "public-pwa-install"]) {
    test(`${functionName} permits only the configured Pages origin and known GitHub Pages origin`, async () => {
      const f = loadFunction(functionName, { ...BASE, RAFIQ_PUBLIC_SITE_URL: "https://rafiq-new.pages.dev/" }, async () => { throw new Error("no network expected"); });
      const accepted = await f.handler(new Request("https://f.invalid/", { method: "OPTIONS", headers: { Origin: "https://rafiq-new.pages.dev", "Access-Control-Request-Method": "POST" } }));
      expect(accepted.status).toBe(204);
      expect(accepted.headers.get("Access-Control-Allow-Origin")).toBe("https://rafiq-new.pages.dev");
      const known = await f.handler(new Request("https://f.invalid/", { method: "OPTIONS", headers: { Origin: "https://issaapplication-blip.github.io", "Access-Control-Request-Method": "POST" } }));
      expect(known.headers.get("Access-Control-Allow-Origin")).toBe("https://issaapplication-blip.github.io");
      const retired = await f.handler(new Request("https://f.invalid/", { method: "OPTIONS", headers: { Origin: "https://rafiq-o6qd.onrender.com", "Access-Control-Request-Method": "POST" } }));
      expect(retired.status).toBe(403);
      expect(retired.headers.get("Access-Control-Allow-Origin")).toBeNull();
      const unconfigured = await f.handler(new Request("https://f.invalid/", { method: "OPTIONS", headers: { Origin: "https://attacker.example", "Access-Control-Request-Method": "POST" } }));
      expect(unconfigured.status).toBe(403);
      expect(unconfigured.headers.get("Access-Control-Allow-Origin")).toBeNull();
    });
  }
});
