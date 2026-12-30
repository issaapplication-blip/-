import { expect, test } from "bun:test";
import {
  buildOpenAlexSearchUrl,
  buildPubMedSearchUrl,
  buildPubMedSummaryUrl,
  handleResearchSearch,
  sanitizeResearchQuery,
} from "../../functions/api/research/search";
import {
  mergeResearchResults,
  normalizeOpenAlexWorks,
  normalizePubMedSummary,
  reconstructOpenAlexAbstract,
  sanitizeResearchQuery as sanitizeClientQuery,
} from "../../public/js/rafiq-research-library.js";

const makeRequest = (body: unknown, origin = "https://rafiq-lebanon.pages.dev") =>
  new Request("https://rafiq-lebanon.pages.dev/api/research/search", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const makeFetcher = (options: { failPubMed?: boolean; failOpenAlex?: boolean } = {}): typeof fetch =>
  (async (input: RequestInfo | URL) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.includes("esearch.fcgi")) {
      if (options.failPubMed) return new Response("unavailable", { status: 503 });
      return Response.json({ esearchresult: { idlist: ["12345"] } });
    }
    if (url.includes("esummary.fcgi")) {
      return Response.json({
        result: {
          uids: ["12345"],
          "12345": {
            title: "Preanalytical errors in clinical laboratory testing",
            pubdate: "2024 Jan",
            fulljournalname: "Clinical Chemistry",
            authors: [{ name: "A. Author" }, { name: "B. Researcher" }],
            articleids: [
              { idtype: "doi", value: "10.1234/example.2024" },
              { idtype: "pmc", value: "PMC123456" },
            ],
          },
        },
      });
    }
    if (url.startsWith("https://api.openalex.org/works")) {
      if (options.failOpenAlex) return new Response("rate limited", { status: 429 });
      return Response.json({ results: [] });
    }
    return new Response("unexpected provider", { status: 404 });
  }) as typeof fetch;

test("server and browser research query validation reject personal identifiers", () => {
  expect(sanitizeResearchQuery("  Clinical   laboratory testing  ")).toBe("Clinical laboratory testing");
  expect(sanitizeClientQuery("علاج فيزيائي")).toBe("علاج فيزيائي");
  expect(() => sanitizeResearchQuery("person@example.com")).toThrow();
  expect(() => sanitizeResearchQuery("patient +961 12 345 678")).toThrow();
  expect(() => sanitizeResearchQuery("x")).toThrow();
  expect(sanitizeResearchQuery("a".repeat(150))).toHaveLength(120);
});

test("PubMed and OpenAlex builders use official endpoints and bounded result counts", () => {
  const search = new URL(buildPubMedSearchUrl("laboratory quality"));
  expect(search.origin).toBe("https://eutils.ncbi.nlm.nih.gov");
  expect(search.pathname).toContain("esearch.fcgi");
  expect(search.searchParams.get("db")).toBe("pubmed");
  expect(search.searchParams.get("retmax")).toBe("8");
  expect(search.searchParams.get("sort")).toBe("pub_date");
  expect(search.searchParams.get("retmode")).toBe("json");
  const summary = new URL(buildPubMedSummaryUrl(["12345", "67890", "not-a-pmid"]));
  expect(summary.pathname).toContain("esummary.fcgi");
  expect(summary.searchParams.get("id")).toBe("12345,67890");
  expect(() => buildPubMedSummaryUrl([])).toThrow();
  const openalex = new URL(buildOpenAlexSearchUrl("physical therapy rehabilitation"));
  expect(openalex.origin).toBe("https://api.openalex.org");
  expect(openalex.pathname).toBe("/works");
  expect(openalex.searchParams.get("per_page")).toBe("8");
  expect(openalex.searchParams.get("search")).toBe("physical therapy rehabilitation");
  expect(openalex.searchParams.has("api_key")).toBe(false);
});

test("same-origin research proxy returns bounded PubMed and OpenAlex data", async () => {
  const response = await handleResearchSearch(makeRequest({ query: "clinical laboratory quality" }), makeFetcher());
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("access-control-allow-origin")).toBe("https://rafiq-lebanon.pages.dev");
  expect(response.headers.get("access-control-allow-credentials")).toBeNull();
  const payload = await response.json();
  expect(payload.ok).toBe(true);
  expect(payload.partial).toBe(false);
  expect(payload.sources.pubmed.summary.result.uids).toEqual(["12345"]);
  expect(payload.sources.openalex.works.results).toEqual([]);
});

