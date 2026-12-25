// Source mirror of the live Kapso institution classifier used by the active WhatsApp workflow.
// Kapso function ID: fa6e677b-d0b4-469a-8203-7488b30bd0a9
// Live Kapso lock version: 25; keep synchronized with the deployed function.
// This function classifies inbound context only. The workflow sends manager notifications; this code does not send messages.
async function handler(request, env) {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ok:false,error:"method_not_allowed"}), {
      status:405, headers:{"Content-Type":"application/json; charset=utf-8"}
    });
  }

  const body = await request.json().catch(() => ({}));
  const ec = body.execution_context || {};
  const ecContext = ec.context || {};
  const vars = ec.vars || body.vars || {};
  const wa = body.whatsapp_context || body.context?.whatsapp_context || {};
  const conversation = wa.conversation || body.conversation || {};
  const messages = Array.isArray(wa.messages) ? wa.messages :
    Array.isArray(body.messages) ? body.messages : [];

  const inboundMessages = messages.filter(m =>
    String(m.direction || m.kapso?.direction || "").toLowerCase() === "inbound"
  );
  const latestInbound = inboundMessages.length ? inboundMessages[inboundMessages.length - 1] : {};
  const rawCandidate = vars.last_user_input ?? latestInbound.content ?? latestInbound.text?.body ??
    body.message ?? body.text ?? body.kapso?.content ?? "";
  const message = typeof rawCandidate === "string" ? rawCandidate.trim() :
    typeof rawCandidate?.body === "string" ? rawCandidate.body.trim() : "";

  const rawType = latestInbound.message_type || latestInbound.type ||
    latestInbound.kapso?.message_type || latestInbound.kapso?.type ||
    body.message_type || body.type || body.kapso?.message_type || body.kapso?.type || (message ? "text" : "unknown");
  const messageType = String(rawType).toLowerCase();
  const direction = String(body.direction || body.kapso?.direction || latestInbound.direction ||
    latestInbound.kapso?.direction || (vars.last_user_input ? "inbound" : "unknown")).toLowerCase();

  const contact = ecContext.contact || conversation.contact || body.contact || {};
  const phone = String(ecContext.phone_number || conversation.phone_number ||
    contact.wa_id || body.phone_number || body.from || latestInbound.from || "");
  const contactName = String(contact.name || contact.profile_name ||
    conversation.contact_name || conversation.name || body.contact_name || body.kapso?.contact_name ||
    latestInbound.kapso?.contact_name || "").trim();
  const source = String(body.source || body.kapso?.origin || latestInbound.kapso?.origin || "kapso_webhook_or_manual_test");
  const timestamp = String(body.timestamp || body.created_at || latestInbound.created_at ||
    latestInbound.timestamp || new Date().toISOString());

  const normalize = value => String(value || "").normalize("NFKC").toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/\s+/g, " ").trim();
  const n = normalize(message);
  const priorOutbound = messages.filter(m =>
    String(m.direction || m.kapso?.direction || "").toLowerCase() === "outbound"
  ).map(m => String(m.content || m.text?.body || "")).join("\n");
  const prior = normalize(priorOutbound);
  const combined = normalize(contactName + " " + priorOutbound + " " + message);

  const unsupportedTypes = new Set([
    "unsupported","unknown","audio","voice","image","video","sticker",
    "document","location","contact","reaction","interactive"
  ]);
  const unsupported = unsupportedTypes.has(messageType) ||
    /\[unsupported message\]|whatsapp error 131051|message type unknown|unsupported message/i.test(message) ||
    (!message && messageType !== "text");

  const hasArabic = /[\u0600-\u06FF]/.test(message);
  const hasLatin = /[a-z]/i.test(message);
  const hasFrench = !hasArabic && (/[àâçéèêëîïôûùüÿœæ]/i.test(message) || /\b(je|j'ai|nous|vous|une|des|les|pour|bonjour|merci|quel|quels|quelle|quelles|laboratoire|prise de sang|radiographie|scanner|échographie|kinésithérapie|matériel|fauteuil|notre|partenariat|collaborer)\b/i.test(message));
  const language = hasArabic ? "ar" : hasFrench ? "fr" : hasLatin ? "en" : "undetermined";

  const invitationPattern = /دعوه للتعاون|اعلان مجاني|اعلان مجاني لمختبر|صفحه تعريفيه|التعاون مع منصه|free listing|free basic profile|partnership invitation|cooperation proposal|invitation to collaborate/i;
  const invitationExists = invitationPattern.test(prior);
  const labPattern = /مختبر|مختبرات|تحاليل|تحليل|فحص دم|laborator|laboratoire|medical lab|lab lacam|medical analysis|blood test|blood work|\bcbc\b|\bfbc\b|\bnfs\b|\bhba1c\b|\btsh\b|bilan sanguin|prise de sang|hémogramme|hemogramme|analyse de laboratoire/i;
  const radiologyPattern = /تصوير|اشعه|رنين|طبقي|ايكو|radiolog|imagerie|imaging|mri|ct scan|medical imaging|radiographie|échographie|echographie|scanner|\birm\b|\btdm\b|mammographie|doppler/i;
  const physioPattern = /علاج طبيعي|علاج فيزيائي|physio|physical therapy|physiotherapy|kinésithérapie|kinesitherapie|rééducation|reeducation|réadaptation|readaptation/i;
  const equipmentPattern = /معدات طبيه|معدات|كرسي متحرك|سرير طبي|medical equipment|wheelchair|hospital bed|matériel médical|équipement médical|équipements médicaux|equipements medicaux|fournisseur de matériel médical|fournisseur de materiel medical|fournisseur d'équipement médical|fournisseur d'equipement medical|fauteuil roulant|déambulateur|deambulateur|concentrateur d'oxygène|concentrateur d'oxygene/i;
  const matchedTypes = [
    labPattern.test(combined) ? "laboratory" : null,
    radiologyPattern.test(combined) ? "radiology_center" : null,
    physioPattern.test(combined) ? "physiotherapy_center" : null,
    equipmentPattern.test(combined) ? "medical_equipment_provider" : null
  ].filter(Boolean);
  const declaredType = String(body.organization_type || body.institution_type || "").toLowerCase();
  const validDeclaredTypes = new Set(["laboratory","radiology_center","physiotherapy_center","medical_equipment_provider"]);
  const institutionType = validDeclaredTypes.has(declaredType) ? declaredType :
    matchedTypes.length === 1 ? matchedTypes[0] :
    matchedTypes.length > 1 ? "multiple_or_ambiguous" : "unknown";
  const normalizedPhone = phone.replace(/\D/g, "");
  const knownInstitutionPhones = new Set([
    "9616206032",
    "96178837501",
    "9611545733",
    "9613999078",
    "9611272714",
    "96181463485"
  ]);
  const knownInstitutionName = /HBC|CEMA|Chiah|Midtown Medical Center|City Medical Laboratories|Middle East Medical Laboratory/i.test(contactName);
  const customerInformationQuestion =
    /هل يوجد لديكم|هل عندكم|عندكم مختبر|وين في مختبر|اين يوجد مختبر|أين يوجد مختبر|ابحث عن مختبر|بدي مختبر|اريد مختبر|أريد مختبر|مختبر في طرابلس|مختبرات في طرابلس|هل يوجد.*(مختبر|تصوير|اشعه|علاج فيزيائي|معدات)|where can i find|do you have.*(lab|laboratory|imaging|radiology)|i am looking for a lab|i need a lab|looking for a center|where is a laboratory|je cherche un laboratoire|je cherche un centre|je voudrais trouver|où trouver un laboratoire|ou trouver un laboratoire|avez-vous un laboratoire|avez vous un laboratoire|y a-t-il un laboratoire|je cherche une radiographie|je veux faire une prise de sang/i.test(n);
  const explicitInstitutionClaim =
    /we are a lab|we are a laboratory|our laboratory|our lab|we are a (?:radiology|imaging|physiotherapy) center|our center|our medical center|we provide medical equipment|we are a medical equipment supplier|our equipment company|fournisseur de matériel médical|fournisseur de materiel medical|nous sommes un fournisseur|nous sommes un laboratoire|notre laboratoire|nous sommes un centre|notre centre médical|notre centre medical|nous souhaitons collaborer|nous voulons collaborer|nous souhaitons rejoindre rafiq|rejoindre rafiq|نحن مختبر|مختبرنا|نحن مركز|مركزنا|نرغب بالتعاون|نريد الانضمام|نحن مركز تصوير|مركز التصوير لدينا/i.test(n);
  const verifiedInstitutionIdentity =
    knownInstitutionPhones.has(normalizedPhone) || knownInstitutionName ||
    Boolean(body.organization_name || body.institution_name || body.organization_type || body.institution_type);
  const institutionContext = !customerInformationQuestion && (verifiedInstitutionIdentity || invitationExists || explicitInstitutionClaim);

  let intent = "unclassified";
  let confidence = 0.2;
  let status = "needs_human_review";
  let recommendedAction = "human_review";
  let reasons = [];
  let missingFields = [];
  let riskFlags = [];
  let suggestedReply = null;

  if (direction !== "inbound") {
    intent = "direction_not_confirmed_inbound";
    confidence = 1;
    status = "not_safe_to_process";
    recommendedAction = "verify_message_direction_and_replay_as_inbound";
    reasons.push("Message direction is not positively established as inbound.");
    riskFlags.push("direction_uncertain_or_outbound");
  } else if (unsupported) {
    intent = "unsupported_or_non_text_message";
    confidence = 1;
    status = "cannot_interpret";
    recommendedAction = "human_review_original_media_or_transport_error";
    reasons.push("The payload is non-text, unsupported, empty, or contains an unsupported-message marker.");
    riskFlags.push("message_content_not_reliably_readable");
  } else if (!message) {
    intent = "empty_or_missing_message";
    confidence = 1;
    status = "cannot_interpret";
    recommendedAction = "human_review_missing_payload";
    missingFields.push("readable_inbound_message");
  } else if (customerInformationQuestion) {
    intent = "customer_service_information_request";
    confidence = 0.97;
    status = "information_request";
    recommendedAction = "approved_faq_response";
    reasons.push("The sender is asking as a customer about service availability or location, not replying as an institution.");
  } else if (!institutionContext) {
    intent = "institution_context_not_established";
    confidence = 0.45;
    status = "context_unverified";
    recommendedAction = "human_review_contact_identity_and_previous_outreach";
    reasons.push("No prior invitation, institution type, or verified organization identity was supplied.");
    missingFields.push("institution_identity", "prior_outreach_context");
  } else if (/سوف نعاود الاتصال|نعاود الاتصال|نتصل بكم لاحقا|لاحقا|عاودوا الاتصال|call you back|contact you later|later/i.test(n)) {
    intent = "callback_later";
    confidence = 0.97;
    status = "deferred";
    recommendedAction = "respect_deferment_no_automatic_followup";
    reasons.push("The contact indicated that they will respond or call later.");
  } else if (/thank you for contacting|let us know how we can help|how can we help|شكرا لتواصلكم|شكرا لاتصالكم|كيف يمكننا مساعدتكم|كيف نساعدكم/i.test(n)) {
    intent = "automated_or_initial_greeting";
    confidence = 0.99;
    status = "greeting_not_acceptance";
    recommendedAction = "record_greeting_wait_for_substantive_response";
    reasons.push("A generic greeting is not agreement, acceptance, or a partnership commitment.");
  } else if (/لا نرغب|غير مهتم|لسنا مهتمين|لا يناسب|نعتذر عن عدم|no thanks|not interested|decline/i.test(n)) {
    intent = "declined";
    confidence = 0.97;
    status = "declined";
    recommendedAction = "record_decline_and_suppress_unsolicited_followup";
    reasons.push("An explicit negative response was detected.");
  } else if (/خصم|نسبه|discount|percentage|terms|شرط|شروط|cost|fee|price|سعر|رسوم|عموله|عمولة/i.test(n)) {
    intent = "commercial_terms_question";
    confidence = 0.93;
    status = "commercial_terms_require_admin";
    recommendedAction = "admin_must_confirm_institution_specific_terms";
    reasons.push("Commercial terms cannot be inferred or promised by the classifier.");
    riskFlags.push("unapproved_commercial_commitment");
  } else if (/نعم|موافق|مهتم|نتعاون|بالتأكيد|يسعدنا التعاون|yes|agree|sure|we are interested|we're interested|happy to collaborate|we would like to collaborate|we wish to partner|we want to join|would like to partner|want to partner|would like to join|wish to collaborate|partner with rafiq|nous souhaitons collaborer|nous voulons collaborer|nous souhaitons rejoindre|rejoindre rafiq|nous sommes intéressés|nous sommes interesses|نرغب بالتعاون|نرغب في التعاون|نريد التعاون|نرغب بالانضمام/i.test(n)) {
    intent = "positive_interest_not_formal_approval";
    confidence = 0.9;
    status = "interest_only_unverified";
    recommendedAction = "admin_verify_authorized_representative_and_terms";
    reasons.push("Positive wording may indicate interest but does not establish authorized institutional approval.");
    missingFields.push("authorized_representative", "approved_terms", "formal_confirmation");
    riskFlags.push("do_not_mark_as_partner_or_publish");
  } else if (/نقبل التعاون|نوافق على التعاون|اعتمدوا|تمت الموافقه|تمت الموافقة|we formally accept|officially approved|we accept the partnership/i.test(n)) {
    intent = "claimed_formal_acceptance_requires_verification";
    confidence = 0.9;
    status = "claimed_acceptance_unverified";
    recommendedAction = "admin_verify_authority_and_record_written_approval";
    reasons.push("The message claims acceptance, but authority, scope, and final terms must be verified by management.");
    missingFields.push("authorized_representative", "final_terms", "written_approval_record");
    riskFlags.push("no_automatic_partner_activation");
  } else if (/عنوان|هاتف|رقم|خدمات|معلومات|details|information|services|address|phone|contact person|اسم المسؤول|اسم المدير|our lab|our laboratory|our center|notre laboratoire|notre centre|nos services|nos coordonnées|nos coordonnees/i.test(n)) {
    intent = "profile_details_exchange";
    confidence = 0.86;
    status = "details_require_verification";
    recommendedAction = "extract_fields_then_verify_with_admin";
    reasons.push("Contact or profile details need source verification before they are stored as approved or published.");
    missingFields.push("authoritative_source_for_each_submitted_detail");
  } else if (/ما هي رفيق|ما هي منصة|الخدمات المقدمه|شو الخدمات|what is rafiq|what services/i.test(n)) {
    intent = "asks_about_platform_or_services";
    confidence = 0.88;
    status = "information_request";
    recommendedAction = "admin_or_approved_faq_response";
    reasons.push("This is an information request, not a partnership acceptance.");
  } else {
    intent = "institution_reply_unclear";
    confidence = 0.4;
    status = "needs_human_review";
    recommendedAction = "human_review_and_draft_only";
    reasons.push("No safe high-confidence intent rule matched.");
    missingFields.push("clarified_intent");
  }

  if (!contactName) missingFields.push("contact_or_institution_name");
  if (!phone) missingFields.push("contact_phone");
  if (!priorOutbound && !invitationExists) missingFields.push("outreach_history");
  if (institutionType === "unknown" || institutionType === "multiple_or_ambiguous") {
    missingFields.push("verified_institution_type");
  }

  const unique = arr => [...new Set(arr)];
  const record = {
    source,
    received_at: timestamp,
    contact: {name: contactName || null, phone: phone || null},
    direction,
    intent,
    confidence,
    language,
    institution_type: institutionType,
    is_institution_context: institutionContext,
    route_to_admin: institutionContext,
    status,
    evidence: {
      inbound_text: message.slice(0,3000),
      message_type: messageType,
      invitation_context_found: invitationExists,
      prior_outbound_excerpt: priorOutbound.slice(-1800) || null,
      message_history_count: messages.length,
      conversation_id: ecContext.conversation_id || conversation.id || body.conversation_id || null
    },
    missing_fields: unique(missingFields),
    risk_flags: unique(riskFlags),
    recommended_action: recommendedAction,
    suggested_reply: suggestedReply,
    admin_approval_required: true,
    auto_reply_allowed: false,
    external_send_allowed: false
  };

  return new Response(JSON.stringify({
    ok: true,
    version: "rafiq_institution_review_v2",
    mode: "isolated_review_only",
    record,
    safety: {
      no_external_message_sent: true,
      no_discount_or_contract_inferred: true,
      no_institution_acceptance_inferred: true,
      no_partner_activation: true,
      human_review_required: true
    }
  }), {
    headers: {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}
  });
}
