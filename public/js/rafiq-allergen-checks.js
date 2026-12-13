/* RAFIQ | Allergen Notes — deterministic local checks, no storage or network calls. */
export const COMMON_ALLERGENS = [
  { id: "milk", label: "الحليب ومشتقاته", en: "Milk" },
  { id: "egg", label: "البيض", en: "Egg" },
  { id: "fish", label: "الأسماك", en: "Fish" },
  { id: "shellfish", label: "القشريات والمحار", en: "Crustacean shellfish" },
  { id: "tree-nuts", label: "المكسرات الشجرية", en: "Tree nuts" },
  { id: "peanut", label: "الفول السوداني", en: "Peanut" },
  { id: "wheat", label: "القمح", en: "Wheat" },
  { id: "soy", label: "الصويا", en: "Soy" },
  { id: "sesame", label: "السمسم", en: "Sesame" },
];
const clean = (value) => String(value || "").normalize("NFKC").toLowerCase().replace(/[ًٌٍَُِّْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
const unique = (values) => [...new Set((values || []).map(clean).filter(Boolean))];
const aliases = {
  milk: ["milk", "dairy", "الحليب", "حليب", "مشتقات الحليب", "الحليب ومشتقاته"],
  egg: ["egg", "eggs", "البيض", "بيض"],
  fish: ["fish", "الأسماك", "سمك", "السمك"],
  shellfish: ["shellfish", "crustacean shellfish", "القشريات والمحار", "القشريات", "المحار"],
  "tree-nuts": ["tree nuts", "nuts", "المكسرات الشجرية", "المكسرات", "جوز", "لوز", "بندق"],
  peanut: ["peanut", "peanuts", "الفول السوداني", "سوداني"],
  wheat: ["wheat", "القمح", "قمح"],
  soy: ["soy", "soya", "الصويا", "صويا"],
  sesame: ["sesame", "السمسم", "سمسم"],
};
const canonical = (value) => {
  const normalized = clean(value);
  return Object.keys(aliases).find((id) => aliases[id].some((alias) => clean(alias) === normalized)) || normalized;
};
export function compareDeclaredAllergens({ avoid = [], declared = [], labelChecked = false, crossContactStatus = "unknown" } = {}) {
  const checked = unique(avoid), declarations = unique(declared).map(canonical);
  const matches = checked.filter((item) => declarations.includes(canonical(item)));
  const notDeclared = checked.filter((item) => !declarations.includes(canonical(item)));
  const uncertainties = [];
  if (!labelChecked) uncertainties.push("لم يتم تأكيد مراجعة الملصق الفعلي.");
  if (crossContactStatus === "unknown") uncertainties.push("معلومات التلامس العرضي أو التلوث التبادلي غير معروفة.");
  if (crossContactStatus === "supplier confirmed") uncertainties.push("أُدخلت إفادة المورد يدوياً؛ لم يتحقق RAFIQ منها بصورة مستقلة.");
  if (crossContactStatus === "not applicable") uncertainties.push("أُدخلت إفادة المورد بأن التلامس التبادلي غير منطبق؛ لم يتحقق RAFIQ منها بصورة مستقلة.");
  if (!checked.length) uncertainties.push("لم تُحدد مسببات حساسية للمقارنة.");
  return { matches, notDeclared, uncertainties, labelChecked: Boolean(labelChecked), crossContactStatus };
}
export function reviewSubstitution({ original = "", replacement = "", functionNeeded = "", avoid = [], replacementDeclared = [], labelChecked = false } = {}) {
  return { original: String(original).trim(), replacement: String(replacement).trim(), functionNeeded: String(functionNeeded).trim(), ...compareDeclaredAllergens({ avoid, declared: replacementDeclared, labelChecked, crossContactStatus: "unknown" }), note: "مراجعة المكونات المعلنة لا تثبت خلو البديل من مسببات الحساسية ولا تضمن ملاءمته الطبية أو نجاحه في الوصفة." };
}
export function buildSupplierQuestions({ dish = "", avoid = [], unknowns = [] } = {}) {
  const allergens = unique(avoid);
  const questions = [
    ...allergens.map((allergen) => `هل يحتوي ${dish || "هذا الطبق أو المنتج"} على ${allergen} أو مشتقاته، حتى لو لم يظهر في قائمة المكونات؟`),
    "هل تُستخدم أدوات أو أسطح أو زيوت قلي مشتركة مع مسببات الحساسية؟",
    "هل توجد إجراءات لمنع التلوث التبادلي أثناء التحضير والتخزين والتقديم؟",
    "هل يمكن الاطلاع على قائمة المكونات وملصق العبوة الحالي؟",
    ...unknowns.map((item) => String(item).trim()).filter(Boolean),
  ];
  return [...new Set(questions)];
}
