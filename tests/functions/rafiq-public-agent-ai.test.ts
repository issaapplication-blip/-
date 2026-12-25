import { expect, test } from "bun:test";
import { onRequestPost } from "../../functions/api/agent/chat";

const requestFor = (message: string) => new Request("https://rafiq-lebanon.pages.dev/api/agent/chat", {
  method: "POST",
  headers: {
    "content-type": "application/json",
    origin: "https://rafiq-lebanon.pages.dev",
  },
  body: JSON.stringify({ message }),
});

test("public assistant uses Workers AI only for safe, general RAFIQ questions", async () => {
  let calls = 0;
  const response = await onRequestPost({
    request: requestFor("ما الهدف من منصة RAFIQ؟"),
    env: {
      AI: {
        run: async (model, input) => {
          calls++;
          expect(model).toBe("@cf/meta/llama-3.1-8b-instruct-fp8-fast");
          expect(input).toHaveProperty("messages");
          return { response: "رفيق دليل معلومات للمراكز المعتمدة. https://untrusted.example" };
        },
      },
    },
  });
  const body = await response.json() as Record<string, unknown>;
  expect(response.status).toBe(200);
  expect(calls).toBe(1);
  expect(body.model).toBe("cloudflare-workers-ai");
  expect(body.reply).toBe("رفيق دليل معلومات للمراكز المعتمدة.");
});

test("public assistant blocks personal identifiers before any model call", async () => {
  for (const message of [
    "اسمي محمد، ما هدف منصة RAFIQ؟",
    "اتصلوا بي على +961 70 600 157",
    "راسلوني على test@example.com",
    "عمري 42 سنة، ما خدمات RAFIQ؟",
    "أنا محمد عيسى، ما هدف منصة RAFIQ؟",
    "I am John Smith. What is RAFIQ?",
    "I am 42 years old. What is RAFIQ?",
    "اتصلوا بي على +٩٦١ ٧٠ ٦٠٠ ١٥٧، ما خدمات RAFIQ؟",
    "اتصلوا بي على ۰۷۰۶۰۰۱۵۷، ما خدمات RAFIQ؟",
    "عمري ٤٢ سنة، ما خدمات RAFIQ؟",
    "هذه نتيجة تحاليل الدم الخاصة بي، ما رأيك؟",
    "أرفق صورة أشعة ونتيجة الفحص، هل هي طبيعية؟",
    "هذه وصفتي الطبية، ما الجرعة المناسبة؟",
  ]) {
    let calls = 0;
    const response = await onRequestPost({
      request: requestFor(message),
      env: { AI: { run: async () => { calls++; return { response: "must not run" }; } } },
    });
    const body = await response.json() as Record<string, unknown>;
    expect(response.status).toBe(200);
    expect(calls).toBe(0);
    expect(body.model).toBe("rafiq-privacy-guard");
  }
});

test("emergency and medical-advice questions never reach Workers AI", async () => {
  for (const message of ["ألم صدر شديد", "ما جرعة الدواء؟"]) {
    let calls = 0;
    const response = await onRequestPost({
      request: requestFor(message),
      env: { AI: { run: async () => { calls++; return { response: "must not run" }; } } },
    });
    const body = await response.json() as Record<string, unknown>;
    expect(response.status).toBe(200);
    expect(calls).toBe(0);
    expect(body.model).toBe("rafiq-guided-free");
  }
});

test("public assistant keeps deterministic fallback when Workers AI is not configured or fails", async () => {
  const response = await onRequestPost({ request: requestFor("ما الهدف من منصة RAFIQ؟") });
  const body = await response.json() as Record<string, unknown>;
  expect(body.model).toBe("rafiq-guided-free");

  const failed = await onRequestPost({
    request: requestFor("ما الهدف من منصة RAFIQ؟"),
    env: { AI: { run: async () => { throw new Error("offline"); } } },
  });
  const failedBody = await failed.json() as Record<string, unknown>;
  expect(failedBody.model).toBe("rafiq-guided-free");
  expect(failedBody.reply).toBeTruthy();
});

test("public assistant rejects unsupported AI claims and uses the guided fallback", async () => {
  const response = await onRequestPost({
    request: requestFor("ما الذي يميز RAFIQ عن محركات البحث العامة؟"),
    env: { AI: { run: async () => ({ response: "تتضمن المنصة تقييمات المستخدمين وضمان التوفر." }) } },
  });
  const body = await response.json() as Record<string, unknown>;
  expect(response.status).toBe(200);
  expect(body.model).toBe("rafiq-guided-free");
  expect(body.reply).toBeTruthy();
});
