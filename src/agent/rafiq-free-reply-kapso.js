// Source mirror of the live Kapso function RAFIQ Free Reply.
// Kapso function ID: 4c97dfc0-6981-4505-804e-49d5bfd6e6a0
// Live Kapso lock version: 93; keep synchronized with the deployed function.
// Do not commit secrets. This deterministic directory assistant is not a patient-intake state store.
async function handler(request, env) {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405, headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }

  const body = await request.json().catch(() => ({}));
  const raw = (typeof body.message === "string" ? body.message : "")
    // Remove Kapso's internal attachment URLs and transport metadata before classification or replies.
    .replace(/https?:\/\/app\.kapso\.ai\/[^\s)<>]+/gi, "")
    .replace(/Audio attached \([^)]*\) \[Size:[^\]]*\]\s*URL:\s*/gi, "")
    .replace(/Image attached \([^)]*\) \[Size:[^\]]*\]\s*URL:\s*/gi, "")
    .replace(/Video attached \([^)]*\) \[Size:[^\]]*\]\s*URL:\s*/gi, "")
    .replace(/Document attached \([^)]*\) \[Size:[^\]]*\]\s*URL:\s*/gi, "")
    .trim();
  if (!raw || raw.length > 3000) {
    return new Response(JSON.stringify({ error: "message_required_or_too_long" }), {
      status: 400, headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }

  const m = raw.normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي")
    .replace(/\s+/g, " ").trim().toLowerCase();

  const has = (re) => re.test(m);
  const site = "https://rafiq-lebanon.pages.dev/";
  const adminPhone = "+961 81 506 299";
  const adminBase = "https://wa.me/96181506299";
  const whatsappChannel = "https://whatsapp.com/channel/0029Vb90gxSC6Zvj6gjLWs1K";
  const bot = "https://t.me/RAFIQ_Care_Bot";
  const hasArabic = /[\u0600-\u06FF]/.test(raw);
  const isFrench = !hasArabic && (/[àâçéèêëîïôûùüÿœæ]/i.test(raw) || /\b(je|j'ai|nous|vous|une|des|les|pour|besoin|cherche|bonjour|merci|quel|quels|quelle|quelles|propose|proposez|proposés|proposes|services|laboratoire|prise de sang|examen|analyse|radiographie|imagerie|scanner|échographie|kinésithérapie|kiné|matériel|matériels|équipements|equipements|fournisseur|fauteuil|ordonnance|bilan|nfs|ecbu|tdm|irm|déambulateur|prix)\b/i.test(raw));
  const isEnglish = !hasArabic && !isFrench;

  const emergency = /طوارئ|اسعاف|إسعاف|اختناق|ضيق تنفس|نزيف شديد|فقدان وعي|جلطه|سكتة|الم شديد في الصدر|emergency|chest pain|can't breathe|cannot breathe|unconscious|severe bleeding|stroke|urgence|douleur thoracique|difficulté à respirer|difficulte a respirer|ne peux pas respirer|saignement abondant|perte de connaissance|accident vasculaire cérébral|avc/;
  const partner = /شراكه|شراكة|تعاقد|تعاقدات|اتفاقيه|اتفاقية|ادراج|إدراج|اعلان|إعلان|نعلن|اعرض خدمات|عرض خدماتنا|نقدم خدمات|نحن مختبر|نحن مركز|مركزنا|مختبرنا|مستشفانا|عيادتنا|مدير المركز|ادارة المركز|تسجيل مركز|تسجيل المختبر|تسجيل المعالج|كيف اسجل|كيف ندرج|طلب شراكة|نرغب بالتعاون|ارغب بالتعاون|اريد التعاون|اعتماد مركز|partnership|contract|list our center|advertise|we are a lab|we are a center|medical laboratory|want to partner|join your network|partenariat|partenariats|collaboration|collaborer|contrat|inscrire notre centre|inscrire notre laboratoire|enregistrer notre centre|enregistrer notre laboratoire|notre laboratoire|notre centre médical|notre centre medical|nous sommes un laboratoire|nous sommes un centre|nous souhaitons collaborer|rejoindre rafiq|inscription d'un centre|référencement|referencement|publicité pour notre centre|publicite pour notre centre/;
  const caregiver = /مقدم رعايه|مقدمي الرعايه|مقدم الرعاية|مقدمي الرعاية|مرافِق|مرافق|مرافقة مسن|مرافق مسن|ممرض|ممرضه|ممرضة|تمريض|دوام|دوامات|مناوبه|مناوبة|مناوبات|شفت|شفتات|وظيفه|وظيفة|وظائف|فرص عمل|توظيف|اعمل لديكم|العمل لديكم|caregiver|care giver|nurse|nursing|care job|work with rafiq|shift|shifts|job opening|employment/;
  const homeRequest = /اريد ممرض|أريد ممرض|احتاج ممرض|أحتاج ممرض|اريد مرافق|أريد مرافق|احتاج مرافق|أحتاج مرافق|رعايه منزليه|رعاية منزلية|مريض في المنزل|مريض بالمنزل|home care|need a caregiver|need a nurse/;
  const careNeed = /رعايه مسن|رعاية مسن|رعايه كبار السن|رعاية كبار السن|عنايه بنظافته|عناية بنظافته|النظافه الشخصيه|النظافة الشخصية|اطعامه|إطعامه|اعطائه ادويته|إعطائه أدويته|ادويته الخاصه|أدويته الخاصة|مطلوب دوام|مطلوب تغطيه|مطلوب تغطية|رعاية منزلية|رعايه منزليه/;
  const cv = /سيره ذاتيه|سيرة ذاتية|\bcv\b|cover letter|رساله تغطيه|رسالة تغطية/;
  const finance = /دفع|دفعت|تحويل|استرداد|استرجاع|حساب مصرفي|بطاقه|بطاقة|whish|refund|payment|transfer|bank account|credit card/;
  const lab = /مختبر|مختبرات|تحاليل|تحليل|فحص دم|laborator|blood test|blood work|bloodwork|lab test|medical lab|\bcbc\b|\bfbc\b|\bnfs\b|\bcmp\b|\bbmp\b|\blft\b|\brft\b|\bhba1c\b|\ba1c\b|\btsh\b|\bft4\b|\bft3\b|\bcrp\b|\besr\b|\bpcr\b|\bpsa\b|\bpt\b|\binr\b|\baptt\b|\bptt\b|\bddimer\b|\bd-dimer\b|\begfr\b|\bbun\b|\bast\b|\balt\b|\balp\b|\bggt\b|\bbnp\b|\bnt-probnp\b|\bogtt\b|\bacth\b|\bfsh\b|\blh\b|\bbeta-hcg\b|\bca-?125\b|\bca ?19-?9\b|\bcea\b|ferritin|vitamin d|vitamin b12|folate|lipid profile|cholesterol|triglycerides|urinalysis|urine culture|stool test|stool culture|semen analysis|blood group|allergy test|coagulation|hémogramme|hemogramme|formule sanguine|formule leucocytaire|bilan sanguin|bilan hépatique|bilan hepatique|bilan rénal|bilan renal|ionogramme|glycémie|glycemie|ferritine|vitamine d|vitamine b12|folates|bilan lipidique|analyse d'urine|analyse des urines|ecbu|culture d'urine|coproculture|analyse des selles|sang occulte|spermogramme|groupe sanguin|bilan de coagulation|d-dimères|d-dimer|procalcitonine|sérologie|serologie|anticorps|antigène|antigene|marqueurs tumoraux|anatomopathologie|biopsie/;
  const imaging = /اشعه|تصوير|رنين|طبقي|ايكو|تخطيط قلب|تخطيط دماغ|radiolog|imagerie|imaging|mri|ct scan|echo|ecg|eeg|\birm\b|\btdm\b|\btep\b|\bpet[- ]?ct\b|\bcta\b|\bmra\b|\bmrv\b|x[- ]?ray|radiograph|ultrasound|sonography|mammogram|mammography|doppler|bone density|dexa|dxa|holter|stress test|electromyography|nerve conduction|radiographie|radio thorax|échographie|echographie|scanner|tomodensitométrie|tomodensitometrie|angioscanner|mammographie|ostéodensitométrie|osteodensitometrie|densitométrie|densitometrie|tomographie|écho-doppler|echo-doppler|échocardiographie|echocardiographie|électrocardiogramme|electrocardiogramme|électroencéphalogramme|electroencephalogramme|électromyographie|electromyographie|épreuve d'effort|epreuve d'effort|scintigraphie|radiologie dentaire|panoramique dentaire/;
  const physio = /فيزيائي|علاج طبيعي|فيزيو|علاج حركي|physio|physical therapy|physiotherapy|rehabilitation|kinésithérapie|kinesitherapie|rééducation|reeducation|réadaptation|readaptation|réhabilitation|rehabilitation|drainage lymphatique|rééducation fonctionnelle|reeducation fonctionnelle|musculoskeletal rehabilitation|orthopedic rehabilitation|neurological rehabilitation|stroke rehabilitation|pediatric physiotherapy|geriatric physiotherapy|cardiorespiratory rehabilitation|pulmonary rehabilitation|pelvic floor|vestibular rehabilitation|hydrotherapy|aquatic therapy|manual therapy|mobilization|electrotherapy|tens|gait training|rééducation orthopédique|rééducation neurologique|rééducation pédiatrique|rééducation gériatrique|rééducation respiratoire|rééducation périnéale|rééducation vestibulaire|balnéothérapie|thérapie manuelle|électrothérapie|marche thérapeutique/;
  const equipment = /معدات|كرسي متحرك|سرير طبي|جهاز طبي|تأجير|بيع معدات|medical equipment|wheelchair|hospital bed|medical device|mobility aid|walking frame|rollator|crutches|cane|commode chair|transfer aid|patient lift|anti-decubitus|pressure relief mattress|oxygen concentrator|oxygen cylinder|nebulizer|cpap|bipap|suction machine|ventilator|blood pressure monitor|pulse oximeter|thermometer|glucometer|ecg monitor|orthosis|prosthesis|matériel médical|équipement médical|équipements médicaux|equipements medicaux|fournisseur de matériel médical|fournisseur de materiel medical|fournisseur d'équipement médical|fournisseur d'equipement medical|matériel de rééducation|fauteuil roulant|lit médicalisé|lit medicalise|déambulateur|deambulateur|béquilles|bequilles|canne|chaise percée|aide au transfert|lève-personne|leve-personne|matelas anti-escarres|matelas anti escarres|concentrateur d'oxygène|concentrateur d'oxygene|bouteille d'oxygène|bouteille d'oxygene|nébuliseur|nebuliseur|ppc|aspirateur de mucosités|aspirateur de mucosites|tensiomètre|tensiometre|oxymètre|oxymetre|glucomètre|glucometre|thermomètre|thermometre|attelle|orthèse|orthese|prothèse|prothese|appareil auditif|aide à la mobilité|aide a la mobilite|bande élastique|barres parallèles/;
  const discounts = /خصم|خصومات|تخفيض|عرض|عروض|كود|قسيمه|قسيمة|discount|offer|coupon|promo|réduction|reduction|remise|promotion|code promo/;
  const pricing = /سعر|اسعار|تكلفه|تكلفة|كم يبلغ|كم السعر|كم النسبه|نسبة الخصم|price|prices|cost|how much|percentage|prix|tarif|combien|coût|cout/;
  const appointment = /حجز|موعد|مواعيد|متوفر|متاح|availability|available|booking|appointment|rendez-vous|disponible|disponibilité|disponibilite/;
  const servicesOverview = /ما هيه الخدمات|ما هي الخدمات|شو الخدمات|ايه الخدمات|الخدمات المقدمه|الخدمات التي تقدم|الخدمات عندكم|ما الخدمات|what services|services do you offer|services offered|quels services|quels sont vos services|quelles prestations|services proposés|services proposes|prestations proposées|prestations proposees/;
  const careAvailability = /(24\s*[/\-]?\s*7|12\s*ساعه|12\s*ساعة|24\s*ساعه|24\s*ساعة|على مدار الساعه|على مدار الساعة|طوال اليوم|رعايه.{0,12}(مستمره|دائمه|24)|رعاية.{0,12}(مستمرة|دائمة|24))/;
  const careTopic = /رعايه|رعاية|ممرض|ممرضه|ممرضة|مرافق|مرافقة|مسن|كبير السن|caregiver|nurse|elderly|home care/;
  const employmentIntent = /دوام|دوامات|مناوبه|مناوبة|مناوبات|شفت|شفتات|وظيفه|وظيفة|وظائف|فرص عمل|توظيف|job|employment|shift/;
  const greetingOnly = /^(مرحبا|السلام عليكم|اهلا|hello|hi|bonjour)[\s!؟.,،]*$/i.test(m);
  const greetings = /مرحبا|مرحب|السلام عليكم|اهلا|اهلاً|hello|hi|bonjour/;
  const wantsHuman = /مدير|المدير|مسؤول|موظف|شخص حقيقي|التحدث مع انسان|كلموني|اتصلوا بي|human|manager|speak to someone/;
  const asksReferral = /ارسال الحالات|إرسال الحالات|تحويل الحالات|تحويل المرضى|تحيلون|احاله|إحالة|تحيلوا|send patients|refer patients|patient referrals/;
  const asksStart = /هل بدأتم|بداتم|بدأتم|هل تعملون|هل بلشتم|بلشتوا|بدأ العمل|start operating|have you started|are you operating/;
  const groupJoin = /(?:اريد|أريد|بدي|حابب|حابة|حاب|ارغب|أرغب|يرجى|لو سمحت|ممكن|اسمحوا لي|اسمحولي).{0,45}(?:الانضمام|انضم|انضمامي|ادخل|الدخول).{0,60}(?:مجموعة|غروب|جروب|قناة|مجتمع|رفيق|rafiq|group|channel|community)?|(?:الانضمام|انضم|انضموني|ضيفوني|تضيفني|اضيفني|أضيفني|اضافتي|إضافتي|انضمامي|add me|join me|join the group|join your group).{0,70}(?:مجموعة|غروب|جروب|قناة|مجتمع|رفيق|rafiq|group|channel|community)|(?:مجموعة|غروب|جروب|قناة|مجتمع|group|channel|community).{0,70}(?:انضمام|انضم|انضموني|ضيفوني|تضيفني|اضيفني|أضيفني|اضافتي|إضافتي|add me|join me)|(?:ضيفني|تضيفني|اضيفني|أضيفني).{0,50}(?:مجموعة|غروب|جروب|قناة|group|channel)|rejoindre\s+(?:le\s+)?(?:groupe|canal|communauté)|\bjoin\b\s+(?:the\s+)?(?:rafiq\s+)?(?:community|group|channel)\b/i;

  let category = "general";
  let audience = "customer";
  let escalation = false;
  let reply = "";
  let handoffReason = "";
  let answerSummary = "";

  const handoff = (reason, answer) => {
    escalation = true;
    handoffReason = reason;
    answerSummary = answer;
    return answer + "\n" + (isFrench
      ? "Pour un suivi direct, ouvrez le lien WhatsApp et envoyez votre message avec votre nom, votre région et les détails utiles. "
      : isEnglish
      ? "For direct follow-up, open the WhatsApp link and send your message with your name, area, and relevant details. "
      : "للمتابعة مع الإدارة مباشرةً، افتح رابط واتساب وأرسل رسالتك مع اسمك ومنطقتك والتفاصيل اللازمة. ") +
      adminBase;
  };

  if (has(emergency)) {
    category = "emergency";
    reply = isFrench
      ? "Il peut s’agir d’une urgence médicale. Appelez immédiatement la Croix-Rouge libanaise au 140 ou rendez-vous au service des urgences le plus proche. N’attendez pas une réponse ici."
      : isEnglish
      ? "This may be a medical emergency. Call the Lebanese Red Cross ambulance at 140 now, or go to the nearest emergency department. Do not wait for a reply here."
      : "قد تكون هذه حالة طارئة. اتصل فوراً بالإسعاف 140 (الصليب الأحمر اللبناني) أو توجّه إلى أقرب قسم طوارئ. لا تنتظر الرد هنا.";
  } else if (has(finance)) {
    category = "financial";
    audience = "customer";
    reply = handoff("مراجعة الدفع أو المعاملة المالية وتأكيدها من الإدارة", "المسائل المالية لا تؤكد آلياً وتحتاج مراجعة الإدارة.");
    reply += "\nلا ترسل كلمة مرور Whish أو رمز OTP أو بيانات بطاقتك لأي شخص.";
  } else if (has(groupJoin)) {
    category = "group_join_request";
    audience = "community_member";
    escalation = false;
    handoffReason = "";
    answerSummary = "تم تزويد المتابع بروابط مجموعات RAFIQ وقناتها والمنصة الرسمية.";
    const nameMatch = raw.match(/(?:أنا|انا|اسمي|معك)\s+([\u0621-\u064A][\u0621-\u064A\s-]{0,45}?)(?=\s+(?:من|عمري|خبرتي|أعمل|اعمل|عندي|وبشتغل|وأعمل)|[,،\n.!؟.]|$)/i);
    const areaMatch = raw.match(/(?:من\s+منطقة|منطقة|من)\s*[:：]?\s*([^،,\n.]+)/i);
    const personName = nameMatch ? nameMatch[1].trim() : "";
    const areaName = areaMatch ? areaMatch[1].trim() : "";
    const greeting = /مساء/.test(m) ? "مساء النور" : /صباح/.test(m) ? "صباح النور" : "أهلًا وسهلًا";
    const personalDetails = [
      "شكرًا لتواصلك معنا.",
      has(/خبرة|خبيره|خبير|اعمل في|عملت في|experience|experienced/) ? "وصلتنا معلوماتك عن خبرتك التي ذكرتها." : "",
      areaName ? "وسجّلنا أنك من منطقة " + areaName + "." : ""
    ].filter(Boolean).join(" ");
    const personalizedGreeting = personName ? greeting + " " + personName : "مرحباً بحضرتك";
    if (isFrench) {
      reply = "Bienvenue dans la communauté RAFIQ ! Choisissez le groupe qui vous convient :\n" +
        "Groupe d’entraide et de soins : https://chat.whatsapp.com/GYzi4ZfJSx0KAUIPIycp1Z\n" +
        "Groupe RAFIQ : https://chat.whatsapp.com/EG1B0hPBtTt5rGVEGqv6Kc\n\n" +
        "Chaîne WhatsApp officielle : " + whatsappChannel + "\n" +
        "Plateforme RAFIQ : " + site;
    } else if (isEnglish) {
      reply = "Welcome to the RAFIQ community! Choose the group you want to join:\n" +
        "Care and support group: https://chat.whatsapp.com/GYzi4ZfJSx0KAUIPIycp1Z\n" +
        "RAFIQ group: https://chat.whatsapp.com/EG1B0hPBtTt5rGVEGqv6Kc\n\n" +
        "Official WhatsApp channel: " + whatsappChannel + "\n" +
        "RAFIQ platform: " + site;
    } else {
      reply = personalizedGreeting + "، " + personalDetails + " 🌷\n\n" +
        "يسعدنا انضمامك إلى مجتمع رفيق | RAFIQ! اختر المجموعة المناسبة وانضم مباشرةً عبر أحد الرابطين:\n" +
        "👥 مجموعة العناية بكبار السن: https://chat.whatsapp.com/GYzi4ZfJSx0KAUIPIycp1Z\n" +
        "👥 مجموعة RAFIQ: https://chat.whatsapp.com/EG1B0hPBtTt5rGVEGqv6Kc\n\n" +
        "📢 وانضم أيضاً إلى قناة RAFIQ الرسمية لتصلك التحديثات والأخبار: " + whatsappChannel + "\n\n" +
        "📲 ندعوك إلى زيارة منصة RAFIQ وتثبيتها على هاتفك لتسهيل الوصول إليها ومتابعة خدماتها: " + site + "\n" +
        "افتح الرابط من متصفح هاتفك، ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» إذا ظهر الخيار.\n\n" +
        "أهلًا بك في مجتمع رفيق | RAFIQ 💚";
    }
  } else if (has(wantsHuman)) {
    category = "human_handoff";
    reply = handoff("طلب التحدث مع مسؤول بشري", "تم توجيه المتعامل إلى الإدارة.");
  } else if (/الفرق بين مقدم الرعاية والممرض|الفرق بين الممرض ومقدم الرعاية|شو الفرق بين مرافق وممرض/.test(m)) {
    category = "caregiver_vs_nurse";
    reply = "مقدّم الرعاية يساعد في الأنشطة اليومية مثل النظافة والإطعام والتنقل والمرافقة. أما الممرض فيؤدي الإجراءات التمريضية ضمن مؤهلاته وترخيصه وبالتنسيق مع الطبيب. عند الشك في نوع الخدمة، يُرجى الرجوع إلى الطبيب المعالج.";
  } else if (/مهام مقدم الرعاية|مهام مقدّم الرعاية|شو بيعمل مقدم الرعاية|مهام المرافق/.test(m)) {
    category = "caregiver_tasks";
    reply = "قد تشمل مهام مقدّم الرعاية المساعدة في الاستحمام والنظافة والإطعام وتغيير الحفاضات والتنقل والمرافقة وملاحظة أي تغيّر وإبلاغ العائلة. تُحدّد المهام والساعات مسبقاً مع الجهة المسؤولة، ولا يحل ذلك محل الرعاية التمريضية.";
  } else if (/الخدمات التمريضية|مهام الممرض|ماذا يفعل الممرض|شو بيعمل الممرض/.test(m)) {
    category = "nursing_tasks";
    reply = "قد تشمل الخدمات التمريضية قياس الضغط والسكر والعناية بالجروح والقسطرة والحقن والسيرومات، وفق اختصاص الممرض وترخيصه وتعليمات الطبيب المعالج. لا تُنفّذ أي إجراءات اعتماداً على إرشادات هذا الحساب وحدها.";
  } else if (/متى احتاج ممرض|متى أحتاج ممرض|ممرض بدل مقدم رعاية|ممرض ام مرافق/.test(m)) {
    category = "nurse_or_caregiver";
    reply = "عند الحاجة إلى إجراءات تمريضية مثل الحقن أو السيرومات أو القسطرة أو العناية بالجروح، يجب تقييم الحاجة من الطبيب المعالج واختيار ممرض مؤهل ومرخّص. مقدّم الرعاية يختص أساساً بالمساعدة اليومية.";
  } else if (/ما هي الرعاية المنزلية|شو يعني رعاية منزلية|تعريف الرعاية المنزلية/.test(m)) {
    category = "home_care_definition";
    reply = "الرعاية المنزلية هي مساعدة صحية وشخصية للمريض أو المسن في منزله، وقد تشمل المساعدة اليومية أو التمريض وفق الحاجة وبالتنسيق مع الطبيب المعالج. رفيق | RAFIQ لا تؤكد توفر مقدم خدمة قبل مراجعة الإدارة.";
  } else if ((has(careAvailability) && has(careTopic) && !has(employmentIntent)) || (has(servicesOverview) && has(careTopic))) {
    category = "home_care_availability";
    audience = "customer";
    reply = isEnglish
      ? "RAFIQ is an informational directory for reviewed health providers. Approved hospitals are currently listed; other service categories are informational while verification and partnerships are completed. For 24/7 or 12-hour home care, management can review a request, but availability is not guaranteed until the case and area are checked. Please share the care type, area, and required hours: " + adminBase
      : "تقدم RAFIQ دليلاً معلوماتياً للجهات الصحية؛ المستشفيات المعتمدة مدرجة حالياً، أما صفحات المختبرات والأشعة والعلاج الفيزيائي والمعدات فهي تعريفية إلى حين استكمال التحقق والتعاقد. وبخصوص الرعاية المنزلية، نعم يمكن للإدارة مراجعة إمكانية توفير رعاية لمدة 24 ساعة أو 12 ساعة، لكن لا يمكن تأكيد التوفر قبل مراجعة الحالة والمنطقة. حدّد نوع الخدمة (مرافق لكبير سن، ممرض/ممرضة، أو علاج فيزيائي)، والمنطقة، وعدد الساعات المطلوبة: " + adminBase;
  } else if (has(servicesOverview)) {
    category = "services_overview";
    audience = "customer";
    reply = isFrench
      ? "RAFIQ est un annuaire informatif des prestataires de santé au Liban. Il couvre les laboratoires, l’imagerie médicale, la physiothérapie et la rééducation, ainsi que la vente ou la location d’équipements médicaux. Les établissements et services ne sont confirmés qu’après vérification et approbation de l’administration. Consultez : " + site
      : isEnglish
      ? "RAFIQ is an informational directory for reviewed health-service providers in Lebanon. The platform currently lists approved hospitals; laboratory, radiology, physiotherapy, and medical-equipment pages are informational while partnerships and verification are completed. Home-care inquiries can be reviewed by management, but no booking or provider availability is guaranteed. Browse: " + site
      : "RAFIQ منصة معلوماتية وإعلانية للجهات الصحية التي تراجعها الإدارة وتعتمدها في لبنان. يعرض الدليل حالياً المستشفيات المعتمدة، أما صفحات المختبرات والأشعة والعلاج الفيزيائي والمعدات الطبية فهي تعريفية إلى حين استكمال التعاقد والتحقق. ويمكن للإدارة مراجعة استفسارات الرعاية المنزلية دون ضمان الحجز أو التوفر. تصفح الموقع: " + site;
  } else if (has(cv)) {
    category = "cv_service";
    audience = "cv_customer";
    const cvInfo = "عرض RAFIQ لفترة محدودة: السعر النهائي 35$ ويشمل إعداد السيرة الذاتية CV بثلاث نسخ لغوية: العربية والإنجليزية والفرنسية، إضافة إلى Cover Letter باللغة الإنجليزية. يمكن إضافة Cover Letter باللغة الفرنسية مقابل 7$ إضافية بدلاً من 16$. أي تفاصيل أخرى أو تأكيد الطلب تكون عبر الإدارة.";
    if (has(finance) || /اريد الطلب|أريد الطلب|اطلب|طلب الخدمة|كيف اطلب|كيف أطلب|ابدأ|ابدا|ارسال معلوماتي|إرسال معلوماتي|مدة|متى|payment|order|start|send my details|how do i order|turnaround/.test(m)) {
      reply = handoff("تأكيد الدفع أو تنسيق طلب CV والمدة وآلية البدء", cvInfo + " لا ترسل أي ملف شخصي قبل تأكيد الإدارة للدفع.");
    } else {
      reply = isEnglish
        ? "Limited-time RAFIQ offer: $35 total for a CV in Arabic, English, and French, plus one English Cover Letter. Add a French Cover Letter for $7 instead of $16. For order confirmation and other details, contact management: " + adminBase
        : cvInfo + " للتفاصيل وتأكيد الطلب، تواصل مع الإدارة: " + adminBase;
    }
  } else if (has(partner)) {
    category = "partnership";
    audience = "partner";
    reply = handoff("مراجعة طلب الشراكة والإدراج والإعلان والعقد وشروط التعاون", isFrench
      ? "Votre demande de partenariat ou d’inscription a été transmise pour examen administratif. L’inscription initiale est gratuite; aucune publication ni approbation n’est automatique."
      : isEnglish
      ? "Your partnership or provider-listing inquiry requires management review. Initial registration is free; publication and approval are not automatic."
      : "الإدراج والتسجيل الأولي مجانيان، ويخضع نشر المركز لمراجعة الإدارة وموافقتها. التواصل لا يعني قبولاً أو اعتماداً تلقائياً.");
  } else if ((has(homeRequest) || (has(careNeed) && has(careTopic) && (has(careAvailability) || /الضنيه|الضنية|طرابلس|زغرتا|الكوره|الكورة|البترون|بيروت/.test(m)))) && !/اريد العمل|أريد العمل|ابحث عن عمل|أبحث عن عمل|اريد وظيفة|أريد وظيفة|employment|job seeker/.test(m)) {
    category = "home_care_request";
    audience = "customer";
    escalation = true;
    handoffReason = "مراجعة طلب رعاية منزلية لمسن في الضنية وتأكيد إمكانية تغطية 24/7 والمهام المطلوبة";
    answerSummary = "تم استلام تفاصيل أولية عن رعاية مسن في الضنية؛ يلزم تأكيد التوفر ونوع مقدم الرعاية من الإدارة.";
    reply = "وصلنا طلب رعاية منزلية لمسن في منطقة الضنية، ويشمل المساعدة في النظافة الشخصية والإطعام، والالتزام بإعطاء الأدوية الموصوفة من الطبيب وفق تعليماته. المطلوب تغطية على مدار 24 ساعة. ستراجع الإدارة إمكانية التنسيق وتتحقق من توفر مقدم مناسب، لكن لا يمكن تأكيد التوفر أو بدء الخدمة قبل المراجعة. إذا كانت إعطاء الأدوية أو أي مهمة تتطلب إجراءً تمريضياً، فيجب أن يتولاها ممرض مؤهل ومرخّص وفق تعليمات الطبيب.\nللمتابعة مع الإدارة عبر واتساب: " + adminBase + "\nيرجى عند التواصل ذكر اسمك، واسم البلدة في الضنية، وعمر المسن، وحالته الحركية، وموعد بدء الرعاية.";
  } else if (has(caregiver) && !has(homeRequest)) {
    category = "caregiver_employment";
    audience = "caregiver";
    reply = handoff("مراجعة رغبة مقدم الرعاية أو الممرض في التسجيل أو التوظيف", "لا يوجد تسجيل أو توظيف عام عبر الموقع، ولا تضمن RAFIQ توفير وظيفة أو مناوبة. تراجع الإدارة البيانات يدوياً.");
  } else if (has(homeRequest)) {
    category = "home_care_request";
    audience = "customer";
    reply = handoff("مراجعة طلب رعاية منزلية فعلي يدوياً دون ضمان التوفر أو الحجز", "الموقع لا يستقبل طلبات رعاية منزلية أو حجوزات مباشرة؛ يمكن للإدارة مراجعة الطلب يدوياً دون ضمان توفر مقدم خدمة.");
  } else if (has(lab) && (has(asksReferral) || has(asksStart))) {
    category = "laboratory_referrals";
    if (has(asksReferral) || has(discounts) || has(pricing)) {
      reply = handoff(
        "تأكيد بدء التعاون مع المختبرات وآلية الإحالة والخصومات المعتمدة",
        "RAFIQ تحضّر للتعاقد والتحقق من المختبرات، لكنها لا تقدم حالياً خدمة إحالة أو إرسال الحالات. لا توجد نسبة خصم موحدة؛ ولا يُنشر أي خصم قبل موافقة الإدارة."
      );
    } else {
      reply = isEnglish
        ? "RAFIQ is preparing partnerships with laboratories. The platform does not currently operate a patient-referral or case-transfer service. Any future cooperation and offers will be announced after management approval."
        : "تعمل RAFIQ على التحضير للتعاقد مع المختبرات والتحقق من بياناتها. لا توجد حالياً خدمة لإحالة الحالات أو إرسال المرضى إلى المختبرات. سيتم الإعلان عن أي تعاون أو عروض بعد موافقة الإدارة.";
    }
  } else if (has(discounts) || has(pricing)) {
    category = "price_or_discount";
    reply = handoff("تأكيد السعر أو نسبة الخصم أو شروط العرض من الإدارة", isFrench
      ? "Les tarifs et remises varient selon le centre et le service. Aucun prix ni aucune remise ne sont confirmés avant validation explicite de l’administration."
      : isEnglish
      ? "Prices and discounts vary by center and service. No price or discount is confirmed until management explicitly approves it."
      : "لا توجد نسبة خصم موحدة. لا يُعتمد أو يُنشر أي سعر أو خصم قبل موافقة الإدارة، والخصومات المنشورة فقط هي المؤكدة.");
  } else if (has(servicesOverview)) {
    category = "services_overview";
    reply = isFrench
      ? "RAFIQ présente quatre familles de services dans son annuaire : analyses de laboratoire, imagerie médicale (radiographie, échographie, Doppler, scanner et IRM), physiothérapie et rééducation, ainsi que vente ou location de matériel médical. Les centres et services sont affichés uniquement après vérification et approbation de l’administration. Consultez : " + site
      : isEnglish
      ? "RAFIQ's directory covers four service groups: laboratory tests, medical imaging (X-ray, ultrasound, Doppler, CT and MRI), physiotherapy and rehabilitation, and medical equipment sales or rental. Centers and services are shown only after management verification and approval. Browse: " + site
      : "يشمل دليل RAFIQ أربعة اختصاصات: الفحوصات المخبرية، والتصوير الطبي (الأشعة، الإيكو، الدوبلر، الطبقي والرنين)، والعلاج الفيزيائي وإعادة التأهيل، وبيع أو تأجير المعدات الطبية. لا تظهر المراكز والخدمات إلا بعد التحقق وموافقة الإدارة. تصفح: " + site;
  } else if (has(lab)) {
    category = "laboratory";
    const asksTripoli = /طرابلس|tripoli/i.test(m);
    reply = isFrench
      ? (asksTripoli
          ? "L’annuaire RAFIQ ne répertorie actuellement aucun laboratoire à Tripoli dont les informations ont été vérifiées et approuvées pour publication. Cela ne signifie pas qu’il n’existe aucun laboratoire dans la région. Consultez la page pour les mises à jour : "
          : "La page des laboratoires est actuellement informative pendant la vérification des établissements et la préparation des partenariats. Nous ne pouvons confirmer aucun laboratoire partenaire, rendez-vous, tarif ou remise qui n’a pas été officiellement publié. Page : ")
      : isEnglish
      ? (asksTripoli
          ? "RAFIQ does not currently show a laboratory in Tripoli whose details have been verified and officially approved for publication. This does not mean no laboratories operate in the area; please check the directory for updates. Page: "
          : "The laboratories page is currently informational while RAFIQ prepares partnerships and verifies providers. We cannot confirm a contracted laboratory, patient referral, appointment, price, or discount unless officially published. Page: ")
      : (asksTripoli
          ? "لا يظهر حالياً في دليل RAFIQ مختبر ضمن طرابلس تم التحقق من بياناته واعتماده رسمياً للنشر. هذا لا يعني عدم وجود مختبرات في المنطقة؛ بل يعني أن المنصة لا تملك حالياً إدراجاً مؤكداً يمكنها التوصية به. تابع تحديثات صفحة المختبرات: "
          : "صفحة المختبرات في RAFIQ تعريفية حالياً، إلى حين استكمال التعاقد والتحقق من بيانات الجهات. لا أستطيع تأكيد مختبر متعاقد أو إحالة حالات أو موعد أو سعر أو خصم غير منشور رسمياً. صفحة المختبرات: ");
    reply += site + "laboratories.html";
  } else if (has(imaging)) {
    category = "imaging";
    reply = isFrench
      ? "La page de radiologie et d’imagerie de RAFIQ est actuellement informative pendant la vérification des centres. Aucun centre, rendez-vous, tarif ou remise ne peut être confirmé sans publication officielle. Page : "
      : isEnglish
      ? "The radiology and imaging page is currently informational while RAFIQ prepares partnerships and verifies providers. No center, appointment, price, or discount can be confirmed unless officially published. Page: "
      : "صفحة الأشعة والتصوير في RAFIQ تعريفية حالياً، إلى حين استكمال التعاقد والتحقق من بيانات الجهات. لا يمكن تأكيد مركز متعاقد أو موعد أو سعر أو خصم غير منشور رسمياً. الصفحة: ";
    reply += site + "radiology.html";
  } else if (has(physio)) {
    category = "physiotherapy";
    reply = isFrench
      ? "La page de physiothérapie et de rééducation de RAFIQ est actuellement informative pendant la vérification des prestataires. Aucun centre ni thérapeute ne peut être confirmé sans figurer dans l’annuaire officiellement approuvé. Page : "
      : isEnglish
      ? "The physiotherapy page is currently informational while RAFIQ prepares partnerships and verifies providers. I cannot confirm an approved physiotherapist or center in a specific area, including Koura, unless it appears in the officially approved directory. Page: "
      : "لا توجد حالياً تعاقدات مؤكدة مع مراكز أو معالجين فيزيائيين ضمن دليل RAFIQ؛ صفحة العلاج الفيزيائي تعريفية إلى حين استكمال التعاقد والتحقق. لذلك لا أستطيع تأكيد جهة في الكورة حالياً. الصفحة: ";
    reply += site + "physiotherapy.html";
  } else if (has(equipment)) {
    category = "medical_equipment";
    reply = isFrench
      ? "La page des équipements et dispositifs médicaux de RAFIQ est actuellement informative pendant la vérification des fournisseurs. Les produits, tarifs et disponibilités nécessitent l’approbation de l’administration et la confirmation du fournisseur. Page : "
      : isEnglish
      ? "The medical equipment page is currently informational while RAFIQ prepares partnerships and verifies providers. Equipment listings, prices, and availability require management approval and provider confirmation. Page: "
      : "صفحة المعدات الطبية تعريفية حالياً، إلى حين استكمال التعاقد والتحقق من الجهات. نشر المعدات والأسعار والتوفر يحتاج موافقة الإدارة وتأكيد المركز. الصفحة: ";
    reply += site + "medical-equipment.html";
  } else if (has(appointment)) {
    category = "availability";
    reply = handoff("التحقق من توفر الخدمة أو الموعد لدى الجهة المعنية", "RAFIQ لا تستقبل حجوزات عبر الموقع ولا تؤكد التوفر؛ يجب التحقق مباشرة من المركز أو الإدارة.");
  } else if (greetingOnly) {
    category = "greeting";
    reply = isFrench
      ? "Bienvenue chez RAFIQ | رفيق 💚 Nous proposons un annuaire informatif des prestataires de santé vérifiés et approuvés. Consultez : " + site + " ou notre bot Telegram : " + bot + ". Comment pouvons-nous vous aider ?"
      : isEnglish
      ? "Welcome to RAFIQ | رفيق 💚 We provide an informational directory of reviewed and approved health-service providers. Browse: " + site + " or ask our Telegram bot: " + bot + ". How can we help?"
      : "أهلاً بك في RAFIQ | رفيق 💚 نحن منصة معلوماتية وإعلانية تعرض الجهات التي راجعتها الإدارة واعتمدتها. يمكنك تصفح الموقع: " + site + " أو سؤال بوت تيليغرام: " + bot + ". كيف يمكننا مساعدتك؟";
  } else if (/ما هي منصة|شو هي رفيق|ما هو رفيق|منصة رفيق|عن رفيق/.test(m)) {
    category = "about_platform";
    reply = "رفيق | RAFIQ منصة لبنانية معلوماتية وإعلانية تعرّف بالمستشفيات والمراكز الطبية التي راجعتها الإدارة واعتمدتها، وتتيح التواصل المباشر مع الجهة المقدّمة للخدمة 💚 " + site;
  } else if (/المناطق|اي مناطق|أي مناطق|وين بتغطوا|اين تغطون|تغطية جغرافية/.test(m)) {
    category = "regions";
    reply = "تغطي رفيق | RAFIQ طرابلس، الضنية، زغرتا، الكورة، البترون وبيروت، مع التوسع إلى باقي لبنان تدريجياً. التفاصيل: " + site + "/regions.html";
  } else if (/مستشفى|مستشفيات|اقرب مستشفى|أقرب مستشفى/.test(m)) {
    category = "hospitals";
    reply = "يمكنك تصفح دليل المستشفيات المعتمدة في رفيق | RAFIQ حسب المنطقة، أو استخدام الخريطة. تواصل مع المستشفى مباشرةً للتأكد من التفاصيل: " + site + "/hospitals.html";
    if (/اقرب|أقرب|قريب/.test(m)) reply += " وشارك منطقتك إذا أردت توجيهك إلى الدليل المناسب.";
  } else if (/حجز|احجز|احجزوا|موعد|مواعيد|booking|appointment/.test(m)) {
    category = "booking";
    reply = handoff("طلب حجز أو التحقق من موعد لدى الجهة", "رفيق | RAFIQ لا تستقبل حجوزات عبر الموقع. يمكنك التواصل مباشرةً مع الجهة المنشورة، أو إرسال استفسارك للإدارة للمراجعة.");
  } else if (/تطبيق|ثبت|تثبيت|install app/.test(m)) {
    category = "app";
    reply = "يمكنك تثبيت تطبيق رفيق | RAFIQ من زر «تثبيت تطبيق رفيق» الموجود في الموقع: " + site;
  } else if (/يدفع العميل|الدفع للمركز|هل ادفع لرفيق|هل أدفع لرفيق|تستلمون اموال|تستلمون أموال/.test(m)) {
    category = "payment_policy";
    reply = "العميل يدفع للمركز مباشرةً، ورفيق | RAFIQ لا تستلم أموال العملاء ولا تحوّل أموالاً نيابةً عنهم. لأي تفاصيل مالية أو تحويلات، تواصل مباشرةً مع الإدارة: " + adminBase;
  } else if (/تشخيص|تشخص|وصفه|وصفة|ادويه|أدوية|علاج طبي|خطة علاج|diagnostic|ordonnance|médicament|medicament|traitement|prescription|résultat|resultat|interpréter|interpreter/.test(m)) {
    category = "medical_scope";
    reply = isFrench
      ? "RAFIQ est une plateforme d’information et ne pose pas de diagnostic, n’interprète pas les résultats ou ordonnances et ne prescrit aucun traitement. Consultez votre médecin. En cas d’urgence, appelez le 140 ou rendez-vous aux urgences."
      : isEnglish
      ? "RAFIQ is an information platform. We do not diagnose, interpret test results or prescriptions, or prescribe treatment. Please consult your treating clinician. In an emergency, call 140 or go to the nearest emergency department."
      : "رفيق | RAFIQ منصة معلوماتية وليست جهة تشخيص أو تفسير نتائج أو وصف علاج أو تعديل أدوية. استشر الطبيب المعالج بشأن الحالة. وفي الطوارئ اتصل بالإسعاف على 140 أو توجّه إلى أقرب طوارئ.";
  } else if (/كيف اجد|كيف أجد|وين الاقي|وين ألقى|ابحث عن مختبر|ابحث عن مركز اشعه|مركز اشعة/.test(m)) {
    category = "find_provider";
    reply = "تصفّح دليل رفيق | RAFIQ بحسب الفئة والمنطقة. صفحات المختبرات والأشعة تعريفية حالياً إلى حين استكمال التحقق والتعاقد، ولا نؤكد جهة غير منشورة رسمياً. " + site + "/services.html";
  } else if (/كيف استفيد|ماذا استفيد|شو بستفيد|فائدة المركز|فوائد للمركز/.test(m)) {
    category = "partner_benefit";
    reply = "يمكن أن يستفيد المركز من الظهور ضمن دليل رفيق | RAFIQ للتعريف بخدماته وعنوانه ووسائل التواصل معه بحسب المنطقة، إضافةً إلى إعلان ثابت داخل المنصة. الإدراج يخضع لمراجعة الإدارة وموافقتها. " + adminBase;
  } else if (/اسره طبيه|سرير طبي|كرسي متحرك|جهاز اكسجين|أجهزة أكسجين|معدات طبية|ما المعدات/.test(m)) {
    category = "equipment_types";
    reply = "تعرّف رفيق | RAFIQ بالمعدات التي يحتاجها المرضى وكبار السن، مثل الأسرّة الطبية والكراسي المتحركة وأجهزة الأكسجين، بحسب ما تراجعه الإدارة وتعتمده. صفحة المعدات: " + site + "/medical-equipment.html";
  } else if (/ما اهميه العلاج الفيزيائي|ما أهمية العلاج الفيزيائي|فوائد العلاج الفيزيائي|العلاج الفيزيائي مهم/.test(m)) {
    category = "physio_information";
    reply = "قد يساعد العلاج الفيزيائي بعض المرضى وكبار السن، ومنها حالات ما بعد العمليات، على استعادة الحركة وتحسين الوظيفة وتقليل بعض الآلام. يحدد المعالج المؤهل الخطة المناسبة بعد التقييم. صفحة رفيق | RAFIQ: " + site + "/physiotherapy.html";
  } else if (/ما هي الرعاية المنزلية|شو يعني رعاية منزلية|تعريف الرعاية المنزلية/.test(m)) {
    category = "home_care_definition";
    reply = "الرعاية المنزلية هي مساعدة صحية وشخصية للمريض أو المسن في منزله، وقد تشمل المساعدة اليومية أو التمريض وفق الحاجة وبالتنسيق مع الطبيب المعالج. رفيق | RAFIQ لا تؤكد توفر مقدم خدمة قبل مراجعة الإدارة.";
  } else if (/الفرق بين مقدم الرعاية والممرض|الفرق بين الممرض ومقدم الرعاية|شو الفرق بين مرافق وممرض/.test(m)) {
    category = "caregiver_vs_nurse";
    reply = "مقدّم الرعاية يساعد في الأنشطة اليومية مثل النظافة والإطعام والتنقل والمرافقة. أما الممرض فيؤدي الإجراءات التمريضية ضمن مؤهلاته وترخيصه وبالتنسيق مع الطبيب. عند الشك في نوع الخدمة، يُرجى الرجوع إلى الطبيب المعالج.";
  } else if (/مهام مقدم الرعاية|مهام مقدّم الرعاية|شو بيعمل مقدم الرعاية|مهام المرافق/.test(m)) {
    category = "caregiver_tasks";
    reply = "قد تشمل مهام مقدّم الرعاية المساعدة في الاستحمام والنظافة والإطعام وتغيير الحفاضات والتنقل والمرافقة وملاحظة أي تغيّر وإبلاغ العائلة. تُحدّد المهام والساعات مسبقاً مع الجهة المسؤولة، ولا يحل ذلك محل الرعاية التمريضية.";
  } else if (/الخدمات التمريضية|مهام الممرض|ماذا يفعل الممرض|شو بيعمل الممرض/.test(m)) {
    category = "nursing_tasks";
    reply = "قد تشمل الخدمات التمريضية قياس الضغط والسكر والعناية بالجروح والقسطرة والحقن والسيرومات، وفق اختصاص الممرض وترخيصه وتعليمات الطبيب المعالج. لا تُنفّذ أي إجراءات اعتماداً على إرشادات هذا الحساب وحدها.";
  } else if (/متى احتاج ممرض|متى أحتاج ممرض|ممرض بدل مقدم رعاية|ممرض ام مرافق/.test(m)) {
    category = "nurse_or_caregiver";
    reply = "عند الحاجة إلى إجراءات تمريضية مثل الحقن أو السيرومات أو القسطرة أو العناية بالجروح، يجب تقييم الحاجة من الطبيب المعالج واختيار ممرض مؤهل ومرخّص. مقدّم الرعاية يختص أساساً بالمساعدة اليومية.";
  } else if (/اختيار مقدم رعاية|اختار مقدم رعاية|كيف اختار مرافق|كيف أختار مقدم/.test(m)) {
    category = "caregiver_selection";
    reply = "تحقق من الخبرة والمؤهلات والمراجع، ومن الترخيص للممرضين، وناقش المهام والساعات بوضوح قبل الاتفاق. لا تعتبر أي تواصل مع رفيق | RAFIQ اعتماداً تلقائياً لأي مقدم رعاية.";
  } else if (/تجهيز البيت|ماذا اجهز|ماذا أجهز|طريح الفراش|مريض طريح/.test(m)) {
    category = "home_preparation";
    reply = "قد يفيد تجهيز سرير مناسب، وفراش للحد من ضغط الجلد، وإضاءة جيدة، وحمام آمن، ومواد النظافة والحفاضات، مع إبقاء تقرير الطبيب وقائمة الأدوية متاحة. اطلب من الفريق الطبي إرشادات تناسب حالة المريض.";
  } else if (/كيف اسجل|كيف أسجل|تسجيل مقدم|تسجيل ممرض|اريد العمل|أريد العمل|تقديم ملفي/.test(m)) {
    category = "caregiver_registration";
    reply = handoff("مراجعة طلب تسجيل أو تقديم ملف مقدم رعاية أو ممرض", "لا يوجد تسجيل عام أو توظيف عبر الموقع حالياً. يمكن للإدارة مراجعة بياناتك يدوياً، ولا يوجد وعد بقبول أو وظيفة.");
  } else if (/كم السعر|كم الاسعار|كم الأسعار|سعر السيرة|سعر cv|كم سعر cv|cover letter.*سعر/.test(m) && has(cv)) {
    category = "cv_pricing";
    reply = "عرض RAFIQ لفترة محدودة: السعر النهائي 35$ ويشمل إعداد السيرة الذاتية CV بثلاث نسخ لغوية: العربية والإنجليزية والفرنسية، إضافة إلى Cover Letter باللغة الإنجليزية. يمكن إضافة Cover Letter باللغة الفرنسية مقابل 7$ إضافية بدلاً من 16$. أي تفاصيل أخرى أو تأكيد الطلب تكون عبر الإدارة: " + adminBase;
  } else if (/كم تستغرق|متى تجهز|مدة تجهيز|وقت التسليم|turnaround/.test(m) && has(cv)) {
    category = "cv_timing";
    reply = handoff("تحديد مدة إنجاز خدمة السيرة الذاتية وخطاب التقديم", "تحدد الإدارة مدة الإنجاز بحسب الطلب؛ لا أؤكد موعداً من تلقاء نفسي.");
  } else if (/هل ارسل|هل أرسل|ارسل سيرتي|أرسل سيرتي|ابعث cv|ابعت السيرة/.test(m) && has(cv)) {
    category = "cv_documents";
    reply = handoff("تأكيد الدفع قبل استلام أي مستند شخصي لخدمة السيرة الذاتية", "يرجى عدم إرسال أي ملف أو مستند شخصي قبل تأكيد الإدارة للدفع. لا تشارك كلمة مرور Whish Money أو رمز OTP مع أي أحد.");
  } else if (/كيف اتواصل|كيف أتواصل|رقم الادارة|رقم الإدارة|واتساب الادارة|واتساب الإدارة|تيليغرام|telegram/.test(m)) {
    category = "contact";
    reply = "يمكنك التواصل مع إدارة رفيق | RAFIQ عبر واتساب: " + adminBase + " أو سؤال بوت تيليغرام: " + bot;
  } else {
    category = "general";
    audience = "customer";
    escalation = false;
    handoffReason = "";
    answerSummary = "تم تقديم توجيه عام آمن حول منصة RAFIQ.";
    reply = isFrench
      ? "Bienvenue chez RAFIQ | رفيق 💚 Je peux vous renseigner sur la plateforme, les laboratoires, l’imagerie médicale, la physiothérapie, les équipements médicaux et les services CV. Consultez la plateforme officielle : " + site + " Pour toute demande nécessitant une vérification humaine, contactez l’administration : " + adminBase
      : isEnglish
      ? "Welcome to RAFIQ | رفيق 💚 I can help with platform information, approved hospitals, laboratory and imaging directory status, physiotherapy, medical equipment, home-care information, and CV services. Browse the official platform: " + site + " For a question that needs a human review, contact management: " + adminBase
      : "أهلاً بك في رفيق | RAFIQ 💚 يمكنني مساعدتك بمعلومات المنصة، والمستشفيات المعتمدة، وحالة دليل المختبرات والتصوير الطبي، والعلاج الفيزيائي، والمعدات الطبية، والرعاية المنزلية، وخدمات السيرة الذاتية. تصفّح المنصة الرسمية: " + site + "\n\nاكتب سؤالك بالتحديد وسأجيبك ضمن المعلومات المعتمدة. وللمسائل التي تحتاج مراجعة بشرية، تواصل مع الإدارة: " + adminBase;
  }

  if (hasArabic) {
    reply = reply.split("https://t.me/RAFIQ_Care_Bot").join("__TELEGRAM_BOT_URL__")
      .split("رفيق | RAFIQ").join("__BRAND_TOKEN__")
      .split("RAFIQ").join("رفيق | RAFIQ")
      .split("__BRAND_TOKEN__").join("رفيق | RAFIQ")
      .split("__TELEGRAM_BOT_URL__").join("https://t.me/RAFIQ_Care_Bot");
  } else {
    reply = reply.split("رفيق | RAFIQ").join("RAFIQ");
  }

  return new Response(JSON.stringify({
    reply,
    mode: "rafiq_rules_v3",
    provider: "none",
    audience,
    category,
    escalation_required: escalation,
    handoff_channel: escalation ? "human_inbox_review" : "none"
  }), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}
