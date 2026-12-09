(() => {
  const form = document.getElementById("search-form");
  const input = document.getElementById("q");
  const status = document.getElementById("status");
  const results = document.getElementById("results");
  if (!form || !input || !status || !results) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = input.value.trim();
    results.replaceChildren();
    if (!query || query.length > 120) {
      status.textContent = "أدخل عبارة بحث من 1 إلى 120 حرفاً.";
      return;
    }
    status.textContent = "جارٍ البحث في دليل RAFIQ…";
    const button = form.querySelector("button");
    if (button) button.disabled = true;
    try {
      const response = await fetch("/api/search?q=" + encodeURIComponent(query), {
        headers: { "accept": "application/json" },
        credentials: "omit",
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error("search_failed");
      status.textContent = data.count ? "عدد النتائج: " + data.count : "لم نعثر على نتائج مطابقة. جرّب كلمة أخرى أو اسماً أبسط.";
      for (const item of data.results) {
        const article = document.createElement("article");
        article.className = "result";
        const link = document.createElement("a");
        link.href = item.url;
        link.textContent = item.title;
        const description = document.createElement("p");
        description.className = "muted";
        description.textContent = item.description || "صفحة من دليل RAFIQ.";
        article.append(link, description);
        results.append(article);
      }
    } catch {
      status.textContent = "تعذّر تنفيذ البحث حالياً. حاول مجدداً بعد قليل.";
    } finally {
      if (button) button.disabled = false;
    }
  });
})();
