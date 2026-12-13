import { COMMON_ALLERGENS, compareDeclaredAllergens, reviewSubstitution, buildSupplierQuestions } from "./rafiq-allergen-checks.js";
const $ = (id) => document.getElementById(id);
const splitList = (value) => String(value || "").split(/[,،;؛\n]/).map((x) => x.trim()).filter(Boolean);
const selected = (rootId) => [...$(rootId).querySelectorAll("input:checked")].map((x) => x.value);
const safe = (value) => String(value).replace(/[&<>"']/g, (ch) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[ch]);
const list = (items, empty) => items.length ? "<ul>" + items.map((x) => "<li>" + safe(x) + "</li>").join("") + "</ul>" : "<p>" + empty + "</p>";
function renderAllergenOptions(rootId, prefix) {
  $(rootId).innerHTML = COMMON_ALLERGENS.map((item) => '<label class="check"><input type="checkbox" value="' + safe(item.label) + '" id="' + prefix + "-" + item.id + '"><span>' + safe(item.label) + ' <small>(' + safe(item.en) + ')</small></span></label>').join("");
}
function showResult(rootId, title, body) { const node = $(rootId); node.innerHTML = "<h3>" + title + "</h3>" + body; node.hidden = false; }
function comparisonHtml(result) {
  return '<p class="status">تطابقات معلنة: ' + result.matches.length + '</p>' + list(result.matches, "لم يُدخل تطابق معلن ضمن البيانات المقدمة.") +
    "<strong>مسببات لم تظهر في قائمة التصريحات التي أدخلتها:</strong>" + list(result.notDeclared, "لا توجد عناصر إضافية للمقارنة.") +
    "<strong>معلومات غير محسومة:</strong>" + list(result.uncertainties, "لم تُسجل نقاط عدم يقين ضمن الحقول المحددة.") +
    '<p class="small">عدم ظهور المسبب في القائمة التي أدخلتها لا يعني أن المنتج خالٍ منه أو آمن للاستهلاك.</p>';
}
document.querySelectorAll('[role="tab"]').forEach((tab) => tab.addEventListener("click", () => {
  document.querySelectorAll('[role="tab"]').forEach((item) => item.setAttribute("aria-selected", String(item === tab)));
  document.querySelectorAll('[role="tabpanel"]').forEach((panel) => { panel.hidden = panel.id !== tab.getAttribute("aria-controls"); });
}));
renderAllergenOptions("check-allergens", "check"); renderAllergenOptions("substitute-allergens", "substitute"); renderAllergenOptions("question-allergens", "question");
$("check-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const result = compareDeclaredAllergens({ avoid: selected("check-allergens"), declared: splitList($("declared").value), labelChecked: $("label-checked").checked, crossContactStatus: $("cross-contact").value });
  showResult("check-result", "نتيجة المقارنة — " + safe($("product-name").value), comparisonHtml(result) + "<strong>قائمة المكونات المدخلة (للمراجعة اليدوية فقط):</strong><p>" + safe($("ingredients").value || "لم تُدخل قائمة مكونات.") + "</p><p class=\"small\">لا يجري تحليل نص المكونات تلقائياً؛ أدخل مسببات الحساسية المعلنة في الحقل المخصص أعلاه.</p>");
});
$("check-form").addEventListener("reset", () => { $("check-result").hidden = true; });
$("substitute-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const result = reviewSubstitution({ original: $("original").value, replacement: $("replacement").value, functionNeeded: $("function-needed").selectedOptions[0].textContent, avoid: selected("substitute-allergens"), replacementDeclared: splitList($("replacement-declared").value), labelChecked: $("replacement-label-checked").checked });
  showResult("substitute-result", "مراجعة البديل المقترح", '<p>الأصل: <strong>' + safe(result.original) + '</strong> · البديل: <strong>' + safe(result.replacement) + '</strong></p><p>وظيفة المكوّن: ' + safe(result.functionNeeded) + '</p>' + comparisonHtml(result) + '<p class="warning">' + safe(result.note) + '</p>');
});
$("substitute-form").addEventListener("reset", () => { $("substitute-result").hidden = true; });
$("questions-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const questions = buildSupplierQuestions({ dish: $("dish").value, avoid: selected("question-allergens"), unknowns: $("unknowns").value.split(/\n/) });
  const body = '<ol>' + questions.map((question) => "<li>" + safe(question) + "</li>").join("") + '</ol><button type="button" class="btn" id="copy-questions">نسخ قائمة الأسئلة</button><p id="copy-status" class="copy-status" role="status" aria-live="polite"></p>';
  showResult("questions-result", "قائمة الأسئلة الجاهزة", body);
  $("copy-questions").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(questions.map((q, i) => (i + 1) + ". " + q).join("\n")); $("copy-status").textContent = "تم نسخ القائمة إلى الحافظة."; }
    catch { $("copy-status").textContent = "تعذر النسخ تلقائياً. يمكنك تحديد الأسئلة ونسخها يدوياً."; }
  });
});
