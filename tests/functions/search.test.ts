import { expect, test } from "bun:test";
import { onRequestGet } from "../../functions/api/search";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const documents = [
  { url: "/laboratories.html", title: "المختبرات الطبية", description: "تحاليل وفحوصات", text: "مختبرات طبية وتحاليل وفحوصات مخبرية في لبنان", category: "laboratories" },
  { url: "/radiology.html", title: "الأشعة والتصوير", description: "مراكز الأشعة", text: "تصوير طبي ورنين مغناطيسي وأشعة", category: "radiology" },
  { url: "/physiotherapy.html", title: "العلاج الفيزيائي", description: "مراكز العلاج", text: "علاج فيزيائي وتأهيل حركي", category: "physiotherapy" },
];
const makeContext = (url: string, index = { version: 1, documents }) => ({
  request: new Request(url),
  env: { ASSETS: { fetch: async () => Response.json(index) } },
});

test("Arabic search normalizes hamza/diacritics and returns laboratory category", async () => {
  const response = await onRequestGet(makeContext("https://rafiq.test/api/search?q=مُختبرات"));
  const body = await response.json() as any;
  expect(response.status).toBe(200);
  expect(body.ok).toBe(true);
  expect(body.results[0].url).toBe("/laboratories.html");
});

test("category aliases constrain results to the requested directory", async () => {
  const response = await onRequestGet(makeContext("https://rafiq.test/api/search?q=اشعة"));
  const body = await response.json() as any;
  expect(body.results.length).toBe(1);
  expect(body.results[0].url).toBe("/radiology.html");
});

test("search rejects empty and oversized queries", async () => {
  const empty = await onRequestGet(makeContext("https://rafiq.test/api/search?q="));
  const long = await onRequestGet(makeContext("https://rafiq.test/api/search?q=" + "ا".repeat(121)));
  expect(empty.status).toBe(400);
  expect(long.status).toBe(400);
});

test("search caps the requested result count", async () => {
  const response = await onRequestGet(makeContext("https://rafiq.test/api/search?q=طبي&limit=999"));
  const body = await response.json() as any;
  expect(body.results.length).toBeLessThanOrEqual(15);
});

test("search returns a controlled error when the static index is missing", async () => {
  const context = {
    request: new Request("https://rafiq.test/api/search?q=مختبر"),
    env: { ASSETS: { fetch: async () => new Response("missing", { status: 404 }) } },
  };
  const response = await onRequestGet(context);
  expect(response.status).toBe(503);
});

test("search UI renders untrusted result strings as text and links only to returned paths", async () => {
  const { result } = await import("node:fs/promises").then(async (fs) => ({
    result: await fs.readFile(new URL("../../public/search.js", import.meta.url), "utf8"),
  }));
  expect(result).toContain("link.textContent = item.title");
  expect(result).toContain("description.textContent = item.description");
  expect(result).toContain('credentials: "omit"');
});

test("Pages build generates a public-only search index and includes the search route", async () => {
  const fs = await import("node:fs/promises");
  const script = await fs.readFile(new URL("../../ops/build-cloudflare-pages.sh", import.meta.url), "utf8");
  const indexer = await fs.readFile(new URL("../../ops/build-search-index.py", import.meta.url), "utf8");
  expect(script).toContain('python3 ops/build-search-index.py public "$OUT_DIR/search-index.json"');
  expect(script).toContain('test -f "$OUT_DIR/search-index.json"');
  expect(indexer).toContain('"admin.html"');
  expect(indexer).toContain("SKIP_DIRS");
  expect(indexer).toContain("relative_parts[:-1]");
  expect(indexer).toContain('"application"');
  expect(indexer).toContain('"request"');
});

test("Python search index excludes private directories at every nesting depth", () => {
  const root = mkdtempSync(join(tmpdir(), "rafig-search-index-"));
  try {
    const publicDir = join(root, "public");
    const privateDir = join(publicDir, "nested", "private");
    const publicNestedDir = join(publicDir, "nested", "public");
    mkdirSync(privateDir, { recursive: true });
    mkdirSync(publicNestedDir, { recursive: true });
    const html = "<html><head><title>مختبر</title></head><body>" +
      "معلومات عامة عن المختبرات الطبية في لبنان. ".repeat(3) +
      "</body></html>";
    writeFileSync(join(privateDir, "leak.html"), html);
    writeFileSync(join(publicNestedDir, "directory.html"), html);
    writeFileSync(join(publicDir, "admin.html"), html);
    const output = join(root, "search-index.json");
    const indexer = new URL("../../ops/build-search-index.py", import.meta.url).pathname;
    execFileSync("python3", [indexer, publicDir, output], { encoding: "utf8" });
    const index = JSON.parse(readFileSync(output, "utf8"));
    const urls = index.documents.map((item: { url: string }) => item.url);
    expect(urls).toContain("/nested/public/directory.html");
    expect(urls).not.toContain("/nested/private/leak.html");
    expect(urls).not.toContain("/admin.html");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
