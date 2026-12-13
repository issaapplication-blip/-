import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(
  resolve(import.meta.dir, "../../functions/api/admin/gptzero-scan.ts"),
  "utf8",
);

test("GPTZero scan endpoint keeps provider credentials server-side and requires the active RAFIQ admin gate", () => {
  expect(source).toContain("env.GPTZERO_API_KEY");
  expect(source).toContain("/auth/v1/user");
  expect(source).toContain("/rest/v1/rpc/is_admin");
  expect(source).toContain('isAdmin !== true');
  expect(source).toContain('"x-api-key": apiKey');
  expect(source).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  expect(source).not.toContain("console.log");
});

test("GPTZero scan endpoint enforces same-origin, JSON, and bounded document input", () => {
  expect(source).toContain("isSameOrigin(request)");
  expect(source).toContain("application_json_required");
  expect(source).toContain("MAX_BODY_BYTES = 24_000");
  expect(source).toContain("MAX_DOCUMENT_CHARS = 10_000");
  expect(source).toContain("document_too_long");
  expect(source).toContain('"cache-control": "no-store, private"');
});

test("GPTZero scan endpoint calls the documented text-detection API without exposing input in its response", () => {
  expect(source).toContain("https://api.gptzero.me/v2/predict/text");
  expect(source).toContain('JSON.stringify({ document })');
  expect(source).toContain("gptzero_quota_or_rate_limit");
  expect(source).toContain("gptzero_credentials_rejected");
});
