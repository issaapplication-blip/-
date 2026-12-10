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
    const rawCurrency = String(row.currency || "").trim().toUpperCase();
    const currency = rawCurrency === "USD" || rawCurrency === "LBP" ? rawCurrency : "OTHER";
    out[currency] = (out[currency] || 0) + Number(row[field] || 0);
    return out;
  }, {});
  const moneyText = (values) => {
    if (!values) return "غير متاح";
    const parts = ["USD", "LBP"]
      .filter((currency) => Number(values[currency] || 0) !== 0)
      .map((currency) => money(values[currency], currency));
    if (Number(values.OTHER || 0) !== 0) {
      parts.push(new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(values.OTHER) + " (عملة غير محددة)");
    }
    return parts.join(" · ") || "0";
  };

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

  function renderAuditActions(root, actions, unavailable) {
    const host = root.querySelector("#reportAuditActions");
    if (!host) return;
    host.replaceChildren();
    if (unavailable) {
      host.textContent = "تعذر تحميل سجل النشاط الإداري.";
      return;
    }
    if (!actions.length) {
      host.textContent = "لا توجد أحداث إدارية مسجلة خلال الفترة المحددة.";
      return;
    }
    actions.slice(0, 6).forEach((item) => {
      const row = document.createElement("div");
      row.className = "report-bar-row";
      const label = document.createElement("span");
      label.className = "report-bar-label";
      label.textContent = item.action;
      const track = document.createElement("div");
      track.className = "report-bar-track";
      const bar = document.createElement("div");
      bar.className = "report-bar-fill";
      bar.style.width = Math.round((item.count / Math.max(1, actions[0].count)) * 100) + "%";
      track.append(bar);
      const value = document.createElement("strong");
      value.textContent = number(item.count);
      row.append(label, track, value);
      host.append(row);
    });
  }

  function exportCsv() {
    if (!snapshot) return;
    const rows = [
      ["المؤشر", "القيمة", "الفترة"],
      ["العقود السارية", snapshot.activePartners ?? "غير متاح", snapshot.period],
      ...snapshot.serviceCounts.map((item) => [item.label, item.count, "إجمالي حالي"]),
      ["العروض النشطة", snapshot.activeOffers ?? "غير متاح", snapshot.period],
      ["القسائم الصادرة", snapshot.couponsIssued ?? "غير متاح", snapshot.period],
      ["القسائم المستعملة", snapshot.couponsRedeemed ?? "غير متاح", snapshot.period],
      ["عمليات الاستعمال", snapshot.redemptions ?? "غير متاح", snapshot.period],
      ["رسوم RAFIQ", moneyText(snapshot.platformFees), snapshot.period],
      ["التسويات المستحقة", moneyText(snapshot.pendingSettlements), snapshot.period],
      ["طلبات CV وCover Letter", snapshot.cvRequests ?? "غير متاح", snapshot.period],
      ["عمليات التثبيت المسجلة", snapshot.installs ?? "غير متاح", snapshot.period],
      ["مراجعات التحقق المسجلة", snapshot.verificationReviews ?? "غير متاح", snapshot.period],
      ["الأحداث الإدارية المسجلة", snapshot.auditEvents ?? "غير متاح", snapshot.period],
      ...snapshot.auditActions.map((item) => ["نشاط: " + item.action, item.count, snapshot.period])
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
      db.from("rafiq_partner_offers").select("id,is_active,starts_at,ends_at").eq("is_active", true).limit(LIMIT),
      db.from("rafiq_partner_coupons").select("id,status,issued_at").gte("issued_at", startIso).limit(LIMIT),
      db.from("rafiq_partner_redemptions").select("platform_fee_amount,currency,redeemed_at").gte("redeemed_at", startIso).limit(LIMIT),
      db.from("rafiq_daily_settlements").select("total_due,currency,status,statement_date").gte("statement_date", startDate).limit(LIMIT),
      db.from("application_intakes").select("id").eq("application_type", "CV + Cover Letter").eq("is_test", false).gte("created_at", startIso).limit(LIMIT),
      db.from("pwa_install_events").select("id,installed_at").gte("installed_at", startIso).limit(LIMIT),
      db.from("rafiq_partner_verification_reviews").select("id,reviewed_at").gte("reviewed_at", startIso).limit(LIMIT),
      db.from("audit_logs").select("action,created_at").gte("created_at", startIso).limit(LIMIT)
    ]);

    const labels = [
      "المراكز",
      "العروض النشطة",
      "القسائم",
      "عمليات الاستعمال",
      "التسويات",
      "طلبات CV",
      "التثبيتات",
      "مراجعات التحقق",
      "سجل النشاط الإداري"
    ];
    const errors = queries.map((result, index) => result.error ? labels[index] : null).filter(Boolean);
    const data = queries.map((result) => result.error ? [] : (result.data || []));
    const [partners, offers, coupons, redemptions, settlements, cv, installs, reviews, auditLogs] = data;
    const activePartners = queries[0].error ? null : partners.filter((partner) => partner.contract_status === "active").length;
    const now = Date.now();
    const activeOffers = queries[1].error ? null : offers.filter((offer) =>
      (!offer.starts_at || Date.parse(offer.starts_at) <= now) &&
      (!offer.ends_at || Date.parse(offer.ends_at) >= now)
    ).length;
    const couponsRedeemed = queries[3].error ? null : redemptions.length;
    const auditCounts = new Map();
    auditLogs.forEach((entry) => auditCounts.set(entry.action, (auditCounts.get(entry.action) || 0) + 1));
    const auditActions = [...auditCounts.entries()]
      .map(([action, count]) => ({ action, count }))
      .sort((a, b) => b.count - a.count || a.action.localeCompare(b.action));
    const pendingRows = settlements.filter((item) => ["pending", "disputed"].includes(item.status));
    const platformFees = queries[3].error ? null : sumByCurrency(redemptions, "platform_fee_amount");
    const pendingSettlements = queries[4].error ? null : sumByCurrency(pendingRows, "total_due");
    const serviceCounts = queries[0].error ? [] : CATEGORIES.map((category) => ({
      label: category.label,
      count: partners.filter((partner) =>
        partner.category === category.key && partner.contract_status === "active"
      ).length
    }));

    snapshot = {
      period,
      activePartners,
      activeOffers,
      couponsIssued: queries[2].error ? null : coupons.length,
      couponsRedeemed,
      redemptions: queries[3].error ? null : redemptions.length,
      platformFees,
      pendingSettlements,
      cvRequests: queries[5].error ? null : cv.length,
      installs: queries[6].error ? null : installs.length,
      verificationReviews: queries[7].error ? null : reviews.length,
      auditEvents: queries[8].error ? null : auditLogs.length,
      auditActions: queries[8].error ? [] : auditActions,
      serviceCounts
    };

    setText(root, "reportActivePartners", activePartners === null ? "—" : number(activePartners));
    setText(root, "reportActiveOffers", activeOffers === null ? "—" : number(activeOffers));
    setText(root, "reportRedemptions", queries[3].error ? "—" : number(redemptions.length));
    setText(root, "reportCvRequests", queries[5].error ? "—" : number(cv.length));
    setText(root, "reportInstalls", queries[6].error ? "—" : number(installs.length));
    setText(root, "reportCoupons", queries[2].error || queries[3].error ? "—" : number(coupons.length) + " / " + number(couponsRedeemed));
    setText(root, "reportVerificationReviews", queries[7].error ? "—" : number(reviews.length));
    setText(root, "reportAuditEvents", queries[8].error ? "—" : number(auditLogs.length));
    renderAuditActions(root, auditActions, !!queries[8].error);
    renderCurrencyRows(root, "reportPlatformFees", platformFees);
    renderCurrencyRows(root, "reportPendingSettlements", pendingSettlements);
    const barHost = root.querySelector("#reportServiceBars");
    if (barHost && queries[0].error) barHost.textContent = "تعذر تحميل بيانات الاختصاصات.";
    else renderBars(root, partners);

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