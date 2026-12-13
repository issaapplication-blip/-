import { expect, test } from "bun:test";
import { buildSupplierQuestions, compareDeclaredAllergens, reviewSubstitution } from "../../public/js/rafiq-allergen-checks.js";
test("declared allergen comparison separates matches from missing declarations and uncertainty", () => {
  const result = compareDeclaredAllergens({ avoid: ["الحليب", "الفول السوداني"], declared: ["الحليب"], labelChecked: false, crossContactStatus: "unknown" });
  expect(result.matches).toEqual(["الحليب"]); expect(result.notDeclared).toEqual(["الفول السوداني"]); expect(result.uncertainties).toHaveLength(2);
});
test("supplier-confirmed status is represented as a user-entered claim, not independent verification", () => {
  const result = compareDeclaredAllergens({ avoid: ["السمسم"], declared: [], labelChecked: true, crossContactStatus: "supplier confirmed" });
  expect(result.matches).toEqual([]); expect(result.uncertainties.join(" ")).toContain("لم يتحقق RAFIQ");
});
test("substitution review preserves inputs and includes a safety limitation", () => {
  const result = reviewSubstitution({ original: "Milk", replacement: "Oat drink", functionNeeded: "moisture", avoid: ["milk"], replacementDeclared: ["soy"], labelChecked: false });
  expect(result.original).toBe("Milk"); expect(result.replacement).toBe("Oat drink"); expect(result.note).toContain("لا تضمن");
});
test("supplier questions include selected allergens, cross-contact, and custom unknowns", () => {
  const questions = buildSupplierQuestions({ dish: "Vegetable curry", avoid: ["milk", "peanut"], unknowns: ["Are the utensils shared?"] });
  expect(questions.some((q) => q.includes("milk"))).toBe(true); expect(questions.some((q) => q.includes("peanut"))).toBe(true);
  expect(questions.some((q) => q.includes("التلوث التبادلي"))).toBe(true); expect(questions).toContain("Are the utensils shared?");
});

test("Arabic and English allergen names resolve to the same declared category", () => {
  const result = compareDeclaredAllergens({ avoid: ["الحليب ومشتقاته", "الفول السوداني"], declared: ["milk"], labelChecked: true, crossContactStatus: "unknown" });
  expect(result.matches).toEqual(["الحليب ومشتقاته"]);
  expect(result.notDeclared).toEqual(["الفول السوداني"]);
});