test("research proxy supports partial results when one source is unavailable", async () => {
  const response = await handleResearchSearch(makeRequest({ query: "medical imaging" }), makeFetcher({ failOpenAlex: true }));
  expect(response.status).toBe(200);
  const payload = await response.json();
  expect(payload.ok).toBe(true);
  expect(payload.partial).toBe(true);
  expect(payload.sources.pubmed.ok).toBe(true);
  expect(payload.sources.openalex.ok).toBe(false);
});

test("research proxy rejects untrusted origins, oversized requests, and personal identifiers", async () => {
  const untrusted = await handleResearchSearch(makeRequest({ query: "radiology" }, "https://attacker.example"), makeFetcher());
  expect(untrusted.status).toBe(403);
  const tooLarge = new Request("https://rafiq-lebanon.pages.dev/api/research/search", {
    method: "POST",
    headers: { origin: "https://rafiq-lebanon.pages.dev", "content-type": "application/json" },
    body: " ".repeat(3000),
  });
  expect((await handleResearchSearch(tooLarge, makeFetcher())).status).toBe(413);
  const personal = await handleResearchSearch(makeRequest({ query: "person@example.com" }), makeFetcher());
  expect(personal.status).toBe(400);
});

test("research proxy fails closed when both scholarly providers fail", async () => {
  const response = await handleResearchSearch(makeRequest({ query: "physical therapy" }), makeFetcher({ failPubMed: true, failOpenAlex: true }));
  expect(response.status).toBe(502);
  const payload = await response.json();
  expect(payload.ok).toBe(false);
  expect(payload.sources.pubmed.ok).toBe(false);
  expect(payload.sources.openalex.ok).toBe(false);
});

test("PubMed summaries are normalized into safe source-linked records", () => {
  const items = normalizePubMedSummary({
    result: {
      uids: ["12345"],
      "12345": {
        title: "Preanalytical errors in clinical laboratory testing",
        pubdate: "2024 Jan",
        fulljournalname: "Clinical Chemistry",
        authors: [{ name: "A. Author" }, { name: "B. Researcher" }],
        articleids: [
          { idtype: "doi", value: "10.1234/example.2024" },
          { idtype: "pmc", value: "PMC123456" },
        ],
      },
    },
  });
  expect(items).toHaveLength(1);
  expect(items[0].year).toBe("2024");
  expect(items[0].doi).toBe("10.1234/example.2024");
  expect(items[0].sourceUrl).toBe("https://pubmed.ncbi.nlm.nih.gov/12345/");
  expect(items[0].fullTextUrl).toBe("https://pmc.ncbi.nlm.nih.gov/articles/PMC123456/");
  expect(items[0].authors).toEqual(["A. Author", "B. Researcher"]);
});

test("OpenAlex abstracts are reconstructed by token position and results retain DOI/open-access metadata", () => {
  expect(reconstructOpenAlexAbstract({ testing: [1], Clinical: [0], safety: [2] })).toBe("Clinical testing safety");
  const items = normalizeOpenAlexWorks({
    results: [{
      id: "https://openalex.org/W123",
      doi: "https://doi.org/10.1000/example",
      display_name: "Patient safety in medical imaging",
      publication_year: 2023,
      cited_by_count: 12,
      authorships: [{ author: { display_name: "A. Researcher" } }],
      primary_location: { source: { display_name: "Imaging Journal" } },
      open_access: { is_oa: true },
      best_oa_location: { landing_page_url: "https://example.org/article" },
      abstract_inverted_index: { medical: [0], imaging: [1] },
    }],
  });
  expect(items[0].title).toBe("Patient safety in medical imaging");
  expect(items[0].doi).toBe("10.1000/example");
  expect(items[0].citations).toBe(12);
  expect(items[0].openAccess).toBe(true);
  expect(items[0].abstract).toBe("medical imaging");
  expect(items[0].sourceUrl).toBe("https://openalex.org/W123");
});

test("records with the same DOI are combined without duplicating the research work", () => {
  const results = mergeResearchResults([
    [{ key: "doi:10.1000/example", title: "Research title", authors: [], abstract: "", fullTextUrl: "", source: "PubMed", year: "2024" }],
    [{ key: "doi:10.1000/example", title: "Research title", authors: ["A. Author"], abstract: "An abstract.", fullTextUrl: "https://example.org/full", source: "OpenAlex", year: "2024" }],
  ]);
  expect(results).toHaveLength(1);
  expect(results[0].sources).toEqual(["PubMed", "OpenAlex"]);
  expect(results[0].abstract).toBe("An abstract.");
  expect(results[0].fullTextUrl).toBe("https://example.org/full");
});
