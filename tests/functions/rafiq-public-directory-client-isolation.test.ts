import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

describe("public partner directory uses an anonymous Supabase client", () => {
  for (const path of [
    "public/js/rafiq-home-partners.js",
    "public/js/rafiq-partner-directory.js",
  ]) {
    test(path, () => {
      const source = readFileSync(path, "utf8");
      expect(source).toContain("persistSession:false");
      expect(source).toContain("autoRefreshToken:false");
      expect(source).toContain("detectSessionInUrl:false");
    });
  }
});
