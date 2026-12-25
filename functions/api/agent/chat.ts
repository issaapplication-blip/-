interface PagesEnv {
  AI?: {
    run(model: string, input: Record<string, unknown>): Promise<unknown>;
  };
}
interface PagesContext { request: Request; env?: PagesEnv; }

const MAX_BODY_BYTES = 4096;
const MAX_MESSAGE_CHARS = 400;
const ALLOWED_PAGE_HOST = "rafiq-lebanon.pages.dev";
const WORKERS_AI_MODEL = "@cf/meta/llama-3.1-8b-instruct-fp8-fast";

const json = (status: number, body: Record<string, unknown>, origin?: string): Response => {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "vary": "Origin",
  });
  if (origin) headers.set("access-control-allow-origin", origin);
  return new Response(JSON.stringify(body), { status, headers });
};

const trustedOrigin = (value: string | null): string | null | false => {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== "https:") return false;
    if (host !== ALLOWED_PAGE_HOST && !host.endsWith("." + ALLOWED_PAGE_HOST)) return false;
    return parsed.origin;
  } catch {
    return false;
  }
};

const emergencyPattern = /(?:طوارئ|طارئ|ضيق\s*نفس\s*شديد|صعوبة\s*تنفس|ألم\s*صدر|وجع\s*صدر|نزيف\s*شديد|فقدان\s*الوعي|إغماء|تشنج|اختناق|سكتة|emergency|severe\s+breathing|chest\s+pain|unconscious|stroke)/i;
const medicalAdvicePattern = /(?:دواء|جرعة|تشخيص|أعراض|علاج\s+مرض|medicine|medication|dosage|diagnos|symptom|نتيجة\s*(?:ال)?فحص|تحليل\s*(?:ال)?نتيجة|prescription|test\s+result)/i;
const privateDataPattern = /(?:اسمي|الاسم\s*(?:الكامل)?|عمري|تاريخ\s*الميلاد|عنواني|رقم\s*(?:هاتفي|الهاتف)|هاتف|بريدي\s*الإلكتروني|(?:^|\s)(?:أنا|i\s+am|i'm)\s+|my\s+name|my\s+age|date\s+of\s+birth|my\s+address|phone\s+number|email\s+me|patient\s+(?:name|record)|medical\s+history|my\s+prescription|attached\s+file|روشتة|روشتتي|وصفتي|وصفة\s*طبية|(?:نتيجة|نتائج)\s*(?:ال)?(?:تحاليل|تحليل|فحوصات|فحص|أشعة|تصوير)|تقرير\s*(?:طبي|أشعة|فحص)|صورة\s*(?:أشعة|طبية)|ملف\s*طبي|lab\s+results|medical\s+report|radiology\s+report|scan\s+result|\b\d{1,3}\s*(?:سنة|سنوات|years?\s+old)\b)/i;
const phonePattern = /(?:\+?961[\s().-]*0?[\s().-]*[1-9](?:[\s().-]*\d){6,7}|\b(?:\+?\d[\d\s().-]{7,}\d)\b)/;
const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const normalizeDigits = (value: string): string => value.replace(/[٠-٩۰-۹]/g, (digit) => {
  const code = digit.charCodeAt(0);
  return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
});

type Reply = { reply: string; url?: string; label?: string };

const answer = (message: string): Reply | null => {
  if (emergencyPattern.test(message)) {
    return { reply: "🚨 إذا كان هناك خطر فوري أو أعراض شديدة، اتصلوا بالطوارئ المحلية أو توجّهوا إلى أقرب قسم طوارئ فورًا. لا تنتظروا رد رفيق." };
  }
  if (medicalAdvicePattern.test(message)) {
    return { reply: "لا يستطيع مساعد رفيق تشخيص الحالات أو تفسير الأعراض أو نتائج الفحوصات تشخيصيًا أو تحديد جرعات الأدوية. استشر الطبيب المعالج ولا تغيّر أي دواء أو جرعة دون تعليمات طبية." };
  }
  if (/(?:cv|resume|سيرة|cover|خطاب|رسالة تقديم|ats)/i.test(message)) {
    return { reply: "عرض RAFIQ الدولي: 3 نسخ CV بالعربية والإنجليزية والفرنسية، مع Cover Letter باللغة الإنجليزية. جميع الملفات بصيغتي PDF وWord. السعر الخاص لفترة محدودة 35$. نسخة CV الفرنسية (قيمتها 20$) مشمولة دون تكلفة إضافية. يمكن إضافة Cover Letter باللغة الفرنسية مقابل 7$ بدلاً من 16$ (الإجمالي 42$). نخصص بنية السيرة الذاتية حسب بلد الوظيفة: لبنان، الخليج، بريطانيا، الولايات المتحدة، كندا، أستراليا ودول أوروبا. نحسن قابلية قراءة ATS ولا نضمن اجتياز أنظمة الفرز أو الحصول على وظيفة. استخدم صفحة الخدمة لمعرفة التفاصيل وبدء الطلب.", url: "/caregivers.html#cv-service", label: "عرض RAFIQ الدولي للسير الذاتية" };
  }
  if (/(?:خصم|كود|رمز|تخفيض|discount|coupon)/i.test(message)) {
    return { reply: "لا توجد نسبة خصم موحدة. تراجع الإدارة نوع الفحص أو التصوير والسعر الفعلي لدى المركز، ثم تقرر إن كان الخصم متاحًا وتحدد قيمته وشروطه. لا يصدر كود قبل الموافقة ويكون صالحًا لاستخدام واحد.", url: "https://t.me/RAFIQ_Care_Bot", label: "التواصل عبر بوت RAFIQ" };
  }
  if (/(?:مختبر|تحاليل|laborator)/i.test(message)) {
    return { reply: "دليل RAFIQ يشمل المختبرات الطبية التي راجعت الإدارة بياناتها واعتمدتها. يرجى مراجعة المراكز المنشورة حسب المنطقة؛ لا نؤكد التوفر أو الأسعار قبل التحقق المباشر.", url: "/laboratories.html", label: "دليل المختبرات الطبية" };
  }
  if (/(?:أشعة|اشعه|تصوير|رنين|طبقي|radiolog|imaging)/i.test(message)) {
    return { reply: "دليل RAFIQ يشمل مراكز الأشعة والتصوير الطبي بعد مراجعة بياناتها واعتمادها. تواصل مباشرةً مع المركز للتحقق من الخدمة والسعر والموعد.", url: "/radiology.html", label: "دليل الأشعة والتصوير" };
  }
  if (/(?:علاج\s*فيزيائي|علاج\s*طبيعي|فيزيو|physio)/i.test(message)) {
    return { reply: "دليل RAFIQ يشمل مراكز العلاج الفيزيائي المعتمدة. المنصة دليل معلوماتي ولا تقدم جلسات علاجية مباشرة أو تقييمًا طبيًا.", url: "/physiotherapy.html", label: "دليل العلاج الفيزيائي" };
  }
  if (/(?:معدات|كرسي|سرير\s*طبي|جهاز\s*طبي|تأجير|بيع|equipment|rental)/i.test(message)) {
    return { reply: "دليل RAFIQ يشمل مراكز بيع وتأجير المعدات الطبية بعد اعتماد بياناتها. تحقق من التوفر والسعر وشروط التأجير مباشرةً مع المركز.", url: "/medical-equipment.html", label: "دليل المعدات الطبية" };
  }
  if (/(?:منطقة|مناطق|طرابلس|بيروت|ضنية|الضنية|زغرتا|الكورة|البترون|لبنان|area|region)/i.test(message)) {
    return { reply: "مناطق دليل RAFIQ تشمل طرابلس، الضنية، زغرتا، الكورة، البترون، بيروت، ومناطق أخرى بحسب المراكز التي تعتمدها الإدارة. التغطية الفعلية تعتمد على القوائم المنشورة.", url: "/regions.html", label: "مناطق الدليل" };
  }
  if (/(?:رعاية منزلية|مقدم رعاية|ممرض|تمريض منزلي|مريض|مسن|caregiver|home care|nurse)/i.test(message)) {
    return { reply: "لا يستقبل RAFIQ حاليًا طلبات رعاية منزلية أو تمريض أو حجز خدمات، ولا يوفر مقدمي رعاية مباشرة. المنصة مخصصة لدليل المراكز الطبية المعتمدة وخدمة CV وCover Letter.", url: "/services.html", label: "دليل المراكز والخدمات" };
  }
  if (/(?:تقديم|انتساب|توظيف|تسجيل|انضمام|apply|register)/i.test(message)) {
    return { reply: "لا يستقبل RAFIQ طلبات انتساب أو توظيف أو تسجيل أفراد أو مراكز عبر المساعد. يمكنك تصفح دليل المراكز أو التواصل مع الإدارة للاستفسار.", url: "/services.html", label: "دليل الخدمات" };
  }
  if (/(?:خدمات|مختبرات|أشعة|تصوير|معدات|مراكز|دليل|services)/i.test(message)) {
    return { reply: "دليل رفيق يشمل المختبرات الطبية، ومراكز الأشعة والتصوير، والعلاج الفيزيائي، وبيع وتأجير المعدات الطبية. تُعرض المراكز بعد مراجعة الإدارة.", url: "/services.html", label: "فتح دليل الخدمات" };
  }
  if (/(?:مرحبا|أهلا|اهلا|السلام عليكم|hello|hi)/i.test(message)) {
    return { reply: "أهلًا وسهلًا بكم في RAFIQ 🌿 يمكنني إرشادكم إلى دليل المراكز الطبية أو خدمة CV وCover Letter. كيف أستطيع مساعدتكم؟", url: "/services.html", label: "دليل الخدمات" };
  }
  return null;
};

const isPublicDirectoryQuestion = (message: string): boolean =>
  /(?:rafiq|رفيق|خدمات|دليل|مركز|مراكز|مختبر|تحاليل|أشعة|تصوير|علاج\s*فيزيائي|معدات|مناطق|تغطية|لبنان|laborator|imaging|radiolog|physio|medical\s+equipment|directory|service|region|coverage|centre|laboratoire|imagerie|kinésithérapie|matériel)/i.test(message);

const privacyFallback = "لحماية الخصوصية، لا ترسل اسمك أو رقم هاتفك أو عنوانك أو عمرك أو وصفة/نتيجة طبية إلى مساعد الموقع. يمكنني إرشادك إلى دليل الخدمات العامة فقط؛ ولأي طلب يحتاج بيانات شخصية، تواصل مع الإدارة عبر القنوات الرسمية.";
const unsupportedClaimPattern = /(?:تقييمات?|نجوم|مراجعات المستخدمين|ضمان|مضمون|متاح(?:ة)? الآن|متوفر(?:ة)? الآن|user reviews|ratings?|stars|guaranteed|real[-\\s]?time availability)/i;

const generatePublicReply = async (env: PagesEnv | undefined, message: string): Promise<string | null> => {
  if (!env?.AI || !isPublicDirectoryQuestion(message)) return null;
  try {
    const result = await env.AI.run(WORKERS_AI_MODEL, {
      messages: [
        {
          role: "system",
          content: "You are the RAFIQ public directory assistant in Lebanon. Answer ONLY with these facts: RAFIQ is an informational directory for medical centers in four categories: medical laboratories, radiology and imaging, physiotherapy, and medical equipment. Management reviews center information before publication. RAFIQ does not provide medical care, diagnosis, appointments, booking, or price confirmation. Do NOT mention user reviews, ratings, stars, quality scores, guarantees, accuracy guarantees, real-time availability, or any other feature not explicitly listed above. Do not invent facts. If the user asks for anything beyond these facts, reply exactly: يرجى مراجعة إدارة RAFIQ للتحقق من هذه المعلومة. Answer in the user's language, in one or two short sentences."
        },
        { role: "user", content: message }
      ],
      max_tokens: 140,
      temperature: 0
    }) as { response?: unknown };
    const text = typeof result?.response === "string" ? result.response.trim() : "";
    if (!text || unsupportedClaimPattern.test(text)) return null;
    return text.replace(/https?:\/\/\S+/gi, "").slice(0, 1400).trim() || null;
  } catch {
    return null;
  }
};

export const onRequestOptions = ({ request }: PagesContext): Response => {
  const origin = trustedOrigin(request.headers.get("origin"));
  if (origin === false) return json(403, { ok: false, error: "origin_not_allowed" });
  const headers = new Headers({
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "Content-Type",
    "access-control-max-age": "600",
    "cache-control": "no-store",
    "vary": "Origin",
  });
  if (origin) headers.set("access-control-allow-origin", origin);
  return new Response(null, { status: 204, headers });
};

export const onRequestPost = async ({ request, env }: PagesContext): Promise<Response> => {
  const origin = trustedOrigin(request.headers.get("origin"));
  if (origin === false) return json(403, { ok: false, error: "origin_not_allowed" });
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json(415, { ok: false, error: "application_json_required" }, origin ?? undefined);
  }
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_BODY_BYTES) return json(413, { ok: false, error: "payload_too_large" }, origin ?? undefined);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: "payload_too_large" }, origin ?? undefined);
  }
  let payload: unknown;
  try { payload = JSON.parse(raw); } catch {
    return json(400, { ok: false, error: "invalid_json" }, origin ?? undefined);
  }
  const message = payload && typeof payload === "object" && "message" in payload && typeof (payload as {message?:unknown}).message === "string"
    ? (payload as {message:string}).message.trim()
    : "";
  if (!message || message.length > MAX_MESSAGE_CHARS) {
    return json(400, { ok: false, error: "invalid_message", maxLength: MAX_MESSAGE_CHARS }, origin ?? undefined);
  }
  const privacyCheckMessage = normalizeDigits(message);
  if (phonePattern.test(privacyCheckMessage) || emailPattern.test(privacyCheckMessage) || privateDataPattern.test(privacyCheckMessage)) {
    return json(200, { ok: true, reply: privacyFallback, model: "rafiq-privacy-guard" }, origin ?? undefined);
  }
  const deterministic = answer(message);
  if (deterministic) return json(200, { ok: true, ...deterministic, model: "rafiq-guided-free" }, origin ?? undefined);
  const aiReply = await generatePublicReply(env, message);
  if (aiReply) return json(200, { ok: true, reply: aiReply, model: "cloudflare-workers-ai" }, origin ?? undefined);
  return json(200, {
    ok: true,
    reply: "يمكنني إرشادك إلى دليل المراكز الطبية المعتمدة أو خدمة CV وCover Letter. للاستفسارات الإدارية أو التحقق من معلومة، تواصل مع إدارة RAFIQ عبر واتساب.",
    url: "https://wa.me/96181506299",
    label: "WhatsApp إدارة RAFIQ",
    model: "rafiq-guided-free"
  }, origin ?? undefined);
};
