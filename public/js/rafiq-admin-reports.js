(function () {
  "use strict";

  const CATEGORIES = [
    { key: "laboratory", label: "المختبرات" },
    { key: "radiology_center", label: "الأشعة والتصوير" },
    { key: "physiotherapy", label: "العلاج الفيزيائي" },
    { key: "medical_equipment_center", label: "المعدات الطبية" }
  ];
  const LIMIT = 1000;
  let snapshot = null;

  const number = (value) => new Intl.NumberFormat("ar-LB", { maximumFractionDigits: 0 }).format(Number(value || 0));
  const money = (value, currency) => new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency === "LBP" ? "LBP" : "USD",
    maximumFractionDigits: currency === "LBP" ? 0 : 2
  }).format(Number(value || 0));
  const sumByCurrency = (rows, field) => rows.reduce((out, row) => {
    const currency = row.currency === "LBP" ? "LBP" : "USD";
    out[currency] = (out[currency] || 0) + Number(row[field] || 0);
    return out;
  }, {});
  const moneyText = (values) => ["USD", "LBP"]
    .filter((currency) => Number(values[currency] || 0) !== 0)
    .map((currency) => money(values[currency], currency))
    .join(" · ") || "0";

  function setText(root, id, value) {
    const node = root.querySelector("#" + id);
    if (node) node.textContent = String(value);
  }

  function renderBars(root, partners) {
    const counts = CATEGORIES.map((category) => ({
      label: category.label,
      count: partners.filter((partner) =>
        partner.category === category.key && partner.contract_status === "active"
      ).length
    }));
    const max = Math.max(1, ...counts.map((item) => item.count));
    const host = root.querySelector("#reportServiceBars");
    if (!host) return;
    host.replaceChildren();
    counts.forEach((item) => {
      const row = document.createElement("div");
      row.className = "report-bar-row";
      const label = document.createElement("span");
      label.className = "report-bar-label";
      label.textContent = item.label;
      const track = document.createElement("div");
      track.className = "report-bar-track";
      const bar = document.createElement("div");
      bar.className = "report-bar-fill";
      bar.style.width = Math.round((item.count / max) * 100) + "%";
      bar.setAttribute("aria-label", item.label + ": " + item.count);
      track.append(bar);
      const value = document.createElement("strong");
      value.textContent = number(item.count);
      row.append(label, track, value);
      host.append(row);
    });
  }

  function renderCurrencyRows(root, id, values) {
    const host = root.querySelector("#" + id);
    if (!host) return;
    host.textContent = moneyText(values);
  }

  function exportCsv() {
    if (!snapshot) return;
    const rows = [
      ["المؤشر", "القيمة", "الفترة"],
      ["العقود السارية", snapshot.activePartners, snapshot.period],
      ...snapshot.serviceCounts.map((item) => [item.label, item.count, "إجمالي حالي"]),
      ["العروض النشطة", snapshot.activeOffers, snapshot.period],
      ["القسائم الصادرة", snapshot.couponsIssued, snapshot.period],
      ["القسائم المستعملة", snapshot.couponsRedeemed, snapshot.period],
      ["عمليات الاستعمال", snapshot.redemptions, snapshot.period],
      ["رسوم RAFIQ", moneyText(snapshot.platformFees), snapshot.period],
      ["التسويات المستحقة", moneyText(snapshot.pendingSettlements), snapshot.period],
      ["طلبات CV وCover Letter", snapshot.cvRequests, snapshot.period],
      ["عمليات التثبيت المسجلة", snapshot.installs, snapshot.period],
      ["مراجعات التحقق المسجلة", snapshot.verificationReviews, snapshot.period]
    ];
    const csv = "\uFEFF" + rows.map((row) => row.map((cell) =>
      '"' + String(cell ?? "").replace(/"/g, '""') + '"'
    ).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "RAFIQ-admin-report-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function refresh(db) {
    const root = document.getElementById("rafiqAdminReports");
    if (!root || !db) return;
    const days = Math.max(7, Math.min(365, Number(root.dataset.days || 30)));
    const start = new Date();
    start.setDate(start.getDate() - days);
    const startIso = start.toISOString();
    const startDate = startIso.slice(0, 10);
    const period = "آخر " + days + " يوماً";
    const message = root.querySelector("#reportMessage");
    if (message) message.textContent = "جارٍ تحديث التقارير من سجلات المنصة…";

    const queries = await Promise.all([
      db.from("rafiq_partners").select("id,category,contract_status").limit(LIMIT),
      db.from("rafiq_partner_offers").select("id,is_active").eq("is_active", true).limit(LIMIT),
      db.from("rafiq_partner_coupons").select("id,status,issued_at").gte("issued_at", startIso).limit(LIMIT),
      db.from("rafiq_partner_redemptions").select("platform_fee_amount,currency,redeemed_at").gte("redeemed_at", startIso).limit(LIMIT),
      db.from("rafiq_daily_settlements").select("total_due,currency,status,statement_date").gte("statement_date", startDate).limit(LIMIT),
      db.from("application_intakes").select("id").eq("application_type", "CV + Cover Letter").gte("created_at", startIso).limit(LIMIT),
      db.from("pwa_install_events").select("id,installed_at").gte("installed_at", startIso).limit(LIMIT),
      db.from("rafiq_partner_verification_reviews").select("id,reviewed_at").gte("reviewed_at", startIso).limit(LIMIT)
    ]);

    const labels = [
      "المراكز",
      "العروض النشطة",
      "القسائم",
      "عمليات الاستعمال",
      "التسويات",
      "طلبات CV",
      "التثبيتات",
      "مراجعات التحقق"
    ];
    const errors = queries.map((result, index) => result.error ? labels[index] : null).filter(Boolean);
    const data = queries.map((result) => result.error ? [] : (result.data || []));
    const [partners, offers, coupons, redemptions, settlements, cv, installs, reviews] = data;
    const activePartners = partners.filter((partner) => partner.contract_status === "active").length;
    const activeOffers = offers.length;
    const couponsRedeemed = coupons.filter((coupon) => coupon.status === "redeemed").length;
    const pendingRows = settlements.filter((item) => ["pending", "disputed"].includes(item.status));
    const platformFees = sumByCurrency(redemptions, "platform_fee_amount");
    const pendingSettlements = sumByCurrency(pendingRows, "total_due");
    const serviceCounts = CATEGORIES.map((category) => ({
      label: category.label,
      count: partners.filter((partner) =>
        partner.category === category.key && partner.contract_status === "active"
      ).length
    }));

    snapshot = {
      period,
      activePartners,
      activeOffers,
      couponsIssued: coupons.length,
      couponsRedeemed,
      redemptions: redemptions.length,
      platformFees,
      pendingSettlements,
      cvRequests: cv.length,
      installs: installs.length,
      verificationReviews: reviews.length,
      serviceCounts
    };

    setText(root, "reportActivePartners", number(activePartners));
    setText(root, "reportActiveOffers", number(activeOffers));
    setText(root, "reportRedemptions", number(redemptions.length));
    setText(root, "reportCvRequests", number(cv.length));
    setText(root, "reportInstalls", number(installs.length));
    setText(root, "reportCoupons", number(coupons.length) + " / " + number(couponsRedeemed));
    renderCurrencyRows(root, "reportPlatformFees", platformFees);
    renderCurrencyRows(root, "reportPendingSettlements", pendingSettlements);
    renderBars(root, partners);

    const capped = data.some((rows) => rows.length >= LIMIT);
    if (message) {
      const notes = [];
      if (errors.length) notes.push("تعذر تحميل: " + errors.join("، ") + ".");
      if (capped) notes.push("وصل أحد الاستعلامات إلى حد العرض البالغ 1000 سجل؛ قد تكون النتائج جزئية.");
      message.textContent = (notes.join(" ") || "تم تحديث البيانات من قاعدة RAFIQ.") +
        " الفترة: " + period + " · آخر تحديث: " + new Date().toLocaleString("ar-LB");
      message.className = errors.length || capped ? "report-message report-warning" : "report-message";
    }
  }

  function mount(db) {
    const root = document.getElementById("rafiqAdminReports");
    if (!root || root.dataset.bound === "true") return;
    root.dataset.bound = "true";
    root.querySelectorAll("[data-report-days]").forEach((button) => {
      button.addEventListener("click", () => {
        root.dataset.days = button.dataset.reportDays;
        root.querySelectorAll("[data-report-days]").forEach((item) => {
          const active = item === button;
          item.classList.toggle("active", active);
          item.setAttribute("aria-pressed", active ? "true" : "false");
        });
        refresh(db);
      });
    });
    root.querySelector("#reportRefresh")?.addEventListener("click", () => refresh(db));
    root.querySelector("#reportExport")?.addEventListener("click", exportCsv);
  }

  window.RAFIQAdminReports = { mount, refresh };
})();