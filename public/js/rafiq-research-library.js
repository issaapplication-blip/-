const PUBMED_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";
const OPENALEX_BASE = "https://api.openalex.org/works";
const CATEGORY_TERMS = {
  all: "",
  labs: "clinical laboratory testing diagnostics quality control",
  imaging: "medical imaging radiology diagnostic imaging patient safety",
  physio: "physical therapy physiotherapy rehabilitation clinical practice",
  equipment: "medical devices home medical equipment assistive devices",
};
const CACHE = new Map();

export function sanitizeResearchQuery(value) {
  const raw = String(value ?? "");
  if (/@/.test(raw) || /(?:\\+?\\d[\\s().-]*){8,}/.test(raw)) throw new TypeError("Do not enter personal identifiers.");
  const query = raw
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[^\p{L}\p{N}\s.,:;()'"+\/-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120)
    .trim();
  if (/@/.test(query) || /\b\d{7,}\b/.test(query)) throw new TypeError("Do not enter personal identifiers.");
  if (query.length < 2) throw new TypeError("Enter at least two letters or numbers.");
  return query;
}

export function buildPubMedSearchUrl(query) {
  const clean = sanitizeResearchQuery(query);
  const url = new URL("esearch.fcgi", PUBMED_BASE);
  url.searchParams.set("db", "pubmed");
  url.searchParams.set("term", clean);
  url.searchParams.set("retmode", "json");
  url.searchParams.set("retmax", "8");
  url.searchParams.set("sort", "relevance");
  url.searchParams.set("tool", "rafiq_research_library");
  return url.toString();
}

export function buildPubMedSummaryUrl(ids) {
  const safeIds = Array.isArray(ids) ? ids.map((id) => String(id)).filter((id) => /^\d+$/.test(id)).slice(0, 8) : [];
  if (!safeIds.length) throw new TypeError("At least one PubMed ID is required.");
  const url = new URL("esummary.fcgi", PUBMED_BASE);
  url.searchParams.set("db", "pubmed");
  url.searchParams.set("id", safeIds.join(","));
  url.searchParams.set("retmode", "json");
  url.searchParams.set("tool", "rafiq_research_library");
  return url.toString();
}

export function buildOpenAlexSearchUrl(query) {
  const clean = sanitizeResearchQuery(query);
  const url = new URL(OPENALEX_BASE);
  url.searchParams.set("search", clean);
  url.searchParams.set("per-page", "8");
  url.searchParams.set("sort", "publication_date:desc");
  url.searchParams.set("select", "id,doi,display_name,publication_year,publication_date,type,authorships,primary_location,open_access,best_oa_location,cited_by_count,abstract_inverted_index");
  return url.toString();
}

function cleanText(value, max = 500) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function safeHttpUrl(value) {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function doiFromArticleIds(articleIds) {
  if (!Array.isArray(articleIds)) return "";
  const item = articleIds.find((entry) => String(entry?.idtype ?? "").toLowerCase() === "doi");
  const doi = cleanText(item?.value, 160);
  return /^10\.\d{4,9}\/[\w.()\/:;-]+$/i.test(doi) ? doi : "";
}

export function normalizePubMedSummary(payload) {
  const result = payload?.result ?? {};
  const ids = Array.isArray(result.uids) ? result.uids : [];
  return ids.slice(0, 8).map((id) => {
    const item = result[String(id)] ?? {};
    const doi = doiFromArticleIds(item.articleids);
    const pmcItem = Array.isArray(item.articleids) ? item.articleids.find((entry) => String(entry?.idtype ?? "").toLowerCase() === "pmc") : null;
    const pmcId = cleanText(pmcItem?.value, 20);
    const authors = Array.isArray(item.authors) ? item.authors.map((author) => cleanText(author?.name, 90)).filter(Boolean).slice(0, 4) : [];
    return {
      key: doi ? "doi:" + doi.toLowerCase() : "pmid:" + String(id),
      title: cleanText(item.title, 500),
      authors,
      year: cleanText(item.pubdate, 30).match(/\b(?:19|20)\d{2}\b/)?.[0] ?? "",
      journal: cleanText(item.fulljournalname || item.source, 180),
      doi,
      citations: null,
      openAccess: false,
      abstract: "",
      source: "PubMed",
      sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/" + encodeURIComponent(String(id)) + "/",
      fullTextUrl: /^PMC\\d+$/.test(pmcId) ? "https://pmc.ncbi.nlm.nih.gov/articles/" + encodeURIComponent(pmcId) + "/" : "",
    };
  }).filter((item) => item.title);
}

export function reconstructOpenAlexAbstract(index) {
  if (!index || typeof index !== "object" || Array.isArray(index)) return "";
  const words = [];
  for (const [word, positions] of Object.entries(index)) {
    if (!Array.isArray(positions)) continue;
    for (const position of positions) {
      if (Number.isInteger(position) && position >= 0 && position < 12000) words[position] = word;
    }
  }
  return words.filter(Boolean).join(" ").slice(0, 1000);
}

export function normalizeOpenAlexWorks(payload) {
  const works = Array.isArray(payload?.results) ? payload.results : [];
  return works.slice(0, 8).map((work) => {
    const doiUrl = safeHttpUrl(work?.doi);
    const doi = doiUrl ? doiUrl.replace(/^https?:\/\/doi\.org\//i, "") : "";
    const authors = Array.isArray(work?.authorships)
      ? work.authorships.map((entry) => cleanText(entry?.author?.display_name, 90)).filter(Boolean).slice(0, 4)
      : [];
    const journal = cleanText(work?.primary_location?.source?.display_name, 180);
    const oaUrl = safeHttpUrl(work?.best_oa_location?.pdf_url || work?.best_oa_location?.landing_page_url || work?.open_access?.oa_url);
    const id = cleanText(work?.id, 180);
    return {
      key: doi ? "doi:" + doi.toLowerCase() : "openalex:" + id,
      title: cleanText(work?.display_name, 500),
      authors,
      year: cleanText(work?.publication_year, 4),
      journal,
      doi,
      citations: Number.isFinite(Number(work?.cited_by_count)) ? Number(work.cited_by_count) : null,
      openAccess: work?.open_access?.is_oa === true,
      abstract: reconstructOpenAlexAbstract(work?.abstract_inverted_index),
      source: "OpenAlex",
      sourceUrl: safeHttpUrl(id),
      fullTextUrl: oaUrl,
    };
  }).filter((item) => item.title && item.sourceUrl);
}

export function mergeResearchResults(groups) {
  const merged = new Map();
  for (const item of groups.flat()) {
    const key = item.key || item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const current = merged.get(key);
    if (!current) {
      merged.set(key, { ...item, sources: [item.source] });
      continue;
    }
    current.sources = Array.from(new Set([...current.sources, item.source]));
    if (!current.abstract && item.abstract) current.abstract = item.abstract;
    if (!current.fullTextUrl && item.fullTextUrl) current.fullTextUrl = item.fullTextUrl;
    if (!current.doi && item.doi) current.doi = item.doi;
    if (!current.authors.length && item.authors.length) current.authors = item.authors;
  }
  return Array.from(merged.values()).sort((a, b) => Number(b.year || 0) - Number(a.year || 0)).slice(0, 14);
}

async function fetchJson(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Research source returned " + response.status);
  return response.json();
}

export async function searchPubMed(query) {
  const search = await fetchJson(buildPubMedSearchUrl(query));
  const ids = search?.esearchresult?.idlist;
  if (!Array.isArray(ids) || !ids.length) return [];
  const summary = await fetchJson(buildPubMedSummaryUrl(ids));
  return normalizePubMedSummary(summary);
}

export async function searchOpenAlex(query) {
  const payload = await fetchJson(buildOpenAlexSearchUrl(query));
  return normalizeOpenAlexWorks(payload);
}

const COPY = {
  ar: {
    title: "المكتبة الطبية والعلمية", subtitle: "ابحث عن الدراسات والأبحاث المنشورة في قواعد بيانات علمية مفتوحة، مع روابط مباشرة إلى السجلات الأصلية.",
    queryLabel: "موضوع البحث أو الكلمات المفتاحية", placeholder: "مثال: laboratory quality control", specialtyLabel: "الاختصاص",
    categories: ["كل الاختصاصات", "المختبرات الطبية", "الأشعة والتصوير الطبي", "العلاج الفيزيائي", "المعدات الطبية"],
    search: "بحث في المصادر العلمية", loading: "جارٍ البحث في PubMed وOpenAlex…",
    empty: "لم تظهر نتائج مطابقة. جرّب كلمات مفتاحية إنجليزية أو مصطلحاً طبياً أكثر تحديداً.",
    error: "تعذر الاتصال بالمصادر العلمية حالياً. حاول مجدداً لاحقاً.", partial: "ظهرت نتائج من مصدر واحد؛ قد يكون المصدر الآخر غير متاح مؤقتاً.",
    noticeTitle: "حدود الاستخدام والخصوصية",
    notice: "هذه المكتبة للبحث والاطلاع فقط. لا تقدم تشخيصاً أو تفسيراً لنتائج التحاليل أو توصيات علاجية، ولا تعتمد المراكز أو الأسعار. لا تكتب أسماء المرضى أو أرقام الهواتف أو أي معلومات صحية أو شخصية يمكن أن تكشف هوية شخص.",
    privacy: "تُرسل عبارة البحث مباشرة إلى PubMed وOpenAlex لاسترجاع السجلات. لا يحفظ RAFIQ عبارات البحث أو بيانات المرضى.",
    sources: "المصادر: PubMed / U.S. National Library of Medicine وOpenAlex. قد تختلف تغطية البيانات وتواريخ تحديثها؛ راجع السجل الأصلي دائماً.",
    clinical: "الانتقال إلى سجل الدراسات السريرية في لبنان", back: "العودة إلى خدمات RAFIQ",
    authors: "المؤلفون", journal: "المجلة", year: "سنة النشر", doi: "المعرّف الرقمي DOI", citations: "الاستشهادات",
    openAccess: "وصول مفتوح", source: "المصدر الأصلي", fullText: "النص الكامل / الوصول المفتوح",
    noAbstract: "لا يتوفر ملخص في بيانات المصدر المسترجعة.", privacyError: "لا ترسل معلومات تعريفية أو بيانات مريض. استخدم كلمات بحث عامة فقط.",
  },
  en: {
    title: "Medical and scientific research library", subtitle: "Search published research in open scholarly databases and follow links to the original records.",
    queryLabel: "Research topic or keywords", placeholder: "Example: laboratory quality control", specialtyLabel: "Specialty",
    categories: ["All specialties", "Medical laboratories", "Medical imaging", "Physiotherapy", "Medical equipment"],
    search: "Search scholarly sources", loading: "Searching PubMed and OpenAlex…",
    empty: "No matching records. Try English keywords or a more specific medical term.",
    error: "The research sources are temporarily unavailable. Please try again later.",
    partial: "Results loaded from one source; the other source may be temporarily unavailable.",
    noticeTitle: "Use and privacy limits",
    notice: "This library is for research discovery only. It does not diagnose, interpret test results, recommend treatment, or approve centers or prices. Do not enter patient names, phone numbers, or identifiable personal or health information.",
    privacy: "Your search is sent directly to PubMed and OpenAlex. RAFIQ does not store search terms or patient data.",
    sources: "Sources: PubMed / U.S. National Library of Medicine and OpenAlex. Coverage and update dates vary; always check the original record.",
    clinical: "Open clinical studies registered in Lebanon", back: "Back to RAFIQ services",
    authors: "Authors", journal: "Journal", year: "Publication year", doi: "DOI", citations: "Citations",
    openAccess: "Open access", source: "Original record", fullText: "Full text / open access",
    noAbstract: "No abstract was available in the retrieved source metadata.", privacyError: "Do not send personal identifiers or patient data. Use general search terms only.",
  },
  fr: {
    title: "Bibliothèque médicale et scientifique", subtitle: "Recherchez des publications dans des bases scientifiques ouvertes et consultez les notices originales.",
    queryLabel: "Sujet de recherche ou mots-clés", placeholder: "Exemple : contrôle qualité laboratoire", specialtyLabel: "Spécialité",
    categories: ["Toutes les spécialités", "Laboratoires médicaux", "Imagerie médicale", "Physiothérapie", "Équipement médical"],
    search: "Rechercher", loading: "Recherche dans PubMed et OpenAlex…",
    empty: "Aucun résultat. Essayez des mots-clés anglais plus précis.", error: "Les sources sont temporairement indisponibles. Réessayez plus tard.",
    partial: "Résultats d’une seule source ; l’autre peut être temporairement indisponible.", noticeTitle: "Limites et confidentialité",
    notice: "Cette bibliothèque sert uniquement à découvrir des publications. Elle ne diagnostique pas, n’interprète pas les analyses, ne recommande pas de traitement et n’approuve ni centres ni prix. N’entrez aucune donnée personnelle ou médicale identifiable.",
    privacy: "La recherche est envoyée directement à PubMed et OpenAlex. RAFIQ ne conserve pas les recherches ni les données des patients.",
    sources: "Sources : PubMed / U.S. National Library of Medicine et OpenAlex. Vérifiez toujours la notice originale.",
    clinical: "Études cliniques au Liban", back: "Retour aux services RAFIQ", authors: "Auteurs", journal: "Revue", year: "Année", doi: "DOI", citations: "Citations",
    openAccess: "Accès ouvert", source: "Notice originale", fullText: "Texte intégral", noAbstract: "Aucun résumé disponible dans les métadonnées récupérées.",
    privacyError: "N’envoyez aucune donnée personnelle ou médicale identifiable.",
  },
  it: {
    title: "Biblioteca medica e scientifica", subtitle: "Cerca pubblicazioni in banche dati scientifiche aperte e consulta i record originali.",
    queryLabel: "Argomento o parole chiave", placeholder: "Esempio: controllo qualità laboratorio", specialtyLabel: "Specialità",
    categories: ["Tutte le specialità", "Laboratori medici", "Imaging medico", "Fisioterapia", "Attrezzature mediche"],
    search: "Cerca", loading: "Ricerca in PubMed e OpenAlex…",
    empty: "Nessun risultato. Prova parole chiave inglesi più specifiche.", error: "Le fonti non sono disponibili al momento. Riprova più tardi.",
    partial: "Risultati da una sola fonte; l’altra potrebbe essere temporaneamente non disponibile.", noticeTitle: "Limiti e privacy",
    notice: "Questa biblioteca serve solo a trovare pubblicazioni. Non formula diagnosi, non interpreta analisi, non consiglia trattamenti e non approva centri o prezzi. Non inserire dati personali o sanitari identificabili.",
    privacy: "La ricerca viene inviata direttamente a PubMed e OpenAlex. RAFIQ non memorizza le ricerche o i dati dei pazienti.",
    sources: "Fonti: PubMed / U.S. National Library of Medicine e OpenAlex. Controlla sempre il record originale.",
    clinical: "Studi clinici in Libano", back: "Torna ai servizi RAFIQ", authors: "Autori", journal: "Rivista", year: "Anno", doi: "DOI", citations: "Citazioni",
    openAccess: "Accesso aperto", source: "Record originale", fullText: "Testo completo", noAbstract: "Nessun abstract disponibile nei metadati recuperati.",
    privacyError: "Non inviare dati personali o sanitari identificabili.",
  },
  de: {
    title: "Medizinische und wissenschaftliche Bibliothek", subtitle: "Durchsuchen Sie veröffentlichte Forschung in offenen wissenschaftlichen Datenbanken.",
    queryLabel: "Forschungsthema oder Stichwörter", placeholder: "Beispiel: Labor-Qualitätskontrolle", specialtyLabel: "Fachgebiet",
    categories: ["Alle Fachgebiete", "Medizinische Labore", "Medizinische Bildgebung", "Physiotherapie", "Medizinische Geräte"],
    search: "Wissenschaftliche Quellen durchsuchen", loading: "Suche in PubMed und OpenAlex…",
    empty: "Keine passenden Einträge. Versuchen Sie präzisere englische Suchbegriffe.",
    error: "Die Quellen sind vorübergehend nicht verfügbar. Bitte später erneut versuchen.",
    partial: "Ergebnisse aus einer Quelle; die andere ist möglicherweise vorübergehend nicht verfügbar.",
    noticeTitle: "Nutzung und Datenschutz",
    notice: "Diese Bibliothek dient nur der Recherche. Sie stellt keine Diagnosen, interpretiert keine Laborwerte und empfiehlt keine Behandlung. Geben Sie keine identifizierenden persönlichen oder medizinischen Daten ein.",
    privacy: "Ihre Suchanfrage wird direkt an PubMed und OpenAlex gesendet. RAFIQ speichert weder Suchanfragen noch Patientendaten.",
    sources: "Quellen: PubMed / U.S. National Library of Medicine und OpenAlex. Prüfen Sie immer den Originaleintrag.",
    clinical: "Klinische Studien im Libanon", back: "Zurück zu RAFIQ-Diensten", authors: "Autoren", journal: "Zeitschrift", year: "Jahr", doi: "DOI", citations: "Zitationen",
    openAccess: "Open Access", source: "Originaleintrag", fullText: "Volltext / Open Access", noAbstract: "In den abgerufenen Metadaten war kein Abstract verfügbar.",
    privacyError: "Geben Sie keine identifizierenden persönlichen oder medizinischen Daten ein.",
  },
};

function currentCopy() {
  const language = String(document.documentElement.lang || "ar").slice(0, 2).toLowerCase();
  return COPY[language] || COPY.ar;
}

function applyLanguage() {
  const copy = currentCopy();
  document.querySelectorAll("[data-research-i18n]").forEach((element) => {
    const key = element.getAttribute("data-research-i18n");
    if (copy[key]) element.textContent = copy[key];
  });
  const input = document.getElementById("researchQuery");
  const select = document.getElementById("researchSpecialty");
  if (input) input.placeholder = copy.placeholder;
  if (select) Array.from(select.options).forEach((option, index) => {
    if (copy.categories[index]) option.textContent = copy.categories[index];
  });
  document.title = copy.title + " | RAFIQ";
}

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value !== undefined && value !== null) element.textContent = String(value);
  if (className) element.className = className;
  return element;
}

function addMeta(card, label, value) {
  if (!value && value !== 0) return;
  card.append(node("p", label + ": " + value, "meta"));
}

function addLink(container, label, url) {
  let safe = "";
  try {
    const parsed = new URL(String(url ?? ""));
    if (parsed.protocol === "https:" || parsed.protocol === "http:") safe = parsed.toString();
  } catch {}
  if (!safe) return;
  const link = node("a", label);
  link.href = safe;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  container.append(link);
}

function renderResults(results, status) {
  const output = document.getElementById("researchResults");
  const message = document.getElementById("researchMessage");
  const copy = currentCopy();
  output.replaceChildren();
  if (!results.length) {
    message.textContent = copy.empty;
    return;
  }
  message.textContent = status.partial ? copy.partial : "";
  results.forEach((item) => {
    const card = node("article", null, "result-card");
    const head = node("div", null, "result-head");
    head.append(node("h2", item.title));
    head.append(node("span", (item.sources || [item.source]).join(" + "), "source-tag"));
    card.append(head);
    if (item.authors?.length) addMeta(card, copy.authors, item.authors.join(", "));
    addMeta(card, copy.journal, item.journal);
    addMeta(card, copy.year, item.year);
    if (item.doi) addMeta(card, copy.doi, item.doi);
    if (item.citations !== null && item.citations !== undefined) addMeta(card, copy.citations, item.citations);
    if (item.openAccess) card.append(node("p", copy.openAccess, "meta"));
    if (item.abstract) card.append(node("p", item.abstract, "abstract"));
    else card.append(node("p", copy.noAbstract, "meta"));
    const links = node("div", null, "result-links");
    addLink(links, copy.source, item.sourceUrl);
    addLink(links, copy.fullText, item.fullTextUrl);
    if (item.doi) addLink(links, "DOI", "https://doi.org/" + encodeURIComponent(item.doi));
    card.append(links);
    output.append(card);
  });
}

async function runSearch(event) {
  event.preventDefault();
  const input = document.getElementById("researchQuery");
  const specialty = document.getElementById("researchSpecialty").value;
  const button = document.getElementById("researchSearchButton");
  const message = document.getElementById("researchMessage");
  const output = document.getElementById("researchResults");
  const copy = currentCopy();
  let query;
  try {
    const category = CATEGORY_TERMS[specialty] || "";
    query = sanitizeResearchQuery([category, input.value].filter(Boolean).join(" "));
  } catch (error) {
    message.textContent = error instanceof TypeError && error.message === "Do not enter personal identifiers." ? copy.privacyError : copy.queryLabel + ": " + copy.placeholder;
    input.focus();
    return;
  }
  const cacheKey = query.toLowerCase();
  if (CACHE.has(cacheKey)) {
    renderResults(CACHE.get(cacheKey).results, CACHE.get(cacheKey).status);
    return;
  }
  button.disabled = true;
  button.textContent = copy.loading;
  message.textContent = copy.loading;
  output.replaceChildren();
  try {
    const settled = await Promise.allSettled([searchPubMed(query), searchOpenAlex(query)]);
    const pubmedOk = settled[0].status === "fulfilled";
    const openalexOk = settled[1].status === "fulfilled";
    const groups = [pubmedOk ? settled[0].value : [], openalexOk ? settled[1].value : []];
    const results = mergeResearchResults(groups);
    if (!pubmedOk && !openalexOk) throw new Error("Both research sources failed.");
    const status = { partial: !pubmedOk || !openalexOk };
    CACHE.set(cacheKey, { results, status });
    if (CACHE.size > 20) CACHE.delete(CACHE.keys().next().value);
    renderResults(results, status);
  } catch {
    message.textContent = copy.error;
  } finally {
    button.disabled = false;
    button.textContent = copy.search;
  }
}

if (typeof document !== "undefined") {
  const form = document.getElementById("researchSearchForm");
  if (form) {
    applyLanguage();
    document.addEventListener("rafiq:i18n", applyLanguage);
    form.addEventListener("submit", runSearch);
  }
}
