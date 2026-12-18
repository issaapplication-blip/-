import { expect, test } from "bun:test";
import { onRequestGet, __resetSearchCacheForTests } from "../../functions/api/search";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const documents = [
  { url: "/laboratories.html", title: "المختبرات الطبية", description: "تحاليل وفحوصات", text: "مختبرات طبية وتحاليل وفحوصات مخبرية في لبنان", category: "laboratories" },
  { url: "/radiology.html", title: "الأشعة والتصوير", description: "مراكز الأشعة", text: "تصوير طبي ورنين مغناطيسي وأشعة", category: "radiology" },
  { url: "/physiotherapy.html", title: "العلاج الفيزيائي", description: "مراكز العلاج", text: "علاج فيزيائي وتأهيل حركي", category: "physiotherapy" },
];
const makeContext = (url: string, index: unknown = { version: 1, documents }) => {
  __resetSearchCacheForTests();
  return ({
  request: new Request(url),
  env: { ASSETS: { fetch: async () => Response.json(index) } },
  });
};

test("Arabic search normalizes diacritics and returns the matching directory", async () => {
  const response = await onRequestGet(makeContext("https://rafiq.test/api/search?q=مُختبرات"));
  const body = await response.json() as any;
  expect(response.status).toBe(200);
  expect(body.ok).toBe(true);
  expect(body.results[0].url).toBe("/laboratories.html");
});

test("category aliases constrain search results", async () => {
  const response = await onRequestGet(makeContext("https://rafiq.test/api/search?q=اشعة"));
  const body = await response.json() as any;
  expect(body.results.length).toBe(1);
  expect(body.results[0].url).toBe("/radiology.html");
});

test("empty and oversized queries are rejected", async () => {
  const empty = await onRequestGet(makeContext("https://rafiq.test/api/search?q="));
  const long = await onRequestGet(makeContext("https://rafiq.test/api/search?q=" + "ا".repeat(121)));
  expect(empty.status).toBe(400);
  expect(long.status).toBe(400);
});

test("result count is capped at fifteen", async () => {
  const many = Array.from({ length: 30 }, (_, i) => ({
    url: `/public-${i}.html`, title: `صفحة طبية ${i}`, description: "معلومات طبية",
    text: "دليل طبي ومعلومات عامة", category: "general",
  }));
  const response = await onRequestGet(makeContext("https://rafiq.test/api/search?q=طبي&limit=999", { version: 1, documents: many }));
  const body = await response.json() as any;
  expect(body.results.length).toBeLessThanOrEqual(15);
});

test("missing or malformed index returns a controlled 503", async () => {
  __resetSearchCacheForTests();
  const missing = {
    request: new Request("https://rafiq.test/api/search?q=مختبر"),
    env: { ASSETS: { fetch: async () => new Response("missing", { status: 404 }) } },
  };
  expect((await onRequestGet(missing)).status).toBe(503);
  expect((await onRequestGet(makeContext("https://rafiq.test/api/search?q=مختبر", { version: 2, documents: [] }))).status).toBe(503);
});

test("unsafe paths from a malformed index are never returned", async () => {
  const malicious = [
    { url: "https://evil.example/", title: "معلومات طبية", description: "معلومات", text: "معلومات طبية", category: "general" },
    { url: "//evil.example/", title: "معلومات طبية", description: "معلومات", text: "معلومات طبية", category: "general" },
    { url: "/../../admin.html", title: "معلومات طبية", description: "معلومات", text: "معلومات طبية", category: "general" },
    { url: "/%2e%2e/admin.html", title: "معلومات طبية", description: "معلومات", text: "معلومات طبية", category: "general" },
    { url: "/safe.html", title: "معلومات طبية", description: "معلومات", text: "معلومات طبية", category: "general" },
  ];
  const response = await onRequestGet(makeContext("https://rafiq.test/api/search?q=طبي", { version: 1, documents: malicious }));
  const body = await response.json() as any;
  expect(body.results.map((item: any) => item.url)).toEqual(["/safe.html"]);
});

test("browser output uses textContent and omits credentials", async () => {
  const { readFileSync } = await import("node:fs");
  const script = readFileSync(new URL("../../public/search.js", import.meta.url), "utf8");
  expect(script).toContain("link.textContent = item.title");
  expect(script).toContain("description.textContent = item.description");
  expect(script).toContain('credentials: "omit"');
});

