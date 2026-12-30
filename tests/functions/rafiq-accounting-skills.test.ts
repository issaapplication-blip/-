import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const financeSkills = [
  "rafiq-bookkeeping",
  "rafiq-payment-reconciliation",
  "rafiq-revenue-settlement",
];

test("Codex and Claude finance skills are present and byte-identical", () => {
  for (const slug of financeSkills) {
    const codex = readFileSync(join(process.cwd(), ".agents", "skills", slug, "SKILL.md"), "utf8");
    const claude = readFileSync(join(process.cwd(), ".claude", "skills", slug, "SKILL.md"), "utf8");
    expect(codex).toBe(claude);
    expect(codex).toMatch(new RegExp("^---\\nname: " + slug + "\\ndescription: .+\\n---\\n"));
  }
});

test("RAFIQ finance skills preserve privacy and approval boundaries", () => {
  const bookkeeping = readFileSync(join(process.cwd(), ".agents", "skills", "rafiq-bookkeeping", "SKILL.md"), "utf8");
  const reconciliation = readFileSync(join(process.cwd(), ".agents", "skills", "rafiq-payment-reconciliation", "SKILL.md"), "utf8");
  const settlement = readFileSync(join(process.cwd(), ".agents", "skills", "rafiq-revenue-settlement", "SKILL.md"), "utf8");

  expect(bookkeeping).toContain("Keep patient identity");
  expect(bookkeeping).toContain("DRAFT — NOT POSTED");
  expect(bookkeeping).toContain("Lebanese accountant");
  expect(reconciliation).toContain("read-only analysis");
  expect(reconciliation).toContain("UNRECONCILED");
  expect(settlement).toContain("manager alone approves prices");
  expect(settlement).toContain("Do not count uncollected invoices");
  expect(settlement).toContain("PROPOSED — SUBJECT TO MANAGER AND ACCOUNTANT APPROVAL");
});
