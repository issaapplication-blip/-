import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");
const page = read("public/pharmacies.html");
const migration = read("supabase/migrations/20261214190000_rafiq_pharmacy_directory.sql");
const home = read("public/index.html");
const worker = read("public/sw.js");

test("pharmacy directory uses the existing RAFIQ Supabase project and approved fresh reports only", () => {
  expect(page).toContain("qmuxaehrahfsnabyjens.supabase.co");
  expect(page).toContain("rafiq_pharmacy_availability_reports");
  expect(page).toContain(".eq('approval_status','approved')");
  expect(page).toContain(".gt('valid_until',new Date().toISOString())");
  expect(page).toContain("pharmacy:rafiq_pharmacies!inner");
  expect(page).not.toContain("service_role");
});

test("pharmacy schema enforces RLS and public read-only visibility", () => {
  for (const table of ["rafiq_pharmacies", "rafiq_medication_catalog", "rafiq_pharmacy_availability_reports"]) {
    expect(migration).toContain("alter table public." + table + " enable row level security");
    expect(migration).toContain("revoke all on public." + table + " from anon, authenticated");
    expect(migration).toContain("grant select on public." + table + " to anon, authenticated");
  }
  expect(migration).toContain("verification_status = 'verified'");
  expect(migration).toContain("approval_status = 'approved'");
  expect(migration).toContain("valid_until > now()");
});

test("pharmacy directory remains available without adding a fifth homepage service category", () => {
  const categoryGrid = home.split('class="grid service-category-grid rafiq-service-tiles">')[1]?.split("</div>")[0] || "";
  for (const category of ["/laboratories.html", "/radiology.html", "/physiotherapy.html", "/medical-equipment.html"]) {
    expect(categoryGrid).toContain('href="' + category + '"');
  }
  expect(categoryGrid).not.toContain('href="/pharmacies.html"');
  expect(worker).toContain('"/pharmacies.html"');
  expect(read("ops/build-cloudflare-pages.sh")).toContain('test -f "$OUT_DIR/pharmacies.html"');
});

test("directory language avoids promising stock or giving treatment advice", () => {
  expect(page).toContain("لا يشكّل ضماناً للسعر النهائي لدى الصيدلية أو لتوافر المخزون.");
  expect(page).toContain("لا يقدم هذا الدليل تشخيصاً");
  expect(page).toContain("يُرجى الاتصال بالصيدلية للتأكد قبل التوجه إليها.");
});
