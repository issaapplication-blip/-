const PACE = Object.freeze({
  easy: { met: 2.8, cadence: 80 },
  moderate: { met: 3.5, cadence: 100 },
  brisk: { met: 4.3, cadence: 120 }
});

function finiteNumber(value, name, min, max) {
  if (value === "" || value === null || value === undefined) throw new RangeError(name + " is required.");
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new RangeError(name + " must be between " + min + " and " + max + ".");
  }
  return n;
}

export function calculateWalkingMetrics({ steps, weightKg, heightCm, pace = "moderate" }) {
  const count = finiteNumber(steps, "steps", 0, 100000);
  if (!Number.isInteger(count)) throw new RangeError("steps must be a whole number.");
  const weight = finiteNumber(weightKg, "weightKg", 25, 250);
  const height = finiteNumber(heightCm, "heightCm", 120, 220);
  const selectedPace = PACE[pace];
  if (!selectedPace) throw new RangeError("pace must be easy, moderate, or brisk.");

  const strideMeters = height * 0.413 / 100;
  const distanceKm = count * strideMeters / 1000;
  const durationMinutes = count / selectedPace.cadence;
  const calories = selectedPace.met * weight * durationMinutes / 60;

  return {
    steps: count,
    distanceKm,
    durationMinutes,
    calories,
    cadenceSpm: selectedPace.cadence,
    met: selectedPace.met
  };
}

export function estimateStepsForCalories({ targetCalories, weightKg, pace = "moderate" }) {
  const target = finiteNumber(targetCalories, "targetCalories", 1, 5000);
  const weight = finiteNumber(weightKg, "weightKg", 25, 250);
  const selectedPace = PACE[pace];
  if (!selectedPace) throw new RangeError("pace must be easy, moderate, or brisk.");
  const steps = target * 60 * selectedPace.cadence / (selectedPace.met * weight);
  return Math.ceil(steps / 10) * 10;
}

