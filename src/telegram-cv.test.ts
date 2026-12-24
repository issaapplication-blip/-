import { expect, test } from "bun:test";
import { CV_PRICING, cvChoice, cvMenuText, cvPrompt, cvPaymentText } from "./telegram-cv";

test("RAFIQ global CV offer uses the approved three-language package price", () => {
  expect(CV_PRICING.bundle).toEqual({ promo: 35, regular: 55 });
  expect(CV_PRICING.extraGerman).toEqual({ promo: 20 });
  expect(cvChoice("CV")?.service).toBe("bundle");
  expect(cvChoice("ابدأ الطلب")?.amount).toBe(35);
  expect(cvMenuText()).toContain("العربية");
  expect(cvMenuText()).toContain("الفرنسية");
  expect(cvMenuText()).toContain("الإنجليزية");
  expect(cvMenuText()).toContain("Cover Letter باللغة الإنجليزية فقط");
  expect(cvMenuText()).toContain("PDF وWord");
  expect(cvMenuText()).toContain("35");
  expect(cvMenuText()).toContain("55");
  expect(cvMenuText()).toContain("الألمانية");
});

test("CV intake asks for the destination country and German add-on only", () => {
  expect(cvPrompt("country")).toContain("في أي دولة");
  expect(cvPrompt("languages")).toContain("الألمانية");
  expect(cvPrompt("languages")).toContain("20$");
  expect(cvPaymentText(35)).toContain("$35");
});
