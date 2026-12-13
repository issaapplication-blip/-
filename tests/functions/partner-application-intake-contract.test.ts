import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) =>
  readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");

const intake = read("supabase/functions/partner-application-intake/index.ts");
const notificationMigration = read(
  "supabase/migrations/20261212222838_notify_admin_on_partner_application.sql",
);

test("partner intake is bound to the official RAFIQ Pages origin and approved categories", () => {
  expect(intake).toContain('"https://rafiq-lebanon.pages.dev"');
  expect(intake).toContain('"laboratory"');
  expect(intake).toContain('"radiology_center"');
  expect(intake).toContain('"physiotherapy"');
  expect(intake).toContain('"medical_equipment_center"');
  expect(intake).toContain("origin_not_allowed");
});

test("partner intake enforces bounded payloads and rejects unknown fields", () => {
  expect(intake).toContain("const MAX_BODY_BYTES = 32 * 1024");
  expect(intake).toContain("async function readBounded");
  expect(intake).toContain("Object.keys(p).some((key) => !allowedKeys.has(key))");
  expect(intake).toContain("Object.keys(body).length !== 1");
  expect(intake).toContain('throw new HttpError(400, "invalid_application_fields")');
});

test("partner intake applies rate limits before creating an application", () => {
  expect(intake).toContain('rateAllowed(req, "partner_intake_10m", 5, 600)');
  expect(intake).toContain('rateAllowed(req, "partner_intake_24h", 20, 86400)');
  expect(intake).toContain("rafiq_submit_partner_application");
  expect(intake.indexOf("rateAllowed(req,")).toBeLessThan(
    intake.indexOf("rafiq_submit_partner_application"),
  );
});

test("partner application trigger notifies active administrators only", () => {
  expect(notificationMigration).toContain("after insert on public.rafiq_partner_applications");
  expect(notificationMigration).toContain("from public.profiles p");
  expect(notificationMigration).toContain("where p.role = 'admin' and p.status = 'active'");
  expect(notificationMigration).toContain("'partner_application'");
});

test("notification trigger function is not directly executable by public roles", () => {
  expect(notificationMigration).toContain(
    "revoke all on function private.notify_admin_partner_application() from public, anon, authenticated",
  );
});
