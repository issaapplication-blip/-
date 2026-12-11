import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) =>
  readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");

const page = read("public/join-radiology.html");
const form = read("public/js/rafiq-partner-application.js");
const redirects = read("public/_redirects");
const build = read("ops/build-cloudflare-pages.sh");
const intakeMigration = read(
  "supabase/migrations/20261210114000_add_public_partner_registration_intake.sql",
);

test("radiology application page uses the approved Arabic heading and dedicated form asset", () => {
  expect(page).toContain("🏥 مراكز الأشعة والتصوير الطبي");
  expect(page).toContain("تقديم طلب إدراج مركز أشعة وتصوير طبي");
  expect(page).toContain("النموذج مخصص لمراكز الأشعة والتصوير الطبي");
  expect(page).toContain("إرسال الطلب لا يعني الموافقة أو النشر");
  expect(page).toContain("/js/rafiq-partner-application.js?v=6");
});

test("radiology form resolves the clean URL and retains the required institution fields", () => {
  expect(form).toContain("'/join-radiology.html':{key:'radiology_center'");
  expect(form).toContain("const pagePath=location.pathname");
  for (const label of [
    "الاسم الرسمي للمختبر / المركز / المؤسسة",
    "رقم الترخيص أو السجل التجاري",
    "المحافظة / المنطقة",
    "العنوان التفصيلي",
    "رقم هاتف المؤسسة المنشور",
    "واتساب المؤسسة (اختياري)",
  ]) {
    expect(form).toContain(label);
  }
  expect(form).toContain("rafiq_submit_partner_application");
  expect(form).toContain("terms_accepted:f.get('terms_accepted')==='on'");
  expect(form).toContain("finally{button.disabled=false");
  expect(intakeMigration).toContain("create or replace function public.rafiq_submit_partner_application(p_data jsonb)");
});

test("radiology application page is part of the Cloudflare Pages build and clean route", () => {
  expect(redirects).toContain("/join-radiology.html /join-radiology 301");
  expect(build).toContain('test -f "$OUT_DIR/join-radiology.html"');
  expect(build).toContain('test -f "$OUT_DIR/js/rafiq-partner-application.js"');
});
