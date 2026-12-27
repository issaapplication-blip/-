const CLINICAL_API = "https://clinicaltrials.gov/api/v2/studies";
const CLINICAL_FIELDS = [
  "NCTId", "BriefTitle", "OverallStatus", "Condition", "BriefSummary",
  "LeadSponsorName", "StudyType", "Phase", "LocationCountry",
  "LocationFacility", "LocationCity", "StartDate", "CompletionDate",
  "LastUpdatePostDate"
].join(",");

export function sanitizeClinicalCondition(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[^\p{L}\p{N}\s.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120)
    .trim();
}

export function buildClinicalTrialsUrl(value, options = {}) {
  const condition = sanitizeClinicalCondition(value);
  if (condition.length < 2) throw new TypeError("Enter at least two letters or numbers.");
  const url = new URL(CLINICAL_API);
  url.searchParams.set("format", "json");
  url.searchParams.set("pageSize", "50");
  url.searchParams.set("countTotal", "true");
  url.searchParams.set("query.cond", condition);
  // Location search is deliberately broad; normalizeClinicalTrials enforces exact country.
  url.searchParams.set("query.locn", "Lebanon");
  url.searchParams.set("fields", CLINICAL_FIELDS);
  if (options.recruitingOnly === true) {
    url.searchParams.set("filter.overallStatus", "RECRUITING");
  }
  return url.toString();
}

export function normalizeClinicalTrials(payload) {
  const studies = Array.isArray(payload?.studies) ? payload.studies : [];
  return studies.map((study) => {
    const protocol = study?.protocolSection ?? {};
    const identification = protocol.identificationModule ?? {};
    const status = protocol.statusModule ?? {};
    const sponsor = protocol.sponsorCollaboratorsModule?.leadSponsor?.name ?? "";
    const locations = Array.isArray(protocol.contactsLocationsModule?.locations)
      ? protocol.contactsLocationsModule.locations
      : [];
    const lebanonLocations = locations
      .filter((location) => String(location?.country ?? "").trim().toLowerCase() === "lebanon")
      .map((location) => ({
        facility: String(location?.facility ?? "").trim(),
        city: String(location?.city ?? "").trim(),
        country: "Lebanon",
        status: String(location?.status ?? "").trim(),
      }))
      .filter((location) => location.facility || location.city);
    const nctId = String(identification.nctId ?? "").trim();
    if (!/^NCT\d{8}$/.test(nctId) || !lebanonLocations.length) return null;
    return {
      nctId,
      title: String(identification.briefTitle ?? identification.officialTitle ?? nctId).trim(),
      status: String(status.overallStatus ?? "UNKNOWN").trim(),
      lastUpdate: String(status.lastUpdatePostDateStruct?.date ?? "").trim(),
      startDate: String(status.startDateStruct?.date ?? "").trim(),
      completionDate: String(status.completionDateStruct?.date ?? "").trim(),
      sponsor: String(sponsor).trim(),
      conditions: Array.isArray(protocol.conditionsModule?.conditions)
        ? protocol.conditionsModule.conditions.map((x) => String(x)).slice(0, 6)
        : [],
      phases: Array.isArray(protocol.designModule?.phases)
        ? protocol.designModule.phases.map((x) => String(x)).slice(0, 4)
        : [],
      studyType: String(protocol.designModule?.studyType ?? "").trim(),
      summary: String(protocol.descriptionModule?.briefSummary ?? "").trim(),
      locations: lebanonLocations.slice(0, 8),
      sourceUrl: "https://clinicaltrials.gov/study/" + nctId,
    };
  }).filter(Boolean).slice(0, 10);
}

