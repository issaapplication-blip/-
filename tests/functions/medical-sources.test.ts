import { expect, test } from "bun:test";
import {
  sanitizeClinicalCondition,
  buildClinicalTrialsUrl,
  normalizeClinicalTrials,
} from "../../public/js/rafiq-clinical-studies.js";
import {
  sanitizeDeviceTerm,
  buildOpenFdaUrl,
  normalizeOpenFda,
} from "../../public/js/rafiq-openfda-admin.js";

test("ClinicalTrials search rejects empty and short conditions", () => {
  expect(() => buildClinicalTrialsUrl(" ")).toThrow();
  expect(() => buildClinicalTrialsUrl("x")).toThrow();
});

test("ClinicalTrials condition text cannot inject API query operators", () => {
  expect(sanitizeClinicalCondition('type 2 diabetes OR:*[test] "bad"')).toBe("type 2 diabetes OR test bad");
});

test("ClinicalTrials search is bounded and constrained to Lebanon", () => {
  const url = new URL(buildClinicalTrialsUrl("type 2 diabetes", { recruitingOnly: true }));
  expect(url.origin).toBe("https://clinicaltrials.gov");
  expect(url.pathname).toBe("/api/v2/studies");
  expect(url.searchParams.get("query.cond")).toBe("type 2 diabetes");
  expect(url.searchParams.get("query.locn")).toBe("Lebanon");
  expect(url.searchParams.get("pageSize")).toBe("50");
  expect(url.searchParams.get("filter.overallStatus")).toBe("RECRUITING");
});

test("ClinicalTrials results include only records with an exact Lebanon country location", () => {
  const result = normalizeClinicalTrials({
    totalCount: 2,
    studies: [
      { protocolSection: {
        identificationModule: { nctId: "NCT12345678", briefTitle: "Study in Lebanon" },
        statusModule: { overallStatus: "RECRUITING", lastUpdatePostDateStruct: { date: "2026-11-01" } },
        sponsorCollaboratorsModule: { leadSponsor: { name: "Example Sponsor" } },
        conditionsModule: { conditions: ["Diabetes"] },
        contactsLocationsModule: { locations: [
          { facility: "Beirut Site", city: "Beirut", country: "Lebanon" },
          { facility: "Lebanon Clinic", city: "Lebanon", country: "United States" },
        ] },
      } },
      { protocolSection: {
        identificationModule: { nctId: "NCT87654321", briefTitle: "Lebanon, Virginia study" },
        contactsLocationsModule: { locations: [
          { facility: "Lebanon Clinic", city: "Lebanon", country: "United States" },
        ] },
      } },
    ],
  });
  expect(result).toHaveLength(1);
  expect(result[0].nctId).toBe("NCT12345678");
  expect(result[0].locations).toHaveLength(1);
  expect(result[0].locations[0].country).toBe("Lebanon");
});

test("openFDA supports only the two bounded device reference searches", () => {
  const classification = new URL(buildOpenFdaUrl("classification", 'ultrasound" OR:*'));
  const enforcement = new URL(buildOpenFdaUrl("enforcement", "wheelchair model X-100"));
  expect(classification.origin).toBe("https://api.fda.gov");
  expect(classification.pathname).toBe("/device/classification.json");
  expect(classification.searchParams.get("limit")).toBe("10");
  expect(classification.searchParams.get("search")).not.toContain('" OR:*');
  expect(enforcement.pathname).toBe("/device/enforcement.json");
  expect(enforcement.searchParams.get("limit")).toBe("10");
  expect(enforcement.searchParams.get("sort")).toBe("report_date:desc");
  expect(() => buildOpenFdaUrl("adverse-events", "device")).toThrow();
});

test("openFDA normalizes source records without implying Lebanese approval", () => {
  const rows = normalizeOpenFda({ results: [{
    device_name: "Ultrasound Imaging System",
    product_code: "SGJ",
    device_class: "2",
    medical_specialty_description: "Radiology",
    regulation_number: "892.1590",
  }] }, "classification");
  expect(rows).toHaveLength(1);
  expect(rows[0].productCode).toBe("SGJ");
  expect(rows[0].deviceClass).toBe("2");
});
