import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");

test("public CV offer states the limited-time bundle and optional French cover letter", () => {
  const page = read("public/caregivers.html");
  const home = read("public/index.html");
  for (const source of [page, home]) {
    expect(source).toContain("35");
    expect(source).toContain("7");
    expect(source).toContain("العربية");
    expect(source).toContain("الفرنسية");
    expect(source).toMatch(/(?:20\$|\$20)/);
    expect(source).toContain("الإنجليزية");
    expect(source).toContain("Cover Letter باللغة الإنجليزية");
    expect(source).toContain("PDF وWord");
    expect(source).toContain("ATS");
  }
  expect(page).toContain("16");
  expect(page).toContain("42");
  for (const market of ["لبنان", "السعودية", "المملكة المتحدة", "الولايات المتحدة", "كندا", "أستراليا", "أوروبا"]) {
    expect(page).toContain(market);
  }
});

test("web and Telegram assistants describe the same CV bundle and French cover-letter add-on", () => {
  const web = read("functions/api/agent/chat.ts");
  const browser = read("public/agent.html");
  const local = read("src/rafiq-local-agent.ts");
  const telegram = read("supabase/functions/telegram-webhook/index.ts");
  for (const source of [web, browser, local, telegram]) {
    expect(source).toContain("35");
    expect(source).toContain("7$");
    expect(source).toContain("16$");
    expect(source).toMatch(/(?:20\$|\$20)/);
    expect(source).toContain("الفرنسية");
    expect(source).toContain("PDF");
    expect(source).toContain("Word");
  }
});

test("country-specific CV preference is persisted by the reviewed migration and French add-on is priced", () => {
  const migration = read("supabase/migrations/20261224090000_rafiq_cv_target_country.sql");
  const backend = read("src/index.ts");
  const pricing = read("src/telegram-cv.ts");
  expect(migration).toContain("target_country");
  expect(backend).toContain('patch.target_country=textBody.slice(0,120)');
  expect(backend).toContain('cvPrompt("country")');
  expect(backend).toContain('patch.amount_usd=Number(activeOrder.amount_usd)+7');
  expect(backend).toContain('French Cover Letter');
  expect(pricing).toContain("extraFrenchCoverLetter");
});
