export type HandoffLanguage = "ar" | "en" | "fr";

/**
 * Build a customer-controlled WhatsApp handoff. This only opens a prefilled
 * draft; it does not send a message, call WhatsApp, or persist customer data.
 */
export function buildWhatsAppHandoffUrl(baseUrl: string, details: string, language: HandoffLanguage): string {
  const base = String(baseUrl || "").trim();
  if (base !== "https://wa.me/96181506299") throw new Error("unapproved_whatsapp_handoff_destination");

  const labels = language === "fr"
    ? "Demande RAFIQ\nNom complet :\nÂge :\nRégion :\nService demandé :\nNom exact de l’analyse, de l’examen ou de l’équipement :"
    : language === "en"
    ? "RAFIQ request\nFull name:\nAge:\nArea:\nRequested service:\nExact test, examination, or equipment:"
    : "طلب RAFIQ\nالاسم الكامل:\nالعمر:\nالمنطقة:\nالخدمة المطلوبة:\nاسم الفحص أو التصوير أو المعدات بدقة:";

  const supplied = String(details || "").trim().slice(0, 900);
  const privacyNote = language === "fr"
    ? "\nN’envoyez pas de dossier médical, de résultat ni de photo d’ordonnance."
    : language === "en"
    ? "\nDo not send medical records, test results, or prescription photos."
    : "\nلا ترسل ملفات طبية أو نتائج فحوصات أو صور وصفات.";
  const message = supplied ? labels + "\n\nInformations saisies dans Telegram :\n" + supplied + privacyNote : labels + privacyNote;
  return base + "?text=" + encodeURIComponent(message);
}
