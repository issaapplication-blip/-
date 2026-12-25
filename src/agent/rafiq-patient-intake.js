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
const LOCALIZED_QUESTIONS = {
  en: {
    full_name:"What is your full name?", age:"How old are you?", area:"Which area do you live in?",
    service_details:{
      laboratory:"Which laboratory tests do you need? Please type the test names only; do not send images or files.",
      radiology:"Which imaging examination and body area did the clinician request? Type the wording; do not send a prescription image.",
      physiotherapy:"What type of physiotherapy or rehabilitation service are you looking for? You do not need to send medical reports.",
      medical_equipment:"Which medical device or equipment do you need? Do you want to buy or rent it?"
    },
    selected_center:"Which approved center would you like to choose from the list?",
    contact_phone:"What phone number can we use to contact you?"
  },
  fr: {
    full_name:"Quel est votre nom complet ?", age:"Quel âge avez-vous ?", area:"Dans quelle région habitez-vous ?",
    service_details:{
      laboratory:"Quels examens de laboratoire souhaitez-vous effectuer ? Saisissez uniquement leurs noms ; n’envoyez ni images ni fichiers.",
      radiology:"Quel examen d’imagerie et quelle région du corps le médecin a-t-il demandés ? Saisissez le libellé ; n’envoyez pas de photo de l’ordonnance.",
      physiotherapy:"Quel type de séance de kinésithérapie ou de rééducation recherchez-vous ? Il n’est pas nécessaire d’envoyer un dossier médical.",
      medical_equipment:"Quel appareil ou matériel médical recherchez-vous ? Souhaitez-vous l’acheter ou le louer ?"
    },
    selected_center:"Quel centre agréé choisissez-vous dans la liste ?",
    contact_phone:"Quel numéro de téléphone pouvons-nous utiliser pour vous contacter ?"
  }
};
const REPLIES = {
  en: {
    attachment:"Please do not send medical images, prescriptions, reports, or files. Type the examination or service name only. Attachments are not processed or stored.",
    emergency:"This may be an emergency. Call emergency medical services at 140 in Lebanon or go to the nearest emergency department now. Do not wait for a reply here.",
    closed:"Your request is under review or has been closed. Please do not create a duplicate request; wait for the administration's response.",
    full_name_invalid:"Please enter your full name clearly.",
    age_invalid:"Please enter your age using digits only.",
    area_invalid:"Please specify your area of residence.",
    details_invalid:"Please briefly describe the service you need.",
    no_centers:"No approved and published centers matching this service are currently available in the directory. I will not guess provider names or discounts. The administration can review the request once center information is available.",
    choose_center:"These approved centers are listed for this service:",
    choose_prompt:"\nEnter the number of the center you choose.",
    choose_updated:"The approved center list for this service has been updated:",
    choose_updated_prompt:"\nEnter the number of the center you choose.",
    center_unavailable:"There is no verified approved-center list available to validate your choice. Please wait until the administration updates the directory.",
    choose_invalid:"Choose a number from the displayed center list or type the name of a center shown there.",
    phone_invalid:"Please enter a valid contact phone number.",
    center_changed:"We could not verify that the center is still approved or that the service still matches. No price or barcode will be sent before administrative review.",
    acknowledgment:"Your request has been received and will be sent to the administration for review. Please wait for a response after the details have been checked.",
    manager:"The request requires administrative review before a final price or barcode can be issued.",
    medical_interpretation:"I cannot interpret prescriptions or diagnose medical conditions. Type the examination or service exactly as provided by your clinician, and I can help route the request."
  },
  fr: {
    attachment:"Veuillez ne pas envoyer d’images médicales, d’ordonnances, de comptes rendus ni de fichiers. Saisissez uniquement le nom de l’examen ou du service. Les pièces jointes ne sont ni traitées ni conservées.",
    emergency:"Il peut s’agir d’une urgence. Appelez immédiatement les services d’urgence médicale au 140 au Liban ou rendez-vous au service d’urgence le plus proche. N’attendez pas une réponse ici.",
    closed:"Votre demande est en cours d’examen ou a été clôturée. Ne créez pas de demande en double ; veuillez attendre la réponse de l’administration.",
    full_name_invalid:"Veuillez saisir clairement votre nom complet.",
    age_invalid:"Veuillez saisir votre âge en chiffres uniquement.",
    area_invalid:"Veuillez préciser votre région de résidence.",
    details_invalid:"Veuillez décrire brièvement le service souhaité.",
    no_centers:"Aucun centre agréé et publié correspondant à ce service n’est actuellement disponible dans l’annuaire. Je ne vais pas inventer de noms de centres ni de réductions. L’administration pourra examiner la demande lorsque les informations des centres seront disponibles.",
    choose_center:"Voici les centres agréés répertoriés pour ce service :",
    choose_prompt:"\nSaisissez le numéro du centre choisi.",
    choose_updated:"La liste des centres agréés pour ce service a été mise à jour :",
    choose_updated_prompt:"\nSaisissez le numéro du centre choisi.",
    center_unavailable:"Aucune liste vérifiée de centres agréés n’est disponible pour valider votre choix. Veuillez attendre la mise à jour de l’annuaire par l’administration.",
    choose_invalid:"Choisissez un numéro dans la liste affichée ou saisissez le nom d’un centre qui y figure.",
    phone_invalid:"Veuillez saisir un numéro de téléphone valide.",
    center_changed:"Nous n’avons pas pu vérifier que le centre est toujours agréé ou que le service correspond toujours. Aucun prix ni code-barres ne sera envoyé avant l’examen administratif.",
    acknowledgment:"Votre demande a été reçue et sera transmise à l’administration pour examen. Veuillez attendre une réponse après vérification des informations.",
    manager:"La demande doit être examinée par l’administration avant l’émission d’un prix définitif ou d’un code-barres.",
    medical_interpretation:"Je ne peux pas interpréter une ordonnance ni établir un diagnostic. Saisissez le nom de l’examen ou du service exactement comme indiqué par votre médecin afin que je puisse orienter votre demande."
  }
};
function normalizeLanguage(value) {
  const v = String(value || "").toLowerCase().split(/[-_]/)[0];
  return ["en","fr","ar"].includes(v) ? v : null;
}
function detectLanguage(message) {
  const m = String(message || "").toLowerCase();
  if (/[\u0600-\u06ff]/.test(m)) return "ar";
  if (/[àâçéèêëîïôûùüÿœæ]/i.test(m) || /\b(je|j'ai|nous|vous|voudrais|cherche|besoin|bonjour|merci|une|des|les|du|de la|prise de sang|examen|laboratoire|scanner|échographie|radiographie|kinésithérapie|matériel médical|fauteuil roulant|ordonnance|bilan)\b/i.test(m)) return "fr";
  return "en";
}
function questionFor(field, language, specialty) {
  const q = LOCALIZED_QUESTIONS[language];
  if (!q) return typeof QUESTIONS[field] === "object" ? QUESTIONS[field][specialty] : QUESTIONS[field];
  return typeof q[field] === "object" ? q[field][specialty] : q[field];
}
function localizeReply(reply, language) {
  const dict = REPLIES[language];
  if (!dict || typeof reply !== "string") return reply;
  const exact = {
    "من فضلك لا ترسل صوراً أو ملفات طبية أو مستندات. اكتب اسم الفحص أو نوع الخدمة نصاً فقط؛ لن نعالج المرفقات أو نحفظها.":"attachment",
    "قد تكون هذه حالة طارئة. اتصل فوراً بالإسعاف 140 أو توجّه إلى أقرب قسم طوارئ. لا تنتظر الرد هنا.":"emergency",
    "طلبك قيد المراجعة أو أُغلق. لا تنشئ طلباً مكرراً؛ يرجى انتظار رد الإدارة.":"closed",
    "يرجى كتابة الاسم الكامل بوضوح.":"full_name_invalid",
    "يرجى إدخال العمر بالأرقام فقط.":"age_invalid",
    "يرجى تحديد منطقة السكن.":"area_invalid",
    "يرجى توضيح الخدمة المطلوبة باختصار.":"details_invalid",
    "لم تصلني حالياً قائمة مراكز معتمدة ومنشورة تطابق هذه الخدمة. لن أخمّن أسماء المراكز أو الخصومات. يمكن للإدارة مراجعة طلبك عند اكتمال بيانات المراكز.":"no_centers",
    "لا توجد قائمة مراكز معتمدة مطابقة متاحة للتحقق من اختيارك. يرجى الانتظار حتى تُحدّث الإدارة دليل المراكز.":"center_unavailable",
    "اختر رقماً من قائمة المراكز المعروضة أو اكتب اسم مركز وارد فيها.":"choose_invalid",
    "يرجى إدخال رقم هاتف صحيح للتواصل.":"phone_invalid",
    "تعذّر التحقق من استمرار اعتماد المركز أو مطابقة الخدمة. لن أرسل سعراً أو رمزاً قبل مراجعة الإدارة.":"center_changed",
    "وصل طلبك، وسيُرسل إلى الإدارة للمراجعة. يرجى الانتظار حتى يصلك الرد بعد مراجعة التفاصيل.":"acknowledgment",
    "تم استلام هذه الرسالة سابقاً.":"duplicate_ignored"
  };
  if (exact[reply]) return dict[exact[reply]] || reply;
  const centerPrefix = "هذه المراكز المعتمدة المتاحة للخدمة وفق البيانات المنشورة:\n";
  const updatedPrefix = "تحدّثت قائمة المراكز المعتمدة لهذه الخدمة:\\n";
  if (reply.startsWith(centerPrefix)) return dict.choose_center + reply.slice(centerPrefix.length).replace(/\nاكتب رقم المركز الذي تختاره\.$/, dict.choose_prompt);
  if (reply.startsWith(updatedPrefix)) return dict.choose_updated + reply.slice(updatedPrefix.length).replace(/\\nاكتب رقم المركز الذي تختاره\.$/, dict.choose_updated_prompt);
  if (reply.startsWith("اكتمل جمع المعلومات. اضغط الرابط لفتح واتساب RAFIQ، ثم اضغط إرسال بنفسك لإيصال الطلب إلى الإدارة:\\n")) {
    const prefix = "اكتمل جمع المعلومات. اضغط الرابط لفتح واتساب RAFIQ، ثم اضغط إرسال بنفسك لإيصال الطلب إلى الإدارة:\\n";
    const lead = language === "en"
      ? "The information has been collected. Open WhatsApp using this link, then press Send yourself to submit the request to the administration:\\n"
      : "Les informations ont été recueillies. Ouvrez WhatsApp avec ce lien, puis appuyez vous-même sur Envoyer pour transmettre la demande à l’administration :\\n";
    return lead + reply.slice(prefix.length);
  }
  return reply;
}
const ATTACHMENT = /(?:image|photo|picture|document|file|audio|video) attached|صورة مرفقة|ملف مرفق|مرفق صورة|مرفق ملف|image jointe|photo jointe|document joint|fichier joint|ordonnance en pièce jointe/i;
const EMERGENCY = /طوارئ|اسعاف|إسعاف|اختناق|ضيق تنفس|نزيف شديد|فقدان وعي|جلطة|سكتة|ألم شديد في الصدر|emergency|chest pain|can't breathe|cannot breathe|unconscious|severe bleeding|stroke|urgence|douleur thoracique|difficulté à respirer|difficulte a respirer|saignement abondant|perte de connaissance|accident vasculaire cérébral|avc/i;

function clean(value) {
  return String(value ?? "").normalize("NFKC").replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/\s+/g, " ").trim().toLowerCase();
}
function specialtyOf(message) {
  const m = clean(message);
  if (/مختبر|مختبرات|مخبري|تحاليل|تحليل|فحص دم|laborator|blood test|blood work|bloodwork|lab test|complete blood count|\bcbc\b|\bfbc\b|\bnfs\b|prise de sang|analyse sanguine|analyse de sang|laboratoire|bilan sanguin|\bhba1c\b|\ba1c\b|\blft\b|\brft\b|\bbmp\b|\bcmp\b|\btsh\b|\bft4\b|\bft3\b|\bcrp\b|\besr\b|\bpcr\b|\bpsa\b|\bcea\b|ca-?125|ca ?19-?9|ferritin|vitamin d|vitamin b12|lipid profile|bilan lipidique|cholesterol|triglycerides|urinalysis|urine culture|urine test|urine analysis|stool test|stool analysis|coproculture|hémogramme|hemogramme|bilan hépatique|bilan hepatique|ionogramme|ferritine|vitamine d|vitamine b12|glycémie|glycemie/.test(m)) return "laboratory";
  if (/اشعه|اشعة|تصوير|رنين|طبقي|ايكو|تخطيط قلب|تخطيط دماغ|radiolog|imaging|\bmri\b|\bct scan\b|\bct\b|ultrasound|sonograph|x-ray|xray|mammogra|pet-?ct|\bdexa\b|\becg\b|\becho\b|\beeg\b|\birm\b|scanner|échograph|echograph|radiographie|mammographie|tomodensitométrie|tep-?scan/.test(m)) return "radiology";
  if (/علاج فيزيائي|علاج طبيعي|فيزيو|علاج حركي|physio|physical therapy|physiotherapy|rehabilitation|lymphatic drainage|rééducation|drainage lymphatique|kinesither|kinésithér|réadaptation/.test(m)) return "physiotherapy";
  if (/معدات طبيه|معدات طبية|كرسي متحرك|سرير طبي|جهاز طبي|medical equipment|wheelchair|hospital bed|mobility aid|medical device|walking frame|rollator|crutches|oxygen concentrator|oxygen cylinder|nebulizer|matériel médical|équipement médical|fauteuil roulant|lit médical|déambulateur|béquille|concentrateur d'oxygène|nébuliseur/.test(m)) return "medical_equipment";
  return null;
}
function specialtyLabel(value, language = "ar") {
  const labels = {
    en:{laboratory:"Laboratory tests",radiology:"Medical imaging",physiotherapy:"Physiotherapy and rehabilitation",medical_equipment:"Medical equipment"},
    fr:{laboratory:"Analyses de laboratoire",radiology:"Imagerie médicale",physiotherapy:"Kinésithérapie et rééducation",medical_equipment:"Matériel médical"},
    ar:{laboratory:"مختبرات",radiology:"تصوير طبي",physiotherapy:"علاج فيزيائي",medical_equipment:"معدات طبية"}
  };
  return labels[language]?.[value] || labels.ar[value] || value;
}
function requestedServiceItems(detail) {
  const value = clean(detail)
    .replace(/^(اريد|احتاج|بدي|i need|i want)\s+/, "")
    .replace(/^(فحوصات|فحص|تحاليل|تحليل|الخدمة|نوع التصوير)\s+/, "");
  return value.split(/[,،;\n]+|\s+(?:و|and)\s+/).map(x =>
    x.replace(/^(فحص|تحليل)\s+/, "").trim()
  ).filter(Boolean);
}
function serviceMatches(center, specialty, detail) {
  if (!Array.isArray(center.services)) return false;
  const items = requestedServiceItems(detail);
  if (!items.length) return false;
  return items.every(item => center.services.some(s => {
    if (typeof s === "string") return clean(s) === item;
    if (!s || s.specialty !== specialty) return false;
    const name = clean(s.name || s.service_name);
    const aliases = Array.isArray(s.aliases) ? s.aliases.map(clean) : [];
    return name === item || aliases.includes(item);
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
    return name === needle || aliases.includes(needle);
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
function response(session, extra = {}, languageOverride = null) {
  const language = session?.language || languageOverride || "ar";
  if (typeof extra.reply === "string") extra.reply = localizeReply(extra.reply, language);
  return {handled:true, session, ...extra};
}
function currentQuestion(session) {
  return questionFor(session.current_field, session.language || "ar", session.specialty);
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
    specialty_label: specialtyLabel(session.specialty,"ar"),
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
  const language = normalizeLanguage(input.language) || normalizeLanguage(session?.language) || detectLanguage(message);
  if (session) session.language = language;

  if (ATTACHMENT.test(message) || input.has_attachment === true) {
    return response(session, {reply:"من فضلك لا ترسل صوراً أو ملفات طبية أو مستندات. اكتب اسم الفحص أو نوع الخدمة نصاً فقط؛ لن نعالج المرفقات أو نحفظها.", action:"text_only_required"}, language);
  }
  if (EMERGENCY.test(message)) {
    return response(session, {reply:"قد تكون هذه حالة طارئة. اتصل فوراً بالإسعاف 140 أو توجّه إلى أقرب قسم طوارئ. لا تنتظر الرد هنا.", action:"emergency_redirect", stop_intake:true}, language);
  }

  if (!session || session.status === "idle" || session.status === "cancelled") {
    const specialty = specialtyOf(message);
    if (!specialty) return {handled:false, reason:"not_a_patient_service_intake"};
    session = {status:"collecting",channel,language,specialty,current_field:"full_name",fields:{},available_centers:[],request_id:input.request_id || null,processed_message_ids:[]};
    return response(session, {reply:questionFor("full_name",language,specialty), action:"ask_next_field"});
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
      return response(session,{reply:questionFor("contact_phone",session.language,session.specialty),action:"ask_next_field"});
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
  const quote = requestedServiceItems(session.fields.service_details).length > 1
    ? {status:"multiple_service_lines_require_manager_review"}
    : calculateInternalQuote(offer,nowIso);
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
