import { expect, test } from "bun:test";
import { CV_PRICING, cvChoice, cvMenuText, cvPrompt, cvPaymentText } from "./telegram-cv";

test("RAFIQ global CV offer uses the approved three-language package price", () => {
  expect(CV_PRICING.bundle).toEqual({ promo: 35 });
  expect(CV_PRICING.extraFrenchCoverLetter).toEqual({ promo: 7, regular: 16 });
  expect(cvChoice("CV")?.service).toBe("bundle");
  expect(cvChoice("ابدأ الطلب")?.amount).toBe(35);
  expect(cvMenuText()).toContain("العربية");
  expect(cvMenuText()).toContain("الفرنسية");
  expect(cvMenuText()).toContain("الإنجليزية");
  expect(cvMenuText()).toContain("Cover Letter باللغة الإنجليزية");
  expect(cvMenuText()).toContain("PDF وWord");
  expect(cvMenuText()).toContain("35");
  expect(cvMenuText()).toContain("20$");
  expect(cvMenuText()).toContain("7");
  expect(cvMenuText()).toContain("16");
  expect(cvPaymentText(35)).toContain("$35");
});

test("CV intake asks for the destination country and optional French Cover Letter", () => {
  expect(cvPrompt("country")).toContain("في أي دولة");
  expect(cvPrompt("languages")).toContain("Cover Letter باللغة الفرنسية");
  expect(cvPrompt("languages")).toContain("7$");
  expect(cvPrompt("languages")).toContain("16$");
  expect(cvPaymentText(42)).toContain("$42");
});
