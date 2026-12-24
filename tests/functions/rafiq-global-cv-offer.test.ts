import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");

test("public CV offer clearly states languages, deliverables, price, and target markets", () => {
  const page = read("public/caregivers.html");
  const home = read("public/index.html");
  for (const source of [page, home]) {
    expect(source).toContain("35");
    expect(source).toContain("55");
    expect(source).toContain("العربية");
    expect(source).toContain("الفرنسية");
    expect(source).toContain("الإنجليزية");
    expect(source).toContain("Cover Letter باللغة الإنجليزية فقط");
    expect(source).toContain("PDF وWord");
    expect(source).toContain("الألمانية");
    expect(source).toContain("ATS");
  }
  for (const market of ["لبنان", "السعودية", "المملكة المتحدة", "الولايات المتحدة", "كندا", "أستراليا", "أوروبا"]) {
    expect(page).toContain(market);
  }
});

test("web assistant and Telegram assistant answer with the same current CV offer", () => {
  const web = read("functions/api/agent/chat.ts");
  const browser = read("public/agent.html");
  const local = read("src/rafiq-local-agent.ts");
  const telegram = read("supabase/functions/telegram-webhook/index.ts");
  for (const source of [web, browser, local, telegram]) {
    expect(source).toContain("35");
    expect(source).toContain("55");
    expect(source).toContain("الفرنسية");
    expect(source).toContain("الألمانية");
    expect(source).toContain("PDF");
    expect(source).toContain("Word");
  }
});

test("country-specific CV preference is persisted by a reviewed migration and collected in Telegram", () => {
  const migration = read("supabase/migrations/20261224090000_rafiq_cv_target_country.sql");
  const backend = read("src/index.ts");
  expect(migration).toContain("target_country");
  expect(backend).toContain('patch.target_country=textBody.slice(0,120)');
  expect(backend).toContain('cvPrompt("country")');
  expect(backend).toContain('cv_waiting_german_choice');
});
