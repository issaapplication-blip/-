import { expect, test } from "bun:test";
import {
  buildOpenAlexSearchUrl,
  buildPubMedSearchUrl,
  buildPubMedSummaryUrl,
  mergeResearchResults,
  normalizeOpenAlexWorks,
  normalizePubMedSummary,
  reconstructOpenAlexAbstract,
  sanitizeResearchQuery,
} from "../../public/js/rafiq-research-library.js";

test("research queries are normalized, bounded, and reject likely personal identifiers", () => {
  expect(sanitizeResearchQuery("  Clinical   laboratory testing  ")).toBe("Clinical laboratory testing");
  expect(sanitizeResearchQuery("علاج فيزيائي")).toBe("علاج فيزيائي");
  expect(() => sanitizeResearchQuery("person@example.com")).toThrow();
  expect(() => sanitizeResearchQuery("patient +961 12 345 678")).toThrow();
  expect(() => sanitizeResearchQuery("x")).toThrow();
  expect(sanitizeResearchQuery("a".repeat(150))).toHaveLength(120);
});

test("PubMed URLs use the official E-utilities endpoints and bounded result counts", () => {
  const search = new URL(buildPubMedSearchUrl("laboratory quality"));
  expect(search.origin).toBe("https://eutils.ncbi.nlm.nih.gov");
  expect(search.pathname).toContain("esearch.fcgi");
  expect(search.searchParams.get("db")).toBe("pubmed");
  expect(search.searchParams.get("retmax")).toBe("8");
  expect(search.searchParams.get("retmode")).toBe("json");
  const summary = new URL(buildPubMedSummaryUrl(["12345", "67890", "not-a-pmid"]));
  expect(summary.pathname).toContain("esummary.fcgi");
  expect(summary.searchParams.get("id")).toBe("12345,67890");
  expect(() => buildPubMedSummaryUrl([])).toThrow();
});

test("OpenAlex requests use the public works search endpoint and bounded fields/results", () => {
  const url = new URL(buildOpenAlexSearchUrl("physical therapy rehabilitation"));
  expect(url.origin).toBe("https://api.openalex.org");
  expect(url.pathname).toBe("/works");
  expect(url.searchParams.get("per_page")).toBe("8");
  expect(url.searchParams.get("search")).toBe("physical therapy rehabilitation");
  expect(url.searchParams.get("select")).toContain("abstract_inverted_index");
  expect(url.searchParams.has("api_key")).toBe(false);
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