const COPY = {
  ar: {
    title: "الدراسات السريرية في لبنان",
    subtitle: "بحث معلوماتي في السجلات المنشورة على ClinicalTrials.gov، مع إظهار مواقع الدراسة المسجلة في لبنان فقط.",
    condition: "الحالة أو المرض أو التدخل البحثي",
    placeholder: "مثال: diabetes أو cancer أو physiotherapy",
    recruiting: "اعرض الدراسات التي حالتها «تستقبل مشاركين» فقط",
    search: "بحث في الدراسات",
    loading: "جارٍ البحث في السجل الرسمي…",
    empty: "لم نعثر على سجلات تتضمن موقعاً مسجلاً في لبنان لهذا البحث.",
    error: "تعذر تحميل النتائج الآن. تحقق من الاتصال ثم أعد المحاولة.",
    source: "فتح السجل الأصلي",
    sponsor: "الجهة الراعية",
    locations: "مواقع الدراسة في لبنان",
    updated: "آخر تحديث منشور",
    conditions: "الحالات",
    noSponsor: "غير مذكور",
    disclaimerTitle: "تنبيه مهم",
    disclaimer: "بيانات الدراسة يقدّمها الراعي أو الباحث ويحدّثها. إدراج الدراسة لا يعني أن الحكومة الأمريكية راجعت أو وافقت على سلامتها أو منهجيتها، كما أن حالة الاستقطاب قد تتغير. لا يقيّم RAFIQ الأهلية للمشاركة ولا ينظم التسجيل أو المواعيد؛ تواصل مباشرة مع فريق الدراسة وتحقق من التفاصيل قبل اتخاذ أي قرار.",
    sourceNote: "المصدر: المكتبة الوطنية الأمريكية للطب — ClinicalTrials.gov. نتائج بحثية معلوماتية وليست نصيحة طبية.",
    privacy: "تُرسل عبارة البحث إلى ClinicalTrials.gov مباشرةً لاسترجاع النتائج؛ لا يحفظ RAFIQ عبارة البحث أو بيانات صحية شخصية.",
    back: "العودة إلى خدمات RAFIQ",
    nct: "رقم الدراسة",
    status: "الحالة",
    recruiting: "تستقبل مشاركين",
    notRecruiting: "لم تبدأ بعد",
    active: "نشطة ولا تستقبل حالياً",
    completed: "مكتملة",
    other: "حالة أخرى",
  },
  en: {
    title: "Clinical studies in Lebanon",
    subtitle: "Search records published on ClinicalTrials.gov. Only studies with a registered site in Lebanon are shown.",
    condition: "Condition, disease, or research intervention",
    placeholder: "Example: diabetes, cancer, or physiotherapy",
    recruiting: "Show only studies marked as recruiting",
    search: "Search studies",
    loading: "Searching the official registry…",
    empty: "No records with a registered site in Lebanon were found for this search.",
    error: "Results could not be loaded. Check your connection and try again.",
    source: "Open original record",
    sponsor: "Lead sponsor",
    locations: "Study locations in Lebanon",
    updated: "Last posted update",
    conditions: "Conditions",
    noSponsor: "Not listed",
    disclaimerTitle: "Important notice",
    disclaimer: "Study information is submitted and updated by sponsors or investigators. Listing does not mean the U.S. government reviewed or approved the study's safety or scientific merit, and recruitment status can change. RAFIQ does not assess eligibility or arrange enrolment or appointments. Contact the study team directly and verify details before making a decision.",
    sourceNote: "Source: U.S. National Library of Medicine — ClinicalTrials.gov. Informational research records, not medical advice.",
    privacy: "Your search term is sent directly to ClinicalTrials.gov to retrieve results; RAFIQ does not store the search term or personal health data.",
    back: "Back to RAFIQ services",
    nct: "Study ID",
    status: "Status",
    recruiting: "Recruiting",
    notRecruiting: "Not yet recruiting",
    active: "Active, not recruiting",
    completed: "Completed",
    other: "Other status",
  },
  fr: {
    title: "Études cliniques au Liban",
    subtitle: "Recherchez les fiches publiées sur ClinicalTrials.gov. Seules les études ayant un site enregistré au Liban sont affichées.",
    condition: "Affection, maladie ou intervention étudiée",
    placeholder: "Exemple : diabète, cancer ou physiothérapie",
    recruiting: "Afficher uniquement les études indiquées comme recrutant",
    search: "Rechercher des études",
    loading: "Recherche dans le registre officiel…",
    empty: "Aucune fiche avec un site enregistré au Liban n’a été trouvée.",
    error: "Impossible de charger les résultats. Vérifiez la connexion et réessayez.",
    source: "Ouvrir la fiche originale",
    sponsor: "Promoteur principal",
    locations: "Sites de l’étude au Liban",
    updated: "Dernière mise à jour publiée",
    conditions: "Affections",
    noSponsor: "Non indiqué",
    disclaimerTitle: "Avis important",
    disclaimer: "Les informations sont soumises et mises à jour par les promoteurs ou chercheurs. La présence dans le registre ne signifie pas que le gouvernement américain a évalué ou approuvé la sécurité ou la valeur scientifique de l’étude. Le statut de recrutement peut changer. RAFIQ n’évalue pas l’éligibilité et n’organise ni inscription ni rendez-vous. Contactez directement l’équipe de l’étude et vérifiez les informations.",
    sourceNote: "Source : National Library of Medicine des États-Unis — ClinicalTrials.gov. Informations de recherche, pas un avis médical.",
    privacy: "Votre recherche est envoyée directement à ClinicalTrials.gov pour obtenir les résultats ; RAFIQ ne conserve ni la recherche ni des données de santé personnelles.",
    back: "Retour aux services RAFIQ",
    nct: "Identifiant",
    status: "Statut",
    recruiting: "Recrutement en cours",
    notRecruiting: "Pas encore de recrutement",
    active: "Active, sans recrutement",
    completed: "Terminée",
    other: "Autre statut",
  },
  it: {
    title: "Studi clinici in Libano",
    subtitle: "Cerca i record pubblicati su ClinicalTrials.gov. Sono mostrati solo gli studi con una sede registrata in Libano.",
    condition: "Condizione, malattia o intervento di ricerca",
    placeholder: "Esempio: diabete, cancro o fisioterapia",
    recruiting: "Mostra solo gli studi indicati come in reclutamento",
    search: "Cerca studi",
    loading: "Ricerca nel registro ufficiale…",
    empty: "Nessun record con una sede registrata in Libano trovato.",
    error: "Impossibile caricare i risultati. Controlla la connessione e riprova.",
    source: "Apri il record originale",
    sponsor: "Sponsor principale",
    locations: "Sedi dello studio in Libano",
    updated: "Ultimo aggiornamento pubblicato",
    conditions: "Condizioni",
    noSponsor: "Non indicato",
    disclaimerTitle: "Avviso importante",
    disclaimer: "Le informazioni sono inviate e aggiornate da sponsor o ricercatori. La presenza nel registro non significa che il governo degli Stati Uniti abbia esaminato o approvato la sicurezza o il valore scientifico dello studio. Lo stato di reclutamento può cambiare. RAFIQ non valuta l’idoneità e non organizza iscrizioni o appuntamenti. Contatta direttamente il team dello studio e verifica i dettagli.",
    sourceNote: "Fonte: National Library of Medicine degli Stati Uniti — ClinicalTrials.gov. Informazioni di ricerca, non consulenza medica.",
    privacy: "La ricerca viene inviata direttamente a ClinicalTrials.gov; RAFIQ non conserva il termine cercato né dati sanitari personali.",
    back: "Torna ai servizi RAFIQ",
    nct: "ID studio",
    status: "Stato",
    recruiting: "In reclutamento",
    notRecruiting: "Non ancora in reclutamento",
    active: "Attivo, non recluta",
    completed: "Completato",
    other: "Altro stato",
  },
  de: {
    title: "Klinische Studien im Libanon",
    subtitle: "Suche nach Einträgen auf ClinicalTrials.gov. Angezeigt werden nur Studien mit einem registrierten Standort im Libanon.",
    condition: "Erkrankung, Krankheit oder Forschungsintervention",
    placeholder: "Beispiel: Diabetes, Krebs oder Physiotherapie",
    recruiting: "Nur Studien anzeigen, die als rekrutierend gekennzeichnet sind",
    search: "Studien suchen",
    loading: "Suche im offiziellen Register…",
    empty: "Keine Einträge mit einem registrierten Standort im Libanon gefunden.",
    error: "Ergebnisse konnten nicht geladen werden. Verbindung prüfen und erneut versuchen.",
    source: "Originaleintrag öffnen",
    sponsor: "Hauptsponsor",
    locations: "Studienstandorte im Libanon",
    updated: "Letzte veröffentlichte Aktualisierung",
    conditions: "Erkrankungen",
    noSponsor: "Nicht angegeben",
    disclaimerTitle: "Wichtiger Hinweis",
    disclaimer: "Studieninformationen werden von Sponsoren oder Forschern eingereicht und aktualisiert. Ein Eintrag bedeutet nicht, dass die US-Regierung die Sicherheit oder wissenschaftliche Qualität geprüft oder genehmigt hat. Der Rekrutierungsstatus kann sich ändern. RAFIQ prüft keine Teilnahmeberechtigung und organisiert weder Anmeldung noch Termine. Wenden Sie sich direkt an das Studienteam und überprüfen Sie die Angaben.",
    sourceNote: "Quelle: U.S. National Library of Medicine — ClinicalTrials.gov. Forschungsinformationen, keine medizinische Beratung.",
    privacy: "Ihr Suchbegriff wird direkt an ClinicalTrials.gov gesendet; RAFIQ speichert weder den Suchbegriff noch persönliche Gesundheitsdaten.",
    back: "Zurück zu RAFIQ-Diensten",
    nct: "Studien-ID",
    status: "Status",
    recruiting: "Rekrutierung läuft",
    notRecruiting: "Noch keine Rekrutierung",
    active: "Aktiv, keine Rekrutierung",
    completed: "Abgeschlossen",
    other: "Anderer Status",
  },
  es: {
    title: "Estudios clínicos en el Líbano",
    subtitle: "Busque registros publicados en ClinicalTrials.gov. Solo se muestran estudios con un centro registrado en el Líbano.",
    condition: "Afección, enfermedad o intervención de investigación",
    placeholder: "Ejemplo: diabetes, cáncer o fisioterapia",
    recruiting: "Mostrar solo estudios indicados como en reclutamiento",
    search: "Buscar estudios",
    loading: "Buscando en el registro oficial…",
    empty: "No se encontraron registros con un centro registrado en el Líbano para esta búsqueda.",
    error: "No se pudieron cargar los resultados. Compruebe su conexión e inténtelo de nuevo.",
    source: "Abrir el registro original",
    sponsor: "Patrocinador principal",
    locations: "Ubicaciones del estudio en el Líbano",
    updated: "Última actualización publicada",
    conditions: "Afecciones",
    noSponsor: "No indicado",
    disclaimerTitle: "Aviso importante",
    disclaimer: "La información del estudio es presentada y actualizada por los patrocinadores o investigadores. La inclusión en el registro no significa que el Gobierno de Estados Unidos haya revisado o aprobado la seguridad o el valor científico del estudio; el estado de reclutamiento puede cambiar. RAFIQ no evalúa la elegibilidad ni organiza inscripciones o citas. Contacte directamente con el equipo del estudio y verifique los detalles antes de decidir.",
    sourceNote: "Fuente: Biblioteca Nacional de Medicina de Estados Unidos — ClinicalTrials.gov. Información de investigación, no asesoramiento médico.",
    privacy: "El término de búsqueda se envía directamente a ClinicalTrials.gov para recuperar resultados; RAFIQ no almacena el término ni datos personales de salud.",
    back: "Volver a los servicios de RAFIQ",
    nct: "Identificador del estudio",
    status: "Estado",
    notRecruiting: "Aún no está reclutando",
    active: "Activo, sin reclutamiento",
    completed: "Completado",
    other: "Otro estado",
  },
};
 
