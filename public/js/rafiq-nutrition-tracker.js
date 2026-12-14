const SUPABASE_URL = "https://qmuxaehrahfsnabyjens.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_AYoQSOTwTF1w3RT6CglKmA_WVcYUVlD";
const LOCAL_KEY = "rafiq.nutrition.entries.v1";
const MEAL_TYPES = new Set(["breakfast", "lunch", "dinner", "snack"]);

export function validateNutritionEntry(input) {
  const meal_name = String(input?.meal_name ?? "").trim();
  const meal_type = String(input?.meal_type ?? "snack");
  const consumed_on = String(input?.consumed_on ?? "");
  if (!meal_name || meal_name.length > 120) throw new TypeError("أدخل اسماً للوجبة لا يتجاوز 120 حرفاً.");
  if (!MEAL_TYPES.has(meal_type)) throw new TypeError("نوع الوجبة غير صالح.");
  const parsedDate = new Date(consumed_on + "T00:00:00.000Z");
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(consumed_on) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== consumed_on) {
    throw new TypeError("التاريخ غير صالح.");
  }
  const limits = { calories: 20000, protein_g: 2000, carbs_g: 2000, fat_g: 2000, fiber_g: 2000, sugar_g: 2000 };
  const values = {};
  for (const [key, max] of Object.entries(limits)) {
    const value = Number(input?.[key] ?? 0);
    if (!Number.isFinite(value) || value < 0 || value > max) throw new TypeError("قيمة غير صالحة في: " + key);
    values[key] = Math.round(value * 10) / 10;
  }
  const notes = String(input?.notes ?? "").trim();
  if (notes.length > 500) throw new TypeError("الملاحظات تتجاوز 500 حرف.");
  return { meal_name, meal_type, consumed_on, ...values, notes: notes || null };
}

export function calculateNutritionTotals(entries = []) {
  const keys = ["calories", "protein_g", "carbs_g", "fat_g", "fiber_g", "sugar_g"];
  const totals = Object.fromEntries(keys.map((key) => [key, 0]));
  for (const entry of entries) for (const key of keys) totals[key] += Number(entry?.[key] ?? 0) || 0;
  for (const key of keys) totals[key] = Math.round(totals[key] * 10) / 10;
  return totals;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function localDate() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}