const COPY = {
  ar: {
    title: "حاسبة الخطوات والسعرات | RAFIQ",
    eyebrow: "RAFIQ | رفيق · المشي والنشاط البدني",
    heading: "حاسبة الخطوات والسعرات",
    lead: "قدّر مسافة المشي ومدته والطاقة المستهلكة، أو احسب عدد الخطوات التقريبي لهدف من السعرات.",
    note: "هذه تقديرات حسابية وليست قياساً مباشراً. لا تُعد بديلاً عن عدّاد الخطوات أو التقييم الصحي.",
    calcHeading: "احسب نشاط المشي",
    steps: "عدد الخطوات",
    weight: "الوزن (كغ)",
    height: "الطول (سم)",
    pace: "سرعة المشي",
    easy: "هادئة",
    moderate: "متوسطة",
    brisk: "سريعة",
    calculate: "احسب النتائج",
    distance: "المسافة التقديرية",
    duration: "المدة التقديرية",
    calories: "السعرات التقديرية",
    reverseHeading: "كم خطوة لهدف السعرات؟",
    targetCalories: "هدف السعرات (كيلو سعرة)",
    estimate: "قدّر عدد الخطوات",
    estimatedSteps: "الخطوات المطلوبة تقريباً",
    goalHeading: "هدفي اليومي",
    dailyGoal: "هدف الخطوات اليومي",
    progress: "إنجاز هدف اليوم",
    historyHeading: "سجل آخر 7 أيام",
    clear: "مسح السجل",
    noHistory: "لا يوجد نشاط مسجل بعد. أدخل خطواتك واحسب النتائج لإضافة سجل اليوم.",
    privacyHeading: "الخصوصية وحدود الحساب",
    privacy: "تُحفظ الخطوات والهدف اختيارياً على هذا الجهاز فقط عبر التخزين المحلي، ولا تُرسل إلى RAFIQ أو Supabase. يمكنك مسح السجل في أي وقت. لا يقرأ RAFIQ مستشعرات الهاتف ولا يعدّ الخطوات تلقائياً.",
    medical: "السعرات والمسافة والمدة تقديرات تختلف حسب طول الخطوة والسرعة والتضاريس واللياقة. لا تستخدمها لتحديد خطة علاجية أو غذائية. استشر مختصاً عند وجود حالة صحية أو قبل تغيير مستوى نشاطك.",
    back: "العودة إلى RAFIQ",
    invalid: "تحقق من القيم المدخلة ثم أعد المحاولة.",
    saved: "تم تحديث حساب اليوم على هذا الجهاز.",
    cleared: "تم مسح سجل النشاط المحلي.",
    saveHistory: "حفظ سجل اليوم على هذا الجهاز",
    notSaved: "اكتمل الحساب دون حفظ سجل النشاط.",
    stepsUnit: "خطوة",
    km: "كم",
    minutes: "دقيقة",
    kcal: "كيلو سعرة",
    date: "التاريخ",
    daySteps: "الخطوات",
    dayCalories: "السعرات"
  },
  en: {
    title: "Steps & Calories Calculator | RAFIQ",
    eyebrow: "RAFIQ · Walking and physical activity",
    heading: "Steps & Calories Calculator",
    lead: "Estimate walking distance, duration and energy use, or estimate the steps for a calorie target.",
    note: "These are estimates, not direct measurements or a replacement for a step counter or health assessment.",
    calcHeading: "Calculate walking activity",
    steps: "Step count",
    weight: "Weight (kg)",
    height: "Height (cm)",
    pace: "Walking pace",
    easy: "Easy",
    moderate: "Moderate",
    brisk: "Brisk",
    calculate: "Calculate",
    distance: "Estimated distance",
    duration: "Estimated duration",
    calories: "Estimated calories",
    reverseHeading: "How many steps for a calorie target?",
    targetCalories: "Calorie target (kcal)",
    estimate: "Estimate steps",
    estimatedSteps: "Approximate steps required",
    goalHeading: "Daily goal",
    dailyGoal: "Daily step goal",
    progress: "Today's goal progress",
    historyHeading: "Last 7 days",
    clear: "Clear history",
    noHistory: "No activity recorded yet. Enter your steps and calculate to add today's entry.",
    privacyHeading: "Privacy and limits",
    privacy: "Steps and goals are optionally stored on this device only using local storage. They are not sent to RAFIQ or Supabase. You can clear the log at any time. RAFIQ does not read phone sensors or count steps automatically.",
    medical: "Calories, distance and duration are estimates affected by stride, pace, terrain and fitness. Do not use them as a treatment or diet plan. Consult a professional before changing activity if you have a health condition.",
    back: "Back to RAFIQ",
    invalid: "Check the entered values and try again.",
    saved: "Today's calculation was updated on this device.",
    cleared: "Local activity history cleared.",
    saveHistory: "Save today’s log on this device",
    notSaved: "Calculation complete; activity was not saved.",
    stepsUnit: "steps",
    km: "km",
    minutes: "min",
    kcal: "kcal",
    date: "Date",
    daySteps: "Steps",
    dayCalories: "Calories"
  },
  fr: {
    title: "Calculateur de pas et calories | RAFIQ",
    eyebrow: "RAFIQ · Marche et activité physique",
    heading: "Calculateur de pas et calories",
    lead: "Estimez la distance, la durée et l'énergie dépensée, ou le nombre de pas pour un objectif calorique.",
    note: "Il s'agit d'estimations, pas de mesures directes ni d'un remplacement d'un podomètre ou d'un avis médical.",
    calcHeading: "Calculer l'activité de marche",
    steps: "Nombre de pas",
    weight: "Poids (kg)",
    height: "Taille (cm)",
    pace: "Allure de marche",
    easy: "Lente",
    moderate: "Modérée",
    brisk: "Rapide",
    calculate: "Calculer",
    distance: "Distance estimée",
    duration: "Durée estimée",
    calories: "Calories estimées",
    reverseHeading: "Combien de pas pour un objectif calorique ?",
    targetCalories: "Objectif calorique (kcal)",
    estimate: "Estimer les pas",
    estimatedSteps: "Nombre de pas approximatif",
    goalHeading: "Objectif quotidien",
    dailyGoal: "Objectif quotidien de pas",
    progress: "Progression du jour",
    historyHeading: "Les 7 derniers jours",
    clear: "Effacer l'historique",
    noHistory: "Aucune activité enregistrée. Saisissez vos pas et calculez pour ajouter l'entrée du jour.",
    privacyHeading: "Confidentialité et limites",
    privacy: "Les pas et objectifs sont enregistrés, si vous le souhaitez, uniquement sur cet appareil. Ils ne sont envoyés ni à RAFIQ ni à Supabase. Vous pouvez effacer l'historique à tout moment. RAFIQ ne lit pas les capteurs du téléphone et ne compte pas automatiquement les pas.",
    medical: "Les calories, la distance et la durée sont des estimations influencées par la foulée, l'allure, le terrain et la condition physique. Elles ne constituent pas un programme médical ou alimentaire.",
    back: "Retour à RAFIQ",
    invalid: "Vérifiez les valeurs saisies et réessayez.",
    saved: "Le calcul du jour a été mis à jour sur cet appareil.",
    cleared: "Historique local effacé.",
    saveHistory: "Enregistrer le journal du jour sur cet appareil",
    notSaved: "Calcul terminé ; activité non enregistrée.",
    stepsUnit: "pas",
    km: "km",
    minutes: "min",
    kcal: "kcal",
    date: "Date",
    daySteps: "Pas",
    dayCalories: "Calories"
  },
  it: {
    title: "Calcolatore passi e calorie | RAFIQ",
    eyebrow: "RAFIQ · Camminata e attività fisica",
    heading: "Calcolatore passi e calorie",
    lead: "Stima distanza, durata ed energia consumata, oppure i passi necessari per un obiettivo calorico.",
    note: "Sono stime, non misurazioni dirette né sostituti di un contapassi o di una valutazione sanitaria.",
    calcHeading: "Calcola l'attività di camminata",
    steps: "Numero di passi",
    weight: "Peso (kg)",
    height: "Altezza (cm)",
    pace: "Ritmo di camminata",
    easy: "Lento",
    moderate: "Moderato",
    brisk: "Veloce",
    calculate: "Calcola",
    distance: "Distanza stimata",
    duration: "Durata stimata",
    calories: "Calorie stimate",
    reverseHeading: "Quanti passi per un obiettivo calorico?",
    targetCalories: "Obiettivo calorico (kcal)",
    estimate: "Stima i passi",
    estimatedSteps: "Passi approssimativi richiesti",
    goalHeading: "Obiettivo giornaliero",
    dailyGoal: "Obiettivo giornaliero di passi",
    progress: "Progresso di oggi",
    historyHeading: "Ultimi 7 giorni",
    clear: "Cancella cronologia",
    noHistory: "Nessuna attività registrata. Inserisci i passi e calcola per aggiungere la voce di oggi.",
    privacyHeading: "Privacy e limiti",
    privacy: "Passi e obiettivi sono salvati, facoltativamente, solo su questo dispositivo. Non vengono inviati a RAFIQ o Supabase. Puoi cancellare il registro in qualsiasi momento. RAFIQ non legge i sensori del telefono e non conta automaticamente i passi.",
    medical: "Calorie, distanza e durata sono stime influenzate da falcata, ritmo, terreno e forma fisica. Non costituiscono un piano medico o alimentare.",
    back: "Torna a RAFIQ",
    invalid: "Controlla i valori inseriti e riprova.",
    saved: "Il calcolo di oggi è stato aggiornato su questo dispositivo.",
    cleared: "Cronologia locale cancellata.",
    saveHistory: "Salva il registro di oggi su questo dispositivo",
    notSaved: "Calcolo completato; attività non salvata.",
    stepsUnit: "passi",
    km: "km",
    minutes: "min",
    kcal: "kcal",
    date: "Data",
    daySteps: "Passi",
    dayCalories: "Calorie"
  },
  de: {
    title: "Schritte- und Kalorienrechner | RAFIQ",
    eyebrow: "RAFIQ · Gehen und körperliche Aktivität",
    heading: "Schritte- und Kalorienrechner",
    lead: "Schätze Gehstrecke, Dauer und Energieverbrauch oder die Schritte für ein Kalorienziel.",
    note: "Dies sind Schätzwerte, keine direkten Messungen und kein Ersatz für Schrittzähler oder medizinische Beratung.",
    calcHeading: "Gehaktivität berechnen",
    steps: "Schrittzahl",
    weight: "Gewicht (kg)",
    height: "Größe (cm)",
    pace: "Gehgeschwindigkeit",
    easy: "Langsam",
    moderate: "Mäßig",
    brisk: "Zügig",
    calculate: "Berechnen",
    distance: "Geschätzte Strecke",
    duration: "Geschätzte Dauer",
    calories: "Geschätzte Kalorien",
    reverseHeading: "Wie viele Schritte für ein Kalorienziel?",
    targetCalories: "Kalorienziel (kcal)",
    estimate: "Schritte schätzen",
    estimatedSteps: "Ungefähre benötigte Schritte",
    goalHeading: "Tagesziel",
    dailyGoal: "Tägliches Schrittziel",
    progress: "Fortschritt heute",
    historyHeading: "Letzte 7 Tage",
    clear: "Verlauf löschen",
    noHistory: "Noch keine Aktivität gespeichert. Schritte eingeben und berechnen, um den heutigen Eintrag hinzuzufügen.",
    privacyHeading: "Datenschutz und Grenzen",
    privacy: "Schritte und Ziele werden optional nur auf diesem Gerät lokal gespeichert und nicht an RAFIQ oder Supabase gesendet. Der Verlauf kann jederzeit gelöscht werden. RAFIQ liest keine Telefonsensoren aus und zählt Schritte nicht automatisch.",
    medical: "Kalorien, Strecke und Dauer sind Schätzwerte und hängen von Schrittlänge, Tempo, Gelände und Fitness ab. Sie sind kein Behandlungs- oder Ernährungsplan.",
    back: "Zurück zu RAFIQ",
    invalid: "Bitte Eingaben prüfen und erneut versuchen.",
    saved: "Die heutige Berechnung wurde auf diesem Gerät aktualisiert.",
    cleared: "Lokaler Aktivitätsverlauf gelöscht.",
    saveHistory: "Heutiges Protokoll auf diesem Gerät speichern",
    notSaved: "Berechnung abgeschlossen; Aktivität nicht gespeichert.",
    stepsUnit: "Schritte",
    km: "km",
    minutes: "Min.",
    kcal: "kcal",
    date: "Datum",
    daySteps: "Schritte",
    dayCalories: "Kalorien"
  }
};

