interface PagesContext { request: Request; }

const MAX_BODY_BYTES = 2048;
const MAX_QUERY_CHARS = 120;
const ALLOWED_PAGE_HOST = "rafiq-lebanon.pages.dev";
const PUBMED_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";
const OPENALEX_BASE = "https://api.openalex.org/works";
const OPENALEX_FIELDS = "id,doi,display_name,publication_year,publication_date,type,authorships,primary_location,open_access,best_oa_location,cited_by_count,abstract_inverted_index";

type SourceResult = { ok: true; summary?: unknown; works?: unknown } | { ok: false };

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

export function sanitizeResearchQuery(value: unknown): string {
  const raw = String(value ?? "");
  if (/@/.test(raw) || /(?:\+?\d[\s().-]*){8,}/.test(raw)) {
    throw new TypeError("Do not enter personal identifiers.");
  }
  const query = raw
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[^\p{L}\p{N}\s.,:;()'"+\/-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_QUERY_CHARS)
    .trim();
  if (query.length < 2) throw new TypeError("Research query is too short.");
  return query;
}

export function buildPubMedSearchUrl(query: string): string {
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

export function buildPubMedSummaryUrl(ids: unknown): string {
  const safeIds = Array.isArray(ids) ? ids.map((id) => String(id)).filter((id) => /^\d+$/.test(id)).slice(0, 8) : [];
  if (!safeIds.length) throw new TypeError("At least one PubMed ID is required.");
  const url = new URL("esummary.fcgi", PUBMED_BASE);
  url.searchParams.set("db", "pubmed");
  url.searchParams.set("id", safeIds.join(","));
  url.searchParams.set("retmode", "json");
  url.searchParams.set("tool", "rafiq_research_library");
  return url.toString();
}

export function buildOpenAlexSearchUrl(query: string): string {
  const clean = sanitizeResearchQuery(query);
  const url = new URL(OPENALEX_BASE);
  url.searchParams.set("search", clean);
  url.searchParams.set("per_page", "8");
  url.searchParams.set("sort", "publication_date:desc");
  url.searchParams.set("select", OPENALEX_FIELDS);
  return url.toString();
}

async function fetchJson(fetcher: typeof fetch, url: string): Promise<any> {
  const response = await fetcher(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Research provider unavailable.");
  return response.json();
}

async function fetchPubMed(query: string, fetcher: typeof fetch): Promise<unknown> {
  const search = await fetchJson(fetcher, buildPubMedSearchUrl(query));
  const ids = search?.esearchresult?.idlist;
  if (!Array.isArray(ids) || !ids.length) return { result: { uids: [] } };
  return fetchJson(fetcher, buildPubMedSummaryUrl(ids));
}

async function fetchOpenAlex(query: string, fetcher: typeof fetch): Promise<unknown> {
  return fetchJson(fetcher, buildOpenAlexSearchUrl(query));
}

async function readLimitedBody(request: Request): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new RangeError("Payload too large.");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export async function handleResearchSearch(request: Request, fetcher: typeof fetch = fetch): Promise<Response> {
  const origin = trustedOrigin(request.headers.get("origin"));
  if (origin === false) return json(403, { ok: false, error: "origin_not_allowed" });
  if (request.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" }, origin ?? undefined);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json(415, { ok: false, error: "application_json_required" }, origin ?? undefined);
  }
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: "payload_too_large" }, origin ?? undefined);
  }
  let raw: string;
  try {
    raw = await readLimitedBody(request);
  } catch {
    return json(413, { ok: false, error: "payload_too_large" }, origin ?? undefined);
  }
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json(400, { ok: false, error: "invalid_json" }, origin ?? undefined);
  }
  const queryValue = payload && typeof payload === "object" && "query" in payload
    ? (payload as { query?: unknown }).query
    : undefined;
  let query: string;
  try {
    query = sanitizeResearchQuery(queryValue);
  } catch (error) {
    const personal = error instanceof TypeError && error.message === "Do not enter personal identifiers.";
    return json(400, { ok: false, error: personal ? "personal_identifiers_not_allowed" : "invalid_query" }, origin ?? undefined);
  }

  const [pubmed, openalex] = await Promise.allSettled([
    fetchPubMed(query, fetcher),
    fetchOpenAlex(query, fetcher),
  ]);
  const pubmedResult: SourceResult = pubmed.status === "fulfilled"
    ? { ok: true, summary: pubmed.value }
    : { ok: false };
  const openalexResult: SourceResult = openalex.status === "fulfilled"
    ? { ok: true, works: openalex.value }
    : { ok: false };
  if (!pubmedResult.ok && !openalexResult.ok) {
    return json(502, {
      ok: false,
      error: "research_sources_unavailable",
      sources: { pubmed: pubmedResult, openalex: openalexResult },
    }, origin ?? undefined);
  }
  return json(200, {
    ok: true,
    partial: !pubmedResult.ok || !openalexResult.ok,
    sources: { pubmed: pubmedResult, openalex: openalexResult },
  }, origin ?? undefined);
}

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

export const onRequestPost = ({ request }: PagesContext): Promise<Response> => handleResearchSearch(request);
