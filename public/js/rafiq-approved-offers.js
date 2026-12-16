(function () {
  "use strict";
  const SUPABASE_URL = "https://qmuxaehrahfsnabyjens.supabase.co";
  const PUBLISHABLE_KEY = "sb_publishable_AYoQSOTwTF1w3RT6CglKmA_WVcYUVlD";
  const ROOT_ID = "approvedDiscountOffers";
  const ADS_ROOT_ID = "approvedAdsByService";
  const SPECIALTIES = [
    {key:"laboratory",titleKey:"home.service.lab.title",title:"🧪 المختبرات الطبية",path:"/laboratories.html"},
    {key:"radiology_center",titleKey:"home.service.radiology.title",title:"🩻 الأشعة والتصوير الطبي",path:"/radiology.html"},
    {key:"physiotherapy",titleKey:"home.service.physio.title",title:"🦿 العلاج الفيزيائي",path:"/physiotherapy.html"},
    {key:"medical_equipment_center",titleKey:"home.service.equipment.title",title:"🛏️ بيع وتأجير المعدات الطبية",path:"/medical-equipment.html"}
  ];
  function localized(key,fallback) {
    const i18n=window.RAFIQ_I18N;
    if(i18n && i18n.current && i18n.current!=="ar" && typeof i18n.translate==="function") {
      return i18n.translate(key,i18n.current) || fallback;
    }
    return fallback;
  }
  const COPY = {
    ar: {loading:"جارٍ تحميل العروض المعتمدة…",empty:"لا توجد عروض معتمدة وسارية حالياً.",error:"تعذر تحميل العروض الآن. حاول لاحقاً.",discount:"الخصم المعتمد",service:"الخدمة",regions:"المناطق",branches:"الفروع",valid:"ساري حتى",coupon:"رمز الخصم",copy:"نسخ الرمز",copied:"تم نسخ الرمز",copyFail:"يمكنك تحديد الرمز ونسخه يدوياً."},
    en: {loading:"Loading approved offers…",empty:"There are no approved active offers at the moment.",error:"Offers could not be loaded. Please try again later.",discount:"Approved discount",service:"Service",regions:"Regions",branches:"Branches",valid:"Valid until",coupon:"Coupon code",copy:"Copy code",copied:"Code copied",copyFail:"Select and copy the code manually."},
    fr: {loading:"Chargement des offres approuvées…",empty:"Aucune offre approuvée et active pour le moment.",error:"Impossible de charger les offres. Réessayez plus tard.",discount:"Remise approuvée",service:"Service",regions:"Régions",branches:"Agences",valid:"Valable jusqu’au",coupon:"Code promo",copy:"Copier le code",copied:"Code copié",copyFail:"Sélectionnez et copiez le code manuellement."},
    it: {loading:"Caricamento delle offerte approvate…",empty:"Al momento non ci sono offerte approvate e attive.",error:"Impossibile caricare le offerte. Riprova più tardi.",discount:"Sconto approvato",service:"Servizio",regions:"Regioni",branches:"Filiali",valid:"Valido fino al",coupon:"Codice sconto",copy:"Copia codice",copied:"Codice copiato",copyFail:"Seleziona e copia il codice manualmente."},
    de: {loading:"Genehmigte Angebote werden geladen…",empty:"Derzeit gibt es keine genehmigten und aktiven Angebote.",error:"Angebote konnten nicht geladen werden. Bitte später erneut versuchen.",discount:"Genehmigter Rabatt",service:"Dienstleistung",regions:"Regionen",branches:"Standorte",valid:"Gültig bis",coupon:"Gutscheincode",copy:"Code kopieren",copied:"Code kopiert",copyFail:"Bitte den Code markieren und manuell kopieren."}
  };
  const lang = () => {
    const value = String(document.documentElement.lang || "ar").slice(0,2).toLowerCase();
    return COPY[value] ? value : "ar";
  };
  const text = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.textContent = value == null ? "" : String(value);
    return node;
  };
  const dateLabel = (value, language) => {
    if (!value) return "";
    const d = new Date(String(value).slice(0,10) + "T12:00:00");
    if (!Number.isFinite(d.getTime())) return String(value);
    const locale = language === "ar" ? "ar-LB" : language;
    return new Intl.DateTimeFormat(locale,{year:"numeric",month:"short",day:"numeric"}).format(d);
  };
  function render(root, rows, language) {
    const words = COPY[language];
    root.replaceChildren();
    if (!rows || !rows.length) {
      root.append(text("p","small",words.empty));
      return;
    }
    for (const offer of rows) {
      const card = text("article","item","");
      card.append(text("h3","",offer.offer_title || offer.center_name));
      card.append(text("p","small",offer.center_name || ""));
      if (offer.approved_discount_label) {
        const discount = text("div","note",words.discount + ": " + offer.approved_discount_label);
        card.append(discount);
      }
      if (offer.service_type) card.append(text("p","",words.service + ": " + offer.service_type));
      if (Array.isArray(offer.regions) && offer.regions.length) card.append(text("p","small",words.regions + ": " + offer.regions.join("، ")));
      if (Array.isArray(offer.branches) && offer.branches.length) card.append(text("p","small",words.branches + ": " + offer.branches.join("، ")));
      if (offer.terms) card.append(text("p","small",offer.terms));
      if (offer.ends_on) card.append(text("p","small",words.valid + ": " + dateLabel(offer.ends_on,language)));
      if (offer.coupon_code) {
        const codeBox = text("div","note","");
        codeBox.append(text("strong","",words.coupon + ": " + offer.coupon_code));
        const button = text("button","btn alt",words.copy);
        button.type = "button";
        button.addEventListener("click", async () => {
          try {
            if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("clipboard_unavailable");
            await navigator.clipboard.writeText(String(offer.coupon_code));
            button.textContent = words.copied;
          } catch (_) {
            button.textContent = words.copyFail;
          }
        });
        codeBox.append(button);
        card.append(codeBox);
      }
      root.append(card);
    }
  }
  async function loadSpecialtyAds(db) {
    const root = document.getElementById(ADS_ROOT_ID);
    if (!root) return;
    root.replaceChildren(text("p","small",localized("home.ads.loading","جارٍ تحميل إعلانات الاختصاصات المعتمدة…")));
    try {
      const {data,error} = await db.from("rafiq_partner_ads")
        .select("id,category,advertiser_name,title,description,image_url,contact_phone,contact_whatsapp,website_url,starts_at,ends_at,created_at")
        .in("category",SPECIALTIES.map(x=>x.key))
        .eq("status","approved")
        .order("created_at",{ascending:false}).limit(120);
      if (error) throw error;
      const rows = data || [];
      root.replaceChildren();
      for (const specialty of SPECIALTIES) {
        const group = text("section","home-ad-service-group","");
        const head = text("div","home-ad-service-head","");
        head.append(text("h3","",localized(specialty.titleKey,specialty.title)));
        const all = text("a","",localized("home.ads.view","عرض الاختصاص")); all.href = specialty.path; head.append(all);
        group.append(head);
        const grid = text("div","home-ad-grid","");
        const ads = rows.filter(ad=>ad.category===specialty.key);
        if (!ads.length) grid.append(text("p","small",localized("home.ads.empty","لا توجد إعلانات معتمدة وسارية حالياً ضمن هذا الاختصاص.")));
        for (const ad of ads) {
          const card = text("article","home-approved-ad","");
          if (ad.image_url && (ad.image_url.startsWith("https://") || ad.image_url.startsWith("http://"))) {
            const img = document.createElement("img"); img.className="ad-image"; img.src=ad.image_url;
            img.alt=ad.title||"إعلان RAFIQ"; img.loading="lazy"; img.referrerPolicy="no-referrer"; img.onerror=()=>img.remove(); card.append(img);
          }
          card.append(text("h4","",ad.title||localized("home.ads.approved","إعلان معتمد")));
          if (ad.advertiser_name) card.append(text("p","ad-advertiser",ad.advertiser_name));
          if (ad.description) card.append(text("p","ad-description",ad.description));
          const actions=text("div","ad-actions","");
          if (ad.contact_phone) {const a=text("a","",localized("home.ads.call","اتصال"));a.href="tel:"+String(ad.contact_phone).replace(/[^0-9+]/g,"");actions.append(a);}
          if (ad.contact_whatsapp) {const a=text("a","",localized("home.ads.whatsapp","واتساب"));a.href="https://wa.me/"+String(ad.contact_whatsapp).replace(/[^0-9]/g,"");a.target="_blank";a.rel="noopener";actions.append(a);}
          if (ad.website_url && (ad.website_url.startsWith("https://") || ad.website_url.startsWith("http://"))) {const a=text("a","",localized("home.ads.website","الموقع الإلكتروني"));a.href=ad.website_url;a.target="_blank";a.rel="noopener";actions.append(a);}
          if (actions.childNodes.length) card.append(actions);
          grid.append(card);
        }
        group.append(grid); root.append(group);
      }
    } catch (_) { root.replaceChildren(text("p","small",COPY[lang()].error)); }
  }
  async function run() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    const language = lang();
    root.replaceChildren(text("p","small",COPY[language].loading));
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      root.replaceChildren(text("p","small",COPY[language].error));
      return;
    }
    try {
      const db = window.supabase.createClient(SUPABASE_URL,PUBLISHABLE_KEY);
      await loadSpecialtyAds(db);
      const {data,error} = await db.from("rafig_discount_offers")
        .select("center_name,service_type,offer_title,approved_discount_label,coupon_code,branches,regions,terms,starts_on,ends_on")
        .eq("review_status","approved")
        .eq("publication_status","published")
        .order("starts_on",{ascending:true});
      if (error) throw error;
      render(root,data || [],language);
    } catch (_) {
      root.replaceChildren(text("p","small",COPY[language].error));
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",run,{once:true});
  else run();
  document.addEventListener("rafiq:i18n:refresh",run);
})();