const STATUS_KEYS = {
  RECRUITING: "recruiting",
  NOT_YET_RECRUITING: "notRecruiting",
  ACTIVE_NOT_RECRUITING: "active",
  COMPLETED: "completed",
};

function currentCopy() {
  const language = String(document.documentElement.lang || "ar").slice(0, 2).toLowerCase();
  return COPY[language] || COPY.ar;
}

function setText(element, value) {
  if (element) element.textContent = value;
}

function applyLanguage() {
  const copy = currentCopy();
  document.querySelectorAll("[data-clinical-i18n]").forEach((element) => {
    const key = element.getAttribute("data-clinical-i18n");
    if (copy[key]) setText(element, copy[key]);
  });
  const input = document.getElementById("clinicalCondition");
  if (input) input.placeholder = copy.placeholder;
  document.title = copy.title + " | RAFIQ";
}

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined && text !== null) element.textContent = String(text);
  if (className) element.className = className;
  return element;
}

function statusText(status, copy) {
  return copy[STATUS_KEYS[status]] || copy.other;
}

function renderStudies(studies) {
  const results = document.getElementById("clinicalResults");
  const message = document.getElementById("clinicalMessage");
  const copy = currentCopy();
  results.replaceChildren();
  if (!studies.length) {
    setText(message, copy.empty);
    return;
  }
  setText(message, "");
  studies.forEach((study) => {
    const card = node("article", null, "study-card");
    const header = node("div", null, "study-head");
    header.append(node("h2", study.title));
    header.append(node("span", statusText(study.status, copy), "study-status"));
    card.append(header);
    card.append(node("p", copy.nct + ": " + study.nctId, "study-id"));
    if (study.sponsor) card.append(node("p", copy.sponsor + ": " + study.sponsor));
    if (study.conditions.length) card.append(node("p", copy.conditions + ": " + study.conditions.join("، ")));
    if (study.lastUpdate) card.append(node("p", copy.updated + ": " + study.lastUpdate, "study-muted"));
    const sites = node("div", null, "study-sites");
    sites.append(node("strong", copy.locations));
    study.locations.forEach((location) => {
      const label = [location.facility, location.city].filter(Boolean).join(" — ");
      sites.append(node("div", label || "Lebanon"));
    });
    card.append(sites);
    const link = node("a", copy.source, "study-link");
    link.href = study.sourceUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    card.append(link);
    results.append(card);
  });
}

async function searchStudies(event) {
  event.preventDefault();
  const input = document.getElementById("clinicalCondition");
  const message = document.getElementById("clinicalMessage");
  const button = document.getElementById("clinicalSearchButton");
  const copy = currentCopy();
  let url;
  try {
    url = buildClinicalTrialsUrl(input.value, {
      recruitingOnly: document.getElementById("clinicalRecruitingOnly").checked,
    });
  } catch {
    setText(message, copy.condition + ": " + copy.placeholder);
    input.focus();
    return;
  }
  button.disabled = true;
  button.textContent = copy.loading;
  setText(message, copy.loading);
  document.getElementById("clinicalResults").replaceChildren();
  try {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("ClinicalTrials.gov returned " + response.status);
    const payload = await response.json();
    renderStudies(normalizeClinicalTrials(payload));
  } catch {
    setText(message, copy.error);
  } finally {
    button.disabled = false;
    button.textContent = copy.search;
  }
}

if (typeof document !== "undefined") {
  const form = document.getElementById("clinicalSearchForm");
  if (form) {
    applyLanguage();
    document.addEventListener("rafiq:i18n", applyLanguage);
    form.addEventListener("submit", searchStudies);
  }
}
