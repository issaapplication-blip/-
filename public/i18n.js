/* ==========================================================
   RAFIQ | رفيق — language engine
   ------------------------------------------------------------
   One button at the top-left of every page, five languages.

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
if (typeof globalThis.RAFIQ_VERSION === 'undefined') globalThis.RAFIQ_VERSION = '72';

const RAFIQ_I18N = (function () {
  'use strict';

  var LANGS = [
    { code: 'ar', label: 'العربية',  flag: '🇱🇧', dir: 'rtl' },
    { code: 'en', label: 'English',  flag: '🇬🇧', dir: 'ltr' },
    { code: 'fr', label: 'Français', flag: '🇫🇷', dir: 'ltr' },
    { code: 'it', label: 'Italiano', flag: '🇮🇹', dir: 'ltr' },
    { code: 'de', label: 'Deutsch', flag: '🇩🇪', dir: 'ltr' }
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

  function loadScript(code) {
    if (bundles[code]) return Promise.resolve(bundles[code]);
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = '/js/locales/' + code + '.js?v=' + RAFIQ_VERSION;
      s.async = true;
      s.onload = function () {
        resolve(bundles[code] || null);
      };
      s.onerror = function () {
        resolve(null);          // a missing translation is not a crash
      };
      document.head.appendChild(s);
    });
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
    'دليل استخدام RAFIQ لتصفح المراكز الطبية والعروض المعتمدة في لبنان.': {en:'A guide to using RAFIQ to browse approved medical centres and offers in Lebanon.',fr:'Guide d’utilisation de RAFIQ pour consulter les centres médicaux et offres agréés au Liban.',it:'Guida all’uso di RAFIQ per consultare centri medici e offerte approvati in Libano.',de:'Anleitung zur Nutzung von RAFIQ für die Suche nach zugelassenen medizinischen Zentren und Angeboten im Libanon.'}

  };


  /* Additional exact-match translations for legacy home, application and partner-portal copy. */
  Object.assign(extraTranslations, {
  "عن منصة رفيق": {
    "en": "About RAFIQ",
    "fr": "À propos de RAFIQ",
    "it": "Informazioni su RAFIQ",
    "de": "Über RAFIQ"
  },
  "دليل المستشفيات": {
    "en": "Hospitals directory",
    "fr": "Annuaire des hôpitaux",
    "it": "Elenco degli ospedali",
    "de": "Krankenhausverzeichnis"
  },
  "دليل الأدوية والصيدليات": {
    "en": "Medicines and pharmacies directory",
    "fr": "Annuaire des médicaments et des pharmacies",
    "it": "Elenco di medicinali e farmacie",
    "de": "Verzeichnis für Medikamente und Apotheken"
  },
  "خريطة لبنان التفاعلية": {
    "en": "Interactive map of Lebanon",
    "fr": "Carte interactive du Liban",
    "it": "Mappa interattiva del Libano",
    "de": "Interaktive Libanon-Karte"
  },
  "رعاية كبار السن والعائلة": {
    "en": "Elderly and family care",
    "fr": "Soins aux personnes âgées et aux familles",
    "it": "Assistenza agli anziani e alle famiglie",
    "de": "Senioren- und Familienpflege"
  },
  "المكتبة الطبية والعلمية": {
    "en": "Medical and scientific library",
    "fr": "Bibliothèque médicale et scientifique",
    "it": "Biblioteca medica e scientifica",
    "de": "Medizinische und wissenschaftliche Bibliothek"
  },
  "مساعد سلامة الغذاء والحساسية": {
    "en": "Food safety and allergy assistant",
    "fr": "Assistant sécurité alimentaire et allergies",
    "it": "Assistente sicurezza alimentare e allergie",
    "de": "Assistent für Lebensmittelsicherheit und Allergien"
  },
  "تحدّي المشي المجتمعي": {
    "en": "Community walking challenge",
    "fr": "Défi de marche communautaire",
    "it": "Sfida di camminata della comunità",
    "de": "Community-Walking-Challenge"
  },
  "التغذية الصحية وحساب السعرات": {
    "en": "Healthy nutrition and calorie tracking",
    "fr": "Nutrition saine et suivi des calories",
    "it": "Nutrizione sana e conteggio calorie",
    "de": "Gesunde Ernährung und Kalorienzählung"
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
  "📲 تثبيت تطبيق RAFIQ": {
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
  "🗺️ خريطة لبنان التفاعلية": {
    "en": "🗺️ Interactive map of Lebanon",
    "fr": "🗺️ Carte interactive du Liban",
    "it": "🗺️ Mappa interattiva del Libano",
    "de": "🗺️ Interaktive Libanon-Karte"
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
  },
  "🗺️ استكشف خريطة لبنان": {
    "en": "🗺️ Explore the map of Lebanon",
    "fr": "🗺️ Explorer la carte du Liban",
    "it": "🗺️ Esplora la mappa del Libano",
    "de": "🗺️ Karte des Libanon erkunden"
  },
  "📚 افتح المكتبة الطبية وابحث الآن": {
    "en": "📚 Open the medical library and search now",
    "fr": "📚 Ouvrir la bibliothèque médicale et lancer une recherche",
    "it": "📚 Apri la biblioteca medica e cerca ora",
    "de": "📚 Medizinische Bibliothek öffnen und jetzt suchen"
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
  "RAFIQ | رفيق — نصل بالحب والأمان لرعاية العائلة": {
    "en": "RAFIQ | Connecting families through care and safety",
    "fr": "RAFIQ | Relier les familles par le soin et la sécurité",
    "it": "RAFIQ | Unire le famiglie attraverso cura e sicurezza",
    "de": "RAFIQ | Familien durch Fürsorge und Sicherheit verbinden"
  },
  "🧪 المختبرات الطبية": {
    "en": "🧪 Medical laboratories",
    "fr": "🧪 Laboratoires médicaux",
    "it": "🧪 Laboratori medici",
    "de": "🧪 Medizinische Labore"
  },
  "🩻 مراكز الأشعة والتصوير الطبي": {
    "en": "🩻 Radiology and medical imaging centres",
    "fr": "🩻 Centres de radiologie et d’imagerie médicale",
    "it": "🩻 Centri di radiologia e diagnostica per immagini",
    "de": "🩻 Radiologie- und Bildgebungszentren"
  },
  "🦿 مراكز العلاج الفيزيائي": {
    "en": "🦿 Physiotherapy centres",
    "fr": "🦿 Centres de physiothérapie",
    "it": "🦿 Centri di fisioterapia",
    "de": "🦿 Physiotherapiezentren"
  },
  "🦽 بيع وتأجير المعدات الطبية": {
    "en": "🦽 Medical equipment sales and rental",
    "fr": "🦽 Vente et location de matériel médical",
    "it": "🦽 Vendita e noleggio di attrezzature mediche",
    "de": "🦽 Verkauf und Vermietung medizinischer Geräte"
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
  "التواصل مع إدارة RAFIQ": {
    "en": "Contact RAFIQ management",
    "fr": "Contacter l’administration RAFIQ",
    "it": "Contatta la direzione RAFIQ",
    "de": "RAFIQ-Verwaltung kontaktieren"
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
  "أدخل البريد الإلكتروني الذي قدمته إدارة المؤسسة وكلمة مرور تختارها. إنشاء الحساب لا يمنح صلاحية الدخول تلقائياً؛ يجب أن تربط إدارة RAFIQ الحساب بالمؤسسة بعد التحقق من الطلب.": {
    "en": "Enter the email address provided by the institution’s management and choose a password. Creating an account does not grant access automatically; RAFIQ management must link it to the institution after verifying the request.",
    "fr": "Saisissez l’adresse e-mail fournie par la direction de l’établissement et choisissez un mot de passe. La création du compte ne donne pas automatiquement accès : l’administration RAFIQ doit le rattacher à l’établissement après vérification de la demande.",
    "it": "Inserisci l’indirizzo e-mail fornito dalla direzione dell’ente e scegli una password. La creazione dell’account non concede automaticamente l’accesso: la direzione RAFIQ deve collegarlo all’ente dopo aver verificato la richiesta.",
    "de": "Geben Sie die von der Einrichtungsleitung mitgeteilte E-Mail-Adresse ein und wählen Sie ein Passwort. Die Kontoerstellung gewährt nicht automatisch Zugriff; die RAFIQ-Verwaltung muss das Konto nach Prüfung der Anfrage mit der Einrichtung verknüpfen."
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
  "وضع إشرافي للمدير المعتمد عبر Google. عرض شامل للاتفاقات والإحالات والتسويات؛ لا يسمح بتعديل بيانات المراكز أو تنفيذ معاملات نيابة عنها.": {
    "en": "Supervisor mode for the Google-authorized manager. View agreements, referrals and settlements; editing centre details or carrying out transactions on their behalf is not permitted.",
    "fr": "Mode de supervision réservé au responsable autorisé via Google. Consultation des accords, orientations et règlements ; aucune modification des centres ni transaction en leur nom n’est autorisée.",
    "it": "Modalità di supervisione per il responsabile autorizzato tramite Google. Consultazione di accordi, referral e pagamenti; non è consentito modificare i dati dei centri o effettuare transazioni per loro conto.",
    "de": "Aufsichtsmodus für die über Google autorisierte Verwaltung. Vereinbarungen, Überweisungen und Abrechnungen können eingesehen werden; Änderungen an Zentren oder Transaktionen in ihrem Namen sind nicht zulässig."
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
  "استخدم كاميرا الهاتف لمسح رمز QR الذي أصدرته إدارة RAFIQ. تأكد من ظهور اسم مؤسستك قبل تأكيد المعاملة.": {
    "en": "Use your phone camera to scan the QR code issued by RAFIQ management. Confirm that your institution’s name appears before completing the transaction.",
    "fr": "Utilisez l’appareil photo de votre téléphone pour scanner le QR code émis par l’administration RAFIQ. Vérifiez que le nom de votre établissement apparaît avant de confirmer la transaction.",
    "it": "Usa la fotocamera del telefono per scansionare il codice QR emesso dalla direzione RAFIQ. Verifica che il nome del tuo ente appaia prima di confermare la transazione.",
    "de": "Scannen Sie den von der RAFIQ-Verwaltung ausgestellten QR-Code mit Ihrer Handykamera. Prüfen Sie vor Abschluss der Transaktion, ob der Name Ihrer Einrichtung angezeigt wird."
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
  "يمكن أيضاً فتح رابط QR أو إدخال الرمز يدوياً.": {
    "en": "You can also open the QR link or enter the code manually.",
    "fr": "Vous pouvez également ouvrir le lien QR ou saisir le code manuellement.",
    "it": "Puoi anche aprire il lien QR o inserire il codice manualmente.",
    "de": "Sie können auch den QR-Link öffnen oder den Code manuell eingeben."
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
  "يحسب النظام الخصم والرسوم تلقائياً حسب الاتفاق المعتمد. لا يمكن تعديل نسب الخصم من هذه الصفحة.": {
    "en": "The system calculates discounts and fees automatically according to the approved agreement. Discount rates cannot be changed on this page.",
    "fr": "Le système calcule automatiquement les réductions et frais selon l’accord approuvé. Les taux ne peuvent pas être modifiés sur cette page.",
    "it": "Il sistema calcola automaticamente sconti e commissioni secondo l’accordo approvato. Le percentuali non possono essere modificate in questa pagina.",
    "de": "Das System berechnet Rabatte und Gebühren automatisch gemäß der genehmigten Vereinbarung. Rabattsätze können auf dieser Seite nicht geändert werden."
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
  "تعرض هذه الكشوف العمليات من إقفال الساعة 16:00 في اليوم السابق حتى إقفال الساعة 16:00 في التاريخ الموضح. إذا كان عقد مؤسستكم أسبوعياً فلن تظهر كشوف يومية مستحقة.": {
    "en": "These statements cover transactions from the previous day’s 16:00 closing to the 16:00 closing on the displayed date. Daily amounts due are not shown if your institution has a weekly settlement contract.",
    "fr": "Ces relevés couvrent les opérations entre la clôture de 16 h la veille et celle de 16 h à la date indiquée. Aucun montant quotidien dû n’apparaît si votre établissement dispose d’un règlement hebdomadaire.",
    "it": "Questi rendiconti comprendono le operazioni dalla chiusura delle 16:00 del giorno precedente alla chiusura delle 16:00 della data indicata. Se il contratto prevede un saldo settimanale, non saranno mostrati importi giornalieri dovuti.",
    "de": "Diese Abrechnungen umfassen Transaktionen vom Vortagesschluss um 16:00 Uhr bis zum Schluss um 16:00 Uhr am angegebenen Datum. Bei wöchentlicher Abrechnung werden keine täglichen Fälligkeiten angezeigt."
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
  "تعرض هذه الصفحة المبالغ المستحقة على المؤسسة وفق الاتفاق. التحويل الفعلي يتم عبر وسيلة الدفع المتفق عليها، وتؤكد الإدارة استلامه.": {
    "en": "This page shows amounts due from the institution under the agreement. The actual transfer is made through the agreed payment method, and management confirms receipt.",
    "fr": "Cette page affiche les montants dus par l’établissement selon l’accord. Le virement est effectué par le moyen de paiement convenu et sa réception est confirmée par l’administration.",
    "it": "Questa pagina mostra gli importi dovuti dall’ente secondo l’accordo. Il trasferimento effettivo avviene tramite il metodo di pagamento concordato e la direzione ne conferma la ricezione.",
    "de": "Diese Seite zeigt die gemäß Vereinbarung von der Einrichtung geschuldeten Beträge. Die Überweisung erfolgt über die vereinbarte Zahlungsmethode; der Eingang wird von der Verwaltung bestätigt."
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
  "الخدمة المطلوبة:": {
    "en": "Requested service:",
    "fr": "Service demandé :",
    "it": "Servizio richiesto:",
    "de": "Angeforderte Leistung:"
  },
  "الخصم المعتمد للعميل:": {
    "en": "Approved customer discount:",
    "fr": "Réduction client approuvée :",
    "it": "Sconto cliente approvato:",
    "de": "Genehmigter Kundenrabatt:"
  },
  "نسبة الاتفاق الكلية:": {
    "en": "Total agreed rate:",
    "fr": "Taux total convenu :",
    "it": "Percentuale totale concordata:",
    "de": "Vereinbarter Gesamtsatz:"
  },
  "الأسعار/التفاصيل المعتمدة:": {
    "en": "Approved prices/details:",
    "fr": "Prix/détails approuvés :",
    "it": "Prezzi/dettagli approvati:",
    "de": "Genehmigte Preise/Details:"
  },
  "الشروط:": {
    "en": "Terms:",
    "fr": "Conditions :",
    "it": "Condizioni:",
    "de": "Bedingungen:"
  },
  "تم تسجيل المعاملة بنجاح.": {
    "en": "The transaction was recorded successfully.",
    "fr": "La transaction a été enregistrée avec succès.",
    "it": "La transazione è stata registrata correttamente.",
    "de": "Die Transaktion wurde erfolgreich erfasst."
  },
  "المبلغ الذي يدفعه العميل:": {
    "en": "Amount payable by customer:",
    "fr": "Montant à payer par le client :",
    "it": "Importo dovuto dal cliente:",
    "de": "Vom Kunden zu zahlender Betrag:"
  },
  "مستحق RAFIQ على المؤسسة:": {
    "en": "Amount due to RAFIQ from the institution:",
    "fr": "Montant dû à RAFIQ par l’établissement :",
    "it": "Importo dovuto a RAFIQ dall’ente:",
    "de": "Von der Einrichtung an RAFIQ geschuldeter Betrag:"
  },
  "صافي المؤسسة بعد احتساب الخصم وحصة RAFIQ:": {
    "en": "Institution net after discount and RAFIQ share:",
    "fr": "Net de l’établissement après réduction et part de RAFIQ :",
    "it": "Netto dell’ente dopo sconto e quota RAFIQ:",
    "de": "Netto der Einrichtung nach Rabatt und RAFIQ-Anteil:"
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
    var attrs = ['title','alt','aria-label','content'];
    var els = document.querySelectorAll('[title],[alt],[aria-label],meta[name="description"],meta[property^="og:"]');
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

    // placeholder attributes, so inputs are never in the wrong language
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
        ? 'The navigation is translated, but the text of this page is still in Arabic.'
        : 'Some sections on this page are still shown in Arabic.');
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

    if (!host.querySelector('.topbar-menu')) {
      var details = document.createElement('details');
      details.className = 'menu topbar-menu';
      var summary = document.createElement('summary');
      summary.setAttribute('aria-label', 'القائمة');
      summary.textContent = '⋮';
      var panel = document.createElement('div');
      panel.className = 'menu-panel';
      var links = [
        ['الرئيسية', '/'],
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
        setLanguage(L.code);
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

  function setLanguage(code) {
    var run = function () {
      var r = apply(code);
      var w = document.querySelector('.ra-lang');
      if (w) paintButton(w.querySelector('.ra-lang-btn'), w.querySelector('.ra-lang-menu'),
                         w.querySelector('.note'), code);
      return r;
    };
    if (bundles[code] || code === DEFAULT) return run();
    return loadScript(code).then(function () { return run(); });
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
      var r = setLanguage(want);
      r.auto = auto;
      r.detected = detected;
      return r;
    });
  }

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