test("Pages build wires the public index and excludes private paths at any depth", () => {
  const root = mkdtempSync(join(tmpdir(), "rafiq-search-index-"));
  try {
    const publicDir = join(root, "public");
    const privateDir = join(publicDir, "nested", "private");
    const publicNestedDir = join(publicDir, "nested", "public");
    mkdirSync(privateDir, { recursive: true });
    mkdirSync(publicNestedDir, { recursive: true });
    const page = "<html><head><title>مختبر</title></head><body>" +
      "معلومات عامة عن المختبرات الطبية في لبنان. ".repeat(3) + "</body></html>";
    writeFileSync(join(privateDir, "leak.html"), page);
    writeFileSync(join(publicNestedDir, "directory.html"), page);
    writeFileSync(join(publicDir, "admin.html"), page);
    writeFileSync(join(publicDir, "partner-portal.html"), page);
    writeFileSync(join(publicDir, "manager.html"), '<html><head><meta name="robots" content="noindex,nofollow"><title>لوحة المدير</title></head><body>' + "معلومات خاصة بلوحة المدير لا يجب فهرستها. ".repeat(3) + "</body></html>");
    writeFileSync(join(publicDir, "private-search.html"), '<html><head><meta name="googlebot" content="index, noindex"><title>صفحة خاصة</title></head><body>' + "هذه الصفحة مستثناة من فهرسة البحث العام. ".repeat(3) + "</body></html>");
    const output = join(root, "search-index.json");
    const indexer = new URL("../../ops/build-search-index.py", import.meta.url).pathname;
    execFileSync("python3", [indexer, publicDir, output], { encoding: "utf8" });
    const index = JSON.parse(readFileSync(output, "utf8"));
    const urls = index.documents.map((item: { url: string }) => item.url);
    expect(urls).toContain("/nested/public/directory.html");
    expect(urls).not.toContain("/nested/private/leak.html");
    expect(urls).not.toContain("/admin.html");
    expect(urls).not.toContain("/partner-portal.html");
    expect(urls).not.toContain("/manager.html");
    expect(urls).not.toContain("/private-search.html");
    const build = readFileSync(new URL("../../ops/build-cloudflare-pages.sh", import.meta.url), "utf8");
    expect(build).toContain('python3 ops/build-search-index.py public "$OUT_DIR/search-index.json"');
    expect(build).toContain('test -f "$OUT_DIR/search-index.json"');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});


test("exact title matches rank ahead of broad body matches", async () => {
  const rankedDocs = [
    { url: "/broad.html", title: "خدمات صحية عامة", description: "معلومات عامة", text: "المختبرات الطبية وخدمات التحاليل", category: "general" },
    { url: "/laboratories.html", title: "المختبرات الطبية", description: "تحاليل وفحوصات", text: "دليل المختبرات في لبنان", category: "laboratories" },
  ];
  const response = await onRequestGet(makeContext("https://rafiq.test/api/search?q=المختبرات", { version: 1, documents: rankedDocs }));
  const body = await response.json() as any;
  expect(body.results[0].url).toBe("/laboratories.html");
});

test("minor typing errors still find the relevant page", async () => {
  const typoDocs = [{ url: "/laboratory.html", title: "مختبر", description: "تحاليل", text: "خدمات الفحوص الطبية في لبنان", category: "laboratories" }];
  const response = await onRequestGet(makeContext("https://rafiq.test/api/search?q=مختبرر", { version: 1, documents: typoDocs }));
  const body = await response.json() as any;
  expect(body.results[0].url).toBe("/laboratory.html");
});

test("the index builder assigns categories to medicine and research pages", () => {
  const root = mkdtempSync(join(tmpdir(), "rafiq-search-categories-"));
  try {
    const publicDir = join(root, "public");
    mkdirSync(publicDir, { recursive: true });
    const page = (title: string) => "<html><head><title>" + title + "</title></head><body>" + "محتوى عام مفيد للبحث في منصة رفيق الطبية. ".repeat(3) + "</body></html>";
    writeFileSync(join(publicDir, "pharmacies.html"), page("دليل الأدوية والصيدليات"));
    writeFileSync(join(publicDir, "research-library.html"), page("المكتبة الطبية"));
    const output = join(root, "search-index.json");
    const indexer = new URL("../../ops/build-search-index.py", import.meta.url).pathname;
    execFileSync("python3", [indexer, publicDir, output], { encoding: "utf8" });
    const index = JSON.parse(readFileSync(output, "utf8"));
    expect(index.documents.find((item: any) => item.url === "/pharmacies.html").category).toBe("pharmacy");
    expect(index.documents.find((item: any) => item.url === "/research-library.html").category).toBe("research");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
