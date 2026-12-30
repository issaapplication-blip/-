/* ==========================================================
   RAFIQ | رفيق — language engine
   ------------------------------------------------------------
   One button at the top-left of every page, six languages.

   Design rules, in order of importance:
     1. Never show a blank string. Anything with no translation
        falls back to the Arabic text already in the page.
     2. Never break the layout. Long Latin words wrap instead of
        overflowing, and the page stays readable at 320px.
     3. Remember the choice, and set <html lang> and <html dir>
        so screen readers and the browser agree with what is shown.

   Translations live in js/locales/<lang>.js and are keyed. A page
   marks its text with data-i18n="key"; the engine fills it in.
   ========================================================== */

/* Cache-buster. install-app.js defines RAFIQ_VERSION, but the language
   engine must work on pages that never load it, so we fall back. */
if (typeof globalThis.RAFIQ_VERSION === 'undefined') globalThis.RAFIQ_VERSION = '80';

const RAFIQ_I18N = (function () {
  'use strict';

  var LANGS = [
    { code: 'ar', label: 'العربية',  flag: '🇱🇧', dir: 'rtl' },
    { code: 'en', label: 'English',  flag: '🇬🇧', dir: 'ltr' },
    { code: 'fr', label: 'Français', flag: '🇫🇷', dir: 'ltr' },
    { code: 'it', label: 'Italiano', flag: '🇮🇹', dir: 'ltr' },
    { code: 'de', label: 'Deutsch', flag: '🇩🇪', dir: 'ltr' },
    { code: 'es', label: 'Español', flag: '🇪🇸', dir: 'ltr' }
  ];

  var DEFAULT = 'ar';
  var KEY = 'rafiq.lang';
  var bundles = {};      // code -> { key: text }
  var current = DEFAULT;
  var originalDocumentTitle = '';

  function langMeta(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i];
    return LANGS[0];
  }

  function isKnown(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return true;
    return false;
  }

  function read() {
    try {
      var queryLang = new URLSearchParams(window.location.search).get('lang');
      if (queryLang) {
        queryLang = String(queryLang).trim().toLowerCase();
        if (isKnown(queryLang)) { write(queryLang); return queryLang; }
      }
    } catch (e) { /* malformed URL or restricted environment */ }
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function write(code) {
    try { localStorage.setItem(KEY, code); } catch (e) { /* private mode */ }
  }

  /* ---------- which language does this visitor actually read? ----------

     A member who opens the site on a phone set to French should not
     have to hunt for the button. On the very first visit the browser's
     own language list decides, and the answer is remembered from then
     on so the site never flip-flops between visits.

     The whole list is walked, not just the first entry. A phone set to
     Spanish with English listed second gets English, which is a
     language that person actually reads; dropping them into Arabic
     instead would be worse. Only when nothing in the list is
     supported does it fall back to Arabic, the source language. */
  var detected = null;

  function detect() {
    var list = [];
    try {
      if (navigator.languages && navigator.languages.length) {
        list = Array.prototype.slice.call(navigator.languages);
      }
    } catch (e) { /* older browser */ }
    try { if (navigator.language) list.push(navigator.language); } catch (e) {}

    for (var i = 0; i < list.length; i++) {
      var raw = String(list[i] || '').toLowerCase().replace(/_/g, '-');
      if (!raw) continue;
      // "fr-CA" -> "fr"; an exact match on the full tag wins first
      if (isKnown(raw)) { detected = raw; return raw; }
      var base = raw.split('-')[0];
      if (isKnown(base)) { detected = base; return base; }
    }
    return DEFAULT;
  }

  var loadingBundles = new Map();

  function loadScript(code) {
    if (bundles[code]) return Promise.resolve(bundles[code]);
    if (loadingBundles.has(code)) return loadingBundles.get(code);

    var pending = new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = '/js/locales/' + code + '.js?v=' + RAFIQ_VERSION;
      s.async = true;
      var finished = false;
      function finish() {
        if (finished) return;
        finished = true;
        var bundle = bundles[code] || null;
        loadingBundles.delete(code);
        resolve(bundle);
      }
      s.onload = finish;
      s.onerror = finish; // A later selection can retry after a transient failure.
      document.head.appendChild(s);
    });
    loadingBundles.set(code, pending);
    return pending;
  }

  /* Register a bundle: called by every js/locales/<lang>.js file */
  function register(code, dict) {
    bundles[code] = dict || {};
  }

  function translate(key, lang) {
    var d = bundles[lang || current];
    if (d && Object.prototype.hasOwnProperty.call(d, key)) return d[key];
    return null;
  }

  /* Some older public pages were written before data-i18n markers were
     added. Their Arabic copy is still valid source copy, so translate it
     by looking it up in the Arabic source bundle. This keeps old pages
     compatible without rewriting their SEO/content structure. */
  var sourceToKey = Object.create(null);
  var originalTextNodes = new WeakMap();
  var originalAttributes = new WeakMap();
  var legacyKeys = {
    'RAFIQ | رفيق': 'home.h1',
    'نصل بالحب والأمان لرعاية العائلة': 'home.tagline',
    'منصة رعاية منزلية وخدمات صحية في لبنان': 'home.who',
    'طلب رعاية أو انتساب': 'nav.form',
    'الرئيسية': 'nav.home',
    'الخدمات': 'nav.services',
    'المناطق': 'nav.regions',
    'كل المناطق': 'nav.allRegions',
    'دليل الرعاية': 'nav.guideAlt',
    'الأسئلة الشائعة': 'nav.faq',
    'لمقدمي الرعاية': 'nav.caregivers',
    'مقدمو الرعاية': 'nav.caregivers',
    'اسأل الوكيل': 'nav.agent',
    'مساعد رفيق': 'nav.agent',
    'واتساب RAFIQ': 'cta.wa',
    'واتساب': 'cta.waShort',
    'تقديم طلب': 'cta.request',
    'ابدأ التسجيل': 'services.join.cta',
    'خدمات RAFIQ': 'services.h1',
    'الرعاية المنزلية': 'services.home.h',
    'التمريض المنزلي': 'home.pick.3.t',
    'العلاج الفيزيائي': 'home.pick.4.t',
    'رعاية كبار السن': 'home.pick.1.t',
    'رعاية المرضى': 'home.pick.2.t',
    'دليل الرعاية المنزلية RAFIQ': 'guide.h1',
    'الأسئلة الشائعة حول الرعاية المنزلية': 'faq.h1',
    'إرسال طلب الانتساب مجانًا': 'cta.request',
    'إرسال الطلب': 'cta.request',
    'انتظرونا قريبًا': 'services.soon.badge',
    'خدمات قادمة': 'services.soon.h',
    'التسجيل': 'care.i1.h',
    'وظائف الرعاية': 'care.i2.h',
    'CV احترافي ATS': 'care.i3.h',
    'بدون اشتراك': 'care.i4.h'
  };


  /* Current public directory pages: reviewed translations for the approved
     directory model. Keys are matched against the original Arabic text so
     older pages remain compatible without changing their content structure. */
  var extraTranslations = {
    'دليل المراكز والخدمات الطبية المعتمدة': {
      en:'Directory of approved medical centres and services',
      fr:'Annuaire des centres et services médicaux agréés',
      it:'Elenco dei centri e servizi medici approvati',
      de:'Verzeichnis zugelassener medizinischer Zentren und Dienste'
    },
    'منصة RAFIQ معلوماتية وإعلانية. تعرض المراكز والخدمات التي راجعتها الإدارة واعتمدت بياناتها فقط.': {
      en:'RAFIQ is an information and advertising platform. It lists only centres and services reviewed by the administration and whose details have been approved.',
      fr:'RAFIQ est une plateforme d’information et de publicité. Elle présente uniquement les centres et services examinés par l’administration et dont les informations ont été approuvées.',
      it:'RAFIQ è una piattaforma informativa e pubblicitaria. Elenca solo centri e servizi verificati dall’amministrazione e con dati approvati.',
      de:'RAFIQ ist eine Informations- und Werbeplattform. Sie führt nur Zentren und Dienste auf, deren Angaben von der Verwaltung geprüft und freigegeben wurden.'
    },
    'لا يستقبل الموقع طلبات رعاية منزلية أو انتساب أو توظيف أو تسجيل مراكز أو حجوزات. للاستفسار عن خدمة CV وCover Letter، استخدم الصفحة المخصصة لها.': {
      en:'This website does not accept home-care requests, memberships, job applications, centre registrations or bookings. For CV and cover-letter services, use the dedicated page.',
      fr:'Ce site n’accepte pas les demandes de soins à domicile, adhésions, candidatures, inscriptions de centres ni réservations. Pour le service CV et lettre de motivation, utilisez la page dédiée.',
      it:'Questo sito non accetta richieste di assistenza domiciliare, adesioni, candidature, registrazioni di centri o prenotazioni. Per il servizio CV e lettera di presentazione, usa la pagina dedicata.',
      de:'Diese Website nimmt keine Anfragen für häusliche Pflege, Mitgliedschaften, Bewerbungen, Zentrumsregistrierungen oder Buchungen entgegen. Für Lebensläufe und Anschreiben nutzen Sie bitte die dafür vorgesehene Seite.'
    },
    'المختبرات الطبية': {en:'Medical laboratories',fr:'Laboratoires médicaux',it:'Laboratori medici',de:'Medizinische Labore'},
    'مختبرات التحاليل والفحوصات الطبية المعتمدة بحسب المنطقة.': {en:'Approved medical testing and analysis laboratories by area.',fr:'Laboratoires agréés d’analyses et d’examens médicaux par région.',it:'Laboratori approvati per analisi ed esami medici suddivisi per zona.',de:'Zugelassene medizinische Analyse- und Untersuchungslabore nach Region.'},
    'الأشعة والتصوير': {en:'Radiology and imaging',fr:'Radiologie et imagerie',it:'Radiologia e diagnostica per immagini',de:'Radiologie und Bildgebung'},
    'مراكز الأشعة والتصوير الطبي بعد التحقق من بياناتها.': {en:'Radiology and medical imaging centres whose details have been verified.',fr:'Centres de radiologie et d’imagerie médicale dont les informations ont été vérifiées.',it:'Centri di radiologia e diagnostica per immagini con dati verificati.',de:'Radiologie- und Bildgebungszentren mit geprüften Angaben.'},
    'مراكز العلاج الفيزيائي': {en:'Physiotherapy centres',fr:'Centres de physiothérapie',it:'Centri di fisioterapia',de:'Physiotherapiezentren'},
    'مراكز العلاج والتأهيل الفيزيائي المعتمدة.': {en:'Approved physiotherapy and rehabilitation centres.',fr:'Centres agréés de physiothérapie et de rééducation.',it:'Centri approvati di fisioterapia e riabilitazione.',de:'Zugelassene Physiotherapie- und Rehabilitationszentren.'},
    'المعدات الطبية': {en:'Medical equipment',fr:'Équipements médicaux',it:'Attrezzature mediche',de:'Medizinische Geräte'},
    'مراكز بيع المعدات الطبية وتأجيرها.': {en:'Centres selling and renting medical equipment.',fr:'Centres de vente et de location de matériel médical.',it:'Centri per la vendita e il noleggio di attrezzature mediche.',de:'Zentren für den Verkauf und Verleih medizinischer Geräte.'},
    'فتح الفئة': {en:'Open category',fr:'Voir la catégorie',it:'Apri categoria',de:'Kategorie öffnen'},
    'الإعلانات والعروض والخصومات': {en:'Advertisements, offers and discounts',fr:'Publicités, offres et réductions',it:'Pubblicità, offerte e sconti',de:'Anzeigen, Angebote und Rabatte'},
    'لا تُنشر أسماء المراكز أو الإعلانات أو الأسعار أو العروض إلا بعد مراجعة الإدارة وموافقتها. تختلف الخصومات بحسب نوع الخدمة والسعر الفعلي لدى المركز؛ لا توجد نسبة موحدة أو كود قبل الاعتماد. كل كود معتمد صالح لاستخدام واحد فقط.': {
      en:'Centre names, advertisements, prices and offers are published only after administrative review and approval. Discounts depend on the service and the centre’s actual price; no standard rate or code is offered before approval. Each approved code is valid for one use only.',
      fr:'Les noms des centres, publicités, prix et offres ne sont publiés qu’après examen et approbation de l’administration. Les réductions varient selon le service et le prix réel du centre ; aucun taux ni code standard n’est proposé avant validation. Chaque code approuvé est valable pour une seule utilisation.',
      it:'Nomi dei centri, annunci, prezzi e offerte vengono pubblicati solo dopo la verifica e l’approvazione dell’amministrazione. Gli sconti variano in base al servizio e al prezzo effettivo del centro; non esistono percentuali o codici standard prima dell’approvazione. Ogni codice approvato è valido per un solo utilizzo.',
      de:'Namen von Zentren, Anzeigen, Preise und Angebote werden erst nach Prüfung und Freigabe durch die Verwaltung veröffentlicht. Rabatte richten sich nach Leistung und tatsächlichem Preis des Zentrums; vor der Freigabe gibt es weder einen Einheitssatz noch einen Code. Jeder genehmigte Code ist nur einmal gültig.'
    },
    'التواصل الرسمي': {en:'Official contact',fr:'Contact officiel',it:'Contatti ufficiali',de:'Offizieller Kontakt'},
    'بوت RAFIQ على Telegram': {en:'RAFIQ Telegram bot',fr:'Bot Telegram RAFIQ',it:'Bot Telegram RAFIQ',de:'RAFIQ-Telegram-Bot'},
    'قناة Telegram': {en:'Telegram channel',fr:'Chaîne Telegram',it:'Canale Telegram',de:'Telegram-Kanal'},
    'قناة WhatsApp': {en:'WhatsApp channel',fr:'Chaîne WhatsApp',it:'Canale WhatsApp',de:'WhatsApp-Kanal'},
    'WhatsApp الإدارة': {en:'Management WhatsApp',fr:'WhatsApp de l’administration',it:'WhatsApp dell’amministrazione',de:'WhatsApp der Verwaltung'},
    'فئات الدليل الطبي': {en:'Medical directory categories',fr:'Catégories de l’annuaire médical',it:'Categorie dell’elenco medico',de:'Kategorien des medizinischen Verzeichnisses'},
    'دليل للمختبرات الطبية وخدمات التحاليل والفحوصات في لبنان.': {en:'A directory of medical laboratories and testing services in Lebanon.',fr:'Un annuaire des laboratoires médicaux et des services d’analyses au Liban.',it:'Un elenco di laboratori medici e servizi di analisi in Libano.',de:'Ein Verzeichnis medizinischer Labore und Untersuchungsdienste im Libanon.'},
    'دليل مراكز الأشعة والتصوير الطبي والخدمات المتاحة في لبنان.': {en:'A directory of radiology and medical imaging centres and services available in Lebanon.',fr:'Un annuaire des centres et services de radiologie et d’imagerie médicale disponibles au Liban.',it:'Un elenco dei centri e servizi di radiologia e diagnostica per immagini disponibili in Libano.',de:'Ein Verzeichnis der in Libanon verfügbaren Radiologie- und Bildgebungszentren und -dienste.'},
    'دليل مراكز العلاج والتأهيل الفيزيائي في لبنان بحسب المنطقة.': {en:'A directory of physiotherapy and rehabilitation centres in Lebanon by area.',fr:'Un annuaire des centres de physiothérapie et de rééducation au Liban, par région.',it:'Un elenco dei centri di fisioterapia e riabilitazione in Libano per zona.',de:'Ein Verzeichnis von Physiotherapie- und Rehabilitationszentren im Libanon nach Region.'},
    'دليل مراكز بيع المعدات الطبية وتأجيرها في لبنان.': {en:'A directory of medical equipment sales and rental centres in Lebanon.',fr:'Un annuaire des centres de vente et de location de matériel médical au Liban.',it:'Un elenco dei centri di vendita e noleggio di attrezzature mediche in Libano.',de:'Ein Verzeichnis von Verkaufs- und Verleihzentren für medizinische Geräte im Libanon.'},
    'لا يوجد نموذج تقديم أو تسجيل في هذه الصفحة. تُعرض بيانات المراكز والعروض فقط بعد مراجعة إدارة RAFIQ والموافقة عليها.': {
      en:'There is no application or registration form on this page. Centre details and offers are displayed only after review and approval by RAFIQ management.',
      fr:'Cette page ne comporte aucun formulaire de candidature ou d’inscription. Les informations sur les centres et les offres ne sont affichées qu’après examen et approbation de l’administration RAFIQ.',
      it:'Questa pagina non contiene moduli di candidatura o registrazione. I dati dei centri e le offerte vengono mostrati solo dopo la verifica e l’approvazione dell’amministrazione RAFIQ.',
      de:'Diese Seite enthält kein Bewerbungs- oder Registrierungsformular. Angaben zu Zentren und Angebote werden erst nach Prüfung und Freigabe durch die RAFIQ-Verwaltung angezeigt.'
    },
    'ستُضاف المراكز المعتمدة إلى الدليل بحسب المنطقة عند اكتمال مراجعة بياناتها.': {
      en:'Approved centres will be added to the directory by area once their details have been reviewed.',
      fr:'Les centres agréés seront ajoutés à l’annuaire par région une fois leurs informations vérifiées.',
      it:'I centri approvati saranno aggiunti all’elenco per zona una volta verificati i loro dati.',
      de:'Zugelassene Zentren werden nach Prüfung ihrer Angaben nach Region in das Verzeichnis aufgenommen.'
    },
    'تقييم الحالة والخطة العلاجية من اختصاص المعالج الفيزيائي والفريق الطبي المعالج. لا يقدم RAFIQ تشخيصًا أو خطة علاج.': {
      en:'Assessment and treatment planning are the responsibility of the physiotherapist and treating medical team. RAFIQ does not provide diagnoses or treatment plans.',
      fr:'L’évaluation et le plan de traitement relèvent du physiothérapeute et de l’équipe médicale traitante. RAFIQ ne fournit ni diagnostic ni plan de traitement.',
      it:'La valutazione e il piano terapeutico competono al fisioterapista e all’équipe medica curante. RAFIQ non fornisce diagnosi né piani di trattamento.',
      de:'Beurteilung und Behandlungsplanung obliegen dem Physiotherapeuten und dem behandelnden Ärzteteam. RAFIQ stellt keine Diagnosen und erstellt keine Behandlungspläne.'
    },
    'الأسئلة الشائعة حول دليل RAFIQ': {en:'Frequently asked questions about the RAFIQ directory',fr:'Questions fréquentes sur l’annuaire RAFIQ',it:'Domande frequenti sull’elenco RAFIQ',de:'Häufige Fragen zum RAFIQ-Verzeichnis'},
    'ما الخدمات التي يشملها الدليل؟': {en:'Which services are included in the directory?',fr:'Quels services figurent dans l’annuaire ?',it:'Quali servizi sono inclusi nell’elenco?',de:'Welche Dienste umfasst das Verzeichnis?'},
    'المختبرات الطبية، مراكز الأشعة والتصوير، مراكز العلاج الفيزيائي، ومراكز بيع وتأجير المعدات الطبية.': {en:'Medical laboratories, radiology and imaging centres, physiotherapy centres, and medical equipment sales and rental centres.',fr:'Laboratoires médicaux, centres de radiologie et d’imagerie, centres de physiothérapie et centres de vente et de location de matériel médical.',it:'Laboratori medici, centri di radiologia e diagnostica per immagini, centri di fisioterapia e centri di vendita e noleggio di attrezzature mediche.',de:'Medizinische Labore, Radiologie- und Bildgebungszentren, Physiotherapiezentren sowie Verkaufs- und Verleihzentren für medizinische Geräte.'},
    'هل كل مركز أو عرض يظهر في المنصة معتمد؟': {en:'Is every centre or offer shown on the platform approved?',fr:'Chaque centre ou offre présenté sur la plateforme est-il agréé ?',it:'Ogni centro o offerta mostrata sulla piattaforma è approvata?',de:'Ist jedes auf der Plattform angezeigte Zentrum und Angebot zugelassen?'},
    'لا يُنشر أي مركز أو عرض أو خصم قبل مراجعة إدارة RAFIQ والموافقة عليه.': {en:'No centre, offer or discount is published before review and approval by RAFIQ management.',fr:'Aucun centre, offre ou réduction n’est publié avant examen et approbation de l’administration RAFIQ.',it:'Nessun centro, offerta o sconto viene pubblicato prima della verifica e dell’approvazione dell’amministrazione RAFIQ.',de:'Kein Zentrum, Angebot oder Rabatt wird ohne vorherige Prüfung und Freigabe durch die RAFIQ-Verwaltung veröffentlicht.'},
    'كيف أتأكد من قيمة الخصم؟': {en:'How can I confirm the discount amount?',fr:'Comment vérifier le montant de la réduction ?',it:'Come posso verificare l’importo dello sconto?',de:'Wie kann ich die Höhe des Rabatts überprüfen?'},
    'تُعرض قيمة الخصم وشروطه بعد اعتمادها من الإدارة. لا تعتمد على أي قيمة غير منشورة رسميًا في دليل RAFIQ.': {en:'The discount amount and terms are displayed after management approval. Do not rely on any amount that has not been officially published in the RAFIQ directory.',fr:'Le montant et les conditions de la réduction sont affichés après validation par l’administration. Ne vous fiez à aucun montant qui n’a pas été officiellement publié dans l’annuaire RAFIQ.',it:'L’importo e le condizioni dello sconto vengono mostrati dopo l’approvazione dell’amministrazione. Non fare affidamento su importi non pubblicati ufficialmente nell’elenco RAFIQ.',de:'Rabattbetrag und Bedingungen werden nach Freigabe durch die Verwaltung angezeigt. Verlassen Sie sich nicht auf Beträge, die nicht offiziell im RAFIQ-Verzeichnis veröffentlicht wurden.'},
    'هل يدفع العميل إلى RAFIQ؟': {en:'Does the customer pay RAFIQ?',fr:'Le client paie-t-il RAFIQ ?',it:'Il cliente paga RAFIQ?',de:'Zahlt der Kunde an RAFIQ?'},
    'لا. يدفع العميل إلى المركز مباشرة. RAFIQ لا تستلم أموال العملاء ولا تنفذ تحويلات مالية نيابة عنهم.': {en:'No. The customer pays the centre directly. RAFIQ does not receive customer funds or make financial transfers on their behalf.',fr:'Non. Le client paie directement le centre. RAFIQ ne reçoit pas l’argent des clients et n’effectue aucun transfert en leur nom.',it:'No. Il cliente paga direttamente il centro. RAFIQ non riceve denaro dai clienti né effettua trasferimenti per loro conto.',de:'Nein. Der Kunde bezahlt das Zentrum direkt. RAFIQ nimmt keine Kundengelder entgegen und führt keine Überweisungen in deren Namen aus.'},
    'هل يمكن إصدار كود خصم؟': {en:'Can a discount code be issued?',fr:'Un code de réduction peut-il être émis ?',it:'È possibile emettere un codice sconto?',de:'Kann ein Rabattcode ausgestellt werden?'},
    'يصدر الكود بعد اعتماد الإدارة لقيمة الخصم وشروطه والمركز. الكود مخصص لاستخدام واحد ويُغلق بعد تأكيد تنفيذ الخدمة.': {en:'A code is issued only after management approves the discount amount, terms and centre. It is valid for one use and is closed after the service is confirmed as completed.',fr:'Le code est émis uniquement après validation par l’administration du montant, des conditions et du centre. Il est valable pour une seule utilisation et est désactivé après confirmation du service.',it:'Il codice viene emesso solo dopo l’approvazione dell’importo, delle condizioni e del centro da parte dell’amministrazione. È valido per un solo utilizzo e viene disattivato dopo la conferma del servizio.',de:'Der Code wird erst ausgestellt, nachdem die Verwaltung Rabattbetrag, Bedingungen und Zentrum freigegeben hat. Er ist einmalig verwendbar und wird nach Bestätigung der Leistung deaktiviert.'},
    'ما المناطق التي يغطيها الدليل؟': {en:'Which areas does the directory cover?',fr:'Quelles régions l’annuaire couvre-t-il ?',it:'Quali zone copre l’elenco?',de:'Welche Regionen deckt das Verzeichnis ab?'},
    'طرابلس، الضنية، زغرتا، الكورة، البترون، بيروت، وباقي لبنان تدريجيًا وفق المراكز المعتمدة.': {en:'Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut and the rest of Lebanon progressively as centres are approved.',fr:'Tripoli, la Dinniyeh, Zgharta, Koura, Batroun, Beyrouth et progressivement le reste du Liban selon les centres agréés.',it:'Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut e gradualmente il resto del Libano in base ai centri approvati.',de:'Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut und schrittweise weitere Gebiete des Libanon entsprechend den zugelassenen Zentren.'},
    'هل يقدم RAFIQ تشخيصًا أو وصفات طبية؟': {en:'Does RAFIQ provide diagnoses or prescriptions?',fr:'RAFIQ fournit-elle des diagnostics ou des ordonnances ?',it:'RAFIQ fornisce diagnosi o prescrizioni?',de:'Stellt RAFIQ Diagnosen oder Rezepte aus?'},
    'لا. الدليل لا يشخّص ولا يصف دواء ولا يغيّر العلاج. في الحالات الطارئة يجب التواصل فورًا مع الإسعاف أو الفريق الطبي المعالج.': {en:'No. The directory does not diagnose, prescribe medication or change treatment. In an emergency, contact emergency services or the treating medical team immediately.',fr:'Non. L’annuaire ne pose pas de diagnostic, ne prescrit aucun médicament et ne modifie aucun traitement. En cas d’urgence, contactez immédiatement les services d’urgence ou l’équipe médicale traitante.',it:'No. L’elenco non formula diagnosi, non prescrive farmaci e non modifica le cure. In caso di emergenza, contatta immediatamente i servizi di emergenza o l’équipe medica curante.',de:'Nein. Das Verzeichnis stellt keine Diagnosen, verschreibt keine Medikamente und ändert keine Behandlung. Im Notfall wenden Sie sich sofort an den Rettungsdienst oder das behandelnde Ärzteteam.'},
    'هل يستقبل الموقع طلبات تسجيل أو انتساب؟': {en:'Does the website accept registration or membership requests?',fr:'Le site accepte-t-il les demandes d’inscription ou d’adhésion ?',it:'Il sito accetta richieste di registrazione o adesione?',de:'Nimmt die Website Registrierungs- oder Mitgliedschaftsanfragen entgegen?'},
    'لا. أُزيلت نماذج التقديم والتسجيل العامة. تبقى خدمة CV وCover Letter مستقلة عن دليل المراكز.': {en:'No. Public application and registration forms have been removed. The CV and cover-letter service remains separate from the centre directory.',fr:'Non. Les formulaires publics de candidature et d’inscription ont été supprimés. Le service de CV et de lettre de motivation reste indépendant de l’annuaire des centres.',it:'No. I moduli pubblici di candidatura e registrazione sono stati rimossi. Il servizio CV e lettera di presentazione resta separato dall’elenco dei centri.',de:'Nein. Öffentliche Bewerbungs- und Registrierungsformulare wurden entfernt. Der Lebenslauf- und Anschreibenservice bleibt vom Zentrumsverzeichnis getrennt.'},
    'كيف تستخدم دليل RAFIQ؟': {en:'How to use the RAFIQ directory',fr:'Comment utiliser l’annuaire RAFIQ',it:'Come utilizzare l’elenco RAFIQ',de:'So verwenden Sie das RAFIQ-Verzeichnis'},
    '1. اختر نوع الخدمة': {en:'1. Choose a service category',fr:'1. Choisissez une catégorie de service',it:'1. Scegli una categoria di servizio',de:'1. Wählen Sie eine Dienstleistungskategorie'},
    'مختبر طبي، أشعة وتصوير، علاج فيزيائي، بيع معدات طبية، أو تأجير معدات طبية.': {en:'Medical laboratory, radiology and imaging, physiotherapy, medical equipment sales or medical equipment rental.',fr:'Laboratoire médical, radiologie et imagerie, physiothérapie, vente ou location de matériel médical.',it:'Laboratorio medico, radiologia e diagnostica per immagini, fisioterapia, vendita o noleggio di attrezzature mediche.',de:'Medizinisches Labor, Radiologie und Bildgebung, Physiotherapie, Verkauf oder Verleih medizinischer Geräte.'},
    '2. اختر المنطقة': {en:'2. Choose an area',fr:'2. Choisissez une région',it:'2. Scegli una zona',de:'2. Wählen Sie eine Region'},
    'تصفح طرابلس، الضنية، زغرتا، الكورة، البترون، بيروت، وباقي لبنان.': {en:'Browse Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut and the rest of Lebanon.',fr:'Parcourez Tripoli, la Dinniyeh, Zgharta, Koura, Batroun, Beyrouth et le reste du Liban.',it:'Consulta Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut e il resto del Libano.',de:'Durchsuchen Sie Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut und weitere Gebiete des Libanon.'},
    '3. راجع المركز والعرض': {en:'3. Review the centre and offer',fr:'3. Consultez le centre et l’offre',it:'3. Esamina il centro e l’offerta',de:'3. Prüfen Sie das Zentrum und das Angebot'},
    'تعرض المنصة بيانات المراكز والعروض التي راجعتها إدارة RAFIQ واعتمدتها فقط.': {en:'The platform displays only centre details and offers reviewed and approved by RAFIQ management.',fr:'La plateforme affiche uniquement les informations et offres des centres examinées et approuvées par l’administration RAFIQ.',it:'La piattaforma mostra solo i dati e le offerte dei centri verificati e approvati dall’amministrazione RAFIQ.',de:'Die Plattform zeigt nur Angaben und Angebote von Zentren, die von der RAFIQ-Verwaltung geprüft und freigegeben wurden.'},
    '4. تواصل وادفع للمركز مباشرة': {en:'4. Contact and pay the centre directly',fr:'4. Contactez le centre et payez-le directement',it:'4. Contatta e paga direttamente il centro',de:'4. Kontaktieren Sie das Zentrum und bezahlen Sie direkt dort'},
    'يتواصل العميل مع المركز ويدفع له مباشرة. RAFIQ لا تستلم أموال العملاء ولا تنفذ التحويلات.': {en:'The customer contacts and pays the centre directly. RAFIQ does not receive customer funds or make transfers.',fr:'Le client contacte le centre et le paie directement. RAFIQ ne reçoit pas l’argent des clients et n’effectue aucun transfert.',it:'Il cliente contatta e paga direttamente il centro. RAFIQ non riceve denaro dai clienti né effettua trasferimenti.',de:'Der Kunde kontaktiert und bezahlt das Zentrum direkt. RAFIQ nimmt keine Kundengelder entgegen und führt keine Überweisungen aus.'},
    'أي خصم أو كود استخدام يجب أن يكون معتمدًا من الإدارة. الكود مخصص لاستخدام واحد ويُغلق بعد تأكيد إتمام الخدمة من المركز.': {en:'Any discount or use code must be approved by management. Each code is for one use and is closed after the centre confirms that the service was completed.',fr:'Toute réduction ou code doit être approuvé par l’administration. Chaque code est à usage unique et est désactivé après confirmation de la réalisation du service par le centre.',it:'Qualsiasi sconto o codice deve essere approvato dall’amministrazione. Ogni codice è monouso e viene disattivato dopo la conferma del centro dell’avvenuta prestazione.',de:'Jeder Rabatt oder Nutzungscode muss von der Verwaltung freigegeben werden. Jeder Code ist einmalig und wird deaktiviert, sobald das Zentrum die Leistung bestätigt hat.'},
    'لا يستقبل الموقع طلبات رعاية أو انتساب أو تسجيل مراكز. خدمة CV وCover Letter مستقلة عن دليل المراكز.': {en:'The website does not accept care requests, memberships or centre registrations. The CV and cover-letter service is separate from the directory.',fr:'Le site n’accepte ni demandes de soins, ni adhésions, ni inscriptions de centres. Le service CV et lettre de motivation est indépendant de l’annuaire.',it:'Il sito non accetta richieste di assistenza, adesioni o registrazioni di centri. Il servizio CV e lettera di presentazione è separato dall’elenco.',de:'Die Website nimmt keine Pflegeanfragen, Mitgliedschaften oder Zentrumsregistrierungen entgegen. Der Lebenslauf- und Anschreibenservice ist vom Verzeichnis getrennt.'},
    'افتح بوت RAFIQ': {en:'Open the RAFIQ bot',fr:'Ouvrir le bot RAFIQ',it:'Apri il bot RAFIQ',de:'RAFIQ-Bot öffnen'},
    'خدمة CV وCover Letter': {en:'CV and cover-letter service',fr:'Service CV et lettre de motivation',it:'Servizio CV e lettera di presentazione',de:'Lebenslauf- und Anschreibenservice'},
    'الرئيسية': {en:'Home',fr:'Accueil',it:'Home',de:'Startseite'},
    'المناطق': {en:'Areas',fr:'Régions',it:'Aree',de:'Regionen'},
    'الأسئلة الشائعة': {en:'FAQ',fr:'FAQ',it:'Domande frequenti',de:'Häufige Fragen'},
    'فئات الدليل': {en:'Directory categories',fr:'Catégories de l’annuaire',it:'Categorie dell’elenco',de:'Verzeichniskategorien'},
    'بوت RAFIQ': {en:'RAFIQ bot',fr:'Bot RAFIQ',it:'Bot RAFIQ',de:'RAFIQ-Bot'},
    'واتساب RAFIQ': {en:'RAFIQ WhatsApp',fr:'WhatsApp RAFIQ',it:'WhatsApp RAFIQ',de:'RAFIQ-WhatsApp'},
    'واتساب الإدارة': {en:'Management WhatsApp',fr:'WhatsApp de l’administration',it:'WhatsApp dell’amministrazione',de:'WhatsApp der Verwaltung'},
    'خدمات CV وCover Letters من RAFIQ': {en:'CV and cover-letter services by RAFIQ',fr:'Services CV et lettres de motivation RAFIQ',it:'Servizi CV e lettere di presentazione RAFIQ',de:'Lebenslauf- und Anschreibenservices von RAFIQ'},
    'إعداد مهني بالعربية والإنجليزية، بصيغتي PDF وWord، مع مراعاة قابلية القراءة بواسطة ATS.': {en:'Professional preparation in Arabic and English, in PDF and Word formats, with ATS readability in mind.',fr:'Préparation professionnelle en arabe et en anglais, aux formats PDF et Word, en tenant compte de la lisibilité ATS.',it:'Preparazione professionale in arabo e inglese, in formato PDF e Word, tenendo conto della leggibilità ATS.',de:'Professionelle Erstellung auf Arabisch und Englisch im PDF- und Word-Format unter Berücksichtigung der ATS-Lesbarkeit.'},
    'الخدمات والأسعار': {en:'Services and prices',fr:'Services et tarifs',it:'Servizi e prezzi',de:'Leistungen und Preise'},
    'الدفع المسبق عبر Whish Money فقط. لا ترسل ملفات CV أو مستندات شخصية قبل تأكيد الدفع من إدارة RAFIQ. لا تشارك كلمة مرور Whish أو رمز OTP.': {en:'Prepayment is accepted through Whish Money only. Do not send CV files or personal documents before RAFIQ management confirms payment. Never share your Whish password or OTP.',fr:'Le paiement anticipé se fait uniquement via Whish Money. N’envoyez pas de CV ni de documents personnels avant confirmation du paiement par l’administration RAFIQ. Ne partagez jamais votre mot de passe Whish ni votre code OTP.',it:'Il pagamento anticipato è accettato solo tramite Whish Money. Non inviare CV o documenti personali prima della conferma del pagamento da parte dell’amministrazione RAFIQ. Non condividere mai la password Whish o il codice OTP.',de:'Vorauszahlung ist ausschließlich über Whish Money möglich. Senden Sie keine Lebensläufe oder persönlichen Dokumente, bevor die RAFIQ-Verwaltung die Zahlung bestätigt hat. Geben Sie niemals Ihr Whish-Passwort oder OTP weiter.'},
    'يبدأ إعداد الملف بعد مراجعة الإدارة لتأكيد الدفع والاتفاق على الخدمة المطلوبة.': {en:'Document preparation begins after management reviews and confirms payment and the requested service.',fr:'La préparation du document commence après vérification et confirmation du paiement par l’administration et accord sur le service demandé.',it:'La preparazione del documento inizia dopo la verifica e la conferma del pagamento da parte dell’amministrazione e l’accordo sul servizio richiesto.',de:'Die Dokumentenerstellung beginnt, nachdem die Verwaltung die Zahlung geprüft und bestätigt und die gewünschte Leistung vereinbart hat.'},
    'التواصل مع إدارة RAFIQ لخدمة CV': {en:'Contact RAFIQ management for CV services',fr:'Contacter l’administration RAFIQ pour le service CV',it:'Contatta l’amministrazione RAFIQ per il servizio CV',de:'RAFIQ-Verwaltung zum Lebenslaufservice kontaktieren'},
    'دليل الخدمات': {en:'Service directory',fr:'Annuaire des services',it:'Elenco dei servizi',de:'Dienstleistungsverzeichnis'},
    'الدليل والخدمات': {en:'Directory and services',fr:'Annuaire et services',it:'Elenco e servizi',de:'Verzeichnis und Dienste'},
    'فئات الدليل': {en:'Directory categories',fr:'Catégories de l’annuaire',it:'Categorie dell’elenco',de:'Verzeichniskategorien'},
    'دليل استخدام RAFIQ لتصفح المراكز الطبية والعروض المعتمدة في لبنان.': {en:'A guide to using RAFIQ to browse approved medical centres and offers in Lebanon.',fr:'Guide d’utilisation de RAFIQ pour consulter les centres médicaux et offres agréés au Liban.',it:'Guida all’uso di RAFIQ per consultare centri medici e offerte approvati in Libano.',de:'Anleitung zur Nutzung von RAFIQ für die Suche nach zugelassenen medizinischen Zentren und Angeboten im Libanon.'},

    'دليل المراكز والخدمات الطبية | RAFIQ': {en:'Medical centres and services directory | RAFIQ',fr:'Annuaire des centres et services médicaux | RAFIQ',it:'Elenco dei centri e servizi medici | RAFIQ',de:'Verzeichnis medizinischer Zentren und Dienste | RAFIQ'},
    'مناطق لبنان | RAFIQ': {en:'Areas of Lebanon | RAFIQ',fr:'Régions du Liban | RAFIQ',it:'Regioni del Libano | RAFIQ',de:'Regionen des Libanon | RAFIQ'},
    'المختبرات الطبية | RAFIQ': {en:'Medical laboratories | RAFIQ',fr:'Laboratoires médicaux | RAFIQ',it:'Laboratori medici | RAFIQ',de:'Medizinische Labore | RAFIQ'},
    'الأشعة والتصوير الطبي | RAFIQ': {en:'Radiology and medical imaging | RAFIQ',fr:'Radiologie et imagerie médicale | RAFIQ',it:'Radiologia e diagnostica per immagini | RAFIQ',de:'Radiologie und medizinische Bildgebung | RAFIQ'},
    'مراكز العلاج الفيزيائي | RAFIQ': {en:'Physiotherapy centres | RAFIQ',fr:'Centres de physiothérapie | RAFIQ',it:'Centri di fisioterapia | RAFIQ',de:'Physiotherapiezentren | RAFIQ'},
    'المعدات الطبية | RAFIQ': {en:'Medical equipment | RAFIQ',fr:'Équipements médicaux | RAFIQ',it:'Attrezzature mediche | RAFIQ',de:'Medizinische Geräte | RAFIQ'},
    'الأسئلة الشائعة | RAFIQ': {en:'Frequently asked questions | RAFIQ',fr:'Questions fréquentes | RAFIQ',it:'Domande frequenti | RAFIQ',de:'Häufige Fragen | RAFIQ'},
    'دليل استخدام RAFIQ | رفيق': {en:'How to use RAFIQ | Rafiq',fr:'Comment utiliser RAFIQ | Rafiq',it:'Come usare RAFIQ | Rafiq',de:'So verwenden Sie RAFIQ | Rafiq'},


    'خدمات CV وCover Letters | RAFIQ': {en:'CV and cover-letter services | RAFIQ',fr:'Services CV et lettres de motivation | RAFIQ',it:'Servizi CV e lettere di presentazione | RAFIQ',de:'Lebenslauf- und Anschreibenservices | RAFIQ'},
    'دليل المختبرات الطبية المعتمدة ضمن RAFIQ في لبنان.': {en:'Directory of approved medical laboratories in Lebanon by RAFIQ.',fr:'Annuaire des laboratoires médicaux agréés par RAFIQ au Liban.',it:'Elenco dei laboratori medici approvati da RAFIQ in Libano.',de:'Verzeichnis der von RAFIQ zugelassenen medizinischen Labore im Libanon.'},
    'دليل مراكز الأشعة والتصوير الطبي المعتمدة ضمن RAFIQ في لبنان.': {en:'Directory of radiology and medical imaging centres approved by RAFIQ in Lebanon.',fr:'Annuaire des centres de radiologie et d’imagerie médicale agréés par RAFIQ au Liban.',it:'Elenco dei centri di radiologia e diagnostica per immagini approvati da RAFIQ in Libano.',de:'Verzeichnis der von RAFIQ zugelassenen Radiologie- und Bildgebungszentren im Libanon.'},
    'دليل مراكز العلاج الفيزيائي المعتمدة ضمن RAFIQ في لبنان.': {en:'Directory of physiotherapy centres approved by RAFIQ in Lebanon.',fr:'Annuaire des centres de physiothérapie agréés par RAFIQ au Liban.',it:'Elenco dei centri di fisioterapia approvati da RAFIQ in Libano.',de:'Verzeichnis der von RAFIQ zugelassenen Physiotherapiezentren im Libanon.'},
    'دليل مراكز بيع وتأجير المعدات الطبية المعتمدة ضمن RAFIQ في لبنان.': {en:'Directory of medical equipment sales and rental centres approved by RAFIQ in Lebanon.',fr:'Annuaire des centres de vente et de location de matériel médical agréés par RAFIQ au Liban.',it:'Elenco dei centri di vendita e noleggio di attrezzature mediche approvati da RAFIQ in Libano.',de:'Verzeichnis der von RAFIQ zugelassenen Verkaufs- und Verleihzentren für medizinische Geräte im Libanon.'},
    '🧪 المختبرات الطبية': {en:'🧪 Medical laboratories',fr:'🧪 Laboratoires médicaux',it:'🧪 Laboratori medici',de:'🧪 Medizinische Labore'},
    '🩻 مراكز الأشعة والتصوير الطبي': {en:'🩻 Radiology and medical imaging centres',fr:'🩻 Centres de radiologie et d’imagerie médicale',it:'🩻 Centri di radiologia e diagnostica per immagini',de:'🩻 Radiologie- und Bildgebungszentren'},
    '🦿 مراكز العلاج الفيزيائي': {en:'🦿 Physiotherapy centres',fr:'🦿 Centres de physiothérapie',it:'🦿 Centri di fisioterapia',de:'🦿 Physiotherapiezentren'},
    '🦽 المعدات الطبية': {en:'🦽 Medical equipment',fr:'🦽 Équipements médicaux',it:'🦽 Attrezzature mediche',de:'🦽 Medizinische Geräte'},
    '📍 مناطق لبنان في RAFIQ': {en:'📍 Areas of Lebanon on RAFIQ',fr:'📍 Régions du Liban sur RAFIQ',it:'📍 Regioni del Libano su RAFIQ',de:'📍 Regionen des Libanon auf RAFIQ'},
    'تصفح المراكز الطبية بحسب المنطقة: المحافظة → القضاء → المنطقة / البلدة / المحلة.': {en:'Browse medical centres by area: governorate → district → area / town / locality.',fr:'Parcourez les centres médicaux par région : gouvernorat → district → zone / ville / localité.',it:'Consulta i centri medici per area: governatorato → distretto → area / città / località.',de:'Durchsuchen Sie medizinische Zentren nach Gebiet: Gouvernement → Bezirk → Gebiet / Ort / Ortschaft.'},
    'المصدر الإداري: بيانات لبنان الإدارية المحدثة، مع مراجعة قوائم البلديات الرسمية.': {en:'Administrative source: updated Lebanese administrative data, cross-checked against official municipal lists.',fr:'Source administrative : données administratives libanaises mises à jour, recoupées avec les listes municipales officielles.',it:'Fonte amministrativa: dati amministrativi libanesi aggiornati, verificati rispetto agli elenchi comunali ufficiali.',de:'Verwaltungsquelle: aktuelle Verwaltungsdaten des Libanon, abgeglichen mit offiziellen Gemeindelisten.'},
    'مهم:': {en:'Important:',fr:'Important :',it:'Importante:',de:'Wichtig:'},
    'القائمة تعرض التقسيم الإداري للبنان لتسهيل تصفح المناطق وربطها بالمراكز الطبية التي تعتمدها إدارة RAFIQ.': {en:'This list shows Lebanon’s administrative divisions to make it easier to browse areas and connect them with medical centres approved by RAFIQ management.',fr:'Cette liste présente le découpage administratif du Liban afin de faciliter la recherche par région et le lien avec les centres médicaux agréés par l’administration RAFIQ.',it:'Questo elenco mostra la suddivisione amministrativa del Libano per facilitare la consultazione delle aree e il collegamento con i centri medici approvati dall’amministrazione RAFIQ.',de:'Diese Liste zeigt die Verwaltungsgliederung des Libanon, damit Regionen leichter durchsucht und mit von der RAFIQ-Verwaltung zugelassenen medizinischen Zentren verknüpft werden können.'},
    'جارٍ تحميل كامل مناطق لبنان…': {en:'Loading all areas of Lebanon…',fr:'Chargement de toutes les régions du Liban…',it:'Caricamento di tutte le aree del Libano…',de:'Alle Regionen des Libanon werden geladen…'},
    'تعذر تحميل المناطق. حاول تحديث الصفحة.': {en:'The areas could not be loaded. Please refresh the page.',fr:'Impossible de charger les régions. Veuillez actualiser la page.',it:'Impossibile caricare le aree. Aggiorna la pagina.',de:'Die Regionen konnten nicht geladen werden. Bitte aktualisieren Sie die Seite.'},
    'إجمالي المناطق/المحلات المدرجة: ': {en:'Total listed areas/localities: ',fr:'Total des zones/localités répertoriées : ',it:'Totale aree/località elencate: ',de:'Gesamtzahl der aufgeführten Gebiete/Ortschaften: '},

    'دليل المراكز والخدمات': {en:'Medical centres and services directory',fr:'Annuaire des centres et services médicaux',it:'Elenco dei centri e servizi medici',de:'Verzeichnis medizinischer Zentren und Dienste'},
    'دليل الخدمات': {en:'Service directory',fr:'Annuaire des services',it:'Elenco dei servizi',de:'Dienstleistungsverzeichnis'},
    'معلومات الرعاية المنزلية': {en:'Home-care information',fr:'Informations sur les soins à domicile',it:'Informazioni sull’assistenza domiciliare',de:'Informationen zur häuslichen Pflege'},
    'مقدم الرعاية المنزلية': {en:'Home-care provider',fr:'Aide à domicile',it:'Assistente domiciliare',de:'Betreuungskraft für die häusliche Pflege'},
    'التمريض المنزلي': {en:'Home nursing',fr:'Soins infirmiers à domicile',it:'Assistenza infermieristica domiciliare',de:'Häusliche Krankenpflege'},
    'العلاج الفيزيائي المنزلي': {en:'Home physiotherapy',fr:'Physiothérapie à domicile',it:'Fisioterapia domiciliare',de:'Physiotherapie zu Hause'},
    'التواصل اليدوي مع الإدارة': {en:'Contact management directly',fr:'Contacter directement l’administration',it:'Contatta direttamente l’amministrazione',de:'Verwaltung direkt kontaktieren'},
    '📄 خدمات CV وCover Letters من RAFIQ': {en:'📄 CV and cover-letter services by RAFIQ',fr:'📄 Services CV et lettres de motivation RAFIQ',it:'📄 Servizi CV e lettere di presentazione RAFIQ',de:'📄 Lebenslauf- und Anschreibenservices von RAFIQ'},
    'محافظات وأقضية ومناطق وبلدات لبنان في منصة رفيق.': {en:'Lebanon’s governorates, districts, areas and towns on the RAFIQ platform.',fr:'Les gouvernorats, districts, régions et villes du Liban sur la plateforme RAFIQ.',it:'Governatorati, distretti, aree e città del Libano sulla piattaforma RAFIQ.',de:'Gouvernements, Bezirke, Gebiete und Ortschaften des Libanon auf der RAFIQ-Plattform.'},
    'دليل RAFIQ للمراكز الطبية المعتمدة في لبنان: المختبرات، الأشعة والتصوير، العلاج الفيزيائي، وبيع وتأجير المعدات الطبية.': {en:'RAFIQ directory of approved medical centres in Lebanon: laboratories, radiology and imaging, physiotherapy, and medical equipment sales and rental.',fr:'Annuaire RAFIQ des centres médicaux agréés au Liban : laboratoires, radiologie et imagerie, physiothérapie, vente et location de matériel médical.',it:'Elenco RAFIQ dei centri medici approvati in Libano: laboratori, radiologia e diagnostica per immagini, fisioterapia, vendita e noleggio di attrezzature mediche.',de:'RAFIQ-Verzeichnis zugelassener medizinischer Zentren im Libanon: Labore, Radiologie und Bildgebung, Physiotherapie sowie Verkauf und Verleih medizinischer Geräte.'},
    'الأسئلة الشائعة حول دليل المراكز الطبية والخصومات المعتمدة في RAFIQ لبنان.': {en:'Frequently asked questions about the RAFIQ Lebanon directory of medical centres and approved discounts.',fr:'Questions fréquentes sur l’annuaire RAFIQ au Liban et les réductions approuvées.',it:'Domande frequenti sull’elenco RAFIQ in Libano e sugli sconti approvati.',de:'Häufige Fragen zum RAFIQ-Verzeichnis medizinischer Zentren und genehmigter Rabatte im Libanon.'},
    'دليل استخدام RAFIQ لتصفح المراكز الطبية والعروض المعتمدة في لبنان.': {en:'A guide to using RAFIQ to browse approved medical centres and offers in Lebanon.',fr:'Guide d’utilisation de RAFIQ pour consulter les centres médicaux et offres agréés au Liban.',it:'Guida all’uso di RAFIQ per consultare centri medici e offerte approvati in Libano.',de:'Anleitung zur Nutzung von RAFIQ für die Suche nach zugelassenen medizinischen Zentren und Angeboten im Libanon.'},

  'دليل الأدوية والصيدليات في لبنان': {
    'en': "Medicine and pharmacy directory in Lebanon",
    'fr': "Guide des médicaments et des pharmacies au Liban",
    'it': "Guida ai medicinali e alle farmacie in Libano",
    'de': "Arzneimittel- und Apothekenverzeichnis im Libanon"
  },
  'دليل الأدوية والصيدليات': {
    'en': "Medicine and pharmacy directory",
    'fr': "Guide des médicaments et des pharmacies",
    'it': "Guida ai medicinali e alle farmacie",
    'de': "Arzneimittel- und Apothekenverzeichnis"
  },
  'ابحث عن معلومات الأدوية واطّلع على بلاغات توافر الصيدليات التي تراجعها إدارة RAFIQ وتنشرها بعد التحقق. لا يمثل البلاغ حجزاً أو ضماناً للمخزون.': {
    'en': "Search medicine information and view pharmacy availability reports reviewed and published by RAFIQ management after verification. A report is not a reservation or a guarantee of stock.",
    'fr': "Recherchez des informations sur les médicaments et consultez les signalements de disponibilité des pharmacies, vérifiés avant publication par l’administration RAFIQ. Un signalement ne constitue ni une réservation ni une garantie de stock.",
    'it': "Cerca informazioni sui medicinali e consulta le segnalazioni di disponibilità delle farmacie, verificate prima della pubblicazione dall’amministrazione RAFIQ. La segnalazione non è una prenotazione né una garanzia di disponibilità.",
    'de': "Suchen Sie nach Arzneimittelinformationen und sehen Sie von der RAFIQ-Verwaltung geprüfte Apotheken-Verfügbarkeitsmeldungen. Eine Meldung ist weder eine Reservierung noch eine Lagergarantie."
  },
  'المعلومات للتوعية والاطلاع فقط. لا يوصي RAFIQ بتغيير الدواء أو الجرعة، ويجب التأكد من التوافر مباشرة من الصيدلية.': {
    'en': "Information is for awareness only. RAFIQ does not recommend changing any medicine or dosage. Confirm availability directly with the pharmacy.",
    'fr': "Ces informations sont fournies à titre informatif. RAFIQ ne recommande aucune modification de médicament ou de dosage. Vérifiez directement la disponibilité auprès de la pharmacie.",
    'it': "Le informazioni sono solo a scopo divulgativo. RAFIQ non consiglia di modificare medicinali o dosaggi. Verifica la disponibilità direttamente con la farmacia.",
    'de': "Die Informationen dienen ausschließlich der Aufklärung. RAFIQ empfiehlt keine Änderung von Medikamenten oder Dosierungen. Bitte bestätigen Sie die Verfügbarkeit direkt bei der Apotheke."
  },
  'الدراسات السريرية في لبنان': {
    'en': "Clinical studies in Lebanon",
    'fr': "Études cliniques au Liban",
    'it': "Studi clinici in Libano",
    'de': "Klinische Studien im Libanon"
  },
  'بوابة معلوماتية تساعد الطلاب والباحثين والعائلات والمهتمين على اكتشاف الدراسات السريرية المسجلة التي لديها مواقع دراسة في لبنان، وفهم موضوع كل دراسة ومعلوماتها المنشورة.': {
    'en': "An information portal helping students, researchers, families and the public discover registered clinical studies with study locations in Lebanon and understand each study’s topic and published information.",
    'fr': "Un portail d’information qui aide les étudiants, chercheurs, familles et personnes intéressées à découvrir les études cliniques enregistrées ayant des sites au Liban et à comprendre leur sujet et les informations publiées.",
    'it': "Un portale informativo che aiuta studenti, ricercatori, famiglie e interessati a scoprire gli studi clinici registrati con sedi in Libano e a comprenderne l’argomento e le informazioni pubblicate.",
    'de': "Ein Informationsportal, das Studierenden, Forschenden, Familien und Interessierten hilft, registrierte klinische Studien mit Studienorten im Libanon zu finden und deren Themen und veröffentlichte Informationen zu verstehen."
  },
  '🎓 للطلاب والباحثين': {
    'en': "🎓 For students and researchers",
    'fr': "🎓 Pour les étudiants et les chercheurs",
    'it': "🎓 Per studenti e ricercatori",
    'de': "🎓 Für Studierende und Forschende"
  },
  'مصدر منظم لاستكشاف الأبحاث والدراسات السريرية ودعم الاطلاع والتعلم.': {
    'en': "An organised source for exploring research and clinical studies and supporting learning.",
    'fr': "Une source structurée pour explorer la recherche et les études cliniques et soutenir l’apprentissage.",
    'it': "Una fonte organizzata per esplorare ricerche e studi clinici e favorire l’apprendimento.",
    'de': "Eine strukturierte Quelle zur Erkundung von Forschung und klinischen Studien sowie zur Unterstützung des Lernens."
  },
  '👨‍👩‍👧 للعائلات': {
    'en': "👨‍👩‍👧 For families",
    'fr': "👨‍👩‍👧 Pour les familles",
    'it': "👨‍👩‍👧 Per le famiglie",
    'de': "👨‍👩‍👧 Für Familien"
  },
  'معلومات أولية تساعد على فهم الدراسات المنشورة والجهات البحثية المرتبطة بها.': {
    'en': "Introductory information to help understand published studies and the research organisations involved.",
    'fr': "Des informations introductives pour comprendre les études publiées et les organismes de recherche concernés.",
    'it': "Informazioni introduttive per comprendere gli studi pubblicati e gli enti di ricerca coinvolti.",
    'de': "Einführende Informationen zum Verständnis veröffentlichter Studien und der beteiligten Forschungseinrichtungen."
  },
  '🌍 للمهتمين بالصحة': {
    'en': "🌍 For health-interested readers",
    'fr': "🌍 Pour les personnes intéressées par la santé",
    'it': "🌍 Per chi è interessato alla salute",
    'de': "🌍 Für Gesundheitsinteressierte"
  },
  'نافذة لاكتشاف الأبحاث الطبية الجارية والمسجلة ذات الصلة بلبنان.': {
    'en': "A gateway to discover ongoing and registered medical research related to Lebanon.",
    'fr': "Une fenêtre sur les recherches médicales en cours et enregistrées liées au Liban.",
    'it': "Una finestra per scoprire la ricerca medica in corso e registrata relativa al Libano.",
    'de': "Ein Zugang zur Entdeckung laufender und registrierter medizinischer Forschung mit Bezug zum Libanon."
  },
  '🔎 اكتشف الدراسات السريرية الآن': {
    'en': "🔎 Explore clinical studies",
    'fr': "🔎 Découvrir les études cliniques",
    'it': "🔎 Scopri gli studi clinici",
    'de': "🔎 Klinische Studien entdecken"
  },
  '📚 افتح بوابة البحث والمعلومات': {
    'en': "📚 Open the research and information portal",
    'fr': "📚 Ouvrir le portail de recherche et d’information",
    'it': "📚 Apri il portale di ricerca e informazione",
    'de': "📚 Forschungs- und Informationsportal öffnen"
  },
  'المعلومات للتوعية والاطلاع وليست نصيحة طبية أو دعوة للمشاركة. لا يضمن RAFIQ توفر فرص مشاركة أو قبول أي شخص؛ تُراجع شروط الأهلية والتواصل مع فريق الدراسة أو الجهة البحثية مباشرة.': {
    'en': "This information is for awareness only, not medical advice or an invitation to participate. RAFIQ does not guarantee that participation opportunities are available or that anyone will be accepted. Check eligibility and contact the study team or research organisation directly.",
    'fr': "Ces informations sont fournies à titre informatif et ne constituent ni un avis médical ni une invitation à participer. RAFIQ ne garantit ni la disponibilité de possibilités de participation ni l’acceptation d’une personne. Vérifiez les critères et contactez directement l’équipe de l’étude ou l’organisme de recherche.",
    'it': "Queste informazioni sono solo divulgative e non costituiscono consiglio medico né invito a partecipare. RAFIQ non garantisce opportunità di partecipazione né l’accettazione di alcuno. Verifica i criteri e contatta direttamente il team dello studio o l’organizzazione di ricerca.",
    'de': "Diese Informationen dienen nur der Aufklärung und sind weder medizinischer Rat noch eine Einladung zur Teilnahme. RAFIQ garantiert weder verfügbare Teilnahmemöglichkeiten noch eine Aufnahme. Prüfen Sie die Kriterien und wenden Sie sich direkt an das Studienteam oder die Forschungseinrichtung."
  },
  'دليل رعاية كبار السن والعائلة': {
    'en': "Elderly care and family guide",
    'fr': "Guide des soins aux personnes âgées et aux familles",
    'it': "Guida all’assistenza agli anziani e alle famiglie",
    'de': "Leitfaden zur Seniorenbetreuung und Familienhilfe"
  },
  'مساحة توعوية تساعد العائلات على فهم أنواع الرعاية المنزلية، وتقدير الاحتياجات، ومقارنة الخيارات، وطرح الأسئلة المهمة قبل الاتفاق مع أي مقدم خدمة.': {
    'en': "An information resource helping families understand types of home care, assess needs, compare options and ask important questions before making arrangements with a provider.",
    'fr': "Une ressource d’information qui aide les familles à comprendre les types de soins à domicile, à évaluer les besoins, à comparer les options et à poser les bonnes questions avant tout accord avec un prestataire.",
    'it': "Una risorsa informativa che aiuta le famiglie a comprendere i tipi di assistenza domiciliare, valutare le esigenze, confrontare le opzioni e porre domande importanti prima di accordarsi con un fornitore.",
    'de': "Eine Informationsseite, die Familien hilft, Formen der häuslichen Betreuung zu verstehen, den Bedarf einzuschätzen, Optionen zu vergleichen und vor einer Vereinbarung wichtige Fragen zu stellen."
  },
  '🏠 أشكال الرعاية': {
    'en': "🏠 Types of care",
    'fr': "🏠 Types de soins",
    'it': "🏠 Tipi di assistenza",
    'de': "🏠 Betreuungsformen"
  },
  'الزيارات، الرعاية المقيمة، التغطية الليلية، الرعاية المؤقتة والرفقة.': {
    'en': "Visits, live-in care, overnight cover, respite care and companionship.",
    'fr': "Visites, présence permanente, couverture de nuit, répit et compagnie.",
    'it': "Visite, assistenza convivente, copertura notturna, assistenza di sollievo e compagnia.",
    'de': "Besuche, Live-in-Betreuung, Nachtbetreuung, Entlastungspflege und Begleitung."
  },
  '🧭 إرشاد العائلات': {
    'en': "🧭 Guidance for families",
    'fr': "🧭 Conseils aux familles",
    'it': "🧭 Guida per le famiglie",
    'de': "🧭 Orientierung für Familien"
  },
  'خطوات تنظيم الرعاية والتحضير للعودة إلى المنزل بعد المستشفى.': {
    'en': "Steps for organising care and preparing to return home after a hospital stay.",
    'fr': "Étapes pour organiser les soins et préparer le retour à domicile après une hospitalisation.",
    'it': "Passaggi per organizzare l’assistenza e preparare il rientro a casa dopo il ricovero.",
    'de': "Schritte zur Organisation der Betreuung und Vorbereitung der Rückkehr nach Hause nach einem Krankenhausaufenthalt."
  },
  '📚 مصادر موثوقة': {
    'en': "📚 Trusted sources",
    'fr': "📚 Sources fiables",
    'it': "📚 Fonti affidabili",
    'de': "📚 Verlässliche Quellen"
  },
  'الاستفادة من Match with Care ومراجع NHS وAge UK والجهات الرسمية.': {
    'en': "Resources from Match with Care, NHS, Age UK and official organisations.",
    'fr': "Ressources de Match with Care, du NHS, d’Age UK et d’organismes officiels.",
    'it': "Risorse di Match with Care, NHS, Age UK ed enti ufficiali.",
    'de': "Ressourcen von Match with Care, NHS, Age UK und offiziellen Stellen."
  },
  '👵 افتح دليل رعاية كبار السن': {
    'en': "👵 Open the elderly care guide",
    'fr': "👵 Ouvrir le guide des soins aux personnes âgées",
    'it': "👵 Apri la guida all’assistenza agli anziani",
    'de': "👵 Seniorenbetreuungsleitfaden öffnen"
  },
  '🌐 زيارة Match with Care': {
    'en': "🌐 Visit Match with Care",
    'fr': "🌐 Visiter Match with Care",
    'it': "🌐 Visita Match with Care",
    'de': "🌐 Match with Care besuchen"
  },
  'ملاحظة: معلومات التكاليف والتمويل والإجراءات في المصادر البريطانية تخص المملكة المتحدة ولا تمثل القوانين أو الأسعار في لبنان. هذا القسم توعوي ولا يقدم طلبات رعاية أو حجزاً أو مطابقة لمقدمي الخدمة.': {
    'en': "Note: Cost, funding and process information from British sources applies to the United Kingdom and does not represent Lebanese laws or prices. This section is informational and does not accept care requests, bookings or provider-matching requests.",
    'fr': "Remarque : les informations britanniques sur les coûts, le financement et les démarches concernent le Royaume-Uni et ne représentent ni les lois ni les tarifs du Liban. Cette rubrique est informative et ne reçoit aucune demande de soins, réservation ou mise en relation avec un prestataire.",
    'it': "Nota: le informazioni britanniche su costi, finanziamenti e procedure si riferiscono al Regno Unito e non rappresentano leggi o prezzi libanesi. Questa sezione è informativa e non accetta richieste di assistenza, prenotazioni o abbinamenti con fornitori.",
    'de': "Hinweis: Angaben britischer Quellen zu Kosten, Finanzierung und Verfahren gelten für das Vereinigte Königreich und entsprechen nicht den Gesetzen oder Preisen im Libanon. Dieser Bereich dient der Information und nimmt keine Pflegeanfragen, Buchungen oder Vermittlungsanfragen entgegen."
  },
  'تحدّي المشي المجتمعي': {
    'en': "Community walking challenge",
    'fr': "Défi de marche communautaire",
    'it': "Sfida comunitaria di camminata",
    'de': "Gemeinschaftliche Geh-Challenge"
  },
  'نافذة تعريفية للتعرّف إلى تحديات الخطوات عبر Instingo، وتشجيع الحركة اليومية والعائلية. المشاركة والخدمات الحسابية تتم لدى المنصة الخارجية.': {
    'en': "An introduction to step challenges through Instingo, encouraging daily and family activity. Participation and tracking services are provided by the external platform.",
    'fr': "Une présentation des défis de pas proposés via Instingo pour encourager l’activité quotidienne et familiale. La participation et le suivi sont assurés par la plateforme externe.",
    'it': "Una presentazione delle sfide di passi tramite Instingo, per incoraggiare il movimento quotidiano e in famiglia. La partecipazione e il monitoraggio sono gestiti dalla piattaforma esterna.",
    'de': "Eine Einführung in Schritt-Challenges über Instingo zur Förderung täglicher und gemeinsamer Bewegung. Teilnahme und Tracking erfolgen über die externe Plattform."
  },
  '🚶 تعرّف إلى تحدّي المشي': {
    'en': "🚶 Discover the walking challenge",
    'fr': "🚶 Découvrir le défi de marche",
    'it': "🚶 Scopri la sfida di camminata",
    'de': "🚶 Geh-Challenge entdecken"
  },
  '📊 حاسبة الخطوات والسعرات': {
    'en': "📊 Steps and calorie calculator",
    'fr': "📊 Calculateur de pas et de calories",
    'it': "📊 Calcolatore di passi e calorie",
    'de': "📊 Schritte- und Kalorienrechner"
  },
  '🌐 زيارة Instingo': {
    'en': "🌐 Visit Instingo",
    'fr': "🌐 Visiter Instingo",
    'it': "🌐 Visita Instingo",
    'de': "🌐 Instingo besuchen"
  },
  'الربط الحالي رابط خارجي فقط. لا يرسل RAFIQ بيانات الخطوات أو بيانات الأجهزة أو المعلومات الصحية إلى Instingo. تحقق من الأسعار وشروط المشاركة على موقع المزوّد قبل التسجيل.': {
    'en': "The current integration is an external link only. RAFIQ does not send step data, device data or health information to Instingo. Check the provider’s prices and participation terms before registering.",
    'fr': "L’intégration actuelle est uniquement un lien externe. RAFIQ n’envoie à Instingo aucune donnée de pas, de terminal ou de santé. Vérifiez les tarifs et conditions du prestataire avant toute inscription.",
    'it': "L’integrazione attuale è solo un collegamento esterno. RAFIQ non invia a Instingo dati sui passi, sui dispositivi o informazioni sanitarie. Verifica prezzi e condizioni del fornitore prima di registrarti.",
    'de': "Die aktuelle Integration ist lediglich ein externer Link. RAFIQ übermittelt keine Schritt-, Geräte- oder Gesundheitsdaten an Instingo. Prüfen Sie Preise und Teilnahmebedingungen des Anbieters vor der Anmeldung."
  },
  'الصفحة الرئيسية للتعريف والإرشاد فقط. لا تُرسل منها طلبات انضمام أو نماذج تسجيل؛ لكل اختصاص صفحته المستقلة، وتخضع بيانات الجهات لمراجعة الإدارة قبل اعتمادها ونشرها.': {
    'en': "The home page is for information and guidance only. Membership and registration forms are not submitted here; each specialty has its own page, and provider details are reviewed by management before approval and publication.",
    'fr': "La page d’accueil est réservée à l’information et à l’orientation. Aucune demande d’adhésion ou inscription n’y est envoyée ; chaque spécialité possède sa propre page et les informations des prestataires sont examinées avant approbation et publication.",
    'it': "La home page ha solo funzione informativa e di orientamento. Qui non si inviano richieste di adesione o moduli di registrazione; ogni specialità ha una pagina dedicata e i dati dei fornitori vengono verificati prima dell’approvazione e della pubblicazione.",
    'de': "Die Startseite dient ausschließlich der Information und Orientierung. Mitglieds- und Registrierungsformulare werden hier nicht eingereicht; jedes Fachgebiet hat eine eigene Seite, und Anbieterangaben werden vor Freigabe und Veröffentlichung geprüft."
  },
  '🩻 مراكز التصوير الطبي': {
    'en': "🩻 Medical imaging centres",
    'fr': "🩻 Centres d’imagerie médicale",
    'it': "🩻 Centri di diagnostica per immagini",
    'de': "🩻 Medizinische Bildgebungszentren"
  },
  'معلومات عن الأشعة السينية والتصوير بالموجات فوق الصوتية، والطبقي المحوري والرنين المغناطيسي عند توفرها لدى المركز.': {
    'en': "Information about X-rays, ultrasound, CT and MRI services where available at each centre.",
    'fr': "Informations sur les radiographies, l’échographie, le scanner et l’IRM selon les services proposés par chaque centre.",
    'it': "Informazioni su radiografie, ecografie, TC e risonanza magnetica, se disponibili presso il centro.",
    'de': "Informationen zu Röntgen, Ultraschall, CT und MRT, sofern das jeweilige Zentrum diese anbietet."
  },
  'تحقق من نوع التصوير المتاح فعلياً.': {
    'en': "Confirm which imaging services are actually available.",
    'fr': "Vérifiez quels examens d’imagerie sont réellement disponibles.",
    'it': "Verifica quali esami di diagnostica per immagini sono effettivamente disponibili.",
    'de': "Prüfen Sie, welche Bildgebungsverfahren tatsächlich verfügbar sind."
  },
  'راجع الموقع ووسائل التواصل ومواعيد استقبال المراجعين.': {
    'en': "Check the location, contact details and patient reception hours.",
    'fr': "Vérifiez l’emplacement, les coordonnées et les horaires d’accueil.",
    'it': "Controlla la sede, i recapiti e gli orari di ricevimento.",
    'de': "Prüfen Sie Standort, Kontaktdaten und Sprechzeiten."
  },
  'اسأل المركز عن التحضير والتكلفة والتغطية قبل الزيارة.': {
    'en': "Ask the centre about preparation, cost and coverage before your visit.",
    'fr': "Demandez au centre les consignes de préparation, le coût et la couverture avant votre visite.",
    'it': "Chiedi al centro informazioni sulla preparazione, sui costi e sulla copertura prima della visita.",
    'de': "Erkundigen Sie sich vor dem Besuch beim Zentrum nach Vorbereitung, Kosten und Kostenübernahme."
  },
  'يساعد RAFIQ على التعريف بالمراكز وخدماتها بعد التحقق الإداري، ولا يقدم حجزاً أو إحالة طبية.': {
    'en': "RAFIQ provides information about centres and their services after administrative review; it does not offer bookings or medical referrals.",
    'fr': "Après vérification administrative, RAFIQ présente les centres et leurs services. La plateforme ne propose ni réservation ni orientation médicale.",
    'it': "Dopo la verifica amministrativa, RAFIQ presenta i centri e i relativi servizi; non offre prenotazioni né invii medici.",
    'de': "RAFIQ informiert nach administrativer Prüfung über Zentren und deren Leistungen. Buchungen oder medizinische Überweisungen werden nicht angeboten."
  },
  'عرض تفاصيل التصوير الطبي': {
    'en': "View imaging details",
    'fr': "Voir les détails de l’imagerie",
    'it': "Visualizza i dettagli di diagnostica per immagini",
    'de': "Details zur Bildgebung anzeigen"
  },
  '🦽 بيع وتأجير المعدات الطبية': {
    'en': "🦽 Medical equipment sales and rental",
    'fr': "🦽 Vente et location de matériel médical",
    'it': "🦽 Vendita e noleggio di attrezzature mediche",
    'de': "🦽 Verkauf und Verleih medizinischer Geräte"
  },
  'دليل الجهات التي توفر الأجهزة والمستلزمات الطبية للبيع أو التأجير، مثل الأسرّة والكراسي المتحركة وأجهزة القياس ومستلزمات الرعاية المنزلية.': {
    'en': "A directory of providers offering medical devices and supplies for sale or rental, such as beds, wheelchairs, monitoring devices and home-care supplies.",
    'fr': "Un annuaire des fournisseurs qui vendent ou louent des dispositifs et fournitures médicales, tels que lits, fauteuils roulants, appareils de mesure et matériel de soins à domicile.",
    'it': "Un elenco di fornitori che vendono o noleggiano dispositivi e forniture mediche, come letti, sedie a rotelle, strumenti di monitoraggio e articoli per l’assistenza domiciliare.",
    'de': "Ein Verzeichnis von Anbietern medizinischer Geräte und Hilfsmittel zum Kauf oder Verleih, etwa Betten, Rollstühle, Messgeräte und Pflegebedarf für zu Hause."
  },
  'راجع فئات الأجهزة المتاحة للبيع أو التأجير.': {
    'en': "Review the equipment categories available for sale or rental.",
    'fr': "Consultez les catégories d’équipements disponibles à la vente ou à la location.",
    'it': "Consulta le categorie di dispositivi disponibili per la vendita o il noleggio.",
    'de': "Prüfen Sie die verfügbaren Gerätekategorien zum Kauf oder Verleih."
  },
  'تحقق من شروط التوصيل والصيانة والتأجير والتأمين.': {
    'en': "Check delivery, maintenance, rental and insurance terms.",
    'fr': "Vérifiez les conditions de livraison, d’entretien, de location et d’assurance.",
    'it': "Verifica le condizioni di consegna, manutenzione, noleggio e assicurazione.",
    'de': "Prüfen Sie die Bedingungen für Lieferung, Wartung, Miete und Versicherung."
  },
  'أكد التوفر والسعر ومواصفات الجهاز مباشرة مع الجهة.': {
    'en': "Confirm availability, price and device specifications directly with the provider.",
    'fr': "Confirmez directement auprès du fournisseur la disponibilité, le prix et les caractéristiques de l’appareil.",
    'it': "Conferma direttamente con il fornitore disponibilità, prezzo e specifiche del dispositivo.",
    'de': "Bestätigen Sie Verfügbarkeit, Preis und Gerätespezifikationen direkt beim Anbieter."
  },
  'يعرض RAFIQ الجهات والخدمات بعد مراجعة الإدارة، ولا يضمن المخزون أو ملاءمة جهاز لحالة طبية.': {
    'en': "RAFIQ lists providers and services after management review; it does not guarantee stock or a device’s suitability for a medical condition.",
    'fr': "RAFIQ présente les fournisseurs et services après examen par l’administration ; la plateforme ne garantit ni le stock ni l’adéquation d’un appareil à une situation médicale.",
    'it': "RAFIQ elenca fornitori e servizi dopo la verifica dell’amministrazione; non garantisce la disponibilità a magazzino né l’idoneità di un dispositivo per una condizione medica.",
    'de': "RAFIQ führt Anbieter und Leistungen nach Prüfung durch die Verwaltung auf; Lagerbestand oder Eignung eines Geräts für einen medizinischen Zustand werden nicht garantiert."
  },
  'عرض تفاصيل المعدات الطبية': {
    'en': "View medical equipment details",
    'fr': "Voir les détails des équipements médicaux",
    'it': "Visualizza i dettagli delle attrezzature mediche",
    'de': "Details zu medizinischen Geräten anzeigen"
  },
  'المكتبة الطبية والعلمية': {
    'en': "Medical and scientific library",
    'fr': "Bibliothèque médicale et scientifique",
    'it': "Biblioteca medica e scientifica",
    'de': "Medizinische und wissenschaftliche Bibliothek"
  },
  'ابحث في الأبحاث الطبية المنشورة من مصادر علمية موثوقة، واستكشف المراجع والملخصات وروابط النشر الأصلية بحسب اختصاص RAFIQ.': {
    'en': "Search published medical research from trusted scientific sources and explore references, abstracts and original publication links across RAFIQ specialties.",
    'fr': "Recherchez des travaux médicaux publiés dans des sources scientifiques fiables et consultez références, résumés et liens vers les publications originales selon les spécialités RAFIQ.",
    'it': "Cerca ricerche mediche pubblicate da fonti scientifiche affidabili ed esplora riferimenti, abstract e collegamenti alle pubblicazioni originali per le specialità RAFIQ.",
    'de': "Suchen Sie veröffentlichte medizinische Forschung aus vertrauenswürdigen wissenschaftlichen Quellen und entdecken Sie Referenzen, Zusammenfassungen und Originalveröffentlichungen zu den RAFIQ-Fachgebieten."
  },
  '🧪 المختبرات الطبية': {
    'en': "🧪 Medical laboratories",
    'fr': "🧪 Laboratoires médicaux",
    'it': "🧪 Laboratori medici",
    'de': "🧪 Medizinische Labore"
  },
  'أبحاث جودة الفحوصات وسلامة العينات والممارسات المخبرية.': {
    'en': "Research on test quality, sample safety and laboratory practice.",
    'fr': "Recherche sur la qualité des examens, la sécurité des échantillons et les pratiques de laboratoire.",
    'it': "Ricerche sulla qualità degli esami, la sicurezza dei campioni e le pratiche di laboratorio.",
    'de': "Forschung zu Testqualität, Probensicherheit und Laborpraxis."
  },
  'التصوير الطبي': {
    'en': "Medical imaging",
    'fr': "Imagerie médicale",
    'it': "Diagnostica per immagini",
    'de': "Medizinische Bildgebung"
  },
  'مراجع التصوير التشخيصي وسلامة المرضى والحماية الإشعاعية.': {
    'en': "References on diagnostic imaging, patient safety and radiation protection.",
    'fr': "Références sur l’imagerie diagnostique, la sécurité des patients et la radioprotection.",
    'it': "Riferimenti su diagnostica per immagini, sicurezza dei pazienti e radioprotezione.",
    'de': "Referenzen zu diagnostischer Bildgebung, Patientensicherheit und Strahlenschutz."
  },
  '🧑‍🦽 العلاج الفيزيائي': {
    'en': "🧑‍🦽 Physiotherapy",
    'fr': "🧑‍🦽 Physiothérapie",
    'it': "🧑‍🦽 Fisioterapia",
    'de': "🧑‍🦽 Physiotherapie"
  },
  'أبحاث التأهيل والحركة والإرشادات السريرية المنشورة.': {
    'en': "Research on rehabilitation, movement and published clinical guidance.",
    'fr': "Recherche sur la rééducation, le mouvement et les recommandations cliniques publiées.",
    'it': "Ricerche su riabilitazione, movimento e linee guida cliniche pubblicate.",
    'de': "Forschung zu Rehabilitation, Bewegung und veröffentlichten klinischen Leitlinien."
  },
  '🦽 المعدات الطبية': {
    'en': "🦽 Medical equipment",
    'fr': "🦽 Équipements médicaux",
    'it': "🦽 Attrezzature mediche",
    'de': "🦽 Medizinische Geräte"
  },
  'أبحاث سلامة الأجهزة الطبية والاستخدام المنزلي والتقنيات المساعدة.': {
    'en': "Research on medical-device safety, home use and assistive technologies.",
    'fr': "Recherche sur la sécurité des dispositifs médicaux, leur usage à domicile et les technologies d’assistance.",
    'it': "Ricerche sulla sicurezza dei dispositivi medici, sull’uso domestico e sulle tecnologie assistive.",
    'de': "Forschung zur Sicherheit medizinischer Geräte, zur häuslichen Nutzung und zu Assistenztechnologien."
  },
  '🔎 افتح المكتبة الطبية وابحث الآن': {
    'en': "🔎 Open the medical library and search",
    'fr': "🔎 Ouvrir la bibliothèque médicale et rechercher",
    'it': "🔎 Apri la biblioteca medica e cerca",
    'de': "🔎 Medizinische Bibliothek öffnen und suchen"
  },
  '⚖️ الحاسبات الصحية': {
    'en': "⚖️ Health calculators",
    'fr': "⚖️ Calculateurs de santé",
    'it': "⚖️ Calcolatori sanitari",
    'de': "⚖️ Gesundheitsrechner"
  },
  'المكتبة مصدر معلوماتي للبحث والاطلاع وليست بديلاً عن الطبيب أو نصيحة طبية. تُعرض بيانات الأبحاث مع الإحالة إلى مصادرها الأصلية، ولا تُعتمد التوصيات الطبية للنشر إلا بعد مراجعة مختصة.': {
    'en': "The library is an information resource for research and learning, not a substitute for a doctor or medical advice. Research records link to their original sources; medical recommendations are published only after specialist review.",
    'fr': "La bibliothèque est une ressource d’information et de recherche, et ne remplace ni un médecin ni un avis médical. Les références renvoient aux sources originales ; les recommandations médicales ne sont publiées qu’après examen spécialisé.",
    'it': "La biblioteca è una risorsa informativa per ricerca e consultazione e non sostituisce il medico o il parere medico. I dati degli studi rimandano alle fonti originali; le raccomandazioni mediche vengono pubblicate solo dopo revisione specialistica.",
    'de': "Die Bibliothek dient Information und Recherche und ersetzt weder ärztliche Beratung noch medizinischen Rat. Forschungsangaben verlinken auf Originalquellen; medizinische Empfehlungen werden nur nach fachlicher Prüfung veröffentlicht."
  },
  'التغذية الصحية وحساب السعرات': {
    'en': "Healthy nutrition and calorie tracking",
    'fr': "Nutrition saine et suivi des calories",
    'it': "Alimentazione sana e conteggio delle calorie",
    'de': "Gesunde Ernährung und Kalorienberechnung"
  },
  'سجّل وجباتك، وتابع السعرات والعناصر الغذائية اليومية، واحتفظ بسجل خاص بك على جهازك أو في حسابك الآمن.': {
    'en': "Log your meals, track daily calories and nutrients, and keep a personal record on your device or in your secure account.",
    'fr': "Enregistrez vos repas, suivez vos calories et nutriments quotidiens et conservez votre historique sur votre appareil ou dans votre compte sécurisé.",
    'it': "Registra i pasti, monitora calorie e nutrienti giornalieri e conserva un registro personale sul dispositivo o nel tuo account protetto.",
    'de': "Erfassen Sie Ihre Mahlzeiten, verfolgen Sie tägliche Kalorien und Nährstoffe und speichern Sie Ihre persönlichen Daten auf Ihrem Gerät oder in Ihrem sicheren Konto."
  },
  '🍽️ تسجيل الوجبات': {
    'en': "🍽️ Meal logging",
    'fr': "🍽️ Enregistrement des repas",
    'it': "🍽️ Registrazione dei pasti",
    'de': "🍽️ Mahlzeiten erfassen"
  },
  'الفطور والغداء والعشاء والوجبات الخفيفة.': {
    'en': "Breakfast, lunch, dinner and snacks.",
    'fr': "Petit-déjeuner, déjeuner, dîner et collations.",
    'it': "Colazione, pranzo, cena e spuntini.",
    'de': "Frühstück, Mittagessen, Abendessen und Zwischenmahlzeiten."
  },
  '📊 متابعة العناصر': {
    'en': "📊 Nutrient tracking",
    'fr': "📊 Suivi des nutriments",
    'it': "📊 Monitoraggio dei nutrienti",
    'de': "📊 Nährstoffverfolgung"
  },
  'السعرات والبروتين والكربوهيدرات والدهون والألياف والسكريات.': {
    'en': "Calories, protein, carbohydrates, fats, fibre and sugars.",
    'fr': "Calories, protéines, glucides, lipides, fibres et sucres.",
    'it': "Calorie, proteine, carboidrati, grassi, fibre e zuccheri.",
    'de': "Kalorien, Eiweiß, Kohlenhydrate, Fette, Ballaststoffe und Zucker."
  },
  '🔒 خصوصية البيانات': {
    'en': "🔒 Data privacy",
    'fr': "🔒 Confidentialité des données",
    'it': "🔒 Privacy dei dati",
    'de': "🔒 Datenschutz"
  },
  'السجلات السحابية متاحة لصاحب الحساب فقط، ويمكن الاستخدام المحلي دون تسجيل الدخول.': {
    'en': "Cloud records are accessible only to the account owner; local use is also available without signing in.",
    'fr': "Les données cloud sont accessibles uniquement au titulaire du compte ; une utilisation locale est également possible sans connexion.",
    'it': "I dati nel cloud sono accessibili solo al titolare dell’account; è possibile anche l’uso locale senza accesso.",
    'de': "Cloud-Datensätze sind nur für den Kontoinhaber zugänglich; eine lokale Nutzung ohne Anmeldung ist ebenfalls möglich."
  },
  '🥗 افتح متابع التغذية': {
    'en': "🥗 Open nutrition tracker",
    'fr': "🥗 Ouvrir le suivi nutritionnel",
    'it': "🥗 Apri il diario alimentare",
    'de': "🥗 Ernährungstracker öffnen"
  },
  'أداة تنظيم ومتابعة معلوماتية وليست تشخيصاً أو خطة علاجية أو بديلاً عن اختصاصي التغذية.': {
    'en': "An informational tracking tool, not a diagnosis, treatment plan or substitute for a nutrition professional.",
    'fr': "Un outil informatif de suivi, qui ne constitue ni un diagnostic, ni un plan de traitement, ni un remplacement d’un professionnel de la nutrition.",
    'it': "Uno strumento informativo di monitoraggio, non una diagnosi, un piano terapeutico o un sostituto di un professionista della nutrizione.",
    'de': "Ein informatives Tracking-Tool, keine Diagnose oder Behandlungsempfehlung und kein Ersatz für eine Ernährungsfachkraft."
  },
  'العروض والخصومات المعتمدة': {
    'en': "Approved offers and discounts",
    'fr': "Offres et réductions approuvées",
    'it': "Offerte e sconti approvati",
    'de': "Genehmigte Angebote und Rabatte"
  },
  'تظهر هنا عروض المراكز التي راجعتها إدارة RAFIQ واعتمدت قيمتها ورمزها ومدة صلاحيتها. لا تُعرض العروض المقترحة أو غير المعتمدة.': {
    'en': "This section displays centre offers reviewed and approved by RAFIQ management, including their value, code and validity period. Proposed or unapproved offers are not displayed.",
    'fr': "Cette rubrique présente les offres des centres examinées et approuvées par l’administration RAFIQ, avec leur valeur, leur code et leur période de validité. Les offres proposées ou non approuvées ne sont pas affichées.",
    'it': "Questa sezione mostra le offerte dei centri verificate e approvate dall’amministrazione RAFIQ, con valore, codice e periodo di validità. Le offerte proposte o non approvate non vengono mostrate.",
    'de': "Hier werden Angebote von Zentren angezeigt, die von der RAFIQ-Verwaltung geprüft und freigegeben wurden, einschließlich Wert, Code und Gültigkeitsdauer. Vorgeschlagene oder nicht genehmigte Angebote werden nicht angezeigt."
  },
  'جارٍ تحميل العروض المعتمدة…': {
    'en': "Loading approved offers…",
    'fr': "Chargement des offres approuvées…",
    'it': "Caricamento delle offerte approvate…",
    'de': "Genehmigte Angebote werden geladen…"
  },
  'التواصل مع إدارة RAFIQ': {
    'en': "Contact RAFIQ management",
    'fr': "Contacter l’administration RAFIQ",
    'it': "Contatta l’amministrazione RAFIQ",
    'de': "RAFIQ-Verwaltung kontaktieren"
  },
  'تصفح دليل الخدمات': {
    'en': "Browse the service directory",
    'fr': "Consulter l’annuaire des services",
    'it': "Consulta l’elenco dei servizi",
    'de': "Dienstleistungsverzeichnis durchsuchen"
  },
  'قنوات RAFIQ الرسمية': {
    'en': "Official RAFIQ channels",
    'fr': "Chaînes officielles de RAFIQ",
    'it': "Canali ufficiali RAFIQ",
    'de': "Offizielle RAFIQ-Kanäle"
  },
  'للاستفسارات والتحديثات والتواصل المباشر.': {
    'en': "For enquiries, updates and direct contact.",
    'fr': "Pour les demandes d’information, les actualités et le contact direct.",
    'it': "Per informazioni, aggiornamenti e contatto diretto.",
    'de': "Für Anfragen, Neuigkeiten und direkten Kontakt."
  },
  'بوت Telegram': {
    'en': "Telegram bot",
    'fr': "Bot Telegram",
    'it': "Bot Telegram",
    'de': "Telegram-Bot"
  },
  'قناة Telegram': {
    'en': "Telegram channel",
    'fr': "Chaîne Telegram",
    'it': "Canale Telegram",
    'de': "Telegram-Kanal"
  },
  'قناة WhatsApp': {
    'en': "WhatsApp channel",
    'fr': "Chaîne WhatsApp",
    'it': "Canale WhatsApp",
    'de': "WhatsApp-Kanal"
  },
  'مجموعة WhatsApp الأولى': {
    'en': "WhatsApp group 1",
    'fr': "Groupe WhatsApp 1",
    'it': "Gruppo WhatsApp 1",
    'de': "WhatsApp-Gruppe 1"
  },
  'مجموعة WhatsApp الثانية': {
    'en': "WhatsApp group 2",
    'fr': "Groupe WhatsApp 2",
    'it': "Gruppo WhatsApp 2",
    'de': "WhatsApp-Gruppe 2"
  },
  'WhatsApp الإدارة': {
    'en': "Management WhatsApp",
    'fr': "WhatsApp de l’administration",
    'it': "WhatsApp dell’amministrazione",
    'de': "WhatsApp der Verwaltung"
  },
  'المراسلات الرسمية: +961 81 506 299 · تفاصيل التحويلات المالية تُعطى من الإدارة عند الحاجة.': {
    'en': "Official correspondence: +961 81 506 299 · Transfer details are provided by management when needed.",
    'fr': "Correspondance officielle : +961 81 506 299 · Les détails de transfert sont communiqués par l’administration si nécessaire.",
    'it': "Contatti ufficiali: +961 81 506 299 · I dettagli per il trasferimento vengono forniti dall’amministrazione se necessario.",
    'de': "Offizielle Korrespondenz: +961 81 506 299 · Überweisungsdaten werden bei Bedarf von der Verwaltung mitgeteilt."
  },
  'RAFIQ | رفيق — نصل بالحب والأمان لرعاية العائلة': {
    'en': "RAFIQ | Rafiq — Connecting families through care and safety",
    'fr': "RAFIQ | Rafiq — Relier les familles par le soin et la sécurité",
    'it': "RAFIQ | Rafiq — Unire le famiglie attraverso la cura e la sicurezza",
    'de': "RAFIQ | Rafiq — Familien durch Fürsorge und Sicherheit verbinden"
  },
  'RAFIQ | رفيق — دليل المراكز الطبية في لبنان': {
    'en': "RAFIQ | Rafiq — Medical centres directory in Lebanon",
    'fr': "RAFIQ | Rafiq — Annuaire des centres médicaux au Liban",
    'it': "RAFIQ | Rafiq — Elenco dei centri medici in Libano",
    'de': "RAFIQ | Rafiq — Verzeichnis medizinischer Zentren im Libanon"
  },
  'RAFIQ | رفيق — دليل الخدمات والمراكز الطبية في لبنان، والمكتبة الطبية والعلمية للبحث في الأبحاث المنشورة.': {
    'en': "RAFIQ | Rafiq — A directory of medical services and centres in Lebanon, plus a medical and scientific library for published research.",
    'fr': "RAFIQ | Rafiq — Un annuaire des services et centres médicaux au Liban, ainsi qu’une bibliothèque médicale et scientifique consacrée aux recherches publiées.",
    'it': "RAFIQ | Rafiq — Un elenco di servizi e centri medici in Libano e una biblioteca medica e scientifica dedicata alla ricerca pubblicata.",
    'de': "RAFIQ | Rafiq — Ein Verzeichnis medizinischer Dienste und Zentren im Libanon sowie eine medizinische und wissenschaftliche Bibliothek für veröffentlichte Forschung."
  },
  'اكتشف الأبحاث الطبية المنشورة عبر المكتبة الطبية والعلمية، إلى جانب دليل المراكز والخدمات الطبية من RAFIQ في لبنان.': {
    'en': "Explore published medical research through the medical and scientific library, alongside RAFIQ’s directory of medical centres and services in Lebanon.",
    'fr': "Découvrez les recherches médicales publiées dans la bibliothèque médicale et scientifique, ainsi que l’annuaire RAFIQ des centres et services médicaux au Liban.",
    'it': "Esplora la ricerca medica pubblicata nella biblioteca medica e scientifica e consulta l’elenco RAFIQ dei centri e servizi medici in Libano.",
    'de': "Entdecken Sie veröffentlichte medizinische Forschung in der medizinischen und wissenschaftlichen Bibliothek sowie das RAFIQ-Verzeichnis medizinischer Zentren und Dienste im Libanon."
  },
  'الشعار الرسمي لمنصة RAFIQ | رفيق': {
    'en': "Official RAFIQ | Rafiq platform logo",
    'fr': "Logo officiel de la plateforme RAFIQ | Rafiq",
    'it': "Logo ufficiale della piattaforma RAFIQ | Rafiq",
    'de': "Offizielles Logo der Plattform RAFIQ | Rafiq"
  },
  'دليل المراكز الطبية المعتمدة وخدماتها، مع معلومات واضحة وتواصل مباشر مع الجهة المقدمة للخدمة.': {
    'en': "A directory of approved medical centres and their services, with clear information and direct contact with each provider.",
    'fr': "Un annuaire des centres médicaux agréés et de leurs services, avec des informations claires et un contact direct avec chaque prestataire.",
    'it': "Un elenco dei centri medici approvati e dei relativi servizi, con informazioni chiare e contatto diretto con il fornitore.",
    'de': "Ein Verzeichnis zugelassener medizinischer Zentren und ihrer Leistungen mit klaren Informationen und direktem Kontakt zum Anbieter."
  }

  };


  // Translation coverage for the restored homepage and live directory content.
  Object.assign(extraTranslations, {
  "بوابة المؤسسات المتعاقدة": {
    "en": "Contracted institutions portal",
    "fr": "Portail des établissements partenaires sous contrat",
    "it": "Portale degli enti convenzionati",
    "de": "Portal für vertraglich gebundene Einrichtungen",
    "es": "Portal de instituciones asociadas"
  },
  "🏥 دليل المستشفيات": {
    "en": "🏥 Hospital directory",
    "fr": "🏥 Annuaire des hôpitaux",
    "it": "🏥 Elenco degli ospedali",
    "de": "🏥 Krankenhausverzeichnis",
    "es": "🏥 Directorio de hospitales"
  },
  "💊 دليل الأدوية والصيدليات": {
    "en": "💊 Medicines and pharmacies directory",
    "fr": "💊 Annuaire des médicaments et pharmacies",
    "it": "💊 Elenco di farmaci e farmacie",
    "de": "💊 Verzeichnis für Medikamente und Apotheken",
    "es": "💊 Directorio de medicamentos y farmacias"
  },
  "🗺️ خريطة لبنان التفاعلية": {
    "en": "🗺️ Interactive map of Lebanon",
    "fr": "🗺️ Carte interactive du Liban",
    "it": "🗺️ Mappa interattiva del Libano",
    "de": "🗺️ Interaktive Karte des Libanon",
    "es": "🗺️ Mapa interactivo del Líbano"
  },
  "👵 رعاية كبار السن والعائلة": {
    "en": "👵 Elderly and family care",
    "fr": "👵 Accompagnement des personnes âgées et des familles",
    "it": "👵 Assistenza agli anziani e alle famiglie",
    "de": "👵 Senioren- und Familienpflege",
    "es": "👵 Atención a personas mayores y familias"
  },
  "📚 المكتبة الطبية والعلمية": {
    "en": "📚 Medical and scientific library",
    "fr": "📚 Bibliothèque médicale et scientifique",
    "it": "📚 Biblioteca medica e scientifica",
    "de": "📚 Medizinische und wissenschaftliche Bibliothek",
    "es": "📚 Biblioteca médica y científica"
  },
  "🛡️ مساعد سلامة الغذاء والحساسية": {
    "en": "🛡️ Food safety and allergy assistant",
    "fr": "🛡️ Assistant en sécurité alimentaire et allergies",
    "it": "🛡️ Assistente per la sicurezza alimentare e le allergie",
    "de": "🛡️ Assistent für Lebensmittelsicherheit und Allergien",
    "es": "🛡️ Asistente de seguridad alimentaria y alergias"
  },
  "🥗 التغذية الصحية وحساب السعرات": {
    "en": "🥗 Healthy nutrition and calorie tracking",
    "fr": "🥗 Nutrition saine et suivi des calories",
    "it": "🥗 Alimentazione sana e conteggio delle calorie",
    "de": "🥗 Gesunde Ernährung und Kalorienberechnung",
    "es": "🥗 Nutrición saludable y cálculo de calorías"
  },
  "📰 أخبار ومقالات RAFIQ": {
    "en": "📰 RAFIQ news and articles",
    "fr": "📰 Actualités et articles de RAFIQ",
    "it": "📰 Notizie e articoli RAFIQ",
    "de": "📰 RAFIQ-Nachrichten und Artikel",
    "es": "📰 Noticias y artículos de RAFIQ"
  },
  "📲 تثبيت تطبيق رفيق": {
    "en": "📲 Install the RAFIQ app",
    "fr": "📲 Installer l’application RAFIQ",
    "it": "📲 Installa l’app RAFIQ",
    "de": "📲 RAFIQ-App installieren",
    "es": "📲 Instalar la aplicación RAFIQ"
  },
  "🗺️ استكشف خريطة لبنان": {
    "en": "🗺️ Explore the map of Lebanon",
    "fr": "🗺️ Explorer la carte du Liban",
    "it": "🗺️ Esplora la mappa del Libano",
    "de": "🗺️ Karte des Libanon erkunden",
    "es": "🗺️ Explorar el mapa del Líbano"
  },
  "يعرّفك بالمستشفيات، والمختبرات، ومراكز الأشعة والتصوير، والعلاج الفيزيائي، وموردي المعدات الطبية. لكل فئة صفحة مستقلة؛ وتُضاف بيانات الجهات والإعلانات بعد التحقق وموافقة الإدارة.": {
    "en": "Discover hospitals, laboratories, radiology and imaging centres, physiotherapy centres, and medical-equipment suppliers. Each category has its own page; provider details and advertisements are added only after verification and administrative approval.",
    "fr": "Découvrez les hôpitaux, laboratoires, centres de radiologie et d’imagerie, centres de physiothérapie et fournisseurs d’équipements médicaux. Chaque catégorie dispose de sa propre page ; les informations des prestataires et les annonces ne sont ajoutées qu’après vérification et approbation de l’administration.",
    "it": "Scopri ospedali, laboratori, centri di radiologia e diagnostica per immagini, centri di fisioterapia e fornitori di apparecchiature mediche. Ogni categoria ha una pagina dedicata; i dati degli enti e gli annunci vengono aggiunti solo dopo verifica e approvazione amministrativa.",
    "de": "Entdecken Sie Krankenhäuser, Labore, Radiologie- und Bildgebungszentren, Physiotherapiezentren sowie Anbieter medizinischer Geräte. Jede Kategorie hat eine eigene Seite; Angaben zu Anbietern und Anzeigen werden erst nach Prüfung und Freigabe durch die Verwaltung veröffentlicht.",
    "es": "Conoce hospitales, laboratorios, centros de radiología e imagen médica, centros de fisioterapia y proveedores de equipos médicos. Cada categoría tiene su propia página; los datos de las entidades y los anuncios se incorporan únicamente tras su verificación y aprobación administrativa."
  },
  "💊 خدمة معلوماتية جديدة قيد الإطلاق": {
    "en": "💊 New information service launching soon",
    "fr": "💊 Nouveau service d’information bientôt disponible",
    "it": "💊 Nuovo servizio informativo in arrivo",
    "de": "💊 Neuer Informationsdienst startet in Kürze",
    "es": "💊 Nuevo servicio informativo próximamente"
  },
  "🔎 افتح دليل الأدوية والصيدليات": {
    "en": "🔎 Open the medicines and pharmacies directory",
    "fr": "🔎 Ouvrir l’annuaire des médicaments et pharmacies",
    "it": "🔎 Apri l’elenco di farmaci e farmacie",
    "de": "🔎 Verzeichnis für Medikamente und Apotheken öffnen",
    "es": "🔎 Abrir el directorio de medicamentos y farmacias"
  },
  "🔬 مساحة المعرفة والبحث الطبي في RAFIQ": {
    "en": "🔬 RAFIQ medical knowledge and research",
    "fr": "🔬 Espace de connaissances et de recherche médicale RAFIQ",
    "it": "🔬 Spazio RAFIQ per la conoscenza e la ricerca medica",
    "de": "🔬 RAFIQ-Bereich für medizinisches Wissen und Forschung",
    "es": "🔬 Espacio de conocimiento e investigación médica de RAFIQ"
  },
  "🚶 الحركة والنشاط المجتمعي": {
    "en": "🚶 Movement and community activity",
    "fr": "🚶 Activité physique et activité communautaire",
    "it": "🚶 Movimento e attività comunitaria",
    "de": "🚶 Bewegung und gemeinschaftliche Aktivität",
    "es": "🚶 Movimiento y actividad comunitaria"
  },
  "عضوية رفيق العائلية السنوية": {
    "en": "RAFIQ annual family membership",
    "fr": "Adhésion familiale annuelle RAFIQ",
    "it": "Adesione familiare annuale RAFIQ",
    "de": "RAFIQ-Jahresmitgliedschaft für Familien",
    "es": "Membresía familiar anual RAFIQ"
  },
  "صورة تعريفية للبطاقة فقط. رقم العضوية والتواريخ ورمز QR الظاهرة داخل الصورة عناصر توضيحية، ولا تمثل عضوية نشطة أو رمزاً صالحاً للتحقق أو الاسترداد.": {
    "en": "Illustrative card image only. The membership number, dates, and QR code shown are examples; they do not represent an active membership or a valid verification or redemption code.",
    "fr": "Image illustrative de la carte uniquement. Le numéro d’adhésion, les dates et le code QR affichés sont fictifs ; ils ne représentent ni une adhésion active ni un code valide de vérification ou d’utilisation.",
    "it": "Immagine della tessera a solo scopo illustrativo. Il numero di iscrizione, le date e il codice QR mostrati sono esempi e non rappresentano un’adesione attiva né un codice valido per verifica o riscatto.",
    "de": "Nur eine illustrative Kartenabbildung. Mitgliedsnummer, Daten und QR-Code sind Beispiele und stellen weder eine aktive Mitgliedschaft noch einen gültigen Prüf- oder Einlösecode dar.",
    "es": "Imagen ilustrativa de la tarjeta. El número de miembro, las fechas y el código QR son ejemplos; no representan una membresía activa ni un código válido de verificación o canje."
  },
  "تشمل بطاقة RAFIQ FAMILY PASS جميع أفراد الأسرة دون حدّ عددي، وتستمر المزايا حتى انتهاء الاشتراك السنوي، وفق الشروط المعتمدة لدى كل مركز شريك.": {
    "en": "RAFIQ FAMILY PASS covers all family members with no numerical limit. Benefits continue until the annual subscription expires, subject to the terms approved by each partner centre.",
    "fr": "La carte RAFIQ FAMILY PASS couvre tous les membres de la famille sans limite de nombre. Les avantages restent valables jusqu’à l’expiration de l’abonnement annuel, selon les conditions approuvées par chaque centre partenaire.",
    "it": "La RAFIQ FAMILY PASS include tutti i membri della famiglia senza limiti numerici. I vantaggi restano validi fino alla scadenza dell’abbonamento annuale, secondo le condizioni approvate da ciascun centro partner.",
    "de": "Der RAFIQ FAMILY PASS gilt für alle Familienmitglieder ohne zahlenmäßige Begrenzung. Die Vorteile gelten bis zum Ablauf des Jahresabonnements gemäß den von jedem Partnerzentrum genehmigten Bedingungen.",
    "es": "RAFIQ FAMILY PASS incluye a todos los miembros de la familia sin límite numérico. Los beneficios se mantienen hasta el vencimiento de la suscripción anual, conforme a las condiciones aprobadas por cada centro asociado."
  },
  "استعراض خدمات RAFIQ": {
    "en": "Explore RAFIQ services",
    "fr": "Découvrir les services RAFIQ",
    "it": "Esplora i servizi RAFIQ",
    "de": "RAFIQ-Dienste ansehen",
    "es": "Explorar los servicios de RAFIQ"
  },
  "تفاصيل العضوية": {
    "en": "Membership details",
    "fr": "Détails de l’adhésion",
    "it": "Dettagli dell’adesione",
    "de": "Mitgliedschaftsdetails",
    "es": "Detalles de la membresía"
  },
  "عرض تعريفي فقط؛ لا توجد بيانات عضو أو QR فعلي في هذه الصفحة.": {
    "en": "Informational display only; this page contains no member record or active QR code.",
    "fr": "Présentation informative uniquement ; cette page ne contient aucune fiche de membre ni code QR actif.",
    "it": "Solo a scopo informativo; questa pagina non contiene dati di un membro né un codice QR attivo.",
    "de": "Nur zur Information; diese Seite enthält weder Mitgliederdaten noch einen aktiven QR-Code.",
    "es": "Solo con fines informativos; esta página no contiene datos de miembros ni un código QR activo."
  },
  "📚 المعرفة الطبية والعلمية في RAFIQ": {
    "en": "📚 Medical and scientific knowledge at RAFIQ",
    "fr": "📚 Connaissances médicales et scientifiques chez RAFIQ",
    "it": "📚 Conoscenza medica e scientifica in RAFIQ",
    "de": "📚 Medizinisches und wissenschaftliches Wissen bei RAFIQ",
    "es": "📚 Conocimiento médico y científico en RAFIQ"
  },
  "🩻 التصوير الطبي": {
    "en": "🩻 Medical imaging",
    "fr": "🩻 Imagerie médicale",
    "it": "🩻 Diagnostica per immagini",
    "de": "🩻 Medizinische Bildgebung",
    "es": "🩻 Diagnóstico por imagen"
  },
  "🥗 العناية بالتغذية اليومية في RAFIQ": {
    "en": "🥗 Daily nutrition support at RAFIQ",
    "fr": "🥗 Accompagnement nutritionnel quotidien chez RAFIQ",
    "it": "🥗 Supporto nutrizionale quotidiano in RAFIQ",
    "de": "🥗 Tägliche Ernährungsbegleitung bei RAFIQ",
    "es": "🥗 Atención a la nutrición diaria en RAFIQ"
  },
  "المراكز المتعاقدة والمعتمدة": {
    "en": "Contracted and approved centres",
    "fr": "Centres sous contrat et agréés",
    "it": "Centri convenzionati e approvati",
    "de": "Vertraglich gebundene und freigegebene Zentren",
    "es": "Centros asociados y aprobados"
  },
  "لا يظهر هنا إلا المركز الذي يحمل حالة تعاقد نشطة وحالة نشر معتمدة من إدارة RAFIQ.": {
    "en": "Only centres with an active contract and publication approval from RAFIQ administration appear here.",
    "fr": "Seuls les centres ayant un contrat actif et une autorisation de publication de l’administration RAFIQ apparaissent ici.",
    "it": "Qui compaiono solo i centri con un contratto attivo e l’approvazione alla pubblicazione da parte dell’amministrazione RAFIQ.",
    "de": "Hier erscheinen nur Zentren mit aktivem Vertrag und Veröffentlichungsfreigabe durch die RAFIQ-Verwaltung.",
    "es": "Aquí solo aparecen los centros con contrato activo y autorización de publicación de la administración de RAFIQ."
  },
  "جارٍ تحميل المراكز المعتمدة…": {
    "en": "Loading approved centres…",
    "fr": "Chargement des centres agréés…",
    "it": "Caricamento dei centri approvati…",
    "de": "Freigegebene Zentren werden geladen…",
    "es": "Cargando los centros aprobados…"
  },
  "جارٍ تحميل العروض المعتمدة…": {
    "en": "Loading approved offers…",
    "fr": "Chargement des offres approuvées…",
    "it": "Caricamento delle offerte approvate…",
    "de": "Freigegebene Angebote werden geladen…",
    "es": "Cargando las ofertas aprobadas…"
  },
  "لا توجد مراكز متعاقدة ومعتمدة للنشر حالياً.": {
    "en": "There are currently no contracted centres approved for publication.",
    "fr": "Aucun centre sous contrat n’est actuellement approuvé pour publication.",
    "it": "Al momento non ci sono centri convenzionati approvati per la pubblicazione.",
    "de": "Derzeit gibt es keine vertraglich gebundenen Zentren mit Veröffentlichungsfreigabe.",
    "es": "Actualmente no hay centros asociados aprobados para su publicación."
  },
  "لا توجد عروض معتمدة وسارية حالياً.": {
    "en": "There are currently no approved active offers.",
    "fr": "Aucune offre approuvée et en cours n’est disponible actuellement.",
    "it": "Al momento non ci sono offerte approvate e attive.",
    "de": "Derzeit sind keine freigegebenen und gültigen Angebote verfügbar.",
    "es": "Actualmente no hay ofertas aprobadas y vigentes."
  },
  "معتمد · عقد نشط": {
    "en": "Approved · Active contract",
    "fr": "Agréé · Contrat actif",
    "it": "Approvato · Contratto attivo",
    "de": "Freigegeben · Aktiver Vertrag",
    "es": "Aprobado · Contrato activo"
  },
  "مختبر طبي": {
    "en": "Medical laboratory",
    "fr": "Laboratoire médical",
    "it": "Laboratorio medico",
    "de": "Medizinisches Labor",
    "es": "Laboratorio médico"
  },
  "تصوير طبي / أشعة": {
    "en": "Medical imaging / radiology",
    "fr": "Imagerie médicale / radiologie",
    "it": "Diagnostica per immagini / radiologia",
    "de": "Medizinische Bildgebung / Radiologie",
    "es": "Diagnóstico por imagen / radiología"
  },
  "علاج فيزيائي": {
    "en": "Physiotherapy",
    "fr": "Kinésithérapie",
    "it": "Fisioterapia",
    "de": "Physiotherapie",
    "es": "Fisioterapia"
  },
  "معدات طبية": {
    "en": "Medical equipment",
    "fr": "Équipements médicaux",
    "it": "Apparecchiature mediche",
    "de": "Medizinische Geräte",
    "es": "Equipos médicos"
  },
  "المنطقة: ": {
    "en": "Region: ",
    "fr": "Région : ",
    "it": "Regione: ",
    "de": "Region: ",
    "es": "Región: "
  },
  "العنوان: ": {
    "en": "Address: ",
    "fr": "Adresse : ",
    "it": "Indirizzo: ",
    "de": "Adresse: ",
    "es": "Dirección: "
  },
  "عرض الموقع": {
    "en": "View location",
    "fr": "Voir l’emplacement",
    "it": "Visualizza posizione",
    "de": "Standort anzeigen",
    "es": "Ver ubicación"
  },
  "الموقع الإلكتروني للمركز": {
    "en": "Centre website",
    "fr": "Site web du centre",
    "it": "Sito web del centro",
    "de": "Website des Zentrums",
    "es": "Sitio web del centro"
  }
});


  // Partner portal translations for all supported non-Arabic locales.
  Object.assign(extraTranslations, {
  "بوابة المؤسسة المعتمدة | RAFIQ": {
    "en": "Approved institution portal | RAFIQ",
    "fr": "Portail de l’établissement agréé | RAFIQ",
    "it": "Portale dell’ente approvato | RAFIQ",
    "de": "Portal der zugelassenen Einrichtung | RAFIQ",
    "es": "Portal de la institución aprobada | RAFIQ"
  },
  "بوابة المؤسسة المتعاقدة": {
    "en": "Contracted institution portal",
    "fr": "Portail de l’établissement partenaire",
    "it": "Portale dell’ente convenzionato",
    "de": "Portal der Vertragseinrichtung",
    "es": "Portal de la institución asociada"
  },
  "سجّل الدخول بحساب المؤسسة المعتمد. لا يمكن لحساب مؤسسة الاطلاع على بيانات مؤسسة أخرى.": {
    "en": "Sign in with your approved institution account. An institution account cannot view another institution’s data.",
    "fr": "Connectez-vous avec le compte agréé de votre établissement. Un établissement ne peut pas consulter les données d’un autre.",
    "it": "Accedi con l’account approvato della tua struttura. Un ente non può visualizzare i dati di un altro ente.",
    "de": "Melden Sie sich mit dem freigegebenen Einrichtungskonto an. Eine Einrichtung kann nicht auf Daten einer anderen Einrichtung zugreifen.",
    "es": "Inicia sesión con la cuenta aprobada de tu institución. Una institución no puede consultar los datos de otra."
  },
  "البريد الإلكتروني": {
    "en": "Email address",
    "fr": "Adresse e-mail",
    "it": "Indirizzo e-mail",
    "de": "E-Mail-Adresse",
    "es": "Correo electrónico"
  },
  "كلمة المرور": {
    "en": "Password",
    "fr": "Mot de passe",
    "it": "Password",
    "de": "Passwort",
    "es": "Contraseña"
  },
  "دخول": {
    "en": "Sign in",
    "fr": "Connexion",
    "it": "Accedi",
    "de": "Anmelden",
    "es": "Iniciar sesión"
  },
  "دخول مدير RAFIQ والإشراف عبر Google": {
    "en": "RAFIQ manager sign-in and supervision via Google",
    "fr": "Connexion et supervision du responsable RAFIQ via Google",
    "it": "Accesso e supervisione del responsabile RAFIQ tramite Google",
    "de": "RAFIQ-Manageranmeldung und Aufsicht über Google",
    "es": "Acceso y supervisión del administrador de RAFIQ mediante Google"
  },
  "⬇️ تثبيت بوابة المدير": {
    "en": "⬇️ Install manager portal",
    "fr": "⬇️ Installer le portail du responsable",
    "it": "⬇️ Installa il portale del responsabile",
    "de": "⬇️ Managerportal installieren",
    "es": "⬇️ Instalar el portal del administrador"
  },
  "منصة RAFIQ": {
    "en": "RAFIQ platform",
    "fr": "Plateforme RAFIQ",
    "it": "Piattaforma RAFIQ",
    "de": "RAFIQ-Plattform",
    "es": "Plataforma RAFIQ"
  },
  "إنشاء حساب الموظف": {
    "en": "Create employee account",
    "fr": "Créer un compte employé",
    "it": "Crea account dipendente",
    "de": "Mitarbeiterkonto erstellen",
    "es": "Crear cuenta de empleado"
  },
  "أدخل البريد الإلكتروني الذي قدمته إدارة المؤسسة وكلمة مرور تختارها. إنشاء الحساب لا يمنح صلاحية الدخول تلقائياً؛ يجب أن تربط إدارة RAFIQ الحساب بالمؤسسة بعد التحقق من الطلب.": {
    "en": "Enter the email address provided by your institution’s management and choose a password. Creating an account does not grant access automatically; RAFIQ management must link it to the institution after reviewing the request.",
    "fr": "Saisissez l’adresse e-mail fournie par la direction de votre établissement et choisissez un mot de passe. La création du compte n’accorde pas automatiquement l’accès ; l’administration RAFIQ doit associer le compte à l’établissement après examen de la demande.",
    "it": "Inserisci l’indirizzo e-mail fornito dalla direzione della struttura e scegli una password. La creazione dell’account non concede automaticamente l’accesso: l’amministrazione RAFIQ deve collegarlo alla struttura dopo aver verificato la richiesta.",
    "de": "Geben Sie die von der Einrichtungsleitung mitgeteilte E-Mail-Adresse ein und wählen Sie ein Passwort. Die Kontoerstellung gewährt nicht automatisch Zugriff; die RAFIQ-Verwaltung muss das Konto nach Prüfung der Anfrage mit der Einrichtung verknüpfen.",
    "es": "Introduce el correo electrónico facilitado por la dirección de tu institución y elige una contraseña. Crear la cuenta no concede acceso automáticamente; la administración de RAFIQ debe vincularla a la institución después de revisar la solicitud."
  },
  "إنشاء كلمة مرور (8 أحرف على الأقل)": {
    "en": "Create a password (at least 8 characters)",
    "fr": "Créer un mot de passe (8 caractères minimum)",
    "it": "Crea una password (almeno 8 caratteri)",
    "de": "Passwort erstellen (mindestens 8 Zeichen)",
    "es": "Crear contraseña (mínimo 8 caracteres)"
  },
  "إشراف مدير RAFIQ على المراكز": {
    "en": "RAFIQ manager centre oversight",
    "fr": "Supervision des centres par le responsable RAFIQ",
    "it": "Supervisione dei centri da parte del responsabile RAFIQ",
    "de": "Aufsicht des RAFIQ-Managers über Zentren",
    "es": "Supervisión de centros por el administrador de RAFIQ"
  },
  "وضع إشرافي للمدير المعتمد عبر Google. عرض شامل للاتفاقات والإحالات والتسويات؛ لا يسمح بتعديل بيانات المراكز أو تنفيذ معاملات نيابة عنها.": {
    "en": "Supervisory access for the Google-authorized manager. View agreements, referrals and settlements; this mode does not allow centre data to be edited or transactions to be performed on their behalf.",
    "fr": "Accès de supervision réservé au responsable autorisé via Google. Consultez les accords, orientations et règlements ; ce mode ne permet ni de modifier les données des centres ni d’effectuer des transactions en leur nom.",
    "it": "Accesso di supervisione per il responsabile autorizzato tramite Google. Consente di visualizzare accordi, referral e liquidazioni, ma non di modificare i dati dei centri o eseguire operazioni per loro conto.",
    "de": "Aufsichtszugriff für den über Google autorisierten Manager. Vereinbarungen, Überweisungen und Abrechnungen können eingesehen, aber keine Zentrumsdaten geändert oder Transaktionen im Namen der Zentren ausgeführt werden.",
    "es": "Acceso de supervisión para el administrador autorizado mediante Google. Permite consultar acuerdos, derivaciones y liquidaciones, pero no modificar datos de centros ni realizar operaciones en su nombre."
  },
  "العودة إلى لوحة المدير": {
    "en": "Return to manager dashboard",
    "fr": "Retour au tableau de bord du responsable",
    "it": "Torna alla dashboard del responsabile",
    "de": "Zurück zum Manager-Dashboard",
    "es": "Volver al panel del administrador"
  },
  "تحديث البيانات": {
    "en": "Refresh data",
    "fr": "Actualiser les données",
    "it": "Aggiorna i dati",
    "de": "Daten aktualisieren",
    "es": "Actualizar datos"
  },
  "خروج المدير": {
    "en": "Manager sign out",
    "fr": "Déconnexion du responsable",
    "it": "Esci dall’account responsabile",
    "de": "Manager abmelden",
    "es": "Cerrar sesión del administrador"
  },
  "المركز": {
    "en": "Centre",
    "fr": "Centre",
    "it": "Centro",
    "de": "Zentrum",
    "es": "Centro"
  },
  "الاختصاص والمنطقة": {
    "en": "Specialty and region",
    "fr": "Spécialité et région",
    "it": "Specialità e regione",
    "de": "Fachgebiet und Region",
    "es": "Especialidad y región"
  },
  "حالة التعاقد": {
    "en": "Contract status",
    "fr": "Statut du contrat",
    "it": "Stato del contratto",
    "de": "Vertragsstatus",
    "es": "Estado del contrato"
  },
  "العروض النشطة": {
    "en": "Active offers",
    "fr": "Offres actives",
    "it": "Offerte attive",
    "de": "Aktive Angebote",
    "es": "Ofertas activas"
  },
  "الإحالات": {
    "en": "Referrals",
    "fr": "Orientations",
    "it": "Referral",
    "de": "Überweisungen",
    "es": "Derivaciones"
  },
  "المعاملات": {
    "en": "Transactions",
    "fr": "Transactions",
    "it": "Transazioni",
    "de": "Transaktionen",
    "es": "Transacciones"
  },
  "إجمالي حصة RAFIQ": {
    "en": "Total RAFIQ share",
    "fr": "Part totale de RAFIQ",
    "it": "Quota totale RAFIQ",
    "de": "Gesamtanteil von RAFIQ",
    "es": "Participación total de RAFIQ"
  },
  "بوابة المؤسسة": {
    "en": "Institution portal",
    "fr": "Portail de l’établissement",
    "it": "Portale dell’ente",
    "de": "Einrichtungsportal",
    "es": "Portal de la institución"
  },
  "تحديث": {
    "en": "Refresh",
    "fr": "Actualiser",
    "it": "Aggiorna",
    "de": "Aktualisieren",
    "es": "Actualizar"
  },
  "خروج": {
    "en": "Sign out",
    "fr": "Déconnexion",
    "it": "Esci",
    "de": "Abmelden",
    "es": "Cerrar sesión"
  },
  "استخدم كاميرا الهاتف لمسح رمز QR الذي أصدرته إدارة RAFIQ. تأكد من ظهور اسم مؤسستك قبل تأكيد المعاملة.": {
    "en": "Use your phone camera to scan the QR code issued by RAFIQ management. Confirm that your institution’s name appears before completing the transaction.",
    "fr": "Utilisez l’appareil photo de votre téléphone pour scanner le QR code émis par l’administration RAFIQ. Vérifiez que le nom de votre établissement apparaît avant de confirmer la transaction.",
    "it": "Usa la fotocamera del telefono per scansionare il codice QR emesso dall’amministrazione RAFIQ. Verifica che compaia il nome della tua struttura prima di confermare la transazione.",
    "de": "Scannen Sie mit der Handykamera den von der RAFIQ-Verwaltung ausgestellten QR-Code. Prüfen Sie vor Abschluss der Transaktion, ob der Name Ihrer Einrichtung angezeigt wird.",
    "es": "Usa la cámara del teléfono para escanear el código QR emitido por la administración de RAFIQ. Comprueba que aparezca el nombre de tu institución antes de confirmar la transacción."
  },
  "قراءة QR الخاص بإحالة العميل": {
    "en": "Scan the customer referral QR",
    "fr": "Scanner le QR de référence du client",
    "it": "Scansiona il QR di referral del cliente",
    "de": "Kunden-Überweisungs-QR scannen",
    "es": "Leer el QR de derivación del cliente"
  },
  "امسح الرمز الذي أصدرته إدارة RAFIQ. ستظهر بيانات الخدمة والخصم المعتمد للقراءة فقط؛ لا يستطيع المركز تغييرها.": {
    "en": "Scan the code issued by RAFIQ management. The service and approved discount details will appear in read-only mode; the centre cannot change them.",
    "fr": "Scannez le code émis par l’administration RAFIQ. Les détails du service et de la réduction approuvée s’affichent en lecture seule ; le centre ne peut pas les modifier.",
    "it": "Scansiona il codice emesso dall’amministrazione RAFIQ. I dettagli del servizio e dello sconto approvato saranno mostrati in sola lettura; il centro non può modificarli.",
    "de": "Scannen Sie den von der RAFIQ-Verwaltung ausgestellten Code. Die Angaben zu Leistung und genehmigtem Rabatt werden schreibgeschützt angezeigt; das Zentrum kann sie nicht ändern.",
    "es": "Escanea el código emitido por la administración de RAFIQ. Los datos del servicio y del descuento aprobado aparecerán en modo de solo lectura; el centro no puede modificarlos."
  },
  "📷 تشغيل كاميرا QR": {
    "en": "📷 Start QR camera",
    "fr": "📷 Activer la caméra QR",
    "it": "📷 Avvia fotocamera QR",
    "de": "📷 QR-Kamera starten",
    "es": "📷 Activar cámara QR"
  },
  "إيقاف الكاميرا": {
    "en": "Stop camera",
    "fr": "Arrêter la caméra",
    "it": "Ferma la fotocamera",
    "de": "Kamera stoppen",
    "es": "Detener cámara"
  },
  "يمكن أيضاً فتح رابط QR أو إدخال الرمز يدوياً.": {
    "en": "You can also open a QR link or enter the code manually.",
    "fr": "Vous pouvez également ouvrir un lien QR ou saisir le code manuellement.",
    "it": "Puoi anche aprire un link QR o inserire il codice manualmente.",
    "de": "Sie können auch einen QR-Link öffnen oder den Code manuell eingeben.",
    "es": "También puedes abrir un enlace QR o introducir el código manualmente."
  },
  "رمز الإحالة": {
    "en": "Referral code",
    "fr": "Code de référence",
    "it": "Codice referral",
    "de": "Überweisungscode",
    "es": "Código de derivación"
  },
  "عرض تفاصيل الإحالة": {
    "en": "View referral details",
    "fr": "Afficher les détails de la référence",
    "it": "Visualizza i dettagli del referral",
    "de": "Überweisungsdetails anzeigen",
    "es": "Ver detalles de la derivación"
  },
  "قيمة الخدمة الفعلية قبل الخصم": {
    "en": "Actual service value before discount",
    "fr": "Valeur réelle du service avant réduction",
    "it": "Valore effettivo del servizio prima dello sconto",
    "de": "Tatsächlicher Leistungswert vor Rabatt",
    "es": "Valor real del servicio antes del descuento"
  },
  "يحسب النظام خصم المريض وحصة RAFIQ تلقائياً حسب الاتفاق المعتمد. لا يمكن تعديل نسب الخصم من هذه الصفحة.": {
    "en": "The system calculates the patient discount and RAFIQ share automatically according to the approved agreement. Discount rates cannot be changed on this page.",
    "fr": "Le système calcule automatiquement la réduction du patient et la part de RAFIQ selon l’accord approuvé. Les taux de réduction ne peuvent pas être modifiés sur cette page.",
    "it": "Il sistema calcola automaticamente lo sconto del paziente e la quota RAFIQ in base all’accordo approvato. Le percentuali di sconto non possono essere modificate da questa pagina.",
    "de": "Das System berechnet den Patientenrabatt und den RAFIQ-Anteil automatisch gemäß der genehmigten Vereinbarung. Rabattsätze können auf dieser Seite nicht geändert werden.",
    "es": "El sistema calcula automáticamente el descuento del paciente y la participación de RAFIQ según el acuerdo aprobado. Los porcentajes de descuento no se pueden modificar en esta página."
  },
  "تأكيد إتمام المعاملة": {
    "en": "Confirm transaction completion",
    "fr": "Confirmer la réalisation de la transaction",
    "it": "Conferma il completamento della transazione",
    "de": "Transaktionsabschluss bestätigen",
    "es": "Confirmar la finalización de la transacción"
  },
  "الاتفاقات والأسعار المعتمدة": {
    "en": "Approved agreements and prices",
    "fr": "Accords et tarifs approuvés",
    "it": "Accordi e prezzi approvati",
    "de": "Genehmigte Vereinbarungen und Preise",
    "es": "Acuerdos y precios aprobados"
  },
  "العرض": {
    "en": "Offer",
    "fr": "Offre",
    "it": "Offerta",
    "de": "Angebot",
    "es": "Oferta"
  },
  "الخصم الإجمالي المتفق عليه من المركز": {
    "en": "Total discount agreed with the centre",
    "fr": "Réduction totale convenue avec le centre",
    "it": "Sconto totale concordato con il centro",
    "de": "Mit dem Zentrum vereinbarter Gesamtrabatt",
    "es": "Descuento total acordado con el centro"
  },
  "خصم المريض عبر RAFIQ": {
    "en": "Patient discount through RAFIQ",
    "fr": "Réduction du patient via RAFIQ",
    "it": "Sconto per il paziente tramite RAFIQ",
    "de": "Patientenrabatt über RAFIQ",
    "es": "Descuento del paciente a través de RAFIQ"
  },
  "حصة RAFIQ من الاتفاق": {
    "en": "RAFIQ share under the agreement",
    "fr": "Part de RAFIQ selon l’accord",
    "it": "Quota RAFIQ prevista dall’accordo",
    "de": "RAFIQ-Anteil gemäß Vereinbarung",
    "es": "Participación de RAFIQ según el acuerdo"
  },
  "قائمة الأسعار": {
    "en": "Price list",
    "fr": "Liste des prix",
    "it": "Listino prezzi",
    "de": "Preisliste",
    "es": "Lista de precios"
  },
  "ملخص الإحالات والأكواد": {
    "en": "Referral and code summary",
    "fr": "Résumé des références et des codes",
    "it": "Riepilogo referral e codici",
    "de": "Übersicht über Überweisungen und Codes",
    "es": "Resumen de derivaciones y códigos"
  },
  "مرجع الحالة": {
    "en": "Case reference",
    "fr": "Référence du dossier",
    "it": "Riferimento pratica",
    "de": "Fallreferenz",
    "es": "Referencia del caso"
  },
  "حالة الإحالة": {
    "en": "Referral status",
    "fr": "Statut de la référence",
    "it": "Stato del referral",
    "de": "Überweisungsstatus",
    "es": "Estado de la derivación"
  },
  "حالة الكود": {
    "en": "Code status",
    "fr": "Statut du code",
    "it": "Stato del codice",
    "de": "Code-Status",
    "es": "Estado del código"
  },
  "تاريخ الإصدار": {
    "en": "Issue date",
    "fr": "Date d’émission",
    "it": "Data di emissione",
    "de": "Ausstellungsdatum",
    "es": "Fecha de emisión"
  },
  "المعاملات المكتملة": {
    "en": "Completed transactions",
    "fr": "Transactions terminées",
    "it": "Transazioni completate",
    "de": "Abgeschlossene Transaktionen",
    "es": "Transacciones completadas"
  },
  "التاريخ": {
    "en": "Date",
    "fr": "Date",
    "it": "Data",
    "de": "Datum",
    "es": "Fecha"
  },
  "قيمة الخدمة": {
    "en": "Service value",
    "fr": "Valeur du service",
    "it": "Valore del servizio",
    "de": "Leistungswert",
    "es": "Valor del servicio"
  },
  "خصم العميل": {
    "en": "Customer discount",
    "fr": "Réduction du client",
    "it": "Sconto cliente",
    "de": "Kundenrabatt",
    "es": "Descuento del cliente"
  },
  "المستحق لـ RAFIQ": {
    "en": "Due to RAFIQ",
    "fr": "Montant dû à RAFIQ",
    "it": "Dovuto a RAFIQ",
    "de": "An RAFIQ fällig",
    "es": "Importe pendiente para RAFIQ"
  },
  "صافي المركز بعد التسوية": {
    "en": "Centre net after settlement",
    "fr": "Net du centre après règlement",
    "it": "Netto del centro dopo il saldo",
    "de": "Nettobetrag des Zentrums nach Abrechnung",
    "es": "Neto del centro tras la liquidación"
  },
  "إشعارات RAFIQ": {
    "en": "RAFIQ notifications",
    "fr": "Notifications RAFIQ",
    "it": "Notifiche RAFIQ",
    "de": "RAFIQ-Benachrichtigungen",
    "es": "Notificaciones de RAFIQ"
  },
  "لا توجد إشعارات جديدة.": {
    "en": "There are no new notifications.",
    "fr": "Aucune nouvelle notification.",
    "it": "Non ci sono nuove notifiche.",
    "de": "Es gibt keine neuen Benachrichtigungen.",
    "es": "No hay notificaciones nuevas."
  },
  "الكشوف اليومية — 16:00 بتوقيت لبنان": {
    "en": "Daily statements — 16:00 Lebanon time",
    "fr": "Relevés quotidiens — 16 h, heure du Liban",
    "it": "Rendiconti giornalieri — 16:00 ora del Libano",
    "de": "Tagesabrechnungen — 16:00 Uhr libanesischer Zeit",
    "es": "Extractos diarios — 16:00, hora del Líbano"
  },
  "تعرض هذه الكشوف العمليات من إقفال الساعة 16:00 في اليوم السابق حتى إقفال الساعة 16:00 في التاريخ الموضح. إذا كان عقد مؤسستكم أسبوعياً فلن تظهر كشوف يومية مستحقة.": {
    "en": "These statements cover transactions from the 16:00 closing on the previous day through the 16:00 closing on the displayed date. If your institution has a weekly contract, no daily statement will be shown as due.",
    "fr": "Ces relevés couvrent les opérations entre la clôture de 16 h la veille et celle de 16 h à la date indiquée. Si votre établissement dispose d’un contrat hebdomadaire, aucun relevé quotidien dû ne sera affiché.",
    "it": "Questi rendiconti includono le operazioni dalla chiusura delle 16:00 del giorno precedente fino alla chiusura delle 16:00 della data indicata. Se la struttura ha un contratto settimanale, non verrà mostrato alcun rendiconto giornaliero dovuto.",
    "de": "Diese Abrechnungen umfassen Transaktionen vom Tagesabschluss um 16:00 Uhr des Vortags bis zum Abschluss um 16:00 Uhr am angezeigten Datum. Bei einem Wochenvertrag wird keine fällige Tagesabrechnung angezeigt.",
    "es": "Estos extractos incluyen las operaciones desde el cierre de las 16:00 del día anterior hasta el cierre de las 16:00 de la fecha indicada. Si tu institución tiene un contrato semanal, no aparecerá ningún extracto diario pendiente."
  },
  "تاريخ الإقفال": {
    "en": "Closing date",
    "fr": "Date de clôture",
    "it": "Data di chiusura",
    "de": "Abschlussdatum",
    "es": "Fecha de cierre"
  },
  "عدد العمليات": {
    "en": "Number of transactions",
    "fr": "Nombre de transactions",
    "it": "Numero di transazioni",
    "de": "Anzahl der Transaktionen",
    "es": "Número de operaciones"
  },
  "عمولة RAFIQ المستحقة": {
    "en": "RAFIQ commission due",
    "fr": "Commission RAFIQ due",
    "it": "Commissione RAFIQ dovuta",
    "de": "Fällige RAFIQ-Provision",
    "es": "Comisión de RAFIQ pendiente"
  },
  "الحالة": {
    "en": "Status",
    "fr": "Statut",
    "it": "Stato",
    "de": "Status",
    "es": "Estado"
  },
  "التسويات الأسبوعية": {
    "en": "Weekly settlements",
    "fr": "Règlements hebdomadaires",
    "it": "Liquidazioni settimanali",
    "de": "Wöchentliche Abrechnungen",
    "es": "Liquidaciones semanales"
  },
  "تعرض هذه الصفحة المبالغ المستحقة على المؤسسة وفق الاتفاق. التحويل الفعلي يتم عبر وسيلة الدفع المتفق عليها، وتؤكد الإدارة استلامه.": {
    "en": "This page shows the amounts owed by the institution under the agreement. The actual transfer is made using the agreed payment method, and management confirms receipt.",
    "fr": "Cette page affiche les montants dus par l’établissement selon l’accord. Le transfert réel est effectué via le moyen de paiement convenu et sa réception est confirmée par l’administration.",
    "it": "Questa pagina mostra gli importi dovuti dalla struttura secondo l’accordo. Il trasferimento effettivo avviene tramite il metodo concordato e la direzione ne conferma la ricezione.",
    "de": "Diese Seite zeigt die gemäß Vereinbarung von der Einrichtung geschuldeten Beträge. Die tatsächliche Überweisung erfolgt über die vereinbarte Zahlungsmethode; der Eingang wird von der Verwaltung bestätigt.",
    "es": "Esta página muestra los importes que debe la institución según el acuerdo. La transferencia se realiza mediante el método de pago acordado y la administración confirma su recepción."
  },
  "الفترة": {
    "en": "Period",
    "fr": "Période",
    "it": "Periodo",
    "de": "Zeitraum",
    "es": "Periodo"
  },
  "موعد التسوية": {
    "en": "Settlement date",
    "fr": "Date de règlement",
    "it": "Data di liquidazione",
    "de": "Abrechnungstermin",
    "es": "Fecha de liquidación"
  },
  "المبلغ": {
    "en": "Amount",
    "fr": "Montant",
    "it": "Importo",
    "de": "Betrag",
    "es": "Importe"
  }
});


  /* Exact-match translations for remaining legacy homepage, four application shells and partner portal UI. */
  Object.assign(extraTranslations, {
  "رعاية كبار السن والعائلة": {
    "en": "Elderly and family care",
    "fr": "Soins aux personnes âgées et aux familles",
    "it": "Assistenza agli anziani e alle famiglie",
    "de": "Senioren- und Familienpflege"
  },
  "مساعد سلامة الغذاء والحساسية": {
    "en": "Food safety and allergy assistant",
    "fr": "Assistant sécurité alimentaire et allergies",
    "it": "Assistente sicurezza alimentare e allergie",
    "de": "Assistent für Lebensmittelsicherheit und Allergien"
  },
  "أخبار ومقالات RAFIQ": {
    "en": "RAFIQ news and articles",
    "fr": "Actualités et articles RAFIQ",
    "it": "Notizie e articoli RAFIQ",
    "de": "RAFIQ-Nachrichten und Artikel"
  },
  "دليل الخدمات المنزلية": {
    "en": "Home services directory",
    "fr": "Annuaire des services à domicile",
    "it": "Elenco dei servizi a domicilio",
    "de": "Verzeichnis der Hausdienste"
  },
  "استكشف خريطة لبنان": {
    "en": "Explore the map of Lebanon",
    "fr": "Explorer la carte du Liban",
    "it": "Esplora la mappa del Libano",
    "de": "Karte des Libanon erkunden"
  },
  "تثبيت تطبيق RAFIQ": {
    "en": "Install the RAFIQ app",
    "fr": "Installer l’application RAFIQ",
    "it": "Installa l’app RAFIQ",
    "de": "RAFIQ-App installieren"
  },
  "📲 تثبيت تطبيق رفيق": {
    "en": "📲 Install the RAFIQ app",
    "fr": "📲 Installer l’application RAFIQ",
    "it": "📲 Installa l’app RAFIQ",
    "de": "📲 RAFIQ-App installieren"
  },
  "خدمة معلوماتية جديدة قيد الإطلاق": {
    "en": "New information service launching soon",
    "fr": "Nouveau service d’information bientôt disponible",
    "it": "Nuovo servizio informativo in arrivo",
    "de": "Neuer Informationsdienst in Kürze"
  },
  "مساحة المعرفة والبحث الطبي في RAFIQ": {
    "en": "RAFIQ’s knowledge and medical research space",
    "fr": "Espace de connaissance et de recherche médicale de RAFIQ",
    "it": "Spazio di conoscenza e ricerca medica di RAFIQ",
    "de": "RAFIQ-Wissens- und Forschungsbereich"
  },
  "افتح دليل الأدوية والصيدليات": {
    "en": "Open the medicines and pharmacies directory",
    "fr": "Ouvrir l’annuaire des médicaments et des pharmacies",
    "it": "Apri l’elenco di medicinali e farmacie",
    "de": "Verzeichnis für Medikamente und Apotheken öffnen"
  },
  "رفيق | RAFIQ": {
    "en": "Rafiq | RAFIQ",
    "fr": "Rafiq | RAFIQ",
    "it": "Rafiq | RAFIQ",
    "de": "Rafiq | RAFIQ"
  },
  "يعرّفك بالمستشفيات، والمختبرات، ومراكز الأشعة والتصوير، والعلاج الفيزيائي، وموردي المعدات الطبية. لكل فئة صفحة مستقلة؛ وتُضاف بيانات الجهات والإعلانات بعد التحقق وموافقة الإدارة.": {
    "en": "It introduces hospitals, laboratories, radiology and imaging centres, physiotherapy centres, and medical-equipment suppliers. Each category has its own page; provider details and advertisements are added only after verification and management approval.",
    "fr": "Il vous présente les hôpitaux, laboratoires, centres de radiologie et d’imagerie, de physiothérapie et les fournisseurs de matériel médical. Chaque catégorie dispose de sa propre page ; les informations des prestataires et les publicités ne sont ajoutées qu’après vérification et approbation de l’administration.",
    "it": "Presenta ospedali, laboratori, centri di radiologia e diagnostica per immagini, fisioterapia e fornitori di attrezzature mediche. Ogni categoria ha una pagina dedicata; i dati dei fornitori e gli annunci vengono aggiunti solo dopo verifica e approvazione della direzione.",
    "de": "Sie stellt Krankenhäuser, Labore, Radiologie- und Bildgebungszentren, Physiotherapie sowie Anbieter medizinischer Geräte vor. Jede Kategorie hat eine eigene Seite; Anbieterdaten und Anzeigen werden erst nach Prüfung und Freigabe durch die Verwaltung ergänzt."
  },
  "تقديم طلب إدراج مختبر طبي | RAFIQ": {
    "en": "Apply to list a medical laboratory | RAFIQ",
    "fr": "Demande d’inscription d’un laboratoire médical | RAFIQ",
    "it": "Richiesta di inserimento di un laboratorio medico | RAFIQ",
    "de": "Antrag auf Aufnahme eines medizinischen Labors | RAFIQ"
  },
  "تقديم طلب إدراج مركز أشعة وتصوير طبي | RAFIQ": {
    "en": "Apply to list a radiology and imaging centre | RAFIQ",
    "fr": "Demande d’inscription d’un centre de radiologie et d’imagerie | RAFIQ",
    "it": "Richiesta di inserimento di un centro di radiologia e diagnostica per immagini | RAFIQ",
    "de": "Antrag auf Aufnahme eines Radiologie- und Bildgebungszentrums | RAFIQ"
  },
  "تقديم طلب إدراج مركز علاج فيزيائي | RAFIQ": {
    "en": "Apply to list a physiotherapy centre | RAFIQ",
    "fr": "Demande d’inscription d’un centre de physiothérapie | RAFIQ",
    "it": "Richiesta di inserimento di un centro di fisioterapia | RAFIQ",
    "de": "Antrag auf Aufnahme eines Physiotherapiezentrums | RAFIQ"
  },
  "تقديم طلب إدراج جهة معدات طبية | RAFIQ": {
    "en": "Apply to list a medical equipment provider | RAFIQ",
    "fr": "Demande d’inscription d’un fournisseur de matériel médical | RAFIQ",
    "it": "Richiesta di inserimento di un fornitore di attrezzature mediche | RAFIQ",
    "de": "Antrag auf Aufnahme eines Anbieters medizinischer Geräte | RAFIQ"
  },
  "تقديم طلب إدراج مختبر طبي": {
    "en": "Apply to list a medical laboratory",
    "fr": "Demander l’inscription d’un laboratoire médical",
    "it": "Richiedi l’inserimento di un laboratorio medico",
    "de": "Aufnahme eines medizinischen Labors beantragen"
  },
  "تقديم طلب إدراج مركز أشعة وتصوير طبي": {
    "en": "Apply to list a radiology and imaging centre",
    "fr": "Demander l’inscription d’un centre de radiologie et d’imagerie",
    "it": "Richiedi l’inserimento di un centro di radiologia e diagnostica per immagini",
    "de": "Aufnahme eines Radiologie- und Bildgebungszentrums beantragen"
  },
  "تقديم طلب إدراج مركز علاج فيزيائي": {
    "en": "Apply to list a physiotherapy centre",
    "fr": "Demander l’inscription d’un centre de physiothérapie",
    "it": "Richiedi l’inserimento di un centro di fisioterapia",
    "de": "Aufnahme eines Physiotherapiezentrums beantragen"
  },
  "تقديم طلب إدراج جهة معدات طبية": {
    "en": "Apply to list a medical equipment provider",
    "fr": "Demander l’inscription d’un fournisseur de matériel médical",
    "it": "Richiedi l’inserimento di un fornitore di attrezzature mediche",
    "de": "Aufnahme eines Anbieters medizinischer Geräte beantragen"
  },
  "النموذج مخصص للمختبرات الطبية الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {
    "en": "This form is for medical laboratories requesting a directory listing and review of their details by RAFIQ management.",
    "fr": "Ce formulaire est destiné aux laboratoires médicaux qui souhaitent demander leur inscription à l’annuaire et faire vérifier leurs informations par l’administration RAFIQ.",
    "it": "Questo modulo è destinato ai laboratori medici che richiedono l’inserimento nell’elenco e la verifica dei propri dati da parte della direzione RAFIQ.",
    "de": "Dieses Formular richtet sich an medizinische Labore, die einen Verzeichniseintrag und die Prüfung ihrer Angaben durch die RAFIQ-Verwaltung beantragen."
  },
  "النموذج مخصص لمراكز الأشعة والتصوير الطبي الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {
    "en": "This form is for radiology and imaging centres requesting a directory listing and review of their details by RAFIQ management.",
    "fr": "Ce formulaire est destiné aux centres de radiologie et d’imagerie qui souhaitent demander leur inscription à l’annuaire et faire vérifier leurs informations par l’administration RAFIQ.",
    "it": "Questo modulo è destinato ai centri di radiologia e diagnostica per immagini che richiedono l’inserimento nell’elenco e la verifica dei propri dati da parte della direzione RAFIQ.",
    "de": "Dieses Formular richtet sich an Radiologie- und Bildgebungszentren, die einen Verzeichniseintrag und die Prüfung ihrer Angaben durch die RAFIQ-Verwaltung beantragen."
  },
  "النموذج مخصص لمراكز العلاج الفيزيائي والتأهيل الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {
    "en": "This form is for physiotherapy and rehabilitation centres requesting a directory listing and review of their details by RAFIQ management.",
    "fr": "Ce formulaire est destiné aux centres de physiothérapie et de rééducation qui souhaitent demander leur inscription à l’annuaire et faire vérifier leurs informations par l’administration RAFIQ.",
    "it": "Questo modulo è destinato ai centri di fisioterapia e riabilitazione che richiedono l’inserimento nell’elenco e la verifica dei propri dati da parte della direzione RAFIQ.",
    "de": "Dieses Formular richtet sich an Physiotherapie- und Rehabilitationszentren, die einen Verzeichniseintrag und die Prüfung ihrer Angaben durch die RAFIQ-Verwaltung beantragen."
  },
  "النموذج مخصص للمؤسسات العاملة في بيع وتأجير المعدات الطبية والراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {
    "en": "This form is for medical equipment sales and rental providers requesting a directory listing and review of their details by RAFIQ management.",
    "fr": "Ce formulaire est destiné aux fournisseurs de matériel médical qui souhaitent demander leur inscription à l’annuaire et faire vérifier leurs informations par l’administration RAFIQ.",
    "it": "Questo modulo è destinato ai fornitori di attrezzature mediche che richiedono l’inserimento nell’elenco e la verifica dei propri dati da parte della direzione RAFIQ.",
    "de": "Dieses Formular richtet sich an Anbieter medizinischer Geräte, die einen Verzeichniseintrag und die Prüfung ihrer Angaben durch die RAFIQ-Verwaltung beantragen."
  },
  "جارٍ تحميل نموذج التقديم…": {
    "en": "Loading the application form…",
    "fr": "Chargement du formulaire de demande…",
    "it": "Caricamento del modulo di richiesta…",
    "de": "Antragsformular wird geladen…"
  },
  "العودة إلى صفحة الاختصاص": {
    "en": "Back to category page",
    "fr": "Retour à la page de la catégorie",
    "it": "Torna alla pagina della categoria",
    "de": "Zurück zur Kategorieseite"
  },
  "الصفحة الرئيسية": {
    "en": "Home page",
    "fr": "Page d’accueil",
    "it": "Pagina iniziale",
    "de": "Startseite"
  },
  "© RAFIQ | جميع الطلبات تخضع لمراجعة الإدارة": {
    "en": "© RAFIQ | All applications are subject to management review",
    "fr": "© RAFIQ | Toutes les demandes sont soumises à l’examen de l’administration",
    "it": "© RAFIQ | Tutte le richieste sono soggette alla verifica della direzione",
    "de": "© RAFIQ | Alle Anträge werden von der Verwaltung geprüft"
  },
  "بوابة المؤسسة المعتمدة | RAFIQ": {
    "en": "Approved institution portal | RAFIQ",
    "fr": "Portail de l’établissement agréé | RAFIQ",
    "it": "Portale dell’ente approvato | RAFIQ",
    "de": "Portal der zugelassenen Einrichtung | RAFIQ"
  },
  "بوابة المؤسسة المتعاقدة": {
    "en": "Contracted institution portal",
    "fr": "Portail de l’établissement partenaire",
    "it": "Portale dell’ente convenzionato",
    "de": "Portal der Vertragseinrichtung"
  },
  "سجّل الدخول بحساب المؤسسة المعتمد. لا يمكن لحساب مؤسسة الاطلاع على بيانات مؤسسة أخرى.": {
    "en": "Sign in with the institution’s approved account. An institution account cannot view another institution’s data.",
    "fr": "Connectez-vous avec le compte agréé de l’établissement. Un compte ne peut pas consulter les données d’un autre établissement.",
    "it": "Accedi con l’account approvato dell’ente. Un account non può visualizzare i dati di un altro ente.",
    "de": "Melden Sie sich mit dem freigegebenen Konto der Einrichtung an. Ein Einrichtungskonto kann keine Daten einer anderen Einrichtung einsehen."
  },
  "البريد الإلكتروني": {
    "en": "Email address",
    "fr": "Adresse e-mail",
    "it": "Indirizzo e-mail",
    "de": "E-Mail-Adresse"
  },
  "كلمة المرور": {
    "en": "Password",
    "fr": "Mot de passe",
    "it": "Password",
    "de": "Passwort"
  },
  "دخول": {
    "en": "Sign in",
    "fr": "Connexion",
    "it": "Accedi",
    "de": "Anmelden"
  },
  "دخول مدير RAFIQ والإشراف عبر Google": {
    "en": "RAFIQ manager and supervisor sign-in with Google",
    "fr": "Connexion du responsable RAFIQ et supervision via Google",
    "it": "Accesso del responsabile RAFIQ e supervisione tramite Google",
    "de": "Anmeldung der RAFIQ-Verwaltung und Aufsicht über Google"
  },
  "⬇️ تثبيت بوابة المدير": {
    "en": "⬇️ Install manager portal",
    "fr": "⬇️ Installer le portail du responsable",
    "it": "⬇️ Installa il portale del responsabile",
    "de": "⬇️ Managerportal installieren"
  },
  "منصة RAFIQ": {
    "en": "RAFIQ platform",
    "fr": "Plateforme RAFIQ",
    "it": "Piattaforma RAFIQ",
    "de": "RAFIQ-Plattform"
  },
  "إنشاء حساب الموظف": {
    "en": "Create staff account",
    "fr": "Créer un compte employé",
    "it": "Crea account dipendente",
    "de": "Mitarbeiterkonto erstellen"
  },
  "إنشاء كلمة مرور (8 أحرف على الأقل)": {
    "en": "Create password (at least 8 characters)",
    "fr": "Créer un mot de passe (8 caractères minimum)",
    "it": "Crea password (almeno 8 caratteri)",
    "de": "Passwort erstellen (mindestens 8 Zeichen)"
  },
  "إشراف مدير RAFIQ على المراكز": {
    "en": "RAFIQ manager centre oversight",
    "fr": "Supervision des centres par la direction RAFIQ",
    "it": "Supervisione dei centri da parte della direzione RAFIQ",
    "de": "Aufsicht der RAFIQ-Verwaltung über Zentren"
  },
  "العودة إلى لوحة المدير": {
    "en": "Back to manager dashboard",
    "fr": "Retour au tableau de bord de gestion",
    "it": "Torna alla dashboard del responsabile",
    "de": "Zurück zum Verwaltungs-Dashboard"
  },
  "تحديث البيانات": {
    "en": "Refresh data",
    "fr": "Actualiser les données",
    "it": "Aggiorna dati",
    "de": "Daten aktualisieren"
  },
  "خروج المدير": {
    "en": "Manager sign out",
    "fr": "Déconnexion du responsable",
    "it": "Esci dall’account responsabile",
    "de": "Verwaltung abmelden"
  },
  "المركز": {
    "en": "Centre",
    "fr": "Centre",
    "it": "Centro",
    "de": "Zentrum"
  },
  "الاختصاص والمنطقة": {
    "en": "Specialty and area",
    "fr": "Spécialité et région",
    "it": "Specializzazione e zona",
    "de": "Fachgebiet und Region"
  },
  "حالة التعاقد": {
    "en": "Contract status",
    "fr": "Statut du contrat",
    "it": "Stato del contratto",
    "de": "Vertragsstatus"
  },
  "العروض النشطة": {
    "en": "Active offers",
    "fr": "Offres actives",
    "it": "Offerte attive",
    "de": "Aktive Angebote"
  },
  "الإحالات": {
    "en": "Referrals",
    "fr": "Orientations",
    "it": "Referral",
    "de": "Weiterleitungen"
  },
  "المعاملات": {
    "en": "Transactions",
    "fr": "Transactions",
    "it": "Transazioni",
    "de": "Transaktionen"
  },
  "إجمالي حصة RAFIQ": {
    "en": "Total RAFIQ share",
    "fr": "Part totale de RAFIQ",
    "it": "Quota totale RAFIQ",
    "de": "Gesamtanteil von RAFIQ"
  },
  "بوابة المؤسسة": {
    "en": "Institution portal",
    "fr": "Portail de l’établissement",
    "it": "Portale dell’ente",
    "de": "Einrichtungsportal"
  },
  "تحديث": {
    "en": "Refresh",
    "fr": "Actualiser",
    "it": "Aggiorna",
    "de": "Aktualisieren"
  },
  "خروج": {
    "en": "Sign out",
    "fr": "Déconnexion",
    "it": "Esci",
    "de": "Abmelden"
  },
  "قراءة QR الخاص بإحالة العميل": {
    "en": "Scan the customer referral QR",
    "fr": "Lire le QR de référence du client",
    "it": "Scansiona il QR di referral del cliente",
    "de": "Kunden-Referral-QR scannen"
  },
  "امسح الرمز الذي أصدرته إدارة RAFIQ. ستظهر بيانات الخدمة والخصم المعتمد للقراءة فقط؛ لا يستطيع المركز تغييرها.": {
    "en": "Scan the code issued by RAFIQ management. The service details and approved discount will appear as read-only; the centre cannot change them.",
    "fr": "Scannez le code émis par l’administration RAFIQ. Les détails du service et la réduction approuvée s’afficheront en lecture seule ; le centre ne peut pas les modifier.",
    "it": "Scansiona il codice emesso dalla direzione RAFIQ. I dettagli del servizio e lo sconto approvato appariranno in sola lettura; il centro non può modificarli.",
    "de": "Scannen Sie den von der RAFIQ-Verwaltung ausgestellten Code. Leistungsdetails und genehmigter Rabatt werden schreibgeschützt angezeigt; das Zentrum kann sie nicht ändern."
  },
  "📷 تشغيل كاميرا QR": {
    "en": "📷 Start QR camera",
    "fr": "📷 Démarrer la caméra QR",
    "it": "📷 Avvia fotocamera QR",
    "de": "📷 QR-Kamera starten"
  },
  "إيقاف الكاميرا": {
    "en": "Stop camera",
    "fr": "Arrêter la caméra",
    "it": "Ferma fotocamera",
    "de": "Kamera stoppen"
  },
  "رمز الإحالة": {
    "en": "Referral code",
    "fr": "Code de référence",
    "it": "Codice referral",
    "de": "Referral-Code"
  },
  "عرض تفاصيل الإحالة": {
    "en": "View referral details",
    "fr": "Afficher les détails de l’orientation",
    "it": "Visualizza dettagli referral",
    "de": "Details der Weiterleitung anzeigen"
  },
  "قيمة الخدمة الفعلية قبل الخصم": {
    "en": "Actual service amount before discount",
    "fr": "Montant réel du service avant réduction",
    "it": "Importo effettivo del servizio prima dello sconto",
    "de": "Tatsächlicher Leistungspreis vor Rabatt"
  },
  "تأكيد إتمام المعاملة": {
    "en": "Confirm transaction completion",
    "fr": "Confirmer la réalisation de la transaction",
    "it": "Conferma completamento della transazione",
    "de": "Transaktion abschließen bestätigen"
  },
  "الاتفاقات والأسعار المعتمدة": {
    "en": "Approved agreements and prices",
    "fr": "Accords et tarifs approuvés",
    "it": "Accordi e prezzi approvati",
    "de": "Genehmigte Vereinbarungen und Preise"
  },
  "العرض": {
    "en": "Offer",
    "fr": "Offre",
    "it": "Offerta",
    "de": "Angebot"
  },
  "الخدمة": {
    "en": "Service",
    "fr": "Service",
    "it": "Servizio",
    "de": "Leistung"
  },
  "خصم المؤسسة": {
    "en": "Institution discount",
    "fr": "Réduction de l’établissement",
    "it": "Sconto dell’ente",
    "de": "Einrichtungsrabatt"
  },
  "خصم العميل": {
    "en": "Customer discount",
    "fr": "Réduction client",
    "it": "Sconto cliente",
    "de": "Kundenrabatt"
  },
  "حصة RAFIQ": {
    "en": "RAFIQ share",
    "fr": "Part de RAFIQ",
    "it": "Quota RAFIQ",
    "de": "RAFIQ-Anteil"
  },
  "قائمة الأسعار": {
    "en": "Price list",
    "fr": "Liste des prix",
    "it": "Listino prezzi",
    "de": "Preisliste"
  },
  "ملخص الإحالات والأكواد": {
    "en": "Referrals and codes summary",
    "fr": "Résumé des orientations et des codes",
    "it": "Riepilogo referral e codici",
    "de": "Übersicht über Weiterleitungen und Codes"
  },
  "مرجع الحالة": {
    "en": "Case reference",
    "fr": "Référence du dossier",
    "it": "Riferimento pratica",
    "de": "Fallreferenz"
  },
  "حالة الإحالة": {
    "en": "Referral status",
    "fr": "Statut de l’orientation",
    "it": "Stato del referral",
    "de": "Status der Weiterleitung"
  },
  "حالة الكود": {
    "en": "Code status",
    "fr": "Statut du code",
    "it": "Stato del codice",
    "de": "Code-Status"
  },
  "تاريخ الإصدار": {
    "en": "Issue date",
    "fr": "Date d’émission",
    "it": "Data di emissione",
    "de": "Ausstellungsdatum"
  },
  "المعاملات المكتملة": {
    "en": "Completed transactions",
    "fr": "Transactions terminées",
    "it": "Transazioni completate",
    "de": "Abgeschlossene Transaktionen"
  },
  "التاريخ": {
    "en": "Date",
    "fr": "Date",
    "it": "Data",
    "de": "Datum"
  },
  "قيمة الخدمة": {
    "en": "Service amount",
    "fr": "Montant du service",
    "it": "Importo del servizio",
    "de": "Leistungsbetrag"
  },
  "المستحق لـ RAFIQ": {
    "en": "Due to RAFIQ",
    "fr": "Dû à RAFIQ",
    "it": "Dovuto a RAFIQ",
    "de": "An RAFIQ fällig"
  },
  "صافي المركز بعد التسوية": {
    "en": "Centre net after settlement",
    "fr": "Net du centre après règlement",
    "it": "Netto del centro dopo il saldo",
    "de": "Netto des Zentrums nach Abrechnung"
  },
  "إشعارات RAFIQ": {
    "en": "RAFIQ notifications",
    "fr": "Notifications RAFIQ",
    "it": "Notifiche RAFIQ",
    "de": "RAFIQ-Benachrichtigungen"
  },
  "لا توجد إشعارات جديدة.": {
    "en": "No new notifications.",
    "fr": "Aucune nouvelle notification.",
    "it": "Nessuna nuova notifica.",
    "de": "Keine neuen Benachrichtigungen."
  },
  "الكشوف اليومية — 16:00 بتوقيت لبنان": {
    "en": "Daily statements — 16:00 Lebanon time",
    "fr": "Relevés quotidiens — 16 h, heure du Liban",
    "it": "Rendiconti giornalieri — 16:00 ora del Libano",
    "de": "Tagesabrechnungen — 16:00 Uhr libanesischer Zeit"
  },
  "تاريخ الإقفال": {
    "en": "Closing date",
    "fr": "Date de clôture",
    "it": "Data di chiusura",
    "de": "Abschlussdatum"
  },
  "عدد العمليات": {
    "en": "Number of transactions",
    "fr": "Nombre de transactions",
    "it": "Numero di transazioni",
    "de": "Anzahl der Transaktionen"
  },
  "عمولة RAFIQ المستحقة": {
    "en": "RAFIQ fee due",
    "fr": "Commission due à RAFIQ",
    "it": "Commissione dovuta a RAFIQ",
    "de": "Fällige RAFIQ-Gebühr"
  },
  "الحالة": {
    "en": "Status",
    "fr": "Statut",
    "it": "Stato",
    "de": "Status"
  },
  "التسويات الأسبوعية": {
    "en": "Weekly settlements",
    "fr": "Règlements hebdomadaires",
    "it": "Saldi settimanali",
    "de": "Wöchentliche Abrechnungen"
  },
  "الفترة": {
    "en": "Period",
    "fr": "Période",
    "it": "Periodo",
    "de": "Zeitraum"
  },
  "موعد التسوية": {
    "en": "Settlement date",
    "fr": "Date de règlement",
    "it": "Data di saldo",
    "de": "Abrechnungstermin"
  },
  "المبلغ": {
    "en": "Amount",
    "fr": "Montant",
    "it": "Importo",
    "de": "Betrag"
  },
  "لا توجد مراكز مسجلة.": {
    "en": "No registered centres.",
    "fr": "Aucun centre enregistré.",
    "it": "Nessun centro registrato.",
    "de": "Keine Zentren registriert."
  },
  "أكواد بانتظار الاستخدام": {
    "en": "Codes awaiting redemption",
    "fr": "Codes en attente d’utilisation",
    "it": "Codici in attesa di utilizzo",
    "de": "Codes zur Einlösung ausstehend"
  },
  "إحالة معتمدة من إدارة RAFIQ": {
    "en": "Referral approved by RAFIQ management",
    "fr": "Orientation approuvée par l’administration RAFIQ",
    "it": "Referral approvato dalla direzione RAFIQ",
    "de": "Von der RAFIQ-Verwaltung genehmigte Weiterleitung"
  },
  "تم تسجيل المعاملة بنجاح.": {
    "en": "The transaction was recorded successfully.",
    "fr": "La transaction a été enregistrée avec succès.",
    "it": "La transazione è stata registrata correttamente.",
    "de": "Die Transaktion wurde erfolgreich erfasst."
  }
});

  /* Exact translations for the dynamically rendered partner application fields and placeholders. */
  Object.assign(extraTranslations, {
  "تسجيل مختبر طبي": {
    "en": "Register a medical laboratory",
    "fr": "Enregistrer un laboratoire médical",
    "it": "Registra un laboratorio medico",
    "de": "Medizinisches Labor registrieren"
  },
  "الفحوصات والتحاليل المخبرية": {
    "en": "Laboratory tests and analyses",
    "fr": "Analyses et examens de laboratoire",
    "it": "Analisi ed esami di laboratorio",
    "de": "Labortests und Analysen"
  },
  "تسجيل مركز أشعة وتصوير طبي": {
    "en": "Register a radiology and imaging centre",
    "fr": "Enregistrer un centre de radiologie et d’imagerie",
    "it": "Registra un centro di radiologia e diagnostica per immagini",
    "de": "Radiologie- und Bildgebungszentrum registrieren"
  },
  "خدمات التصوير الطبي": {
    "en": "Medical imaging services",
    "fr": "Services d’imagerie médicale",
    "it": "Servizi di diagnostica per immagini",
    "de": "Medizinische Bildgebungsdienste"
  },
  "تسجيل مركز علاج فيزيائي": {
    "en": "Register a physiotherapy centre",
    "fr": "Enregistrer un centre de physiothérapie",
    "it": "Registra un centro di fisioterapia",
    "de": "Physiotherapiezentrum registrieren"
  },
  "خدمات العلاج الفيزيائي والتأهيل": {
    "en": "Physiotherapy and rehabilitation services",
    "fr": "Services de physiothérapie et de rééducation",
    "it": "Servizi di fisioterapia e riabilitazione",
    "de": "Physiotherapie- und Rehabilitationsleistungen"
  },
  "تسجيل جهة بيع وتأجير المعدات الطبية": {
    "en": "Register a medical equipment provider",
    "fr": "Enregistrer un fournisseur de matériel médical",
    "it": "Registra un fornitore di attrezzature mediche",
    "de": "Anbieter medizinischer Geräte registrieren"
  },
  "فئات المعدات الطبية": {
    "en": "Medical equipment categories",
    "fr": "Catégories de matériel médical",
    "it": "Categorie di attrezzature mediche",
    "de": "Kategorien medizinischer Geräte"
  },
  "بيانات المركز": {
    "en": "Centre details",
    "fr": "Informations sur le centre",
    "it": "Dati del centro",
    "de": "Angaben zum Zentrum"
  },
  "الاسم الرسمي للمختبر / المركز / المؤسسة *": {
    "en": "Official laboratory / centre / institution name *",
    "fr": "Nom officiel du laboratoire / centre / établissement *",
    "it": "Nome ufficiale del laboratorio / centro / ente *",
    "de": "Offizieller Name des Labors / Zentrums / der Einrichtung *"
  },
  "الاسم كما يظهر في السجل أو الترخيص": {
    "en": "Name as shown on the registration or licence",
    "fr": "Nom figurant sur le registre ou la licence",
    "it": "Nome come indicato nel registro o nella licenza",
    "de": "Name laut Register oder Zulassung"
  },
  "رقم الترخيص أو السجل التجاري": {
    "en": "Licence or commercial registration number",
    "fr": "Numéro de licence ou d’immatriculation commerciale",
    "it": "Numero di licenza o registrazione commerciale",
    "de": "Lizenz- oder Handelsregisternummer"
  },
  "رقم الترخيص أو السجل إن وجد": {
    "en": "Licence or registration number, if available",
    "fr": "Numéro de licence ou d’enregistrement, le cas échéant",
    "it": "Numero di licenza o registrazione, se disponibile",
    "de": "Lizenz- oder Registernummer, falls vorhanden"
  },
  "المحافظة / المنطقة *": {
    "en": "Governorate / area *",
    "fr": "Gouvernorat / région *",
    "it": "Governatorato / zona *",
    "de": "Gouvernement / Gebiet *"
  },
  "اختر المنطقة": {
    "en": "Select an area",
    "fr": "Choisissez une région",
    "it": "Seleziona una zona",
    "de": "Gebiet auswählen"
  },
  "العنوان التفصيلي *": {
    "en": "Detailed address *",
    "fr": "Adresse détaillée *",
    "it": "Indirizzo dettagliato *",
    "de": "Detaillierte Adresse *"
  },
  "البلدة، الشارع، المبنى، الطابق": {
    "en": "Town, street, building, floor",
    "fr": "Ville, rue, bâtiment, étage",
    "it": "Località, via, edificio, piano",
    "de": "Ort, Straße, Gebäude, Etage"
  },
  "رقم هاتف المؤسسة المنشور *": {
    "en": "Published institution phone number *",
    "fr": "Numéro de téléphone public de l’établissement *",
    "it": "Numero di telefono pubblico dell’ente *",
    "de": "Öffentliche Telefonnummer der Einrichtung *"
  },
  "واتساب المؤسسة (اختياري)": {
    "en": "Institution WhatsApp (optional)",
    "fr": "WhatsApp de l’établissement (facultatif)",
    "it": "WhatsApp dell’ente (facoltativo)",
    "de": "WhatsApp der Einrichtung (optional)"
  },
  "بيانات إضافية ومسؤول التواصل": {
    "en": "Additional details and contact person",
    "fr": "Informations complémentaires et personne de contact",
    "it": "Dettagli aggiuntivi e referente",
    "de": "Weitere Angaben und Ansprechpartner"
  },
  "الموقع الإلكتروني (اختياري)": {
    "en": "Website (optional)",
    "fr": "Site web (facultatif)",
    "it": "Sito web (facoltativo)",
    "de": "Website (optional)"
  },
  "اسم الشخص المخوّل بالتواصل *": {
    "en": "Authorised contact person *",
    "fr": "Personne de contact autorisée *",
    "it": "Referente autorizzato *",
    "de": "Bevollmächtigte Kontaktperson *"
  },
  "البريد الإلكتروني للشخص المسؤول *": {
    "en": "Contact person’s email address *",
    "fr": "Adresse e-mail de la personne responsable *",
    "it": "E-mail del referente *",
    "de": "E-Mail-Adresse der Kontaktperson *"
  },
  "رقم هاتف الشخص المسؤول *": {
    "en": "Contact person’s phone number *",
    "fr": "Téléphone de la personne responsable *",
    "it": "Telefono del referente *",
    "de": "Telefonnummer der Kontaktperson *"
  },
  "البريد الذي سيُستخدم لحساب موظف المؤسسة لاحقاً *": {
    "en": "Email for the institution staff account later *",
    "fr": "E-mail du futur compte du personnel de l’établissement *",
    "it": "E-mail per il futuro account del personale dell’ente *",
    "de": "E-Mail für das spätere Mitarbeiterkonto der Einrichtung *"
  },
  "اسم مسؤول الفواتير (اختياري)": {
    "en": "Billing contact name (optional)",
    "fr": "Nom du responsable de facturation (facultatif)",
    "it": "Nome del referente per la fatturazione (facoltativo)",
    "de": "Name des Rechnungskontakts (optional)"
  },
  "بريد الفواتير (اختياري)": {
    "en": "Billing email (optional)",
    "fr": "E-mail de facturation (facultatif)",
    "it": "E-mail di fatturazione (facoltativo)",
    "de": "Rechnungs-E-Mail (optional)"
  },
  "واتساب الفواتير (اختياري)": {
    "en": "Billing WhatsApp (optional)",
    "fr": "WhatsApp de facturation (facultatif)",
    "it": "WhatsApp per la fatturazione (facoltativo)",
    "de": "WhatsApp für Rechnungen (optional)"
  },
  "فروع المؤسسة (اختياري)": {
    "en": "Institution branches (optional)",
    "fr": "Agences de l’établissement (facultatif)",
    "it": "Filiali dell’ente (facoltativo)",
    "de": "Niederlassungen der Einrichtung (optional)"
  },
  "اسم المنطقة أو عنوان كل فرع في سطر مستقل": {
    "en": "Enter each branch area or address on a separate line",
    "fr": "Saisissez la région ou l’adresse de chaque agence sur une ligne distincte",
    "it": "Inserisci la zona o l’indirizzo di ogni filiale su una riga separata",
    "de": "Geben Sie Gebiet oder Adresse jeder Niederlassung in einer eigenen Zeile ein"
  },
  "مقترح نسب الخصم": {
    "en": "Proposed discount rates",
    "fr": "Taux de réduction proposés",
    "it": "Percentuali di sconto proposte",
    "de": "Vorgeschlagene Rabattsätze"
  },
  "أدخل النسب المقترحة من المؤسسة. تبقى هذه النسب قيد مراجعة واعتماد إدارة RAFIQ، ولا تصبح عرضاً منشوراً بمجرد إرسال الطلب.": {
    "en": "Enter the rates proposed by the institution. They remain subject to RAFIQ management review and approval and are not published offers upon submission.",
    "fr": "Saisissez les taux proposés par l’établissement. Ils restent soumis à l’examen et à l’approbation de l’administration RAFIQ et ne constituent pas une offre publiée dès l’envoi.",
    "it": "Inserisci le percentuali proposte dall’ente. Restano soggette alla verifica e all’approvazione della direzione RAFIQ e non diventano offerte pubblicate con l’invio.",
    "de": "Geben Sie die von der Einrichtung vorgeschlagenen Sätze ein. Sie bedürfen der Prüfung und Freigabe durch die RAFIQ-Verwaltung und werden nicht automatisch veröffentlicht."
  },
  "نسبة الخصم التي يقدمها المركز ضمن اتفاق RAFIQ (%)": {
    "en": "Discount rate offered by the centre under the RAFIQ agreement (%)",
    "fr": "Taux de réduction proposé par le centre dans le cadre de l’accord RAFIQ (%)",
    "it": "Percentuale di sconto offerta dal centro nell’accordo RAFIQ (%)",
    "de": "Vom Zentrum im Rahmen der RAFIQ-Vereinbarung angebotener Rabatt (%)"
  },
  "نسبة الخصم المقترحة للمريض من خلال RAFIQ (%)": {
    "en": "Proposed patient discount through RAFIQ (%)",
    "fr": "Taux de réduction proposé au patient via RAFIQ (%)",
    "it": "Percentuale di sconto proposta al paziente tramite RAFIQ (%)",
    "de": "Vorgeschlagener Patientenrabatt über RAFIQ (%)"
  },
  "نبذة عن المؤسسة وملاحظات للإدارة (اختياري)": {
    "en": "Institution overview and notes for management (optional)",
    "fr": "Présentation de l’établissement et remarques à l’administration (facultatif)",
    "it": "Presentazione dell’ente e note per la direzione (facoltativo)",
    "de": "Kurzbeschreibung der Einrichtung und Hinweise an die Verwaltung (optional)"
  },
  "نبذة مختصرة عن المؤسسة وخبرتها ونطاق عملها": {
    "en": "Briefly describe the institution, its experience and service area",
    "fr": "Présentez brièvement l’établissement, son expérience et sa zone d’activité",
    "it": "Descrivi brevemente l’ente, la sua esperienza e l’area di attività",
    "de": "Beschreiben Sie kurz die Einrichtung, ihre Erfahrung und ihr Tätigkeitsgebiet"
  },
  "ملاحظات إضافية (اختياري)": {
    "en": "Additional notes (optional)",
    "fr": "Remarques supplémentaires (facultatif)",
    "it": "Note aggiuntive (facoltativo)",
    "de": "Zusätzliche Hinweise (optional)"
  },
  "أي معلومات تساعد الإدارة على مراجعة الطلب": {
    "en": "Any information that may help management review the request",
    "fr": "Toute information pouvant aider l’administration à examiner la demande",
    "it": "Qualsiasi informazione utile alla direzione per esaminare la richiesta",
    "de": "Weitere Angaben, die der Verwaltung bei der Prüfung helfen"
  },
  "اترك هذا الحقل فارغاً": {
    "en": "Leave this field empty",
    "fr": "Laissez ce champ vide",
    "it": "Lascia vuoto questo campo",
    "de": "Dieses Feld leer lassen"
  },
  "أقرّ بأن المعلومات المقدمة صحيحة، وأن RAFIQ يحق لها مراجعتها والتواصل معي، وأفهم أن الإدراج والنشر لا يتمان إلا بعد التحقق وموافقة الإدارة وتوقيع الاتفاق المناسب. *": {
    "en": "I confirm that the information is accurate, RAFIQ may review it and contact me, and listing and publication occur only after verification, management approval and the appropriate agreement. *",
    "fr": "Je confirme l’exactitude des informations, j’autorise RAFIQ à les examiner et à me contacter ; l’inscription et la publication n’auront lieu qu’après vérification, approbation et signature de l’accord approprié. *",
    "it": "Confermo che le informazioni sono corrette, che RAFIQ può verificarle e contattarmi e che inserimento e pubblicazione avverranno solo dopo verifica, approvazione e firma dell’accordo appropriato. *",
    "de": "Ich bestätige die Richtigkeit der Angaben, erlaube RAFIQ deren Prüfung und Kontaktaufnahme und verstehe, dass Eintrag und Veröffentlichung erst nach Prüfung, Freigabe und Abschluss der entsprechenden Vereinbarung erfolgen. *"
  },
  "تنبيه: لا ترفق أو تكتب أي معلومات تخص المرضى أو نتائج الفحوصات. يمكن للإدارة طلب مستندات الترخيص والسجل التجاري والعقود عبر قناة آمنة بعد استلام الطلب.": {
    "en": "Notice: Do not attach or enter patient information or test results. Management may request licence, commercial registration and contract documents through a secure channel after receiving the request.",
    "fr": "Attention : ne joignez et ne saisissez aucune information concernant les patients ni aucun résultat d’examen. L’administration peut demander les licences, documents d’immatriculation et contrats par un canal sécurisé après réception.",
    "it": "Avviso: non allegare né inserire informazioni sui pazienti o risultati degli esami. La direzione può richiedere licenze, registrazione commerciale e contratti tramite un canale sicuro dopo la richiesta.",
    "de": "Hinweis: Geben Sie keine Patientendaten oder Untersuchungsergebnisse an. Die Verwaltung kann nach Eingang des Antrags Lizenz-, Handelsregister- und Vertragsunterlagen über einen sicheren Kanal anfordern."
  },
  "مثال: 15": {
    "en": "Example: 15",
    "fr": "Exemple : 15",
    "it": "Esempio: 15",
    "de": "Beispiel: 15"
  },
  "مثال: 10": {
    "en": "Example: 10",
    "fr": "Exemple : 10",
    "it": "Esempio: 10",
    "de": "Beispiel: 10"
  },
  "تم استلام الطلب.": {
    "en": "Request received.",
    "fr": "Demande reçue.",
    "it": "Richiesta ricevuta.",
    "de": "Antrag eingegangen."
  },
  "تحقق من صحة عناوين البريد الإلكتروني.": {
    "en": "Please check that the email addresses are valid.",
    "fr": "Veuillez vérifier que les adresses e-mail sont valides.",
    "it": "Verifica che gli indirizzi e-mail siano validi.",
    "de": "Bitte prüfen Sie die Gültigkeit der E-Mail-Adressen."
  },
  "يرجى تعبئة الحقول الإلزامية والموافقة على الإقرار.": {
    "en": "Complete all required fields and accept the declaration.",
    "fr": "Veuillez remplir les champs obligatoires et accepter la déclaration.",
    "it": "Compila i campi obbligatori e accetta la dichiarazione.",
    "de": "Bitte füllen Sie alle Pflichtfelder aus und stimmen Sie der Erklärung zu."
  },
  "تعذر إرسال الطلب حالياً. حاول مجدداً لاحقاً أو تواصل مع إدارة RAFIQ.": {
    "en": "The request could not be submitted at this time. Try again later or contact RAFIQ management.",
    "fr": "La demande n’a pas pu être envoyée pour le moment. Réessayez plus tard ou contactez l’administration RAFIQ.",
    "it": "Impossibile inviare la richiesta al momento. Riprova più tardi o contatta la direzione RAFIQ.",
    "de": "Der Antrag konnte derzeit nicht übermittelt werden. Versuchen Sie es später erneut oder kontaktieren Sie die RAFIQ-Verwaltung."
  }
});

  /* Service-specific hints for the four dynamically rendered partner forms. */
  Object.assign(extraTranslations, {
  "اكتب أنواع التحاليل المتاحة، مثل الدم والكيمياء والهرمونات والفيتامينات والفحوصات المتخصصة، واذكر خدمات سحب العينات إن كانت متوفرة.": {
    "en": "List available tests such as blood tests, chemistry, hormones, vitamins and specialist tests. Mention sample collection if available.",
    "fr": "Indiquez les analyses disponibles : analyses sanguines, biochimie, hormones, vitamines et examens spécialisés. Mentionnez le prélèvement d’échantillons s’il est proposé.",
    "it": "Elenca gli esami disponibili, come analisi del sangue, chimica, ormoni, vitamine ed esami specialistici. Indica se è disponibile il prelievo dei campioni.",
    "de": "Listen Sie verfügbare Tests wie Blutuntersuchungen, Chemie, Hormone, Vitamine und Spezialuntersuchungen auf. Geben Sie an, ob Proben entnommen werden."
  },
  "اذكر أجهزة وتقنيات التحليل، الفحوصات المتخصصة، آلية استلام النتائج، وخدمات سحب العينات أو الفروع إن وجدت. لا تذكر أي بيانات مرضى.": {
    "en": "Describe laboratory equipment and methods, specialist tests, result delivery, and any sample collection or branches. Do not include patient information.",
    "fr": "Décrivez les équipements et techniques d’analyse, les examens spécialisés, la réception des résultats et les services de prélèvement ou antennes éventuels. N’incluez aucune donnée de patient.",
    "it": "Descrivi apparecchiature e tecniche di analisi, esami specialistici, modalità di ricezione dei risultati ed eventuali servizi di prelievo o filiali. Non inserire dati dei pazienti.",
    "de": "Beschreiben Sie Analysegeräte und -verfahren, Spezialuntersuchungen, Ergebnisübermittlung sowie gegebenenfalls Probenentnahme oder Niederlassungen. Keine Patientendaten angeben."
  },
  "اكتب أنواع التصوير المتوفرة مثل الأشعة السينية والسونار والطبقي المحوري والرنين المغناطيسي وتصوير الثدي، بحسب تجهيزات المركز.": {
    "en": "List available imaging services such as X-rays, ultrasound, CT, MRI and mammography, according to the centre’s equipment.",
    "fr": "Indiquez les examens disponibles : radiographie, échographie, scanner, IRM et mammographie, selon l’équipement du centre.",
    "it": "Elenca gli esami disponibili, come radiografie, ecografie, TC, risonanza magnetica e mammografia, in base alle apparecchiature del centro.",
    "de": "Listen Sie verfügbare Bildgebungsverfahren wie Röntgen, Ultraschall, CT, MRT und Mammographie entsprechend der Ausstattung des Zentrums auf."
  },
  "اذكر أنواع أجهزة التصوير المتوفرة، التقارير الطبية، التصوير الرقمي، خدمات التصوير المتنقل إن وجدت، ومناطق التغطية. لا تذكر بيانات مرضى أو مواعيد مؤكدة.": {
    "en": "Describe imaging equipment, medical reports, digital imaging, any mobile imaging services and service areas. Do not include patient data or confirmed appointments.",
    "fr": "Décrivez les équipements d’imagerie, les rapports médicaux, l’imagerie numérique, les services mobiles éventuels et les zones couvertes. N’incluez aucune donnée de patient ni rendez-vous confirmé.",
    "it": "Descrivi le apparecchiature, i referti, l’imaging digitale, eventuali servizi mobili e le aree coperte. Non inserire dati dei pazienti né appuntamenti confermati.",
    "de": "Beschreiben Sie Bildgebungsgeräte, medizinische Berichte, digitale Bildgebung, gegebenenfalls mobile Dienste und Versorgungsgebiete. Keine Patientendaten oder bestätigten Termine angeben."
  },
  "اكتب مجالات العلاج والتأهيل المتوفرة مثل العظام والأعصاب وإصابات الرياضة وتأهيل ما بعد العمليات وعلاج الأطفال، بحسب اختصاص المركز.": {
    "en": "List available treatment and rehabilitation areas, such as orthopaedics, neurology, sports injuries, post-operative rehabilitation and paediatric care.",
    "fr": "Indiquez les domaines proposés : orthopédie, neurologie, blessures sportives, rééducation postopératoire et soins pédiatriques.",
    "it": "Elenca le aree disponibili, come ortopedia, neurologia, infortuni sportivi, riabilitazione post-operatoria e assistenza pediatrica.",
    "de": "Listen Sie verfügbare Bereiche wie Orthopädie, Neurologie, Sportverletzungen, postoperative Rehabilitation und Kindertherapie auf."
  },
  "اذكر الاختصاصات المهنية، أنواع جلسات التأهيل، التجهيزات العلاجية، خدمات العلاج المنزلي إن وجدت، والفئات العمرية التي يخدمها المركز. لا تذكر بيانات مرضى.": {
    "en": "Describe professional specialities, rehabilitation sessions, treatment equipment, any home-therapy services and age groups served. Do not include patient information.",
    "fr": "Décrivez les spécialités, les séances de rééducation, les équipements thérapeutiques, les éventuels soins à domicile et les tranches d’âge prises en charge. N’incluez aucune donnée de patient.",
    "it": "Descrivi specialità, sedute riabilitative, attrezzature terapeutiche, eventuali servizi domiciliari e fasce d’età assistite. Non inserire dati dei pazienti.",
    "de": "Beschreiben Sie Fachgebiete, Rehabilitationssitzungen, Therapieausstattung, gegebenenfalls häusliche Therapieangebote und betreute Altersgruppen. Keine Patientendaten angeben."
  },
  "اكتب فئات المنتجات مع توضيح ما إذا كانت للبيع أو التأجير، مثل الكراسي المتحركة والأسرة الطبية وأجهزة الأكسجين وأجهزة المراقبة ومستلزمات الرعاية.": {
    "en": "List product categories and indicate whether each is for sale or rental, such as wheelchairs, medical beds, oxygen devices, monitors and care supplies.",
    "fr": "Indiquez les catégories de produits et précisez s’ils sont à vendre ou à louer : fauteuils roulants, lits médicalisés, appareils à oxygène, moniteurs et matériel de soins.",
    "it": "Elenca le categorie di prodotti e specifica se sono in vendita o a noleggio, come sedie a rotelle, letti medicali, dispositivi per ossigeno, monitor e forniture per l’assistenza.",
    "de": "Listen Sie Produktkategorien auf und geben Sie an, ob sie verkauft oder vermietet werden, z. B. Rollstühle, Pflegebetten, Sauerstoffgeräte, Monitore und Pflegebedarf."
  },
  "اذكر العلامات التجارية والموديلات والفئات المتاحة للبيع أو التأجير، وخدمات التوصيل والتركيب والصيانة والضمان ومناطق التغطية. لا تضع أسعاراً نهائية أو عروضاً منشورة هنا.": {
    "en": "List brands, models and categories for sale or rental, plus delivery, installation, maintenance, warranty and service areas. Do not enter final prices or published offers here.",
    "fr": "Indiquez les marques, modèles et catégories disponibles à la vente ou à la location, ainsi que la livraison, l’installation, la maintenance, les garanties et les zones couvertes. N’indiquez pas de prix définitifs ni d’offres publiées ici.",
    "it": "Indica marchi, modelli e categorie disponibili per vendita o noleggio, oltre a consegna, installazione, manutenzione, garanzia e aree coperte. Non inserire prezzi definitivi o offerte pubblicate.",
    "de": "Listen Sie Marken, Modelle und Kategorien zum Verkauf oder zur Vermietung sowie Lieferung, Installation, Wartung, Garantie und Versorgungsgebiete auf. Keine endgültigen Preise oder veröffentlichten Angebote eintragen."
  }
});

  /* Emoji-prefixed variants used by homepage cards and menu entries. */
  Object.assign(extraTranslations, {
  "🏥 دليل المستشفيات": {
    "en": "🏥 Hospitals directory",
    "fr": "🏥 Annuaire des hôpitaux",
    "it": "🏥 Elenco degli ospedali",
    "de": "🏥 Krankenhausverzeichnis"
  },
  "💊 دليل الأدوية والصيدليات": {
    "en": "💊 Medicines and pharmacies directory",
    "fr": "💊 Annuaire des médicaments et des pharmacies",
    "it": "💊 Elenco di medicinali e farmacie",
    "de": "💊 Verzeichnis für Medikamente und Apotheken"
  },
  "🗺️ خريطة لبنان التفاعلية": {
    "en": "🗺️ Interactive map of Lebanon",
    "fr": "🗺️ Carte interactive du Liban",
    "it": "🗺️ Mappa interattiva del Libano",
    "de": "🗺️ Interaktive Libanon-Karte"
  },
  "👵 رعاية كبار السن والعائلة": {
    "en": "👵 Elderly and family care",
    "fr": "👵 Soins aux personnes âgées et aux familles",
    "it": "👵 Assistenza agli anziani e alle famiglie",
    "de": "👵 Senioren- und Familienpflege"
  },
  "📚 المكتبة الطبية والعلمية": {
    "en": "📚 Medical and scientific library",
    "fr": "📚 Bibliothèque médicale et scientifique",
    "it": "📚 Biblioteca medica e scientifica",
    "de": "📚 Medizinische und wissenschaftliche Bibliothek"
  },
  "🛡️ مساعد سلامة الغذاء والحساسية": {
    "en": "🛡️ Food safety and allergy assistant",
    "fr": "🛡️ Assistant sécurité alimentaire et allergies",
    "it": "🛡️ Assistente sicurezza alimentare e allergie",
    "de": "🛡️ Assistent für Lebensmittelsicherheit und Allergien"
  },
  "🚶 تحدّي المشي المجتمعي": {
    "en": "🚶 Community walking challenge",
    "fr": "🚶 Défi de marche communautaire",
    "it": "🚶 Sfida di camminata della comunità",
    "de": "🚶 Community-Walking-Challenge"
  },
  "🥗 التغذية الصحية وحساب السعرات": {
    "en": "🥗 Healthy nutrition and calorie tracking",
    "fr": "🥗 Nutrition saine et suivi des calories",
    "it": "🥗 Nutrizione sana e conteggio calorie",
    "de": "🥗 Gesunde Ernährung und Kalorienzählung"
  },
  "📰 أخبار ومقالات RAFIQ": {
    "en": "📰 RAFIQ news and articles",
    "fr": "📰 Actualités et articles RAFIQ",
    "it": "📰 Notizie e articoli RAFIQ",
    "de": "📰 RAFIQ-Nachrichten und Artikel"
  },
  "💊 خدمة معلوماتية جديدة قيد الإطلاق": {
    "en": "💊 New information service launching soon",
    "fr": "💊 Nouveau service d’information bientôt disponible",
    "it": "💊 Nuovo servizio informativo in arrivo",
    "de": "💊 Neuer Informationsdienst in Kürze"
  },
  "📲 تثبيت تطبيق RAFIQ": {
    "en": "📲 Install the RAFIQ app",
    "fr": "📲 Installer l’application RAFIQ",
    "it": "📲 Installa l’app RAFIQ",
    "de": "📲 RAFIQ-App installieren"
  },
  "🔬 مساحة المعرفة والبحث الطبي في RAFIQ": {
    "en": "🔬 RAFIQ medical knowledge and research",
    "fr": "🔬 Espace de connaissance et de recherche médicale RAFIQ",
    "it": "🔬 Spazio RAFIQ di conoscenza e ricerca medica",
    "de": "🔬 RAFIQ-Wissens- und medizinischer Forschungsbereich"
  },
  "🔎 افتح دليل الأدوية والصيدليات": {
    "en": "🔎 Open the medicines and pharmacies directory",
    "fr": "🔎 Ouvrir l’annuaire des médicaments et des pharmacies",
    "it": "🔎 Apri l’elenco di medicinali e farmacie",
    "de": "🔎 Verzeichnis für Medikamente und Apotheken öffnen"
  }
});

  /* Additional exact-match translations for remaining partner form and portal runtime text. */
  Object.assign(extraTranslations, {
    "هذا نموذج طلب إدراج وتعاقد للمؤسسات والجهات الصحية فقط. إرسال الطلب لا يعني قبول المركز أو نشره؛ تراجع إدارة RAFIQ المعلومات وتتواصل مع الجهة لاستكمال التحقق والعقد.": {
      "en": "This is a listing and contracting application for healthcare institutions only. Submission does not mean acceptance or publication; RAFIQ management reviews the information and contacts the institution to complete verification and contracting.",
      "fr": "Ce formulaire de référencement et de contractualisation est réservé aux établissements de santé. L’envoi ne vaut ni acceptation ni publication ; l’administration de RAFIQ examine les informations et contacte l’établissement pour terminer la vérification et la contractualisation.",
      "it": "Questo modulo di inserimento e convenzionamento è riservato agli enti sanitari. L’invio non comporta accettazione o pubblicazione; la direzione RAFIQ esamina le informazioni e contatta l’ente per completare la verifica e l’accordo.",
      "de": "Dieses Aufnahme- und Vertragsformular ist ausschließlich für Gesundheitseinrichtungen bestimmt. Die Einreichung bedeutet keine Annahme oder Veröffentlichung; die RAFIQ-Verwaltung prüft die Angaben und kontaktiert die Einrichtung zur Verifizierung und zum Vertragsabschluss."
    },
    "إرسال طلب تسجيل المؤسسة إلى RAFIQ": {
      "en": "Submit institution registration request to RAFIQ",
      "fr": "Envoyer la demande d’inscription de l’établissement à RAFIQ",
      "it": "Invia la richiesta di registrazione dell’ente a RAFIQ",
      "de": "Registrierungsantrag der Einrichtung an RAFIQ senden"
    },
    "جارٍ إرسال الطلب…": {
      "en": "Submitting request…",
      "fr": "Envoi de la demande…",
      "it": "Invio della richiesta…",
      "de": "Antrag wird gesendet…"
    },
    "تم إرسال طلبك بنجاح. رقم المتابعة:": {
      "en": "Your request was submitted successfully. Reference number:",
      "fr": "Votre demande a été envoyée. Numéro de suivi :",
      "it": "La richiesta è stata inviata correttamente. Numero di riferimento:",
      "de": "Ihr Antrag wurde erfolgreich übermittelt. Referenznummer:"
    },
    ". ستراجع الإدارة البيانات وتتواصل مع الشخص المسؤول.": {
      "en": ". Management will review the information and contact the responsible person.",
      "fr": ". L’administration examinera les informations et contactera la personne responsable.",
      "it": ". La direzione esaminerà le informazioni e contatterà il referente.",
      "de": ". Die Verwaltung prüft die Angaben und kontaktiert die zuständige Person."
    },
    "تم استلام طلب حديث باستخدام بيانات التواصل نفسها. يرجى الانتظار أو التواصل مع الإدارة.": {
      "en": "A recent request using the same contact details has already been received. Please wait or contact management.",
      "fr": "Une demande récente utilisant les mêmes coordonnées a déjà été reçue. Veuillez patienter ou contacter l’administration.",
      "it": "È già stata ricevuta una richiesta recente con gli stessi recapiti. Attendi o contatta la direzione.",
      "de": "Ein kürzlich eingereichter Antrag mit denselben Kontaktdaten ist bereits eingegangen. Bitte warten Sie oder wenden Sie sich an die Verwaltung."
    },
    "عكار": {
      "en": "Akkar",
      "fr": "Akkar",
      "it": "Akkar",
      "de": "Akkar"
    },
    "طرابلس": {
      "en": "Tripoli",
      "fr": "Tripoli",
      "it": "Tripoli",
      "de": "Tripolis"
    },
    "المنية": {
      "en": "Minieh",
      "fr": "Minieh",
      "it": "Minieh",
      "de": "Minieh"
    },
    "الضنية": {
      "en": "Danniyeh",
      "fr": "Danniyeh",
      "it": "Dinniyeh",
      "de": "Dinniyeh"
    },
    "زغرتا": {
      "en": "Zgharta",
      "fr": "Zgharta",
      "it": "Zgharta",
      "de": "Zgharta"
    },
    "إهدن": {
      "en": "Ehden",
      "fr": "Ehden",
      "it": "Ehden",
      "de": "Ehden"
    },
    "الكورة": {
      "en": "Koura",
      "fr": "Koura",
      "it": "Koura",
      "de": "Koura"
    },
    "بشري": {
      "en": "Bsharri",
      "fr": "Bcharré",
      "it": "Bsharri",
      "de": "Bcharre"
    },
    "مجدليا": {
      "en": "Majdalaya",
      "fr": "Majdalaya",
      "it": "Majdalaya",
      "de": "Majdalaya"
    },
    "أبي سمراء": {
      "en": "Abi Samra",
      "fr": "Abi Samra",
      "it": "Abi Samra",
      "de": "Abi Samra"
    },
    "بيروت": {
      "en": "Beirut",
      "fr": "Beyrouth",
      "it": "Beirut",
      "de": "Beirut"
    },
    "جبل لبنان": {
      "en": "Mount Lebanon",
      "fr": "Mont-Liban",
      "it": "Monte Libano",
      "de": "Libanonberg"
    },
    "كسروان": {
      "en": "Keserwan",
      "fr": "Kesrouan",
      "it": "Keserwan",
      "de": "Keserwan"
    },
    "جبيل": {
      "en": "Byblos",
      "fr": "Byblos",
      "it": "Biblo",
      "de": "Byblos"
    },
    "البقاع": {
      "en": "Bekaa",
      "fr": "Békaa",
      "it": "Beqaa",
      "de": "Bekaa"
    },
    "بعلبك الهرمل": {
      "en": "Baalbek-Hermel",
      "fr": "Baalbek-Hermel",
      "it": "Baalbek-Hermel",
      "de": "Baalbek-Hermel"
    },
    "الجنوب": {
      "en": "South Lebanon",
      "fr": "Liban-Sud",
      "it": "Libano meridionale",
      "de": "Südlibanon"
    },
    "النبطية": {
      "en": "Nabatieh",
      "fr": "Nabatiyeh",
      "it": "Nabatiyeh",
      "de": "Nabatäa"
    },
    "منطقة أخرى": {
      "en": "Other area",
      "fr": "Autre région",
      "it": "Altra zona",
      "de": "Anderes Gebiet"
    },
    "تعذر إنشاء معرّف آمن لهذا الجهاز.": {
      "en": "Could not create a secure identifier for this device.",
      "fr": "Impossible de créer un identifiant sécurisé pour cet appareil.",
      "it": "Impossibile creare un identificativo sicuro per questo dispositivo.",
      "de": "Für dieses Gerät konnte keine sichere Kennung erstellt werden."
    },
    "جهاز المدير": {
      "en": "Administrator device",
      "fr": "Appareil de l’administrateur",
      "it": "Dispositivo amministratore",
      "de": "Administratorgerät"
    },
    "تعذر تسجيل هذا الجهاز. فعّل التخزين المحلي في المتصفح ثم أعد المحاولة.": {
      "en": "Could not register this device. Enable browser local storage and try again.",
      "fr": "Impossible d’enregistrer cet appareil. Activez le stockage local du navigateur puis réessayez.",
      "it": "Impossibile registrare questo dispositivo. Attiva l’archiviazione locale del browser e riprova.",
      "de": "Dieses Gerät konnte nicht registriert werden. Aktivieren Sie den lokalen Browserspeicher und versuchen Sie es erneut."
    },
    "جهاز غير محدد": {
      "en": "Unknown device",
      "fr": "Appareil non identifié",
      "it": "Dispositivo sconosciuto",
      "de": "Unbekanntes Gerät"
    },
    "تعذر التحقق من حد الأجهزة المسموح به. لا يمكن استخدام البوابة حتى تفعيل تسجيل الجهازين من الإدارة.": {
      "en": "Could not verify the device limit. The portal cannot be used until device registration is enabled by management.",
      "fr": "Impossible de vérifier la limite d’appareils. Le portail reste inaccessible jusqu’à l’activation de l’enregistrement des appareils par l’administration.",
      "it": "Impossibile verificare il limite dei dispositivi. Il portale non può essere utilizzato finché la direzione non abilita la registrazione dei dispositivi.",
      "de": "Das Gerätelimit konnte nicht überprüft werden. Das Portal kann erst genutzt werden, wenn die Verwaltung die Geräteregistrierung aktiviert."
    },
    "وصل المركز إلى الحد الأقصى: جهازان مسجلان. تواصل مع الإدارة لإلغاء ربط جهاز قديم.": {
      "en": "The centre has reached its limit: two devices are registered. Contact management to unlink an old device.",
      "fr": "Le centre a atteint sa limite : deux appareils sont enregistrés. Contactez l’administration pour dissocier un ancien appareil.",
      "it": "Il centro ha raggiunto il limite: sono registrati due dispositivi. Contatta la direzione per scollegare un vecchio dispositivo.",
      "de": "Das Zentrum hat sein Limit erreicht: Zwei Geräte sind registriert. Wenden Sie sich an die Verwaltung, um ein altes Gerät zu entkoppeln."
    },
    "المراكز المسجلة": {
      "en": "Registered centres",
      "fr": "Centres enregistrés",
      "it": "Centri registrati",
      "de": "Registrierte Zentren"
    },
    "مراكز بعقود فعالة": {
      "en": "Centres with active contracts",
      "fr": "Centres avec contrats actifs",
      "it": "Centri con contratti attivi",
      "de": "Zentren mit aktiven Verträgen"
    },
    "إجمالي الإحالات": {
      "en": "Total referrals",
      "fr": "Total des recommandations",
      "it": "Totale segnalazioni",
      "de": "Empfehlungen insgesamt"
    },
    "معاملات مكتملة": {
      "en": "Completed transactions",
      "fr": "Transactions terminées",
      "it": "Transazioni completate",
      "de": "Abgeschlossene Transaktionen"
    },
    "لا توجد إشعارات محفوظة حالياً.": {
      "en": "There are no saved notifications at this time.",
      "fr": "Aucune notification enregistrée pour le moment.",
      "it": "Al momento non ci sono notifiche salvate.",
      "de": "Derzeit sind keine Benachrichtigungen gespeichert."
    },
    "رمز QR غير مكتمل أو غير صالح.": {
      "en": "The QR code is incomplete or invalid.",
      "fr": "Le code QR est incomplet ou invalide.",
      "it": "Il codice QR è incompleto o non valido.",
      "de": "Der QR-Code ist unvollständig oder ungültig."
    },
    "تعذر تحميل بيانات الإشراف:": {
      "en": "Could not load supervisor data:",
      "fr": "Impossible de charger les données de supervision :",
      "it": "Impossibile caricare i dati di supervisione:",
      "de": "Betreuungsdaten konnten nicht geladen werden:"
    },
    "تحقق من صلاحيات قاعدة البيانات.": {
      "en": "Check the database permissions.",
      "fr": "Vérifiez les autorisations de la base de données.",
      "it": "Verifica i permessi del database.",
      "de": "Überprüfen Sie die Datenbankberechtigungen."
    },
    "لا توجد طلبات تسجيل واردة لهذا الاختصاص حالياً.": {
      "en": "There are currently no registration requests for this specialty.",
      "fr": "Aucune demande d’inscription n’est actuellement reçue pour cette spécialité.",
      "it": "Al momento non ci sono richieste di registrazione per questa specialità.",
      "de": "Für dieses Fachgebiet liegen derzeit keine Registrierungsanträge vor."
    },
    "لا توجد طلبات تطابق عوامل التصفية الحالية. غيّر الاختصاص أو الحالة أو عبارة البحث.": {
      "en": "No requests match the current filters. Change the specialty, status or search term.",
      "fr": "Aucune demande ne correspond aux filtres actuels. Modifiez la spécialité, le statut ou le terme recherché.",
      "it": "Nessuna richiesta corrisponde ai filtri attuali. Modifica la specialità, lo stato o il termine di ricerca.",
      "de": "Keine Anträge entsprechen den aktuellen Filtern. Ändern Sie Fachgebiet, Status oder Suchbegriff."
    }
  });

  /* Additional administrator and centre-portal labels; exact-match translation through the existing engine. */
  Object.assign(extraTranslations, {
    "قيد المراجعة": {
      "en": "Under review",
      "fr": "En cours d’examen",
      "it": "In revisione",
      "de": "In Prüfung"
    },
    "مقبول": {
      "en": "Approved",
      "fr": "Approuvé",
      "it": "Approvato",
      "de": "Genehmigt"
    },
    "مرفوض": {
      "en": "Rejected",
      "fr": "Refusé",
      "it": "Rifiutato",
      "de": "Abgelehnt"
    },
    "نشاط التثبيت خلال آخر 7 أيام": {
      "en": "Install activity in the last 7 days",
      "fr": "Activité d’installation au cours des 7 derniers jours",
      "it": "Attività di installazione negli ultimi 7 giorni",
      "de": "Installationsaktivität der letzten 7 Tage"
    },
    "تعذر تحميل طلبات CV:": {
      "en": "Could not load CV requests:",
      "fr": "Impossible de charger les demandes de CV :",
      "it": "Impossibile caricare le richieste CV:",
      "de": "CV-Anfragen konnten nicht geladen werden:"
    },
    "لا توجد ملفات CV أو إثباتات دفع بعد.": {
      "en": "There are no CV files or payment proofs yet.",
      "fr": "Aucun fichier CV ni justificatif de paiement pour le moment.",
      "it": "Non ci sono ancora file CV o prove di pagamento.",
      "de": "Es liegen noch keine Lebenslaufdateien oder Zahlungsnachweise vor."
    },
    "لا توجد ملفات مرفوعة لهذا الطلب.": {
      "en": "No files have been uploaded for this request.",
      "fr": "Aucun fichier n’a été téléversé pour cette demande.",
      "it": "Non sono stati caricati file per questa richiesta.",
      "de": "Für diese Anfrage wurden keine Dateien hochgeladen."
    },
    "سبب رفض ملف CV (اختياري):": {
      "en": "Reason for rejecting the CV file (optional):",
      "fr": "Motif du rejet du fichier CV (facultatif) :",
      "it": "Motivo del rifiuto del file CV (facoltativo):",
      "de": "Grund für die Ablehnung der CV-Datei (optional):"
    },
    "ملاحظات اعتماد ملف CV (اختياري):": {
      "en": "CV approval notes (optional):",
      "fr": "Notes d’approbation du CV (facultatif) :",
      "it": "Note per l’approvazione del CV (facoltativo):",
      "de": "Anmerkungen zur Freigabe des Lebenslaufs (optional):"
    },
    "ملاحظات المراجعة (اختياري):": {
      "en": "Review notes (optional):",
      "fr": "Notes de révision (facultatif) :",
      "it": "Note di revisione (facoltativo):",
      "de": "Prüfhinweise (optional):"
    },
    "تم اعتماد ملف CV وCover Letter. سيتم التواصل يدويًا عند الحاجة.": {
      "en": "The CV and cover letter file has been approved. We will contact the applicant manually if needed.",
      "fr": "Le CV et la lettre de motivation ont été approuvés. Nous contacterons le candidat manuellement si nécessaire.",
      "it": "Il CV e la lettera di presentazione sono stati approvati. Se necessario, il contatto avverrà manualmente.",
      "de": "Lebenslauf und Anschreiben wurden freigegeben. Bei Bedarf erfolgt eine manuelle Kontaktaufnahme."
    },
    "تم حفظ رفض ملف CV في الأرشيف.": {
      "en": "The CV rejection was saved in the archive.",
      "fr": "Le refus du CV a été enregistré dans les archives.",
      "it": "Il rifiuto del CV è stato salvato nell’archivio.",
      "de": "Die Ablehnung des Lebenslaufs wurde im Archiv gespeichert."
    },
    "تم وضع ملف CV قيد المراجعة. لا تُرسل رسائل تلقائية.": {
      "en": "The CV file was placed under review. No automatic messages are sent.",
      "fr": "Le CV a été placé en cours d’examen. Aucun message automatique n’est envoyé.",
      "it": "Il CV è stato messo in revisione. Non vengono inviati messaggi automatici.",
      "de": "Der Lebenslauf wurde zur Prüfung vorgemerkt. Es werden keine automatischen Nachrichten gesendet."
    },
    "لا توجد ملفات CV معتمدة حاليًا.": {
      "en": "There are no approved CV files at this time.",
      "fr": "Aucun CV n’est actuellement approuvé.",
      "it": "Al momento non ci sono file CV approvati.",
      "de": "Derzeit sind keine Lebensläufe freigegeben."
    },
    "المختبرات": {
      "en": "Laboratories",
      "fr": "Laboratoires",
      "it": "Laboratori",
      "de": "Labore"
    },
    "مراكز التصوير الطبي": {
      "en": "Medical imaging centres",
      "fr": "Centres d’imagerie médicale",
      "it": "Centri di diagnostica per immagini",
      "de": "Medizinische Bildgebungszentren"
    },
    "بيع وتأجير المعدات الطبية": {
      "en": "Medical equipment sales and rental",
      "fr": "Vente et location de matériel médical",
      "it": "Vendita e noleggio di attrezzature mediche",
      "de": "Verkauf und Vermietung medizinischer Geräte"
    },
    "مراكز العلاج الفيزيائي": {
      "en": "Physiotherapy centres",
      "fr": "Centres de physiothérapie",
      "it": "Centri di fisioterapia",
      "de": "Physiotherapiezentren"
    },
    "منشور": {
      "en": "Published",
      "fr": "Publié",
      "it": "Pubblicato",
      "de": "Veröffentlicht"
    },
    "مسودة": {
      "en": "Draft",
      "fr": "Brouillon",
      "it": "Bozza",
      "de": "Entwurf"
    },
    "مخفي": {
      "en": "Hidden",
      "fr": "Masqué",
      "it": "Nascosto",
      "de": "Ausgeblendet"
    },
    "غير محدد": {
      "en": "Unspecified",
      "fr": "Non précisé",
      "it": "Non specificato",
      "de": "Nicht angegeben"
    },
    "عقد ساري": {
      "en": "Active contract",
      "fr": "Contrat actif",
      "it": "Contratto attivo",
      "de": "Aktiver Vertrag"
    },
    "بانتظار الاتفاق": {
      "en": "Awaiting agreement",
      "fr": "En attente d’accord",
      "it": "In attesa dell’accordo",
      "de": "Vereinbarung ausstehend"
    },
    "قيد التفاوض": {
      "en": "Under negotiation",
      "fr": "En négociation",
      "it": "In trattativa",
      "de": "In Verhandlung"
    },
    "موقوف": {
      "en": "Suspended",
      "fr": "Suspendu",
      "it": "Sospeso",
      "de": "Ausgesetzt"
    },
    "منتهٍ": {
      "en": "Expired",
      "fr": "Expiré",
      "it": "Scaduto",
      "de": "Abgelaufen"
    },
    "الاختصاص:": {
      "en": "Specialty:",
      "fr": "Spécialité :",
      "it": "Specialità:",
      "de": "Fachgebiet:"
    },
    "المنطقة:": {
      "en": "Area:",
      "fr": "Région :",
      "it": "Zona:",
      "de": "Gebiet:"
    },
    "العنوان:": {
      "en": "Address:",
      "fr": "Adresse :",
      "it": "Indirizzo:",
      "de": "Adresse:"
    },
    "الهاتف:": {
      "en": "Phone:",
      "fr": "Téléphone :",
      "it": "Telefono:",
      "de": "Telefon:"
    },
    "واتساب:": {
      "en": "WhatsApp:",
      "fr": "WhatsApp :",
      "it": "WhatsApp:",
      "de": "WhatsApp:"
    },
    "الموقع:": {
      "en": "Website:",
      "fr": "Site web :",
      "it": "Sito web:",
      "de": "Website:"
    },
    "مسؤول الفواتير:": {
      "en": "Billing contact:",
      "fr": "Contact facturation :",
      "it": "Referente fatturazione:",
      "de": "Rechnungskontakt:"
    },
    "بريد الفواتير:": {
      "en": "Billing email:",
      "fr": "E-mail de facturation :",
      "it": "E-mail fatturazione:",
      "de": "Rechnungs-E-Mail:"
    },
    "التعاقد:": {
      "en": "Contract:",
      "fr": "Contrat :",
      "it": "Contratto:",
      "de": "Vertrag:"
    },
    "النشر:": {
      "en": "Publication:",
      "fr": "Publication :",
      "it": "Pubblicazione:",
      "de": "Veröffentlichung:"
    },
    "التسوية:": {
      "en": "Settlement:",
      "fr": "Règlement :",
      "it": "Liquidazione:",
      "de": "Abrechnung:"
    },
    "يومية": {
      "en": "Daily",
      "fr": "Quotidien",
      "it": "Giornaliera",
      "de": "Täglich"
    },
    "أسبوعية": {
      "en": "Weekly",
      "fr": "Hebdomadaire",
      "it": "Settimanale",
      "de": "Wöchentlich"
    },
    "وصف المركز:": {
      "en": "Centre description:",
      "fr": "Description du centre :",
      "it": "Descrizione del centro:",
      "de": "Beschreibung des Zentrums:"
    },
    "الخدمات:": {
      "en": "Services:",
      "fr": "Services :",
      "it": "Servizi:",
      "de": "Dienstleistungen:"
    },
    "المسؤولون المرتبطون بهذا المركز": {
      "en": "Users linked to this centre",
      "fr": "Utilisateurs associés à ce centre",
      "it": "Utenti collegati a questo centro",
      "de": "Mit diesem Zentrum verknüpfte Benutzer"
    },
    "مسؤول المؤسسة": {
      "en": "Institution owner",
      "fr": "Responsable de l’établissement",
      "it": "Responsabile dell’ente",
      "de": "Einrichtungsverantwortlicher"
    },
    "موظف المركز": {
      "en": "Centre staff member",
      "fr": "Employé du centre",
      "it": "Dipendente del centro",
      "de": "Mitarbeiter des Zentrums"
    },
    "حساب مرتبط": {
      "en": "Linked account",
      "fr": "Compte associé",
      "it": "Account collegato",
      "de": "Verknüpftes Konto"
    },
    "لا توجد حسابات مسؤولين أو موظفين مرتبطة بهذا المركز حالياً.": {
      "en": "No owner or staff accounts are currently linked to this centre.",
      "fr": "Aucun compte de responsable ou d’employé n’est actuellement associé à ce centre.",
      "it": "Nessun account di responsabile o dipendente è attualmente collegato a questo centro.",
      "de": "Derzeit sind diesem Zentrum keine Verantwortlichen- oder Mitarbeiterkonten zugeordnet."
    },
    "فروع المركز": {
      "en": "Centre branches",
      "fr": "Agences du centre",
      "it": "Filiali del centro",
      "de": "Zweigstellen des Zentrums"
    },
    "لا توجد بيانات فروع محفوظة في سجل هذا المركز حالياً.": {
      "en": "No branch information is currently saved in this centre’s record.",
      "fr": "Aucune information sur les agences n’est actuellement enregistrée dans le dossier de ce centre.",
      "it": "Non sono attualmente salvate informazioni sulle filiali nel record di questo centro.",
      "de": "Im Datensatz dieses Zentrums sind derzeit keine Filialinformationen gespeichert."
    },
    "عروض هذا المركز وأسعاره فقط": {
      "en": "This centre’s offers and prices only",
      "fr": "Offres et tarifs de ce centre uniquement",
      "it": "Solo offerte e prezzi di questo centro",
      "de": "Nur Angebote und Preise dieses Zentrums"
    },
    "لا توجد عروض مسجلة لهذا المركز.": {
      "en": "No offers are registered for this centre.",
      "fr": "Aucune offre n’est enregistrée pour ce centre.",
      "it": "Non ci sono offerte registrate per questo centro.",
      "de": "Für dieses Zentrum sind keine Angebote registriert."
    },
    "رموز QR الخاصة بهذا المركز": {
      "en": "QR codes for this centre",
      "fr": "Codes QR de ce centre",
      "it": "Codici QR di questo centro",
      "de": "QR-Codes für dieses Zentrum"
    },
    "صادر": {
      "en": "Issued",
      "fr": "Émis",
      "it": "Emesso",
      "de": "Ausgestellt"
    },
    "مستعمل": {
      "en": "Redeemed",
      "fr": "Utilisé",
      "it": "Utilizzato",
      "de": "Eingelöst"
    },
    "ملغى": {
      "en": "Cancelled",
      "fr": "Annulé",
      "it": "Annullato",
      "de": "Storniert"
    },
    "منتهي": {
      "en": "Expired",
      "fr": "Expiré",
      "it": "Scaduto",
      "de": "Abgelaufen"
    },
    "لا توجد رموز صادرة لهذا المركز.": {
      "en": "No codes have been issued for this centre.",
      "fr": "Aucun code n’a été émis pour ce centre.",
      "it": "Non sono stati emessi codici per questo centro.",
      "de": "Für dieses Zentrum wurden keine Codes ausgestellt."
    },
    "سجل استعمال هذا المركز": {
      "en": "Usage history for this centre",
      "fr": "Historique d’utilisation de ce centre",
      "it": "Cronologia utilizzi di questo centro",
      "de": "Nutzungsverlauf dieses Zentrums"
    },
    "لا توجد عمليات استعمال مسجلة.": {
      "en": "No redemptions are recorded.",
      "fr": "Aucune utilisation n’est enregistrée.",
      "it": "Non risultano utilizzi registrati.",
      "de": "Es sind keine Einlösungen verzeichnet."
    },
    "عقود ومستندات وأسعار هذا المركز": {
      "en": "Contracts, documents and prices for this centre",
      "fr": "Contrats, documents et tarifs de ce centre",
      "it": "Contratti, documenti e prezzi di questo centro",
      "de": "Verträge, Dokumente und Preise dieses Zentrums"
    },
    "لا توجد مستندات محفوظة لهذا المركز.": {
      "en": "No documents are saved for this centre.",
      "fr": "Aucun document n’est enregistré pour ce centre.",
      "it": "Non ci sono documenti salvati per questo centro.",
      "de": "Für dieses Zentrum sind keine Dokumente gespeichert."
    },
    "لم تبدأ المراجعة": {
      "en": "Not yet reviewed",
      "fr": "Pas encore examiné",
      "it": "Non ancora esaminato",
      "de": "Noch nicht geprüft"
    },
    "قيد التحقق": {
      "en": "Verification in progress",
      "fr": "Vérification en cours",
      "it": "Verifica in corso",
      "de": "Prüfung läuft"
    },
    "تم التحقق من المعلومات المقدمة": {
      "en": "Submitted information verified",
      "fr": "Informations fournies vérifiées",
      "it": "Informazioni fornite verificate",
      "de": "Eingereichte Angaben überprüft"
    },
    "لم يتم التحقق": {
      "en": "Not verified",
      "fr": "Non vérifié",
      "it": "Non verificato",
      "de": "Nicht verifiziert"
    },
    "السجل التجاري / مستند تسجيل المؤسسة": {
      "en": "Commercial register / institution registration document",
      "fr": "Registre du commerce / document d’enregistrement de l’établissement",
      "it": "Registro delle imprese / documento di registrazione dell’ente",
      "de": "Handelsregister / Registrierungsdokument der Einrichtung"
    },
    "صفة الشخص المخوّل بالتواصل": {
      "en": "Authority of the authorised contact person",
      "fr": "Qualité de la personne de contact autorisée",
      "it": "Qualifica del referente autorizzato",
      "de": "Befugnis der bevollmächtigten Kontaktperson"
    },
    "تأكيد عنوان المركز": {
      "en": "Confirm centre address",
      "fr": "Confirmer l’adresse du centre",
      "it": "Conferma l’indirizzo del centro",
      "de": "Adresse des Zentrums bestätigen"
    },
    "مراجعة قائمة الخدمات المقدمة": {
      "en": "Review the list of services offered",
      "fr": "Examiner la liste des services proposés",
      "it": "Esaminare l’elenco dei servizi offerti",
      "de": "Angebotene Dienstleistungen prüfen"
    },
    "التحقق من وسائل التواصل": {
      "en": "Verify contact details",
      "fr": "Vérifier les coordonnées",
      "it": "Verificare i recapiti",
      "de": "Kontaktdaten überprüfen"
    },
    "لا توجد طلبات انتساب مسجلة حتى الآن. ستظهر هنا طلبات المختبرات والأشعة والعلاج الفيزيائي والمعدات الطبية فور إرسالها.": {
      "en": "No partner applications have been registered yet. Laboratory, radiology, physiotherapy and medical equipment applications will appear here when submitted.",
      "fr": "Aucune demande de partenariat n’a encore été enregistrée. Les demandes des laboratoires, centres d’imagerie, centres de physiothérapie et fournisseurs de matériel médical apparaîtront ici dès leur envoi.",
      "it": "Non sono ancora state registrate richieste di adesione. Le richieste di laboratori, centri di radiologia, fisioterapia e attrezzature mediche appariranno qui al momento dell’invio.",
      "de": "Bisher wurden keine Partneranträge registriert. Anträge von Laboren, Radiologiezentren, Physiotherapiezentren und Anbietern medizinischer Geräte erscheinen nach dem Absenden hier."
    }
  });

  /* Complete homepage copy translations: all six supported languages. */
  Object.assign(extraTranslations, {
  "رفيق | RAFIQ": {
    "en": "RAFIQ | Rafiq",
    "fr": "RAFIQ | Rafiq",
    "it": "RAFIQ | Rafiq",
    "de": "RAFIQ | Rafiq",
    "es": "RAFIQ | Rafiq"
  },
  "نصل بالحب والأمان لرعاية العائلة": {
    "en": "Connecting families through care and safety",
    "fr": "Relier les familles grâce aux soins et à la sécurité",
    "it": "Unire le famiglie attraverso la cura e la sicurezza",
    "de": "Wir verbinden Familien durch Fürsorge und Sicherheit",
    "es": "Conectamos a las familias mediante atención y seguridad"
  },
  "استكشف الخدمات": {
    "en": "Explore services",
    "fr": "Découvrir les services",
    "it": "Esplora i servizi",
    "de": "Leistungen entdecken",
    "es": "Explorar los servicios"
  },
  "عن منصة رفيق": {
    "en": "About RAFIQ",
    "fr": "À propos de RAFIQ",
    "it": "Informazioni su RAFIQ",
    "de": "Über RAFIQ",
    "es": "Acerca de RAFIQ"
  },
  "🗺️ استكشف خريطة لبنان": {
    "en": "🗺️ Explore the map of Lebanon",
    "fr": "🗺️ Explorer la carte du Liban",
    "it": "🗺️ Esplora la mappa del Libano",
    "de": "🗺️ Karte des Libanon entdecken",
    "es": "🗺️ Explorar el mapa del Líbano"
  },
  "دليل RAFIQ للمراكز والخدمات الطبية في لبنان": {
    "en": "RAFIQ directory of medical centres and services in Lebanon",
    "fr": "Annuaire RAFIQ des centres et services médicaux au Liban",
    "it": "Elenco RAFIQ dei centri e servizi medici in Libano",
    "de": "RAFIQ-Verzeichnis medizinischer Zentren und Dienste im Libanon",
    "es": "Directorio RAFIQ de centros y servicios médicos en Líbano"
  },
  "يعرّفك بالمستشفيات، والمختبرات، ومراكز الأشعة والتصوير، والعلاج الفيزيائي، وموردي المعدات الطبية. لكل فئة صفحة مستقلة؛ وتُضاف بيانات الجهات والإعلانات بعد التحقق وموافقة الإدارة.": {
    "en": "Find hospitals, laboratories, radiology and imaging centres, physiotherapy centres, and medical equipment suppliers. Each category has its own page; provider details and advertisements are added only after verification and management approval.",
    "fr": "Découvrez les hôpitaux, laboratoires, centres de radiologie et d’imagerie, centres de physiothérapie et fournisseurs de matériel médical. Chaque catégorie possède sa propre page ; les informations et annonces ne sont publiées qu’après vérification et approbation de l’administration.",
    "it": "Scopri ospedali, laboratori, centri di radiologia e diagnostica per immagini, centri di fisioterapia e fornitori di attrezzature mediche. Ogni categoria ha una pagina dedicata; i dati e gli annunci vengono pubblicati solo dopo verifica e approvazione dell’amministrazione.",
    "de": "Finden Sie Krankenhäuser, Labore, Radiologie- und Bildgebungszentren, Physiotherapiezentren und Anbieter medizinischer Geräte. Jede Kategorie hat eine eigene Seite; Angaben und Anzeigen werden erst nach Prüfung und Freigabe durch die Verwaltung veröffentlicht.",
    "es": "Encuentre hospitales, laboratorios médicos, centros de radiología e imagen, centros de fisioterapia y proveedores de equipos médicos. Cada categoría tiene su propia página; los datos y anuncios se publican solo después de la verificación y aprobación de la administración."
  },
  "💊 خدمة معلوماتية جديدة قيد الإطلاق": {
    "en": "💊 New information service coming soon",
    "fr": "💊 Nouveau service d’information bientôt disponible",
    "it": "💊 Nuovo servizio informativo in arrivo",
    "de": "💊 Neuer Informationsdienst in Kürze",
    "es": "💊 Nuevo servicio informativo próximamente"
  },
  "دليل الأدوية والصيدليات في لبنان": {
    "en": "Medicine and pharmacy directory in Lebanon",
    "fr": "Annuaire des médicaments et des pharmacies au Liban",
    "it": "Elenco di farmaci e farmacie in Libano",
    "de": "Arzneimittel- und Apothekenverzeichnis im Libanon",
    "es": "Directorio de medicamentos y farmacias en Líbano"
  },
  "ابحث عن معلومات الأدوية واطّلع على بلاغات توافر الصيدليات التي تراجعها إدارة RAFIQ وتنشرها بعد التحقق. لا يمثل البلاغ حجزاً أو ضماناً للمخزون.": {
    "en": "Search medicine information and view pharmacy availability notices reviewed and published by RAFIQ management after verification. A notice is not a reservation or a guarantee of stock.",
    "fr": "Recherchez des informations sur les médicaments et consultez les avis de disponibilité des pharmacies, vérifiés et publiés par l’administration RAFIQ. Un avis ne constitue ni une réservation ni une garantie de stock.",
    "it": "Cerca informazioni sui medicinali e consulta gli avvisi di disponibilità delle farmacie verificati e pubblicati dall’amministrazione RAFIQ. L’avviso non costituisce una prenotazione né una garanzia di scorte.",
    "de": "Suchen Sie nach Arzneimittelinformationen und sehen Sie von der RAFIQ-Verwaltung geprüfte und veröffentlichte Verfügbarkeitsmeldungen von Apotheken. Eine Meldung ist weder eine Reservierung noch eine Bestandszusage.",
    "es": "Busque información sobre medicamentos y consulte avisos de disponibilidad de farmacias revisados y publicados por la administración de RAFIQ tras su verificación. El aviso no constituye una reserva ni garantiza existencias."
  },
  "🔎 افتح دليل الأدوية والصيدليات": {
    "en": "🔎 Open the medicine and pharmacy directory",
    "fr": "🔎 Ouvrir l’annuaire des médicaments et pharmacies",
    "it": "🔎 Apri l’elenco di farmaci e farmacie",
    "de": "🔎 Arzneimittel- und Apothekenverzeichnis öffnen",
    "es": "🔎 Abrir el directorio de medicamentos y farmacias"
  },
  "المعلومات للتوعية والاطلاع فقط. لا يوصي RAFIQ بتغيير الدواء أو الجرعة، ويجب التأكد من التوافر مباشرة من الصيدلية.": {
    "en": "This information is for awareness only. RAFIQ does not recommend changing medication or dosage. Confirm availability directly with the pharmacy.",
    "fr": "Ces informations sont fournies à titre indicatif. RAFIQ ne recommande aucune modification du médicament ou de la dose. Vérifiez la disponibilité directement auprès de la pharmacie.",
    "it": "Queste informazioni hanno solo scopo divulgativo. RAFIQ non consiglia di modificare farmaci o dosaggi. Verifica la disponibilità direttamente con la farmacia.",
    "de": "Diese Informationen dienen ausschließlich der Orientierung. RAFIQ empfiehlt keine Änderung von Medikamenten oder Dosierungen. Bitte bestätigen Sie die Verfügbarkeit direkt bei der Apotheke.",
    "es": "Esta información es solo orientativa. RAFIQ no recomienda cambiar medicamentos ni dosis. Confirme la disponibilidad directamente con la farmacia."
  },
  "🔬 مساحة المعرفة والبحث الطبي في RAFIQ": {
    "en": "🔬 RAFIQ medical knowledge and research",
    "fr": "🔬 Espace de connaissances et de recherche médicale RAFIQ",
    "it": "🔬 Spazio RAFIQ per conoscenza e ricerca medica",
    "de": "🔬 RAFIQ-Bereich für medizinisches Wissen und Forschung",
    "es": "🔬 Espacio de conocimiento e investigación médica de RAFIQ"
  },
  "الدراسات السريرية في لبنان": {
    "en": "Clinical studies in Lebanon",
    "fr": "Études cliniques au Liban",
    "it": "Studi clinici in Libano",
    "de": "Klinische Studien im Libanon",
    "es": "Estudios clínicos en Líbano"
  },
  "بوابة معلوماتية تساعد الطلاب والباحثين والعائلات والمهتمين على اكتشاف الدراسات السريرية المسجلة التي لديها مواقع دراسة في لبنان، وفهم موضوع كل دراسة ومعلوماتها المنشورة.": {
    "en": "An information portal helping students, researchers, families and interested readers discover registered clinical studies with study locations in Lebanon and understand each study's topic and published information.",
    "fr": "Un portail d’information qui aide les étudiants, chercheurs, familles et personnes intéressées à découvrir les études cliniques enregistrées ayant des sites d’étude au Liban et à comprendre leur sujet et les informations publiées.",
    "it": "Un portale informativo che aiuta studenti, ricercatori, famiglie e interessati a scoprire gli studi clinici registrati con sedi di studio in Libano e a comprenderne l’argomento e le informazioni pubblicate.",
    "de": "Ein Informationsportal, das Studierenden, Forschenden, Familien und Interessierten hilft, registrierte klinische Studien mit Studienorten im Libanon zu entdecken und deren Themen sowie veröffentlichte Informationen zu verstehen.",
    "es": "Portal informativo que ayuda a estudiantes, investigadores, familias y personas interesadas a descubrir estudios clínicos registrados con centros de estudio en Líbano y comprender sus temas y la información publicada."
  },
  "🎓 للطلاب والباحثين": {
    "en": "🎓 For students and researchers",
    "fr": "🎓 Pour les étudiants et chercheurs",
    "it": "🎓 Per studenti e ricercatori",
    "de": "🎓 Für Studierende und Forschende",
    "es": "🎓 Para estudiantes e investigadores"
  },
  "مصدر منظم لاستكشاف الأبحاث والدراسات السريرية ودعم الاطلاع والتعلم.": {
    "en": "A structured resource for exploring research and clinical studies and supporting learning.",
    "fr": "Une ressource structurée pour explorer la recherche et les études cliniques et soutenir l’apprentissage.",
    "it": "Una risorsa organizzata per esplorare ricerche e studi clinici e favorire l’apprendimento.",
    "de": "Eine strukturierte Ressource zur Erkundung von Forschung und klinischen Studien und zur Unterstützung des Lernens.",
    "es": "Un recurso organizado para explorar investigaciones y estudios clínicos y apoyar el aprendizaje."
  },
  "👨‍👩‍👧 للعائلات": {
    "en": "👨‍👩‍👧 For families",
    "fr": "👨‍👩‍👧 Pour les familles",
    "it": "👨‍👩‍👧 Per le famiglie",
    "de": "👨‍👩‍👧 Für Familien",
    "es": "👨‍👩‍👧 Para las familias"
  },
  "معلومات أولية تساعد على فهم الدراسات المنشورة والجهات البحثية المرتبطة بها.": {
    "en": "Introductory information to help understand published studies and the research organisations involved.",
    "fr": "Des informations initiales pour comprendre les études publiées et les organismes de recherche concernés.",
    "it": "Informazioni introduttive per comprendere gli studi pubblicati e gli enti di ricerca coinvolti.",
    "de": "Erste Informationen zum Verständnis veröffentlichter Studien und der beteiligten Forschungseinrichtungen.",
    "es": "Información inicial para comprender los estudios publicados y las entidades de investigación relacionadas."
  },
  "🌍 للمهتمين بالصحة": {
    "en": "🌍 For people interested in health",
    "fr": "🌍 Pour les personnes intéressées par la santé",
    "it": "🌍 Per chi è interessato alla salute",
    "de": "🌍 Für Gesundheitsinteressierte",
    "es": "🌍 Para personas interesadas en la salud"
  },
  "نافذة لاكتشاف الأبحاث الطبية الجارية والمسجلة ذات الصلة بلبنان.": {
    "en": "A window into ongoing and registered medical research related to Lebanon.",
    "fr": "Une fenêtre sur les recherches médicales en cours et enregistrées liées au Liban.",
    "it": "Una finestra sulle ricerche mediche in corso e registrate relative al Libano.",
    "de": "Ein Einblick in laufende und registrierte medizinische Forschung mit Bezug zum Libanon.",
    "es": "Una ventana para descubrir investigaciones médicas en curso y registradas relacionadas con Líbano."
  },
  "🔎 اكتشف الدراسات السريرية الآن": {
    "en": "🔎 Discover clinical studies",
    "fr": "🔎 Découvrir les études cliniques",
    "it": "🔎 Scopri gli studi clinici",
    "de": "🔎 Klinische Studien entdecken",
    "es": "🔎 Descubre ahora los estudios clínicos"
  },
  "📚 افتح بوابة البحث والمعلومات": {
    "en": "📚 Open the research and information portal",
    "fr": "📚 Ouvrir le portail de recherche et d’information",
    "it": "📚 Apri il portale di ricerca e informazione",
    "de": "📚 Forschungs- und Informationsportal öffnen",
    "es": "📚 Abrir el portal de investigación e información"
  },
  "المعلومات للتوعية والاطلاع وليست نصيحة طبية أو دعوة للمشاركة. لا يضمن RAFIQ توفر فرص مشاركة أو قبول أي شخص؛ تُراجع شروط الأهلية والتواصل مع فريق الدراسة أو الجهة البحثية مباشرة.": {
    "en": "This information is for awareness only, not medical advice or an invitation to participate. RAFIQ does not guarantee participation opportunities or acceptance. Check eligibility and contact the study team or research organisation directly.",
    "fr": "Ces informations sont fournies à titre indicatif et ne constituent ni un avis médical ni une invitation à participer. RAFIQ ne garantit aucune possibilité de participation ni acceptation. Vérifiez les critères d’éligibilité et contactez directement l’équipe de l’étude ou l’organisme de recherche.",
    "it": "Queste informazioni sono divulgative e non costituiscono consulenza medica né un invito a partecipare. RAFIQ non garantisce opportunità di partecipazione o accettazione. Verifica i criteri di idoneità e contatta direttamente il team dello studio o l’ente di ricerca.",
    "de": "Diese Informationen dienen ausschließlich der Orientierung und sind weder medizinische Beratung noch eine Einladung zur Teilnahme. RAFIQ garantiert weder Teilnahmemöglichkeiten noch eine Aufnahme. Prüfen Sie die Eignungskriterien und wenden Sie sich direkt an das Studienteam oder die Forschungseinrichtung.",
    "es": "La información es orientativa y no constituye consejo médico ni una invitación a participar. RAFIQ no garantiza oportunidades de participación ni la aceptación de ninguna persona. Consulte los criterios de elegibilidad y contacte directamente con el equipo del estudio o la entidad investigadora."
  },
  "👵 رعاية كبار السن والعائلة": {
    "en": "👵 Older adults and family care",
    "fr": "👵 Accompagnement des personnes âgées et des familles",
    "it": "👵 Assistenza agli anziani e alle famiglie",
    "de": "👵 Betreuung älterer Menschen und Familien",
    "es": "👵 Atención a personas mayores y familias"
  },
  "دليل رعاية كبار السن والعائلة": {
    "en": "Guide to care for older adults and families",
    "fr": "Guide de soins aux personnes âgées et aux familles",
    "it": "Guida all’assistenza agli anziani e alle famiglie",
    "de": "Leitfaden zur Betreuung älterer Menschen und ihrer Familien",
    "es": "Guía de atención a personas mayores y familias"
  },
  "مساحة توعوية تساعد العائلات على فهم أنواع الرعاية المنزلية، وتقدير الاحتياجات، ومقارنة الخيارات، وطرح الأسئلة المهمة قبل الاتفاق مع أي مقدم خدمة.": {
    "en": "An educational resource helping families understand types of home care, assess needs, compare options and ask important questions before agreeing with a provider.",
    "fr": "Un espace d’information qui aide les familles à comprendre les types de soins à domicile, à évaluer les besoins, à comparer les options et à poser les bonnes questions avant tout accord avec un prestataire.",
    "it": "Uno spazio informativo che aiuta le famiglie a comprendere i tipi di assistenza domiciliare, valutare le necessità, confrontare le opzioni e porre domande importanti prima di accordarsi con un fornitore.",
    "de": "Ein Informationsangebot, das Familien hilft, Arten der häuslichen Pflege zu verstehen, den Bedarf einzuschätzen, Optionen zu vergleichen und vor einer Vereinbarung wichtige Fragen zu stellen.",
    "es": "Un espacio informativo que ayuda a las familias a comprender los tipos de atención domiciliaria, evaluar necesidades, comparar opciones y plantear preguntas importantes antes de contratar un servicio."
  },
  "🏠 أشكال الرعاية": {
    "en": "🏠 Types of care",
    "fr": "🏠 Formes de soins",
    "it": "🏠 Tipi di assistenza",
    "de": "🏠 Betreuungsformen",
    "es": "🏠 Tipos de atención"
  },
  "الزيارات، الرعاية المقيمة، التغطية الليلية، الرعاية المؤقتة والرفقة.": {
    "en": "Visits, live-in care, overnight cover, respite care and companionship.",
    "fr": "Visites, présence permanente, couverture de nuit, répit et accompagnement.",
    "it": "Visite, assistenza convivente, copertura notturna, assistenza di sollievo e compagnia.",
    "de": "Besuche, häusliche Rund-um-die-Uhr-Betreuung, Nachtbetreuung, Entlastungspflege und Begleitung.",
    "es": "Visitas, atención residencial en el hogar, cobertura nocturna, atención temporal y compañía."
  },
  "🧭 إرشاد العائلات": {
    "en": "🧭 Guidance for families",
    "fr": "🧭 Conseils aux familles",
    "it": "🧭 Orientamento per le famiglie",
    "de": "🧭 Orientierung für Familien",
    "es": "🧭 Orientación para las familias"
  },
  "خطوات تنظيم الرعاية والتحضير للعودة إلى المنزل بعد المستشفى.": {
    "en": "Steps for organising care and preparing to return home after hospital.",
    "fr": "Étapes pour organiser les soins et préparer le retour à domicile après l’hôpital.",
    "it": "Passaggi per organizzare l’assistenza e preparare il rientro a casa dopo il ricovero.",
    "de": "Schritte zur Organisation der Pflege und zur Vorbereitung der Rückkehr nach einem Krankenhausaufenthalt.",
    "es": "Pasos para organizar la atención y preparar el regreso a casa después del hospital."
  },
  "📚 مصادر موثوقة": {
    "en": "📚 Reliable sources",
    "fr": "📚 Sources fiables",
    "it": "📚 Fonti affidabili",
    "de": "📚 Verlässliche Quellen",
    "es": "📚 Fuentes fiables"
  },
  "الاستفادة من Match with Care ومراجع NHS وAge UK والجهات الرسمية.": {
    "en": "Resources from Match with Care, NHS, Age UK and official organisations.",
    "fr": "Ressources de Match with Care, du NHS, d’Age UK et d’organismes officiels.",
    "it": "Risorse di Match with Care, NHS, Age UK e organizzazioni ufficiali.",
    "de": "Ressourcen von Match with Care, NHS, Age UK und offiziellen Stellen.",
    "es": "Recursos de Match with Care, NHS, Age UK y organismos oficiales."
  },
  "👵 افتح دليل رعاية كبار السن": {
    "en": "👵 Open the older-adult care guide",
    "fr": "👵 Ouvrir le guide de soins aux personnes âgées",
    "it": "👵 Apri la guida all’assistenza agli anziani",
    "de": "👵 Leitfaden zur Seniorenbetreuung öffnen",
    "es": "👵 Abrir la guía de atención a personas mayores"
  },
  "🌐 زيارة Match with Care": {
    "en": "🌐 Visit Match with Care",
    "fr": "🌐 Visiter Match with Care",
    "it": "🌐 Visita Match with Care",
    "de": "🌐 Match with Care besuchen",
    "es": "🌐 Visitar Match with Care"
  },
  "ملاحظة: معلومات التكاليف والتمويل والإجراءات في المصادر البريطانية تخص المملكة المتحدة ولا تمثل القوانين أو الأسعار في لبنان. هذا القسم توعوي ولا يقدم طلبات رعاية أو حجزاً أو مطابقة لمقدمي الخدمة.": {
    "en": "Note: Cost, funding and process information from British sources applies to the United Kingdom and does not reflect Lebanese laws or prices. This section is informational and does not accept care requests, bookings or provider matching.",
    "fr": "Remarque : les informations britanniques sur les coûts, le financement et les démarches concernent le Royaume-Uni et ne reflètent pas les lois ni les prix du Liban. Cette rubrique est informative et ne traite aucune demande de soins, réservation ou mise en relation.",
    "it": "Nota: le informazioni britanniche su costi, finanziamenti e procedure si applicano al Regno Unito e non riflettono leggi o prezzi libanesi. Questa sezione è informativa e non accetta richieste di assistenza, prenotazioni o abbinamenti con fornitori.",
    "de": "Hinweis: Angaben britischer Quellen zu Kosten, Finanzierung und Verfahren gelten für das Vereinigte Königreich und spiegeln weder libanesische Gesetze noch Preise wider. Dieser Bereich dient nur der Information und nimmt keine Pflegeanfragen, Buchungen oder Vermittlungen an.",
    "es": "Nota: la información británica sobre costes, financiación y procedimientos corresponde al Reino Unido y no refleja las leyes ni los precios del Líbano. Esta sección es informativa y no acepta solicitudes de atención, reservas ni asignaciones de cuidadores."
  },
  "🚶 الحركة والنشاط المجتمعي": {
    "en": "🚶 Movement and community activity",
    "fr": "🚶 Activité physique et communautaire",
    "it": "🚶 Movimento e attività comunitaria",
    "de": "🚶 Bewegung und Gemeinschaftsaktivität",
    "es": "🚶 Movimiento y actividad comunitaria"
  },
  "تحدّي المشي المجتمعي": {
    "en": "Community walking challenge",
    "fr": "Défi de marche communautaire",
    "it": "Sfida comunitaria di camminata",
    "de": "Gemeinschaftliche Geh-Challenge",
    "es": "Desafío comunitario de caminata"
  },
  "نافذة تعريفية للتعرّف إلى تحديات الخطوات عبر Instingo، وتشجيع الحركة اليومية والعائلية. المشاركة والخدمات الحسابية تتم لدى المنصة الخارجية.": {
    "en": "An introduction to step challenges through Instingo, encouraging daily and family activity. Participation and tracking are managed by the external platform.",
    "fr": "Une présentation des défis de pas proposés par Instingo pour encourager l’activité quotidienne et familiale. La participation et le suivi sont gérés par la plateforme externe.",
    "it": "Una presentazione delle sfide di passi tramite Instingo per incoraggiare l’attività quotidiana e familiare. Partecipazione e monitoraggio sono gestiti dalla piattaforma esterna.",
    "de": "Eine Einführung in Schritt-Challenges über Instingo zur Förderung täglicher Bewegung und Familienaktivität. Teilnahme und Erfassung erfolgen auf der externen Plattform.",
    "es": "Presentación de los retos de pasos de Instingo para fomentar la actividad física diaria y familiar. La participación y el seguimiento se gestionan en la plataforma externa."
  },
  "🚶 تعرّف إلى تحدّي المشي": {
    "en": "🚶 Discover the walking challenge",
    "fr": "🚶 Découvrir le défi de marche",
    "it": "🚶 Scopri la sfida di camminata",
    "de": "🚶 Geh-Challenge entdecken",
    "es": "🚶 Descubre el desafío de caminata"
  },
  "📊 حاسبة الخطوات والسعرات": {
    "en": "📊 Steps and calories calculator",
    "fr": "📊 Calculateur de pas et de calories",
    "it": "📊 Calcolatore di passi e calorie",
    "de": "📊 Schritte- und Kalorienrechner",
    "es": "📊 Calculadora de pasos y calorías"
  },
  "🌐 زيارة Instingo": {
    "en": "🌐 Visit Instingo",
    "fr": "🌐 Visiter Instingo",
    "it": "🌐 Visita Instingo",
    "de": "🌐 Instingo besuchen",
    "es": "🌐 Visitar Instingo"
  },
  "الربط الحالي رابط خارجي فقط. لا يرسل RAFIQ بيانات الخطوات أو بيانات الأجهزة أو المعلومات الصحية إلى Instingo. تحقق من الأسعار وشروط المشاركة على موقع المزوّد قبل التسجيل.": {
    "en": "The current integration is an external link only. RAFIQ does not send step data, device data or health information to Instingo. Check the provider's website for prices and participation terms before registering.",
    "fr": "L’intégration actuelle est un simple lien externe. RAFIQ n’envoie à Instingo aucune donnée de pas, d’appareil ou de santé. Consultez le site du fournisseur pour connaître les prix et conditions avant de vous inscrire.",
    "it": "L’integrazione attuale è solo un collegamento esterno. RAFIQ non invia a Instingo dati sui passi, sui dispositivi o sulla salute. Prima di registrarti, verifica prezzi e condizioni sul sito del fornitore.",
    "de": "Die aktuelle Integration ist lediglich ein externer Link. RAFIQ übermittelt keine Schritt-, Geräte- oder Gesundheitsdaten an Instingo. Prüfen Sie vor der Registrierung Preise und Teilnahmebedingungen auf der Website des Anbieters.",
    "es": "La integración actual es solo un enlace externo. RAFIQ no envía a Instingo datos de pasos, dispositivos ni información sanitaria. Consulte los precios y las condiciones de participación en el sitio del proveedor antes de registrarse."
  },
  "خدمات RAFIQ باختصار": {
    "en": "RAFIQ services at a glance",
    "fr": "Les services RAFIQ en bref",
    "it": "I servizi RAFIQ in breve",
    "de": "RAFIQ-Leistungen im Überblick",
    "es": "Servicios de RAFIQ de un vistazo"
  },
  "الصفحة الرئيسية للتعريف والإرشاد فقط. لا تُرسل منها طلبات انضمام أو نماذج تسجيل؛ لكل اختصاص صفحته المستقلة، وتخضع بيانات الجهات لمراجعة الإدارة قبل اعتمادها ونشرها.": {
    "en": "The homepage is for information and guidance only. Do not submit membership or registration forms here; each specialty has its own page, and provider details are reviewed by management before approval and publication.",
    "fr": "La page d’accueil est uniquement informative. N’y envoyez aucune demande d’adhésion ni formulaire d’inscription ; chaque spécialité possède sa propre page et les informations des prestataires sont examinées avant approbation et publication.",
    "it": "La pagina iniziale è solo informativa. Non inviare richieste di adesione o moduli di registrazione da qui; ogni specialità ha una pagina dedicata e i dati dei fornitori vengono verificati prima dell’approvazione e della pubblicazione.",
    "de": "Die Startseite dient nur der Information und Orientierung. Hier können keine Beitritts- oder Registrierungsformulare eingereicht werden; jeder Fachbereich hat eine eigene Seite, und Anbieterangaben werden vor Freigabe und Veröffentlichung geprüft.",
    "es": "La página principal es únicamente informativa y orientativa. No envíe desde ella solicitudes de afiliación ni formularios de registro; cada especialidad tiene su propia página y la administración revisa los datos antes de aprobar su publicación."
  },
  "🧪 المختبرات الطبية": {
    "en": "🧪 Medical laboratories",
    "fr": "🧪 Laboratoires médicaux",
    "it": "🧪 Laboratori medici",
    "de": "🧪 Medizinische Labore",
    "es": "🧪 Laboratorios médicos"
  },
  "دليل تعريفي لخدمات التحاليل الطبية والفحوص المخبرية، مثل تحاليل الدم والكيمياء والهرمونات والفيتامينات والفحوص المتخصصة بحسب تجهيزات كل مختبر.": {
    "en": "An information directory of medical tests and laboratory services, including blood, chemistry, hormone, vitamin and specialised tests according to each laboratory's equipment.",
    "fr": "Un annuaire informatif des analyses et examens de laboratoire, notamment les analyses sanguines, biochimiques, hormonales, vitaminiques et spécialisées selon l’équipement de chaque laboratoire.",
    "it": "Un elenco informativo di analisi ed esami di laboratorio, inclusi test del sangue, biochimici, ormonali, vitaminici e specialistici in base alle attrezzature di ciascun laboratorio.",
    "de": "Ein Informationsverzeichnis medizinischer Analysen und Laboruntersuchungen, darunter Blut-, chemische, Hormon-, Vitamin- und Spezialtests je nach Ausstattung des Labors.",
    "es": "Directorio informativo de análisis médicos y pruebas de laboratorio, como análisis de sangre, bioquímicos, hormonales, de vitaminas y estudios especializados según el equipamiento de cada laboratorio."
  },
  "تعرّف إلى نطاق الفحوص والخدمات المتاحة.": {
    "en": "Explore the available tests and services.",
    "fr": "Découvrez les examens et services disponibles.",
    "it": "Scopri gli esami e i servizi disponibili.",
    "de": "Informieren Sie sich über verfügbare Untersuchungen und Leistungen.",
    "es": "Descubra la variedad de pruebas y servicios disponibles."
  },
  "راجع المنطقة والعنوان ووسائل التواصل وساعات العمل.": {
    "en": "Check the area, address, contact details and opening hours.",
    "fr": "Vérifiez la région, l’adresse, les coordonnées et les horaires.",
    "it": "Verifica zona, indirizzo, contatti e orari di apertura.",
    "de": "Prüfen Sie Gebiet, Adresse, Kontaktdaten und Öffnungszeiten.",
    "es": "Consulte la zona, la dirección, los datos de contacto y el horario."
  },
  "تأكد من متطلبات التحضير للفحص مباشرة مع المختبر والطبيب.": {
    "en": "Confirm test preparation requirements directly with the laboratory and your doctor.",
    "fr": "Confirmez les consignes de préparation directement auprès du laboratoire et de votre médecin.",
    "it": "Conferma i requisiti di preparazione direttamente con il laboratorio e il medico.",
    "de": "Klären Sie die Vorbereitungsanforderungen direkt mit dem Labor und Ihrem Arzt.",
    "es": "Confirme los requisitos de preparación directamente con el laboratorio y su médico."
  },
  "يعرض RAFIQ معلومات المختبرات التي خضعت لمراجعة الإدارة؛ ولا تُعد الصفحة بديلاً عن الاستشارة الطبية أو تفسير النتائج.": {
    "en": "RAFIQ displays information about laboratories reviewed by management. This page is not a substitute for medical advice or interpretation of results.",
    "fr": "RAFIQ présente les informations des laboratoires examinés par l’administration. Cette page ne remplace ni un avis médical ni l’interprétation des résultats.",
    "it": "RAFIQ presenta informazioni sui laboratori verificati dall’amministrazione. Questa pagina non sostituisce il parere medico né l’interpretazione dei risultati.",
    "de": "RAFIQ zeigt Informationen zu von der Verwaltung geprüften Laboren. Diese Seite ersetzt weder medizinische Beratung noch die Interpretation von Ergebnissen.",
    "es": "RAFIQ presenta información sobre laboratorios revisados por la administración. Esta página no sustituye la consulta médica ni la interpretación de resultados."
  },
  "عرض تفاصيل المختبرات الطبية": {
    "en": "View medical laboratory details",
    "fr": "Voir les détails des laboratoires médicaux",
    "it": "Visualizza i dettagli dei laboratori medici",
    "de": "Details zu medizinischen Laboren anzeigen",
    "es": "Ver detalles de los laboratorios médicos"
  },
  "🩻 مراكز التصوير الطبي": {
    "en": "🩻 Medical imaging centres",
    "fr": "🩻 Centres d’imagerie médicale",
    "it": "🩻 Centri di diagnostica per immagini",
    "de": "🩻 Medizinische Bildgebungszentren",
    "es": "🩻 Centros de diagnóstico por imagen"
  },
  "معلومات عن الأشعة السينية والتصوير بالموجات فوق الصوتية، والطبقي المحوري والرنين المغناطيسي عند توفرها لدى المركز.": {
    "en": "Information about X-rays, ultrasound, CT and MRI where these services are available at the centre.",
    "fr": "Informations sur les radiographies, l’échographie, le scanner et l’IRM lorsque ces services sont disponibles au centre.",
    "it": "Informazioni su radiografie, ecografie, TAC e risonanza magnetica, se disponibili presso il centro.",
    "de": "Informationen zu Röntgen, Ultraschall, CT und MRT, sofern diese Leistungen im Zentrum verfügbar sind.",
    "es": "Información sobre radiografías, ecografías, tomografía computarizada y resonancia magnética cuando el centro disponga de estos servicios."
  },
  "تحقق من نوع التصوير المتاح فعلياً.": {
    "en": "Confirm which imaging examinations are actually available.",
    "fr": "Vérifiez les examens d’imagerie réellement disponibles.",
    "it": "Verifica quali esami di diagnostica per immagini sono effettivamente disponibili.",
    "de": "Prüfen Sie, welche Bildgebungsuntersuchungen tatsächlich angeboten werden.",
    "es": "Confirme qué tipos de estudios de imagen están realmente disponibles."
  },
  "راجع الموقع ووسائل التواصل ومواعيد استقبال المراجعين.": {
    "en": "Check the location, contact details and visitor hours.",
    "fr": "Vérifiez l’emplacement, les coordonnées et les horaires d’accueil.",
    "it": "Verifica posizione, contatti e orari di ricevimento.",
    "de": "Prüfen Sie Standort, Kontaktdaten und Sprechzeiten.",
    "es": "Consulte la ubicación, los datos de contacto y el horario de atención."
  },
  "اسأل المركز عن التحضير والتكلفة والتغطية قبل الزيارة.": {
    "en": "Ask the centre about preparation, cost and coverage before visiting.",
    "fr": "Renseignez-vous auprès du centre sur la préparation, le coût et la couverture avant votre visite.",
    "it": "Chiedi al centro informazioni su preparazione, costo e copertura prima della visita.",
    "de": "Erkundigen Sie sich vor dem Besuch beim Zentrum nach Vorbereitung, Kosten und Kostenübernahme.",
    "es": "Pregunte al centro sobre la preparación, el coste y la cobertura antes de acudir."
  },
  "يساعد RAFIQ على التعريف بالمراكز وخدماتها بعد التحقق الإداري، ولا يقدم حجزاً أو إحالة طبية.": {
    "en": "RAFIQ introduces centres and their services after administrative verification. It does not provide bookings or medical referrals.",
    "fr": "RAFIQ présente les centres et leurs services après vérification administrative. La plateforme ne propose ni réservation ni orientation médicale.",
    "it": "RAFIQ presenta i centri e i loro servizi dopo la verifica amministrativa. Non offre prenotazioni né invii medici.",
    "de": "RAFIQ stellt Zentren und ihre Leistungen nach administrativer Prüfung vor. Die Plattform bietet weder Buchungen noch medizinische Überweisungen an.",
    "es": "RAFIQ presenta los centros y sus servicios después de la verificación administrativa; no ofrece reservas ni derivaciones médicas."
  },
  "عرض تفاصيل التصوير الطبي": {
    "en": "View medical imaging details",
    "fr": "Voir les détails de l’imagerie médicale",
    "it": "Visualizza i dettagli della diagnostica per immagini",
    "de": "Details zur medizinischen Bildgebung anzeigen",
    "es": "Ver detalles del diagnóstico por imagen"
  },
  "🦿 مراكز العلاج الفيزيائي": {
    "en": "🦿 Physiotherapy centres",
    "fr": "🦿 Centres de physiothérapie",
    "it": "🦿 Centri di fisioterapia",
    "de": "🦿 Physiotherapiezentren",
    "es": "🦿 Centros de fisioterapia"
  },
  "دليل تعريفي لخدمات العلاج الفيزيائي والتأهيل الحركي، بما فيها التأهيل بعد الإصابات والعمليات وبرامج الحركة والتوازن.": {
    "en": "An information directory of physiotherapy and functional rehabilitation services, including recovery after injuries and surgery and mobility and balance programmes.",
    "fr": "Un annuaire informatif des services de physiothérapie et de rééducation fonctionnelle, notamment après une blessure ou une opération, ainsi que des programmes de mobilité et d’équilibre.",
    "it": "Un elenco informativo dei servizi di fisioterapia e riabilitazione funzionale, compreso il recupero dopo infortuni e interventi e i programmi di mobilità ed equilibrio.",
    "de": "Ein Informationsverzeichnis für Physiotherapie und funktionelle Rehabilitation, einschließlich Rehabilitation nach Verletzungen und Operationen sowie Bewegungs- und Gleichgewichtsprogrammen.",
    "es": "Directorio informativo de fisioterapia y rehabilitación funcional, incluida la recuperación tras lesiones y operaciones y los programas de movilidad y equilibrio."
  },
  "اطلع على مجالات العلاج والتأهيل التي يقدمها المركز.": {
    "en": "Explore the centre's treatment and rehabilitation areas.",
    "fr": "Découvrez les domaines de traitement et de rééducation proposés par le centre.",
    "it": "Scopri le aree di trattamento e riabilitazione offerte dal centro.",
    "de": "Informieren Sie sich über die Behandlungs- und Rehabilitationsbereiche des Zentrums.",
    "es": "Consulte las áreas de fisioterapia y rehabilitación que ofrece el centro."
  },
  "تحقق من مؤهلات الاختصاصيين والخدمات المعتمدة.": {
    "en": "Check specialists' qualifications and approved services.",
    "fr": "Vérifiez les qualifications des spécialistes et les services agréés.",
    "it": "Verifica le qualifiche degli specialisti e i servizi approvati.",
    "de": "Prüfen Sie die Qualifikationen der Fachkräfte und die zugelassenen Leistungen.",
    "es": "Verifique las cualificaciones de los especialistas y los servicios autorizados."
  },
  "استفسر عن الجلسات والتقييم وخيارات العلاج المنزلي إن توفرت.": {
    "en": "Ask about sessions, assessment and home-treatment options, if available.",
    "fr": "Renseignez-vous sur les séances, l’évaluation et les options de soins à domicile, si elles existent.",
    "it": "Informati su sedute, valutazione e opzioni di trattamento domiciliare, se disponibili.",
    "de": "Erkundigen Sie sich nach Sitzungen, Beurteilung und häuslichen Behandlungsoptionen, sofern verfügbar.",
    "es": "Consulte sobre las sesiones, la evaluación y las opciones de tratamiento a domicilio, si están disponibles."
  },
  "تُعرض المعلومات التعريفية بعد مراجعتها؛ وتحديد الخطة العلاجية مسؤولية المعالج والفريق الطبي.": {
    "en": "Descriptive information is published after review. The physiotherapist and medical team are responsible for determining the treatment plan.",
    "fr": "Les informations descriptives sont publiées après examen ; le plan de traitement relève du physiothérapeute et de l’équipe médicale.",
    "it": "Le informazioni descrittive vengono pubblicate dopo la verifica; il piano terapeutico è responsabilità del fisioterapista e del team medico.",
    "de": "Beschreibende Informationen werden nach Prüfung veröffentlicht. Für den Behandlungsplan sind der Physiotherapeut und das medizinische Team verantwortlich.",
    "es": "La información descriptiva se publica después de su revisión. El plan terapéutico es responsabilidad del fisioterapeuta y del equipo médico."
  },
  "عرض تفاصيل العلاج الفيزيائي": {
    "en": "View physiotherapy details",
    "fr": "Voir les détails de la physiothérapie",
    "it": "Visualizza i dettagli della fisioterapia",
    "de": "Details zur Physiotherapie anzeigen",
    "es": "Ver detalles de fisioterapia"
  },
  "🦽 بيع وتأجير المعدات الطبية": {
    "en": "🦽 Sale and rental of medical equipment",
    "fr": "🦽 Vente et location de matériel médical",
    "it": "🦽 Vendita e noleggio di attrezzature mediche",
    "de": "🦽 Verkauf und Verleih medizinischer Geräte",
    "es": "🦽 Venta y alquiler de equipos médicos"
  },
  "دليل الجهات التي توفر الأجهزة والمستلزمات الطبية للبيع أو التأجير، مثل الأسرّة والكراسي المتحركة وأجهزة القياس ومستلزمات الرعاية المنزلية.": {
    "en": "A directory of providers selling or renting medical devices and supplies, such as beds, wheelchairs, measuring devices and home-care supplies.",
    "fr": "Un annuaire des fournisseurs qui vendent ou louent des appareils et fournitures médicales, tels que lits, fauteuils roulants, appareils de mesure et matériel de soins à domicile.",
    "it": "Un elenco di fornitori che vendono o noleggiano dispositivi e forniture mediche, come letti, sedie a rotelle, strumenti di misurazione e articoli per l’assistenza domiciliare.",
    "de": "Ein Verzeichnis von Anbietern medizinischer Geräte und Hilfsmittel zum Kauf oder zur Miete, darunter Betten, Rollstühle, Messgeräte und Produkte für die häusliche Pflege.",
    "es": "Directorio de proveedores que venden o alquilan equipos y suministros médicos, como camas, sillas de ruedas, dispositivos de medición y artículos para la atención domiciliaria."
  },
  "راجع فئات الأجهزة المتاحة للبيع أو التأجير.": {
    "en": "Review the equipment categories available for sale or rental.",
    "fr": "Consultez les catégories de matériel disponibles à la vente ou à la location.",
    "it": "Consulta le categorie di attrezzature disponibili per la vendita o il noleggio.",
    "de": "Prüfen Sie die Gerätekategorien, die zum Verkauf oder zur Miete angeboten werden.",
    "es": "Consulte las categorías de equipos disponibles para la venta o el alquiler."
  },
  "تحقق من شروط التوصيل والصيانة والتأجير والتأمين.": {
    "en": "Check delivery, maintenance, rental and warranty terms.",
    "fr": "Vérifiez les conditions de livraison, d’entretien, de location et de garantie.",
    "it": "Verifica le condizioni di consegna, manutenzione, noleggio e garanzia.",
    "de": "Prüfen Sie die Bedingungen für Lieferung, Wartung, Miete und Garantie.",
    "es": "Compruebe las condiciones de entrega, mantenimiento, alquiler y garantía."
  },
  "أكد التوفر والسعر ومواصفات الجهاز مباشرة مع الجهة.": {
    "en": "Confirm availability, price and equipment specifications directly with the provider.",
    "fr": "Confirmez directement auprès du fournisseur la disponibilité, le prix et les caractéristiques de l’appareil.",
    "it": "Conferma direttamente con il fornitore disponibilità, prezzo e specifiche dell’apparecchiatura.",
    "de": "Bestätigen Sie Verfügbarkeit, Preis und Gerätespezifikationen direkt beim Anbieter.",
    "es": "Confirme directamente con el proveedor la disponibilidad, el precio y las especificaciones del equipo."
  },
  "يعرض RAFIQ الجهات والخدمات بعد مراجعة الإدارة، ولا يضمن المخزون أو ملاءمة جهاز لحالة طبية.": {
    "en": "RAFIQ lists providers and services after management review. It does not guarantee stock or the suitability of equipment for a medical condition.",
    "fr": "RAFIQ présente les fournisseurs et services après examen par l’administration. La plateforme ne garantit ni les stocks ni l’adéquation d’un appareil à une situation médicale.",
    "it": "RAFIQ presenta fornitori e servizi dopo la verifica amministrativa. Non garantisce le scorte né l’idoneità di un dispositivo per una condizione medica.",
    "de": "RAFIQ führt Anbieter und Leistungen nach Prüfung durch die Verwaltung auf. Die Plattform garantiert weder Lagerbestände noch die Eignung eines Geräts für einen medizinischen Zustand.",
    "es": "RAFIQ presenta proveedores y servicios después de la revisión administrativa, pero no garantiza las existencias ni la idoneidad de un equipo para una condición médica."
  },
  "عرض تفاصيل المعدات الطبية": {
    "en": "View medical equipment details",
    "fr": "Voir les détails du matériel médical",
    "it": "Visualizza i dettagli delle attrezzature mediche",
    "de": "Details zu medizinischen Geräten anzeigen",
    "es": "Ver detalles de equipos médicos"
  },
  "عضوية رفيق العائلية السنوية": {
    "en": "RAFIQ annual family membership",
    "fr": "Adhésion familiale annuelle RAFIQ",
    "it": "Iscrizione familiare annuale RAFIQ",
    "de": "RAFIQ-Jahresmitgliedschaft für Familien",
    "es": "Membresía familiar anual RAFIQ"
  },
  "صورة تعريفية للبطاقة فقط. رقم العضوية والتواريخ ورمز QR الظاهرة داخل الصورة عناصر توضيحية، ولا تمثل عضوية نشطة أو رمزاً صالحاً للتحقق أو الاسترداد.": {
    "en": "Illustrative card image only. The membership number, dates and QR code shown are examples and do not represent an active membership or a valid verification or redemption code.",
    "fr": "Image illustrative de la carte uniquement. Le numéro d’adhésion, les dates et le code QR sont des exemples et ne représentent ni une adhésion active ni un code valide de vérification ou d’utilisation.",
    "it": "Immagine della carta a solo scopo illustrativo. Il numero di iscrizione, le date e il codice QR sono esempi e non rappresentano un’iscrizione attiva né un codice valido di verifica o riscatto.",
    "de": "Nur eine illustrative Kartenabbildung. Mitgliedsnummer, Daten und QR-Code sind Beispiele und stellen weder eine aktive Mitgliedschaft noch einen gültigen Prüf- oder Einlösecode dar.",
    "es": "Imagen ilustrativa de la tarjeta. El número de miembro, las fechas y el código QR son ejemplos; no representan una membresía activa ni un código válido de verificación o canje."
  },
  "تشمل بطاقة RAFIQ FAMILY PASS جميع أفراد الأسرة دون حدّ عددي، وتستمر المزايا حتى انتهاء الاشتراك السنوي، وفق الشروط المعتمدة لدى كل مركز شريك.": {
    "en": "RAFIQ FAMILY PASS covers all family members with no numerical limit. Benefits continue until the annual subscription expires, subject to the terms approved by each partner centre.",
    "fr": "La carte RAFIQ FAMILY PASS couvre tous les membres de la famille sans limite de nombre. Les avantages restent valables jusqu’à l’expiration de l’abonnement annuel, selon les conditions approuvées par chaque centre partenaire.",
    "it": "RAFIQ FAMILY PASS include tutti i membri della famiglia senza limiti numerici. I vantaggi restano validi fino alla scadenza dell’abbonamento annuale, secondo le condizioni approvate da ciascun centro partner.",
    "de": "RAFIQ FAMILY PASS umfasst alle Familienmitglieder ohne zahlenmäßige Begrenzung. Die Vorteile gelten bis zum Ablauf des Jahresabonnements gemäß den von jedem Partnerzentrum genehmigten Bedingungen.",
    "es": "RAFIQ FAMILY PASS incluye a todos los miembros de la familia sin límite numérico. Los beneficios se mantienen hasta el vencimiento de la suscripción anual, conforme a las condiciones aprobadas por cada centro asociado."
  },
  "استعراض خدمات RAFIQ": {
    "en": "Explore RAFIQ services",
    "fr": "Découvrir les services RAFIQ",
    "it": "Esplora i servizi RAFIQ",
    "de": "RAFIQ-Leistungen entdecken",
    "es": "Explorar los servicios de RAFIQ"
  },
  "تفاصيل العضوية": {
    "en": "Membership details",
    "fr": "Détails de l’adhésion",
    "it": "Dettagli dell’iscrizione",
    "de": "Mitgliedschaftsdetails",
    "es": "Detalles de la membresía"
  },
  "عرض تعريفي فقط؛ لا توجد بيانات عضو أو QR فعلي في هذه الصفحة.": {
    "en": "For information only; this page contains no member data or active QR code.",
    "fr": "À titre informatif uniquement ; cette page ne contient aucune donnée de membre ni de code QR actif.",
    "it": "Solo a scopo informativo; questa pagina non contiene dati di membri né codici QR attivi.",
    "de": "Nur zu Informationszwecken; diese Seite enthält keine Mitgliederdaten und keinen aktiven QR-Code.",
    "es": "Solo con fines informativos; esta página no contiene datos de miembros ni un código QR activo."
  },
  "📄 خدمة إعداد الـCV من RAFIQ": {
    "en": "📄 RAFIQ CV preparation service",
    "fr": "📄 Service de préparation de CV RAFIQ",
    "it": "📄 Servizio RAFIQ per la preparazione del CV",
    "de": "📄 RAFIQ-Service zur Lebenslauf-Erstellung",
    "es": "📄 Preparación de CV por RAFIQ"
  },
  "إعداد ملف مهني واضح ومرتب للباحثين عن فرص العمل.": {
    "en": "A clear, well-structured professional document for job seekers.",
    "fr": "Un document professionnel clair et bien structuré pour les personnes en recherche d’emploi.",
    "it": "Un documento professionale chiaro e ben strutturato per chi cerca lavoro.",
    "de": "Ein klares, gut strukturiertes professionelles Dokument für Arbeitssuchende.",
    "es": "Documento profesional, claro y bien estructurado para personas que buscan empleo."
  },
  "CV احترافي + Cover Letter": {
    "en": "Professional CV + cover letter",
    "fr": "CV professionnel + lettre de motivation",
    "it": "CV professionale + lettera di presentazione",
    "de": "Professioneller Lebenslauf + Anschreiben",
    "es": "CV profesional + carta de presentación"
  },
  "الباقة: 35$": {
    "en": "Package: $35",
    "fr": "Forfait : 35 $",
    "it": "Pacchetto: 35 $",
    "de": "Paket: 35 $",
    "es": "Paquete: $35"
  },
  "إضافة لغة أخرى متاحة حسب الخدمة المطلوبة.": {
    "en": "An additional language is available on request.",
    "fr": "Une langue supplémentaire peut être demandée.",
    "it": "È possibile richiedere una lingua aggiuntiva.",
    "de": "Eine zusätzliche Sprache kann angefragt werden.",
    "es": "Se puede solicitar un idioma adicional."
  },
  "📚 المعرفة الطبية والعلمية في RAFIQ": {
    "en": "📚 Medical and scientific knowledge at RAFIQ",
    "fr": "📚 Connaissances médicales et scientifiques chez RAFIQ",
    "it": "📚 Conoscenza medica e scientifica in RAFIQ",
    "de": "📚 Medizinisches und wissenschaftliches Wissen bei RAFIQ",
    "es": "📚 Conocimiento médico y científico en RAFIQ"
  },
  "المكتبة الطبية والعلمية": {
    "en": "Medical and scientific library",
    "fr": "Bibliothèque médicale et scientifique",
    "it": "Biblioteca medica e scientifica",
    "de": "Medizinische und wissenschaftliche Bibliothek",
    "es": "Biblioteca médica y científica"
  },
  "ابحث في الأبحاث الطبية المنشورة من مصادر علمية موثوقة، واستكشف المراجع والملخصات وروابط النشر الأصلية بحسب اختصاص RAFIQ.": {
    "en": "Search published medical research from trusted scientific sources and explore references, summaries and links to original publications across RAFIQ specialties.",
    "fr": "Recherchez des études médicales publiées dans des sources scientifiques fiables et consultez références, résumés et liens vers les publications originales selon les spécialités RAFIQ.",
    "it": "Cerca ricerche mediche pubblicate da fonti scientifiche affidabili ed esplora riferimenti, sintesi e collegamenti alle pubblicazioni originali secondo le specialità RAFIQ.",
    "de": "Durchsuchen Sie veröffentlichte medizinische Forschung aus verlässlichen wissenschaftlichen Quellen und finden Sie Referenzen, Zusammenfassungen und Links zu Originalpublikationen in den RAFIQ-Fachbereichen.",
    "es": "Busca investigaciones médicas publicadas en fuentes científicas fiables y consulta referencias, resúmenes y enlaces a las publicaciones originales según las especialidades de RAFIQ."
  },
  "أبحاث جودة الفحوصات وسلامة العينات والممارسات المخبرية.": {
    "en": "Research on test quality, sample safety and laboratory practices.",
    "fr": "Recherches sur la qualité des analyses, la sécurité des échantillons et les pratiques de laboratoire.",
    "it": "Ricerche sulla qualità degli esami, la sicurezza dei campioni e le pratiche di laboratorio.",
    "de": "Forschung zu Testqualität, Probensicherheit und Laborpraktiken.",
    "es": "Investigaciones sobre la calidad de las pruebas, la seguridad de las muestras y las prácticas de laboratorio."
  },
  "🩻 التصوير الطبي": {
    "en": "🩻 Medical imaging",
    "fr": "🩻 Imagerie médicale",
    "it": "🩻 Diagnostica per immagini",
    "de": "🩻 Medizinische Bildgebung",
    "es": "🩻 Diagnóstico por imagen"
  },
  "مراجع التصوير التشخيصي وسلامة المرضى والحماية الإشعاعية.": {
    "en": "References on diagnostic imaging, patient safety and radiation protection.",
    "fr": "Références sur l’imagerie diagnostique, la sécurité des patients et la radioprotection.",
    "it": "Riferimenti su diagnostica per immagini, sicurezza dei pazienti e radioprotezione.",
    "de": "Referenzen zu diagnostischer Bildgebung, Patientensicherheit und Strahlenschutz.",
    "es": "Referencias sobre diagnóstico por imagen, seguridad del paciente y protección radiológica."
  },
  "🧑‍🦽 العلاج الفيزيائي": {
    "en": "🧑‍🦽 Physiotherapy",
    "fr": "🧑‍🦽 Physiothérapie",
    "it": "🧑‍🦽 Fisioterapia",
    "de": "🧑‍🦽 Physiotherapie",
    "es": "🧑‍🦽 Fisioterapia"
  },
  "أبحاث التأهيل والحركة والإرشادات السريرية المنشورة.": {
    "en": "Research on rehabilitation, movement and published clinical guidelines.",
    "fr": "Recherches sur la rééducation, le mouvement et les recommandations cliniques publiées.",
    "it": "Ricerche su riabilitazione, movimento e linee guida cliniche pubblicate.",
    "de": "Forschung zu Rehabilitation, Bewegung und veröffentlichten klinischen Leitlinien.",
    "es": "Investigaciones sobre rehabilitación, movimiento y guías clínicas publicadas."
  },
  "🦽 المعدات الطبية": {
    "en": "🦽 Medical equipment",
    "fr": "🦽 Matériel médical",
    "it": "🦽 Attrezzature mediche",
    "de": "🦽 Medizinische Geräte",
    "es": "🦽 Equipos médicos"
  },
  "أبحاث سلامة الأجهزة الطبية والاستخدام المنزلي والتقنيات المساعدة.": {
    "en": "Research on medical device safety, home use and assistive technologies.",
    "fr": "Recherches sur la sécurité des dispositifs médicaux, leur utilisation à domicile et les technologies d’assistance.",
    "it": "Ricerche sulla sicurezza dei dispositivi medici, l’uso domestico e le tecnologie assistive.",
    "de": "Forschung zur Sicherheit medizinischer Geräte, zur häuslichen Nutzung und zu unterstützenden Technologien.",
    "es": "Investigaciones sobre seguridad de equipos médicos, uso domiciliario y tecnologías de asistencia."
  },
  "🔎 افتح المكتبة الطبية وابحث الآن": {
    "en": "🔎 Open the medical library and search",
    "fr": "🔎 Ouvrir la bibliothèque médicale et rechercher",
    "it": "🔎 Apri la biblioteca medica e cerca",
    "de": "🔎 Medizinische Bibliothek öffnen und suchen",
    "es": "🔎 Abrir la biblioteca médica y buscar"
  },
  "⚖️ الحاسبات الصحية": {
    "en": "⚖️ Health calculators",
    "fr": "⚖️ Calculateurs de santé",
    "it": "⚖️ Calcolatori sanitari",
    "de": "⚖️ Gesundheitsrechner",
    "es": "⚖️ Calculadoras de salud"
  },
  "المكتبة مصدر معلوماتي للبحث والاطلاع وليست بديلاً عن الطبيب أو نصيحة طبية. تُعرض بيانات الأبحاث مع الإحالة إلى مصادرها الأصلية، ولا تُعتمد التوصيات الطبية للنشر إلا بعد مراجعة مختصة.": {
    "en": "The library is an information resource for research and learning, not a substitute for a doctor or medical advice. Research details link to original sources, and medical recommendations are published only after specialist review.",
    "fr": "La bibliothèque est une ressource d’information et de recherche, et ne remplace ni un médecin ni un avis médical. Les études renvoient aux sources originales ; les recommandations médicales ne sont publiées qu’après examen spécialisé.",
    "it": "La biblioteca è una risorsa informativa per ricerca e consultazione e non sostituisce un medico o un parere medico. Gli studi rimandano alle fonti originali e le raccomandazioni mediche vengono pubblicate solo dopo una revisione specialistica.",
    "de": "Die Bibliothek dient als Informations- und Forschungsressource und ersetzt weder einen Arzt noch medizinischen Rat. Studien verweisen auf Originalquellen; medizinische Empfehlungen werden nur nach fachlicher Prüfung veröffentlicht.",
    "es": "La biblioteca es una fuente de información para investigación y consulta; no sustituye al médico ni al consejo médico. Los estudios incluyen enlaces a sus fuentes originales y las recomendaciones médicas solo se publican tras una revisión especializada."
  },
  "🥗 العناية بالتغذية اليومية في RAFIQ": {
    "en": "🥗 Daily nutrition at RAFIQ",
    "fr": "🥗 Nutrition quotidienne chez RAFIQ",
    "it": "🥗 Alimentazione quotidiana in RAFIQ",
    "de": "🥗 Tägliche Ernährung bei RAFIQ",
    "es": "🥗 Nutrición diaria en RAFIQ"
  },
  "التغذية الصحية وحساب السعرات": {
    "en": "Healthy nutrition and calorie tracking",
    "fr": "Nutrition saine et suivi des calories",
    "it": "Alimentazione sana e conteggio delle calorie",
    "de": "Gesunde Ernährung und Kalorienberechnung",
    "es": "Nutrición saludable y cálculo de calorías"
  },
  "سجّل وجباتك، وتابع السعرات والعناصر الغذائية اليومية، واحتفظ بسجل خاص بك على جهازك أو في حسابك الآمن.": {
    "en": "Log your meals, track daily calories and nutrients, and keep your record on your device or in your secure account.",
    "fr": "Enregistrez vos repas, suivez vos calories et nutriments quotidiens et conservez votre historique sur votre appareil ou dans votre compte sécurisé.",
    "it": "Registra i pasti, monitora calorie e nutrienti quotidiani e conserva il diario sul dispositivo o nel tuo account sicuro.",
    "de": "Protokollieren Sie Ihre Mahlzeiten, verfolgen Sie tägliche Kalorien und Nährstoffe und speichern Sie Ihre Aufzeichnungen auf Ihrem Gerät oder in Ihrem sicheren Konto.",
    "es": "Registra tus comidas, controla las calorías y los nutrientes diarios y conserva tu historial en tu dispositivo o en tu cuenta segura."
  },
  "🍽️ تسجيل الوجبات": {
    "en": "🍽️ Meal logging",
    "fr": "🍽️ Journal des repas",
    "it": "🍽️ Registro dei pasti",
    "de": "🍽️ Mahlzeiten erfassen",
    "es": "🍽️ Registro de comidas"
  },
  "الفطور والغداء والعشاء والوجبات الخفيفة.": {
    "en": "Breakfast, lunch, dinner and snacks.",
    "fr": "Petit-déjeuner, déjeuner, dîner et collations.",
    "it": "Colazione, pranzo, cena e spuntini.",
    "de": "Frühstück, Mittagessen, Abendessen und Snacks.",
    "es": "Desayuno, almuerzo, cena y tentempiés."
  },
  "📊 متابعة العناصر": {
    "en": "📊 Nutrient tracking",
    "fr": "📊 Suivi des nutriments",
    "it": "📊 Monitoraggio dei nutrienti",
    "de": "📊 Nährstoffverfolgung",
    "es": "📊 Seguimiento de nutrientes"
  },
  "السعرات والبروتين والكربوهيدرات والدهون والألياف والسكريات.": {
    "en": "Calories, protein, carbohydrates, fats, fibre and sugars.",
    "fr": "Calories, protéines, glucides, lipides, fibres et sucres.",
    "it": "Calorie, proteine, carboidrati, grassi, fibre e zuccheri.",
    "de": "Kalorien, Eiweiß, Kohlenhydrate, Fette, Ballaststoffe und Zucker.",
    "es": "Calorías, proteínas, carbohidratos, grasas, fibra y azúcares."
  },
  "🔒 خصوصية البيانات": {
    "en": "🔒 Data privacy",
    "fr": "🔒 Confidentialité des données",
    "it": "🔒 Privacy dei dati",
    "de": "🔒 Datenschutz",
    "es": "🔒 Privacidad de los datos"
  },
  "السجلات السحابية متاحة لصاحب الحساب فقط، ويمكن الاستخدام المحلي دون تسجيل الدخول.": {
    "en": "Cloud records are available only to the account owner. Local use is also available without signing in.",
    "fr": "Les données cloud sont accessibles uniquement au titulaire du compte. L’utilisation locale est également possible sans connexion.",
    "it": "I dati cloud sono accessibili solo al titolare dell’account. È possibile anche l’utilizzo locale senza effettuare l’accesso.",
    "de": "Cloud-Datensätze sind nur für den Kontoinhaber zugänglich. Die lokale Nutzung ist auch ohne Anmeldung möglich.",
    "es": "Los registros en la nube solo están disponibles para el titular de la cuenta; también se puede utilizar el modo local sin iniciar sesión."
  },
  "🥗 افتح متابع التغذية": {
    "en": "🥗 Open nutrition tracker",
    "fr": "🥗 Ouvrir le suivi nutritionnel",
    "it": "🥗 Apri il monitoraggio nutrizionale",
    "de": "🥗 Ernährungstracker öffnen",
    "es": "🥗 Abrir el seguimiento nutricional"
  },
  "أداة تنظيم ومتابعة معلوماتية وليست تشخيصاً أو خطة علاجية أو بديلاً عن اختصاصي التغذية.": {
    "en": "An informational tool for organisation and tracking, not a diagnosis, treatment plan or substitute for a nutrition professional.",
    "fr": "Un outil d’information, d’organisation et de suivi ; il ne constitue ni un diagnostic, ni un plan de traitement, ni un remplacement d’un spécialiste en nutrition.",
    "it": "Uno strumento informativo per organizzazione e monitoraggio, non una diagnosi, un piano terapeutico o un sostituto di un professionista della nutrizione.",
    "de": "Ein Informationswerkzeug zur Organisation und Nachverfolgung, keine Diagnose oder Behandlungsempfehlung und kein Ersatz für Ernährungsfachkräfte.",
    "es": "Herramienta informativa de organización y seguimiento; no constituye un diagnóstico ni un plan terapéutico y no sustituye a un profesional de nutrición."
  },
  "المراكز المتعاقدة والمعتمدة": {
    "en": "Contracted and approved centres",
    "fr": "Centres sous contrat et agréés",
    "it": "Centri convenzionati e approvati",
    "de": "Vertraglich gebundene und zugelassene Zentren",
    "es": "Centros asociados y aprobados"
  },
  "لا يظهر هنا إلا المركز الذي يحمل حالة تعاقد نشطة وحالة نشر معتمدة من إدارة RAFIQ.": {
    "en": "Only centres with an active contract and publication approval from RAFIQ management appear here.",
    "fr": "Seuls les centres disposant d’un contrat actif et d’une autorisation de publication de l’administration RAFIQ apparaissent ici.",
    "it": "Qui vengono mostrati solo i centri con contratto attivo e pubblicazione approvata dall’amministrazione RAFIQ.",
    "de": "Hier erscheinen nur Zentren mit aktivem Vertrag und Veröffentlichungsfreigabe durch die RAFIQ-Verwaltung.",
    "es": "Aquí solo aparecen los centros con contrato vigente y autorización de publicación de la administración de RAFIQ."
  },
  "جارٍ تحميل المراكز المعتمدة…": {
    "en": "Loading approved centres…",
    "fr": "Chargement des centres agréés…",
    "it": "Caricamento dei centri approvati…",
    "de": "Zugelassene Zentren werden geladen…",
    "es": "Cargando los centros aprobados…"
  },
  "العروض والخصومات المعتمدة": {
    "en": "Approved offers and discounts",
    "fr": "Offres et réductions approuvées",
    "it": "Offerte e sconti approvati",
    "de": "Genehmigte Angebote und Rabatte",
    "es": "Ofertas y descuentos aprobados"
  },
  "تظهر هنا عروض المراكز التي راجعتها إدارة RAFIQ واعتمدت قيمتها ورمزها ومدة صلاحيتها. لا تُعرض العروض المقترحة أو غير المعتمدة.": {
    "en": "This section displays centre offers reviewed by RAFIQ management, including approved values, codes and validity periods. Proposed or unapproved offers are not shown.",
    "fr": "Cette rubrique présente les offres des centres examinées par l’administration RAFIQ, avec les montants, codes et périodes de validité approuvés. Les offres proposées ou non approuvées ne sont pas affichées.",
    "it": "Questa sezione mostra le offerte dei centri verificate dall’amministrazione RAFIQ, inclusi importi, codici e periodi di validità approvati. Le offerte proposte o non approvate non vengono mostrate.",
    "de": "Hier werden von der RAFIQ-Verwaltung geprüfte Angebote der Zentren mit genehmigten Beträgen, Codes und Gültigkeitszeiträumen angezeigt. Vorgeschlagene oder nicht genehmigte Angebote werden nicht angezeigt.",
    "es": "Aquí se muestran las ofertas de los centros revisadas por la administración de RAFIQ, incluidos los importes, códigos y periodos de validez aprobados. No se muestran las ofertas propuestas o no aprobadas."
  },
  "جارٍ تحميل العروض المعتمدة…": {
    "en": "Loading approved offers…",
    "fr": "Chargement des offres approuvées…",
    "it": "Caricamento delle offerte approvate…",
    "de": "Genehmigte Angebote werden geladen…",
    "es": "Cargando las ofertas aprobadas…"
  },
  "التواصل مع إدارة RAFIQ": {
    "en": "Contact RAFIQ management",
    "fr": "Contacter l’administration RAFIQ",
    "it": "Contatta l’amministrazione RAFIQ",
    "de": "RAFIQ-Verwaltung kontaktieren",
    "es": "Contactar con la administración de RAFIQ"
  },
  "تصفح دليل الخدمات": {
    "en": "Browse the services directory",
    "fr": "Parcourir l’annuaire des services",
    "it": "Consulta l’elenco dei servizi",
    "de": "Leistungsverzeichnis durchsuchen",
    "es": "Explorar el directorio de servicios"
  },
  "📲 قنوات RAFIQ الرسمية": {
    "en": "📲 Official RAFIQ channels",
    "fr": "📲 Canaux officiels RAFIQ",
    "it": "📲 Canali ufficiali RAFIQ",
    "de": "📲 Offizielle RAFIQ-Kanäle",
    "es": "📲 Canales oficiales de RAFIQ"
  },
  "للاستفسارات والتحديثات والتواصل المباشر.": {
    "en": "For enquiries, updates and direct contact.",
    "fr": "Pour les questions, les actualités et le contact direct.",
    "it": "Per richieste, aggiornamenti e contatto diretto.",
    "de": "Für Anfragen, Neuigkeiten und direkten Kontakt.",
    "es": "Para consultas, novedades y contacto directo."
  },
  "🤖 بوت Telegram": {
    "en": "🤖 Telegram bot",
    "fr": "🤖 Bot Telegram",
    "it": "🤖 Bot Telegram",
    "de": "🤖 Telegram-Bot",
    "es": "🤖 Bot de Telegram"
  },
  "📢 قناة Telegram": {
    "en": "📢 Telegram channel",
    "fr": "📢 Chaîne Telegram",
    "it": "📢 Canale Telegram",
    "de": "📢 Telegram-Kanal",
    "es": "📢 Canal de Telegram"
  },
  "📢 قناة WhatsApp": {
    "en": "📢 WhatsApp channel",
    "fr": "📢 Chaîne WhatsApp",
    "it": "📢 Canale WhatsApp",
    "de": "📢 WhatsApp-Kanal",
    "es": "📢 Canal de WhatsApp"
  },
  "👥 مجموعة WhatsApp الأولى": {
    "en": "👥 First WhatsApp group",
    "fr": "👥 Premier groupe WhatsApp",
    "it": "👥 Primo gruppo WhatsApp",
    "de": "👥 Erste WhatsApp-Gruppe",
    "es": "👥 Primer grupo de WhatsApp"
  },
  "👥 مجموعة WhatsApp الثانية": {
    "en": "👥 Second WhatsApp group",
    "fr": "👥 Deuxième groupe WhatsApp",
    "it": "👥 Secondo gruppo WhatsApp",
    "de": "👥 Zweite WhatsApp-Gruppe",
    "es": "👥 Segundo grupo de WhatsApp"
  },
  "💬 WhatsApp الإدارة": {
    "en": "💬 Management WhatsApp",
    "fr": "💬 WhatsApp de l’administration",
    "it": "💬 WhatsApp dell’amministrazione",
    "de": "💬 WhatsApp der Verwaltung",
    "es": "💬 WhatsApp de la administración"
  },
  "المراسلات الرسمية: +961 81 506 299 · تفاصيل التحويلات المالية تُعطى من الإدارة عند الحاجة.": {
    "en": "Official correspondence: +961 81 506 299 · The administration provides transfer details when necessary.",
    "fr": "Correspondance officielle : +961 81 506 299 · L’administration communique les détails de virement si nécessaire.",
    "it": "Corrispondenza ufficiale: +961 81 506 299 · L’amministrazione fornisce i dettagli per i trasferimenti quando necessario.",
    "de": "Offizielle Korrespondenz: +961 81 506 299 · Überweisungsdetails werden bei Bedarf von der Verwaltung mitgeteilt.",
    "es": "Correspondencia oficial: +961 81 506 299 · La administración facilita los datos de transferencia cuando sea necesario."
  },
  "© RAFIQ | رفيق · issaapplication@gmail.com": {
    "en": "© RAFIQ | Rafiq · issaapplication@gmail.com",
    "fr": "© RAFIQ | Rafiq · issaapplication@gmail.com",
    "it": "© RAFIQ | Rafiq · issaapplication@gmail.com",
    "de": "© RAFIQ | Rafiq · issaapplication@gmail.com",
    "es": "© RAFIQ | Rafiq · issaapplication@gmail.com"
  },
  "مراكز العلاج الطبيعي": {
    "en": "Physiotherapy centres",
    "fr": "Centres de physiothérapie",
    "it": "Centri di fisioterapia",
    "de": "Physiotherapiezentren",
    "es": "Centros de fisioterapia"
  },
  "خدمة كتابة السيرة الذاتية وخطابات التغطية": {
    "en": "CV and cover-letter writing service",
    "fr": "Service de rédaction de CV et de lettres de motivation",
    "it": "Servizio di redazione di CV e lettere di presentazione",
    "de": "Service zur Erstellung von Lebensläufen und Anschreiben",
    "es": "Servicio de redacción de CV y cartas de presentación"
  },
  "🗺️ خريطة لبنان التفاعلية": {
    "en": "🗺️ Interactive map of Lebanon",
    "fr": "🗺️ Carte interactive du Liban",
    "it": "🗺️ Mappa interattiva del Libano",
    "de": "🗺️ Interaktive Karte des Libanon",
    "es": "🗺️ Mapa interactivo del Líbano"
  },
  "🏥 دليل المستشفيات": {
    "en": "🏥 Hospital directory",
    "fr": "🏥 Annuaire des hôpitaux",
    "it": "🏥 Elenco degli ospedali",
    "de": "🏥 Krankenhausverzeichnis",
    "es": "🏥 Directorio de hospitales"
  },
  "💊 دليل الأدوية والصيدليات": {
    "en": "💊 Medicine and pharmacy directory",
    "fr": "💊 Annuaire des médicaments et pharmacies",
    "it": "💊 Elenco di farmaci e farmacie",
    "de": "💊 Arzneimittel- und Apothekenverzeichnis",
    "es": "💊 Directorio de medicamentos y farmacias"
  },
  "دليل الخدمات المنزلية": {
    "en": "Home services guide",
    "fr": "Guide des services à domicile",
    "it": "Guida ai servizi domiciliari",
    "de": "Leitfaden für häusliche Dienstleistungen",
    "es": "Guía de servicios a domicilio"
  },
  "مقدم رعاية منزلية": {
    "en": "Home care provider",
    "fr": "Prestataire de soins à domicile",
    "it": "Operatore di assistenza domiciliare",
    "de": "Häusliche Betreuungskraft",
    "es": "Cuidador a domicilio"
  },
  "الرعاية التمريضية المنزلية": {
    "en": "Home nursing care",
    "fr": "Soins infirmiers à domicile",
    "it": "Assistenza infermieristica domiciliare",
    "de": "Häusliche Krankenpflege",
    "es": "Atención de enfermería a domicilio"
  },
  "العلاج الطبيعي المنزلي": {
    "en": "Home physiotherapy",
    "fr": "Physiothérapie à domicile",
    "it": "Fisioterapia domiciliare",
    "de": "Physiotherapie zu Hause",
    "es": "Fisioterapia a domicilio"
  },
  "نبذة عن رفيق": {
    "en": "About RAFIQ",
    "fr": "À propos de RAFIQ",
    "it": "Informazioni su RAFIQ",
    "de": "Über RAFIQ",
    "es": "Acerca de RAFIQ"
  },
  "بوابة المؤسسات الشريكة": {
    "en": "Partner institutions portal",
    "fr": "Portail des établissements partenaires",
    "it": "Portale delle istituzioni partner",
    "de": "Portal für Partnereinrichtungen",
    "es": "Portal de instituciones asociadas"
  },
  "مركز متعاقد مع RAFIQ": {
    "en": "Centre contracted with RAFIQ",
    "fr": "Centre sous contrat avec RAFIQ",
    "it": "Centro convenzionato con RAFIQ",
    "de": "Vertragspartner von RAFIQ",
    "es": "Centro asociado a RAFIQ"
  },
  "مختبر طبي": {
    "en": "Medical laboratory",
    "fr": "Laboratoire médical",
    "it": "Laboratorio medico",
    "de": "Medizinisches Labor",
    "es": "Laboratorio médico"
  },
  "تصوير طبي / أشعة": {
    "en": "Medical imaging / radiology",
    "fr": "Imagerie médicale / radiologie",
    "it": "Diagnostica per immagini / radiologia",
    "de": "Medizinische Bildgebung / Radiologie",
    "es": "Diagnóstico por imagen / radiología"
  },
  "علاج فيزيائي": {
    "en": "Physiotherapy",
    "fr": "Physiothérapie",
    "it": "Fisioterapia",
    "de": "Physiotherapie",
    "es": "Fisioterapia"
  },
  "معدات طبية": {
    "en": "Medical equipment",
    "fr": "Matériel médical",
    "it": "Attrezzature mediche",
    "de": "Medizinische Geräte",
    "es": "Equipos médicos"
  },
  "خدمة صحية": {
    "en": "Health service",
    "fr": "Service de santé",
    "it": "Servizio sanitario",
    "de": "Gesundheitsdienst",
    "es": "Servicio sanitario"
  },
  "معتمد · عقد نشط": {
    "en": "Approved · Active contract",
    "fr": "Agréé · Contrat actif",
    "it": "Approvato · Contratto attivo",
    "de": "Zugelassen · Aktiver Vertrag",
    "es": "Aprobado · Contrato vigente"
  },
  "المنطقة: ": {
    "en": "Area: ",
    "fr": "Région : ",
    "it": "Zona: ",
    "de": "Gebiet: ",
    "es": "Zona: "
  },
  "العنوان: ": {
    "en": "Address: ",
    "fr": "Adresse : ",
    "it": "Indirizzo: ",
    "de": "Adresse: ",
    "es": "Dirección: "
  },
  "عرض الموقع": {
    "en": "View location",
    "fr": "Voir l’emplacement",
    "it": "Visualizza posizione",
    "de": "Standort anzeigen",
    "es": "Ver ubicación"
  },
  "الموقع الإلكتروني للمركز": {
    "en": "Centre website",
    "fr": "Site web du centre",
    "it": "Sito web del centro",
    "de": "Website des Zentrums",
    "es": "Sitio web del centro"
  },
  "لا توجد مراكز متعاقدة ومعتمدة للنشر حالياً.": {
    "en": "There are currently no contracted and approved centres for publication.",
    "fr": "Aucun centre sous contrat et agréé n’est actuellement disponible pour publication.",
    "it": "Al momento non ci sono centri convenzionati e approvati per la pubblicazione.",
    "de": "Derzeit gibt es keine vertraglich gebundenen und zur Veröffentlichung freigegebenen Zentren.",
    "es": "Actualmente no hay centros asociados aprobados para su publicación."
  },
  "تعذر تحميل دليل المراكز المعتمدة حالياً. يرجى المحاولة لاحقاً.": {
    "en": "The approved-centre directory could not be loaded. Please try again later.",
    "fr": "Impossible de charger l’annuaire des centres agréés. Veuillez réessayer plus tard.",
    "it": "Impossibile caricare l’elenco dei centri approvati. Riprova più tardi.",
    "de": "Das Verzeichnis der zugelassenen Zentren konnte nicht geladen werden. Bitte versuchen Sie es später erneut.",
    "es": "No se pudo cargar el directorio de centros aprobados. Inténtelo de nuevo más tarde."
  },
  "المنطقة:": {
    "en": "Area:",
    "fr": "Région :",
    "it": "Zona:",
    "de": "Gebiet:",
    "es": "Zona:"
  },
  "العنوان:": {
    "en": "Address:",
    "fr": "Adresse :",
    "it": "Indirizzo:",
    "de": "Adresse:",
    "es": "Dirección:"
  },
  "لا توجد عروض معتمدة وسارية حالياً.": {
    "en": "There are currently no approved and active offers.",
    "fr": "Aucune offre approuvée et en cours n’est actuellement disponible.",
    "it": "Al momento non ci sono offerte approvate e attive.",
    "de": "Derzeit gibt es keine genehmigten und gültigen Angebote.",
    "es": "Actualmente no hay ofertas aprobadas y vigentes."
  }
});


  Object.assign(extraTranslations, {
  "واجهة منصة رفيق بالصورة الأصلية والشعار داخل المربع الأبيض": {
    "en": "RAFIQ platform interface with the original image and logo inside the white frame",
    "fr": "Interface de la plateforme RAFIQ avec l’image originale et le logo dans le cadre blanc",
    "it": "Interfaccia della piattaforma RAFIQ con l’immagine originale e il logo nel riquadro bianco",
    "de": "RAFIQ-Plattformoberfläche mit Originalbild und Logo im weißen Rahmen",
    "es": "Interfaz de la plataforma RAFIQ con la imagen original y el logotipo dentro del recuadro blanco"
  },
  "الصورة المرجعية لبطاقة RAFIQ FAMILY PASS بوجهيها": {
    "en": "Reference image of both sides of the RAFIQ FAMILY PASS card",
    "fr": "Image de référence des deux faces de la carte RAFIQ FAMILY PASS",
    "it": "Immagine di riferimento dei due lati della carta RAFIQ FAMILY PASS",
    "de": "Referenzbild der Vorder- und Rückseite der RAFIQ FAMILY PASS-Karte",
    "es": "Imagen de referencia de ambas caras de la tarjeta RAFIQ FAMILY PASS"
  },
  "شعار RAFIQ | رفيق": {
    "en": "RAFIQ | Rafiq logo",
    "fr": "Logo RAFIQ | Rafiq",
    "it": "Logo RAFIQ | Rafiq",
    "de": "RAFIQ | Rafiq-Logo",
    "es": "Logotipo de RAFIQ | Rafiq"
  },
  "رعاية الأزواج والعائلة": {
    "en": "Older adults and family care",
    "fr": "Accompagnement des personnes âgées et des familles",
    "it": "Assistenza agli anziani e alle famiglie",
    "de": "Betreuung älterer Menschen und Familien",
    "es": "Atención a personas mayores y familias"
  },
  "💊 خدمة معلوماتية جديدة غير مسبوقة": {
    "en": "💊 A new, unique information service",
    "fr": "💊 Un nouveau service d’information inédit",
    "it": "💊 Un nuovo servizio informativo senza precedenti",
    "de": "💊 Ein neuartiger Informationsdienst",
    "es": "💊 Un nuevo servicio informativo sin precedentes"
  },
  "🔎 تسجيل الدخول دليل الأدوية والصيدليات": {
    "en": "🔎 Open the medicine and pharmacy directory",
    "fr": "🔎 Ouvrir l’annuaire des médicaments et pharmacies",
    "it": "🔎 Apri l’elenco di farmaci e farmacie",
    "de": "🔎 Arzneimittel- und Apothekenverzeichnis öffnen",
    "es": "🔎 Abrir el directorio de medicamentos y farmacias"
  },
  "هذه المعلومات لأغراض تعليمية فقط. لا توصي RAFIQ بتغيير الأدوية أو جرعاتها. يُرجى التأكد من توفر الدواء مباشرةً من الصيدلية.": {
    "en": "This information is for educational purposes only. RAFIQ does not recommend changing medicines or doses. Confirm medicine availability directly with the pharmacy.",
    "fr": "Ces informations sont fournies à des fins éducatives uniquement. RAFIQ ne recommande aucune modification des médicaments ou des doses. Vérifiez directement la disponibilité auprès de la pharmacie.",
    "it": "Queste informazioni hanno solo finalità educative. RAFIQ non consiglia di modificare farmaci o dosaggi. Verifica la disponibilità direttamente con la farmacia.",
    "de": "Diese Informationen dienen ausschließlich Bildungszwecken. RAFIQ empfiehlt keine Änderungen an Medikamenten oder Dosierungen. Bitte bestätigen Sie die Verfügbarkeit direkt bei der Apotheke.",
    "es": "Esta información tiene fines exclusivamente educativos. RAFIQ no recomienda cambiar medicamentos ni dosis. Confirme la disponibilidad directamente con la farmacia."
  },
  "🥗 الاهتمام بالتغذية اليومية في رفيق": {
    "en": "🥗 Daily nutrition at RAFIQ",
    "fr": "🥗 Nutrition quotidienne chez RAFIQ",
    "it": "🥗 Alimentazione quotidiana in RAFIQ",
    "de": "🥗 Tägliche Ernährung bei RAFIQ",
    "es": "🥗 Nutrición diaria en RAFIQ"
  },
  "لا توجد عروض معتمدة وسارية حالياً.": {
    "en": "There are currently no approved and active offers.",
    "fr": "Aucune offre approuvée et en cours n’est actuellement disponible.",
    "it": "Al momento non ci sono offerte approvate e attive.",
    "de": "Derzeit gibt es keine genehmigten und gültigen Angebote.",
    "es": "Actualmente no hay ofertas aprobadas y vigentes."
  }
});


  Object.assign(extraTranslations, {
  "— نصل بالحب والأمان لرعاية العائلة": {
    "en": "— Connecting families through care and safety",
    "fr": "— Relier les familles grâce aux soins et à la sécurité",
    "it": "— Unire le famiglie attraverso la cura e la sicurezza",
    "de": "— Wir verbinden Familien durch Fürsorge und Sicherheit",
    "es": "— Conectamos a las familias mediante atención y seguridad"
  }
});


  Object.assign(extraTranslations, {
  "مقدم الرعاية المنزلية": {
    "en": "Home care provider",
    "fr": "Prestataire de soins à domicile",
    "it": "Operatore di assistenza domiciliare",
    "de": "Häusliche Betreuungskraft",
    "es": "Cuidador a domicilio"
  },
  "التمريض المنزلي": {
    "en": "Home nursing care",
    "fr": "Soins infirmiers à domicile",
    "it": "Assistenza infermieristica domiciliare",
    "de": "Häusliche Krankenpflege",
    "es": "Atención de enfermería a domicilio"
  },
  "العلاج الفيزيائي المنزلي": {
    "en": "Home physiotherapy",
    "fr": "Physiothérapie à domicile",
    "it": "Fisioterapia domiciliare",
    "de": "Physiotherapie zu Hause",
    "es": "Fisioterapia a domicilio"
  }
});


  // Public specialty directory copy: reviewed translations for all six locales.
  Object.assign(extraTranslations, {
  "المختبرات الطبية | RAFIQ رفيق": {
    "en": "Medical Laboratories | RAFIQ",
    "fr": "Laboratoires médicaux | RAFIQ",
    "it": "Laboratori medici | RAFIQ",
    "de": "Medizinische Labore | RAFIQ",
    "es": "Laboratorios médicos | RAFIQ"
  },
  "تقدم هذه الصفحة دليلاً تعريفياً بالمختبرات الطبية وخدمات التحاليل والفحوصات في لبنان. يمكن للزائر مراجعة المعلومات المنشورة عن كل مختبر ووسائل التواصل الرسمية، ثم التأكد مباشرة من المختبر والطبيب من نوع الفحص ومتطلبات التحضير والسعر والتوفر.": {
    "en": "This page is an informational directory of medical laboratories and testing services in Lebanon. Visitors can review each laboratory’s published details and official contact information, then confirm the test, preparation requirements, price, and availability directly with the laboratory and their physician.",
    "fr": "Cette page est un annuaire informatif des laboratoires médicaux et des services d’analyses au Liban. Les visiteurs peuvent consulter les informations publiées et les coordonnées officielles de chaque laboratoire, puis confirmer directement avec le laboratoire et leur médecin le type d’examen, la préparation, le prix et la disponibilité.",
    "it": "Questa pagina è un elenco informativo di laboratori medici e servizi di analisi in Libano. I visitatori possono consultare i dati pubblicati e i contatti ufficiali di ciascun laboratorio, quindi confermare direttamente con il laboratorio e il medico il tipo di esame, la preparazione, il prezzo e la disponibilità.",
    "de": "Diese Seite ist ein Informationsverzeichnis medizinischer Labore und Untersuchungsdienste im Libanon. Besucher können die veröffentlichten Angaben und offiziellen Kontaktdaten prüfen und anschließend Art der Untersuchung, Vorbereitung, Preis und Verfügbarkeit direkt mit dem Labor und ihrem Arzt bestätigen.",
    "es": "Esta página es un directorio informativo de laboratorios médicos y servicios de análisis en el Líbano. Los visitantes pueden consultar los datos publicados y los contactos oficiales de cada laboratorio y confirmar directamente con el laboratorio y su médico el tipo de prueba, la preparación, el precio y la disponibilidad."
  },
  "استكشف معلومات الفئة": {
    "en": "Explore category information",
    "fr": "Consulter les informations de la catégorie",
    "it": "Esplora le informazioni della categoria",
    "de": "Kategorieinformationen ansehen",
    "es": "Explorar información de la categoría"
  },
  "تواصل مع إدارة RAFIQ": {
    "en": "Contact RAFIQ management",
    "fr": "Contacter l’administration de RAFIQ",
    "it": "Contatta la direzione RAFIQ",
    "de": "RAFIQ-Verwaltung kontaktieren",
    "es": "Contactar con la administración de RAFIQ"
  },
  "الخدمات والمعلومات التي تشملها هذه الفئة": {
    "en": "Services and information in this category",
    "fr": "Services et informations de cette catégorie",
    "it": "Servizi e informazioni di questa categoria",
    "de": "Leistungen und Informationen in dieser Kategorie",
    "es": "Servicios e información de esta categoría"
  },
  "الفحوصات والخدمات التي يمكن التعريف بها": {
    "en": "Tests and services that may be listed",
    "fr": "Examens et services pouvant être présentés",
    "it": "Esami e servizi che possono essere presentati",
    "de": "Untersuchungen und Leistungen, die vorgestellt werden können",
    "es": "Pruebas y servicios que pueden incluirse"
  },
  "تحاليل الدم والعدّ الدموي": {
    "en": "Blood tests and complete blood counts",
    "fr": "Analyses sanguines et numérations formule sanguine",
    "it": "Esami del sangue ed emocromo",
    "de": "Bluttests und Blutbild",
    "es": "Análisis de sangre y hemogramas"
  },
  "التحاليل الكيميائية والهرمونية": {
    "en": "Biochemistry and hormone tests",
    "fr": "Analyses biochimiques et hormonales",
    "it": "Analisi biochimiche e ormonali",
    "de": "Klinisch-chemische und Hormonuntersuchungen",
    "es": "Análisis bioquímicos y hormonales"
  },
  "فحوصات الفيتامينات والمعادن": {
    "en": "Vitamin and mineral tests",
    "fr": "Dosages des vitamines et minéraux",
    "it": "Esami di vitamine e minerali",
    "de": "Vitamin- und Mineralstofftests",
    "es": "Pruebas de vitaminas y minerales"
  },
  "الفحوصات الوقائية وفحوصات المتابعة": {
    "en": "Preventive and follow-up tests",
    "fr": "Examens préventifs et de suivi",
    "it": "Esami preventivi e di controllo",
    "de": "Vorsorge- und Verlaufskontrollen",
    "es": "Pruebas preventivas y de seguimiento"
  },
  "الفحوصات المتخصصة بحسب خدمات كل مختبر": {
    "en": "Specialized tests offered by each laboratory",
    "fr": "Examens spécialisés selon les services de chaque laboratoire",
    "it": "Esami specialistici secondo i servizi di ciascun laboratorio",
    "de": "Spezialuntersuchungen je nach Angebot des Labors",
    "es": "Pruebas especializadas según los servicios de cada laboratorio"
  },
  "ماذا تتضمن بطاقة المختبر؟": {
    "en": "What does a laboratory listing include?",
    "fr": "Que contient la fiche du laboratoire ?",
    "it": "Cosa include la scheda del laboratorio?",
    "de": "Welche Angaben enthält der Laboreintrag?",
    "es": "¿Qué incluye la ficha del laboratorio?"
  },
  "اسم المختبر وموقعه والمنطقة": {
    "en": "Laboratory name, location, and area",
    "fr": "Nom du laboratoire, emplacement et région",
    "it": "Nome, posizione e zona del laboratorio",
    "de": "Name, Standort und Gebiet des Labors",
    "es": "Nombre, ubicación y zona del laboratorio"
  },
  "أرقام التواصل وساعات العمل بعد التحقق": {
    "en": "Verified contact numbers and opening hours",
    "fr": "Coordonnées et horaires d’ouverture après vérification",
    "it": "Contatti e orari di apertura dopo la verifica",
    "de": "Geprüfte Kontaktdaten und Öffnungszeiten",
    "es": "Contactos y horarios verificados"
  },
  "قائمة الخدمات والفحوصات التي يقدمها المختبر": {
    "en": "List of services and tests offered by the laboratory",
    "fr": "Liste des services et examens proposés par le laboratoire",
    "it": "Elenco dei servizi e degli esami offerti dal laboratorio",
    "de": "Liste der angebotenen Leistungen und Untersuchungen",
    "es": "Lista de servicios y pruebas que ofrece el laboratorio"
  },
  "العروض أو الحسومات المعتمدة وتاريخ صلاحيتها": {
    "en": "Approved offers or discounts and their validity dates",
    "fr": "Offres ou réductions approuvées et dates de validité",
    "it": "Offerte o sconti approvati e relative date di validità",
    "de": "Genehmigte Angebote oder Rabatte und deren Gültigkeitsdaten",
    "es": "Ofertas o descuentos aprobados y sus fechas de validez"
  },
  "الإعلانات المعتمدة ودليل الجهات": {
    "en": "Approved advertisements and provider directory",
    "fr": "Annonces approuvées et annuaire des prestataires",
    "it": "Annunci approvati ed elenco dei fornitori",
    "de": "Genehmigte Anzeigen und Anbieterverzeichnis",
    "es": "Anuncios aprobados y directorio de proveedores"
  },
  "تظهر هنا الإعلانات الخاصة بهذا الاختصاص فقط، بعد مراجعة الإدارة واعتمادها. لا تُعرض الإعلانات غير المعتمدة أو المنتهية.": {
    "en": "Only advertisements for this specialty appear here after management review and approval. Unapproved or expired advertisements are not displayed.",
    "fr": "Seules les annonces relatives à cette spécialité sont affichées ici après examen et approbation de l’administration. Les annonces non approuvées ou expirées ne sont pas affichées.",
    "it": "Qui vengono mostrati solo gli annunci relativi a questa specialità, dopo la verifica e l’approvazione della direzione. Gli annunci non approvati o scaduti non vengono visualizzati.",
    "de": "Hier erscheinen nur Anzeigen zu diesem Fachgebiet, nachdem sie von der Verwaltung geprüft und genehmigt wurden. Nicht genehmigte oder abgelaufene Anzeigen werden nicht angezeigt.",
    "es": "Aquí solo aparecen anuncios de esta especialidad tras la revisión y aprobación de la administración. No se muestran anuncios no aprobados o caducados."
  },
  "تُعرض بيانات الإعلان ووسائل التواصل والصورة وفترة النشر وفق ما اعتمدته إدارة RAFIQ.": {
    "en": "Advertisement details, contact information, image, and publication period are displayed as approved by RAFIQ management.",
    "fr": "Les détails de l’annonce, les coordonnées, l’image et la période de publication sont affichés conformément à l’approbation de l’administration de RAFIQ.",
    "it": "I dettagli dell’annuncio, i contatti, l’immagine e il periodo di pubblicazione vengono mostrati secondo quanto approvato dalla direzione RAFIQ.",
    "de": "Anzeigendetails, Kontaktdaten, Bild und Veröffentlichungszeitraum werden gemäß der Freigabe durch die RAFIQ-Verwaltung angezeigt.",
    "es": "Los detalles del anuncio, los datos de contacto, la imagen y el periodo de publicación se muestran según lo aprobado por la administración de RAFIQ."
  },
  "تنويه مهم": {
    "en": "Important notice",
    "fr": "Avis important",
    "it": "Avviso importante",
    "de": "Wichtiger Hinweis",
    "es": "Aviso importante"
  },
  "لا تعرض هذه الصفحة نتائج فحوصات أو تشخّص الحالات. اختيار الفحوصات وتفسير النتائج يكونان بالتنسيق مع الطبيب أو المختص. لا تُنشر أسماء المختبرات أو الأسعار أو العروض قبل مراجعة الإدارة واعتمادها.": {
    "en": "This page does not display test results or diagnose medical conditions. Test selection and result interpretation must be handled with a physician or qualified professional. Laboratory names, prices, and offers are not published before management review and approval.",
    "fr": "Cette page n’affiche pas de résultats d’analyses et ne pose aucun diagnostic. Le choix des examens et l’interprétation des résultats doivent être effectués avec un médecin ou un professionnel qualifié. Les noms des laboratoires, les prix et les offres ne sont publiés qu’après examen et approbation de l’administration.",
    "it": "Questa pagina non mostra risultati di analisi né formula diagnosi. La scelta degli esami e l’interpretazione dei risultati devono avvenire con un medico o un professionista qualificato. Nomi dei laboratori, prezzi e offerte vengono pubblicati solo dopo la verifica e l’approvazione della direzione.",
    "de": "Diese Seite zeigt keine Untersuchungsergebnisse an und stellt keine Diagnosen. Die Auswahl von Untersuchungen und die Interpretation von Ergebnissen müssen mit einem Arzt oder einer qualifizierten Fachkraft erfolgen. Labornamen, Preise und Angebote werden erst nach Prüfung und Freigabe durch die Verwaltung veröffentlicht.",
    "es": "Esta página no muestra resultados de pruebas ni diagnostica enfermedades. La selección de pruebas y la interpretación de los resultados deben realizarse con un médico o profesional cualificado. Los nombres de laboratorios, precios y ofertas solo se publican tras la revisión y aprobación de la administración."
  },
  "أسئلة شائعة عن دليل المختبرات الطبية": {
    "en": "Frequently asked questions about the medical laboratory directory",
    "fr": "Questions fréquentes sur l’annuaire des laboratoires médicaux",
    "it": "Domande frequenti sull’elenco dei laboratori medici",
    "de": "Häufig gestellte Fragen zum Verzeichnis medizinischer Labore",
    "es": "Preguntas frecuentes sobre el directorio de laboratorios médicos"
  },
  "هل تعرض الصفحة نتائج التحاليل أو تفسرها؟": {
    "en": "Does this page display or interpret laboratory results?",
    "fr": "Cette page affiche-t-elle ou interprète-t-elle les résultats d’analyses ?",
    "it": "Questa pagina mostra o interpreta i risultati delle analisi?",
    "de": "Zeigt oder interpretiert diese Seite Laborergebnisse?",
    "es": "¿Esta página muestra o interpreta resultados de análisis?"
  },
  "لا. RAFIQ لا يستقبل نتائج الفحوصات ولا يشخّص الحالات ولا يفسر النتائج. يرجى مراجعة الطبيب أو المختص المسؤول عن الرعاية.": {
    "en": "No. RAFIQ does not receive test results, diagnose conditions, or interpret results. Please consult the physician or professional responsible for care.",
    "fr": "Non. RAFIQ ne reçoit pas de résultats d’examens, ne pose pas de diagnostic et n’interprète pas les résultats. Veuillez consulter le médecin ou le professionnel responsable des soins.",
    "it": "No. RAFIQ non riceve risultati di esami, non formula diagnosi e non interpreta i risultati. Rivolgiti al medico o al professionista responsabile dell’assistenza.",
    "de": "Nein. RAFIQ erhält keine Untersuchungsergebnisse, stellt keine Diagnosen und interpretiert keine Ergebnisse. Bitte wenden Sie sich an den behandelnden Arzt oder die zuständige Fachkraft.",
    "es": "No. RAFIQ no recibe resultados de pruebas, no diagnostica enfermedades ni interpreta resultados. Consulte al médico o profesional responsable de la atención."
  },
  "هل كل المختبرات الظاهرة معتمدة من RAFIQ؟": {
    "en": "Are all listed laboratories approved by RAFIQ?",
    "fr": "Tous les laboratoires affichés sont-ils agréés par RAFIQ ?",
    "it": "Tutti i laboratori elencati sono approvati da RAFIQ?",
    "de": "Sind alle aufgeführten Labore von RAFIQ freigegeben?",
    "es": "¿Todos los laboratorios publicados están aprobados por RAFIQ?"
  },
  "لا تعني المعلومات التعريفية اعتماد المختبر. تُنشر صفة الاعتماد والإعلانات بعد استكمال مراجعة الإدارة والتحقق والتعاقد المطلوب.": {
    "en": "Informational listings do not mean a laboratory is approved. Approval status and advertisements are published only after management review, verification, and any required agreement are complete.",
    "fr": "Une fiche informative ne signifie pas que le laboratoire est agréé. Le statut d’agrément et les annonces ne sont publiés qu’après examen, vérification et conclusion des accords nécessaires.",
    "it": "La presenza nell’elenco informativo non significa che il laboratorio sia approvato. Lo stato di approvazione e gli annunci vengono pubblicati solo dopo la verifica della direzione e il completamento degli accordi richiesti.",
    "de": "Ein Informationseintrag bedeutet nicht, dass ein Labor freigegeben ist. Der Freigabestatus und Anzeigen werden erst nach Prüfung, Verifizierung und Abschluss erforderlicher Vereinbarungen veröffentlicht.",
    "es": "La inclusión informativa no significa que un laboratorio esté aprobado. El estado de aprobación y los anuncios se publican solo después de completar la revisión, verificación y los acuerdos necesarios."
  },
  "كيف أتأكد من سعر الفحص أو موعده؟": {
    "en": "How can I confirm a test price or appointment?",
    "fr": "Comment confirmer le prix d’un examen ou un rendez-vous ?",
    "it": "Come posso confermare il prezzo di un esame o un appuntamento?",
    "de": "Wie kann ich den Preis einer Untersuchung oder einen Termin bestätigen?",
    "es": "¿Cómo puedo confirmar el precio de una prueba o una cita?"
  },
  "تواصل مباشرة مع المختبر لتأكيد السعر والتوفر وساعات العمل ومتطلبات التحضير قبل التوجه إليه.": {
    "en": "Contact the laboratory directly to confirm the price, availability, opening hours, and preparation requirements before visiting.",
    "fr": "Contactez directement le laboratoire pour confirmer le prix, la disponibilité, les horaires et les consignes de préparation avant de vous déplacer.",
    "it": "Contatta direttamente il laboratorio per confermare prezzo, disponibilità, orari e istruzioni di preparazione prima di recarti sul posto.",
    "de": "Wenden Sie sich direkt an das Labor, um Preis, Verfügbarkeit, Öffnungszeiten und Vorbereitungsanforderungen vor Ihrem Besuch zu bestätigen.",
    "es": "Póngase en contacto directamente con el laboratorio para confirmar el precio, la disponibilidad, el horario y los requisitos de preparación antes de acudir."
  },
  "هل يحدد RAFIQ الفحوصات التي أحتاج إليها؟": {
    "en": "Does RAFIQ decide which tests I need?",
    "fr": "RAFIQ détermine-t-il les examens dont j’ai besoin ?",
    "it": "RAFIQ decide quali esami devo fare?",
    "de": "Legt RAFIQ fest, welche Untersuchungen ich benötige?",
    "es": "¿RAFIQ determina qué pruebas necesito?"
  },
  "لا. يحدد الطبيب أو المختص الفحوصات المناسبة بحسب الحالة؛ الصفحة مخصصة للمعلومات والتعريف بالمؤسسات فقط.": {
    "en": "No. A physician or qualified professional determines which tests are appropriate for the individual case. This page is for information about institutions only.",
    "fr": "Non. Le médecin ou le professionnel qualifié détermine les examens adaptés à chaque situation ; cette page fournit uniquement des informations sur les établissements.",
    "it": "No. Il medico o il professionista qualificato stabilisce gli esami appropriati in base al caso; questa pagina fornisce solo informazioni sugli enti.",
    "de": "Nein. Ein Arzt oder eine qualifizierte Fachkraft legt die geeigneten Untersuchungen fest. Diese Seite dient ausschließlich der Information über Einrichtungen.",
    "es": "No. El médico o profesional cualificado determina las pruebas adecuadas según cada caso. Esta página ofrece únicamente información sobre las instituciones."
  },
  "© RAFIQ | رفيق · المعلومات والإعلانات تخضع لمراجعة الإدارة": {
    "en": "© RAFIQ | Rafiq · Information and advertisements are subject to management review",
    "fr": "© RAFIQ | Rafiq · Les informations et annonces sont soumises à l’examen de l’administration",
    "it": "© RAFIQ | Rafiq · Informazioni e annunci sono soggetti alla verifica della direzione",
    "de": "© RAFIQ | Rafiq · Informationen und Anzeigen unterliegen der Prüfung durch die Verwaltung",
    "es": "© RAFIQ | Rafiq · La información y los anuncios están sujetos a revisión administrativa"
  },
  "مراكز الأشعة والتصوير الطبي | RAFIQ رفيق": {
    "en": "Radiology and Medical Imaging Centres | RAFIQ",
    "fr": "Centres de radiologie et d’imagerie médicale | RAFIQ",
    "it": "Centri di radiologia e diagnostica per immagini | RAFIQ",
    "de": "Radiologie- und medizinische Bildgebungszentren | RAFIQ",
    "es": "Centros de radiología e imagen médica | RAFIQ"
  },
  "تقدم هذه الصفحة دليلاً تعريفياً بمراكز الأشعة والتصوير الطبي في لبنان، وتوضح أنواع خدمات التصوير التي يمكن أن تقدمها المراكز ومعلومات التواصل المنشورة. تختلف التجهيزات والخدمات من مركز إلى آخر؛ لذلك يجب تأكيد نوع التصوير والتوفر والسعر والتحضير مباشرة مع المركز وبحسب توجيه الطبيب.": {
    "en": "This page is an informational directory of radiology and medical imaging centres in Lebanon. It describes imaging services that centres may offer and their published contact details. Equipment and services vary, so confirm the imaging type, availability, price, and preparation directly with the centre and according to your physician’s instructions.",
    "fr": "Cette page est un annuaire informatif des centres de radiologie et d’imagerie médicale au Liban. Elle présente les services d’imagerie susceptibles d’être proposés et les coordonnées publiées. Les équipements et services varient ; confirmez directement auprès du centre le type d’examen, la disponibilité, le prix et la préparation, selon les indications de votre médecin.",
    "it": "Questa pagina è un elenco informativo dei centri di radiologia e diagnostica per immagini in Libano. Descrive i servizi di imaging che i centri possono offrire e i contatti pubblicati. Attrezzature e servizi variano: conferma direttamente con il centro il tipo di esame, la disponibilità, il prezzo e la preparazione secondo le indicazioni del medico.",
    "de": "Diese Seite ist ein Informationsverzeichnis für Radiologie- und Bildgebungszentren im Libanon. Sie beschreibt mögliche Bildgebungsleistungen und veröffentlichte Kontaktdaten. Ausstattung und Leistungen unterscheiden sich; bestätigen Sie Art der Untersuchung, Verfügbarkeit, Preis und Vorbereitung direkt beim Zentrum und gemäß ärztlicher Anweisung.",
    "es": "Esta página es un directorio informativo de centros de radiología e imagen médica en el Líbano. Describe los servicios de imagen que pueden ofrecer los centros y sus datos de contacto publicados. El equipamiento y los servicios varían; confirme directamente con el centro el tipo de estudio, la disponibilidad, el precio y la preparación según las indicaciones de su médico."
  },
  "مجالات التصوير التي يمكن إدراجها": {
    "en": "Imaging services that may be listed",
    "fr": "Services d’imagerie pouvant être répertoriés",
    "it": "Servizi di diagnostica per immagini che possono essere elencati",
    "de": "Bildgebungsverfahren, die aufgeführt werden können",
    "es": "Servicios de imagen que pueden incluirse"
  },
  "الأشعة السينية (X-ray)": {
    "en": "X-ray imaging",
    "fr": "Radiographie (rayons X)",
    "it": "Radiografia (raggi X)",
    "de": "Röntgen (X-ray)",
    "es": "Radiografía (rayos X)"
  },
  "التصوير بالموجات فوق الصوتية (Ultrasound / Echo)": {
    "en": "Ultrasound / Echo imaging",
    "fr": "Échographie",
    "it": "Ecografia",
    "de": "Ultraschall / Sonografie",
    "es": "Ecografía"
  },
  "التصوير بالرنين المغناطيسي (MRI)": {
    "en": "Magnetic resonance imaging (MRI)",
    "fr": "Imagerie par résonance magnétique (IRM)",
    "it": "Risonanza magnetica (RM)",
    "de": "Magnetresonanztomographie (MRT)",
    "es": "Resonancia magnética (RM)"
  },
  "التصوير الطبقي المحوري (CT Scan)": {
    "en": "Computed tomography (CT scan)",
    "fr": "Tomodensitométrie (scanner)",
    "it": "Tomografia computerizzata (TC)",
    "de": "Computertomographie (CT)",
    "es": "Tomografía computarizada (TC)"
  },
  "تخطيط القلب والدماغ (ECG / EEG) عند توفرها لدى المركز": {
    "en": "ECG / EEG when available at the centre",
    "fr": "ECG / EEG selon disponibilité au centre",
    "it": "ECG / EEG se disponibili presso il centro",
    "de": "EKG / EEG, sofern im Zentrum verfügbar",
    "es": "ECG / EEG cuando estén disponibles en el centro"
  },
  "معلومات المركز الإعلانية": {
    "en": "Centre listing information",
    "fr": "Informations sur le centre",
    "it": "Informazioni sul centro",
    "de": "Angaben zum Zentrum",
    "es": "Información del centro"
  },
  "اسم المركز وعنوانه والمنطقة": {
    "en": "Centre name, address, and area",
    "fr": "Nom, adresse et région du centre",
    "it": "Nome, indirizzo e zona del centro",
    "de": "Name, Adresse und Gebiet des Zentrums",
    "es": "Nombre, dirección y zona del centro"
  },
  "وسائل التواصل وساعات استقبال المراجعين": {
    "en": "Contact details and patient reception hours",
    "fr": "Coordonnées et horaires d’accueil des patients",
    "it": "Contatti e orari di ricevimento dei pazienti",
    "de": "Kontaktdaten und Sprechzeiten für Besucher",
    "es": "Datos de contacto y horario de atención a pacientes"
  },
  "أنواع التصوير المتاحة فعلياً": {
    "en": "Imaging services actually available",
    "fr": "Services d’imagerie réellement disponibles",
    "it": "Servizi di imaging effettivamente disponibili",
    "de": "Tatsächlich verfügbare Bildgebungsleistungen",
    "es": "Servicios de imagen realmente disponibles"
  },
  "العروض المعتمدة وشروطها ومدتها": {
    "en": "Approved offers, terms, and validity period",
    "fr": "Offres approuvées, conditions et durée de validité",
    "it": "Offerte approvate, condizioni e periodo di validità",
    "de": "Genehmigte Angebote, Bedingungen und Gültigkeitsdauer",
    "es": "Ofertas aprobadas, condiciones y periodo de validez"
  },
  "تختلف الخدمات والتجهيزات من مركز إلى آخر. لا تعتبر هذه الصفحة حجزاً أو إحالة طبية، ولا تغني عن طلب توجيه الطبيب بشأن نوع التصوير المناسب. يجب التأكد من التوفر والسعر مباشرة من المركز.": {
    "en": "Services and equipment vary by centre. This page is not a booking or medical referral and does not replace your physician’s guidance on appropriate imaging. Confirm availability and price directly with the centre.",
    "fr": "Les services et équipements varient selon les centres. Cette page ne constitue ni une réservation ni une orientation médicale et ne remplace pas l’avis de votre médecin sur l’examen approprié. Confirmez directement la disponibilité et le prix auprès du centre.",
    "it": "Servizi e attrezzature variano da un centro all’altro. Questa pagina non costituisce una prenotazione né un invio medico e non sostituisce le indicazioni del medico sull’esame appropriato. Conferma direttamente con il centro disponibilità e prezzo.",
    "de": "Leistungen und Ausstattung unterscheiden sich je nach Zentrum. Diese Seite ist weder eine Buchung noch eine medizinische Überweisung und ersetzt nicht die ärztliche Beratung zur geeigneten Bildgebung. Bestätigen Sie Verfügbarkeit und Preis direkt beim Zentrum.",
    "es": "Los servicios y el equipamiento varían según el centro. Esta página no constituye una reserva ni una derivación médica y no sustituye las indicaciones de su médico sobre el estudio adecuado. Confirme directamente con el centro la disponibilidad y el precio."
  },
  "أسئلة شائعة عن مراكز الأشعة والتصوير": {
    "en": "Frequently asked questions about radiology and imaging centres",
    "fr": "Questions fréquentes sur les centres de radiologie et d’imagerie",
    "it": "Domande frequenti sui centri di radiologia e diagnostica per immagini",
    "de": "Häufig gestellte Fragen zu Radiologie- und Bildgebungszentren",
    "es": "Preguntas frecuentes sobre centros de radiología e imagen"
  },
  "هل جميع المراكز تقدم كل أنواع التصوير؟": {
    "en": "Do all centres offer every type of imaging?",
    "fr": "Tous les centres proposent-ils tous les types d’imagerie ?",
    "it": "Tutti i centri offrono ogni tipo di esame diagnostico?",
    "de": "Bieten alle Zentren jede Art der Bildgebung an?",
    "es": "¿Todos los centros ofrecen todos los tipos de estudios?"
  },
  "لا. تختلف التجهيزات والخدمات بين المراكز، ويجب التأكد مباشرة من المركز من توفر نوع التصوير المطلوب.": {
    "en": "No. Equipment and services vary between centres. Confirm directly with the centre that the required imaging service is available.",
    "fr": "Non. Les équipements et services varient selon les centres. Vérifiez directement auprès du centre que l’examen souhaité est disponible.",
    "it": "No. Attrezzature e servizi variano tra i centri. Verifica direttamente con il centro la disponibilità dell’esame richiesto.",
    "de": "Nein. Ausstattung und Leistungen unterscheiden sich zwischen den Zentren. Bestätigen Sie direkt beim Zentrum, ob die gewünschte Untersuchung verfügbar ist.",
    "es": "No. El equipamiento y los servicios varían entre centros. Confirme directamente con el centro si está disponible el estudio solicitado."
  },
  "هل يوصي RAFIQ بنوع فحص أو تصوير معين؟": {
    "en": "Does RAFIQ recommend a specific test or imaging procedure?",
    "fr": "RAFIQ recommande-t-il un examen ou une imagerie en particulier ?",
    "it": "RAFIQ consiglia un esame o una procedura di imaging specifica?",
    "de": "Empfiehlt RAFIQ eine bestimmte Untersuchung oder Bildgebung?",
    "es": "¿RAFIQ recomienda una prueba o estudio de imagen específico?"
  },
  "لا. يحدد الطبيب المعالج الحاجة إلى التصوير ونوعه. RAFIQ دليل معلوماتي وليس جهة إحالة أو تشخيص.": {
    "en": "No. The treating physician determines whether imaging is needed and which type. RAFIQ is an informational directory, not a referral or diagnostic provider.",
    "fr": "Non. Le médecin traitant détermine la nécessité et le type d’imagerie. RAFIQ est un annuaire informatif, et non un service d’orientation ou de diagnostic.",
    "it": "No. Il medico curante determina la necessità e il tipo di esame. RAFIQ è un elenco informativo, non un servizio di invio o diagnosi.",
    "de": "Nein. Der behandelnde Arzt bestimmt, ob eine Bildgebung erforderlich ist und welche Art. RAFIQ ist ein Informationsverzeichnis und keine Überweisungs- oder Diagnosestelle.",
    "es": "No. El médico tratante determina la necesidad y el tipo de estudio. RAFIQ es un directorio informativo, no un servicio de derivación ni diagnóstico."
  },
  "كيف أتأكد من السعر والموعد ومتطلبات التحضير؟": {
    "en": "How do I confirm the price, appointment, and preparation requirements?",
    "fr": "Comment confirmer le prix, le rendez-vous et les consignes de préparation ?",
    "it": "Come confermo prezzo, appuntamento e istruzioni di preparazione?",
    "de": "Wie bestätige ich Preis, Termin und Vorbereitungsanforderungen?",
    "es": "¿Cómo confirmo el precio, la cita y los requisitos de preparación?"
  },
  "تواصل مباشرة مع المركز قبل الزيارة لتأكيد السعر والتوفر والموعد وأي تعليمات تحضير يحددها الفريق المختص.": {
    "en": "Contact the centre before your visit to confirm the price, availability, appointment, and any preparation instructions provided by its clinical team.",
    "fr": "Contactez le centre avant votre visite pour confirmer le prix, la disponibilité, le rendez-vous et les consignes de préparation données par son équipe clinique.",
    "it": "Contatta il centro prima della visita per confermare prezzo, disponibilità, appuntamento e istruzioni di preparazione fornite dal personale clinico.",
    "de": "Kontaktieren Sie das Zentrum vor Ihrem Besuch, um Preis, Verfügbarkeit, Termin und etwaige Vorbereitungsanweisungen des klinischen Teams zu bestätigen.",
    "es": "Contacte con el centro antes de acudir para confirmar el precio, la disponibilidad, la cita y las instrucciones de preparación del equipo clínico."
  },
  "مراكز العلاج الفيزيائي والتأهيل | RAFIQ رفيق": {
    "en": "Physiotherapy and Rehabilitation Centres | RAFIQ",
    "fr": "Centres de physiothérapie et de rééducation | RAFIQ",
    "it": "Centri di fisioterapia e riabilitazione | RAFIQ",
    "de": "Physiotherapie- und Rehabilitationszentren | RAFIQ",
    "es": "Centros de fisioterapia y rehabilitación | RAFIQ"
  },
  "تقدم هذه الصفحة دليلاً تعريفياً بمراكز العلاج الفيزيائي والتأهيل في لبنان، بما يشمل مجالات التأهيل الحركي ومعلومات التواصل والخدمات المنشورة لكل مركز. تختلف البرامج والتجهيزات ومؤهلات مقدمي الخدمة؛ لذلك ينبغي التأكد من التفاصيل مباشرة مع المركز ومناقشة ملاءمة العلاج مع الطبيب أو المعالج المختص.": {
    "en": "This page is an informational directory of physiotherapy and rehabilitation centres in Lebanon. It covers rehabilitation services, contact information, and each centre’s published services. Programmes, equipment, and provider qualifications vary; confirm details directly with the centre and discuss treatment suitability with your physician or qualified therapist.",
    "fr": "Cette page est un annuaire informatif des centres de physiothérapie et de rééducation au Liban. Elle présente les domaines de rééducation, les coordonnées et les services publiés par chaque centre. Les programmes, équipements et qualifications varient ; vérifiez les détails auprès du centre et discutez de la pertinence du traitement avec votre médecin ou un thérapeute qualifié.",
    "it": "Questa pagina è un elenco informativo dei centri di fisioterapia e riabilitazione in Libano. Include aree di riabilitazione, contatti e servizi pubblicati da ciascun centro. Programmi, attrezzature e qualifiche variano; verifica i dettagli direttamente con il centro e discuti l’idoneità del trattamento con il medico o un terapista qualificato.",
    "de": "Diese Seite ist ein Informationsverzeichnis für Physiotherapie- und Rehabilitationszentren im Libanon. Sie umfasst Rehabilitationsbereiche, Kontaktdaten und die veröffentlichten Leistungen der Zentren. Programme, Ausstattung und Qualifikationen variieren; bestätigen Sie Einzelheiten direkt beim Zentrum und besprechen Sie die Eignung der Behandlung mit Ihrem Arzt oder einer qualifizierten Fachkraft.",
    "es": "Esta página es un directorio informativo de centros de fisioterapia y rehabilitación en el Líbano. Incluye áreas de rehabilitación, datos de contacto y servicios publicados por cada centro. Los programas, equipos y cualificaciones varían; confirme los detalles directamente con el centro y consulte con su médico o fisioterapeuta cualificado si el tratamiento es adecuado."
  },
  "مجالات الخدمات التي يمكن التعريف بها": {
    "en": "Services that may be listed",
    "fr": "Services pouvant être présentés",
    "it": "Servizi che possono essere presentati",
    "de": "Leistungen, die aufgeführt werden können",
    "es": "Servicios que pueden incluirse"
  },
  "العلاج الفيزيائي وإعادة التأهيل الحركي": {
    "en": "Physiotherapy and physical rehabilitation",
    "fr": "Physiothérapie et rééducation fonctionnelle",
    "it": "Fisioterapia e riabilitazione motoria",
    "de": "Physiotherapie und motorische Rehabilitation",
    "es": "Fisioterapia y rehabilitación motora"
  },
  "التأهيل بعد الإصابات والعمليات الجراحية": {
    "en": "Rehabilitation after injuries and surgery",
    "fr": "Rééducation après blessures et interventions chirurgicales",
    "it": "Riabilitazione dopo infortuni e interventi chirurgici",
    "de": "Rehabilitation nach Verletzungen und Operationen",
    "es": "Rehabilitación después de lesiones y cirugías"
  },
  "برامج استعادة الحركة والتوازن": {
    "en": "Mobility and balance recovery programmes",
    "fr": "Programmes de récupération de la mobilité et de l’équilibre",
    "it": "Programmi per recuperare mobilità ed equilibrio",
    "de": "Programme zur Wiederherstellung von Beweglichkeit und Gleichgewicht",
    "es": "Programas para recuperar la movilidad y el equilibrio"
  },
  "التأهيل لكبار السن ودعم الحركة الوظيفية": {
    "en": "Rehabilitation for older adults and support for functional mobility",
    "fr": "Rééducation des personnes âgées et soutien à la mobilité fonctionnelle",
    "it": "Riabilitazione per anziani e supporto alla mobilità funzionale",
    "de": "Rehabilitation älterer Menschen und Förderung der funktionellen Mobilität",
    "es": "Rehabilitación para personas mayores y apoyo a la movilidad funcional"
  },
  "العلاج والتأهيل المنزلي إذا كان المركز يوفره": {
    "en": "Home treatment and rehabilitation, if offered by the centre",
    "fr": "Soins et rééducation à domicile, si le centre les propose",
    "it": "Trattamento e riabilitazione a domicilio, se offerti dal centro",
    "de": "Behandlung und Rehabilitation zu Hause, sofern vom Zentrum angeboten",
    "es": "Tratamiento y rehabilitación a domicilio, si el centro los ofrece"
  },
  "معلومات المركز": {
    "en": "Centre information",
    "fr": "Informations sur le centre",
    "it": "Informazioni sul centro",
    "de": "Informationen zum Zentrum",
    "es": "Información del centro"
  },
  "أسماء الاختصاصيين ومؤهلاتهم بعد التحقق": {
    "en": "Specialists’ names and qualifications after verification",
    "fr": "Noms et qualifications des spécialistes après vérification",
    "it": "Nomi e qualifiche degli specialisti dopo verifica",
    "de": "Namen und Qualifikationen der Fachkräfte nach Überprüfung",
    "es": "Nombres y cualificaciones de especialistas tras su verificación"
  },
  "الخدمات والفئات التي يستقبلها المركز": {
    "en": "Services and patient groups accepted by the centre",
    "fr": "Services et catégories de patients accueillis par le centre",
    "it": "Servizi e categorie di pazienti accolti dal centro",
    "de": "Leistungen und Patientengruppen des Zentrums",
    "es": "Servicios y grupos de pacientes atendidos por el centro"
  },
  "وسائل التواصل وساعات العمل والعروض المعتمدة": {
    "en": "Contact details, opening hours, and approved offers",
    "fr": "Coordonnées, horaires d’ouverture et offres approuvées",
    "it": "Contatti, orari di apertura e offerte approvate",
    "de": "Kontaktdaten, Öffnungszeiten und genehmigte Angebote",
    "es": "Datos de contacto, horarios y ofertas aprobadas"
  },
  "لا يقدم RAFIQ تشخيصاً أو خطة علاجية ولا يضمن نتائج العلاج. تقييم الحالة ووضع الخطة ومتابعتها من مسؤولية المعالج الفيزيائي والفريق الطبي المختص.": {
    "en": "RAFIQ does not provide diagnoses or treatment plans and does not guarantee treatment outcomes. Assessment, treatment planning, and follow-up are the responsibility of the physiotherapist and qualified clinical team.",
    "fr": "RAFIQ ne fournit ni diagnostic ni plan de traitement et ne garantit pas les résultats. L’évaluation, l’élaboration du programme et le suivi relèvent du physiothérapeute et de l’équipe clinique qualifiée.",
    "it": "RAFIQ non fornisce diagnosi o piani terapeutici e non garantisce i risultati. La valutazione, la pianificazione del trattamento e il follow-up competono al fisioterapista e al team clinico qualificato.",
    "de": "RAFIQ stellt keine Diagnosen oder Behandlungspläne bereit und garantiert keine Behandlungsergebnisse. Untersuchung, Behandlungsplanung und Nachsorge liegen in der Verantwortung der Physiotherapeutin bzw. des Physiotherapeuten und des qualifizierten Behandlungsteams.",
    "es": "RAFIQ no proporciona diagnósticos ni planes de tratamiento y no garantiza resultados. La evaluación, la planificación y el seguimiento corresponden al fisioterapeuta y al equipo clínico cualificado."
  },
  "أسئلة شائعة عن العلاج الفيزيائي والتأهيل": {
    "en": "Frequently asked questions about physiotherapy and rehabilitation",
    "fr": "Questions fréquentes sur la physiothérapie et la rééducation",
    "it": "Domande frequenti su fisioterapia e riabilitazione",
    "de": "Häufig gestellte Fragen zu Physiotherapie und Rehabilitation",
    "es": "Preguntas frecuentes sobre fisioterapia y rehabilitación"
  },
  "هل يضع RAFIQ خطة علاج فيزيائي؟": {
    "en": "Does RAFIQ create physiotherapy treatment plans?",
    "fr": "RAFIQ établit-il des programmes de physiothérapie ?",
    "it": "RAFIQ prepara piani di trattamento fisioterapico?",
    "de": "Erstellt RAFIQ physiotherapeutische Behandlungspläne?",
    "es": "¿RAFIQ elabora planes de fisioterapia?"
  },
  "لا. تقييم الحالة وتحديد الأهداف والخطة العلاجية ومتابعتها من مسؤولية المعالج الفيزيائي والفريق الطبي المختص.": {
    "en": "No. Assessment, goal setting, treatment planning, and follow-up are the responsibility of the physiotherapist and qualified clinical team.",
    "fr": "Non. L’évaluation, la définition des objectifs, le programme de traitement et le suivi relèvent du physiothérapeute et de l’équipe clinique qualifiée.",
    "it": "No. La valutazione, la definizione degli obiettivi, il piano terapeutico e il follow-up competono al fisioterapista e al team clinico qualificato.",
    "de": "Nein. Untersuchung, Zielsetzung, Behandlungsplanung und Nachsorge liegen in der Verantwortung der Physiotherapeutin bzw. des Physiotherapeuten und des qualifizierten Behandlungsteams.",
    "es": "No. La evaluación, la definición de objetivos, el plan de tratamiento y el seguimiento corresponden al fisioterapeuta y al equipo clínico cualificado."
  },
  "هل يقدم كل مركز علاجاً منزلياً؟": {
    "en": "Does every centre offer home treatment?",
    "fr": "Tous les centres proposent-ils des soins à domicile ?",
    "it": "Tutti i centri offrono trattamenti a domicilio?",
    "de": "Bietet jedes Zentrum Behandlungen zu Hause an?",
    "es": "¿Todos los centros ofrecen tratamiento a domicilio?"
  },
  "ليس بالضرورة. توفر العلاج المنزلي يختلف بين المراكز، ويجب الاستفسار مباشرة من المركز عن نطاق الخدمة والمناطق التي يغطيها.": {
    "en": "Not necessarily. Home treatment availability varies by centre. Ask the centre directly about the service scope and areas covered.",
    "fr": "Pas nécessairement. Les soins à domicile varient selon les centres. Renseignez-vous directement auprès du centre sur l’étendue du service et les régions couvertes.",
    "it": "Non necessariamente. La disponibilità delle cure domiciliari varia tra i centri. Chiedi direttamente al centro l’ambito del servizio e le zone coperte.",
    "de": "Nicht unbedingt. Hausbehandlungen werden nicht von jedem Zentrum angeboten. Fragen Sie direkt nach dem Leistungsumfang und den abgedeckten Gebieten.",
    "es": "No necesariamente. La disponibilidad de tratamiento a domicilio varía según el centro. Consulte directamente el alcance del servicio y las zonas cubiertas."
  },
  "كيف أعرف الخدمات والمؤهلات المتاحة؟": {
    "en": "How can I check available services and qualifications?",
    "fr": "Comment connaître les services et qualifications disponibles ?",
    "it": "Come posso verificare i servizi e le qualifiche disponibili?",
    "de": "Wie kann ich verfügbare Leistungen und Qualifikationen prüfen?",
    "es": "¿Cómo puedo conocer los servicios y cualificaciones disponibles?"
  },
  "راجع المعلومات المنشورة ثم تواصل مع المركز للتأكد من أسماء الاختصاصيين ومؤهلاتهم والخدمات الفعلية ومواعيد الاستقبال.": {
    "en": "Review the published information, then contact the centre to confirm specialists’ names and qualifications, actual services, and reception hours.",
    "fr": "Consultez les informations publiées, puis contactez le centre pour confirmer les noms et qualifications des spécialistes, les services réellement proposés et les horaires d’accueil.",
    "it": "Consulta le informazioni pubblicate, poi contatta il centro per confermare nomi e qualifiche degli specialisti, servizi effettivi e orari di ricevimento.",
    "de": "Prüfen Sie die veröffentlichten Angaben und wenden Sie sich anschließend an das Zentrum, um Namen und Qualifikationen der Fachkräfte, tatsächliche Leistungen und Sprechzeiten zu bestätigen.",
    "es": "Revise la información publicada y contacte con el centro para confirmar los nombres y cualificaciones de los especialistas, los servicios reales y los horarios de atención."
  },
  "بيع وتأجير المعدات الطبية | RAFIQ رفيق": {
    "en": "Medical Equipment Sales and Rental | RAFIQ",
    "fr": "Vente et location de matériel médical | RAFIQ",
    "it": "Vendita e noleggio di attrezzature mediche | RAFIQ",
    "de": "Verkauf und Vermietung medizinischer Geräte | RAFIQ",
    "es": "Venta y alquiler de equipos médicos | RAFIQ"
  },
  "تقدم هذه الصفحة دليلاً تعريفياً بالجهات التي توفر المعدات والأجهزة الطبية للبيع أو التأجير في لبنان، مثل وسائل الحركة وتجهيزات الرعاية المنزلية وأجهزة القياس. تختلف الأسعار والمخزونات وشروط التسليم والصيانة؛ لذلك يجب تأكيد المواصفات والتوفر والتكلفة مباشرة مع المورد قبل الشراء أو الاستئجار.": {
    "en": "This page is an informational directory of providers offering medical equipment and devices for sale or rental in Lebanon, including mobility aids, home-care equipment, and monitoring devices. Prices, stock, delivery, and maintenance terms vary; confirm specifications, availability, and total cost directly with the supplier before purchasing or renting.",
    "fr": "Cette page est un annuaire informatif des fournisseurs proposant du matériel et des appareils médicaux à la vente ou à la location au Liban, notamment des aides à la mobilité, du matériel de soins à domicile et des appareils de mesure. Les prix, stocks, livraisons et conditions d’entretien varient ; confirmez directement auprès du fournisseur les caractéristiques, la disponibilité et le coût total avant tout achat ou location.",
    "it": "Questa pagina è un elenco informativo di fornitori che vendono o noleggiano attrezzature e dispositivi medici in Libano, inclusi ausili per la mobilità, attrezzature per l’assistenza domiciliare e dispositivi di misurazione. Prezzi, disponibilità, consegna e manutenzione variano; conferma direttamente con il fornitore caratteristiche, disponibilità e costo totale prima dell’acquisto o del noleggio.",
    "de": "Diese Seite ist ein Informationsverzeichnis von Anbietern medizinischer Geräte und Hilfsmittel zum Kauf oder zur Miete im Libanon, darunter Mobilitätshilfen, häusliche Pflegeausstattung und Messgeräte. Preise, Lagerbestand, Lieferung und Wartungsbedingungen variieren; bestätigen Sie Spezifikationen, Verfügbarkeit und Gesamtkosten vor Kauf oder Miete direkt beim Anbieter.",
    "es": "Esta página es un directorio informativo de proveedores que ofrecen equipos y dispositivos médicos en venta o alquiler en el Líbano, incluidos productos de movilidad, equipos de atención domiciliaria y dispositivos de medición. Los precios, existencias, entregas y condiciones de mantenimiento varían; confirme directamente con el proveedor las especificaciones, la disponibilidad y el coste total antes de comprar o alquilar."
  },
  "فئات المعدات التي يمكن التعريف بها": {
    "en": "Equipment categories that may be listed",
    "fr": "Catégories de matériel pouvant être présentées",
    "it": "Categorie di attrezzature che possono essere elencate",
    "de": "Gerätekategorien, die aufgeführt werden können",
    "es": "Categorías de equipos que pueden incluirse"
  },
  "أسرّة طبية وملحقاتها": {
    "en": "Medical beds and accessories",
    "fr": "Lits médicalisés et accessoires",
    "it": "Letti medicali e accessori",
    "de": "Pflegebetten und Zubehör",
    "es": "Camas médicas y accesorios"
  },
  "كراسي متحركة ومشايات ومساعدات الحركة": {
    "en": "Wheelchairs, walkers, and mobility aids",
    "fr": "Fauteuils roulants, déambulateurs et aides à la mobilité",
    "it": "Carrozzine, deambulatori e ausili per la mobilità",
    "de": "Rollstühle, Gehhilfen und Mobilitätshilfen",
    "es": "Sillas de ruedas, andadores y ayudas para la movilidad"
  },
  "أجهزة قياس الضغط والسكر والأكسجة": {
    "en": "Blood pressure, glucose, and oxygen saturation monitors",
    "fr": "Appareils de mesure de la tension, de la glycémie et de l’oxygénation",
    "it": "Dispositivi per misurare pressione, glicemia e saturazione",
    "de": "Messgeräte für Blutdruck, Blutzucker und Sauerstoffsättigung",
    "es": "Dispositivos para medir presión arterial, glucosa y oxigenación"
  },
  "معدات دعم التنفس والأكسجين وفق المتطلبات الطبية": {
    "en": "Respiratory and oxygen-support equipment, subject to medical requirements",
    "fr": "Équipements d’assistance respiratoire et d’oxygène selon les indications médicales",
    "it": "Attrezzature per il supporto respiratorio e l’ossigeno secondo le indicazioni mediche",
    "de": "Atemunterstützungs- und Sauerstoffgeräte gemäß medizinischen Anforderungen",
    "es": "Equipos de apoyo respiratorio y oxígeno según las indicaciones médicas"
  },
  "مراتب ومستلزمات الوقاية من قرحات الضغط": {
    "en": "Mattresses and pressure-ulcer prevention supplies",
    "fr": "Matelas et matériel de prévention des escarres",
    "it": "Materassi e prodotti per prevenire le lesioni da pressione",
    "de": "Matratzen und Hilfsmittel zur Dekubitusprävention",
    "es": "Colchones y productos para prevenir úlceras por presión"
  },
  "معدات ومستلزمات الرعاية المنزلية": {
    "en": "Home-care equipment and supplies",
    "fr": "Équipements et fournitures de soins à domicile",
    "it": "Attrezzature e forniture per l’assistenza domiciliare",
    "de": "Ausstattung und Hilfsmittel für die häusliche Pflege",
    "es": "Equipos y suministros para la atención domiciliaria"
  },
  "تفاصيل الإعلان المعتمدة": {
    "en": "Approved listing details",
    "fr": "Détails de l’annonce approuvée",
    "it": "Dettagli dell’annuncio approvato",
    "de": "Angaben zur genehmigten Anzeige",
    "es": "Detalles del anuncio aprobado"
  },
  "المعدات المتاحة للبيع أو التأجير": {
    "en": "Equipment available for sale or rental",
    "fr": "Matériel disponible à la vente ou à la location",
    "it": "Attrezzature disponibili per la vendita o il noleggio",
    "de": "Zum Verkauf oder zur Miete verfügbare Geräte",
    "es": "Equipos disponibles para venta o alquiler"
  },
  "شروط التأجير والتوصيل والصيانة إن وجدت": {
    "en": "Rental, delivery, and maintenance terms, if applicable",
    "fr": "Conditions de location, de livraison et d’entretien, le cas échéant",
    "it": "Condizioni di noleggio, consegna e manutenzione, se previste",
    "de": "Miet-, Liefer- und Wartungsbedingungen, sofern vorhanden",
    "es": "Condiciones de alquiler, entrega y mantenimiento, si las hubiera"
  },
  "السعر والعرض ومدة الصلاحية بعد تأكيدها من الجهة": {
    "en": "Price, offer, and validity period after confirmation by the provider",
    "fr": "Prix, offre et période de validité après confirmation par le fournisseur",
    "it": "Prezzo, offerta e periodo di validità dopo conferma del fornitore",
    "de": "Preis, Angebot und Gültigkeitsdauer nach Bestätigung durch den Anbieter",
    "es": "Precio, oferta y periodo de validez tras la confirmación del proveedor"
  },
  "توفر المعدات وأسعارها وشروط التأجير تتغير؛ يجب تأكيدها مباشرة مع المورد. اختيار الأجهزة الطبية واستخدامها، خصوصاً أجهزة التنفس والأكسجين، يجب أن يكون وفق توجيه المختصين. RAFIQ لا يبيع المعدات ولا يضمن مخزون المورد.": {
    "en": "Equipment availability, prices, and rental terms can change; confirm them directly with the supplier. Medical devices—especially respiratory and oxygen equipment—must be selected and used under professional guidance. RAFIQ does not sell equipment or guarantee supplier stock.",
    "fr": "La disponibilité du matériel, les prix et les conditions de location peuvent changer ; confirmez-les directement auprès du fournisseur. Les dispositifs médicaux, notamment respiratoires et à oxygène, doivent être choisis et utilisés selon les conseils de professionnels. RAFIQ ne vend pas de matériel et ne garantit pas le stock du fournisseur.",
    "it": "Disponibilità, prezzi e condizioni di noleggio possono cambiare; confermali direttamente con il fornitore. I dispositivi medici, in particolare quelli respiratori e per l’ossigeno, devono essere scelti e utilizzati secondo le indicazioni di professionisti. RAFIQ non vende attrezzature e non garantisce le scorte del fornitore.",
    "de": "Verfügbarkeit, Preise und Mietbedingungen können sich ändern; bestätigen Sie diese direkt beim Anbieter. Medizinische Geräte, insbesondere Atem- und Sauerstoffgeräte, müssen nach fachlicher Anleitung ausgewählt und verwendet werden. RAFIQ verkauft keine Geräte und garantiert keinen Lagerbestand.",
    "es": "La disponibilidad, los precios y las condiciones de alquiler pueden cambiar; confírmelos directamente con el proveedor. Los dispositivos médicos, especialmente los respiratorios y de oxígeno, deben seleccionarse y utilizarse bajo orientación profesional. RAFIQ no vende equipos ni garantiza las existencias del proveedor."
  },
  "أسئلة شائعة عن بيع وتأجير المعدات الطبية": {
    "en": "Frequently asked questions about medical equipment sales and rental",
    "fr": "Questions fréquentes sur la vente et la location de matériel médical",
    "it": "Domande frequenti sulla vendita e il noleggio di attrezzature mediche",
    "de": "Häufig gestellte Fragen zum Verkauf und zur Vermietung medizinischer Geräte",
    "es": "Preguntas frecuentes sobre la venta y el alquiler de equipos médicos"
  },
  "هل يبيع RAFIQ المعدات أو يؤكد توفرها؟": {
    "en": "Does RAFIQ sell equipment or confirm availability?",
    "fr": "RAFIQ vend-il du matériel ou en confirme-t-il la disponibilité ?",
    "it": "RAFIQ vende attrezzature o ne conferma la disponibilità?",
    "de": "Verkauft RAFIQ Geräte oder bestätigt die Verfügbarkeit?",
    "es": "¿RAFIQ vende equipos o confirma su disponibilidad?"
  },
  "لا. RAFIQ منصة معلوماتية وإعلانية ولا تبيع المعدات ولا تضمن المخزون أو الأسعار. تتم المعاملة والتأكيد مباشرة مع المورد.": {
    "en": "No. RAFIQ is an information and advertising platform. It does not sell equipment or guarantee stock or prices. Transactions and confirmations take place directly with the supplier.",
    "fr": "Non. RAFIQ est une plateforme d’information et de publicité. Elle ne vend pas de matériel et ne garantit ni les stocks ni les prix. Les transactions et confirmations se font directement auprès du fournisseur.",
    "it": "No. RAFIQ è una piattaforma informativa e pubblicitaria. Non vende attrezzature e non garantisce scorte o prezzi. Le transazioni e le conferme avvengono direttamente con il fornitore.",
    "de": "Nein. RAFIQ ist eine Informations- und Werbeplattform. Sie verkauft keine Geräte und garantiert weder Lagerbestand noch Preise. Geschäfte und Bestätigungen erfolgen direkt mit dem Anbieter.",
    "es": "No. RAFIQ es una plataforma informativa y publicitaria. No vende equipos ni garantiza existencias o precios. Las transacciones y confirmaciones se realizan directamente con el proveedor."
  },
  "هل يمكنني اختيار جهاز طبي اعتماداً على هذه الصفحة؟": {
    "en": "Can I choose a medical device based on this page?",
    "fr": "Puis-je choisir un dispositif médical en me basant sur cette page ?",
    "it": "Posso scegliere un dispositivo medico basandomi su questa pagina?",
    "de": "Kann ich anhand dieser Seite ein medizinisches Gerät auswählen?",
    "es": "¿Puedo elegir un dispositivo médico basándome en esta página?"
  },
  "المعلومات للتعريف بالجهات والفئات فقط. يجب اختيار الجهاز ومواصفاته واستخدامه وفق توجيه الطبيب أو المختص المناسب.": {
    "en": "The information is provided only to describe suppliers and equipment categories. Device selection, specifications, and use must follow guidance from an appropriate physician or professional.",
    "fr": "Ces informations servent uniquement à présenter les fournisseurs et les catégories de matériel. Le choix du dispositif, ses caractéristiques et son utilisation doivent suivre les conseils d’un médecin ou d’un professionnel compétent.",
    "it": "Le informazioni servono solo a presentare fornitori e categorie di attrezzature. La scelta del dispositivo, le sue caratteristiche e il suo utilizzo devono seguire le indicazioni di un medico o professionista competente.",
    "de": "Die Angaben dienen ausschließlich der Vorstellung von Anbietern und Gerätekategorien. Auswahl, Spezifikation und Verwendung eines Geräts müssen nach Anleitung eines geeigneten Arztes oder einer Fachkraft erfolgen.",
    "es": "La información solo describe proveedores y categorías de equipos. La selección, las especificaciones y el uso del dispositivo deben seguir las indicaciones de un médico o profesional adecuado."
  },
  "ما الذي يجب تأكيده قبل الشراء أو التأجير؟": {
    "en": "What should I confirm before buying or renting?",
    "fr": "Que faut-il confirmer avant un achat ou une location ?",
    "it": "Cosa devo confermare prima dell’acquisto o del noleggio?",
    "de": "Was sollte ich vor Kauf oder Miete bestätigen?",
    "es": "¿Qué debo confirmar antes de comprar o alquilar?"
  },
  "تحقق مباشرة من المواصفات والحالة والسعر والتوفر ومدة التأجير والتوصيل والصيانة والضمان وشروط الإرجاع إن وجدت.": {
    "en": "Confirm specifications, condition, price, availability, rental duration, delivery, maintenance, warranty, and return terms directly with the supplier, where applicable.",
    "fr": "Confirmez directement auprès du fournisseur les caractéristiques, l’état, le prix, la disponibilité, la durée de location, la livraison, l’entretien, la garantie et les conditions de retour, le cas échéant.",
    "it": "Conferma direttamente con il fornitore caratteristiche, condizioni, prezzo, disponibilità, durata del noleggio, consegna, manutenzione, garanzia ed eventuali condizioni di restituzione.",
    "de": "Bestätigen Sie direkt beim Anbieter Spezifikationen, Zustand, Preis, Verfügbarkeit, Mietdauer, Lieferung, Wartung, Garantie und gegebenenfalls Rückgabebedingungen.",
    "es": "Confirme directamente con el proveedor las especificaciones, el estado, el precio, la disponibilidad, la duración del alquiler, la entrega, el mantenimiento, la garantía y las condiciones de devolución, si las hubiera."
  }
});


  // About, service, FAQ, regions, and institution-intake copy for all supported locales.
  Object.assign(extraTranslations, {
  "عن منصة رفيق | RAFIQ": {
    "en": "About RAFIQ | Rafiq",
    "fr": "À propos de RAFIQ | Rafiq",
    "it": "Informazioni su RAFIQ | Rafiq",
    "de": "Über RAFIQ | Rafiq",
    "es": "Acerca de RAFIQ | Rafiq"
  },
  "RAFIQ | رفيق": {
    "en": "RAFIQ | Rafiq",
    "fr": "RAFIQ | Rafiq",
    "it": "RAFIQ | Rafiq",
    "de": "RAFIQ | Rafiq",
    "es": "RAFIQ | Rafiq"
  },
  "منصة معلوماتية وإعلانية تساعد العائلات على الوصول إلى معلومات منظمة عن الجهات والخدمات الصحية في لبنان، وتساعد المؤسسات على عرض خدماتها بعد مراجعة بياناتها وفق سياسة RAFIQ.": {
    "en": "RAFIQ is an information and advertising platform that helps families access organized information about healthcare providers and services in Lebanon. It also helps institutions present their services after their information has been reviewed under RAFIQ policy.",
    "fr": "RAFIQ est une plateforme d’information et de publicité qui aide les familles à accéder à des informations organisées sur les prestataires et services de santé au Liban. Elle aide également les établissements à présenter leurs services après vérification de leurs informations conformément à la politique de RAFIQ.",
    "it": "RAFIQ è una piattaforma informativa e pubblicitaria che aiuta le famiglie ad accedere a informazioni organizzate sui fornitori e servizi sanitari in Libano. Aiuta inoltre le istituzioni a presentare i propri servizi dopo la verifica dei dati secondo la politica RAFIQ.",
    "de": "RAFIQ ist eine Informations- und Werbeplattform, die Familien den Zugang zu geordneten Informationen über Gesundheitsanbieter und -leistungen im Libanon erleichtert. Sie unterstützt auch Einrichtungen dabei, ihre Leistungen nach Prüfung ihrer Angaben gemäß der RAFIQ-Richtlinie vorzustellen.",
    "es": "RAFIQ es una plataforma informativa y publicitaria que ayuda a las familias a acceder a información organizada sobre proveedores y servicios sanitarios en el Líbano. También ayuda a las instituciones a presentar sus servicios después de revisar sus datos conforme a la política de RAFIQ."
  },
  "تصفح المناطق": {
    "en": "Browse regions",
    "fr": "Parcourir les régions",
    "it": "Esplora le regioni",
    "de": "Regionen durchsuchen",
    "es": "Explorar regiones"
  },
  "رؤيتنا ورسالتنا": {
    "en": "Our vision and mission",
    "fr": "Notre vision et notre mission",
    "it": "La nostra visione e missione",
    "de": "Unsere Vision und Mission",
    "es": "Nuestra visión y misión"
  },
  "تسهيل وصول العائلات إلى معلومات صحية واضحة وموثوقة، وتعزيز حضور المؤسسات الصحية التي تراجعها الإدارة وتعتمدها. تقوم RAFIQ على الشفافية، والتحقق من المعلومات، وتوضيح حدود كل خدمة قبل التواصل مع مقدمها.": {
    "en": "Make clear, reliable health information easier for families to access, while strengthening the visibility of healthcare institutions reviewed and approved by management. RAFIQ is built on transparency, information verification, and clear explanations of each service’s limits before users contact a provider.",
    "fr": "Faciliter l’accès des familles à des informations de santé claires et fiables, tout en renforçant la visibilité des établissements de santé examinés et approuvés par l’administration. RAFIQ repose sur la transparence, la vérification des informations et l’explication des limites de chaque service avant de contacter un prestataire.",
    "it": "Facilitare l’accesso delle famiglie a informazioni sanitarie chiare e affidabili e rafforzare la visibilità delle istituzioni sanitarie verificate e approvate dalla direzione. RAFIQ si basa su trasparenza, verifica delle informazioni e spiegazione dei limiti di ogni servizio prima di contattare un fornitore.",
    "de": "Familien sollen leichter Zugang zu klaren und verlässlichen Gesundheitsinformationen erhalten. Gleichzeitig soll die Sichtbarkeit von Gesundheitseinrichtungen gestärkt werden, deren Angaben von der Verwaltung geprüft und freigegeben wurden. RAFIQ basiert auf Transparenz, Informationsprüfung und einer klaren Darstellung der Grenzen jeder Leistung, bevor ein Anbieter kontaktiert wird.",
    "es": "Facilitar a las familias el acceso a información sanitaria clara y fiable y reforzar la visibilidad de las instituciones sanitarias revisadas y aprobadas por la administración. RAFIQ se basa en la transparencia, la verificación de la información y la explicación de los límites de cada servicio antes de contactar con un proveedor."
  },
  "نطاق التغطية الجغرافية": {
    "en": "Geographic coverage",
    "fr": "Couverture géographique",
    "it": "Copertura geografica",
    "de": "Geografische Abdeckung",
    "es": "Cobertura geográfica"
  },
  "بدأت RAFIQ من الضنية، وتتجه إلى التوسع تدريجياً في طرابلس والكورة وبشري وإهدن وزغرتا ومجدليا وأبي سمراء والمنية وعكار وسائر لبنان. ظهور أي مركز أو خدمة في منطقة ما يرتبط بتوفر بياناتها ومراجعتها واعتمادها؛ ولا يعني إدراج المنطقة ضمان وجود مركز متاح فيها.": {
    "en": "RAFIQ began in the Dinniyeh area and is expanding gradually into Tripoli, Koura, Bsharri, Ehden, Zgharta, Majdalaya, Abi Samra, Minieh, Akkar, and other parts of Lebanon. A centre or service appears in an area only when its information is available, reviewed, and approved; listing an area does not guarantee that a centre is currently available there.",
    "fr": "RAFIQ a commencé dans la région de la Dinniyeh et prévoit une expansion progressive vers Tripoli, Koura, Bcharré, Ehden, Zgharta, Majdalaya, Abi Samra, Minieh, Akkar et le reste du Liban. L’affichage d’un centre ou d’un service dans une région dépend de la disponibilité, de l’examen et de l’approbation de ses informations ; la présence d’une région dans la liste ne garantit pas qu’un centre y soit disponible.",
    "it": "RAFIQ è nata nella regione di Dinniyeh e si sta espandendo gradualmente a Tripoli, Koura, Bsharri, Ehden, Zgharta, Majdalaya, Abi Samra, Minieh, Akkar e nel resto del Libano. La presenza di un centro o servizio in una zona dipende dalla disponibilità, dalla verifica e dall’approvazione dei dati; l’inclusione di una zona non garantisce che vi sia un centro disponibile.",
    "de": "RAFIQ begann in der Region Dinniyeh und erweitert sein Angebot schrittweise auf Tripoli, Koura, Bsharri, Ehden, Zgharta, Majdalaya, Abi Samra, Minieh, Akkar und weitere Teile des Libanon. Ob ein Zentrum oder eine Leistung in einer Region erscheint, hängt davon ab, ob die Angaben verfügbar, geprüft und freigegeben sind. Die Aufnahme einer Region garantiert nicht, dass dort ein Zentrum verfügbar ist.",
    "es": "RAFIQ comenzó en la región de Dinniyeh y se está expandiendo gradualmente a Trípoli, Koura, Bsharri, Ehden, Zgharta, Majdalaya, Abi Samra, Minieh, Akkar y otras zonas del Líbano. La presencia de un centro o servicio en una zona depende de que sus datos estén disponibles, revisados y aprobados; incluir una zona no garantiza que haya un centro disponible en ella."
  },
  "قائمة مناطق لبنان": {
    "en": "Lebanon regions list",
    "fr": "Liste des régions du Liban",
    "it": "Elenco delle regioni del Libano",
    "de": "Liste der Regionen des Libanon",
    "es": "Lista de regiones del Líbano"
  },
  "خريطة لبنان التفاعلية": {
    "en": "Interactive map of Lebanon",
    "fr": "Carte interactive du Liban",
    "it": "Mappa interattiva del Libano",
    "de": "Interaktive Karte des Libanon",
    "es": "Mapa interactivo del Líbano"
  },
  "الخدمات الطبية الأربع": {
    "en": "The four medical service categories",
    "fr": "Les quatre catégories de services médicaux",
    "it": "Le quattro categorie di servizi medici",
    "de": "Die vier medizinischen Dienstkategorien",
    "es": "Las cuatro categorías de servicios médicos"
  },
  "معلومات المؤسسات المخبرية وخدماتها، بعد مراجعة البيانات والتحقق من حالة الاعتماد.": {
    "en": "Information about laboratories and their services, after reviewing their details and verifying approval status.",
    "fr": "Informations sur les laboratoires et leurs services, après examen des données et vérification de leur statut d’approbation.",
    "it": "Informazioni sui laboratori e sui relativi servizi, dopo la verifica dei dati e dello stato di approvazione.",
    "de": "Informationen über Labore und ihre Leistungen nach Prüfung der Angaben und des Freigabestatus.",
    "es": "Información sobre laboratorios y sus servicios, tras revisar los datos y verificar su estado de aprobación."
  },
  "صفحة المختبرات": {
    "en": "Laboratories page",
    "fr": "Page des laboratoires",
    "it": "Pagina dei laboratori",
    "de": "Laboratorien-Seite",
    "es": "Página de laboratorios"
  },
  "🩻 الأشعة والتصوير الطبي": {
    "en": "🩻 Radiology and medical imaging",
    "fr": "🩻 Radiologie et imagerie médicale",
    "it": "🩻 Radiologia e diagnostica per immagini",
    "de": "🩻 Radiologie und medizinische Bildgebung",
    "es": "🩻 Radiología e imagen médica"
  },
  "دليل مراكز التصوير والخدمات التشخيصية ومعلومات التواصل المنشورة.": {
    "en": "A directory of imaging centres, diagnostic services, and published contact information.",
    "fr": "Un annuaire des centres d’imagerie, des services diagnostiques et des coordonnées publiées.",
    "it": "Un elenco di centri di diagnostica per immagini, servizi diagnostici e contatti pubblicati.",
    "de": "Ein Verzeichnis von Bildgebungszentren, diagnostischen Leistungen und veröffentlichten Kontaktdaten.",
    "es": "Un directorio de centros de imagen, servicios de diagnóstico y datos de contacto publicados."
  },
  "صفحة الأشعة والتصوير": {
    "en": "Radiology and imaging page",
    "fr": "Page de radiologie et d’imagerie",
    "it": "Pagina di radiologia e diagnostica per immagini",
    "de": "Seite für Radiologie und Bildgebung",
    "es": "Página de radiología e imagen"
  },
  "معلومات مراكز التأهيل والعلاج الفيزيائي والخدمات التي تقدمها.": {
    "en": "Information about rehabilitation and physiotherapy centres and the services they provide.",
    "fr": "Informations sur les centres de rééducation et de physiothérapie et les services qu’ils proposent.",
    "it": "Informazioni sui centri di riabilitazione e fisioterapia e sui servizi offerti.",
    "de": "Informationen über Rehabilitations- und Physiotherapiezentren und ihre Leistungen.",
    "es": "Información sobre centros de rehabilitación y fisioterapia y los servicios que ofrecen."
  },
  "صفحة العلاج الفيزيائي": {
    "en": "Physiotherapy page",
    "fr": "Page de physiothérapie",
    "it": "Pagina di fisioterapia",
    "de": "Physiotherapie-Seite",
    "es": "Página de fisioterapia"
  },
  "معلومات الجهات التي توفر الأجهزة والمستلزمات للبيع أو التأجير، مع ضرورة تأكيد السعر والتوفر مباشرة.": {
    "en": "Information about providers offering devices and supplies for sale or rental. Prices and availability must be confirmed directly.",
    "fr": "Informations sur les fournisseurs proposant des appareils et du matériel à la vente ou à la location. Le prix et la disponibilité doivent être confirmés directement.",
    "it": "Informazioni sui fornitori che vendono o noleggiano dispositivi e forniture. Prezzo e disponibilità devono essere confermati direttamente.",
    "de": "Informationen über Anbieter, die Geräte und Hilfsmittel verkaufen oder vermieten. Preis und Verfügbarkeit müssen direkt bestätigt werden.",
    "es": "Información sobre proveedores que venden o alquilan dispositivos y suministros. El precio y la disponibilidad deben confirmarse directamente."
  },
  "صفحة المعدات الطبية": {
    "en": "Medical equipment page",
    "fr": "Page du matériel médical",
    "it": "Pagina delle attrezzature mediche",
    "de": "Seite für medizinische Geräte",
    "es": "Página de equipos médicos"
  },
  "كما يضم الدليل صفحة للمستشفيات والجهات الصحية التي تراجعها الإدارة وتعتمدها.": {
    "en": "The directory also includes a page for hospitals and healthcare providers reviewed and approved by management.",
    "fr": "L’annuaire comprend également une page consacrée aux hôpitaux et aux prestataires de santé examinés et approuvés par l’administration.",
    "it": "L’elenco comprende anche una pagina dedicata agli ospedali e agli enti sanitari verificati e approvati dalla direzione.",
    "de": "Das Verzeichnis enthält außerdem eine Seite für Krankenhäuser und Gesundheitseinrichtungen, die von der Verwaltung geprüft und freigegeben wurden.",
    "es": "El directorio también incluye una página para hospitales y proveedores sanitarios revisados y aprobados por la administración."
  },
  "دليل المستشفيات": {
    "en": "Hospitals directory",
    "fr": "Annuaire des hôpitaux",
    "it": "Elenco degli ospedali",
    "de": "Krankenhausverzeichnis",
    "es": "Directorio de hospitales"
  },
  "التحقق والاعتماد": {
    "en": "Verification and approval",
    "fr": "Vérification et approbation",
    "it": "Verifica e approvazione",
    "de": "Prüfung und Freigabe",
    "es": "Verificación y aprobación"
  },
  "لا تعني إضافة اسم جهة إلى دليل المعلومات أنها معتمدة تلقائياً. تراجع الإدارة بيانات المؤسسة ومستنداتها وتحدد حالة الاعتماد قبل نشرها بصفتها جهة معتمدة أو قبل اعتماد إعلان أو عرض خاص بها. وتبقى بيانات المختبرات والأشعة والعلاج الفيزيائي والمعدات تعريفية إلى حين استكمال التحقق والتعاقد المطلوبين.": {
    "en": "Adding an organization to the information directory does not automatically mean it is approved. Management reviews the institution’s information and documents and determines its approval status before publishing it as an approved provider or approving an advertisement or offer. Laboratory, radiology, physiotherapy, and equipment listings remain informational until the required verification and agreements are complete.",
    "fr": "L’ajout d’un organisme à l’annuaire d’information ne signifie pas qu’il est automatiquement agréé. L’administration examine ses informations et ses documents et détermine son statut avant de le publier comme prestataire agréé ou d’approuver une annonce ou une offre. Les fiches des laboratoires, centres de radiologie, de physiothérapie et fournisseurs de matériel restent informatives jusqu’à la fin des vérifications et accords requis.",
    "it": "L’inserimento di un ente nell’elenco informativo non significa che sia automaticamente approvato. La direzione esamina le informazioni e i documenti dell’istituzione e ne determina lo stato prima di pubblicarla come fornitore approvato o approvare un annuncio o un’offerta. Le schede di laboratori, radiologia, fisioterapia e attrezzature restano informative fino al completamento delle verifiche e degli accordi richiesti.",
    "de": "Die Aufnahme einer Einrichtung in das Informationsverzeichnis bedeutet nicht automatisch eine Freigabe. Die Verwaltung prüft Angaben und Unterlagen und legt den Freigabestatus fest, bevor die Einrichtung als zugelassener Anbieter veröffentlicht oder eine Anzeige bzw. ein Angebot genehmigt wird. Einträge zu Laboren, Radiologie, Physiotherapie und Geräten bleiben informativ, bis die erforderlichen Prüfungen und Vereinbarungen abgeschlossen sind.",
    "es": "Añadir una entidad al directorio informativo no significa que esté aprobada automáticamente. La administración revisa los datos y documentos de la institución y determina su estado antes de publicarla como proveedor aprobado o aprobar un anuncio u oferta. Las fichas de laboratorios, radiología, fisioterapia y equipos siguen siendo informativas hasta completar las verificaciones y acuerdos necesarios."
  },
  "تظهر العروض والخصومات بعد مراجعة الإدارة واعتماد قيمتها وشروطها ومدتها والمركز المشارك فقط.": {
    "en": "Offers and discounts appear only after management reviews and approves their value, terms, duration, and participating centre.",
    "fr": "Les offres et réductions ne sont affichées qu’après examen et approbation par l’administration de leur valeur, de leurs conditions, de leur durée et du centre participant.",
    "it": "Le offerte e gli sconti vengono mostrati solo dopo che la direzione ne ha verificato e approvato il valore, le condizioni, la durata e il centro partecipante.",
    "de": "Angebote und Rabatte werden erst angezeigt, nachdem die Verwaltung ihren Wert, ihre Bedingungen, ihre Dauer und das teilnehmende Zentrum geprüft und genehmigt hat.",
    "es": "Las ofertas y descuentos solo se muestran después de que la administración revise y apruebe su valor, condiciones, duración y centro participante."
  },
  "كيف تستخدم العائلة RAFIQ؟": {
    "en": "How families use RAFIQ",
    "fr": "Comment les familles utilisent RAFIQ",
    "it": "Come le famiglie utilizzano RAFIQ",
    "de": "So nutzen Familien RAFIQ",
    "es": "Cómo utilizan RAFIQ las familias"
  },
  "اختر الفئة الطبية المناسبة.": {
    "en": "Choose the appropriate medical category.",
    "fr": "Choisissez la catégorie médicale appropriée.",
    "it": "Scegli la categoria medica appropriata.",
    "de": "Wählen Sie die passende medizinische Kategorie.",
    "es": "Elija la categoría médica adecuada."
  },
  "حدد المنطقة أو البلدة التي تبحث فيها.": {
    "en": "Select the area or town you are looking for.",
    "fr": "Sélectionnez la région ou la localité recherchée.",
    "it": "Seleziona la zona o la località che stai cercando.",
    "de": "Wählen Sie die gesuchte Region oder Ortschaft.",
    "es": "Seleccione la zona o localidad que busca."
  },
  "راجع معلومات المركز والخدمة وحالة الاعتماد وأي عرض منشور.": {
    "en": "Review the centre’s information, service, approval status, and any published offer.",
    "fr": "Consultez les informations du centre, le service, le statut d’approbation et toute offre publiée.",
    "it": "Controlla le informazioni sul centro, il servizio, lo stato di approvazione e le eventuali offerte pubblicate.",
    "de": "Prüfen Sie die Angaben zum Zentrum, zur Leistung, zum Freigabestatus und zu veröffentlichten Angeboten.",
    "es": "Revise la información del centro, el servicio, el estado de aprobación y las ofertas publicadas."
  },
  "تواصل مباشرة مع الجهة المقدمة للخدمة لتأكيد السعر والتوفر والتفاصيل.": {
    "en": "Contact the service provider directly to confirm the price, availability, and details.",
    "fr": "Contactez directement le prestataire pour confirmer le prix, la disponibilité et les détails.",
    "it": "Contatta direttamente il fornitore del servizio per confermare prezzo, disponibilità e dettagli.",
    "de": "Wenden Sie sich direkt an den Anbieter, um Preis, Verfügbarkeit und Einzelheiten zu bestätigen.",
    "es": "Contacte directamente con el proveedor para confirmar el precio, la disponibilidad y los detalles."
  },
  "الرعاية المنزلية:": {
    "en": "Home care:",
    "fr": "Soins à domicile :",
    "it": "Assistenza domiciliare:",
    "de": "Häusliche Pflege:",
    "es": "Atención domiciliaria:"
  },
  "استقبال الاستفسارات لا يمثل حجزاً مؤكداً ولا يضمن توافر مقدم خدمة أو موعد. يجب تأكيد التفاصيل مباشرة مع الجهة المعنية.": {
    "en": "Receiving an inquiry does not constitute a confirmed booking or guarantee that a provider or appointment is available. Confirm details directly with the relevant provider.",
    "fr": "La réception d’une demande de renseignements ne constitue pas une réservation confirmée et ne garantit pas la disponibilité d’un prestataire ou d’un rendez-vous. Confirmez les détails directement auprès de l’organisme concerné.",
    "it": "La ricezione di una richiesta di informazioni non costituisce una prenotazione confermata e non garantisce la disponibilità di un fornitore o di un appuntamento. Conferma i dettagli direttamente con l’ente interessato.",
    "de": "Die Entgegennahme einer Anfrage stellt keine bestätigte Buchung dar und garantiert weder die Verfügbarkeit eines Anbieters noch eines Termins. Bestätigen Sie die Einzelheiten direkt beim zuständigen Anbieter.",
    "es": "Recibir una consulta no constituye una reserva confirmada ni garantiza la disponibilidad de un proveedor o una cita. Confirme los detalles directamente con la entidad correspondiente."
  },
  "بوابة المؤسسات وإدارة RAFIQ": {
    "en": "Institution portal and RAFIQ management",
    "fr": "Portail des établissements et administration RAFIQ",
    "it": "Portale delle istituzioni e direzione RAFIQ",
    "de": "Institutionsportal und RAFIQ-Verwaltung",
    "es": "Portal institucional y administración de RAFIQ"
  },
  "تتيح بوابة المؤسسات المعتمدة متابعة بيانات المؤسسة والوظائف المتاحة لها ضمن الصلاحيات المحددة. وتراجع إدارة RAFIQ طلبات الانضمام والبيانات والعروض، وتدير الموافقات والتحديثات من لوحة الإدارة.": {
    "en": "The approved institutions portal allows each institution to manage its information and available functions within assigned permissions. RAFIQ management reviews applications, information, and offers, and manages approvals and updates through the administration dashboard.",
    "fr": "Le portail des établissements agréés permet à chaque établissement de suivre ses informations et les fonctions disponibles selon les autorisations définies. L’administration de RAFIQ examine les demandes, les informations et les offres, et gère les approbations et mises à jour depuis le tableau de bord administratif.",
    "it": "Il portale degli enti approvati consente a ciascuna istituzione di gestire le proprie informazioni e le funzioni disponibili secondo le autorizzazioni assegnate. La direzione RAFIQ esamina le richieste, i dati e le offerte e gestisce approvazioni e aggiornamenti dalla dashboard amministrativa.",
    "de": "Das Portal für freigegebene Einrichtungen ermöglicht die Verwaltung der eigenen Angaben und verfügbaren Funktionen im Rahmen der zugewiesenen Berechtigungen. Die RAFIQ-Verwaltung prüft Anträge, Angaben und Angebote und verwaltet Freigaben und Aktualisierungen über das Verwaltungs-Dashboard.",
    "es": "El portal de instituciones aprobadas permite a cada entidad gestionar sus datos y las funciones disponibles según los permisos asignados. La administración de RAFIQ revisa solicitudes, datos y ofertas y gestiona las aprobaciones y actualizaciones desde el panel administrativo."
  },
  "بوابة المؤسسات": {
    "en": "Institutions portal",
    "fr": "Portail des établissements",
    "it": "Portale delle istituzioni",
    "de": "Einrichtungenportal",
    "es": "Portal de instituciones"
  },
  "التواصل مع الإدارة": {
    "en": "Contact management",
    "fr": "Contacter l’administration",
    "it": "Contatta la direzione",
    "de": "Verwaltung kontaktieren",
    "es": "Contactar con la administración"
  },
  "العروض ورموز QR": {
    "en": "Offers and QR codes",
    "fr": "Offres et codes QR",
    "it": "Offerte e codici QR",
    "de": "Angebote und QR-Codes",
    "es": "Ofertas y códigos QR"
  },
  "تنشئ الإدارة العروض والخصومات بعد مراجعتها واعتمادها. ويتيح رمز QR المخصص التحقق من تفاصيل العرض وشروطه وصلاحيته لدى المركز. الرمز مخصص للاستخدام وفق قواعد العرض ولا يتضمن أسماء العملاء أو أرقام هواتفهم.": {
    "en": "Management creates offers and discounts after reviewing and approving them. A dedicated QR code allows the centre to verify the offer details, terms, and validity. The code is used according to the offer rules and does not contain customers’ names or phone numbers.",
    "fr": "L’administration crée les offres et réductions après examen et approbation. Un code QR dédié permet au centre de vérifier les détails, les conditions et la validité de l’offre. Le code est utilisé conformément aux règles de l’offre et ne contient ni nom ni numéro de téléphone des clients.",
    "it": "La direzione crea offerte e sconti dopo averli esaminati e approvati. Un codice QR dedicato consente al centro di verificare i dettagli, le condizioni e la validità dell’offerta. Il codice viene utilizzato secondo le regole dell’offerta e non contiene nomi o numeri di telefono dei clienti.",
    "de": "Die Verwaltung erstellt Angebote und Rabatte nach Prüfung und Freigabe. Ein eigener QR-Code ermöglicht dem Zentrum, Angebotsdetails, Bedingungen und Gültigkeit zu überprüfen. Der Code wird gemäß den Angebotsregeln verwendet und enthält weder Kundennamen noch Telefonnummern.",
    "es": "La administración crea ofertas y descuentos después de revisarlos y aprobarlos. Un código QR específico permite al centro verificar los detalles, las condiciones y la validez de la oferta. El código se utiliza según las reglas de la oferta y no contiene nombres ni números de teléfono de los clientes."
  },
  "مشاهدة العروض المعتمدة": {
    "en": "View approved offers",
    "fr": "Voir les offres approuvées",
    "it": "Visualizza le offerte approvate",
    "de": "Genehmigte Angebote ansehen",
    "es": "Ver ofertas aprobadas"
  },
  "المكتبة الطبية والدراسات": {
    "en": "Medical library and studies",
    "fr": "Bibliothèque médicale et études",
    "it": "Biblioteca medica e studi",
    "de": "Medizinische Bibliothek und Studien",
    "es": "Biblioteca médica y estudios"
  },
  "توفر المكتبة الطبية والعلمية وسيلة للبحث في الأبحاث المنشورة والرجوع إلى مصادرها الأصلية، بينما تتيح صفحة الدراسات السريرية استكشاف السجلات البحثية ذات الصلة بلبنان. هذه الموارد للتثقيف والاطلاع ولا تحل محل التقييم الطبي المختص.": {
    "en": "The medical and scientific library provides a way to search published research and consult original sources. The clinical studies page lets visitors explore research records relevant to Lebanon. These resources are for education and information and do not replace professional medical assessment.",
    "fr": "La bibliothèque médicale et scientifique permet de rechercher des travaux publiés et de consulter leurs sources originales. La page des études cliniques permet d’explorer les registres de recherche liés au Liban. Ces ressources sont destinées à l’information et à l’éducation et ne remplacent pas une évaluation médicale professionnelle.",
    "it": "La biblioteca medica e scientifica consente di cercare ricerche pubblicate e consultare le fonti originali. La pagina degli studi clinici permette di esplorare i registri di ricerca relativi al Libano. Queste risorse sono informative e didattiche e non sostituiscono una valutazione medica professionale.",
    "de": "Die medizinische und wissenschaftliche Bibliothek ermöglicht die Suche nach veröffentlichten Forschungsarbeiten und den Zugriff auf Originalquellen. Auf der Seite zu klinischen Studien können Forschungsregister mit Bezug zum Libanon erkundet werden. Diese Ressourcen dienen der Information und Bildung und ersetzen keine fachärztliche Beurteilung.",
    "es": "La biblioteca médica y científica permite buscar investigaciones publicadas y consultar sus fuentes originales. La página de estudios clínicos permite explorar registros de investigación relacionados con el Líbano. Estos recursos son informativos y educativos y no sustituyen una evaluación médica profesional."
  },
  "افتح المكتبة الطبية": {
    "en": "Open the medical library",
    "fr": "Ouvrir la bibliothèque médicale",
    "it": "Apri la biblioteca medica",
    "de": "Medizinische Bibliothek öffnen",
    "es": "Abrir la biblioteca médica"
  },
  "الدراسات السريرية": {
    "en": "Clinical studies",
    "fr": "Études cliniques",
    "it": "Studi clinici",
    "de": "Klinische Studien",
    "es": "Estudios clínicos"
  },
  "الخصوصية والسلامة": {
    "en": "Privacy and safety",
    "fr": "Confidentialité et sécurité",
    "it": "Privacy e sicurezza",
    "de": "Datenschutz und Sicherheit",
    "es": "Privacidad y seguridad"
  },
  "تلتزم RAFIQ بتوضيح الغرض من جمع المعلومات واستخدامها ضمن الوظائف المتاحة، وبحصر صلاحيات الوصول إلى بيانات المؤسسات والحسابات. لا تقدم المنصة تشخيصاً أو وصفات علاجية، ولا تضمن الأسعار أو المواعيد أو المخزون ما لم تؤكدها الجهة المقدمة للخدمة مباشرة.": {
    "en": "RAFIQ explains why information is collected and how it is used within available features, and restricts access to institution and account data according to permissions. The platform does not provide diagnoses or prescriptions and does not guarantee prices, appointments, or stock unless the service provider confirms them directly.",
    "fr": "RAFIQ explique les raisons de la collecte des informations et leur utilisation dans les fonctionnalités disponibles, et limite l’accès aux données des établissements et des comptes selon les autorisations. La plateforme ne fournit ni diagnostic ni ordonnance et ne garantit pas les prix, rendez-vous ou stocks, sauf confirmation directe du prestataire.",
    "it": "RAFIQ chiarisce le finalità della raccolta e dell’utilizzo delle informazioni nelle funzioni disponibili e limita l’accesso ai dati degli enti e degli account in base alle autorizzazioni. La piattaforma non fornisce diagnosi o prescrizioni e non garantisce prezzi, appuntamenti o disponibilità di magazzino, salvo conferma diretta del fornitore.",
    "de": "RAFIQ erläutert Zweck und Verwendung der im Rahmen der verfügbaren Funktionen erhobenen Informationen und beschränkt den Zugriff auf Einrichtungs- und Kontodaten entsprechend den Berechtigungen. Die Plattform stellt keine Diagnosen oder Rezepte aus und garantiert keine Preise, Termine oder Lagerbestände, sofern der Anbieter diese nicht direkt bestätigt.",
    "es": "RAFIQ explica por qué se recopila la información y cómo se utiliza en las funciones disponibles, y limita el acceso a los datos de instituciones y cuentas según los permisos. La plataforma no ofrece diagnósticos ni recetas y no garantiza precios, citas ni existencias, salvo confirmación directa del proveedor."
  },
  "في الحالات الطارئة، يجب التواصل مع خدمات الطوارئ أو أقرب مؤسسة صحية مناسبة.": {
    "en": "In an emergency, contact emergency services or the nearest appropriate healthcare facility.",
    "fr": "En cas d’urgence, contactez les services d’urgence ou l’établissement de santé adapté le plus proche.",
    "it": "In caso di emergenza, contatta i servizi di emergenza o la struttura sanitaria appropriata più vicina.",
    "de": "Wenden Sie sich in Notfällen an den Rettungsdienst oder die nächstgelegene geeignete Gesundheitseinrichtung.",
    "es": "En caso de emergencia, contacte con los servicios de emergencia o el centro sanitario adecuado más cercano."
  },
  "تواصل مع RAFIQ": {
    "en": "Contact RAFIQ",
    "fr": "Contacter RAFIQ",
    "it": "Contatta RAFIQ",
    "de": "RAFIQ kontaktieren",
    "es": "Contactar con RAFIQ"
  },
  "للاستفسارات المؤسسية أو ملاحظات المستخدمين، استخدم قنوات التواصل الرسمية.": {
    "en": "For institutional inquiries or user feedback, use the official contact channels.",
    "fr": "Pour les demandes des établissements ou les commentaires des utilisateurs, utilisez les canaux de contact officiels.",
    "it": "Per richieste istituzionali o feedback degli utenti, utilizza i canali di contatto ufficiali.",
    "de": "Für Anfragen von Einrichtungen oder Rückmeldungen von Nutzern verwenden Sie bitte die offiziellen Kontaktkanäle.",
    "es": "Para consultas institucionales o comentarios de usuarios, utilice los canales oficiales de contacto."
  },
  "العودة إلى الصفحة الرئيسية": {
    "en": "Return to homepage",
    "fr": "Retour à la page d’accueil",
    "it": "Torna alla pagina iniziale",
    "de": "Zurück zur Startseite",
    "es": "Volver a la página de inicio"
  },
  "RAFIQ | رفيق · نصل بالحب والأمان لرعاية العائلة": {
    "en": "RAFIQ | Rafiq · Connecting families through care and safety",
    "fr": "RAFIQ | Rafiq · Relier les familles grâce aux soins et à la sécurité",
    "it": "RAFIQ | Rafiq · Unire le famiglie attraverso la cura e la sicurezza",
    "de": "RAFIQ | Rafiq · Wir verbinden Familien durch Fürsorge und Sicherheit",
    "es": "RAFIQ | Rafiq · Conectamos a las familias mediante atención y seguridad"
  },
  "فئات الدليل": {
    "en": "Directory categories",
    "fr": "Catégories de l’annuaire",
    "it": "Categorie dell’elenco",
    "de": "Verzeichniskategorien",
    "es": "Categorías del directorio"
  },
  "المناطق": {
    "en": "Regions",
    "fr": "Régions",
    "it": "Regioni",
    "de": "Regionen",
    "es": "Regiones"
  },
  "تغطية جميع الأراضي اللبنانية.": {
    "en": "Coverage throughout Lebanon.",
    "fr": "Couverture sur tout le territoire libanais.",
    "it": "Copertura su tutto il territorio libanese.",
    "de": "Abdeckung im gesamten Libanon.",
    "es": "Cobertura en todo el territorio libanés."
  },
  "أصبحت لكل فئة صفحة تعريفية وإعلانية مستقلة مرتبطة مباشرة بأزرار هذا الدليل والصفحة الرئيسية. أما قوائم المختبرات ومراكز الأشعة والعلاج الفيزيائي وموردي المعدات، فتُضاف بعد استلام بيانات الجهات والتحقق منها وموافقة الإدارة؛ لذلك لا نعرض حالياً أسماء أو أسعاراً غير معتمدة. لا يستقبل الموقع طلبات رعاية منزلية أو انتساب أو حجوزات.": {
    "en": "Each category now has its own informational and advertising page, linked directly from this directory and the homepage. Laboratory, radiology, physiotherapy, and equipment-provider listings are added only after receiving and verifying provider details and obtaining management approval; therefore, unapproved names or prices are not currently displayed. This website does not accept home-care requests, memberships, or bookings.",
    "fr": "Chaque catégorie dispose désormais de sa propre page d’information et de publicité, directement liée depuis cet annuaire et la page d’accueil. Les listes de laboratoires, centres de radiologie, de physiothérapie et fournisseurs de matériel ne sont ajoutées qu’après réception et vérification des informations et approbation de l’administration ; aucun nom ni prix non approuvé n’est donc affiché. Le site n’accepte pas les demandes de soins à domicile, d’adhésion ou de réservation.",
    "it": "Ogni categoria dispone ora di una propria pagina informativa e pubblicitaria, collegata direttamente da questo elenco e dalla homepage. Gli elenchi di laboratori, centri di radiologia, fisioterapia e fornitori di attrezzature vengono aggiunti solo dopo aver ricevuto e verificato i dati e ottenuto l’approvazione della direzione; pertanto non vengono mostrati nomi o prezzi non approvati. Il sito non accetta richieste di assistenza domiciliare, adesione o prenotazione.",
    "de": "Jede Kategorie verfügt nun über eine eigene Informations- und Werbeseite, die direkt mit diesem Verzeichnis und der Startseite verknüpft ist. Einträge zu Laboren, Radiologie- und Physiotherapiezentren sowie Geräteanbietern werden erst nach Eingang, Prüfung und Freigabe der Angaben durch die Verwaltung ergänzt. Daher werden derzeit keine nicht genehmigten Namen oder Preise angezeigt. Diese Website nimmt keine Anfragen zu häuslicher Pflege, Mitgliedschaften oder Buchungen entgegen.",
    "es": "Cada categoría cuenta ahora con una página informativa y publicitaria propia, enlazada directamente desde este directorio y la página de inicio. Los listados de laboratorios, centros de radiología, fisioterapia y proveedores de equipos se añaden solo después de recibir y verificar los datos y obtener la aprobación de la administración; por ello, actualmente no se muestran nombres ni precios no aprobados. Este sitio no acepta solicitudes de atención domiciliaria, afiliación ni reservas."
  },
  "🔎 البحث في الدليل": {
    "en": "🔎 Search the directory",
    "fr": "🔎 Rechercher dans l’annuaire",
    "it": "🔎 Cerca nell’elenco",
    "de": "🔎 Verzeichnis durchsuchen",
    "es": "🔎 Buscar en el directorio"
  },
  "🏥 المستشفيات": {
    "en": "🏥 Hospitals",
    "fr": "🏥 Hôpitaux",
    "it": "🏥 Ospedali",
    "de": "🏥 Krankenhäuser",
    "es": "🏥 Hospitales"
  },
  "دليل المستشفيات المدرجة في مصدر وزارة الصحة، مع أرقام الاتصال والعناوين المتاحة.": {
    "en": "A directory of hospitals listed in the Ministry of Health source, with available phone numbers and addresses.",
    "fr": "Un annuaire des hôpitaux répertoriés dans la source du ministère de la Santé, avec les numéros de téléphone et adresses disponibles.",
    "it": "Un elenco degli ospedali presenti nella fonte del Ministero della Salute, con numeri di telefono e indirizzi disponibili.",
    "de": "Ein Verzeichnis der in der Quelle des Gesundheitsministeriums aufgeführten Krankenhäuser mit verfügbaren Telefonnummern und Adressen.",
    "es": "Un directorio de hospitales incluidos en la fuente del Ministerio de Salud, con teléfonos y direcciones disponibles."
  },
  "فتح دليل المستشفيات": {
    "en": "Open hospitals directory",
    "fr": "Ouvrir l’annuaire des hôpitaux",
    "it": "Apri l’elenco degli ospedali",
    "de": "Krankenhausverzeichnis öffnen",
    "es": "Abrir el directorio de hospitales"
  },
  "صفحة تعريفية وإعلانية للمختبرات، مع إدراج الجهات وخدماتها بحسب المنطقة بعد التحقق والاعتماد.": {
    "en": "An informational and advertising page for laboratories, listing providers and their services by area after verification and approval.",
    "fr": "Une page d’information et de publicité pour les laboratoires, présentant les prestataires et leurs services par région après vérification et approbation.",
    "it": "Una pagina informativa e pubblicitaria per i laboratori, con fornitori e servizi suddivisi per zona dopo verifica e approvazione.",
    "de": "Eine Informations- und Werbeseite für Labore mit Anbietern und Leistungen nach Region, sobald Prüfung und Freigabe erfolgt sind.",
    "es": "Una página informativa y publicitaria de laboratorios, con proveedores y servicios por zona tras su verificación y aprobación."
  },
  "🩻 الأشعة والتصوير": {
    "en": "🩻 Radiology and imaging",
    "fr": "🩻 Radiologie et imagerie",
    "it": "🩻 Radiologia e diagnostica per immagini",
    "de": "🩻 Radiologie und Bildgebung",
    "es": "🩻 Radiología e imagen"
  },
  "صفحة تعريفية وإعلانية لمراكز الأشعة والتصوير الطبي، وتُدرج بيانات المراكز المعتمدة بعد مراجعتها.": {
    "en": "An informational and advertising page for radiology and medical imaging centres. Details of approved centres are listed after review.",
    "fr": "Une page d’information et de publicité pour les centres de radiologie et d’imagerie médicale. Les informations des centres agréés sont ajoutées après examen.",
    "it": "Una pagina informativa e pubblicitaria per i centri di radiologia e diagnostica per immagini. I dati dei centri approvati vengono inseriti dopo la verifica.",
    "de": "Eine Informations- und Werbeseite für Radiologie- und Bildgebungszentren. Angaben zu freigegebenen Zentren werden nach Prüfung aufgenommen.",
    "es": "Una página informativa y publicitaria de centros de radiología e imagen médica. Los datos de los centros aprobados se añaden tras su revisión."
  },
  "صفحة تعريفية وإعلانية لمراكز العلاج والتأهيل الفيزيائي والخدمات التي تم التحقق منها.": {
    "en": "An informational and advertising page for physiotherapy and rehabilitation centres and verified services.",
    "fr": "Une page d’information et de publicité pour les centres de physiothérapie et de rééducation et les services vérifiés.",
    "it": "Una pagina informativa e pubblicitaria per centri di fisioterapia e riabilitazione e servizi verificati.",
    "de": "Eine Informations- und Werbeseite für Physiotherapie- und Rehabilitationszentren und geprüfte Leistungen.",
    "es": "Una página informativa y publicitaria de centros de fisioterapia y rehabilitación y servicios verificados."
  },
  "صفحة تعريفية وإعلانية لموردي المعدات الطبية وخيارات البيع والتأجير بعد اعتماد المعلومات.": {
    "en": "An informational and advertising page for medical equipment suppliers and sale or rental options after approval of the information.",
    "fr": "Une page d’information et de publicité pour les fournisseurs de matériel médical et les options de vente ou de location après approbation des informations.",
    "it": "Una pagina informativa e pubblicitaria per fornitori di attrezzature mediche e opzioni di vendita o noleggio dopo l’approvazione dei dati.",
    "de": "Eine Informations- und Werbeseite für Anbieter medizinischer Geräte und Kauf- oder Mietoptionen nach Freigabe der Angaben.",
    "es": "Una página informativa y publicitaria de proveedores de equipos médicos y opciones de venta o alquiler tras aprobar la información."
  },
  "يمكن للجهات إرسال بياناتها إلى الإدارة عبر واتساب لمراجعة إمكانية الإعلان. لا تُنشر أسماء المراكز أو الإعلانات أو الأسعار أو العروض إلا بعد مراجعة الإدارة وموافقتها. تختلف الخصومات بحسب نوع الخدمة والسعر الفعلي لدى المركز؛ لا توجد نسبة موحدة أو كود قبل الاعتماد. كل كود معتمد صالح لاستخدام واحد فقط.": {
    "en": "Providers may send their details to management through WhatsApp for advertising review. Centre names, advertisements, prices, and offers are published only after management review and approval. Discounts vary by service and the centre’s actual price; no standard rate or code is offered before approval. Each approved code is valid for one use only.",
    "fr": "Les prestataires peuvent envoyer leurs informations à l’administration par WhatsApp afin d’examiner une éventuelle publicité. Les noms des centres, annonces, prix et offres ne sont publiés qu’après examen et approbation de l’administration. Les réductions varient selon le service et le prix réel du centre ; aucun taux ni code standard n’est proposé avant approbation. Chaque code approuvé est valable pour une seule utilisation.",
    "it": "I fornitori possono inviare i propri dati alla direzione tramite WhatsApp per valutare la possibilità di pubblicare un annuncio. Nomi dei centri, annunci, prezzi e offerte vengono pubblicati solo dopo la verifica e l’approvazione della direzione. Gli sconti variano in base al servizio e al prezzo effettivo del centro; non esistono percentuali o codici standard prima dell’approvazione. Ogni codice approvato è valido per un solo utilizzo.",
    "de": "Anbieter können ihre Angaben per WhatsApp an die Verwaltung senden, um eine mögliche Anzeige prüfen zu lassen. Namen von Zentren, Anzeigen, Preise und Angebote werden erst nach Prüfung und Freigabe durch die Verwaltung veröffentlicht. Rabatte hängen von der Leistung und dem tatsächlichen Preis des Zentrums ab; vor der Freigabe gibt es weder einen Einheitssatz noch einen Code. Jeder genehmigte Code ist nur einmal gültig.",
    "es": "Los proveedores pueden enviar sus datos a la administración por WhatsApp para revisar la posibilidad de publicar anuncios. Los nombres de centros, anuncios, precios y ofertas solo se publican tras la revisión y aprobación de la administración. Los descuentos varían según el servicio y el precio real del centro; no hay una tarifa ni un código estándar antes de la aprobación. Cada código aprobado es válido para un solo uso."
  },
  "التواصل مع إدارة RAFIQ للإعلان": {
    "en": "Contact RAFIQ management about advertising",
    "fr": "Contacter l’administration de RAFIQ au sujet de la publicité",
    "it": "Contatta la direzione RAFIQ per la pubblicità",
    "de": "RAFIQ-Verwaltung wegen Werbung kontaktieren",
    "es": "Contactar con la administración de RAFIQ sobre publicidad"
  },
  "تصفح المراكز الطبية بحسب المنطقة:": {
    "en": "Browse medical centres by area:",
    "fr": "Parcourir les centres médicaux par région :",
    "it": "Esplora i centri medici per zona:",
    "de": "Medizinische Zentren nach Region durchsuchen:",
    "es": "Explorar centros médicos por zona:"
  },
  "المحافظة → القضاء → المنطقة / البلدة / المحلة": {
    "en": "Governorate → District → Area / Town / Locality",
    "fr": "Gouvernorat → District → Région / Ville / Localité",
    "it": "Governatorato → Distretto → Zona / Città / Località",
    "de": "Gouvernement → Bezirk → Gebiet / Stadt / Ortsteil",
    "es": "Gobernación → Distrito → Zona / Ciudad / Localidad"
  },
  "🗺️ استكشف خريطة لبنان التفاعلية": {
    "en": "🗺️ Explore the interactive map of Lebanon",
    "fr": "🗺️ Explorer la carte interactive du Liban",
    "it": "🗺️ Esplora la mappa interattiva del Libano",
    "de": "🗺️ Interaktive Karte des Libanon erkunden",
    "es": "🗺️ Explorar el mapa interactivo del Líbano"
  },
  "النموذج مخصص للمختبرات الطبية الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {
    "en": "This form is for medical laboratories that wish to request a listing and have their details reviewed by RAFIQ management.",
    "fr": "Ce formulaire est destiné aux laboratoires médicaux souhaitant demander leur inscription et faire examiner leurs informations par l’administration de RAFIQ.",
    "it": "Questo modulo è destinato ai laboratori medici che desiderano richiedere l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",
    "de": "Dieses Formular richtet sich an medizinische Labore, die einen Eintrag beantragen und ihre Angaben von der RAFIQ-Verwaltung prüfen lassen möchten.",
    "es": "Este formulario está destinado a laboratorios médicos que desean solicitar su inclusión y que la administración de RAFIQ revise sus datos."
  },
  "النموذج مخصص للمؤسسات العاملة في بيع وتأجير المعدات الطبية والراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {
    "en": "This form is for organizations selling or renting medical equipment that wish to request a listing and have their details reviewed by RAFIQ management.",
    "fr": "Ce formulaire est destiné aux organismes qui vendent ou louent du matériel médical et souhaitent demander leur inscription et faire examiner leurs informations par l’administration de RAFIQ.",
    "it": "Questo modulo è destinato alle organizzazioni che vendono o noleggiano attrezzature mediche e desiderano richiedere l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",
    "de": "Dieses Formular richtet sich an Unternehmen, die medizinische Geräte verkaufen oder vermieten und einen Eintrag sowie die Prüfung ihrer Angaben durch die RAFIQ-Verwaltung beantragen möchten.",
    "es": "Este formulario está destinado a organizaciones que venden o alquilan equipos médicos y desean solicitar su inclusión y que la administración de RAFIQ revise sus datos."
  },
  "النموذج مخصص لمراكز العلاج الفيزيائي والتأهيل الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {
    "en": "This form is for physiotherapy and rehabilitation centres that wish to request a listing and have their details reviewed by RAFIQ management.",
    "fr": "Ce formulaire est destiné aux centres de physiothérapie et de rééducation souhaitant demander leur inscription et faire examiner leurs informations par l’administration de RAFIQ.",
    "it": "Questo modulo è destinato ai centri di fisioterapia e riabilitazione che desiderano richiedere l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",
    "de": "Dieses Formular richtet sich an Physiotherapie- und Rehabilitationszentren, die einen Eintrag beantragen und ihre Angaben von der RAFIQ-Verwaltung prüfen lassen möchten.",
    "es": "Este formulario está destinado a centros de fisioterapia y rehabilitación que desean solicitar su inclusión y que la administración de RAFIQ revise sus datos."
  },
  "النموذج مخصص لمراكز الأشعة والتصوير الطبي الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {
    "en": "This form is for radiology and medical imaging centres that wish to request a listing and have their details reviewed by RAFIQ management.",
    "fr": "Ce formulaire est destiné aux centres de radiologie et d’imagerie médicale souhaitant demander leur inscription et faire examiner leurs informations par l’administration de RAFIQ.",
    "it": "Questo modulo è destinato ai centri di radiologia e diagnostica per immagini che desiderano richiedere l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",
    "de": "Dieses Formular richtet sich an Radiologie- und Bildgebungszentren, die einen Eintrag beantragen und ihre Angaben von der RAFIQ-Verwaltung prüfen lassen möchten.",
    "es": "Este formulario está destinado a centros de radiología e imagen médica que desean solicitar su inclusión y que la administración de RAFIQ revise sus datos."
  },
  "إرسال الطلب لا يعني الموافقة أو النشر. يصل الطلب إلى ملف طلبات هذا الاختصاص في لوحة إدارة RAFIQ، وتراجعه الإدارة قبل إنشاء ملف المركز. ولا يُنشر أي مركز إلا بعد التحقق واستكمال المتطلبات والعقد وتفعيل النشر من الإدارة.": {
    "en": "Submitting an application does not mean it has been approved or published. The application is sent to this specialty’s request file in the RAFIQ management dashboard and reviewed before a centre profile is created. No centre is published until verification, required documentation, the agreement, and management publication approval are complete.",
    "fr": "L’envoi d’une demande ne signifie pas qu’elle est approuvée ou publiée. La demande est transmise au dossier de cette spécialité dans le tableau de bord de gestion RAFIQ et examinée avant la création d’une fiche du centre. Aucun centre n’est publié avant la vérification, la réception des documents requis, la conclusion de l’accord et l’autorisation de publication par l’administration.",
    "it": "L’invio di una richiesta non significa che sia stata approvata o pubblicata. La richiesta viene inserita nel fascicolo di questa specialità nella dashboard di gestione RAFIQ e verificata prima della creazione del profilo del centro. Nessun centro viene pubblicato prima della verifica, del completamento dei documenti richiesti, dell’accordo e dell’autorizzazione alla pubblicazione da parte della direzione.",
    "de": "Das Absenden eines Antrags bedeutet weder Genehmigung noch Veröffentlichung. Der Antrag wird im Verwaltungs-Dashboard von RAFIQ dem jeweiligen Fachbereich zugeordnet und geprüft, bevor ein Zentrumsprofil erstellt wird. Ein Zentrum wird erst nach Verifizierung, Vorlage der erforderlichen Unterlagen, Abschluss der Vereinbarung und Freigabe zur Veröffentlichung durch die Verwaltung veröffentlicht.",
    "es": "Enviar una solicitud no significa que haya sido aprobada ni publicada. La solicitud se incorpora al expediente de esta especialidad en el panel de administración de RAFIQ y se revisa antes de crear el perfil del centro. Ningún centro se publica hasta completar la verificación, la documentación requerida, el acuerdo y la autorización de publicación de la administración."
  },
  "جارٍ تحميل نموذج التقديم… إذا لم يظهر النموذج، حدّث الصفحة أو تواصل مع إدارة RAFIQ.": {
    "en": "Loading the application form… If the form does not appear, refresh the page or contact RAFIQ management.",
    "fr": "Chargement du formulaire de demande… Si le formulaire ne s’affiche pas, actualisez la page ou contactez l’administration de RAFIQ.",
    "it": "Caricamento del modulo di richiesta… Se il modulo non appare, aggiorna la pagina o contatta la direzione RAFIQ.",
    "de": "Antragsformular wird geladen … Wenn das Formular nicht angezeigt wird, aktualisieren Sie die Seite oder kontaktieren Sie die RAFIQ-Verwaltung.",
    "es": "Cargando el formulario de solicitud… Si no aparece, actualice la página o contacte con la administración de RAFIQ."
  }
});


  // Home physiotherapy education page copy in all supported locales.
  Object.assign(extraTranslations, {
  "العلاج الفيزيائي المنزلي: الأهمية والفوائد | RAFIQ": {
    "en": "Home Physiotherapy: Importance and Benefits | RAFIQ",
    "fr": "Physiothérapie à domicile : importance et bienfaits | RAFIQ",
    "it": "Fisioterapia domiciliare: importanza e benefici | RAFIQ",
    "de": "Physiotherapie zu Hause: Bedeutung und Vorteile | RAFIQ",
    "es": "Fisioterapia a domicilio: importancia y beneficios | RAFIQ"
  },
  "العلاج الفيزيائي المنزلي: الأهمية والفوائد": {
    "en": "Home physiotherapy: importance and benefits",
    "fr": "Physiothérapie à domicile : importance et bienfaits",
    "it": "Fisioterapia domiciliare: importanza e benefici",
    "de": "Physiotherapie zu Hause: Bedeutung und Vorteile",
    "es": "Fisioterapia a domicilio: importancia y beneficios"
  },
  "معلومات توعوية عن العلاج الفيزيائي المنزلي لكبار السن والمرضى وبعد العمليات الجراحية وفوائده ومتى يُنصح به.": {
    "en": "Educational information about home physiotherapy for older adults, patients, and people recovering from surgery, including its benefits and when it may be recommended.",
    "fr": "Informations éducatives sur la physiothérapie à domicile pour les personnes âgées, les patients et les personnes après une intervention chirurgicale, notamment ses bienfaits et les situations où elle peut être recommandée.",
    "it": "Informazioni educative sulla fisioterapia domiciliare per anziani, pazienti e persone dopo un intervento chirurgico, inclusi i benefici e i casi in cui può essere consigliata.",
    "de": "Informationen zur Physiotherapie zu Hause für ältere Menschen, Patienten und Personen nach Operationen, einschließlich möglicher Vorteile und Situationen, in denen sie empfohlen werden kann.",
    "es": "Información educativa sobre fisioterapia a domicilio para personas mayores, pacientes y personas después de una cirugía, incluidos sus beneficios y cuándo puede recomendarse."
  },
  "ما هو العلاج الفيزيائي المنزلي؟": {
    "en": "What is home physiotherapy?",
    "fr": "Qu’est-ce que la physiothérapie à domicile ?",
    "it": "Che cos’è la fisioterapia domiciliare?",
    "de": "Was ist Physiotherapie zu Hause?",
    "es": "¿Qué es la fisioterapia a domicilio?"
  },
  "هو تقييم وتأهيل حركي يقدمه اختصاصي علاج فيزيائي مؤهل داخل منزل المريض عندما تكون الزيارة المنزلية مناسبة. يضع الاختصاصي أهدافاً واقعية وبرنامجاً فردياً، ويتابع الاستجابة ويعدّل الخطة وفق تطور الحالة.": {
    "en": "It is a movement assessment and rehabilitation service provided by a qualified physiotherapist in the patient’s home when a home visit is appropriate. The therapist sets realistic goals, creates an individualized programme, monitors the response, and adjusts the plan as the person’s condition changes.",
    "fr": "Il s’agit d’une évaluation du mouvement et d’une rééducation assurées au domicile du patient par un physiothérapeute qualifié lorsque la visite à domicile est appropriée. Le thérapeute fixe des objectifs réalistes, établit un programme individualisé, suit la réponse et adapte le plan selon l’évolution de la situation.",
    "it": "È una valutazione del movimento e un percorso riabilitativo svolto a domicilio da un fisioterapista qualificato quando la visita domiciliare è appropriata. Il terapista definisce obiettivi realistici, crea un programma individuale, monitora la risposta e modifica il piano in base all’evoluzione della condizione.",
    "de": "Dabei handelt es sich um eine Bewegungsbeurteilung und Rehabilitation durch eine qualifizierte Physiotherapeutin oder einen qualifizierten Physiotherapeuten zu Hause, sofern ein Hausbesuch geeignet ist. Die Fachkraft legt realistische Ziele fest, erstellt ein individuelles Programm, beobachtet die Reaktion und passt den Plan an den Verlauf an.",
    "es": "Es una evaluación del movimiento y un servicio de rehabilitación realizado en el domicilio por un fisioterapeuta cualificado cuando la visita a domicilio es adecuada. El profesional establece objetivos realistas, crea un programa individual, supervisa la respuesta y adapta el plan según evolucione la situación."
  },
  "لمن يُنصح به؟": {
    "en": "Who may benefit from it?",
    "fr": "À qui peut-elle être utile ?",
    "it": "A chi può essere utile?",
    "de": "Für wen kann sie sinnvoll sein?",
    "es": "¿A quién puede beneficiar?"
  },
  "👵 كبار السن": {
    "en": "👵 Older adults",
    "fr": "👵 Personnes âgées",
    "it": "👵 Anziani",
    "de": "👵 Ältere Menschen",
    "es": "👵 Personas mayores"
  },
  "لتحسين القوة والتوازن والمرونة والقدرة على المشي والقيام بالأنشطة اليومية، بحسب تقييم الحالة.": {
    "en": "To work on strength, balance, flexibility, walking, and daily activities, according to the individual assessment.",
    "fr": "Pour travailler la force, l’équilibre, la souplesse, la marche et les activités quotidiennes, selon l’évaluation individuelle.",
    "it": "Per lavorare su forza, equilibrio, flessibilità, cammino e attività quotidiane, secondo la valutazione individuale.",
    "de": "Zur Förderung von Kraft, Gleichgewicht, Beweglichkeit, Gehfähigkeit und Alltagsaktivitäten entsprechend der individuellen Beurteilung.",
    "es": "Para trabajar la fuerza, el equilibrio, la flexibilidad, la marcha y las actividades diarias, según la evaluación individual."
  },
  "🛌 المرضى محدودو الحركة": {
    "en": "🛌 Patients with limited mobility",
    "fr": "🛌 Patients à mobilité réduite",
    "it": "🛌 Pazienti con mobilità ridotta",
    "de": "🛌 Menschen mit eingeschränkter Mobilität",
    "es": "🛌 Pacientes con movilidad limitada"
  },
  "للمساعدة في التعامل مع ضعف العضلات والتيبس وصعوبة الانتقال من السرير إلى الكرسي أو الحركة داخل المنزل.": {
    "en": "To help address muscle weakness, stiffness, difficulty moving from bed to chair, or moving around the home.",
    "fr": "Pour aider à gérer la faiblesse musculaire, la raideur et les difficultés à passer du lit au fauteuil ou à se déplacer dans le logement.",
    "it": "Per aiutare a gestire debolezza muscolare, rigidità e difficoltà nel passaggio dal letto alla sedia o negli spostamenti in casa.",
    "de": "Zur Unterstützung bei Muskelschwäche, Steifheit und Schwierigkeiten beim Wechsel vom Bett zum Stuhl oder bei der Bewegung in der Wohnung.",
    "es": "Para ayudar a abordar la debilidad muscular, la rigidez y las dificultades para pasar de la cama a la silla o moverse por casa."
  },
  "🏥 بعد العمليات الجراحية": {
    "en": "🏥 After surgery",
    "fr": "🏥 Après une intervention chirurgicale",
    "it": "🏥 Dopo un intervento chirurgico",
    "de": "🏥 Nach Operationen",
    "es": "🏥 Después de una cirugía"
  },
  "للتأهيل التدريجي بعد بعض العمليات، مع الالتزام بتعليمات الجراح وقيود التحميل والحركة والتئام الأنسجة.": {
    "en": "For gradual rehabilitation after certain procedures, while following the surgeon’s instructions and any restrictions on weight-bearing, movement, and tissue healing.",
    "fr": "Pour une rééducation progressive après certaines interventions, dans le respect des consignes du chirurgien et des restrictions concernant l’appui, les mouvements et la cicatrisation des tissus.",
    "it": "Per una riabilitazione graduale dopo alcuni interventi, rispettando le indicazioni del chirurgo e le eventuali limitazioni relative al carico, al movimento e alla guarigione dei tessuti.",
    "de": "Zur schrittweisen Rehabilitation nach bestimmten Eingriffen unter Beachtung der Anweisungen des Chirurgen und etwaiger Einschränkungen hinsichtlich Belastung, Bewegung und Gewebeheilung.",
    "es": "Para una rehabilitación gradual después de determinadas operaciones, siguiendo las indicaciones del cirujano y las restricciones de carga, movimiento y cicatrización de los tejidos."
  },
  "🧠 بعد الجلطات والحالات العصبية": {
    "en": "🧠 After stroke and neurological conditions",
    "fr": "🧠 Après un AVC et en cas de troubles neurologiques",
    "it": "🧠 Dopo un ictus e in caso di condizioni neurologiche",
    "de": "🧠 Nach Schlaganfällen und bei neurologischen Erkrankungen",
    "es": "🧠 Después de un ictus y en afecciones neurológicas"
  },
  "لتدريب الحركة والتوازن والانتقال والمهارات الوظيفية ضمن خطة تأهيل مناسبة ومتعددة التخصصات.": {
    "en": "To practise movement, balance, transfers, and functional skills within an appropriate multidisciplinary rehabilitation plan.",
    "fr": "Pour travailler les mouvements, l’équilibre, les transferts et les capacités fonctionnelles dans le cadre d’un programme de rééducation adapté et pluridisciplinaire.",
    "it": "Per esercitare movimento, equilibrio, trasferimenti e abilità funzionali nell’ambito di un piano riabilitativo appropriato e multidisciplinare.",
    "de": "Zum Training von Bewegung, Gleichgewicht, Transfers und Alltagsfähigkeiten im Rahmen eines geeigneten, interdisziplinären Rehabilitationsplans.",
    "es": "Para entrenar el movimiento, el equilibrio, las transferencias y las habilidades funcionales dentro de un plan de rehabilitación adecuado y multidisciplinar."
  },
  "🦴 الإصابات والكسور": {
    "en": "🦴 Injuries and fractures",
    "fr": "🦴 Blessures et fractures",
    "it": "🦴 Lesioni e fratture",
    "de": "🦴 Verletzungen und Knochenbrüche",
    "es": "🦴 Lesiones y fracturas"
  },
  "لاستعادة الحركة والقوة تدريجياً بعد الإصابة أو إزالة التثبيت، وفق تعليمات الطبيب بشأن التحميل ومدى الحركة.": {
    "en": "To gradually restore movement and strength after an injury or removal of immobilization, following the physician’s instructions on weight-bearing and range of motion.",
    "fr": "Pour retrouver progressivement la mobilité et la force après une blessure ou le retrait d’une immobilisation, selon les consignes du médecin concernant l’appui et l’amplitude des mouvements.",
    "it": "Per recuperare gradualmente movimento e forza dopo un infortunio o la rimozione dell’immobilizzazione, seguendo le indicazioni del medico sul carico e sull’ampiezza dei movimenti.",
    "de": "Zur schrittweisen Wiederherstellung von Bewegung und Kraft nach einer Verletzung oder dem Ende einer Ruhigstellung, gemäß den ärztlichen Vorgaben zu Belastung und Bewegungsumfang.",
    "es": "Para recuperar gradualmente el movimiento y la fuerza después de una lesión o de retirar una inmovilización, siguiendo las indicaciones médicas sobre carga y amplitud de movimiento."
  },
  "😣 بعض حالات الألم": {
    "en": "😣 Some pain conditions",
    "fr": "😣 Certaines douleurs",
    "it": "😣 Alcune condizioni dolorose",
    "de": "😣 Bestimmte Schmerzzustände",
    "es": "😣 Algunos tipos de dolor"
  },
  "للتعامل مع بعض آلام الظهر والرقبة والمفاصل عبر التمارين والتثقيف الحركي بعد التقييم واستبعاد علامات الخطر.": {
    "en": "To address some back, neck, and joint pain through exercise and movement education after assessment and exclusion of warning signs.",
    "fr": "Pour prendre en charge certaines douleurs du dos, du cou et des articulations au moyen d’exercices et d’éducation au mouvement, après évaluation et exclusion des signes d’alerte.",
    "it": "Per affrontare alcuni dolori alla schiena, al collo e alle articolazioni con esercizi ed educazione al movimento, dopo la valutazione e l’esclusione di segnali di allarme.",
    "de": "Zur Behandlung bestimmter Rücken-, Nacken- und Gelenkschmerzen durch Übungen und Bewegungsschulung nach einer Untersuchung und dem Ausschluss von Warnzeichen.",
    "es": "Para abordar algunos dolores de espalda, cuello y articulaciones mediante ejercicios y educación sobre el movimiento, después de una evaluación y de descartar señales de alarma."
  },
  "فوائد العلاج الفيزيائي المنزلي": {
    "en": "Benefits of home physiotherapy",
    "fr": "Bienfaits de la physiothérapie à domicile",
    "it": "Benefici della fisioterapia domiciliare",
    "de": "Vorteile der Physiotherapie zu Hause",
    "es": "Beneficios de la fisioterapia a domicilio"
  },
  "تحسين الحركة والقدرة على أداء الأنشطة اليومية.": {
    "en": "Improve mobility and the ability to perform daily activities.",
    "fr": "Améliorer la mobilité et la capacité à réaliser les activités quotidiennes.",
    "it": "Migliorare la mobilità e la capacità di svolgere le attività quotidiane.",
    "de": "Beweglichkeit und die Fähigkeit zur Bewältigung alltäglicher Aktivitäten verbessern.",
    "es": "Mejorar la movilidad y la capacidad para realizar actividades diarias."
  },
  "المساعدة على تخفيف الألم وتحسين القوة والمرونة بحسب الحالة.": {
    "en": "Help reduce pain and improve strength and flexibility, depending on the condition.",
    "fr": "Aider à réduire la douleur et à améliorer la force et la souplesse selon la situation.",
    "it": "Aiutare a ridurre il dolore e migliorare forza e flessibilità in base alla condizione.",
    "de": "Je nach Situation zur Schmerzlinderung sowie zur Verbesserung von Kraft und Beweglichkeit beitragen.",
    "es": "Ayudar a reducir el dolor y mejorar la fuerza y la flexibilidad según la situación."
  },
  "تطوير التوازن والتدريب على المشي والانتقال وتقليل مخاطر السقوط عند ملاءمة البرنامج.": {
    "en": "Develop balance, practise walking and transfers, and reduce fall risks when the programme is appropriate.",
    "fr": "Développer l’équilibre, travailler la marche et les transferts et réduire le risque de chute lorsque le programme est adapté.",
    "it": "Sviluppare l’equilibrio, esercitare il cammino e i trasferimenti e ridurre il rischio di cadute quando il programma è appropriato.",
    "de": "Gleichgewicht fördern, Gehen und Transfers trainieren und bei geeignetem Programm das Sturzrisiko verringern.",
    "es": "Desarrollar el equilibrio, practicar la marcha y las transferencias y reducir el riesgo de caídas cuando el programa sea adecuado."
  },
  "دعم التأهيل بعد العمليات الجراحية والإصابات وبعض الحالات العصبية.": {
    "en": "Support rehabilitation after surgery, injuries, and certain neurological conditions.",
    "fr": "Soutenir la rééducation après une intervention chirurgicale, une blessure et certaines affections neurologiques.",
    "it": "Supportare la riabilitazione dopo interventi chirurgici, lesioni e alcune condizioni neurologiche.",
    "de": "Rehabilitation nach Operationen, Verletzungen und bestimmten neurologischen Erkrankungen unterstützen.",
    "es": "Apoyar la rehabilitación después de cirugías, lesiones y algunas afecciones neurológicas."
  },
  "تدريب المريض والعائلة على الحركة والنقل الآمنين.": {
    "en": "Teach patients and family members safer movement and transfers.",
    "fr": "Apprendre au patient et à sa famille à effectuer des mouvements et des transferts plus sûrs.",
    "it": "Insegnare al paziente e alla famiglia movimenti e trasferimenti più sicuri.",
    "de": "Patienten und Angehörige in sicheren Bewegungsabläufen und Transfers schulen.",
    "es": "Enseñar al paciente y a la familia movimientos y transferencias más seguros."
  },
  "توفير الراحة وتقليل عناء التنقل لمن يصعب عليهم الوصول إلى مركز علاج.": {
    "en": "Provide convenience and reduce travel burden for people who have difficulty reaching a treatment centre.",
    "fr": "Apporter plus de confort et réduire les déplacements des personnes qui ont des difficultés à se rendre dans un centre de soins.",
    "it": "Offrire comodità e ridurre gli spostamenti per chi ha difficoltà a raggiungere un centro di cura.",
    "de": "Komfort bieten und den Reiseaufwand für Menschen verringern, die Schwierigkeiten haben, ein Behandlungszentrum zu erreichen.",
    "es": "Ofrecer comodidad y reducir los desplazamientos a quienes tienen dificultades para llegar a un centro de tratamiento."
  },
  "قد يساعد التأهيل المناسب على الحد من بعض مضاعفات قلة الحركة، لكنه لا يمنع وحده قرح الضغط أو السقوط أو جميع المضاعفات، وقد تتطلب الوقاية خطة مشتركة تشمل التمريض والرعاية اليومية والتغذية وتجهيزات تخفيف الضغط.": {
    "en": "Appropriate rehabilitation may help reduce some complications of limited mobility, but it does not by itself prevent pressure ulcers, falls, or every complication. Prevention may require a coordinated plan involving nursing, daily care, nutrition, and pressure-relief equipment.",
    "fr": "Une rééducation adaptée peut aider à réduire certaines complications liées à la mobilité réduite, mais elle ne prévient pas à elle seule les escarres, les chutes ou toutes les complications. La prévention peut nécessiter un plan coordonné comprenant les soins infirmiers, les soins quotidiens, la nutrition et du matériel de réduction de la pression.",
    "it": "Una riabilitazione adeguata può aiutare a ridurre alcune complicanze della mobilità limitata, ma da sola non previene le lesioni da pressione, le cadute o tutte le complicanze. La prevenzione può richiedere un piano coordinato che includa assistenza infermieristica, cura quotidiana, nutrizione e dispositivi per ridurre la pressione.",
    "de": "Eine geeignete Rehabilitation kann einige Komplikationen eingeschränkter Mobilität verringern, verhindert jedoch allein weder Druckgeschwüre noch Stürze oder alle Komplikationen. Zur Vorbeugung kann ein abgestimmter Plan mit Pflege, täglicher Betreuung, Ernährung und druckentlastenden Hilfsmitteln erforderlich sein.",
    "es": "Una rehabilitación adecuada puede ayudar a reducir algunas complicaciones de la movilidad limitada, pero por sí sola no previene las úlceras por presión, las caídas ni todas las complicaciones. La prevención puede requerir un plan coordinado que incluya enfermería, cuidados diarios, nutrición y equipos para aliviar la presión."
  },
  "متى يجب طلب تقييم اختصاصي؟": {
    "en": "When should you seek a professional assessment?",
    "fr": "Quand demander une évaluation professionnelle ?",
    "it": "Quando richiedere una valutazione professionale?",
    "de": "Wann sollte eine fachliche Beurteilung erfolgen?",
    "es": "¿Cuándo debe solicitarse una evaluación profesional?"
  },
  "عند صعوبة المشي أو ضعف التوازن أو تكرر السقوط.": {
    "en": "When walking is difficult, balance is poor, or falls occur repeatedly.",
    "fr": "En cas de difficulté à marcher, de troubles de l’équilibre ou de chutes répétées.",
    "it": "In caso di difficoltà nel camminare, scarso equilibrio o cadute ripetute.",
    "de": "Bei Schwierigkeiten beim Gehen, Gleichgewichtsstörungen oder wiederholten Stürzen.",
    "es": "Cuando hay dificultad para caminar, falta de equilibrio o caídas repetidas."
  },
  "بعد عملية جراحية عندما يسمح الطبيب ببدء التأهيل.": {
    "en": "After surgery, when the physician allows rehabilitation to begin.",
    "fr": "Après une intervention chirurgicale, lorsque le médecin autorise le début de la rééducation.",
    "it": "Dopo un intervento chirurgico, quando il medico consente di iniziare la riabilitazione.",
    "de": "Nach einer Operation, sobald der Arzt den Beginn der Rehabilitation erlaubt.",
    "es": "Después de una cirugía, cuando el médico autorice iniciar la rehabilitación."
  },
  "بعد جلطة دماغية أو إصابة أو كسر، وفق الخطة الطبية.": {
    "en": "After a stroke, injury, or fracture, according to the medical plan.",
    "fr": "Après un AVC, une blessure ou une fracture, conformément au plan médical.",
    "it": "Dopo un ictus, un infortunio o una frattura, secondo il piano medico.",
    "de": "Nach einem Schlaganfall, einer Verletzung oder einem Knochenbruch gemäß dem medizinischen Plan.",
    "es": "Después de un ictus, una lesión o una fractura, según el plan médico."
  },
  "عند تيبس المفاصل أو ضعف العضلات أو صعوبة أداء الأنشطة اليومية.": {
    "en": "When joints are stiff, muscles are weak, or daily activities are difficult.",
    "fr": "En cas de raideur articulaire, de faiblesse musculaire ou de difficulté à réaliser les activités quotidiennes.",
    "it": "In caso di rigidità articolare, debolezza muscolare o difficoltà nelle attività quotidiane.",
    "de": "Bei Gelenksteifigkeit, Muskelschwäche oder Schwierigkeiten bei alltäglichen Aktivitäten.",
    "es": "Cuando hay rigidez articular, debilidad muscular o dificultad para realizar actividades diarias."
  },
  "عند الحاجة إلى برنامج تمارين منزلي آمن ومناسب لقدرة المريض.": {
    "en": "When a safe home exercise programme suited to the patient’s ability is needed.",
    "fr": "Lorsqu’un programme d’exercices à domicile sûr et adapté aux capacités du patient est nécessaire.",
    "it": "Quando serve un programma di esercizi a domicilio sicuro e adeguato alle capacità del paziente.",
    "de": "Wenn ein sicheres häusliches Übungsprogramm benötigt wird, das den Fähigkeiten des Patienten entspricht.",
    "es": "Cuando se necesita un programa de ejercicios en casa seguro y adaptado a la capacidad del paciente."
  },
  "يجب إيقاف التمرين وطلب التقييم الطبي العاجل عند ألم الصدر أو ضيق النفس الشديد أو الإغماء أو الدوار الشديد أو ألم مفاجئ غير معتاد أو تدهور مفاجئ في الحالة. وفي الطوارئ اتصل بالإسعاف.": {
    "en": "Stop exercising and seek urgent medical assessment for chest pain, severe shortness of breath, fainting, severe dizziness, sudden unusual pain, or sudden deterioration. In an emergency, call emergency services.",
    "fr": "Arrêtez l’exercice et demandez une évaluation médicale urgente en cas de douleur thoracique, d’essoufflement important, de perte de connaissance, de vertiges sévères, de douleur soudaine inhabituelle ou d’aggravation soudaine. En cas d’urgence, appelez les secours.",
    "it": "Interrompi l’esercizio e richiedi una valutazione medica urgente in caso di dolore toracico, grave difficoltà respiratoria, svenimento, vertigini intense, dolore improvviso insolito o peggioramento improvviso. In caso di emergenza, chiama i soccorsi.",
    "de": "Beenden Sie die Übung und holen Sie umgehend medizinische Hilfe bei Brustschmerzen, starker Atemnot, Ohnmacht, starkem Schwindel, plötzlich auftretenden ungewöhnlichen Schmerzen oder einer plötzlichen Verschlechterung. Rufen Sie im Notfall den Rettungsdienst.",
    "es": "Interrumpa el ejercicio y solicite una evaluación médica urgente ante dolor torácico, dificultad respiratoria intensa, desmayo, mareo intenso, dolor repentino inusual o empeoramiento repentino. En caso de emergencia, llame a los servicios de emergencia."
  },
  "يحدد اختصاصي العلاج الفيزيائي الخطة بعد التقييم، ويجب الالتزام بقيود الطبيب بعد العمليات أو في الحالات القلبية والعصبية المعقدة.": {
    "en": "The physiotherapist determines the plan after assessment. Follow the physician’s restrictions after surgery and in complex cardiac or neurological conditions.",
    "fr": "Le physiothérapeute détermine le programme après évaluation. Respectez les restrictions du médecin après une intervention ou en cas d’affections cardiaques ou neurologiques complexes.",
    "it": "Il fisioterapista definisce il piano dopo la valutazione. Rispetta le limitazioni del medico dopo un intervento o in presenza di condizioni cardiache o neurologiche complesse.",
    "de": "Die Physiotherapeutin oder der Physiotherapeut legt den Plan nach der Untersuchung fest. Beachten Sie ärztliche Einschränkungen nach Operationen sowie bei komplexen Herz- oder neurologischen Erkrankungen.",
    "es": "El fisioterapeuta determina el plan tras la evaluación. Respete las restricciones médicas después de una cirugía o en afecciones cardíacas o neurológicas complejas."
  },
  "التواصل وطلب الخدمة": {
    "en": "Contact and request the service",
    "fr": "Contact et demande de service",
    "it": "Contatti e richiesta del servizio",
    "de": "Kontakt und Anfrage",
    "es": "Contacto y solicitud del servicio"
  },
  "للاستفسار عن الخدمة، يمكنك إرسال رسالة إلى فريق RAFIQ عبر واتساب. ستُفتح محادثة برسالة جاهزة لتوضيح نوع الخدمة المطلوبة.": {
    "en": "To ask about the service, you can message the RAFIQ team through WhatsApp. A conversation will open with a pre-filled message describing the service you are interested in.",
    "fr": "Pour vous renseigner sur le service, vous pouvez envoyer un message à l’équipe RAFIQ via WhatsApp. Une conversation s’ouvrira avec un message prérempli précisant le service souhaité.",
    "it": "Per chiedere informazioni sul servizio, puoi inviare un messaggio al team RAFIQ tramite WhatsApp. Si aprirà una conversazione con un messaggio precompilato che indica il servizio richiesto.",
    "de": "Bei Fragen zum Angebot können Sie das RAFIQ-Team über WhatsApp kontaktieren. Es öffnet sich ein Chat mit einer vorausgefüllten Nachricht zur gewünschten Leistung.",
    "es": "Para consultar sobre el servicio, puede enviar un mensaje al equipo de RAFIQ por WhatsApp. Se abrirá una conversación con un mensaje preparado que indica el servicio solicitado."
  },
  "اطلب الخدمة عبر واتساب": {
    "en": "Ask about the service on WhatsApp",
    "fr": "Demander le service via WhatsApp",
    "it": "Richiedi il servizio tramite WhatsApp",
    "de": "Leistung über WhatsApp anfragen",
    "es": "Solicitar el servicio por WhatsApp"
  },
  "يفتح الزر محادثة واتساب خارج الموقع، وليس نموذج طلب إلكترونياً داخل المنصة. اتفق على تفاصيل الخدمة مباشرة مع الجهة المقدمة لها.": {
    "en": "The button opens a WhatsApp conversation outside the website; it is not an online request form within the platform. Agree on service details directly with the provider.",
    "fr": "Le bouton ouvre une conversation WhatsApp en dehors du site ; il ne s’agit pas d’un formulaire de demande en ligne sur la plateforme. Convenez directement des détails du service avec le prestataire.",
    "it": "Il pulsante apre una conversazione WhatsApp al di fuori del sito; non è un modulo di richiesta online all’interno della piattaforma. Concorda direttamente i dettagli del servizio con il fornitore.",
    "de": "Die Schaltfläche öffnet einen WhatsApp-Chat außerhalb der Website und ist kein Online-Antragsformular innerhalb der Plattform. Vereinbaren Sie die Einzelheiten direkt mit dem Anbieter.",
    "es": "El botón abre una conversación de WhatsApp fuera del sitio; no es un formulario de solicitud en línea dentro de la plataforma. Acuerde los detalles directamente con el proveedor."
  },
  "المحتوى للتوعية ولا يغني عن استشارة الطبيب المختص.": {
    "en": "This content is for information only and does not replace consultation with a qualified physician.",
    "fr": "Ce contenu est fourni à titre informatif et ne remplace pas la consultation d’un médecin qualifié.",
    "it": "Questo contenuto è solo informativo e non sostituisce il consulto con un medico qualificato.",
    "de": "Dieser Inhalt dient ausschließlich der Information und ersetzt nicht die Beratung durch einen qualifizierten Arzt.",
    "es": "Este contenido es informativo y no sustituye la consulta con un médico cualificado."
  }
});


  // Shared CV service navigation label used by the home physiotherapy guide.
  Object.assign(extraTranslations, {
  "خدمات CV وCover Letters": {
    "en": "CV and Cover Letter services",
    "fr": "Services de CV et de lettre de motivation",
    "it": "Servizi CV e lettera di presentazione",
    "de": "Lebenslauf- und Anschreibendienste",
    "es": "Servicios de CV y carta de presentación"
  }
});


  // Dynamic partner application forms and writing assistant interface copy.
  Object.assign(extraTranslations, {
  "تسجيل مختبر طبي": {
    "en": "Medical laboratory registration",
    "fr": "Inscription d’un laboratoire médical",
    "it": "Registrazione di un laboratorio medico",
    "de": "Registrierung eines medizinischen Labors",
    "es": "Registro de laboratorio médico"
  },
  "تسجيل مركز أشعة وتصوير طبي": {
    "en": "Radiology and medical imaging centre registration",
    "fr": "Inscription d’un centre de radiologie et d’imagerie médicale",
    "it": "Registrazione di un centro di radiologia e diagnostica per immagini",
    "de": "Registrierung eines Radiologie- und Bildgebungszentrums",
    "es": "Registro de centro de radiología e imagen médica"
  },
  "تسجيل مركز علاج فيزيائي": {
    "en": "Physiotherapy centre registration",
    "fr": "Inscription d’un centre de physiothérapie",
    "it": "Registrazione di un centro di fisioterapia",
    "de": "Registrierung eines Physiotherapiezentrums",
    "es": "Registro de centro de fisioterapia"
  },
  "تسجيل جهة بيع وتأجير المعدات الطبية": {
    "en": "Medical equipment sales and rental provider registration",
    "fr": "Inscription d’un fournisseur de vente et de location de matériel médical",
    "it": "Registrazione di un fornitore di vendita e noleggio di attrezzature mediche",
    "de": "Registrierung eines Anbieters für Verkauf und Vermietung medizinischer Geräte",
    "es": "Registro de proveedor de venta y alquiler de equipos médicos"
  },
  "الفحوصات والتحاليل المخبرية": {
    "en": "Laboratory tests and analyses",
    "fr": "Analyses et examens de laboratoire",
    "it": "Esami e analisi di laboratorio",
    "de": "Laboruntersuchungen und Analysen",
    "es": "Pruebas y análisis de laboratorio"
  },
  "خدمات التصوير الطبي": {
    "en": "Medical imaging services",
    "fr": "Services d’imagerie médicale",
    "it": "Servizi di diagnostica per immagini",
    "de": "Medizinische Bildgebungsleistungen",
    "es": "Servicios de imagen médica"
  },
  "خدمات العلاج الفيزيائي والتأهيل": {
    "en": "Physiotherapy and rehabilitation services",
    "fr": "Services de physiothérapie et de rééducation",
    "it": "Servizi di fisioterapia e riabilitazione",
    "de": "Physiotherapie- und Rehabilitationsleistungen",
    "es": "Servicios de fisioterapia y rehabilitación"
  },
  "فئات المعدات الطبية": {
    "en": "Medical equipment categories",
    "fr": "Catégories de matériel médical",
    "it": "Categorie di attrezzature mediche",
    "de": "Kategorien medizinischer Geräte",
    "es": "Categorías de equipos médicos"
  },
  "اكتب أنواع التحاليل المتاحة، مثل الدم والكيمياء والهرمونات والفيتامينات والفحوصات المتخصصة، واذكر خدمات سحب العينات إن كانت متوفرة.": {
    "en": "List the available tests, such as blood, chemistry, hormone, vitamin, and specialized tests. Include sample collection services if available.",
    "fr": "Indiquez les examens disponibles, notamment les analyses sanguines, biochimiques, hormonales, vitaminiques et spécialisées. Mentionnez le prélèvement d’échantillons s’il est proposé.",
    "it": "Elenca gli esami disponibili, come analisi del sangue, biochimiche, ormonali, vitaminiche e specialistiche. Indica anche l’eventuale servizio di prelievo dei campioni.",
    "de": "Nennen Sie verfügbare Untersuchungen, z. B. Blut-, klinisch-chemische, Hormon-, Vitamin- und Spezialuntersuchungen. Geben Sie gegebenenfalls auch die Probenentnahme an.",
    "es": "Enumere las pruebas disponibles, como análisis de sangre, bioquímicos, hormonales, vitamínicos y especializados. Incluya el servicio de toma de muestras si está disponible."
  },
  "اذكر أجهزة وتقنيات التحليل، الفحوصات المتخصصة، آلية استلام النتائج، وخدمات سحب العينات أو الفروع إن وجدت. لا تذكر أي بيانات مرضى.": {
    "en": "Describe laboratory equipment and technologies, specialized tests, how results are received, and any sample collection services or branches. Do not include patient information.",
    "fr": "Décrivez les équipements et techniques d’analyse, les examens spécialisés, les modalités de réception des résultats ainsi que les services de prélèvement ou les antennes éventuels. N’incluez aucune donnée de patient.",
    "it": "Descrivi apparecchiature e tecniche di analisi, esami specialistici, modalità di ricezione dei risultati ed eventuali servizi di prelievo o filiali. Non inserire dati dei pazienti.",
    "de": "Beschreiben Sie Analysegeräte und -technologien, Spezialuntersuchungen, den Erhalt der Ergebnisse sowie gegebenenfalls Probenentnahmedienste oder Zweigstellen. Keine Patientendaten angeben.",
    "es": "Describa los equipos y técnicas de análisis, las pruebas especializadas, cómo se reciben los resultados y los servicios de toma de muestras o sucursales, si existen. No incluya datos de pacientes."
  },
  "اكتب أنواع التصوير المتوفرة مثل الأشعة السينية والسونار والطبقي المحوري والرنين المغناطيسي وتصوير الثدي، بحسب تجهيزات المركز.": {
    "en": "List available imaging services, such as X-ray, ultrasound, CT, MRI, and mammography, according to the centre’s equipment.",
    "fr": "Indiquez les examens d’imagerie disponibles, tels que la radiographie, l’échographie, le scanner, l’IRM et la mammographie, selon l’équipement du centre.",
    "it": "Elenca i servizi di diagnostica per immagini disponibili, come radiografia, ecografia, TC, risonanza magnetica e mammografia, in base alle attrezzature del centro.",
    "de": "Nennen Sie verfügbare Bildgebungsverfahren wie Röntgen, Ultraschall, CT, MRT und Mammographie entsprechend der Ausstattung des Zentrums.",
    "es": "Enumere los servicios de imagen disponibles, como radiografía, ecografía, TC, resonancia magnética y mamografía, según el equipamiento del centro."
  },
  "اذكر أنواع أجهزة التصوير المتوفرة، التقارير الطبية، التصوير الرقمي، خدمات التصوير المتنقل إن وجدت، ومناطق التغطية. لا تذكر بيانات مرضى أو مواعيد مؤكدة.": {
    "en": "Describe available imaging equipment, medical reports, digital imaging, any mobile imaging services, and service areas. Do not include patient information or confirmed appointments.",
    "fr": "Décrivez les équipements d’imagerie disponibles, les rapports médicaux, l’imagerie numérique, les éventuels services mobiles et les zones desservies. N’incluez aucune donnée de patient ni rendez-vous confirmé.",
    "it": "Descrivi le apparecchiature di imaging disponibili, i referti medici, l’imaging digitale, eventuali servizi mobili e le aree servite. Non inserire dati dei pazienti o appuntamenti confermati.",
    "de": "Beschreiben Sie verfügbare Bildgebungsgeräte, medizinische Befunde, digitale Bildgebung, gegebenenfalls mobile Bildgebungsdienste und Versorgungsgebiete. Keine Patientendaten oder bestätigten Termine angeben.",
    "es": "Describa los equipos de imagen disponibles, informes médicos, imagen digital, servicios móviles si existen y zonas de cobertura. No incluya datos de pacientes ni citas confirmadas."
  },
  "اكتب مجالات العلاج والتأهيل المتوفرة مثل العظام والأعصاب وإصابات الرياضة وتأهيل ما بعد العمليات وعلاج الأطفال، بحسب اختصاص المركز.": {
    "en": "List available treatment and rehabilitation areas, such as orthopaedics, neurology, sports injuries, post-operative rehabilitation, and paediatric care, according to the centre’s specialties.",
    "fr": "Indiquez les domaines de traitement et de rééducation proposés, tels que l’orthopédie, la neurologie, les blessures sportives, la rééducation postopératoire et la prise en charge pédiatrique, selon les spécialités du centre.",
    "it": "Elenca le aree di trattamento e riabilitazione disponibili, come ortopedia, neurologia, infortuni sportivi, riabilitazione post-operatoria e assistenza pediatrica, secondo le specialità del centro.",
    "de": "Nennen Sie angebotene Behandlungs- und Rehabilitationsbereiche wie Orthopädie, Neurologie, Sportverletzungen, Rehabilitation nach Operationen und Kindertherapie entsprechend den Fachgebieten des Zentrums.",
    "es": "Enumere las áreas de tratamiento y rehabilitación disponibles, como ortopedia, neurología, lesiones deportivas, rehabilitación posoperatoria y atención pediátrica, según las especialidades del centro."
  },
  "اذكر الاختصاصات المهنية، أنواع جلسات التأهيل، التجهيزات العلاجية، خدمات العلاج المنزلي إن وجدت، والفئات العمرية التي يخدمها المركز. لا تذكر بيانات مرضى.": {
    "en": "Describe professional specialties, rehabilitation session types, therapeutic equipment, any home-treatment services, and the age groups served. Do not include patient information.",
    "fr": "Décrivez les spécialités professionnelles, les types de séances de rééducation, les équipements thérapeutiques, les éventuels soins à domicile et les tranches d’âge prises en charge. N’incluez aucune donnée de patient.",
    "it": "Descrivi le specializzazioni professionali, i tipi di sedute riabilitative, le attrezzature terapeutiche, gli eventuali servizi domiciliari e le fasce d’età assistite. Non inserire dati dei pazienti.",
    "de": "Beschreiben Sie Fachgebiete, Arten von Rehabilitationseinheiten, Therapieausstattung, gegebenenfalls Hausbesuche und die betreuten Altersgruppen. Keine Patientendaten angeben.",
    "es": "Describa las especialidades profesionales, los tipos de sesiones de rehabilitación, el equipamiento terapéutico, los servicios a domicilio si existen y los grupos de edad atendidos. No incluya datos de pacientes."
  },
  "اكتب فئات المنتجات مع توضيح ما إذا كانت للبيع أو التأجير، مثل الكراسي المتحركة والأسرة الطبية وأجهزة الأكسجين وأجهزة المراقبة ومستلزمات الرعاية.": {
    "en": "List product categories and indicate whether each is for sale or rental, such as wheelchairs, medical beds, oxygen devices, monitoring equipment, and care supplies.",
    "fr": "Indiquez les catégories de produits et précisez s’ils sont vendus ou loués : fauteuils roulants, lits médicalisés, appareils à oxygène, dispositifs de surveillance et fournitures de soins.",
    "it": "Elenca le categorie di prodotti specificando se sono in vendita o a noleggio, come carrozzine, letti medicali, dispositivi per l’ossigeno, apparecchi di monitoraggio e forniture per l’assistenza.",
    "de": "Nennen Sie Produktkategorien und geben Sie an, ob sie verkauft oder vermietet werden, z. B. Rollstühle, Pflegebetten, Sauerstoffgeräte, Überwachungsgeräte und Pflegebedarf.",
    "es": "Enumere las categorías de productos e indique si son para venta o alquiler, como sillas de ruedas, camas médicas, dispositivos de oxígeno, equipos de monitorización y suministros de atención."
  },
  "اذكر العلامات التجارية والموديلات والفئات المتاحة للبيع أو التأجير، وخدمات التوصيل والتركيب والصيانة والضمان ومناطق التغطية. لا تضع أسعاراً نهائية أو عروضاً منشورة هنا.": {
    "en": "List brands, models, and categories available for sale or rental, plus delivery, installation, maintenance, warranty, and service areas. Do not enter final prices or published offers here.",
    "fr": "Indiquez les marques, modèles et catégories disponibles à la vente ou à la location, ainsi que les services de livraison, d’installation, d’entretien, les garanties et les zones desservies. N’indiquez pas ici de prix définitifs ni d’offres publiées.",
    "it": "Elenca marchi, modelli e categorie disponibili per la vendita o il noleggio, oltre a consegna, installazione, manutenzione, garanzia e aree servite. Non inserire qui prezzi definitivi o offerte pubblicate.",
    "de": "Nennen Sie Marken, Modelle und Kategorien zum Verkauf oder zur Miete sowie Liefer-, Installations-, Wartungs- und Garantieleistungen und Versorgungsgebiete. Hier keine endgültigen Preise oder veröffentlichten Angebote eintragen.",
    "es": "Indique marcas, modelos y categorías disponibles para venta o alquiler, además de entrega, instalación, mantenimiento, garantía y zonas de cobertura. No incluya aquí precios finales ni ofertas publicadas."
  },
  "عكار": {
    "en": "Akkar",
    "fr": "Akkar",
    "it": "Akkar",
    "de": "Akkar",
    "es": "Akkar"
  },
  "طرابلس": {
    "en": "Tripoli",
    "fr": "Tripoli",
    "it": "Tripoli",
    "de": "Tripoli",
    "es": "Trípoli"
  },
  "المنية": {
    "en": "Minieh",
    "fr": "Minieh",
    "it": "Minieh",
    "de": "Minieh",
    "es": "Minieh"
  },
  "الضنية": {
    "en": "Dinniyeh",
    "fr": "Dinniyeh",
    "it": "Dinniyeh",
    "de": "Dinniyeh",
    "es": "Dinniyeh"
  },
  "زغرتا": {
    "en": "Zgharta",
    "fr": "Zgharta",
    "it": "Zgharta",
    "de": "Zgharta",
    "es": "Zgharta"
  },
  "إهدن": {
    "en": "Ehden",
    "fr": "Ehden",
    "it": "Ehden",
    "de": "Ehden",
    "es": "Ehden"
  },
  "الكورة": {
    "en": "Koura",
    "fr": "Koura",
    "it": "Koura",
    "de": "Koura",
    "es": "Koura"
  },
  "بشري": {
    "en": "Bsharri",
    "fr": "Bcharré",
    "it": "Bsharri",
    "de": "Bsharri",
    "es": "Bsharri"
  },
  "مجدليا": {
    "en": "Majdalaya",
    "fr": "Majdalaya",
    "it": "Majdalaya",
    "de": "Majdalaya",
    "es": "Majdalaya"
  },
  "أبي سمراء": {
    "en": "Abi Samra",
    "fr": "Abi Samra",
    "it": "Abi Samra",
    "de": "Abi Samra",
    "es": "Abi Samra"
  },
  "بيروت": {
    "en": "Beirut",
    "fr": "Beyrouth",
    "it": "Beirut",
    "de": "Beirut",
    "es": "Beirut"
  },
  "جبل لبنان": {
    "en": "Mount Lebanon",
    "fr": "Mont-Liban",
    "it": "Monte Libano",
    "de": "Libanonberg",
    "es": "Monte Líbano"
  },
  "كسروان": {
    "en": "Keserwan",
    "fr": "Kesrouan",
    "it": "Keserwan",
    "de": "Keserwan",
    "es": "Keserwan"
  },
  "جبيل": {
    "en": "Jbeil",
    "fr": "Jbeil",
    "it": "Jbeil",
    "de": "Byblos / Jbeil",
    "es": "Jbeil"
  },
  "البقاع": {
    "en": "Beqaa",
    "fr": "Békaa",
    "it": "Beqaa",
    "de": "Bekaa",
    "es": "Becá"
  },
  "بعلبك الهرمل": {
    "en": "Baalbek-Hermel",
    "fr": "Baalbek-Hermel",
    "it": "Baalbek-Hermel",
    "de": "Baalbek-Hermel",
    "es": "Baalbek-Hermel"
  },
  "الجنوب": {
    "en": "South Lebanon",
    "fr": "Sud-Liban",
    "it": "Libano meridionale",
    "de": "Südlibanon",
    "es": "Líbano meridional"
  },
  "النبطية": {
    "en": "Nabatieh",
    "fr": "Nabatiyé",
    "it": "Nabatieh",
    "de": "Nabatieh",
    "es": "Nabatieh"
  },
  "منطقة أخرى": {
    "en": "Other area",
    "fr": "Autre région",
    "it": "Altra zona",
    "de": "Anderes Gebiet",
    "es": "Otra zona"
  },
  "هذا نموذج طلب إدراج وتعاقد للمؤسسات والجهات الصحية فقط. إرسال الطلب لا يعني قبول المركز أو نشره؛ تراجع إدارة RAFIQ المعلومات وتتواصل مع الجهة لاستكمال التحقق والعقد.": {
    "en": "This is a listing and agreement application form for healthcare institutions and providers only. Submitting the form does not mean the centre has been accepted or published; RAFIQ management reviews the information and contacts the provider to complete verification and the agreement.",
    "fr": "Ce formulaire de demande d’inscription et de convention est réservé aux établissements et prestataires de santé. L’envoi du formulaire ne signifie pas que le centre est accepté ou publié ; l’administration de RAFIQ examine les informations et contacte le prestataire pour finaliser la vérification et la convention.",
    "it": "Questo modulo di richiesta di inserimento e accordo è riservato a istituzioni e fornitori sanitari. L’invio non significa che il centro sia stato accettato o pubblicato; la direzione RAFIQ esamina i dati e contatta il fornitore per completare la verifica e l’accordo.",
    "de": "Dieses Antragsformular für Eintragung und Vereinbarung ist ausschließlich für Gesundheitseinrichtungen und -anbieter bestimmt. Das Absenden bedeutet nicht, dass das Zentrum angenommen oder veröffentlicht wurde; die RAFIQ-Verwaltung prüft die Angaben und kontaktiert den Anbieter, um Verifizierung und Vereinbarung abzuschließen.",
    "es": "Este formulario de solicitud de inclusión y acuerdo está destinado únicamente a instituciones y proveedores sanitarios. Enviar la solicitud no significa que el centro haya sido aceptado o publicado; la administración de RAFIQ revisa los datos y contacta con el proveedor para completar la verificación y el acuerdo."
  },
  "بيانات المركز": {
    "en": "Centre information",
    "fr": "Informations sur le centre",
    "it": "Dati del centro",
    "de": "Angaben zum Zentrum",
    "es": "Datos del centro"
  },
  "الاسم الرسمي للمختبر / المركز / المؤسسة *": {
    "en": "Official laboratory / centre / institution name *",
    "fr": "Nom officiel du laboratoire / centre / établissement *",
    "it": "Nome ufficiale del laboratorio / centro / istituzione *",
    "de": "Offizieller Name des Labors / Zentrums / der Einrichtung *",
    "es": "Nombre oficial del laboratorio / centro / institución *"
  },
  "الاسم كما يظهر في السجل أو الترخيص": {
    "en": "Name as shown on the registry or licence",
    "fr": "Nom tel qu’il apparaît au registre ou sur la licence",
    "it": "Nome come riportato nel registro o nella licenza",
    "de": "Name wie im Register oder in der Lizenz angegeben",
    "es": "Nombre tal como aparece en el registro o la licencia"
  },
  "رقم الترخيص أو السجل التجاري": {
    "en": "Licence or commercial registration number",
    "fr": "Numéro de licence ou d’immatriculation commerciale",
    "it": "Numero di licenza o registrazione commerciale",
    "de": "Lizenz- oder Handelsregisternummer",
    "es": "Número de licencia o registro mercantil"
  },
  "رقم الترخيص أو السجل إن وجد": {
    "en": "Licence or registration number, if available",
    "fr": "Numéro de licence ou d’immatriculation, le cas échéant",
    "it": "Numero di licenza o registrazione, se disponibile",
    "de": "Lizenz- oder Registrierungsnummer, falls vorhanden",
    "es": "Número de licencia o registro, si existe"
  },
  "المحافظة / المنطقة *": {
    "en": "Governorate / area *",
    "fr": "Gouvernorat / région *",
    "it": "Governatorato / zona *",
    "de": "Gouvernement / Gebiet *",
    "es": "Gobernación / zona *"
  },
  "اختر المنطقة": {
    "en": "Select an area",
    "fr": "Sélectionnez une région",
    "it": "Seleziona una zona",
    "de": "Gebiet auswählen",
    "es": "Seleccione una zona"
  },
  "العنوان التفصيلي *": {
    "en": "Full address *",
    "fr": "Adresse complète *",
    "it": "Indirizzo completo *",
    "de": "Vollständige Adresse *",
    "es": "Dirección completa *"
  },
  "البلدة، الشارع، المبنى، الطابق": {
    "en": "Town, street, building, floor",
    "fr": "Localité, rue, bâtiment, étage",
    "it": "Località, via, edificio, piano",
    "de": "Ort, Straße, Gebäude, Etage",
    "es": "Localidad, calle, edificio, planta"
  },
  "رقم هاتف المؤسسة المنشور *": {
    "en": "Published institution phone number *",
    "fr": "Numéro de téléphone public de l’établissement *",
    "it": "Numero di telefono pubblico dell’istituzione *",
    "de": "Veröffentlichte Telefonnummer der Einrichtung *",
    "es": "Teléfono público de la institución *"
  },
  "واتساب المؤسسة (اختياري)": {
    "en": "Institution WhatsApp (optional)",
    "fr": "WhatsApp de l’établissement (facultatif)",
    "it": "WhatsApp dell’istituzione (facoltativo)",
    "de": "WhatsApp der Einrichtung (optional)",
    "es": "WhatsApp de la institución (opcional)"
  },
  "بيانات إضافية ومسؤول التواصل": {
    "en": "Additional information and contact person",
    "fr": "Informations complémentaires et personne de contact",
    "it": "Informazioni aggiuntive e referente",
    "de": "Zusätzliche Angaben und Kontaktperson",
    "es": "Información adicional y persona de contacto"
  },
  "الموقع الإلكتروني (اختياري)": {
    "en": "Website (optional)",
    "fr": "Site web (facultatif)",
    "it": "Sito web (facoltativo)",
    "de": "Website (optional)",
    "es": "Sitio web (opcional)"
  },
  "اسم الشخص المخوّل بالتواصل *": {
    "en": "Name of authorized contact person *",
    "fr": "Nom de la personne autorisée à être contactée *",
    "it": "Nome della persona autorizzata al contatto *",
    "de": "Name der autorisierten Kontaktperson *",
    "es": "Nombre de la persona autorizada de contacto *"
  },
  "البريد الإلكتروني للشخص المسؤول *": {
    "en": "Responsible person’s email address *",
    "fr": "Adresse e-mail de la personne responsable *",
    "it": "Indirizzo e-mail della persona responsabile *",
    "de": "E-Mail-Adresse der verantwortlichen Person *",
    "es": "Correo electrónico de la persona responsable *"
  },
  "رقم هاتف الشخص المسؤول *": {
    "en": "Responsible person’s phone number *",
    "fr": "Numéro de téléphone de la personne responsable *",
    "it": "Numero di telefono della persona responsabile *",
    "de": "Telefonnummer der verantwortlichen Person *",
    "es": "Teléfono de la persona responsable *"
  },
  "البريد الذي سيُستخدم لحساب موظف المؤسسة لاحقاً *": {
    "en": "Email to be used for the institution staff account later *",
    "fr": "Adresse e-mail qui sera utilisée ultérieurement pour le compte du personnel de l’établissement *",
    "it": "E-mail che verrà utilizzata in seguito per l’account del personale dell’istituzione *",
    "de": "E-Mail-Adresse für das spätere Mitarbeiterkonto der Einrichtung *",
    "es": "Correo electrónico que se utilizará posteriormente para la cuenta del personal de la institución *"
  },
  "اسم مسؤول الفواتير (اختياري)": {
    "en": "Billing contact name (optional)",
    "fr": "Nom du contact facturation (facultatif)",
    "it": "Nome del referente fatturazione (facoltativo)",
    "de": "Name der Rechnungsansprechperson (optional)",
    "es": "Nombre del contacto de facturación (opcional)"
  },
  "بريد الفواتير (اختياري)": {
    "en": "Billing email (optional)",
    "fr": "E-mail de facturation (facultatif)",
    "it": "E-mail per la fatturazione (facoltativa)",
    "de": "Rechnungs-E-Mail (optional)",
    "es": "Correo de facturación (opcional)"
  },
  "واتساب الفواتير (اختياري)": {
    "en": "Billing WhatsApp (optional)",
    "fr": "WhatsApp de facturation (facultatif)",
    "it": "WhatsApp per la fatturazione (facoltativo)",
    "de": "WhatsApp für Rechnungen (optional)",
    "es": "WhatsApp de facturación (opcional)"
  },
  "فروع المؤسسة (اختياري)": {
    "en": "Institution branches (optional)",
    "fr": "Succursales de l’établissement (facultatif)",
    "it": "Filiali dell’istituzione (facoltativo)",
    "de": "Niederlassungen der Einrichtung (optional)",
    "es": "Sucursales de la institución (opcional)"
  },
  "اسم المنطقة أو عنوان كل فرع في سطر مستقل": {
    "en": "Enter the area name or address of each branch on a separate line",
    "fr": "Indiquez le nom de la région ou l’adresse de chaque antenne sur une ligne distincte",
    "it": "Inserisci il nome della zona o l’indirizzo di ogni filiale su una riga separata",
    "de": "Geben Sie Gebiet oder Adresse jeder Niederlassung in einer eigenen Zeile an",
    "es": "Indique el nombre de la zona o la dirección de cada sucursal en una línea separada"
  },
  " — تفاصيل إضافية": {
    "en": " — Additional details",
    "fr": " — Détails supplémentaires",
    "it": " — Dettagli aggiuntivi",
    "de": " — Weitere Angaben",
    "es": " — Detalles adicionales"
  },
  "مقترح نسب الخصم": {
    "en": "Proposed discount rates",
    "fr": "Taux de remise proposés",
    "it": "Percentuali di sconto proposte",
    "de": "Vorgeschlagene Rabattsätze",
    "es": "Porcentajes de descuento propuestos"
  },
  "أدخل النسب المقترحة من المؤسسة. تبقى هذه النسب قيد مراجعة واعتماد إدارة RAFIQ، ولا تصبح عرضاً منشوراً بمجرد إرسال الطلب.": {
    "en": "Enter the rates proposed by the institution. They remain subject to review and approval by RAFIQ management and do not become a published offer merely by submitting this form.",
    "fr": "Saisissez les taux proposés par l’établissement. Ils restent soumis à l’examen et à l’approbation de l’administration de RAFIQ et ne constituent pas une offre publiée du seul fait de l’envoi du formulaire.",
    "it": "Inserisci le percentuali proposte dall’istituzione. Restano soggette alla verifica e all’approvazione della direzione RAFIQ e non diventano un’offerta pubblicata con il solo invio del modulo.",
    "de": "Geben Sie die von der Einrichtung vorgeschlagenen Sätze ein. Sie müssen von der RAFIQ-Verwaltung geprüft und genehmigt werden und gelten nicht allein durch das Absenden des Formulars als veröffentlichtes Angebot.",
    "es": "Introduzca los porcentajes propuestos por la institución. Quedan sujetos a revisión y aprobación de la administración de RAFIQ y no se convierten en una oferta publicada por el simple envío del formulario."
  },
  "نسبة الخصم التي يقدمها المركز ضمن اتفاق RAFIQ (%)": {
    "en": "Discount rate offered by the centre under the RAFIQ agreement (%)",
    "fr": "Taux de remise proposé par le centre dans le cadre de l’accord RAFIQ (%)",
    "it": "Percentuale di sconto offerta dal centro nell’ambito dell’accordo RAFIQ (%)",
    "de": "Vom Zentrum im Rahmen der RAFIQ-Vereinbarung angebotener Rabatt (%)",
    "es": "Porcentaje de descuento ofrecido por el centro según el acuerdo RAFIQ (%)"
  },
  "نسبة الخصم المقترحة للمريض من خلال RAFIQ (%)": {
    "en": "Proposed patient discount through RAFIQ (%)",
    "fr": "Taux de remise proposé au patient via RAFIQ (%)",
    "it": "Percentuale di sconto proposta al paziente tramite RAFIQ (%)",
    "de": "Vorgeschlagener Patientenrabatt über RAFIQ (%)",
    "es": "Porcentaje de descuento propuesto al paciente a través de RAFIQ (%)"
  },
  "نبذة عن المؤسسة وملاحظات للإدارة (اختياري)": {
    "en": "Institution overview and notes for management (optional)",
    "fr": "Présentation de l’établissement et notes à l’administration (facultatif)",
    "it": "Profilo dell’istituzione e note per la direzione (facoltativo)",
    "de": "Kurzbeschreibung der Einrichtung und Hinweise an die Verwaltung (optional)",
    "es": "Descripción de la institución y notas para la administración (opcional)"
  },
  "نبذة مختصرة عن المؤسسة وخبرتها ونطاق عملها": {
    "en": "Brief overview of the institution, its experience, and scope of work",
    "fr": "Brève présentation de l’établissement, de son expérience et de son domaine d’activité",
    "it": "Breve descrizione dell’istituzione, della sua esperienza e del suo ambito operativo",
    "de": "Kurze Beschreibung der Einrichtung, ihrer Erfahrung und ihres Tätigkeitsbereichs",
    "es": "Breve descripción de la institución, su experiencia y ámbito de actividad"
  },
  "ملاحظات إضافية (اختياري)": {
    "en": "Additional notes (optional)",
    "fr": "Notes supplémentaires (facultatif)",
    "it": "Note aggiuntive (facoltativo)",
    "de": "Zusätzliche Hinweise (optional)",
    "es": "Notas adicionales (opcional)"
  },
  "أي معلومات تساعد الإدارة على مراجعة الطلب": {
    "en": "Any information that helps management review the application",
    "fr": "Toute information aidant l’administration à examiner la demande",
    "it": "Qualsiasi informazione utile alla direzione per esaminare la richiesta",
    "de": "Alle Informationen, die der Verwaltung bei der Prüfung des Antrags helfen",
    "es": "Cualquier información que ayude a la administración a revisar la solicitud"
  },
  "اترك هذا الحقل فارغاً": {
    "en": "Leave this field empty",
    "fr": "Laissez ce champ vide",
    "it": "Lascia vuoto questo campo",
    "de": "Dieses Feld leer lassen",
    "es": "Deje este campo vacío"
  },
  "أقرّ بأن المعلومات المقدمة صحيحة، وأن RAFIQ يحق لها مراجعتها والتواصل معي، وأفهم أن الإدراج والنشر لا يتمان إلا بعد التحقق وموافقة الإدارة وتوقيع الاتفاق المناسب. *": {
    "en": "I confirm that the information provided is accurate, that RAFIQ may review it and contact me, and that listing and publication take place only after verification, management approval, and signature of the appropriate agreement. *",
    "fr": "Je confirme que les informations fournies sont exactes, que RAFIQ peut les examiner et me contacter, et que l’inscription et la publication n’interviennent qu’après vérification, approbation de l’administration et signature de l’accord approprié. *",
    "it": "Dichiaro che le informazioni fornite sono corrette, che RAFIQ può verificarle e contattarmi e che l’inserimento e la pubblicazione avverranno solo dopo la verifica, l’approvazione della direzione e la firma dell’accordo appropriato. *",
    "de": "Ich bestätige die Richtigkeit der Angaben, erkläre mich mit deren Prüfung und einer Kontaktaufnahme durch RAFIQ einverstanden und verstehe, dass Eintragung und Veröffentlichung erst nach Verifizierung, Freigabe durch die Verwaltung und Unterzeichnung der entsprechenden Vereinbarung erfolgen. *",
    "es": "Declaro que la información proporcionada es correcta, que RAFIQ puede revisarla y ponerse en contacto conmigo, y que la inclusión y publicación solo se realizarán tras la verificación, aprobación de la administración y firma del acuerdo correspondiente. *"
  },
  "إرسال طلب تسجيل المؤسسة إلى RAFIQ": {
    "en": "Submit institution registration request to RAFIQ",
    "fr": "Envoyer la demande d’inscription de l’établissement à RAFIQ",
    "it": "Invia la richiesta di registrazione dell’istituzione a RAFIQ",
    "de": "Registrierungsantrag der Einrichtung an RAFIQ senden",
    "es": "Enviar solicitud de registro de la institución a RAFIQ"
  },
  "تنبيه: لا ترفق أو تكتب أي معلومات تخص المرضى أو نتائج الفحوصات. يمكن للإدارة طلب مستندات الترخيص والسجل التجاري والعقود عبر قناة آمنة بعد استلام الطلب.": {
    "en": "Notice: Do not attach or enter any patient information or test results. Management may request licences, commercial registration documents, and agreements through a secure channel after receiving the application.",
    "fr": "Avis : ne joignez et ne saisissez aucune information concernant les patients ni aucun résultat d’examen. L’administration peut demander les licences, documents d’immatriculation commerciale et contrats par un canal sécurisé après réception de la demande.",
    "it": "Avviso: non allegare né inserire informazioni sui pazienti o risultati di esami. Dopo aver ricevuto la richiesta, la direzione potrà chiedere licenze, documenti di registrazione commerciale e accordi tramite un canale sicuro.",
    "de": "Hinweis: Fügen Sie keine Patienteninformationen oder Untersuchungsergebnisse bei und geben Sie diese auch nicht ein. Die Verwaltung kann nach Eingang des Antrags Lizenzen, Handelsregisterunterlagen und Vereinbarungen über einen sicheren Kanal anfordern.",
    "es": "Aviso: no adjunte ni introduzca información de pacientes ni resultados de pruebas. Tras recibir la solicitud, la administración podrá pedir licencias, documentos de registro mercantil y acuerdos a través de un canal seguro."
  },
  "جارٍ إرسال الطلب…": {
    "en": "Submitting the application…",
    "fr": "Envoi de la demande…",
    "it": "Invio della richiesta…",
    "de": "Antrag wird gesendet …",
    "es": "Enviando la solicitud…"
  },
  "تم استلام الطلب.": {
    "en": "Application received.",
    "fr": "Demande reçue.",
    "it": "Richiesta ricevuta.",
    "de": "Antrag eingegangen.",
    "es": "Solicitud recibida."
  },
  "تم إرسال طلبك بنجاح. رقم المتابعة: ": {
    "en": "Your application was submitted successfully. Tracking number: ",
    "fr": "Votre demande a été envoyée avec succès. Numéro de suivi : ",
    "it": "La richiesta è stata inviata correttamente. Numero di riferimento: ",
    "de": "Ihr Antrag wurde erfolgreich übermittelt. Nachverfolgungsnummer: ",
    "es": "Su solicitud se ha enviado correctamente. Número de seguimiento: "
  },
  ". ستراجع الإدارة البيانات وتتواصل مع الشخص المسؤول.": {
    "en": ". Management will review the information and contact the responsible person.",
    "fr": ". L’administration examinera les informations et contactera la personne responsable.",
    "it": ". La direzione esaminerà i dati e contatterà la persona responsabile.",
    "de": ". Die Verwaltung prüft die Angaben und kontaktiert die verantwortliche Person.",
    "es": ". La administración revisará los datos y se pondrá en contacto con la persona responsable."
  },
  "تم استلام طلب حديث باستخدام بيانات التواصل نفسها. يرجى الانتظار أو التواصل مع الإدارة.": {
    "en": "A recent application using the same contact details has already been received. Please wait or contact management.",
    "fr": "Une demande récente utilisant les mêmes coordonnées a déjà été reçue. Veuillez patienter ou contacter l’administration.",
    "it": "È già stata ricevuta una richiesta recente con gli stessi recapiti. Attendi o contatta la direzione.",
    "de": "Ein kürzlich eingereichter Antrag mit denselben Kontaktdaten ist bereits eingegangen. Bitte warten Sie oder wenden Sie sich an die Verwaltung.",
    "es": "Ya se ha recibido una solicitud reciente con los mismos datos de contacto. Espere o póngase en contacto con la administración."
  },
  "تحقق من صحة عناوين البريد الإلكتروني.": {
    "en": "Check that the email addresses are valid.",
    "fr": "Vérifiez que les adresses e-mail sont valides.",
    "it": "Verifica che gli indirizzi e-mail siano validi.",
    "de": "Überprüfen Sie die Gültigkeit der E-Mail-Adressen.",
    "es": "Compruebe que las direcciones de correo electrónico sean válidas."
  },
  "يرجى تعبئة الحقول الإلزامية والموافقة على الإقرار.": {
    "en": "Please complete the required fields and accept the declaration.",
    "fr": "Veuillez remplir les champs obligatoires et accepter la déclaration.",
    "it": "Compila i campi obbligatori e accetta la dichiarazione.",
    "de": "Bitte füllen Sie die Pflichtfelder aus und stimmen Sie der Erklärung zu.",
    "es": "Complete los campos obligatorios y acepte la declaración."
  },
  "تعذر إرسال الطلب حالياً. حاول مجدداً لاحقاً أو تواصل مع إدارة RAFIQ.": {
    "en": "The application could not be submitted right now. Please try again later or contact RAFIQ management.",
    "fr": "La demande n’a pas pu être envoyée pour le moment. Veuillez réessayer plus tard ou contacter l’administration de RAFIQ.",
    "it": "Al momento non è stato possibile inviare la richiesta. Riprova più tardi o contatta la direzione RAFIQ.",
    "de": "Der Antrag konnte derzeit nicht gesendet werden. Bitte versuchen Sie es später erneut oder wenden Sie sich an die RAFIQ-Verwaltung.",
    "es": "No se pudo enviar la solicitud en este momento. Inténtelo de nuevo más tarde o contacte con la administración de RAFIQ."
  },
  "✍️ مساعد الصياغة العربية للمنتسبين": {
    "en": "✍️ Arabic writing assistant for applicants",
    "fr": "✍️ Assistant de rédaction arabe pour les candidats",
    "it": "✍️ Assistente di scrittura in arabo per i richiedenti",
    "de": "✍️ Arabischer Schreibassistent für Antragsteller",
    "es": "✍️ Asistente de redacción en árabe para solicitantes"
  },
  "يساعدك على ترتيب المعلومات التي أدخلتها وصياغتها بصورة أوضح. يعمل داخل هذه الصفحة فقط؛ لا يرسل بيانات المؤسسة إلى خدمة خارجية ولا يتحقق من الترخيص أو الاعتماد.": {
    "en": "It helps organize the information you entered and present it more clearly. It works only on this page; it does not send institution data to an external service or verify licences or approval.",
    "fr": "Il vous aide à organiser les informations saisies et à les formuler plus clairement. Il fonctionne uniquement sur cette page ; il n’envoie pas les données de l’établissement à un service externe et ne vérifie ni les licences ni l’agrément.",
    "it": "Aiuta a organizzare le informazioni inserite e a formularle più chiaramente. Funziona solo in questa pagina; non invia i dati dell’istituzione a servizi esterni e non verifica licenze o approvazioni.",
    "de": "Er hilft dabei, eingegebene Informationen zu ordnen und klarer zu formulieren. Er arbeitet ausschließlich auf dieser Seite, sendet keine Einrichtungsdaten an externe Dienste und prüft weder Lizenzen noch Freigaben.",
    "es": "Ayuda a organizar la información introducida y expresarla con mayor claridad. Funciona solo en esta página; no envía datos de la institución a servicios externos ni verifica licencias o aprobaciones."
  },
  "ما النص الذي تريد تجهيزه؟": {
    "en": "Which text would you like to prepare?",
    "fr": "Quel texte souhaitez-vous préparer ?",
    "it": "Quale testo desideri preparare?",
    "de": "Welchen Text möchten Sie vorbereiten?",
    "es": "¿Qué texto desea preparar?"
  },
  "نبذة تعريفية عن المؤسسة": {
    "en": "Institution overview",
    "fr": "Présentation de l’établissement",
    "it": "Presentazione dell’istituzione",
    "de": "Kurzbeschreibung der Einrichtung",
    "es": "Descripción de la institución"
  },
  "ترتيب قائمة الخدمات": {
    "en": "Organize the services list",
    "fr": "Organiser la liste des services",
    "it": "Organizza l’elenco dei servizi",
    "de": "Leistungsliste ordnen",
    "es": "Organizar la lista de servicios"
  },
  "تفاصيل الخدمات والفروع": {
    "en": "Service and branch details",
    "fr": "Détails des services et des antennes",
    "it": "Dettagli dei servizi e delle filiali",
    "de": "Angaben zu Leistungen und Niederlassungen",
    "es": "Detalles de servicios y sucursales"
  },
  "إعداد صياغة أولية": {
    "en": "Prepare an initial draft",
    "fr": "Préparer une première version",
    "it": "Prepara una bozza iniziale",
    "de": "Ersten Entwurf erstellen",
    "es": "Preparar un borrador inicial"
  },
  "نسخ النص": {
    "en": "Copy text",
    "fr": "Copier le texte",
    "it": "Copia il testo",
    "de": "Text kopieren",
    "es": "Copiar texto"
  },
  "إضافة إلى الحقل المناسب": {
    "en": "Add to the relevant field",
    "fr": "Ajouter au champ correspondant",
    "it": "Aggiungi al campo appropriato",
    "de": "Zum passenden Feld hinzufügen",
    "es": "Añadir al campo correspondiente"
  },
  "النص المقترح": {
    "en": "Suggested text",
    "fr": "Texte proposé",
    "it": "Testo suggerito",
    "de": "Vorgeschlagener Text",
    "es": "Texto sugerido"
  },
  "أدخل بيانات المؤسسة وخدماتها أولاً، ثم اختر نوع النص.": {
    "en": "Enter the institution’s information and services first, then choose the text type.",
    "fr": "Saisissez d’abord les informations et les services de l’établissement, puis choisissez le type de texte.",
    "it": "Inserisci prima i dati e i servizi dell’istituzione, poi scegli il tipo di testo.",
    "de": "Geben Sie zuerst die Angaben und Leistungen der Einrichtung ein und wählen Sie anschließend die Textart.",
    "es": "Introduzca primero los datos y servicios de la institución y después elija el tipo de texto."
  },
  "راجع النص قبل استخدامه. لا تضف معلومات عن المرضى أو نتائج الفحوصات أو مواعيد مؤكدة أو ادعاءات طبية غير موثقة.": {
    "en": "Review the text before using it. Do not add patient information, test results, confirmed appointments, or unverified medical claims.",
    "fr": "Relisez le texte avant de l’utiliser. N’ajoutez aucune information sur les patients, aucun résultat d’examen, rendez-vous confirmé ou allégation médicale non vérifiée.",
    "it": "Rivedi il testo prima di utilizzarlo. Non aggiungere dati dei pazienti, risultati di esami, appuntamenti confermati o affermazioni mediche non verificate.",
    "de": "Prüfen Sie den Text vor der Verwendung. Fügen Sie keine Patienteninformationen, Untersuchungsergebnisse, bestätigten Termine oder unbelegten medizinischen Aussagen hinzu.",
    "es": "Revise el texto antes de utilizarlo. No añada información de pacientes, resultados de pruebas, citas confirmadas ni afirmaciones médicas no verificadas."
  },
  "تم إعداد مسودة من المعلومات التي أدخلتها. راجعها قبل النسخ أو الإضافة.": {
    "en": "A draft has been prepared from the information you entered. Review it before copying or inserting it.",
    "fr": "Un brouillon a été préparé à partir des informations saisies. Relisez-le avant de le copier ou de l’insérer.",
    "it": "È stata preparata una bozza utilizzando le informazioni inserite. Rivedila prima di copiarla o inserirla.",
    "de": "Aus den eingegebenen Informationen wurde ein Entwurf erstellt. Prüfen Sie ihn vor dem Kopieren oder Einfügen.",
    "es": "Se ha preparado un borrador con la información introducida. Revíselo antes de copiarlo o insertarlo."
  },
  "أدخل المعلومات المرتبطة بهذا النص أولاً، ثم أعد المحاولة.": {
    "en": "Enter the information related to this text first, then try again.",
    "fr": "Saisissez d’abord les informations relatives à ce texte, puis réessayez.",
    "it": "Inserisci prima le informazioni relative a questo testo, poi riprova.",
    "de": "Geben Sie zuerst die zu diesem Text gehörenden Informationen ein und versuchen Sie es erneut.",
    "es": "Introduzca primero la información relacionada con este texto y vuelva a intentarlo."
  },
  "تم نسخ النص. يمكنك لصقه في المكان الذي تريده.": {
    "en": "Text copied. You can paste it wherever you need.",
    "fr": "Texte copié. Vous pouvez le coller à l’endroit souhaité.",
    "it": "Testo copiato. Puoi incollarlo dove preferisci.",
    "de": "Text kopiert. Sie können ihn an der gewünschten Stelle einfügen.",
    "es": "Texto copiado. Puede pegarlo donde lo necesite."
  },
  "تعذر النسخ التلقائي في هذا المتصفح. حدّد النص وانسخه يدوياً.": {
    "en": "Automatic copying is unavailable in this browser. Select the text and copy it manually.",
    "fr": "La copie automatique n’est pas disponible dans ce navigateur. Sélectionnez le texte et copiez-le manuellement.",
    "it": "La copia automatica non è disponibile in questo browser. Seleziona il testo e copialo manualmente.",
    "de": "Automatisches Kopieren ist in diesem Browser nicht verfügbar. Markieren Sie den Text und kopieren Sie ihn manuell.",
    "es": "La copia automática no está disponible en este navegador. Seleccione el texto y cópielo manualmente."
  },
  "أُضيفت المسودة إلى الحقل دون حذف النص السابق. راجعها قبل إرسال الطلب.": {
    "en": "The draft was added to the field without deleting the existing text. Review it before submitting the application.",
    "fr": "Le brouillon a été ajouté au champ sans supprimer le texte précédent. Relisez-le avant d’envoyer la demande.",
    "it": "La bozza è stata aggiunta al campo senza eliminare il testo precedente. Rivedila prima di inviare la richiesta.",
    "de": "Der Entwurf wurde dem Feld hinzugefügt, ohne den vorhandenen Text zu löschen. Prüfen Sie ihn vor dem Absenden des Antrags.",
    "es": "El borrador se añadió al campo sin eliminar el texto anterior. Revíselo antes de enviar la solicitud."
  },
  "اختر نوع النص ثم اضغط «إعداد صياغة أولية».": {
    "en": "Choose the text type, then select “Prepare an initial draft.”",
    "fr": "Choisissez le type de texte, puis cliquez sur « Préparer une première version ».",
    "it": "Scegli il tipo di testo e poi premi «Prepara una bozza iniziale».",
    "de": "Wählen Sie die Textart und klicken Sie anschließend auf „Ersten Entwurf erstellen“.",
    "es": "Elija el tipo de texto y pulse «Preparar un borrador inicial»."
  }
});


  // Exact dynamic labels for specialty-specific fields and provider categories.
  Object.assign(extraTranslations, {
  "الخدمات الصحية": {
    "en": "Healthcare services",
    "fr": "Services de santé",
    "it": "Servizi sanitari",
    "de": "Gesundheitsleistungen",
    "es": "Servicios sanitarios"
  },
  "مراكز الأشعة والتصوير الطبي": {
    "en": "Radiology and medical imaging centres",
    "fr": "Centres de radiologie et d’imagerie médicale",
    "it": "Centri di radiologia e diagnostica per immagini",
    "de": "Radiologie- und medizinische Bildgebungszentren",
    "es": "Centros de radiología e imagen médica"
  },
  "الفحوصات والتحاليل المخبرية التي تقدمها المؤسسة *": {
    "en": "Laboratory tests and analyses offered by the institution *",
    "fr": "Analyses et examens de laboratoire proposés par l’établissement *",
    "it": "Esami e analisi di laboratorio offerti dall’istituzione *",
    "de": "Von der Einrichtung angebotene Laboruntersuchungen und Analysen *",
    "es": "Pruebas y análisis de laboratorio ofrecidos por la institución *"
  },
  "خدمات التصوير الطبي التي تقدمها المؤسسة *": {
    "en": "Medical imaging services offered by the institution *",
    "fr": "Services d’imagerie médicale proposés par l’établissement *",
    "it": "Servizi di diagnostica per immagini offerti dall’istituzione *",
    "de": "Von der Einrichtung angebotene medizinische Bildgebungsleistungen *",
    "es": "Servicios de imagen médica ofrecidos por la institución *"
  },
  "خدمات العلاج الفيزيائي والتأهيل التي تقدمها المؤسسة *": {
    "en": "Physiotherapy and rehabilitation services offered by the institution *",
    "fr": "Services de physiothérapie et de rééducation proposés par l’établissement *",
    "it": "Servizi di fisioterapia e riabilitazione offerti dall’istituzione *",
    "de": "Von der Einrichtung angebotene Physiotherapie- und Rehabilitationsleistungen *",
    "es": "Servicios de fisioterapia y rehabilitación ofrecidos por la institución *"
  },
  "فئات المعدات الطبية التي تقدمها المؤسسة *": {
    "en": "Medical equipment categories offered by the institution *",
    "fr": "Catégories de matériel médical proposées par l’établissement *",
    "it": "Categorie di attrezzature mediche offerte dall’istituzione *",
    "de": "Von der Einrichtung angebotene Kategorien medizinischer Geräte *",
    "es": "Categorías de equipos médicos ofrecidos por la institución *"
  },
  "الفحوصات والتحاليل المخبرية — تفاصيل إضافية": {
    "en": "Laboratory tests and analyses — additional details",
    "fr": "Analyses et examens de laboratoire — détails supplémentaires",
    "it": "Esami e analisi di laboratorio — dettagli aggiuntivi",
    "de": "Laboruntersuchungen und Analysen — weitere Angaben",
    "es": "Pruebas y análisis de laboratorio — detalles adicionales"
  },
  "خدمات التصوير الطبي — تفاصيل إضافية": {
    "en": "Medical imaging services — additional details",
    "fr": "Services d’imagerie médicale — détails supplémentaires",
    "it": "Servizi di diagnostica per immagini — dettagli aggiuntivi",
    "de": "Medizinische Bildgebungsleistungen — weitere Angaben",
    "es": "Servicios de imagen médica — detalles adicionales"
  },
  "خدمات العلاج الفيزيائي والتأهيل — تفاصيل إضافية": {
    "en": "Physiotherapy and rehabilitation services — additional details",
    "fr": "Services de physiothérapie et de rééducation — détails supplémentaires",
    "it": "Servizi di fisioterapia e riabilitazione — dettagli aggiuntivi",
    "de": "Physiotherapie- und Rehabilitationsleistungen — weitere Angaben",
    "es": "Servicios de fisioterapia y rehabilitación — detalles adicionales"
  },
  "فئات المعدات الطبية — تفاصيل إضافية": {
    "en": "Medical equipment categories — additional details",
    "fr": "Catégories de matériel médical — détails supplémentaires",
    "it": "Categorie di attrezzature mediche — dettagli aggiuntivi",
    "de": "Kategorien medizinischer Geräte — weitere Angaben",
    "es": "Categorías de equipos médicos — detalles adicionales"
  },
  "مثال: 15": {
    "en": "Example: 15",
    "fr": "Exemple : 15",
    "it": "Esempio: 15",
    "de": "Beispiel: 15",
    "es": "Ejemplo: 15"
  },
  "مثال: 10": {
    "en": "Example: 10",
    "fr": "Exemple : 10",
    "it": "Esempio: 10",
    "de": "Beispiel: 10",
    "es": "Ejemplo: 10"
  }
});


  // Exact dynamic labels for specialty-specific fields and provider categories.
  Object.assign(extraTranslations, {
  "الخدمات الصحية": {
    "en": "Healthcare services",
    "fr": "Services de santé",
    "it": "Servizi sanitari",
    "de": "Gesundheitsleistungen",
    "es": "Servicios sanitarios"
  },
  "مراكز الأشعة والتصوير الطبي": {
    "en": "Radiology and medical imaging centres",
    "fr": "Centres de radiologie et d’imagerie médicale",
    "it": "Centri di radiologia e diagnostica per immagini",
    "de": "Radiologie- und medizinische Bildgebungszentren",
    "es": "Centros de radiología e imagen médica"
  },
  "الفحوصات والتحاليل المخبرية التي تقدمها المؤسسة *": {
    "en": "Laboratory tests and analyses offered by the institution *",
    "fr": "Analyses et examens de laboratoire proposés par l’établissement *",
    "it": "Esami e analisi di laboratorio offerti dall’istituzione *",
    "de": "Von der Einrichtung angebotene Laboruntersuchungen und Analysen *",
    "es": "Pruebas y análisis de laboratorio ofrecidos por la institución *"
  },
  "خدمات التصوير الطبي التي تقدمها المؤسسة *": {
    "en": "Medical imaging services offered by the institution *",
    "fr": "Services d’imagerie médicale proposés par l’établissement *",
    "it": "Servizi di diagnostica per immagini offerti dall’istituzione *",
    "de": "Von der Einrichtung angebotene medizinische Bildgebungsleistungen *",
    "es": "Servicios de imagen médica ofrecidos por la institución *"
  },
  "خدمات العلاج الفيزيائي والتأهيل التي تقدمها المؤسسة *": {
    "en": "Physiotherapy and rehabilitation services offered by the institution *",
    "fr": "Services de physiothérapie et de rééducation proposés par l’établissement *",
    "it": "Servizi di fisioterapia e riabilitazione offerti dall’istituzione *",
    "de": "Von der Einrichtung angebotene Physiotherapie- und Rehabilitationsleistungen *",
    "es": "Servicios de fisioterapia y rehabilitación ofrecidos por la institución *"
  },
  "فئات المعدات الطبية التي تقدمها المؤسسة *": {
    "en": "Medical equipment categories offered by the institution *",
    "fr": "Catégories de matériel médical proposées par l’établissement *",
    "it": "Categorie di attrezzature mediche offerte dall’istituzione *",
    "de": "Von der Einrichtung angebotene Kategorien medizinischer Geräte *",
    "es": "Categorías de equipos médicos ofrecidos por la institución *"
  },
  "الفحوصات والتحاليل المخبرية — تفاصيل إضافية": {
    "en": "Laboratory tests and analyses — additional details",
    "fr": "Analyses et examens de laboratoire — détails supplémentaires",
    "it": "Esami e analisi di laboratorio — dettagli aggiuntivi",
    "de": "Laboruntersuchungen und Analysen — weitere Angaben",
    "es": "Pruebas y análisis de laboratorio — detalles adicionales"
  },
  "خدمات التصوير الطبي — تفاصيل إضافية": {
    "en": "Medical imaging services — additional details",
    "fr": "Services d’imagerie médicale — détails supplémentaires",
    "it": "Servizi di diagnostica per immagini — dettagli aggiuntivi",
    "de": "Medizinische Bildgebungsleistungen — weitere Angaben",
    "es": "Servicios de imagen médica — detalles adicionales"
  },
  "خدمات العلاج الفيزيائي والتأهيل — تفاصيل إضافية": {
    "en": "Physiotherapy and rehabilitation services — additional details",
    "fr": "Services de physiothérapie et de rééducation — détails supplémentaires",
    "it": "Servizi di fisioterapia e riabilitazione — dettagli aggiuntivi",
    "de": "Physiotherapie- und Rehabilitationsleistungen — weitere Angaben",
    "es": "Servicios de fisioterapia y rehabilitación — detalles adicionales"
  },
  "فئات المعدات الطبية — تفاصيل إضافية": {
    "en": "Medical equipment categories — additional details",
    "fr": "Catégories de matériel médical — détails supplémentaires",
    "it": "Categorie di attrezzature mediche — dettagli aggiuntivi",
    "de": "Kategorien medizinischer Geräte — weitere Angaben",
    "es": "Categorías de equipos médicos — detalles adicionales"
  },
  "مثال: 15": {
    "en": "Example: 15",
    "fr": "Exemple : 15",
    "it": "Esempio: 15",
    "de": "Beispiel: 15",
    "es": "Ejemplo: 15"
  },
  "مثال: 10": {
    "en": "Example: 10",
    "fr": "Exemple : 10",
    "it": "Esempio: 10",
    "de": "Beispiel: 10",
    "es": "Ejemplo: 10"
  }
});

  function normalizeSource(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  }

  function rebuildSourceIndex() {
    sourceToKey = Object.create(null);
    var ar = bundles[DEFAULT] || {};
    Object.keys(ar).forEach(function (key) {
      var value = normalizeSource(ar[key]);
      if (value) sourceToKey[value] = key;
    });
    Object.keys(legacyKeys).forEach(function (value) {
      sourceToKey[normalizeSource(value)] = legacyKeys[value];
    });
  }

  function translateSource(text, lang) {
    var normalized = normalizeSource(text);
    if (!normalized) return null;
    // Prefer an exact locale entry for legacy source text. This lets every locale
    // bundle cover pages whose copy predates the keyed data-i18n system.
    var localeDirect = translate(normalized, lang || current);
    if (localeDirect !== null && localeDirect !== '') return localeDirect;
    var direct = extraTranslations[normalized];
    if (direct && direct[lang || current]) return direct[lang || current];
    var key = sourceToKey[normalized];
    return key ? translate(key, lang) : null;
  }

  function translateLegacyPage(lang) {
    rebuildSourceIndex();
    var changed = 0;
    var root = document.querySelector('main') || document.body;
    if (!root) return changed;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) {
      var parent = node.parentElement;
      if (!parent || parent.closest('script,style,template,.ra-lang,[data-i18n]')) continue;
      if (!originalTextNodes.has(node)) originalTextNodes.set(node, node.nodeValue);
      var raw = originalTextNodes.get(node);
      if (lang === DEFAULT) {
        if (node.nodeValue !== raw) { node.nodeValue = raw; changed++; }
        continue;
      }
      var translated = lang === DEFAULT ? raw : (translateSource(raw, lang) || raw);
      if (translated) {
        var leading = raw.match(/^\s*/)?.[0] || '';
        var trailing = raw.match(/\s*$/)?.[0] || '';
        var next = leading + translated + trailing;
        if (node.nodeValue !== next) { node.nodeValue = next; changed++; }
      }
    }
    return changed;
  }

  function translateAttributes(lang) {
    var changed = 0;
    var attrs = ['title','alt','aria-label','content','placeholder'];
    var els = document.querySelectorAll('[title],[alt],[aria-label],[placeholder],meta[name="description"],meta[name^="twitter:"],meta[property^="og:"]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest('.ra-lang,script,style,template')) continue;
      for (var j = 0; j < attrs.length; j++) {
        var name = attrs[j];
        if (!el.hasAttribute(name)) continue;
        var saved = originalAttributes.get(el) || {};
        if (!Object.prototype.hasOwnProperty.call(saved, name)) {
          saved[name] = el.getAttribute(name);
          originalAttributes.set(el, saved);
        }
        var raw = saved[name];
        var val = lang === DEFAULT ? raw : (translateSource(raw, lang) || raw);
        if (val !== null && val !== el.getAttribute(name)) {
          el.setAttribute(name, val);
          changed++;
        }
      }
    }
    return changed;
  }

  function observeDynamicContent() {
    var root = document.querySelector('main') || document.body;
    if (!root || typeof MutationObserver === 'undefined') return;
    var observer = new MutationObserver(function () {
      if (current === DEFAULT) return;
      var changed = translateLegacyPage(current) + translateAttributes(current);
      var dynamicMarked = root.querySelectorAll('[data-i18n]');
      for (var m = 0; m < dynamicMarked.length; m++) {
        var dynamicValue = translate(dynamicMarked[m].getAttribute('data-i18n'), current);
        if (dynamicValue && dynamicMarked[m].textContent !== dynamicValue) {
          dynamicMarked[m].textContent = dynamicValue;
          changed++;
        }
      }
      var ph = root.querySelectorAll('[data-i18n-placeholder]');
      for (var i = 0; i < ph.length; i++) {
        var value = translate(ph[i].getAttribute('data-i18n-placeholder'), current);
        if (value && ph[i].getAttribute('placeholder') !== value) { ph[i].setAttribute('placeholder', value); changed++; }
      }
      if (changed) {
        var marked = root.querySelectorAll('[data-i18n]');
        var missing = 0;
        for (var j = 0; j < marked.length; j++) {
          var key = marked[j].getAttribute('data-i18n');
          if (!translate(key, current)) missing++;
        }
        showBanner(current, missing, changed);
      }
    });
    observer.observe(root, { childList: true, subtree: true });
  }

  /* Apply a language to the current page */
  function apply(code, opts) {
    opts = opts || {};
    // an unknown code must never blank the page: fall back to the source
    if (!isKnown(code)) code = DEFAULT;
    current = code;
    write(code);

    var m = langMeta(code);
    document.documentElement.setAttribute('lang', code);
    document.documentElement.setAttribute('dir', m.dir);
    document.documentElement.classList.toggle('ra-ltr', m.dir === 'ltr');

    // a translated <title> when we have one
    var titleKey = document.body.getAttribute('data-i18n-title');
    if (!originalDocumentTitle) originalDocumentTitle = document.title;
    var t = titleKey ? translate(titleKey, code) : translateSource(originalDocumentTitle, code);
    if (code === DEFAULT) document.title = originalDocumentTitle;
    else if (t) document.title = t;

    // fill every marked string; anything without a translation keeps
    // whatever the page already had, which is the Arabic original
    var marked = document.querySelectorAll('[data-i18n]');
    var filled = 0, missing = 0;
    for (var i = 0; i < marked.length; i++) {
      var el = marked[i];
      var key = el.getAttribute('data-i18n');
      var val = translate(key, code);
      if (val !== null && val !== '') { el.textContent = val; filled++; }
      else { missing++; }
    }

    // Translate legacy pages that predate data-i18n markers.
    var legacyFilled = translateLegacyPage(code);
    var attributeFilled = translateAttributes(code);
    filled += legacyFilled + attributeFilled;

    // Keep Open Graph locale aligned with the selected language.
    var ogLocale = document.querySelector('meta[property="og:locale"]');
    if (ogLocale) {
      var localeCodes = { ar: 'ar_LB', en: 'en_US', fr: 'fr_FR', it: 'it_IT', de: 'de_DE', es: 'es_ES' };
      ogLocale.setAttribute('content', localeCodes[code] || 'ar_LB');
    }

    // Translate explicit placeholder keys; legacy placeholder copy is handled by translateAttributes.
    var ph = document.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < ph.length; j++) {
      var p = translate(ph[j].getAttribute('data-i18n-placeholder'), code);
      if (p) ph[j].setAttribute('placeholder', p);
    }

    // aria-labels
    var al = document.querySelectorAll('[data-i18n-aria]');
    for (var k = 0; k < al.length; k++) {
      var a = translate(al[k].getAttribute('data-i18n-aria'), code);
      if (a) al[k].setAttribute('aria-label', a);
    }

    // tell the page - and anything that renders its own text, such as the
    // install hint - that the language just changed
    document.dispatchEvent(new CustomEvent('rafiq:i18n', {
      detail: { lang: code, dir: m.dir, filled: filled, missing: missing }
    }));
    if (!opts.silent) showBanner(code, missing, filled);
    return { lang: code, dir: m.dir, filled: filled, missing: missing };
  }

  /* How much of the visible page is still Arabic?
     Counting missing keys is not enough: a page can have every shared
     label translated and still be almost entirely Arabic. So measure the
     Arabic text that is actually on screen, ignoring the language menu
     itself (which always shows each language in its own language) and
     anything not rendered, such as the contents of a <template>.

     Returns both the Arabic count and the total, because what matters is
     the share of the page, not an absolute number: a 260-character page
     that is entirely Arabic needs the notice just as much as a long one. */
  var ARABIC = /[؀-ۿݐ-ݿ]/;
  function arabicShare() {
    var root = document.querySelector('main') || document.body;
    if (!root) return { arabic: 0, total: 0, ratio: 0 };

    var arabic = 0, total = 0;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var s = node.nodeValue;
        if (!s || !s.trim()) return NodeFilter.FILTER_REJECT;
        var el = node.parentElement;
        if (!el || el.closest('.ra-lang, script, style')) return NodeFilter.FILTER_REJECT;
        if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var node;
    while ((node = walker.nextNode())) {
      var len = node.nodeValue.trim().length;
      total += len;
      if (ARABIC.test(node.nodeValue)) arabic += len;
    }
    return { arabic: arabic, total: total, ratio: total ? arabic / total : 0 };
  }

  function showBanner(code, missing, filled) {
    var old = document.querySelector('.ra-untranslated');
    if (old) old.remove();
    if (code === DEFAULT) return;              // Arabic is the source language

    // Internal tooling (admin, dashboard, barcode) and the error page are
    // used by the manager only. Putting "this page is still in Arabic" at
    // the top of a page nobody should be on would only advertise it, so
    // those pages opt out with data-rafiq-internal on <body>.
    if (document.body && document.body.hasAttribute('data-rafiq-internal')) return;

    // More than a tenth of the page still in Arabic means a visitor will
    // hit text they cannot read. A few stray labels do not.
    var share = arabicShare();
    var mostlyArabic = share.arabic > 40 && share.ratio > 0.10;
    if (!mostlyArabic && !missing) return;

    var b = document.createElement('p');
    b.className = 'ra-untranslated';
    b.textContent = translate(mostlyArabic ? 'notice.page' : 'notice.partial', code) ||
      (mostlyArabic
        ? 'The navigation is translated, but this page content is currently available only in Arabic. Select Arabic to read it in full.'
        : 'Some content on this page is available only in Arabic. Select Arabic to read the full page.');
    var main = document.querySelector('main');
    (main || document.body).insertBefore(b, main ? main.firstChild : document.body.firstChild);
  }

  /* ---------------- shared RAFIQ top navigation ---------------- */
  function ensureTopbar() {
    var main = document.querySelector('main');
    var host = document.querySelector('.topbar');
    if (!host) {
      host = document.createElement('header');
      host.className = 'topbar';
      host.setAttribute('aria-label', 'شريط RAFIQ الرئيسي');
      if (main) main.insertBefore(host, main.firstChild);
      else document.body.insertBefore(host, document.body.firstChild);
    }

    if (!host.hasAttribute('data-rafiq-no-topbar-menu') && !host.querySelector('.topbar-menu')) {
      var details = document.createElement('details');
      details.className = 'menu topbar-menu';
      var summary = document.createElement('summary');
      summary.setAttribute('aria-label', 'القائمة');
      summary.textContent = '⋮';
      var panel = document.createElement('div');
      panel.className = 'menu-panel';
      var links = [
        ['الرئيسية', '/'],
        ['عن منصة رفيق', '/about-rafiq.html'],
        ['الخدمات', '/services.html'],
        ['دليل المستشفيات', '/hospitals.html'],
        ['المختبرات الطبية', '/laboratories.html'],
        ['الأشعة والتصوير', '/radiology.html'],
        ['مراكز العلاج الفيزيائي', '/physiotherapy.html'],
        ['المعدات الطبية', '/medical-equipment.html'],
        ['المناطق', '/regions.html'],
        ['خريطة لبنان التفاعلية', '/map.html'],
        ['خدمة CV وCover Letter', '/caregivers.html#cv-service'],
        ['الدراسات السريرية في لبنان', '/clinical-studies.html'],
        ['المشي والسعرات', '/steps-to-calories.html'],
        ['الأسئلة الشائعة', '/faq.html']
      ];
      var excludedLinks = (host.getAttribute('data-rafiq-nav-exclude') || '').split(',').map(function (path) { return path.trim(); }).filter(Boolean);
      links.filter(function (item) { return excludedLinks.indexOf(item[1]) === -1; }).forEach(function (item) {
        var link = document.createElement('a');
        link.href = item[1];
        link.textContent = item[0];
        panel.appendChild(link);
      });
      details.appendChild(summary);
      details.appendChild(panel);
      host.insertBefore(details, host.firstChild);
    }

    var existingSwitcher = document.querySelector('.ra-lang');
    if (existingSwitcher && existingSwitcher.parentElement !== host) host.appendChild(existingSwitcher);

    if (!document.getElementById('rafig-global-topbar-style')) {
      var style = document.createElement('style');
      style.id = 'rafig-global-topbar-style';
      style.textContent = [
        '.topbar{position:sticky;top:6px;z-index:10001;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:58px;padding:7px 10px;margin:0 0 10px;background:rgba(255,255,255,.96);border:1px solid #dce8e2;border-radius:15px;box-shadow:0 6px 22px rgba(20,70,50,.08);direction:ltr}',
        '.topbar>.topbar-menu{order:1;position:relative;flex:0 0 auto;margin-right:auto}',
        '.topbar>.ra-lang{order:2;position:static!important;inset:auto!important;display:flex;flex:0 0 auto;width:auto!important;margin-left:auto;margin-right:0;padding:0!important;background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;pointer-events:auto!important;direction:ltr;text-align:left}',
        '.topbar>.ra-lang>*{pointer-events:auto}',
        '.topbar>.ra-lang .ra-lang-btn{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:9px 13px;border:1px solid #cfe3da;border-radius:999px;background:#fff;color:#0b6b4a;font:inherit;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 3px 12px rgba(8,90,62,.13)}',
        '.topbar>.ra-lang .ra-lang-btn .gl{font-size:17px;line-height:1}',
        '.topbar>.ra-lang .ra-lang-btn .lbl{max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.topbar>.ra-lang .ra-lang-menu{position:absolute;top:calc(100% + 8px);left:auto;right:0;min-width:210px;padding:6px;background:#fff;border:1px solid #dce8e2;border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.18)}',
        '.topbar>.ra-lang .ra-lang-menu[hidden]{display:none}',
        '.topbar>.ra-lang .ra-lang-menu button{display:flex;width:100%;align-items:center;gap:10px;min-height:46px;padding:10px 12px;border:0;border-radius:11px;background:transparent;color:#17372d;font:inherit;font-size:15px;font-weight:700;text-align:left;cursor:pointer}',
        '.topbar>.ra-lang .ra-lang-menu button[aria-current=true]{background:#e7f5ef;color:#087f58}',
        '.topbar>.ra-lang .ra-lang-menu button .tick{margin-left:auto;color:#087f58}',
        '.topbar>.ra-lang .ra-lang-menu .note{padding:9px 12px 7px;font-size:12.5px;line-height:1.6;color:#6b7c75;border-top:1px solid #eef4f1;margin-top:4px}',
        '.topbar-menu>summary{list-style:none;display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:#eef7f3;color:#087f58;font-size:24px;font-weight:900;cursor:pointer}',
        '.topbar-menu>summary::-webkit-details-marker{display:none}',
        '.topbar-menu>.menu-panel{position:absolute;left:0;right:auto;top:49px;z-index:10002;width:min(290px,82vw);max-height:75vh;overflow:auto;padding:8px;background:#fff;border:1px solid #dce8e2;border-radius:15px;box-shadow:0 16px 40px rgba(0,0,0,.16);direction:rtl}',
        '.topbar-menu>.menu-panel a{display:block;padding:10px 12px;border-radius:10px;color:#17372d;text-decoration:none;font-weight:800}',
        '.topbar-menu>.menu-panel a:hover{background:#eef7f3;color:#087f58}',
        '.topbar>.ra-lang .ra-lang-menu{left:auto;right:0;z-index:10003}',
        '@media(max-width:699px){.topbar{top:4px;min-height:56px;padding:6px 8px}.topbar>.ra-lang .ra-lang-btn{min-height:44px}}'
      ].join('');
      document.head.appendChild(style);
    }
    return host;
  }

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
    var host = ensureTopbar();
    if (document.querySelector('.ra-lang')) return;
    var meta = langMeta(current);

    // the bar spans the page; the inner group holds the button and the
    // menu hangs off the button, not off the far edge of the screen
    var bar = document.createElement('div');
    bar.className = 'ra-lang';

    var wrap = document.createElement('div');
    wrap.className = 'ra-lang-inner';
    wrap.style.cssText = 'position:relative;display:inline-block';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ra-lang-btn';
    btn.setAttribute('aria-haspopup', 'true');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Language / اللغة');
    btn.innerHTML =
      '<span class="gl">' + meta.flag + '</span>' +
      '<span class="lbl"></span>' +
      '<span aria-hidden="true">▾</span>';

    var menu = document.createElement('div');
    menu.className = 'ra-lang-menu';
    menu.hidden = true;

    LANGS.forEach(function (L) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.lang = L.code;
      b.innerHTML = '<span class="gl">' + L.flag + '</span>' +
                    '<span class="nm"></span>' +
                    '<span class="tick" aria-hidden="true">✓</span>';
      b.addEventListener('click', function () {
        close();
        Promise.resolve(setLanguage(L.code)).then(function (result) {
          if (result && result.failed) open();
        });
      });
      menu.appendChild(b);
    });

    var note = document.createElement('div');
    note.className = 'note';
    menu.appendChild(note);

    wrap.appendChild(btn);
    wrap.appendChild(menu);
    bar.appendChild(wrap);
    host.insertBefore(bar, host.firstChild);

    function open() {
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
    }
    function close() {
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (menu.hidden) open(); else close();
    });
    // tapping anywhere else closes it, but a tap inside the menu is a
    // language choice, so stop it from reaching the document handler
    menu.addEventListener('click', function (e) { e.stopPropagation(); });
    document.addEventListener('click', function (e) {
      if (!bar.contains(e.target)) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.key === 'Esc') close();
    });

    paintButton(btn, menu, note, current);
  }

  function paintButton(btn, menu, note, code) {
    var m = langMeta(code);
    btn.querySelector('.gl').textContent = m.flag;
    var lbl = btn.querySelector('.lbl');
    // the button label is always in its own language, so it is never lost
    lbl.textContent = m.label;
    Array.prototype.forEach.call(menu.querySelectorAll('button'), function (b) {
      var L = langMeta(b.dataset.lang);
      b.querySelector('.nm').textContent = L.label;
      b.setAttribute('aria-current', String(b.dataset.lang === code));
      b.querySelector('.tick').style.visibility = b.dataset.lang === code ? 'visible' : 'hidden';
    });
    var nt = translate('lang.note', code);
    if (nt !== null) note.textContent = nt;
  }

  function languageLoadFailure(code) {
    var messages = {
      ar: 'تعذر تحميل اللغة المختارة. تحقق من اتصال الإنترنت وحاول مجدداً.',
      en: 'The selected language could not be loaded. Check your connection and try again.',
      fr: 'Impossible de charger cette langue. Vérifiez votre connexion et réessayez.',
      it: 'Impossibile caricare la lingua selezionata. Controlla la connessione e riprova.',
      de: 'Die ausgewählte Sprache konnte nicht geladen werden. Prüfen Sie die Verbindung und versuchen Sie es erneut.',
      es: 'No se pudo cargar el idioma seleccionado. Comprueba tu conexión e inténtalo de nuevo.'
    };
    var widget = document.querySelector('.ra-lang');
    var note = widget && widget.querySelector('.note');
    if (note) note.textContent = messages[current] || messages.ar;
    return { lang: current, dir: langMeta(current).dir, failed: true, requested: code };
  }

  function setLanguage(code) {
    if (!isKnown(code)) code = DEFAULT;
    var run = function () {
      var r = apply(code);
      var w = document.querySelector('.ra-lang');
      if (w) paintButton(w.querySelector('.ra-lang-btn'), w.querySelector('.ra-lang-menu'),
                         w.querySelector('.note'), code);
      return r;
    };
    if (bundles[code] || code === DEFAULT) return run();

    // If the visitor selects a locale while its background preload is still
    // running, retry once if that shared request fails instead of applying an
    // incomplete language. A later click can retry again after a direct failure.
    var sharedPreload = loadingBundles.has(code);
    return loadScript(code).then(function (bundle) {
      if (bundle) return run();
      if (!sharedPreload) return languageLoadFailure(code);
      return loadScript(code).then(function (retryBundle) {
        return retryBundle ? run() : languageLoadFailure(code);
      });
    });
  }

  function start() {
    var saved = read();
    var auto = false;
    var want;
    if (saved && isKnown(saved)) {
      want = saved;                     // an explicit choice always wins
    } else {
      want = detect();                  // first visit: follow the browser
      auto = detected !== null;
      write(want);                      // and remember it from now on
    }
    buildButton();
    return Promise.all([loadScript(DEFAULT), loadScript(want)]).then(function () {
      return Promise.resolve(setLanguage(want)).then(function (r) {
        observeDynamicContent();

        // Apply the first language before fetching unused bundles. The other
        // locales then load in the background, so later language changes are
        // immediate without delaying the first meaningful page render.
        var preloadRemaining = function () {
          LANGS.forEach(function (language) {
            if (language.code !== DEFAULT && language.code !== want) loadScript(language.code);
          });
        };
        if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(preloadRemaining, { timeout: 1000 });
        } else {
          window.setTimeout(preloadRemaining, 250);
        }

        r.auto = auto;
        r.detected = detected;
        return r;
      });
    });
  }

  // Reviewed translations for the refreshed regional directory and legacy scope notices.
  Object.assign(extraTranslations, {
  "الدليل الطبي في طرابلس": {
    "en": "Medical directory in Tripoli",
    "fr": "Annuaire médical à Tripoli",
    "it": "Elenco medico a Tripoli",
    "de": "Medizinisches Verzeichnis in Tripoli",
    "es": "Directorio médico en Trípoli"
  },
  "الدليل الطبي في الضنية": {
    "en": "Medical directory in Dinniyeh",
    "fr": "Annuaire médical à Dinniyeh",
    "it": "Elenco medico a Dinniyeh",
    "de": "Medizinisches Verzeichnis in Dinniyeh",
    "es": "Directorio médico en Dinniyeh"
  },
  "الدليل الطبي في الكورة": {
    "en": "Medical directory in Koura",
    "fr": "Annuaire médical à Koura",
    "it": "Elenco medico a Koura",
    "de": "Medizinisches Verzeichnis in Koura",
    "es": "Directorio médico en Koura"
  },
  "الدليل الطبي في البترون": {
    "en": "Medical directory in Batroun",
    "fr": "Annuaire médical à Batroun",
    "it": "Elenco medico a Batroun",
    "de": "Medizinisches Verzeichnis in Batroun",
    "es": "Directorio médico en Batroun"
  },
  "الدليل الطبي في بيروت": {
    "en": "Medical directory in Beirut",
    "fr": "Annuaire médical à Beyrouth",
    "it": "Elenco medico a Beirut",
    "de": "Medizinisches Verzeichnis in Beirut",
    "es": "Directorio médico en Beirut"
  },
  "الدليل الطبي في لبنان": {
    "en": "Medical directory in Lebanon",
    "fr": "Annuaire médical au Liban",
    "it": "Elenco medico in Libano",
    "de": "Medizinisches Verzeichnis im Libanon",
    "es": "Directorio médico en Líbano"
  },
  "الدليل الطبي في زغرتا": {
    "en": "Medical directory in Zgharta",
    "fr": "Annuaire médical à Zgharta",
    "it": "Elenco medico a Zgharta",
    "de": "Medizinisches Verzeichnis in Zgharta",
    "es": "Directorio médico en Zgharta"
  },
  "معلومات الدليل الطبي في طرابلس ضمن فئات RAFIQ الأربع المعتمدة.": {
    "en": "Information about the four approved RAFIQ medical-directory categories in Tripoli.",
    "fr": "Informations sur les quatre catégories approuvées de l’annuaire médical RAFIQ à Tripoli.",
    "it": "Informazioni sulle quattro categorie approvate dell’elenco medico RAFIQ a Tripoli.",
    "de": "Informationen zu den vier zugelassenen RAFIQ-Kategorien des medizinischen Verzeichnisses in Tripoli.",
    "es": "Información sobre las cuatro categorías aprobadas del directorio médico RAFIQ en Trípoli."
  },
  "معلومات الدليل الطبي في الضنية ضمن فئات RAFIQ الأربع المعتمدة.": {
    "en": "Information about the four approved RAFIQ medical-directory categories in Dinniyeh.",
    "fr": "Informations sur les quatre catégories approuvées de l’annuaire médical RAFIQ à Dinniyeh.",
    "it": "Informazioni sulle quattro categorie approvate dell’elenco medico RAFIQ a Dinniyeh.",
    "de": "Informationen zu den vier zugelassenen RAFIQ-Kategorien des medizinischen Verzeichnisses in Dinniyeh.",
    "es": "Información sobre las cuatro categorías aprobadas del directorio médico RAFIQ en Dinniyeh."
  },
  "معلومات الدليل الطبي في الكورة ضمن فئات RAFIQ الأربع المعتمدة.": {
    "en": "Information about the four approved RAFIQ medical-directory categories in Koura.",
    "fr": "Informations sur les quatre catégories approuvées de l’annuaire médical RAFIQ à Koura.",
    "it": "Informazioni sulle quattro categorie approvate dell’elenco medico RAFIQ a Koura.",
    "de": "Informationen zu den vier zugelassenen RAFIQ-Kategorien des medizinischen Verzeichnisses in Koura.",
    "es": "Información sobre las cuatro categorías aprobadas del directorio médico RAFIQ en Koura."
  },
  "معلومات الدليل الطبي في البترون ضمن فئات RAFIQ الأربع المعتمدة.": {
    "en": "Information about the four approved RAFIQ medical-directory categories in Batroun.",
    "fr": "Informations sur les quatre catégories approuvées de l’annuaire médical RAFIQ à Batroun.",
    "it": "Informazioni sulle quattro categorie approvate dell’elenco medico RAFIQ a Batroun.",
    "de": "Informationen zu den vier zugelassenen RAFIQ-Kategorien des medizinischen Verzeichnisses in Batroun.",
    "es": "Información sobre las cuatro categorías aprobadas del directorio médico RAFIQ en Batroun."
  },
  "معلومات الدليل الطبي في بيروت ضمن فئات RAFIQ الأربع المعتمدة.": {
    "en": "Information about the four approved RAFIQ medical-directory categories in Beirut.",
    "fr": "Informations sur les quatre catégories approuvées de l’annuaire médical RAFIQ à Beyrouth.",
    "it": "Informazioni sulle quattro categorie approvate dell’elenco medico RAFIQ a Beirut.",
    "de": "Informationen zu den vier zugelassenen RAFIQ-Kategorien des medizinischen Verzeichnisses in Beirut.",
    "es": "Información sobre las cuatro categorías aprobadas del directorio médico RAFIQ en Beirut."
  },
  "معلومات الدليل الطبي في لبنان ضمن فئات RAFIQ الأربع المعتمدة.": {
    "en": "Information about the four approved RAFIQ medical-directory categories in Lebanon.",
    "fr": "Informations sur les quatre catégories approuvées de l’annuaire médical RAFIQ au Liban.",
    "it": "Informazioni sulle quattro categorie approvate dell’elenco medico RAFIQ in Libano.",
    "de": "Informationen zu den vier zugelassenen RAFIQ-Kategorien des medizinischen Verzeichnisses im Libanon.",
    "es": "Información sobre las cuatro categorías aprobadas del directorio médico RAFIQ en Líbano."
  },
  "معلومات الدليل الطبي في زغرتا ضمن فئات RAFIQ الأربع المعتمدة.": {
    "en": "Information about the four approved RAFIQ medical-directory categories in Zgharta.",
    "fr": "Informations sur les quatre catégories approuvées de l’annuaire médical RAFIQ à Zgharta.",
    "it": "Informazioni sulle quattro categorie approvate dell’elenco medico RAFIQ a Zgharta.",
    "de": "Informationen zu den vier zugelassenen RAFIQ-Kategorien des medizinischen Verzeichnisses in Zgharta.",
    "es": "Información sobre las cuatro categorías aprobadas del directorio médico RAFIQ en Zgharta."
  },
  "تعرّف على فئات الخدمات الطبية التي يغطيها دليل RAFIQ في طرابلس. تُعرض بيانات المؤسسات ومعلومات التواصل بعد مراجعتها واعتماد نشرها. لا يعني وجود صفحة المنطقة أن مركزاً معيناً متاح حالياً أو أن الخدمة مضمونة.": {
    "en": "Explore the medical-service categories covered by RAFIQ in Tripoli. Institution details and contact information are published only after review and approval. A regional page does not mean that a specific centre is currently available or that a service is guaranteed.",
    "fr": "Découvrez les catégories de services médicaux couvertes par RAFIQ à Tripoli. Les coordonnées des établissements ne sont publiées qu’après examen et approbation. La présence d’une page régionale ne garantit ni la disponibilité d’un centre ni celle d’un service.",
    "it": "Scopri le categorie di servizi medici coperte da RAFIQ a Tripoli. I dati e i contatti degli enti vengono pubblicati solo dopo verifica e approvazione. La pagina regionale non garantisce la disponibilità di un centro o di un servizio.",
    "de": "Entdecken Sie die medizinischen Dienstleistungskategorien von RAFIQ in Tripoli. Angaben und Kontaktdaten werden erst nach Prüfung und Freigabe veröffentlicht. Eine Regionsseite bedeutet nicht, dass ein bestimmtes Zentrum verfügbar ist oder eine Leistung garantiert wird.",
    "es": "Consulta las categorías de servicios médicos de RAFIQ en Trípoli. Los datos y contactos de las instituciones se publican solo después de su revisión y aprobación. La página regional no garantiza que un centro o servicio esté disponible."
  },
  "فئات الدليل الطبي": {
    "en": "Medical directory categories",
    "fr": "Catégories de l’annuaire médical",
    "it": "Categorie dell’elenco medico",
    "de": "Kategorien des medizinischen Verzeichnisses",
    "es": "Categorías del directorio médico"
  },
  "معلومات المختبرات والفحوصات المخبرية.": {
    "en": "Information about laboratories and laboratory tests.",
    "fr": "Informations sur les laboratoires et les analyses.",
    "it": "Informazioni su laboratori e analisi.",
    "de": "Informationen zu Laboren und Labortests.",
    "es": "Información sobre laboratorios y pruebas."
  },
  "دليل المختبرات": {
    "en": "Laboratory directory",
    "fr": "Annuaire des laboratoires",
    "it": "Elenco dei laboratori",
    "de": "Laborverzeichnis",
    "es": "Directorio de laboratorios"
  },
  "معلومات مراكز التصوير الطبي وأنواعه.": {
    "en": "Information about medical imaging centres and imaging types.",
    "fr": "Informations sur les centres d’imagerie médicale et les types d’examens.",
    "it": "Informazioni sui centri di diagnostica per immagini e sui tipi di esame.",
    "de": "Informationen zu medizinischen Bildgebungszentren und Untersuchungsarten.",
    "es": "Información sobre centros de diagnóstico por imagen y tipos de estudios."
  },
  "دليل الأشعة": {
    "en": "Radiology directory",
    "fr": "Annuaire de radiologie",
    "it": "Elenco di radiologia",
    "de": "Radiologieverzeichnis",
    "es": "Directorio de radiología"
  },
  "معلومات مراكز العلاج الفيزيائي والتأهيل.": {
    "en": "Information about physiotherapy and rehabilitation centres.",
    "fr": "Informations sur les centres de physiothérapie et de rééducation.",
    "it": "Informazioni sui centri di fisioterapia e riabilitazione.",
    "de": "Informationen zu Physiotherapie- und Rehabilitationszentren.",
    "es": "Información sobre centros de fisioterapia y rehabilitación."
  },
  "دليل العلاج الفيزيائي": {
    "en": "Physiotherapy directory",
    "fr": "Annuaire de physiothérapie",
    "it": "Elenco di fisioterapia",
    "de": "Physiotherapieverzeichnis",
    "es": "Directorio de fisioterapia"
  },
  "معلومات جهات بيع وتأجير المعدات الطبية.": {
    "en": "Information about medical equipment sales and rental providers.",
    "fr": "Informations sur les fournisseurs de vente et de location de matériel médical.",
    "it": "Informazioni sui fornitori di vendita e noleggio di attrezzature mediche.",
    "de": "Informationen zu Anbietern für Verkauf und Vermietung medizinischer Geräte.",
    "es": "Información sobre proveedores de venta y alquiler de equipos médicos."
  },
  "دليل المعدات الطبية": {
    "en": "Medical equipment directory",
    "fr": "Annuaire du matériel médical",
    "it": "Elenco di attrezzature mediche",
    "de": "Verzeichnis medizinischer Geräte",
    "es": "Directorio de equipos médicos"
  },
  "تغطية المنطقة ومراجعة البيانات": {
    "en": "Regional coverage and data review",
    "fr": "Couverture régionale et vérification des données",
    "it": "Copertura regionale e verifica dei dati",
    "de": "Regionale Abdeckung und Datenprüfung",
    "es": "Cobertura regional y revisión de datos"
  },
  "يُحدّث الدليل عند استلام بيانات المؤسسات والتحقق منها. قد لا تتوفر نتائج منشورة لكل فئة في كل منطقة حتى الآن.": {
    "en": "The directory is updated when institution details are received and verified. Published results may not yet be available for every category in every area.",
    "fr": "L’annuaire est mis à jour après réception et vérification des informations des établissements. Des résultats publiés peuvent ne pas encore être disponibles pour chaque catégorie dans chaque région.",
    "it": "L’elenco viene aggiornato quando i dati degli enti vengono ricevuti e verificati. Potrebbero non essere ancora disponibili risultati pubblicati per ogni categoria in ogni area.",
    "de": "Das Verzeichnis wird aktualisiert, sobald Angaben von Einrichtungen eingegangen und geprüft sind. Möglicherweise sind noch nicht für jede Kategorie in jeder Region veröffentlichte Einträge verfügbar.",
    "es": "El directorio se actualiza cuando se reciben y verifican los datos de las instituciones. Es posible que todavía no haya resultados publicados para todas las categorías en cada zona."
  },
  "RAFIQ دليل معلوماتي، ولا يستقبل من خلال هذه الصفحات طلبات تمريض أو رعاية منزلية أو حجز مواعيد أو طلبات علاج منزلي.": {
    "en": "RAFIQ is an information directory. These pages do not accept nursing, home-care, appointment-booking or home-treatment requests.",
    "fr": "RAFIQ est un annuaire informatif. Ces pages n’acceptent aucune demande de soins infirmiers ou à domicile, de rendez-vous ou de traitement à domicile.",
    "it": "RAFIQ è un elenco informativo. Queste pagine non accettano richieste di assistenza infermieristica o domiciliare, prenotazioni o trattamenti a domicilio.",
    "de": "RAFIQ ist ein Informationsverzeichnis. Über diese Seiten werden keine Anfragen zu Pflege, häuslicher Betreuung, Terminbuchungen oder Behandlungen zu Hause angenommen.",
    "es": "RAFIQ es un directorio informativo. Estas páginas no aceptan solicitudes de enfermería, atención domiciliaria, citas ni tratamientos en el hogar."
  },
  "استكشف خريطة لبنان": {
    "en": "Explore the map of Lebanon",
    "fr": "Explorer la carte du Liban",
    "it": "Esplora la mappa del Libano",
    "de": "Karte des Libanon erkunden",
    "es": "Explorar el mapa del Líbano"
  },
  "كل المناطق": {
    "en": "All regions",
    "fr": "Toutes les régions",
    "it": "Tutte le regioni",
    "de": "Alle Regionen",
    "es": "Todas las regiones"
  },
  "تواصل مع RAFIQ": {
    "en": "Contact RAFIQ",
    "fr": "Contacter RAFIQ",
    "it": "Contatta RAFIQ",
    "de": "RAFIQ kontaktieren",
    "es": "Contactar con RAFIQ"
  },
  "تنويه حول التمريض والرعاية المنزلية": {
    "en": "Notice about nursing and home care",
    "fr": "Avis concernant les soins infirmiers et à domicile",
    "it": "Avviso sull’assistenza infermieristica e domiciliare",
    "de": "Hinweis zu Pflege und häuslicher Betreuung",
    "es": "Aviso sobre enfermería y atención domiciliaria"
  },
  "لا يقدم RAFIQ حالياً خدمات التمريض المنزلي، ولا يستقبل طلبات العائلات أو طلبات انتساب مقدمي الرعاية لهذه الخدمات.": {
    "en": "RAFIQ does not currently provide home-nursing services and does not accept family requests or caregiver applications for these services.",
    "fr": "RAFIQ ne fournit actuellement pas de services de soins infirmiers à domicile et n’accepte pas les demandes des familles ni les candidatures de soignants pour ces services.",
    "it": "RAFIQ attualmente non offre servizi infermieristici a domicilio e non accetta richieste delle famiglie o candidature di assistenti per tali servizi.",
    "de": "RAFIQ bietet derzeit keine häuslichen Pflegedienste an und nimmt weder Familienanfragen noch Bewerbungen von Betreuungskräften für diese Leistungen an.",
    "es": "RAFIQ no ofrece actualmente servicios de enfermería a domicilio ni acepta solicitudes de familias o candidaturas de cuidadores para estos servicios."
  },
  "تقتصر فئات الدليل الطبي المعتمدة على المختبرات الطبية، والأشعة والتصوير، والعلاج الفيزيائي في المراكز، والمعدات الطبية. تُنشر بيانات المؤسسات بعد مراجعتها واعتمادها.": {
    "en": "The approved medical-directory categories are medical laboratories, radiology and imaging, centre-based physiotherapy, and medical equipment. Institution details are published after review and approval.",
    "fr": "Les catégories approuvées de l’annuaire médical sont les laboratoires, la radiologie et l’imagerie, la physiothérapie en centre et le matériel médical. Les informations des établissements sont publiées après examen et approbation.",
    "it": "Le categorie approvate dell’elenco medico sono laboratori, radiologia e diagnostica per immagini, fisioterapia nei centri e attrezzature mediche. I dati degli enti vengono pubblicati dopo verifica e approvazione.",
    "de": "Die zugelassenen Kategorien des medizinischen Verzeichnisses sind Labore, Radiologie und Bildgebung, Physiotherapie in Zentren sowie medizinische Geräte. Angaben zu Einrichtungen werden nach Prüfung und Freigabe veröffentlicht.",
    "es": "Las categorías aprobadas del directorio médico son laboratorios, radiología e imagen, fisioterapia en centros y equipos médicos. Los datos de las instituciones se publican tras su revisión y aprobación."
  },
  "هذه الصفحة محفوظة على رابطها السابق للتوضيح فقط. لا يوجد نموذج طلب أو حجز أو تسجيل عبرها.": {
    "en": "This page remains available at its former URL for clarification only. It has no request, booking or registration form.",
    "fr": "Cette page reste accessible à son ancienne adresse uniquement à titre d’information. Elle ne comporte aucun formulaire de demande, de réservation ou d’inscription.",
    "it": "Questa pagina resta disponibile al precedente indirizzo solo a scopo informativo. Non contiene moduli di richiesta, prenotazione o registrazione.",
    "de": "Diese Seite bleibt nur zur Klarstellung unter ihrer bisherigen Adresse verfügbar. Sie enthält kein Anfrage-, Buchungs- oder Registrierungsformular.",
    "es": "Esta página permanece disponible en su URL anterior solo para aclaración. No contiene formularios de solicitud, reserva ni registro."
  },
  "استكشف فئات الدليل الطبي": {
    "en": "Explore medical directory categories",
    "fr": "Découvrir les catégories de l’annuaire médical",
    "it": "Esplora le categorie dell’elenco medico",
    "de": "Kategorien des medizinischen Verzeichnisses entdecken",
    "es": "Explorar las categorías del directorio médico"
  },
  "العلاج الفيزيائي المنزلي: معلومات توعوية فقط": {
    "en": "Home physiotherapy: educational information only",
    "fr": "Physiothérapie à domicile : informations éducatives uniquement",
    "it": "Fisioterapia domiciliare: solo informazioni educative",
    "de": "Physiotherapie zu Hause: nur Informationsmaterial",
    "es": "Fisioterapia a domicilio: solo información educativa"
  },
  "معلومات توعوية عامة عن العلاج الفيزيائي المنزلي فقط. لا يقدم RAFIQ خدمات علاج منزلي أو يستقبل طلبات حجز.": {
    "en": "General educational information about home physiotherapy only. RAFIQ does not provide home treatment or accept booking requests.",
    "fr": "Informations générales à titre éducatif sur la physiothérapie à domicile uniquement. RAFIQ ne fournit pas de soins à domicile et n’accepte pas de demandes de réservation.",
    "it": "Informazioni generali a scopo educativo sulla fisioterapia domiciliare. RAFIQ non offre trattamenti a domicilio né accetta richieste di prenotazione.",
    "de": "Allgemeine Bildungsinformationen zur Physiotherapie zu Hause. RAFIQ bietet keine Behandlung zu Hause an und nimmt keine Buchungsanfragen entgegen.",
    "es": "Información educativa general sobre fisioterapia a domicilio. RAFIQ no ofrece tratamientos en el hogar ni acepta solicitudes de reserva."
  },
  "نطاق RAFIQ ودليل العلاج الفيزيائي": {
    "en": "RAFIQ scope and physiotherapy directory",
    "fr": "Périmètre de RAFIQ et annuaire de physiothérapie",
    "it": "Ambito RAFIQ ed elenco di fisioterapia",
    "de": "RAFIQ-Angebot und Physiotherapieverzeichnis",
    "es": "Alcance de RAFIQ y directorio de fisioterapia"
  },
  "هذه الصفحة مادة توعوية عامة فقط. لا ينظم RAFIQ زيارات علاج فيزيائي منزلية ولا يستقبل طلبات علاج أو حجز منزلي.": {
    "en": "This page is general educational material only. RAFIQ does not arrange home physiotherapy visits or accept home-treatment or booking requests.",
    "fr": "Cette page est uniquement un contenu éducatif général. RAFIQ n’organise pas de visites de physiothérapie à domicile et n’accepte pas de demandes de traitement ou de réservation à domicile.",
    "it": "Questa pagina è solo materiale informativo generale. RAFIQ non organizza visite di fisioterapia a domicilio e non accetta richieste di trattamento o prenotazione domiciliare.",
    "de": "Diese Seite enthält ausschließlich allgemeine Informationen. RAFIQ organisiert keine Physiotherapie-Besuche zu Hause und nimmt keine Anfragen für häusliche Behandlung oder Buchung an.",
    "es": "Esta página es solo material educativo general. RAFIQ no organiza visitas de fisioterapia a domicilio ni acepta solicitudes de tratamiento o reserva en el hogar."
  },
  "للاطلاع على دليل مراكز العلاج الفيزيائي والمعلومات المنشورة عنها، انتقل إلى صفحة الدليل المعتمدة.": {
    "en": "For the physiotherapy-centre directory and published information, visit the approved directory page.",
    "fr": "Pour consulter l’annuaire des centres de physiothérapie et les informations publiées, visitez la page de l’annuaire approuvé.",
    "it": "Per consultare l’elenco dei centri di fisioterapia e le informazioni pubblicate, visita la pagina dell’elenco approvato.",
    "de": "Das Verzeichnis der Physiotherapiezentren und die veröffentlichten Informationen finden Sie auf der freigegebenen Verzeichnisseite.",
    "es": "Para consultar el directorio de centros de fisioterapia y la información publicada, visita la página del directorio aprobado."
  },
  "دليل مراكز العلاج الفيزيائي": {
    "en": "Physiotherapy-centre directory",
    "fr": "Annuaire des centres de physiothérapie",
    "it": "Elenco dei centri di fisioterapia",
    "de": "Verzeichnis der Physiotherapiezentren",
    "es": "Directorio de centros de fisioterapia"
  },
  "معلومات عن مقدمي الرعاية": {
    "en": "Information about caregivers",
    "fr": "Informations sur les aidants",
    "it": "Informazioni sui caregiver",
    "de": "Informationen zu Betreuungskräften",
    "es": "Información sobre cuidadores"
  },
  "معلومات عن التمريض": {
    "en": "Information about nursing",
    "fr": "Informations sur les soins infirmiers",
    "it": "Informazioni sull’assistenza infermieristica",
    "de": "Informationen zur Pflege",
    "es": "Información sobre enfermería"
  },
  "معلومات توعوية عن العلاج الفيزيائي المنزلي": {
    "en": "Educational information about home physiotherapy",
    "fr": "Informations éducatives sur la physiothérapie à domicile",
    "it": "Informazioni educative sulla fisioterapia domiciliare",
    "de": "Bildungsinformationen zur Physiotherapie zu Hause",
    "es": "Información educativa sobre fisioterapia a domicilio"
  }
});

  return {
    start: start,
    setLanguage: setLanguage,
    apply: apply,
    register: register,
    translate: translate,
    langMeta: langMeta,
    isKnown: isKnown,
    detect: detect,
    LANGS: LANGS,
    get current() { return current; },
    get detected() { return detected; },
    version: '3'
  };
})();

if (typeof globalThis !== 'undefined') globalThis.RAFIQ_I18N = RAFIQ_I18N;

/* Start automatically on every public page. */
(function () {
  function boot() { try { RAFIQ_I18N.start(); } catch (e) { console.error('RAFIQ i18n boot failed', e); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;