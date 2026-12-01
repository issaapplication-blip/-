(() => {
  const grid = document.getElementById("discountsGrid");
  const status = document.getElementById("discountsStatus");
  if (!grid || !status) return;

  let currentItems = [];
  let statusKey = "current.home.discounts.loading";

  const fallback = {
    "current.home.discounts.title": "🎟️ خصومات المراكز المعتمدة",
    "current.home.discounts.subtitle": "تظهر هنا أسماء المراكز وقيم الخصومات التي اعتمدتها إدارة RAFIQ فقط.",
    "current.home.discounts.loading": "جارٍ تحميل الخصومات المعتمدة…",
    "current.home.discounts.empty": "لا توجد خصومات منشورة حالياً. ستظهر هنا العروض التي اعتمدتها إدارة RAFIQ ونشرتها.",
    "current.home.discounts.unavailable": "قسم الخصومات قيد ربط البيانات. ستظهر العروض هنا بعد اكتمال إعداد التكامل واعتماد أول عرض.",
    "current.home.discounts.count": "العروض المعتمدة والنشطة حالياً: {count}",
    "current.home.discounts.copy": "نسخ الكوبون",
    "current.home.discounts.copied": "تم النسخ",
    "current.home.discounts.copy.manual": "انسخ الرمز يدوياً",
    "current.home.discounts.expires": "صالح حتى: {date}"
  };

  const t = (key) => {
    const translated = globalThis.RAFIQ_I18N?.translate?.(key);
    return translated || fallback[key] || key;
  };
  const addText = (parent, tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = String(value ?? "").trim();
    parent.appendChild(node);
    return node;
  };

  function updateStatus() {
    const template = t(statusKey);
    status.textContent = statusKey === "current.home.discounts.count"
      ? template.replace("{count}", String(currentItems.length))
      : template;
  }

  function render(items) {
    currentItems = items;
    grid.replaceChildren();
    statusKey = items.length ? "current.home.discounts.count" : "current.home.discounts.empty";
    updateStatus();

    for (const item of items) {
      const card = document.createElement("article");
      card.className = "discount-card";
      addText(card, "h3", "discount-center", item.center_name);
      if (item.offer_title) addText(card, "p", "discount-title", item.offer_title);
      addText(card, "p", "discount-value", item.discount_label);
      if (item.service_type) addText(card, "p", "discount-meta", item.service_type);
      if (item.ends_on) {
        const expiry = t("current.home.discounts.expires").replace("{date}", item.ends_on);
        addText(card, "p", "discount-meta", expiry);
      }
      if (item.coupon_code) {
        const codeRow = document.createElement("div");
        codeRow.className = "discount-code-row";
        addText(codeRow, "code", "discount-code", item.coupon_code);
        const copy = document.createElement("button");
        copy.type = "button";
        copy.className = "btn alt discount-copy";
        copy.textContent = t("current.home.discounts.copy");
        copy.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(item.coupon_code);
            copy.textContent = t("current.home.discounts.copied");
          } catch {
            copy.textContent = t("current.home.discounts.copy.manual");
          }
        });
        codeRow.appendChild(copy);
        card.appendChild(codeRow);
      }
      grid.appendChild(card);
    }
  }

  async function load() {
    statusKey = "current.home.discounts.loading";
    updateStatus();
    try {
      const response = await fetch("/api/discounts", {
        headers: { accept: "application/json" },
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error("discounts_unavailable");
      const data = await response.json();
      if (!data?.ok || !Array.isArray(data.items)) throw new Error("discounts_unavailable");
      render(data.items);
    } catch {
      currentItems = [];
      grid.replaceChildren();
      statusKey = "current.home.discounts.unavailable";
      updateStatus();
    }
  }

  document.addEventListener("rafiq:i18n", () => {
    updateStatus();
    if (currentItems.length) render(currentItems);
  });

  load();
})();
