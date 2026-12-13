(function () {
  "use strict";

  // Editorial policy: /docs/RAFIQ_CONTENT_QUALITY_STANDARD.md
  // This helper stays deterministic and local; it is not a Slop Curator API client.

  const mount = document.getElementById("rafigPartnerApplication");
  if (!mount) return;
  const form = mount.querySelector("#rafigPartnerApplicationForm");
  if (!form || document.getElementById("rafigPartnerWritingAssistant")) return;

  const labels = {
    laboratory: "المختبرات الطبية",
    radiology_center: "مراكز الأشعة والتصوير الطبي",
    physiotherapy: "مراكز العلاج الفيزيائي",
    medical_equipment_center: "بيع وتأجير المعدات الطبية"
  };
  const categoryScript = document.querySelector('script[data-category]');
  const category = categoryScript ? categoryScript.dataset.category : "";
  const categoryLabel = labels[category] || "الخدمات الصحية";

  const section = document.createElement("section");
  section.id = "rafigPartnerWritingAssistant";
  section.className = "rafig-writing-assistant";
  section.setAttribute("aria-labelledby", "rafigWritingTitle");
  section.innerHTML =
    '<h3 id="rafigWritingTitle">✍️ مساعد الصياغة العربية للمنتسبين</h3>' +
    '<p>يساعدك على ترتيب المعلومات التي أدخلتها وصياغتها بصورة أوضح. يعمل داخل هذه الصفحة فقط؛ لا يرسل بيانات المؤسسة إلى خدمة خارجية ولا يتحقق من الترخيص أو الاعتماد.</p>' +
    '<label for="rafigWritingType">ما النص الذي تريد تجهيزه؟</label>' +
    '<select id="rafigWritingType">' +
      '<option value="description">نبذة تعريفية عن المؤسسة</option>' +
      '<option value="services">ترتيب قائمة الخدمات</option>' +
      '<option value="service_details">تفاصيل الخدمات والفروع</option>' +
    '</select>' +
    '<div class="rafig-writing-actions">' +
      '<button type="button" id="rafigWritingGenerate">إعداد صياغة أولية</button>' +
      '<button type="button" id="rafigWritingCopy" disabled>نسخ النص</button>' +
      '<button type="button" id="rafigWritingInsert" disabled>إضافة إلى الحقل المناسب</button>' +
    '</div>' +
    '<textarea id="rafigWritingOutput" rows="6" readonly aria-label="النص المقترح"></textarea>' +
    '<p id="rafigWritingStatus" class="rafig-writing-status" role="status" aria-live="polite">أدخل بيانات المؤسسة وخدماتها أولاً، ثم اختر نوع النص.</p>' +
    '<p class="rafig-writing-footnote">راجع النص قبل استخدامه. لا تضف معلومات عن المرضى أو نتائج الفحوصات أو مواعيد مؤكدة أو ادعاءات طبية غير موثقة.</p>';

  const style = document.createElement("style");
  style.textContent =
    ".rafig-writing-assistant{margin:18px 0;padding:16px;border:1px solid #cfe4d8;border-radius:15px;background:#f5faf7}" +
    ".rafig-writing-assistant h3{margin:0 0 5px;color:#087f58;font-size:18px}" +
    ".rafig-writing-assistant p{margin:7px 0;color:#52685f;font-size:13px}" +
    ".rafig-writing-assistant label{display:block;margin:10px 0 5px;font-weight:700}" +
    ".rafig-writing-assistant select,.rafig-writing-assistant textarea{display:block;width:100%;max-width:100%;padding:11px;border:1px solid #cbdad3;border-radius:10px;background:#fff;color:#17372d;font:inherit}" +
    ".rafig-writing-assistant textarea{margin-top:10px;resize:vertical;line-height:1.8}" +
    ".rafig-writing-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}" +
    ".rafig-writing-actions button{min-height:42px;padding:9px 13px;border:0;border-radius:10px;background:#087f58;color:#fff;font:700 14px Arial,Tahoma,sans-serif;cursor:pointer}" +
    ".rafig-writing-actions button:disabled{opacity:.45;cursor:not-allowed}" +
    ".rafig-writing-actions button:nth-child(2){background:#e6f2ec;color:#087f58}" +
    ".rafig-writing-actions button:nth-child(3){background:#b88a22;color:#fff}" +
    ".rafig-writing-status{min-height:22px;font-weight:700}" +
    ".rafig-writing-footnote{padding-top:8px;border-top:1px solid #dce8e2}" +
    "@media(max-width:620px){.rafig-writing-actions button{flex:1 1 100%}}";

  const descriptionLabel = form.elements.namedItem("description");
  const anchor = descriptionLabel && descriptionLabel.closest("label");
  if (anchor) anchor.insertAdjacentElement("afterend", section);
  else form.appendChild(section);
  document.head.appendChild(style);

  const typeSelect = section.querySelector("#rafigWritingType");
  const output = section.querySelector("#rafigWritingOutput");
  const status = section.querySelector("#rafigWritingStatus");
  const generateButton = section.querySelector("#rafigWritingGenerate");
  const copyButton = section.querySelector("#rafigWritingCopy");
  const insertButton = section.querySelector("#rafigWritingInsert");
  let targetField = null;

  function value(name) {
    const field = form.elements.namedItem(name);
    return field ? String(field.value || "").trim() : "";
  }

  function list(value) {
    return String(value || "")
      .split(/\r?\n|[,،;；]/)
      .map(function (item) { return item.trim(); })
      .filter(Boolean);
  }

  function setStatus(message) {
    status.textContent = message;
  }

  function buildDraft(kind) {
    const name = value("name");
    const region = value("region");
    const address = value("address");
    const phone = value("public_phone");
    const services = list(value("services"));
    const branches = list(value("branches"));
    const details = value("service_details");

    if (kind === "services") {
      targetField = form.elements.namedItem("services");
      if (!services.length) return "";
      return services.map(function (item) { return "• " + item; }).join("\n");
    }

    if (kind === "service_details") {
      targetField = form.elements.namedItem("service_details");
      if (!details && !branches.length) return "";
      const parts = [];
      if (details) parts.push("تفاصيل الخدمات:\n" + details);
      if (branches.length) parts.push("الفروع:\n" + branches.map(function (item) { return "• " + item; }).join("\n"));
      return parts.join("\n\n");
    }

    targetField = form.elements.namedItem("description");
    if (!name && !region && !address && !phone && !services.length) return "";
    const parts = [];
    if (name) parts.push("تقدم مؤسسة " + name + " معلوماتها ضمن فئة " + categoryLabel + ".");
    else parts.push("تقدم المؤسسة معلوماتها ضمن فئة " + categoryLabel + ".");
    if (region) parts.push("المنطقة: " + region + ".");
    if (address) parts.push("العنوان: " + address + ".");
    if (services.length) parts.push("تشمل الخدمات التي أدرجتها المؤسسة: " + services.join("، ") + ".");
    if (phone) parts.push("للتواصل والاستفسار عن المعلومات الرسمية: " + phone + ".");
    return parts.join("\n\n");
  }

  generateButton.addEventListener("click", function () {
    const draft = buildDraft(typeSelect.value);
    output.value = draft;
    const ready = Boolean(draft);
    copyButton.disabled = !ready;
    insertButton.disabled = !ready;
    setStatus(ready
      ? "تم إعداد مسودة من المعلومات التي أدخلتها. راجعها قبل النسخ أو الإضافة."
      : "أدخل المعلومات المرتبطة بهذا النص أولاً، ثم أعد المحاولة.");
  });

  copyButton.addEventListener("click", async function () {
    if (!output.value) return;
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("clipboard_unavailable");
      await navigator.clipboard.writeText(output.value);
      setStatus("تم نسخ النص. يمكنك لصقه في المكان الذي تريده.");
    } catch (_) {
      output.focus();
      output.select();
      setStatus("تعذر النسخ التلقائي في هذا المتصفح. حدّد النص وانسخه يدوياً.");
    }
  });

  insertButton.addEventListener("click", function () {
    if (!targetField || !output.value) return;
    const current = String(targetField.value || "").trim();
    if (current && current !== output.value.trim()) {
      targetField.value = current + "\n\n" + output.value.trim();
    } else {
      targetField.value = output.value.trim();
    }
    targetField.dispatchEvent(new Event("input", { bubbles: true }));
    targetField.dispatchEvent(new Event("change", { bubbles: true }));
    setStatus("أُضيفت المسودة إلى الحقل دون حذف النص السابق. راجعها قبل إرسال الطلب.");
    targetField.focus();
  });

  typeSelect.addEventListener("change", function () {
    output.value = "";
    targetField = null;
    copyButton.disabled = true;
    insertButton.disabled = true;
    setStatus("اختر نوع النص ثم اضغط «إعداد صياغة أولية».");
  });
})();