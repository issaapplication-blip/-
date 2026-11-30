(() => {
  const grid = document.getElementById("discountsGrid");
  const status = document.getElementById("discountsStatus");
  if (!grid || !status) return;

  const text = (value) => String(value ?? "").trim();
  const addText = (parent, tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text(value);
    parent.appendChild(node);
    return node;
  };

  function render(items) {
    grid.replaceChildren();
    if (!items.length) {
      status.textContent = "لا توجد خصومات منشورة حالياً. ستظهر هنا العروض التي اعتمدتها إدارة RAFIQ ونشرتها.";
      return;
    }
    status.textContent = `العروض المعتمدة والنشطة حالياً: ${items.length}`;
    for (const item of items) {
      const card = document.createElement("article");
      card.className = "discount-card";
      addText(card, "h3", "discount-center", item.center_name);
      if (item.offer_title) addText(card, "p", "discount-title", item.offer_title);
      addText(card, "p", "discount-value", item.discount_label);
      if (item.service_type) addText(card, "p", "discount-meta", item.service_type);
      if (item.ends_on) addText(card, "p", "discount-meta", `صالح حتى: ${item.ends_on}`);
      if (item.coupon_code) {
        const codeRow = document.createElement("div");
        codeRow.className = "discount-code-row";
        addText(codeRow, "code", "discount-code", item.coupon_code);
        const copy = document.createElement("button");
        copy.type = "button";
        copy.className = "btn alt discount-copy";
        copy.textContent = "نسخ الكوبون";
        copy.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(item.coupon_code);
            copy.textContent = "تم النسخ";
          } catch {
            copy.textContent = "انسخ الرمز يدوياً";
          }
        });
        codeRow.appendChild(copy);
        card.appendChild(codeRow);
      }
      grid.appendChild(card);
    }
  }

  async function load() {
    status.textContent = "جارٍ تحميل الخصومات المعتمدة…";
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
      grid.replaceChildren();
      status.textContent = "قسم الخصومات قيد ربط البيانات. ستظهر العروض هنا بعد اكتمال إعداد التكامل واعتماد أول عرض.";
    }
  }

  load();
})();
