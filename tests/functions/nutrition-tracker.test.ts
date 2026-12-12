import { describe, expect, test } from "bun:test";
import { calculateNutritionTotals, validateNutritionEntry } from "../../public/js/rafiq-nutrition-tracker.js";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("RAFIQ nutrition tracker", () => {
  test("validates and normalizes a meal entry", () => {
    const row = validateNutritionEntry({
      meal_name: "  وجبة غداء  ", meal_type: "lunch", consumed_on: "2026-12-12",
      calories: "450.25", protein_g: "28", carbs_g: "50", fat_g: "12",
      fiber_g: "6", sugar_g: "4", notes: "ملاحظة"
    });
    expect(row.meal_name).toBe("وجبة غداء");
    expect(row.calories).toBe(450.3);
    expect(row.notes).toBe("ملاحظة");
  });

  test("rejects invalid meal types, dates, negative and excessive values", () => {
    const base = { meal_name: "وجبة", meal_type: "snack", consumed_on: "2026-12-12", calories: 0 };
    expect(() => validateNutritionEntry({ ...base, meal_type: "other" })).toThrow();
    expect(() => validateNutritionEntry({ ...base, consumed_on: "12/12/2026" })).toThrow();
    expect(() => validateNutritionEntry({ ...base, consumed_on: "2026-02-31" })).toThrow();
    expect(() => validateNutritionEntry({ ...base, calories: -1 })).toThrow();
    expect(() => validateNutritionEntry({ ...base, calories: 20001 })).toThrow();
  });

  test("aggregates calories and macronutrients without mutation", () => {
    const rows = [
      { calories: 100, protein_g: 5, carbs_g: 10, fat_g: 2, fiber_g: 1, sugar_g: 3 },
      { calories: 250.5, protein_g: 20, carbs_g: 30, fat_g: 8, fiber_g: 4, sugar_g: 6 }
    ];
    expect(calculateNutritionTotals(rows)).toEqual({
      calories: 350.5, protein_g: 25, carbs_g: 40, fat_g: 10, fiber_g: 5, sugar_g: 9
    });
    expect(rows[0].calories).toBe(100);
  });

  test("links the public page, PWA assets, and private Supabase migration", () => {
    const page = read("../../public/nutrition.html");
    const script = read("../../public/js/rafiq-nutrition-tracker.js");
    const migration = read("../../supabase/migrations/20261212141000_rafiq_nutrition_tracker.sql");
    const homepage = read("../../public/index.html");
    const worker = read("../../public/sw.js");
    const build = read("../../ops/build-cloudflare-pages.sh");
    expect(homepage).toContain('href="/nutrition.html"');
    expect(page).toContain('id="mealForm"');
    expect(script).toContain('from("rafiq_nutrition_entries")');
    expect(script).toContain("signInWithOAuth");
    expect(script).toContain("localStorage");
    expect(migration).toContain("enable row level security");
    expect(migration).toContain("auth.uid()");
    expect(migration).toContain("to authenticated");
    expect(migration).toContain("revoke all on table public.rafiq_nutrition_entries from anon, public");
    expect(migration).not.toContain("service_role_key");
    expect(worker).toContain('"/nutrition.html"');
    expect(worker).toContain('"/js/rafiq-nutrition-tracker.js?v=1"');
    expect(build).toContain('test -f "$OUT_DIR/nutrition.html"');
    expect(build).toContain('test -f "$OUT_DIR/js/rafiq-nutrition-tracker.js"');
  });
});
