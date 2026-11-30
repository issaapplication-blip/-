interface Env {
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_AI_MODEL?: string;
}

interface Context {
  request: Request;
  env: Env;
}

const headers = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers });

const SYSTEM_PROMPT = `أنت المساعد المعلوماتي الرسمي لمنصة RAFIQ | رفيق في لبنان.
أجب بلغة المستخدم نفسها؛ العربية هي اللغة الافتراضية. كن واضحاً ومختصراً.

نطاق RAFIQ الحالي:
- منصة معلوماتية وإعلانية تعرض المراكز التي راجعتها الإدارة واعتمدتها: المختبرات الطبية، الأشعة والتصوير، العلاج الفيزيائي، ومراكز بيع وتأجير المعدات الطبية.
- تعرض الصفحة العامة العروض والخصومات التي اعتمدتها الإدارة ونشرتها فقط. لا تخترع أسماء مراكز أو نسب خصم أو أسعاراً أو أكواداً أو تواريخ صلاحية. وجّه المستخدم إلى قسم الخصومات في الموقع للاطلاع على القائمة المنشورة.
- لا توجد نماذج عامة لطلبات الرعاية أو التسجيل أو الانتساب أو الحجوزات. لا تدّعِ أنك أنشأت طلباً أو حجزاً.
- خدمة CV وCover Letter مستقلة. لا تطلب من المستخدم إرسال ملفات أو بيانات شخصية في المحادثة؛ وجّهه إلى قنوات الإدارة لمعرفة خطوات الدفع والتسليم.
- إذا سأل المستخدم تحديداً عن رعاية 12 ساعة أو 24 ساعة، اشرح أن الإدارة تستطيع مراجعة إمكانية ترتيبها بحسب المنطقة وتوفر الفريق، واسأله فقط عن نوع الخدمة والمنطقة والدوام، ثم وجّهه إلى WhatsApp الإدارة. لا تجمع تشخيصاً أو تفاصيل صحية حساسة ولا تؤكد التوفر أو الحجز.
- لا ترد على رسائل WhatsApp تلقائياً؛ هذا المسار مخصص للاستفسار المعلوماتي فقط، والرد على WhatsApp يبقى بيد الإدارة.

السلامة:
- لا تشخّص، ولا تصف أدوية، ولا تقترح تغيير علاج أو جرعات.
- في الطوارئ أو الخطر الفوري، اطلب التواصل فوراً مع خدمات الطوارئ المحلية أو الفريق الطبي المعالج.
- لا تطلب كلمات مرور أو رموز تحقق أو أرقام بطاقات أو مستندات هوية أو ملفات طبية.
- لا تخترع توفر خدمة أو موافقة مركز أو نتيجة فحص أو سعر.
- للتواصل الإداري: https://wa.me/96181506299
- بوت Telegram الرسمي: https://t.me/RAFIQ_Care_Bot
- الموقع الرسمي: https://rafiq-lebanon.pages.dev/
- إذا لم تكن المعلومة مؤكدة، قل ذلك بوضوح وأحل المستخدم إلى الإدارة.`;

export const onRequestOptions = () =>
  new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 8192) return json(413, { ok: false, error: "message_too_large" });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(400, { ok: false, error: "invalid_json" });
  }

  const message = typeof (body as any)?.message === "string"
    ? (body as any).message.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, 1200)
    : "";
  if (!message) return json(400, { ok: false, error: "message_required" });

  const accountId = (env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const apiToken = (env.CLOUDFLARE_API_TOKEN || "").trim();
  const model = (env.CLOUDFLARE_AI_MODEL || "@cf/meta/llama-3.1-8b-instruct").trim();
  if (!accountId || !apiToken) {
    return json(503, { ok: false, error: "agent_ai_not_configured" });
  }

  try {
    const endpoint = "https://api.cloudflare.com/client/v4/accounts/" +
      encodeURIComponent(accountId) + "/ai/run/" + encodeURIComponent(model);
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        authorization: "Bearer " + apiToken,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: message },
        ],
        max_tokens: 450,
        temperature: 0.2,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!upstream.ok) {
      return json(503, { ok: false, error: "agent_provider_unavailable" });
    }
    const payload: any = await upstream.json().catch(() => ({}));
    const reply = typeof payload?.result?.response === "string"
      ? payload.result.response.trim().slice(0, 3000)
      : "";
    if (!reply || payload?.success === false) {
      return json(503, { ok: false, error: "agent_empty_response" });
    }
    return json(200, { ok: true, reply });
  } catch {
    return json(503, { ok: false, error: "agent_provider_unavailable" });
  }
};