const LOG_KEY = "rafiq.steps-calories.log.v1";
const GOAL_KEY = "rafiq.steps-calories.goal.v1";
const $ = (id) => document.getElementById(id);
const fmt = (n, digits = 0) => new Intl.NumberFormat(document.documentElement.lang || "ar", { maximumFractionDigits: digits }).format(n);

function localDateKey() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

function currentLanguage() {
  try { return localStorage.getItem("rafiq.lang") || document.documentElement.lang || "ar"; }
  catch { return document.documentElement.lang || "ar"; }
}
function copy() { return COPY[currentLanguage()] || COPY.ar; }
function readLog() {
  try {
    const value = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
    return Array.isArray(value) ? value.filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.date)).slice(0, 7) : [];
  } catch { return []; }
}
function writeLog(log) {
  try { localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(0, 7))); } catch {}
}
function showMessage(message, isError = false) {
  const node = $("statusMessage");
  node.textContent = message;
  node.dataset.error = String(isError);
}

function renderHistory() {
  const c = copy();
  const rows = readLog();
  const list = $("historyList");
  list.replaceChildren();
  if (!rows.length) {
    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = c.noHistory;
    list.appendChild(p);
    return;
  }
  rows.forEach(row => {
    const item = document.createElement("div");
    item.className = "history-row";
    const date = document.createElement("span");
    date.textContent = row.date;
    const steps = document.createElement("strong");
    steps.textContent = fmt(row.steps) + " " + c.stepsUnit;
    const calories = document.createElement("span");
    calories.textContent = fmt(row.calories, 0) + " " + c.kcal;
    item.append(date, steps, calories);
    list.appendChild(item);
  });
}

