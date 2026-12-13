type SearchDocument = {
  url: string;
  title: string;
  description: string;
  text: string;
  category: string;
};
type SearchIndex = { version: number; documents: SearchDocument[] };
type SearchContext = {
  request: Request;
  env: { ASSETS: { fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> } };
};

const normalize = (value: string) => value
  .normalize("NFKC")
  .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
  .replace(/[أإآٱ]/g, "ا")
  .replace(/ى/g, "ي")
  .replace(/ة/g, "ه")
  .toLowerCase()
  .replace(/[^\p{L}\p{N}\s-]/gu, " ")
  .replace(/\s+/g, " ")
  .trim();

const aliases: Record<string, string[]> = {
  laboratories: ["مختبر", "مختبرات", "تحاليل", "تحليل", "فحوصات", "lab", "laboratory"],
  radiology: ["اشعه", "اشعة", "تصوير", "رنين", "طبقي", "سونار", "radiology", "xray"],
  physiotherapy: ["علاج فيزيائي", "العلاج الفيزيائي", "علاج طبيعي", "العلاج الطبيعي", "فيزيو", "تأهيل", "physiotherapy"],
  equipment: ["معدات طبيه", "معدات طبية", "المعدات الطبية", "اجهزه طبيه", "اجهزة طبية", "تاجير معدات", "بيع معدات", "medical equipment"],
  hospitals: ["مستشفى", "مستشفيات", "hospital"],
};

const categoryFor = (query: string): string | null => {
  for (const [category, words] of Object.entries(aliases)) {
    if (words.some((word) => {
      const alias = normalize(word);
      if (/^[a-z0-9 ]+$/i.test(alias)) return (` ${query} `).includes(` ${alias} `);
      return query.includes(alias);
    })) return category;
  }
  return null;
};

const isSafePublicPath = (value: unknown): value is string =>
  typeof value === "string" &&
  value.startsWith("/") &&
  !value.startsWith("//") &&
  !value.includes("\\") &&
  !/[?#%\\u0000-\\u001f]/.test(value) &&
  !value.split("/").some((part) => part === "." || part === "..");

const terms = (value: string) => normalize(value).split(" ").filter((term) => term.length > 1);

export const onRequestGet = async ({ request, env }: SearchContext): Promise<Response> => {
  const url = new URL(request.url);
  const raw = url.searchParams.get("q") ?? "";
  const query = normalize(raw);
  if (!query || raw.length > 120 || query.length > 120) {
    return Response.json({ ok: false, error: "invalid_query", message: "أدخل عبارة بحث من 1 إلى 120 حرفاً." }, {
      status: 400, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
    });
  }

  const limitRaw = Number(url.searchParams.get("limit") ?? "8");
  const limit = Number.isInteger(limitRaw) ? Math.max(1, Math.min(15, limitRaw)) : 8;
  const assetUrl = new URL("/search-index.json", url.origin);
  let index: SearchIndex;
  try {
    const asset = await env.ASSETS.fetch(new Request(assetUrl));
    if (!asset.ok) {
      return Response.json({ ok: false, error: "search_index_unavailable" }, {
        status: 503, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
      });
    }
    const parsed = await asset.json() as SearchIndex;
    if (parsed.version !== 1 || !Array.isArray(parsed.documents)) throw new Error("invalid index");
    index = parsed;
  } catch {
    return Response.json({ ok: false, error: "search_index_invalid" }, {
      status: 503, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
    });
  }

  const queryTerms = terms(query);
  const category = categoryFor(query);
  const ranked = index.documents
    .filter((doc) => doc && isSafePublicPath(doc.url) &&
      typeof doc.title === "string" && typeof doc.description === "string" &&
      typeof doc.text === "string" && typeof doc.category === "string")
    .map((doc) => {
      const title = normalize(doc.title);
      const description = normalize(doc.description);
      const body = normalize(doc.text);
      let score = 0;
      for (const term of queryTerms) {
        if (title.includes(term)) score += 8;
        if (description.includes(term)) score += 4;
        score += Math.min(body.split(term).length - 1, 6);
      }
      if (body.includes(query)) score += 5;
      if (category && doc.category === category) score += 16;
      return { doc, score };
    })
    .filter(({ doc, score }) => score > 0 && (!category || doc.category === category))
    .sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title, "ar"))
    .slice(0, limit)
    .map(({ doc, score }) => ({ title: doc.title, url: doc.url, description: doc.description, score }));

  return Response.json({ ok: true, query: raw.trim(), count: ranked.length, results: ranked }, {
    headers: {
      "cache-control": "public, max-age=30, stale-while-revalidate=120",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
    },
  });
};
