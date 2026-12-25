const QUESTIONS = {
  full_name: "ما اسمك الكامل؟",
  age: "كم عمرك؟",
  area: "في أي منطقة تسكن؟",
  service_details: {
    laboratory: "ما أسماء الفحوصات المخبرية المطلوبة؟ اكتب أسماء الفحوصات فقط، ولا ترسل صوراً أو ملفات.",
    radiology: "ما نوع التصوير والمنطقة المطلوبة كما وردت في طلب الطبيب؟ اكتبها نصاً ولا ترسل صورة الوصفة.",
    physiotherapy: "ما نوع جلسات أو خدمة العلاج الفيزيائي التي تريدها؟ لا حاجة لإرسال تقرير طبي.",
    medical_equipment: "ما اسم الجهاز أو المعدة المطلوبة؟ وهل تريد الشراء أم الاستئجار؟"
  },
  selected_center: "أي مركز معتمد تختار من الخيارات المعروضة؟",
  contact_phone: "ما رقم الهاتف المناسب للتواصل معك؟"
};
const ATTACHMENT = /(?:image|photo|picture|document|file|audio|video) attached|صورة مرفقة|ملف مرفق|مرفق صورة|مرفق ملف/i;
const EMERGENCY = /طوارئ|اسعاف|إسعاف|اختناق|ضيق تنفس|نزيف شديد|فقدان وعي|جلطة|سكتة|ألم شديد في الصدر|emergency|chest pain|can't breathe|cannot breathe|unconscious|severe bleeding|stroke/i;

