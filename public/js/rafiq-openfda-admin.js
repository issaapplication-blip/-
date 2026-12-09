const FDA_BASE = "https://api.fda.gov/device";

export function sanitizeDeviceTerm(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[^\p{L}\p{N}\s._/-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100)
    .trim();
}

export function buildOpenFdaUrl(kind, value) {
  const term = sanitizeDeviceTerm(value);
  if (term.length < 2) throw new TypeError("Enter at least two letters or numbers.");
  if (kind !== "classification" && kind !== "enforcement") {
    throw new TypeError("Unsupported openFDA device lookup.");
  }
  const endpoint = kind === "classification" ? "classification.json" : "enforcement.json";
  const field = kind === "classification" ? "device_name" : "product_description";
  const url = new URL(FDA_BASE + "/" + endpoint);
  url.searchParams.set("search", field + ':"' + term + '"');
  url.searchParams.set("limit", "10");
  if (kind === "enforcement") url.searchParams.set("sort", "report_date:desc");
  return url.toString();
}

export function normalizeOpenFda(payload, kind) {
  const records = Array.isArray(payload?.results) ? payload.results : [];
  if (kind === "classification") {
    return records.map((record) => ({
      deviceName: String(record?.device_name ?? ""),
      productCode: String(record?.product_code ?? ""),
      deviceClass: String(record?.device_class ?? ""),
      specialty: String(record?.medical_specialty_description ?? ""),
      regulationNumber: String(record?.regulation_number ?? ""),
      definition: String(record?.definition ?? ""),
    })).filter((record) => record.deviceName);
  }
  if (kind === "enforcement") {
    return records.map((record) => ({
      recallNumber: String(record?.recall_number ?? ""),
      classification: String(record?.classification ?? ""),
      status: String(record?.status ?? ""),
      reportDate: String(record?.report_date ?? ""),
      initiatedDate: String(record?.recall_initiation_date ?? ""),
      firm: String(record?.recalling_firm ?? ""),
      product: String(record?.product_description ?? ""),
      reason: String(record?.reason_for_recall ?? ""),
      distribution: String(record?.distribution_pattern ?? ""),
    })).filter((record) => record.product || record.recallNumber);
  }
  throw new TypeError("Unsupported openFDA result type.");
}

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined && text !== null) el.textContent = String(text);
  if (className) el.className = className;
  return el;
}

function addField(card, label, value) {
  if (!value) return;
  const row = element("p");
  row.append(element("strong", label + ": "));
  row.append(document.createTextNode(value));
  card.append(row);
}

function renderOpenFda(kind, records, query) {
  const output = document.getElementById("openFdaResults");
  output.replaceChildren();
  if (!records.length) {
    output.append(element("p", "لا توجد سجلات مطابقة في نتيجة البحث الحالية.", "small"));
    return;
  }
  const sourceUrl = buildOpenFdaUrl(kind, query);
  records.forEach((record) => {
    const card = element("article", null, "doc");
    if (kind === "classification") {
      card.append(element("h4", record.deviceName));
      addField(card, "رمز الجهاز FDA", record.productCode);
      addField(card, "تصنيف FDA", record.deviceClass);
      addField(card, "التخصص الطبي", record.specialty);
      addField(card, "رقم اللائحة", record.regulationNumber);
      if (record.definition) addField(card, "الوصف التنظيمي", record.definition.slice(0, 650));
    } else {
      card.append(element("h4", record.product || record.recallNumber));
      addField(card, "رقم تقرير FDA", record.recallNumber);
      addField(card, "تصنيف التقرير", record.classification);
      addField(card, "الحالة الواردة في التقرير (قد لا تعكس الوضع الحالي)", record.status);
      addField(card, "الشركة", record.firm);
      addField(card, "تاريخ التقرير", record.reportDate);
      addField(card, "تاريخ بدء الاستدعاء المسجل", record.initiatedDate);
      addField(card, "نطاق التوزيع المذكور", record.distribution.slice(0, 400));
      addField(card, "سبب الإجراء المنشور", record.reason.slice(0, 650));
    }
    const link = element("a", "فتح استعلام المصدر الرسمي");
    link.href = sourceUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    card.append(link);
    output.append(card);
  });
}

async function runLookup(kind) {
  const input = document.getElementById("openFdaDeviceTerm");
  const output = document.getElementById("openFdaResults");
  const message = document.getElementById("openFdaMessage");
  const term = sanitizeDeviceTerm(input.value);
  if (term.length < 2) {
    message.textContent = "أدخل اسم الجهاز أو رقم الطراز باللغة الإنجليزية (حرفان على الأقل).";
    input.focus();
    return;
  }
  message.textContent = "جارٍ الاتصال بمصدر FDA الرسمي…";
  output.replaceChildren();
  document.querySelectorAll("[data-openfda-kind]").forEach((button) => { button.disabled = true; });
  try {
    const response = await fetch(buildOpenFdaUrl(kind, term), { headers: { Accept: "application/json" } });
    if (response.status === 404) {
      renderOpenFda(kind, [], term);
      message.textContent = "لم يعثر مصدر FDA على نتائج مطابقة لهذا البحث.";
      return;
    }
    if (!response.ok) throw new Error("FDA source returned " + response.status);
    const payload = await response.json();
    renderOpenFda(kind, normalizeOpenFda(payload, kind), term);
    message.textContent = "نتائج مرجعية من openFDA. راجع السجل الأصلي وتحقق محلياً قبل اتخاذ أي قرار.";
  } catch {
    message.textContent = "تعذر الاتصال بمصدر FDA حالياً. حاول مجدداً لاحقاً.";
  } finally {
    document.querySelectorAll("[data-openfda-kind]").forEach((button) => { button.disabled = false; });
  }
}

if (typeof document !== "undefined") {
  const panel = document.getElementById("openFdaDeviceLookup");
  if (panel) {
    panel.querySelectorAll("[data-openfda-kind]").forEach((button) => {
      button.addEventListener("click", () => runLookup(button.getAttribute("data-openfda-kind")));
    });
  }
}
