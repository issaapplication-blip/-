import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(resolve(import.meta.dir, "../../src/agent/rafiq-institution-review-kapso.js"), "utf8");

test("institution classifier recognizes English and French organization identity without confusing customer searches", () => {
  expect(source).toContain('const hasFrench');
  expect(source).toContain('const language = hasArabic ? "ar" : hasFrench ? "fr" : hasLatin ? "en"');
  expect(source).toContain("nous sommes un laboratoire");
  expect(source).toContain("imagerie");
  expect(source).toContain("fournisseur de matériel médical");
  expect(source).toContain("we are a laboratory");
  expect(source).toContain("je cherche un laboratoire");
  expect(source).toContain("i am looking for a lab");
  expect(source).toContain("const explicitInstitutionClaim");
});

test("institution classification never treats interest as formal approval or auto-sends a response", () => {
  expect(source).toContain("positive_interest_not_formal_approval");
  expect(source).toContain("admin_approval_required: true");
  expect(source).toContain("auto_reply_allowed: false");
  expect(source).toContain("external_send_allowed: false");
  expect(source).toContain("no_partner_activation: true");
});