function clean(value) {
  return String(value ?? "").normalize("NFKC").replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/\s+/g, " ").trim().toLowerCase();
}
function specialtyOf(message) {
  const m = clean(message);
  if (/مختبر|مختبرات|مخبري|تحاليل|تحليل|فحص دم|laborator|blood test|lab test/.test(m)) return "laboratory";
  if (/اشعه|اشعة|تصوير|رنين|طبقي|ايكو|تخطيط قلب|تخطيط دماغ|radiolog|imaging|mri|ct scan|echo|ecg|eeg/.test(m)) return "radiology";
  if (/علاج فيزيائي|علاج طبيعي|فيزيو|علاج حركي|physio|physical therapy/.test(m)) return "physiotherapy";
  if (/معدات طبيه|معدات طبية|كرسي متحرك|سرير طبي|جهاز طبي|medical equipment|wheelchair|hospital bed/.test(m)) return "medical_equipment";
  return null;
}
function specialtyLabel(value) {
  return ({laboratory:"مختبرات",radiology:"تصوير طبي",physiotherapy:"علاج فيزيائي",medical_equipment:"معدات طبية"})[value] || value;
}
function requestedServiceItems(detail) {
  const value = clean(detail)
    .replace(/^(اريد|احتاج|بدي|i need|i want)\\s+/, "")
    .replace(/^(فحوصات|فحص|تحاليل|تحليل|الخدمة|نوع التصوير)\\s+/, "");
  return value.split(/[,،;\\n]+|\\s+(?:و|and)\\s+/).map(x =>
    x.replace(/^(فحص|تحليل)\\s+/, "").trim()
  ).filter(Boolean);
}
function serviceMatches(center, specialty, detail) {
  if (!Array.isArray(center.services)) return false;
  const items = requestedServiceItems(detail);
  if (!items.length) return false;
  return items.every(item => center.services.some(s => {
    if (typeof s === "string") return clean(s) === item || clean(s).includes(item) || item.includes(clean(s));
    if (!s || s.specialty !== specialty) return false;
    const name = clean(s.name || s.service_name);
    const aliases = Array.isArray(s.aliases) ? s.aliases.map(clean) : [];
    return name === item || name.includes(item) || item.includes(name) || aliases.includes(item);
  }));
}
function isCenterEligible(center, specialty, detail, nowIso) {
  if (!center || center.approved !== true || center.published !== true || center.active === false) return false;
  if (center.specialty && center.specialty !== specialty && !Array.isArray(center.specialties?.[specialty])) return false;
  if (!serviceMatches(center, specialty, detail)) return false;
  const offer = matchingOffer(center, specialty, detail);
  if (offer && (offer.approved !== true || offer.published !== true)) return false;
  if (offer?.valid_from && nowIso && new Date(offer.valid_from) > new Date(nowIso)) return false;
  if (offer?.valid_until && nowIso && new Date(offer.valid_until) < new Date(nowIso)) return false;
  return true;
}
function matchingOffer(center, specialty, detail) {
  const items = requestedServiceItems(detail);
  if (items.length !== 1) return null;
  const offers = Array.isArray(center.services) ? center.services : [];
  const needle = items[0];
  return offers.find(s => {
    if (typeof s !== "object" || !s || s.specialty !== specialty) return false;
    const name = clean(s.name || s.service_name);
    const aliases = Array.isArray(s.aliases) ? s.aliases.map(clean) : [];
    return name === needle || name.includes(needle) || needle.includes(name) || aliases.includes(needle);
  }) || null;
}
function visibleDiscount(center, specialty, detail, nowIso) {
  const offer = matchingOffer(center, specialty, detail);
  if (!offer || offer.approved !== true || offer.published !== true) return null;
  if (!nowIso) return null;
  if (offer.valid_from && new Date(offer.valid_from) > new Date(nowIso)) return null;
  if (offer.valid_until && new Date(offer.valid_until) < new Date(nowIso)) return null;
  return typeof offer.public_discount_label === "string" ? offer.public_discount_label : null;
}
function calculateInternalQuote(offer, nowIso) {
  if (!offer || offer.approved !== true || offer.published !== true || !nowIso) return {status:"missing_or_unverified"};
  if (offer.valid_from && new Date(offer.valid_from) > new Date(nowIso)) return {status:"not_yet_valid"};
  if (offer.valid_until && new Date(offer.valid_until) < new Date(nowIso)) return {status:"expired"};
  const base = Number(offer.base_price);
  if (!Number.isFinite(base) || base < 0 || !offer.currency) return {status:"base_price_missing"};
  let final = base;
  if (offer.discount_type === "fixed") {
    const amount = Number(offer.discount_value);
    if (!Number.isFinite(amount) || amount < 0) return {status:"invalid_discount"};
    final = Math.max(0, base - amount);
  } else if (offer.discount_type === "percentage") {
    const pct = Number(offer.discount_value);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return {status:"invalid_discount"};
    final = base * (1 - pct / 100);
  } else if (offer.discount_type && offer.discount_type !== "none") {
    return {status:"unknown_discount_type"};
  }
  return {status:"calculated_for_manager_review_only",base_price:base,discount_type:offer.discount_type || "none",
    discount_value:offer.discount_value ?? 0,currency:offer.currency,proposed_final_price:Number(final.toFixed(2))};
}
function response(session, extra = {}) {
  return {handled:true, session, ...extra};
}
function currentQuestion(session) {
  const q = QUESTIONS[session.current_field];
  return typeof q === "object" ? q[session.specialty] : q;
}
function managerReport(session, center, quote) {
  return {
    request_id: session.request_id || null,
    channel: session.channel,
    full_name: session.fields.full_name,
    age: session.fields.age,
    area: session.fields.area,
    contact_phone: session.fields.contact_phone || null,
    specialty: session.specialty,
    specialty_label: specialtyLabel(session.specialty),
    service_details: session.fields.service_details,
    selected_center: {id:center.id, name:center.name},
    pricing: quote,
    manager_decision_required: true,
    barcode_issuance_allowed: false,
    attachments_stored: false
  };
}
export function processPatientIntake(input = {}) {
  const message = typeof input.message === "string" ? input.message.trim() : "";
  const channel = input.channel === "telegram" ? "telegram" : "whatsapp";
  const nowIso = input.now_iso || null;
  const centers = Array.isArray(input.approved_centers) ? input.approved_centers : [];
  let session = input.session && typeof input.session === "object"
    ? structuredClone(input.session) : null;

  if (ATTACHMENT.test(message) || input.has_attachment === true) {
    return response(session, {reply:"من فضلك لا ترسل صوراً أو ملفات طبية أو مستندات. اكتب اسم الفحص أو نوع الخدمة نصاً فقط؛ لن نعالج المرفقات أو نحفظها.", action:"text_only_required"});
  }
  if (EMERGENCY.test(message)) {
    return response(session, {reply:"قد تكون هذه حالة طارئة. اتصل فوراً بالإسعاف 140 أو توجّه إلى أقرب قسم طوارئ. لا تنتظر الرد هنا.", action:"emergency_redirect", stop_intake:true});
  }

  if (!session || session.status === "idle" || session.status === "cancelled") {
    const specialty = specialtyOf(message);
    if (!specialty) return {handled:false, reason:"not_a_patient_service_intake"};
    session = {status:"collecting",channel,specialty,current_field:"full_name",fields:{},available_centers:[],request_id:input.request_id || null,processed_message_ids:[]};
    return response(session, {reply:QUESTIONS.full_name, action:"ask_next_field"});
  }

  if (session.status !== "collecting") return response(session, {reply:"طلبك قيد المراجعة أو أُغلق. لا تنشئ طلباً مكرراً؛ يرجى انتظار رد الإدارة.", action:"no_op"});
  if (!message) return response(session, {reply:currentQuestion(session), action:"repeat_current_question"});

  const messageId = input.message_id ? String(input.message_id) : null;
  if (messageId && session.processed_message_ids.includes(messageId)) {
    return response(session, {reply:"تم استلام هذه الرسالة سابقاً.", action:"duplicate_ignored"});
  }
  if (messageId) session.processed_message_ids = [...session.processed_message_ids.slice(-19), messageId];

  const field = session.current_field;
  if (field === "full_name") {
    if (message.length < 3 || message.length > 100) return response(session,{reply:"يرجى كتابة الاسم الكامل بوضوح.",action:"validation_retry"});
    session.fields.full_name = message;
    session.current_field = "age";
  } else if (field === "age") {
    const age = Number(message.replace(/[^0-9]/g,""));
    if (!Number.isInteger(age) || age < 1 || age > 120) return response(session,{reply:"يرجى إدخال العمر بالأرقام فقط.",action:"validation_retry"});
    session.fields.age = age;
    session.current_field = "area";
  } else if (field === "area") {
    if (message.length < 2 || message.length > 100) return response(session,{reply:"يرجى تحديد منطقة السكن.",action:"validation_retry"});
    session.fields.area = message;
    session.current_field = "service_details";
  } else if (field === "service_details") {
    if (message.length < 2 || message.length > 500) return response(session,{reply:"يرجى توضيح الخدمة المطلوبة باختصار.",action:"validation_retry"});
    session.fields.service_details = message;
    const eligible = centers.filter(c => isCenterEligible(c,session.specialty,message,nowIso));
    session.available_centers = eligible.map(c => ({id:String(c.id),name:String(c.name),discount_label:visibleDiscount(c,session.specialty,message,nowIso)}));
    session.current_field = "selected_center";
    if (!eligible.length) {
      return response(session,{reply:"لم تصلني حالياً قائمة مراكز معتمدة ومنشورة تطابق هذه الخدمة. لن أخمّن أسماء المراكز أو الخصومات. يمكن للإدارة مراجعة طلبك عند اكتمال بيانات المراكز.",action:"center_catalog_unavailable",needs_center_catalog:true,center_choices:[]});
    }
    const choices = eligible.map((c,i) => (i+1)+". "+c.name+(visibleDiscount(c,session.specialty,message,nowIso) ? " — "+visibleDiscount(c,session.specialty,message,nowIso) : "")).join("\n");
    return response(session,{reply:"هذه المراكز المعتمدة المتاحة للخدمة وفق البيانات المنشورة:\n"+choices+"\nاكتب رقم المركز الذي تختاره.",action:"choose_center",center_choices:session.available_centers});
  } else if (field === "selected_center") {
    if (!session.available_centers?.length) {
      const eligible = centers.filter(c => isCenterEligible(c,session.specialty,session.fields.service_details,nowIso));
      session.available_centers = eligible.map(c => ({id:String(c.id),name:String(c.name),discount_label:visibleDiscount(c,session.specialty,session.fields.service_details,nowIso)}));
      if (!eligible.length) return response(session,{reply:"لا توجد قائمة مراكز معتمدة مطابقة متاحة للتحقق من اختيارك. يرجى الانتظار حتى تُحدّث الإدارة دليل المراكز.",action:"center_catalog_unavailable",needs_center_catalog:true,center_choices:[]});
      const choices = eligible.map((c,i) => (i+1)+". "+c.name+(visibleDiscount(c,session.specialty,session.fields.service_details,nowIso) ? " — "+visibleDiscount(c,session.specialty,session.fields.service_details,nowIso) : "")).join("\\n");
      return response(session,{reply:"تحدّثت قائمة المراكز المعتمدة لهذه الخدمة:\\n"+choices+"\\nاكتب رقم المركز الذي تختاره.",action:"choose_center",center_choices:session.available_centers});
    }
    const index = Number(message);
    let selected = Number.isInteger(index) && index >= 1 ? session.available_centers[index-1] : null;
    if (!selected) selected = session.available_centers.find(c => clean(c.name) === clean(message));
    if (!selected) return response(session,{reply:"اختر رقماً من قائمة المراكز المعروضة أو اكتب اسم مركز وارد فيها.",action:"validation_retry"});
    session.fields.selected_center = selected;
    if (!input.customer_phone && !session.fields.contact_phone) {
      session.current_field = "contact_phone";
      return response(session,{reply:QUESTIONS.contact_phone,action:"ask_next_field"});
    }
  } else if (field === "contact_phone") {
    if (!/^\+?[0-9 ()-]{7,20}$/.test(message)) return response(session,{reply:"يرجى إدخال رقم هاتف صحيح للتواصل.",action:"validation_retry"});
    session.fields.contact_phone = message;
  }

  if (input.customer_phone && !session.fields.contact_phone) session.fields.contact_phone = String(input.customer_phone);
  if (!session.fields.selected_center) return response(session,{reply:currentQuestion(session),action:"ask_next_field"});

  const center = centers.find(c => String(c.id) === session.fields.selected_center.id);
  if (!center || !isCenterEligible(center,session.specialty,session.fields.service_details,nowIso)) {
    session.status = "needs_manager_center_verification";
    return response(session,{reply:"تعذّر التحقق من استمرار اعتماد المركز أو مطابقة الخدمة. لن أرسل سعراً أو رمزاً قبل مراجعة الإدارة.",action:"center_verification_blocked",manager_review_required:true});
  }
  const offer = matchingOffer(center,session.specialty,session.fields.service_details);
  const quote = requestedServiceItems(session.fields.service_details).length > 1\n    ? {status:"multiple_service_lines_require_manager_review"}\n    : calculateInternalQuote(offer,nowIso);
  session.status = "intake_complete";
  session.current_field = null;
  const report = managerReport(session,center,quote);
  const reportText = [
    "RAFIQ — طلب مريض للمراجعة",
    "الاسم: "+report.full_name,
    "العمر: "+report.age,
    "المنطقة: "+report.area,
    "الهاتف: "+(report.contact_phone || "غير متوفر"),
    "الاختصاص: "+report.specialty_label,
    "الخدمة المطلوبة: "+report.service_details,
    "المركز المختار: "+center.name+" ("+center.id+")",
    "السعر الأساسي: "+(quote.base_price ?? "غير متوفر"),
    "الخصم: "+(quote.discount_type ? quote.discount_type+" "+quote.discount_value : "غير متوفر/غير معتمد"),
    "السعر المقترح الداخلي: "+(quote.proposed_final_price ?? "يتطلب مراجعة المدير"),
    "العملة: "+(quote.currency || "غير محددة"),
    "القرار المطلوب: موافقة / تعديل / استكمال / رفض",
    "ملاحظة: لا يصدر السعر النهائي أو الباركود قبل موافقة المدير."
  ].join("\n");
  if (channel === "telegram") {
    const url = "https://wa.me/96181506299?text="+encodeURIComponent(reportText);
    return response(session,{reply:"اكتمل جمع المعلومات. اضغط الرابط لفتح واتساب RAFIQ، ثم اضغط إرسال بنفسك لإيصال الطلب إلى الإدارة:\n"+url,action:"customer_initiated_whatsapp_link",manager_report:report,automatic_forward:false,final_price_disclosed:false,barcode_issued:false});
  }
  return response(session,{reply:"وصل طلبك، وسيُرسل إلى الإدارة للمراجعة. يرجى الانتظار حتى يصلك الرد بعد مراجعة التفاصيل.",action:"manager_review_required",manager_report:report,manager_delivery_required:true,final_price_disclosed:false,barcode_issued:false});
}
