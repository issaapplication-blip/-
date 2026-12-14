type SearchDocument = { url: string; title: string; description: string; text: string; category: string };
type SearchIndex = { version: number; documents: SearchDocument[] };
type SearchContext = { request: Request; env: { ASSETS: { fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> } } };

const normalize = (value: string) => value.normalize("NFKC")
  .replace(/[\u064b-\u065f\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا")
  .replace(/ى/g, "ي").replace(/ة/g, "ه").toLowerCase()
  .replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim();

const aliases: Record<string, string[]> = {
  laboratories: ["مختبر", "مختبرات", "تحاليل", "تحليل", "فحوصات", "lab", "laboratory"],
  radiology: ["اشعه", "تصوير", "رنين", "طبقي", "سونار", "radiology", "xray"],
  physiotherapy: ["علاج فيزيائي", "علاج طبيعي", "فيزيو", "تأهيل", "physiotherapy"],
  equipment: ["معدات طبيه", "معدات", "اجهزه طبيه", "اجهزه", "تاجير معدات", "بيع معدات", "medical equipment"],
  hospitals: ["مستشفى", "مستشفيات", "hospital"],
  pharmacy: ["صيدليه", "صيدليات", "دواء", "ادويه", "دوائي", "pharmacy", "medicine"],
  research: ["مكتبه طبيه", "ابحاث", "بحث علمي", "دراسات", "research", "library"],
  studies: ["دراسات سريريه", "تجارب سريريه", "clinical studies"],
  nutrition: ["تغذيه", "سعرات", "وجبات", "nutrition"],
  "elderly-care": ["رعايه كبار السن", "رعايه المسنين", "elderly care"],
};

const categoryFor = (query: string): string | null => {
  for (const [category, words] of Object.entries(aliases)) {
    if (words.some((word) => { const alias = normalize(word); return query.includes(alias); })) return category;
  }
  return null;
};

const isSafePublicPath = (value: unknown): value is string => typeof value === "string" &&
  value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") &&
  !/[?#%\u0000-\u001f]/.test(value) && !value.split("/").some((part) => part === "." || part === "..");

const tokens = (value: string) => normalize(value).split(" ").filter((term) => term.length > 1);
const editDistance = (a: string, b: string): number => {
  if (Math.abs(a.length - b.length) > 1) return 2;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = next;
  }
  return prev[b.length];
};

let cachedIndex: SearchIndex | null = null;
let cachedAt = 0;
const INDEX_TTL_MS = 30_000;
export const __resetSearchCacheForTests = () => { cachedIndex = null; cachedAt = 0; };

const loadIndex = async (request: Request, env: SearchContext["env"]): Promise<SearchIndex> => {
  if (cachedIndex && Date.now() - cachedAt < INDEX_TTL_MS) return cachedIndex;
  const assetUrl = new URL("/search-index.json", request.url);
  const asset = await env.ASSETS.fetch(new Request(assetUrl));
  if (!asset.ok) throw new Error("search_index_unavailable");
  const parsed = await asset.json() as SearchIndex;
  if (parsed.version !== 1 || !Array.isArray(parsed.documents)) throw new Error("search_index_invalid");
  cachedIndex = parsed;
  cachedAt = Date.now();
  return parsed;
};

export const onRequestGet = async ({ request, env }: SearchContext): Promise<Response> => {
  const url = new URL(request.url);
  const raw = url.searchParams.get("q") ?? "";
  const query = normalize(raw);
  if (!query || raw.length > 120 || query.length > 120) return Response.json(
    { ok: false, error: "invalid_query", message: "أدخل عبارة بحث من 1 إلى 120 حرفاً." },
    { status: 400, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });

  const limitRaw = Number(url.searchParams.get("limit") ?? "8");
  const limit = Number.isInteger(limitRaw) ? Math.max(1, Math.min(15, limitRaw)) : 8;
  let index: SearchIndex;
  try { index = await loadIndex(request, env); }
  catch { return Response.json({ ok: false, error: "search_index_unavailable" },
    { status: 503, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } }); }

  const queryTerms = tokens(query);
  const category = categoryFor(query);
  const ranked = index.documents.filter((doc) => doc && isSafePublicPath(doc.url) &&
    typeof doc.title === "string" && typeof doc.description === "string" &&
    typeof doc.text === "string" && typeof doc.category === "string")
    .map((doc) => {
      const title = normalize(doc.title), description = normalize(doc.description), body = normalize(doc.text);
      const titleTokens = tokens(title);
      let score = title === query ? 140 : title.startsWith(query) ? 95 : title.includes(query) ? 70 : 0;
      if (description.includes(query)) score += 28;
      if (body.includes(query)) score += 18;
      let matched = 0;
      for (const term of queryTerms) {
        if (titleTokens.some((word) => word === term)) { score += 24; matched++; }
        else if (titleTokens.some((word) => word.startsWith(term))) { score += 15; matched++; }
        else if (description.includes(term)) { score += 9; matched++; }
        else if (body.includes(term)) { score += 3; matched++; }
        else if (term.length >= 4 && (titleTokens.some((word) => editDistance(word, term) === 1) ||
          tokens(description).some((word) => editDistance(word, term) === 1))) { score += 5; matched++; }
      }
      if (category && doc.category === category) score += 45;
      const coverage = queryTerms.length ? matched / queryTerms.length : 0;
      return { doc, score, coverage };
    })
    .filter(({ doc, score, coverage }) => score > 0 && (!category || doc.category === category) &&
      (queryTerms.length <= 1 || coverage >= 0.5))
    .sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title, "ar"))
    .slice(0, limit)
    .map(({ doc, score }) => ({ title: doc.title, url: doc.url, description: doc.description, score }));

  return Response.json({ ok: true, query: raw.trim(), count: ranked.length, results: ranked }, {
    headers: { "cache-control": "public, max-age=30, stale-while-revalidate=120",
      "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" },
  });
};