function readLocal() {
  try { const value = JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function writeLocal(entries) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(entries)); return true; }
  catch { return false; }
}
function showStatus(message, error = false) {
  const node = document.getElementById("statusMessage");
  if (node) { node.textContent = message; node.classList.toggle("error", error); }
}
function initNutritionTracker() {
  const $ = (id) => document.getElementById(id);
  const db = window.supabase?.createClient?.(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const dateInput = $("entryDate");
  const form = $("mealForm");
  if (!form || !dateInput) return;
  let user = null;
  let rows = [];
  let editingId = null;
  let localRows = readLocal();
  let dailyTargets = null;

  dateInput.value = localDate();
  const targetForm = $("targetForm");
  if (targetForm) targetForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!targetForm.reportValidity()) return;
    const age = Number($("targetAge").value), height = Number($("targetHeight").value), weight = Number($("targetWeight").value);
    if (!Number.isFinite(age) || age < 18 || age > 100 || height < 120 || height > 230 || weight < 25 || weight > 350) {
      showStatus("تحقق من العمر والطول والوزن المدخل.", true); return;
    }
    const sex = $("targetSex").value, activity = Number($("targetActivity").value);
    const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === "male" ? 5 : -161);
    const calories = Math.round(bmr * activity);
    const split = $("macroStyle").value === "protein" ? { protein: .30, carbs: .40, fat: .30 } : { protein: .20, carbs: .50, fat: .30 };
    dailyTargets = { calories, protein: Math.round(calories * split.protein / 4), carbs: Math.round(calories * split.carbs / 4), fat: Math.round(calories * split.fat / 9) };
    $("targetBmr").textContent = money(bmr);
    $("targetCalories").textContent = money(calories);
    $("targetProtein").textContent = money(dailyTargets.protein);
    $("targetCarbs").textContent = money(dailyTargets.carbs);
    $("targetFat").textContent = "الدهون اليومية التقريبية: " + money(dailyTargets.fat) + " g";
    $("targetResults").classList.remove("hidden");
    render();
  });
  $("clearTarget")?.addEventListener("click", () => {
    targetForm.reset(); dailyTargets = null; $("targetResults").classList.add("hidden");
  });
  const labels = { breakfast: "الفطور", lunch: "الغداء", dinner: "العشاء", snack: "وجبة خفيفة" };
  const money = (value) => Number(value || 0).toLocaleString("en-US", { maximumFractionDigits: 1 });

  function setMode() {
    $("storageMode").textContent = user ? "حفظ سحابي خاص" : "حفظ محلي على الجهاز";
    $("accountInfo").textContent = user
      ? "الحساب الحالي: " + (user.email || "حساب Google") + " — سجلاتك السحابية خاصة بحسابك."
      : "وضع الزائر: تُحفظ السجلات على هذا الجهاز فقط. سجّل الدخول بحساب Google لتفعيل الحفظ السحابي.";
    $("signInButton").classList.toggle("hidden", !!user);
    $("signOutButton").classList.toggle("hidden", !user);
    $("migrateButton").classList.toggle("hidden", !user || localRows.length === 0);
  }

  function render() {
    const totals = calculateNutritionTotals(rows);
    $("totalCalories").textContent = money(totals.calories);
    $("totalProtein").textContent = money(totals.protein_g) + " g";
    $("totalCarbs").textContent = money(totals.carbs_g) + " g";
    $("totalFat").textContent = money(totals.fat_g) + " g";
    $("secondaryTotals").textContent = "الألياف: " + money(totals.fiber_g) + " g · السكريات: " + money(totals.sugar_g) + " g";
    if (dailyTargets) {
      const bars = [
        ["Calories", totals.calories, dailyTargets.calories, "kcal"],
        ["Protein", totals.protein_g, dailyTargets.protein, "g"],
        ["Carbs", totals.carbs_g, dailyTargets.carbs, "g"],
        ["Fat", totals.fat_g, dailyTargets.fat, "g"]
      ];
      for (const [key, eaten, target, unit] of bars) {
        const progress = $("progress" + key);
        progress.max = target || 1;
        progress.value = Math.min(eaten, target || 1);
        $("progress" + key + "Text").textContent = money(eaten) + " / " + money(target) + " " + unit;
      }
    }
    $("mealList").innerHTML = rows.length ? rows.map((row) => `
      <article class="meal" data-meal-id="${escapeHtml(row.id)}">
        <div class="meal-head"><h3>${escapeHtml(row.meal_name)}</h3><span class="small">${escapeHtml(labels[row.meal_type] || row.meal_type)}</span></div>
        <div class="meal-meta"><span>${money(row.calories)} kcal</span><span>بروتين ${money(row.protein_g)}g</span><span>كربوهيدرات ${money(row.carbs_g)}g</span><span>دهون ${money(row.fat_g)}g</span><span>ألياف ${money(row.fiber_g)}g</span><span>سكريات ${money(row.sugar_g)}g</span></div>
        ${row.notes ? `<p class="small">${escapeHtml(row.notes)}</p>` : ""}
        <div class="meal-actions"><button class="btn alt" type="button" data-edit-meal="${escapeHtml(row.id)}">تعديل</button><button class="btn danger" type="button" data-delete-meal="${escapeHtml(row.id)}">حذف</button></div>
      </article>`).join("") : '<p class="muted">لا توجد وجبات مسجلة لهذا التاريخ.</p>';
  }

  async function loadRows() {
    const date = dateInput.value;
    if (user && db) {
      const { data, error } = await db.from("rafiq_nutrition_entries").select("*").eq("user_id", user.id).eq("consumed_on", date).order("created_at", { ascending: false });
      if (error) { showStatus("تعذر تحميل السجل السحابي. يمكنك المحاولة لاحقاً.", true); rows = []; }
      else { rows = data || []; showStatus("تم تحميل سجلات حسابك الخاص."); }
    } else {
      rows = localRows.filter((row) => row.consumed_on === date).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      showStatus("تُحفظ السجلات محلياً على هذا الجهاز.");
    }
    render();
  }

  function resetForm() {
    editingId = null;
    form.reset();
    $("calories").value = "0";
    for (const id of ["protein", "carbs", "fat", "fiber", "sugar"]) $(id).value = "0";
    $("formTitle").textContent = "إضافة وجبة";
    $("saveMealButton").textContent = "حفظ الوجبة";
    $("cancelEditButton").classList.add("hidden");
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const payload = validateNutritionEntry({
        meal_name: $("mealName").value, meal_type: $("mealType").value, consumed_on: dateInput.value,
        calories: $("calories").value, protein_g: $("protein").value, carbs_g: $("carbs").value,
        fat_g: $("fat").value, fiber_g: $("fiber").value, sugar_g: $("sugar").value, notes: $("notes").value
      });
      if (user && db) {
        const query = editingId
          ? db.from("rafiq_nutrition_entries").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editingId).eq("user_id", user.id)
          : db.from("rafiq_nutrition_entries").insert({ ...payload, user_id: user.id });
        const { error } = await query;
        if (error) throw error;
      } else if (editingId) {
        localRows = localRows.map((row) => row.id === editingId ? { ...row, ...payload, updated_at: new Date().toISOString() } : row);
        if (!writeLocal(localRows)) throw new Error("تعذر الحفظ على هذا الجهاز.");
      } else {
        localRows.push({ ...payload, id: crypto.randomUUID(), created_at: new Date().toISOString() });
        if (!writeLocal(localRows)) throw new Error("تعذر الحفظ على هذا الجهاز.");
      }
      resetForm();
      await loadRows();
      showStatus("تم حفظ الوجبة بنجاح.");
    } catch (error) { showStatus(error?.message || "تعذر حفظ الوجبة.", true); }
  });

  $("mealList").addEventListener("click", async (event) => {
    const edit = event.target.closest("[data-edit-meal]");
    const remove = event.target.closest("[data-delete-meal]");
    if (edit) {
      const row = rows.find((item) => item.id === edit.dataset.editMeal);
      if (!row) return;
      editingId = row.id;
      $("mealName").value = row.meal_name;
      $("mealType").value = row.meal_type;
      $("calories").value = row.calories;
      $("protein").value = row.protein_g;
      $("carbs").value = row.carbs_g;
      $("fat").value = row.fat_g;
      $("fiber").value = row.fiber_g;
      $("sugar").value = row.sugar_g;
      $("notes").value = row.notes || "";
      $("formTitle").textContent = "تعديل الوجبة";
      $("saveMealButton").textContent = "حفظ التعديلات";
      $("cancelEditButton").classList.remove("hidden");
      $("mealName").focus();
    } else if (remove && confirm("هل تريد حذف هذه الوجبة؟")) {
      const id = remove.dataset.deleteMeal;
      try {
        if (user && db) {
          const { error } = await db.from("rafiq_nutrition_entries").delete().eq("id", id).eq("user_id", user.id);
          if (error) throw error;
        } else {
          localRows = localRows.filter((row) => row.id !== id);
          if (!writeLocal(localRows)) throw new Error("تعذر تحديث السجل المحلي.");
        }
        await loadRows();
        showStatus("تم حذف الوجبة.");
      } catch (error) { showStatus(error?.message || "تعذر حذف الوجبة.", true); }
    }
  });

  $("cancelEditButton").addEventListener("click", resetForm);
  dateInput.addEventListener("change", loadRows);
  $("signInButton").addEventListener("click", async () => {
    if (!db) return showStatus("تعذر الاتصال بخدمة تسجيل الدخول.", true);
    const { error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.href } });
    if (error) showStatus("تعذر بدء تسجيل الدخول: " + error.message, true);
  });
  $("signOutButton").addEventListener("click", async () => {
    if (!db) return;
    const { error } = await db.auth.signOut();
    if (error) showStatus("تعذر تسجيل الخروج.", true);
    else { user = null; setMode(); await loadRows(); }
  });
  $("migrateButton").addEventListener("click", async () => {
    if (!user || !db || !localRows.length) return;
    if (!confirm("سيتم نسخ " + localRows.length + " سجلاً محلياً إلى حسابك السحابي. هل توافق؟")) return;
    const payload = localRows.map(({ id, created_at, updated_at, ...row }) => ({ ...row, user_id: user.id }));
    const { error } = await db.from("rafiq_nutrition_entries").insert(payload);
    if (error) return showStatus("لم يكتمل النقل؛ بقيت السجلات المحلية دون تغيير.", true);
    localRows = [];
    writeLocal(localRows);
    setMode();
    await loadRows();
    showStatus("تم نقل السجلات المحلية إلى حسابك وحذف النسخة المحلية.");
  });


  // Katori CSV/JSON bridge: local file only; preview and explicit user confirmation required.
  let katoriImportRows = [];
  function parseCsvRows(source) {
    const first = source.split(/\r?\n/, 1)[0] || "";
    const candidates = [",", ";", "\t"];
    const delimiter = candidates.sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const out = []; let row = [], cell = "", quoted = false;
    for (let i = 0; i < source.length; i++) {
      const ch = source[i], next = source[i + 1];
      if (ch === '"' && quoted && next === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = !quoted;
      else if (ch === delimiter && !quoted) { row.push(cell); cell = ""; }
      else if ((ch === "\n" || ch === "\r") && !quoted) {
        if (ch === "\r" && next === "\n") i++;
        row.push(cell); cell = "";
        if (row.some((v) => String(v).trim() !== "")) out.push(row);
        row = [];
      } else cell += ch;
    }
    row.push(cell);
    if (row.some((v) => String(v).trim() !== "")) out.push(row);
    if (out.length < 2) throw new Error("ملف CSV فارغ أو لا يحتوي صفوف بيانات.");
    const headers = out.shift().map((v) => String(v).trim().replace(/^\uFEFF/, ""));
    return out.map((cells) => Object.fromEntries(headers.map((key, i) => [key, cells[i] ?? ""])));
  }
  function flattenKatoriJson(input) {
    if (Array.isArray(input)) return input;
    if (Array.isArray(input?.entries)) return input.entries;
    if (Array.isArray(input?.items)) return input.items;
    if (Array.isArray(input?.days)) return input.days.flatMap((day) =>
      (day.meals || []).flatMap((meal) => (meal.entries || []).map((entry) => ({
        ...entry, date: day.date || day.day || input.date, meal: meal.id || meal.name || meal.meal
      }))));
    if (Array.isArray(input?.meals)) return input.meals.flatMap((meal) =>
      (meal.entries || []).map((entry) => ({
        ...entry, date: entry.date || input.date || input.day, meal: entry.meal || meal.id || meal.name
      })));
    throw new Error("لم أتعرف إلى بنية JSON. يلزم أن يحتوي الملف على entries أو items أو meals أو days.");
  }
  function normalizeImportRow(raw) {
    const normalized = Object.fromEntries(Object.entries(raw || {}).map(([k, v]) => [
      String(k).toLowerCase().replace(/[\s_-]+/g, "").replace(/[^\p{L}\p{N}]/gu, ""), v
    ]));
    const pick = (...keys) => {
      for (const key of keys) {
        const value = normalized[key.toLowerCase().replace(/[\s_-]+/g, "").replace(/[^\p{L}\p{N}]/gu, "")];
        if (value !== undefined && value !== null && String(value).trim() !== "") return value;
      }
      return "";
    };
    const nutrients = raw?.nutrients || raw?.nutrition || {};
    const dateValue = pick("consumed_on", "date", "day", "logged_at", "created_at", "timestamp") || raw?.date;
    const date = String(dateValue || "").trim().slice(0, 10);
    const name = pick("meal_name", "food_name", "food", "item", "name", "description") || raw?.name;
    const slot = String(pick("meal_type", "meal_slot", "slot", "meal") || "").toLowerCase();
    const mealMap = {
      breakfast: "breakfast", "morning-snack": "snack", lunch: "lunch",
      "evening-snack": "snack", dinner: "dinner", "late-night-snack": "snack",
      فطور: "breakfast", الفطور: "breakfast", غداء: "lunch", الغداء: "lunch",
      عشاء: "dinner", العشاء: "dinner", وجبةخفيفة: "snack", snack: "snack"
    };
    const number = (direct, nested) => {
      const value = direct !== "" && direct !== undefined ? direct : nested;
      if (value === null || value === undefined || String(value).trim() === "") return 0;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : NaN;
    };
    const entry = {
      meal_name: String(name || "").trim(),
      meal_type: mealMap[slot] || "snack",
      consumed_on: date,
      calories: number(pick("calories", "kcal", "energy"), nutrients.calories),
      protein_g: number(pick("protein_g", "protein"), nutrients.protein),
      carbs_g: number(pick("carbs_g", "carbs", "carbohydrates"), nutrients.carbs),
      fat_g: number(pick("fat_g", "fat"), nutrients.fat),
      fiber_g: number(pick("fiber_g", "fibre_g", "fiber", "fibre"), nutrients.fibre ?? nutrients.fiber),
      sugar_g: number(pick("sugar_g", "sugar"), nutrients.sugar),
      notes: String(pick("notes", "portion", "serving", "quantity") || "").slice(0, 500)
    };
    try { return { value: validateNutritionEntry(entry), error: null }; }
    catch (error) { return { value: null, error: error.message }; }
  }
  function importFingerprint(row) {
    return [row.consumed_on, row.meal_type, row.meal_name.trim().toLowerCase(),
      row.calories, row.protein_g, row.carbs_g, row.fat_g, row.fiber_g, row.sugar_g,
      String(row.notes || "").trim().toLowerCase()].join("|");
  }
  $("katoriPreviewButton")?.addEventListener("click", async () => {
    const file = $("katoriImportFile")?.files?.[0];
    const status = $("katoriImportStatus"), preview = $("katoriImportPreview"), button = $("katoriImportButton");
    katoriImportRows = []; button.disabled = true; preview.innerHTML = "";
    if (!file) { status.textContent = "اختر ملف CSV أو JSON أولاً."; status.classList.add("error"); return; }
    try {
      const source = await file.text();
      const parsed = file.name.toLowerCase().endsWith(".json") ? flattenKatoriJson(JSON.parse(source)) : parseCsvRows(source);
      const results = parsed.map((raw, index) => ({ index: index + 1, ...normalizeImportRow(raw) }));
      const accepted = results.filter((item) => item.value);
      const invalid = results.filter((item) => !item.value);
      const seen = new Set(), unique = [];
      for (const item of accepted) {
        const key = importFingerprint(item.value);
        if (!seen.has(key)) { seen.add(key); unique.push(item.value); }
      }
      let existing = localRows;
      if (user && db) {
        const response = await db.from("rafiq_nutrition_entries").select("consumed_on,meal_type,meal_name,calories,protein_g,carbs_g,fat_g").eq("user_id", user.id);
        if (response.error) throw response.error;
        existing = response.data || [];
      }
      if (user && localRows.length) existing = existing.concat(localRows);
      const existingKeys = new Set(existing.map(importFingerprint));
      const fresh = unique.filter((row) => !existingKeys.has(importFingerprint(row)));
      katoriImportRows = fresh;
      const sample = results.slice(0, 8).map((item) => item.value
        ? "<tr><td>" + escapeHtml(item.value.consumed_on) + "</td><td>" + escapeHtml(item.value.meal_name) + "</td><td>" + money(item.value.calories) + "</td><td>صالح</td></tr>"
        : "<tr><td colspan=\"3\">السطر " + item.index + ": " + escapeHtml(item.error) + "</td><td>مرفوض</td></tr>").join("");
      preview.innerHTML = "<div class=\"summary\" style=\"margin:12px 0\">" +
        "<div class=\"metric\"><b>" + parsed.length + "</b><span>إجمالي السجلات</span></div>" +
        "<div class=\"metric\"><b>" + fresh.length + "</b><span>جاهزة للاستيراد</span></div>" +
        "<div class=\"metric\"><b>" + (unique.length - fresh.length) + "</b><span>مكررة أو موجودة</span></div>" +
        "<div class=\"metric\"><b>" + invalid.length + "</b><span>غير صالحة</span></div></div>" +
        "<div style=\"overflow:auto\"><table style=\"width:100%;border-collapse:collapse;text-align:right\">" +
        "<thead><tr><th>التاريخ</th><th>الوجبة</th><th>السعرات</th><th>الحالة</th></tr></thead><tbody>" + sample + "</tbody></table></div>";
      status.textContent = "اكتملت المعاينة. لن تُحفظ السجلات إلا بعد ضغط زر الاستيراد.";
      status.classList.remove("error"); button.disabled = fresh.length === 0;
    } catch (error) {
      status.textContent = error?.message || "تعذر قراءة الملف."; status.classList.add("error");
    }
  });
  $("katoriImportButton")?.addEventListener("click", async () => {
    if (!katoriImportRows.length) return;
    const count = katoriImportRows.length;
    if (!confirm("سيتم استيراد " + count + " سجلاً إلى RAFIQ. لن يتم تعديل أو حذف أي بيانات في Katori. هل تريد المتابعة؟")) return;
    const button = $("katoriImportButton"); button.disabled = true;
    try {
      if (user && db) {
        for (let i = 0; i < katoriImportRows.length; i += 50) {
          const batch = katoriImportRows.slice(i, i + 50).map((row) => ({ ...row, user_id: user.id }));
          const { error } = await db.from("rafiq_nutrition_entries").insert(batch);
          if (error) throw error;
        }
      } else {
        const now = new Date().toISOString();
        localRows.push(...katoriImportRows.map((row) => ({ ...row, id: crypto.randomUUID(), created_at: now })));
        if (!writeLocal(localRows)) throw new Error("تعذر حفظ السجلات على هذا الجهاز.");
      }
      katoriImportRows = [];
      $("katoriImportStatus").textContent = "تم استيراد " + count + " سجلاً إلى " + (user ? "حساب RAFIQ الخاص" : "التخزين المحلي") + ".";
      $("katoriImportStatus").classList.remove("error");
      $("katoriImportPreview").innerHTML = "";
      $("katoriImportFile").value = "";
      await loadRows(); setMode();
    } catch (error) {
      $("katoriImportStatus").textContent = "لم يكتمل الاستيراد: " + (error?.message || "خطأ غير معروف") + ". راجع السجل قبل إعادة المحاولة لتجنب التكرار.";
      $("katoriImportStatus").classList.add("error"); button.disabled = false;
    }
  });

  async function restoreSession() {
    if (!db) { user = null; setMode(); await loadRows(); showStatus("الحفظ المحلي متاح؛ تعذر تحميل مكتبة Supabase.", true); return; }
    const { data, error } = await db.auth.getSession();
    if (error) showStatus("تعذر التحقق من الجلسة. يمكنك استخدام الحفظ المحلي.", true);
    user = data?.session?.user || null;
    setMode();
    await loadRows();
  }
  restoreSession();
  db?.auth.onAuthStateChange((_event, session) => {
    user = session?.user || null;
    setMode();
    loadRows();
  });
}
if (typeof document !== "undefined") initNutritionTracker();