function renderGoal(currentStepsOverride) {
  const goal = Number($("dailyGoal").value) || 6000;
  const today = localDateKey();
  const todayRow = readLog().find(x => x.date === today);
  const steps = Number.isFinite(currentStepsOverride) ? currentStepsOverride : (todayRow ? Number(todayRow.steps) : 0);
  const pct = Math.min(100, goal > 0 ? steps / goal * 100 : 0);
  $("goalProgress").style.width = pct + "%";
  $("goalProgress").setAttribute("aria-valuenow", String(Math.round(pct)));
  $("goalProgressText").textContent = fmt(steps) + " / " + fmt(goal) + " (" + Math.round(pct) + "%)";
}

function applyLanguage() {
  const c = copy();
  document.querySelectorAll("[data-step-i18n]").forEach(node => {
    const value = c[node.dataset.stepI18n];
    if (value) node.textContent = value;
  });
  document.title = c.title;
  renderHistory();
  renderGoal();
}

function init() {
  const goalInput = $("dailyGoal");
  try { goalInput.value = localStorage.getItem(GOAL_KEY) || "6000"; } catch {}
  applyLanguage();
  document.addEventListener("rafiq:i18n", applyLanguage);

  $("walkingForm").addEventListener("submit", event => {
    event.preventDefault();
    try {
      const metrics = calculateWalkingMetrics({
        steps: $("steps").value,
        weightKg: $("weightKg").value,
        heightCm: $("heightCm").value,
        pace: $("pace").value
      });
      $("distanceResult").textContent = fmt(metrics.distanceKm, 2) + " " + copy().km;
      $("durationResult").textContent = fmt(metrics.durationMinutes, 0) + " " + copy().minutes;
      $("caloriesResult").textContent = fmt(metrics.calories, 0) + " " + copy().kcal;
      $("walkingResults").hidden = false;
      const today = localDateKey();
      if ($("saveHistory").checked) {
        const next = [{ date: today, steps: metrics.steps, calories: metrics.calories, distanceKm: metrics.distanceKm }, ...readLog().filter(x => x.date !== today)].slice(0, 7);
        writeLog(next);
        renderHistory();
        renderGoal();
        showMessage(copy().saved);
      } else {
        renderGoal(metrics.steps);
        showMessage(copy().notSaved);
      }
    } catch {
      $("walkingResults").hidden = true;
      showMessage(copy().invalid, true);
    }
  });

  $("calorieForm").addEventListener("submit", event => {
    event.preventDefault();
    try {
      const steps = estimateStepsForCalories({
        targetCalories: $("targetCalories").value,
        weightKg: $("weightKg").value,
        pace: $("pace").value
      });
      $("stepsEstimate").textContent = fmt(steps) + " " + copy().stepsUnit;
      $("stepsEstimateResult").hidden = false;
    } catch {
      $("stepsEstimateResult").hidden = true;
      showMessage(copy().invalid, true);
    }
  });

  goalInput.addEventListener("change", () => {
    try {
      const goal = finiteNumber(goalInput.value, "dailyGoal", 500, 50000);
      goalInput.value = String(Math.round(goal));
      try { localStorage.setItem(GOAL_KEY, goalInput.value); } catch {}
      renderGoal();
    } catch {
      goalInput.value = "6000";
      showMessage(copy().invalid, true);
    }
  });

  $("clearHistory").addEventListener("click", () => {
    try { localStorage.removeItem(LOG_KEY); } catch {}
    renderHistory();
    renderGoal();
    showMessage(copy().cleared);
  });
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
}
