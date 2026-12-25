import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(resolve(import.meta.dir, "../../src/agent/rafiq-free-reply-kapso.js"), "utf8");

test("live Kapso reply source supports Arabic, English and French", () => {
  expect(source).toContain("const hasArabic");
  expect(source).toContain("const isFrench");
  expect(source).toContain("const isEnglish");
  expect(source).toContain("Pour un suivi direct");
  expect(source).toContain("This may be a medical emergency");
  expect(source).toContain("Bienvenue chez RAFIQ");
  expect(source).toContain("Bienvenue dans la communauté RAFIQ");
  expect(source).toContain("Welcome to the RAFIQ community");
  expect(source).toContain("Votre demande de partenariat ou d’inscription");
  expect(source).toContain("rejoindre\\s+");
});

test("live Kapso reply source recognizes laboratory, imaging, rehabilitation and equipment terminology", () => {
  for (const term of [
    "hba1c", "nfs", "ferritin", "bilan lipidique", "urine culture",
    "radiographie", "imagerie", "echographie", "mammographie", "tomodensitometrie",
    "kinésithérapie", "rééducation orthopédique", "vestibular rehabilitation",
    "fauteuil roulant", "équipements médicaux", "fournisseur de matériel médical", "oxygen concentrator", "pulse oximeter", "déambulateur"
  ]) {
    expect(source.toLowerCase()).toContain(term.toLowerCase());
  }
});

test("live Kapso reply source never invents a provider or customer-facing price", () => {
  expect(source).toContain("No price or discount is confirmed until management explicitly approves it.");
  expect(source).toContain("No center, appointment, price, or discount can be confirmed unless officially published.");
  expect(source).toContain("do not diagnose");
  expect(source).toContain("do not");
  expect(source).toContain("https://rafiq-lebanon.pages.dev/");
  expect(source).not.toContain("api.openai.com");
  expect(source).not.toContain("generativelanguage.googleapis.com");
});
