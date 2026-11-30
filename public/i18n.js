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
      en:'Centre names, advertisements, prices and offers are published only after administrative review and approval. Discounts depend on the service and the centre’s actual price; no standard rate or code is offered before approval. Each approved code is unique to its offer. Any usage limit must be stated in the approved terms for that offer.',
      fr:'Les noms des centres, publicités, prix et offres ne sont publiés qu’après examen et approbation de l’administration. Les réductions varient selon le service et le prix réel du centre ; aucun taux ni code standard n’est proposé avant validation. Chaque code approuvé est unique à son offre. Toute limite d’utilisation doit figurer dans les conditions approuvées de l’offre.',
      it:'Nomi dei centri, annunci, prezzi e offerte vengono pubblicati solo dopo la verifica e l’approvazione dell’amministrazione. Gli sconti variano in base al servizio e al prezzo effettivo del centro; non esistono percentuali o codici standard prima dell’approvazione. Ogni codice approvato è univoco per la propria offerta. Eventuali limiti di utilizzo devono essere indicati nelle condizioni approvate.',
      de:'Namen von Zentren, Anzeigen, Preise und Angebote werden erst nach Prüfung und Freigabe durch die Verwaltung veröffentlicht. Rabatte richten sich nach Leistung und tatsächlichem Preis des Zentrums; vor der Freigabe gibt es weder einen Einheitssatz noch einen Code. Jeder genehmigte Code ist dem jeweiligen Angebot eindeutig zugeordnet. Nutzungslimits müssen ausdrücklich in den genehmigten Bedingungen stehen.'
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
    'يصدر الكود بعد اعتماد الإدارة لقيمة الخصم وشروطه والمركز. الكود فريد للعرض، ولا يعني ذلك أنه مخصص لاستخدام واحد. تُذكر أي حدود للاستخدام ضمن شروط العرض المعتمدة.': {en:'A code is issued only after management approves the discount amount, terms and centre. The code is unique to the offer; this does not mean it is limited to one redemption. Any usage limit must be stated in the approved offer terms.',fr:'Le code est émis uniquement après validation par l’administration du montant, des conditions et du centre. Le code est unique à l’offre ; cela ne signifie pas qu’il est limité à une seule utilisation. Toute limite doit figurer dans les conditions approuvées.',it:'Il codice viene emesso solo dopo l’approvazione dell’importo, delle condizioni e del centro da parte dell’amministrazione. Il codice è univoco per l’offerta; ciò non significa che sia limitato a un solo utilizzo. Eventuali limiti devono figurare nelle condizioni approvate.',de:'Der Code wird erst ausgestellt, nachdem die Verwaltung Rabattbetrag, Bedingungen und Zentrum freigegeben hat. Der Code ist dem Angebot eindeutig zugeordnet; das bedeutet nicht, dass er nur einmal eingelöst werden kann. Nutzungslimits müssen in den genehmigten Bedingungen stehen.'},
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
    'يجب اعتماد أي خصم أو كود من الإدارة. الكود فريد للعرض، ولا يُفترض أنه أحادي الاستخدام؛ تُحدد حدود الاستخدام صراحةً في شروط العرض المعتمدة.': {en:'Any discount or code must be approved by management. Each code is unique to its offer; redemption limits are only applied when explicitly stated in the approved terms.',fr:'Toute réduction ou code doit être approuvé par l’administration. Chaque code est unique à son offre ; une limite d’utilisation ne s’applique que si elle est explicitement indiquée dans les conditions approuvées.',it:'Qualsiasi sconto o codice deve essere approvato dall’amministrazione. Ogni codice è univoco per la propria offerta; i limiti di utilizzo si applicano solo se indicati esplicitamente nelle condizioni approvate.',de:'Jeder Rabatt oder Code muss von der Verwaltung freigegeben werden. Jeder Code ist dem Angebot eindeutig zugeordnet; Einlösungslimits gelten nur, wenn sie ausdrücklich in den genehmigten Bedingungen stehen.'},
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


    'دليل RAFIQ للمستشفيات في لبنان': {en:'RAFIQ hospital directory in Lebanon',fr:'Annuaire des hôpitaux RAFIQ au Liban',it:'Elenco degli ospedali RAFIQ in Libano',de:'RAFIQ-Krankenhausverzeichnis im Libanon'},
    'يسهّل الوصول إلى العناوين وأرقام الهواتف المنشورة، ويعرض أيضاً العروض والخصومات التي تعتمدها الإدارة وتنشرها للمراكز الطبية. تُضاف بيانات بقية الفئات بعد التحقق من المراكز واعتماد معلوماتها.': {en:'Find published hospital addresses and phone numbers, and browse the offers and discounts approved and published by RAFIQ management for medical centres. Other directory categories are added after centre details have been verified and approved.',fr:'Consultez les adresses et numéros publiés des hôpitaux, ainsi que les offres et réductions approuvées et publiées par l’administration RAFIQ pour les centres médicaux. Les autres catégories sont ajoutées après vérification et approbation des informations.',it:'Consulta indirizzi e numeri pubblicati degli ospedali e le offerte e gli sconti approvati e pubblicati dalla direzione RAFIQ per i centri medici. Le altre categorie vengono aggiunte dopo la verifica e l’approvazione dei dati.',de:'Finden Sie veröffentlichte Krankenhausadressen und Telefonnummern sowie die von der RAFIQ-Verwaltung genehmigten und veröffentlichten Angebote und Rabatte medizinischer Zentren. Weitere Verzeichniskategorien werden nach Prüfung und Freigabe der Angaben ergänzt.'},
    'رفيق | RAFIQ 🇱🇧': {en:'RAFIQ | Lebanon 🇱🇧',fr:'RAFIQ | Liban 🇱🇧',it:'RAFIQ | Libano 🇱🇧',de:'RAFIQ | Libanon 🇱🇧'},
    'ابحث عن المستشفيات في لبنان حسب المحافظة، واطلع على العنوان المتاح وأرقام الهاتف المنشورة.': {en:'Search hospitals in Lebanon by governorate and view available addresses and published phone numbers.',fr:'Recherchez des hôpitaux au Liban par gouvernorat et consultez les adresses disponibles et les numéros publiés.',it:'Cerca gli ospedali in Libano per governatorato e consulta gli indirizzi disponibili e i numeri pubblicati.',de:'Suchen Sie Krankenhäuser im Libanon nach Gouvernement und sehen Sie verfügbare Adressen und veröffentlichte Telefonnummern.'},
    'عرض المستشفيات': {en:'View hospitals',fr:'Voir les hôpitaux',it:'Visualizza gli ospedali',de:'Krankenhäuser anzeigen'},
    'عرض الفئة': {en:'View category',fr:'Voir la catégorie',it:'Visualizza la categoria',de:'Kategorie anzeigen'},
    'تفاصيل خدمة CV': {en:'CV service details',fr:'Détails du service CV',it:'Dettagli del servizio CV',de:'Details zum Lebenslauf-Service'},
    '🤖 بوت Telegram': {en:'🤖 Telegram bot',fr:'🤖 Bot Telegram',it:'🤖 Bot Telegram',de:'🤖 Telegram-Bot'},
    '📢 قناة Telegram': {en:'📢 Telegram channel',fr:'📢 Canal Telegram',it:'📢 Canale Telegram',de:'📢 Telegram-Kanal'},
    '📢 قناة WhatsApp': {en:'📢 WhatsApp channel',fr:'📢 Canal WhatsApp',it:'📢 Canale WhatsApp',de:'📢 WhatsApp-Kanal'},
    '👥 مجموعة WhatsApp الأولى': {en:'👥 WhatsApp group 1',fr:'👥 Groupe WhatsApp 1',it:'👥 Gruppo WhatsApp 1',de:'👥 WhatsApp-Gruppe 1'},
    '👥 مجموعة WhatsApp الثانية': {en:'👥 WhatsApp group 2',fr:'👥 Groupe WhatsApp 2',it:'👥 Gruppo WhatsApp 2',de:'👥 WhatsApp-Gruppe 2'},
    '💬 WhatsApp الإدارة': {en:'💬 WhatsApp management',fr:'💬 WhatsApp de l’administration',it:'💬 WhatsApp amministrazione',de:'💬 WhatsApp der Verwaltung'},
    'RAFIQ | رفيق': {en:'RAFIQ | Rafiq',fr:'RAFIQ | Rafiq',it:'RAFIQ | Rafiq',de:'RAFIQ | Rafiq'},
    '📲 تثبيت تطبيق رفيق': {en:'📲 Install the RAFIQ app',fr:'📲 Installer l’application RAFIQ',it:'📲 Installa l’app RAFIQ',de:'📲 RAFIQ-App installieren'},
    '🗺️ استكشف خريطة لبنان': {en:'🗺️ Explore the map of Lebanon',fr:'🗺️ Explorer la carte du Liban',it:'🗺️ Esplora la mappa del Libano',de:'🗺️ Karte des Libanon erkunden'},
    '🏥 المستشفيات': {en:'🏥 Hospitals',fr:'🏥 Hôpitaux',it:'🏥 Ospedali',de:'🏥 Krankenhäuser'},
    'دليل المستشفيات المدرجة في مصدر وزارة الصحة، مع أرقام الاتصال والعناوين المتاحة.': {en:'A directory of hospitals listed by the Ministry of Public Health, with available contact numbers and addresses.',fr:'Un annuaire des hôpitaux répertoriés par le ministère de la Santé publique, avec les numéros de contact et adresses disponibles.',it:'Un elenco degli ospedali presenti nelle fonti del Ministero della Salute pubblica, con numeri di contatto e indirizzi disponibili.',de:'Ein Verzeichnis der im Gesundheitsministerium aufgeführten Krankenhäuser mit verfügbaren Kontaktnummern und Adressen.'},
    'فتح دليل المستشفيات': {en:'Open hospital directory',fr:'Ouvrir l’annuaire des hôpitaux',it:'Apri l’elenco degli ospedali',de:'Krankenhausverzeichnis öffnen'},
    '🩻 الأشعة والتصوير': {en:'🩻 Radiology and imaging',fr:'🩻 Radiologie et imagerie',it:'🩻 Radiologia e diagnostica per immagini',de:'🩻 Radiologie und Bildgebung'},
    'ملاحظة حول دقة العناوين:': {en:'Note on address accuracy:',fr:'Remarque sur la précision des adresses :',it:'Nota sulla precisione degli indirizzi:',de:'Hinweis zur Genauigkeit der Adressen:'},
    'بعض السجلات المتاحة من دليل الوزارة تعرض المنطقة أو القضاء فقط، وليس اسم الشارع ورقم المبنى. لذلك نعرض مستوى العنوان المتاح كما ورد في المصدر، ولا نخترع عنواناً تفصيلياً أو إحداثيات.': {en:'Some records in the Ministry directory provide only an area or district, not a street name and building number. RAFIQ displays the address at the level supplied by the source and does not invent street details or coordinates.',fr:'Certaines fiches de l’annuaire du ministère indiquent uniquement la région ou le district, sans rue ni numéro de bâtiment. RAFIQ affiche le niveau de précision fourni par la source et n’invente ni adresse détaillée ni coordonnées.',it:'Alcuni record dell’elenco ministeriale indicano solo l’area o il distretto, senza via e numero civico. RAFIQ mostra il livello di dettaglio disponibile nella fonte e non inventa indirizzi o coordinate.',de:'Einige Einträge im Verzeichnis des Ministeriums enthalten nur Gebiet oder Bezirk, keine Straße und Hausnummer. RAFIQ zeigt die Genauigkeit der Quelle an und erfindet keine detaillierten Adressen oder Koordinaten.'},
    'تُحدّث بيانات كل مستشفى عند التحقق من العنوان التفصيلي معه.': {en:'Each hospital record is updated when its detailed address has been verified with the hospital.',fr:'Les informations de chaque hôpital sont mises à jour après vérification de son adresse détaillée auprès de celui-ci.',it:'I dati di ogni ospedale vengono aggiornati dopo averne verificato l’indirizzo dettagliato direttamente con la struttura.',de:'Die Angaben zu jedem Krankenhaus werden aktualisiert, sobald die genaue Adresse mit dem Krankenhaus überprüft wurde.'},
    'مصدر بيانات الدفعة الأولى: دليل المنشآت الصحية — وزارة الصحة العامة اللبنانية. إدراج المستشفى في هذا الدليل لا يعني وجود شراكة تجارية أو اعتماد إعلان أو خصم من RAFIQ.': {en:'Initial data source: the Lebanese Ministry of Public Health health-facilities directory. Listing a hospital does not imply a commercial partnership, an approved advertisement, or a RAFIQ discount.',fr:'Source initiale : annuaire des établissements de santé du ministère libanais de la Santé publique. La présence d’un hôpital dans cet annuaire ne signifie ni partenariat commercial, ni publicité approuvée, ni réduction RAFIQ.',it:'Fonte iniziale: elenco delle strutture sanitarie del Ministero della Salute pubblica libanese. La presenza di un ospedale nell’elenco non implica una partnership commerciale, una pubblicità approvata o uno sconto RAFIQ.',de:'Erste Datenquelle: Verzeichnis der Gesundheitseinrichtungen des libanesischen Gesundheitsministeriums. Ein Eintrag bedeutet weder eine geschäftliche Partnerschaft noch eine genehmigte Anzeige oder einen RAFIQ-Rabatt.'},
    'دليل المستشفيات الحكومية — وزارة الصحة': {en:'Public hospital directory — Ministry of Health',fr:'Annuaire des hôpitaux publics — ministère de la Santé',it:'Elenco degli ospedali pubblici — Ministero della Salute',de:'Verzeichnis öffentlicher Krankenhäuser — Gesundheitsministerium'},
    'مصدر المستشفيات الخاصة — صفحة 1': {en:'Private hospital source — page 1',fr:'Source des hôpitaux privés — page 1',it:'Fonte ospedali privati — pagina 1',de:'Quelle für private Krankenhäuser — Seite 1'},
    'مصدر الوزارة — صفحة 2': {en:'Ministry source — page 2',fr:'Source du ministère — page 2',it:'Fonte ministeriale — pagina 2',de:'Quelle des Ministeriums — Seite 2'},
    'يُصدر رمز الكوبون بعد اعتماد الإدارة للخصم وشروطه والمركز. يكون الرمز فريداً لهذا العرض، ولا يُفترض أنه أحادي الاستخدام؛ وتُذكر أي حدود للاستخدام صراحةً ضمن الشروط المعتمدة.': {en:'A coupon code is issued after management approves the discount, its terms, and the centre. The code is unique to that offer and is not automatically single-use; any redemption limit must be stated explicitly in the approved terms.',fr:'Un code promo est émis après approbation par l’administration de la réduction, de ses conditions et du centre. Le code est propre à cette offre et n’est pas automatiquement à usage unique ; toute limite doit être indiquée explicitement dans les conditions approuvées.',it:'Il codice coupon viene emesso dopo l’approvazione da parte della direzione dello sconto, delle condizioni e del centro. Il codice è univoco per l’offerta e non è automaticamente monouso; ogni limite deve essere indicato esplicitamente nelle condizioni approvate.',de:'Ein Gutscheincode wird ausgegeben, nachdem die Verwaltung Rabatt, Bedingungen und Zentrum genehmigt hat. Der Code ist dem Angebot eindeutig zugeordnet und nicht automatisch einmalig einlösbar; ein Nutzungslimit muss ausdrücklich in den genehmigten Bedingungen stehen.'},
    'تصفح المراكز الطبية بحسب المنطقة:': {en:'Browse medical centres by region:',fr:'Parcourir les centres médicaux par région :',it:'Consulta i centri medici per area:',de:'Medizinische Zentren nach Region durchsuchen:'},
    'المحافظة → القضاء → المنطقة / البلدة / المحلة': {en:'Governorate → district → area / town / locality',fr:'Gouvernorat → district → région / ville / localité',it:'Governatorato → distretto → area / città / località',de:'Gouvernement → Bezirk → Gebiet / Stadt / Ortsteil'},
    'مساعد رفيق': {en:'RAFIQ assistant',fr:'Assistant RAFIQ',it:'Assistente RAFIQ',de:'RAFIQ-Assistent'},
    'مساعد رفيق الإرشادي': {en:'RAFIQ information assistant',fr:'Assistant d’information RAFIQ',it:'Assistente informativo RAFIQ',de:'RAFIQ-Informationsassistent'},
    'اسأل عن خدمات RAFIQ، دليل المراكز، خدمات CV وCover Letters، أو كيفية التواصل معنا.': {en:'Ask about RAFIQ services, the centre directory, CV and cover-letter services, or how to contact us.',fr:'Posez vos questions sur les services RAFIQ, l’annuaire des centres, les CV et lettres de motivation ou nos coordonnées.',it:'Chiedi informazioni sui servizi RAFIQ, sull’elenco dei centri, sui CV e sulle lettere di presentazione o su come contattarci.',de:'Fragen Sie nach RAFIQ-Diensten, dem Zentrumsverzeichnis, Lebensläufen und Anschreiben oder unseren Kontaktmöglichkeiten.'},
    'مرحباً بك في رفيق. يمكنني إرشادك إلى صفحات الخدمات والمعلومات المتاحة. اختر موضوعاً أو اكتب سؤالك.': {en:'Welcome to RAFIQ. I can guide you to available service and information pages. Choose a topic or type your question.',fr:'Bienvenue chez RAFIQ. Je peux vous orienter vers les pages de services et d’informations disponibles. Choisissez un sujet ou écrivez votre question.',it:'Benvenuto su RAFIQ. Posso guidarti alle pagine dei servizi e alle informazioni disponibili. Scegli un argomento o scrivi la tua domanda.',de:'Willkommen bei RAFIQ. Ich kann Sie zu verfügbaren Service- und Informationsseiten führen. Wählen Sie ein Thema oder schreiben Sie Ihre Frage.'},
    'المختبرات': {en:'Laboratories',fr:'Laboratoires',it:'Laboratori',de:'Labore'},
    'CV وCover Letters': {en:'CVs and cover letters',fr:'CV et lettres de motivation',it:'CV e lettere di presentazione',de:'Lebensläufe und Anschreiben'},
    'سياسة الخصومات': {en:'Discount policy',fr:'Politique de réduction',it:'Politica degli sconti',de:'Rabattrichtlinie'},
    'اكتب سؤالك هنا…': {en:'Type your question here…',fr:'Écrivez votre question ici…',it:'Scrivi qui la tua domanda…',de:'Schreiben Sie hier Ihre Frage…'},
    'إرسال': {en:'Send',fr:'Envoyer',it:'Invia',de:'Senden'},
    'تواصل مباشر مع إدارة رفيق': {en:'Contact RAFIQ management directly',fr:'Contacter directement l’administration RAFIQ',it:'Contatta direttamente la direzione RAFIQ',de:'RAFIQ-Verwaltung direkt kontaktieren'},
    'اختر المنصة المناسبة. تفتح الروابط المحادثة أو القناة أو المجموعة مباشرة بحسب نوع الرابط، وقد يتطلب الانضمام إلى المجموعات قبول الدعوة.': {en:'Choose the appropriate platform. Links open the relevant chat, channel, or group. Joining a group may require accepting an invitation.',fr:'Choisissez la plateforme souhaitée. Les liens ouvrent la conversation, le canal ou le groupe correspondant. L’accès à un groupe peut nécessiter l’acceptation d’une invitation.',it:'Scegli la piattaforma desiderata. I link aprono la chat, il canale o il gruppo corrispondente. Per entrare in un gruppo potrebbe essere necessario accettare un invito.',de:'Wählen Sie die passende Plattform. Die Links öffnen den jeweiligen Chat, Kanal oder die Gruppe. Für den Gruppenbeitritt kann eine Einladung erforderlich sein.'},
    'مراسلة بوت RAFIQ على Telegram': {en:'Message the RAFIQ Telegram bot',fr:'Écrire au bot Telegram RAFIQ',it:'Scrivi al bot Telegram RAFIQ',de:'Dem RAFIQ-Telegram-Bot schreiben'},
    'فتح مجموعة RAFIQ على Telegram': {en:'Open the RAFIQ Telegram group',fr:'Ouvrir le groupe Telegram RAFIQ',it:'Apri il gruppo Telegram RAFIQ',de:'RAFIQ-Telegram-Gruppe öffnen'},
    'رابط دعم قناة RAFIQ على Telegram': {en:'Support the RAFIQ Telegram channel',fr:'Soutenir le canal Telegram RAFIQ',it:'Sostieni il canale Telegram RAFIQ',de:'Den RAFIQ-Telegram-Kanal unterstützen'},
    'مراسلة الإدارة عبر WhatsApp الخاص': {en:'Message management on WhatsApp',fr:'Contacter l’administration sur WhatsApp',it:'Contatta la direzione su WhatsApp',de:'Verwaltung per WhatsApp kontaktieren'},
    'قناة RAFIQ على WhatsApp': {en:'RAFIQ WhatsApp channel',fr:'Canal WhatsApp RAFIQ',it:'Canale WhatsApp RAFIQ',de:'RAFIQ-WhatsApp-Kanal'},
    'مجموعة WhatsApp الأولى': {en:'WhatsApp group 1',fr:'Groupe WhatsApp 1',it:'Gruppo WhatsApp 1',de:'WhatsApp-Gruppe 1'},
    'مجموعة WhatsApp الثانية': {en:'WhatsApp group 2',fr:'Groupe WhatsApp 2',it:'Gruppo WhatsApp 2',de:'WhatsApp-Gruppe 2'},
    'دليل الخدمات': {en:'Service directory',fr:'Annuaire des services',it:'Elenco dei servizi',de:'Dienstleistungsverzeichnis'},
    'مساعد رفيق الإرشادي للتعريف بخدمات المنصة ودليل المراكز وخدمات CV وCover Letters.': {en:'RAFIQ information assistant for platform services, the centre directory, CVs and cover letters.',fr:'Assistant RAFIQ pour présenter les services de la plateforme, l’annuaire des centres, les CV et les lettres de motivation.',it:'Assistente RAFIQ per presentare i servizi della piattaforma, l’elenco dei centri, i CV e le lettere di presentazione.',de:'RAFIQ-Informationsassistent für Plattformdienste, Zentrumsverzeichnis, Lebensläufe und Anschreiben.'},
    'دليل المستشفيات في لبنان | RAFIQ': {en:'Hospital directory in Lebanon | RAFIQ',fr:'Annuaire des hôpitaux au Liban | RAFIQ',it:'Elenco degli ospedali in Libano | RAFIQ',de:'Krankenhausverzeichnis im Libanon | RAFIQ'},
    'مساعد رفيق | RAFIQ': {en:'RAFIQ assistant | RAFIQ',fr:'Assistant RAFIQ | RAFIQ',it:'Assistente RAFIQ | RAFIQ',de:'RAFIQ-Assistent | RAFIQ'},


    '🏥 دليل المستشفيات': {en:'🏥 Hospital directory',fr:'🏥 Annuaire des hôpitaux',it:'🏥 Elenco degli ospedali',de:'🏥 Krankenhausverzeichnis'},
    '🗺️ خريطة لبنان التفاعلية': {en:'🗺️ Interactive map of Lebanon',fr:'🗺️ Carte interactive du Liban',it:'🗺️ Mappa interattiva del Libano',de:'🗺️ Interaktive Karte des Libanon'},
    '🗺️ استكشف خريطة لبنان التفاعلية': {en:'🗺️ Explore the interactive map of Lebanon',fr:'🗺️ Explorer la carte interactive du Liban',it:'🗺️ Esplora la mappa interattiva del Libano',de:'🗺️ Interaktive Karte des Libanon erkunden'},
    'دليل المستشفيات مرتبط حالياً بمصدر بيانات وزارة الصحة. أما المختبرات والأشعة والعلاج الفيزيائي والمعدات الطبية فتُعرض معلوماتها بعد مراجعة بيانات المراكز واعتمادها. وتظهر في الصفحة الرئيسية العروض والخصومات التي وافقت عليها الإدارة ونشرتها. لا يستقبل الموقع طلبات رعاية منزلية أو انتساب أو توظيف أو حجوزات.': {en:'The hospital directory is currently linked to Ministry of Health data. Information about laboratories, radiology, physiotherapy, and medical equipment is displayed after centre details are reviewed and approved. The homepage shows offers and discounts approved and published by management. The website does not accept home-care requests, registrations, job applications, or bookings.',fr:'L’annuaire des hôpitaux est actuellement relié aux données du ministère de la Santé. Les informations sur les laboratoires, la radiologie, la physiothérapie et le matériel médical sont affichées après vérification et approbation des centres. La page d’accueil présente les offres et réductions approuvées et publiées par l’administration. Le site n’accepte pas de demandes de soins à domicile, d’inscriptions, de candidatures ni de réservations.',it:'L’elenco degli ospedali è attualmente collegato ai dati del Ministero della Salute. Le informazioni su laboratori, radiologia, fisioterapia e attrezzature mediche vengono pubblicate dopo la verifica e l’approvazione dei centri. La homepage mostra le offerte e gli sconti approvati e pubblicati dalla direzione. Il sito non accetta richieste di assistenza domiciliare, registrazioni, candidature o prenotazioni.',de:'Das Krankenhausverzeichnis ist derzeit mit Daten des Gesundheitsministeriums verknüpft. Informationen zu Laboren, Radiologie, Physiotherapie und medizinischen Geräten werden nach Prüfung und Freigabe der Zentren angezeigt. Die Startseite zeigt von der Verwaltung genehmigte und veröffentlichte Angebote und Rabatte. Die Website nimmt keine häuslichen Pflegeanfragen, Registrierungen, Bewerbungen oder Buchungen entgegen.'},
    'RAFIQ | رفيق — دليل المستشفيات في لبنان': {en:'RAFIQ | Hospital directory in Lebanon',fr:'RAFIQ | Annuaire des hôpitaux au Liban',it:'RAFIQ | Elenco degli ospedali in Libano',de:'RAFIQ | Krankenhausverzeichnis im Libanon'},
    'تنبيه: يستخدم المساعد خدمة رفيق على خادم المنصة عند توفر الاتصال، ويستعين بإجابات إرشادية محلية عند تعذرها. لا يقدم تشخيصاً أو وصفات أو تعديلاً للأدوية. في الحالات الطارئة تواصل مع خدمات الطوارئ المحلية أو الطبيب المعالج.': {en:'Notice: The assistant uses RAFIQ server services when available and local guidance when the connection is unavailable. It does not diagnose, prescribe, or change medication. In an emergency, contact local emergency services or the treating clinician.',fr:'Remarque : l’assistant utilise les services du serveur RAFIQ lorsqu’ils sont disponibles et des réponses locales en cas d’indisponibilité. Il ne pose aucun diagnostic, ne prescrit pas et ne modifie pas les médicaments. En cas d’urgence, contactez les services d’urgence locaux ou le médecin traitant.',it:'Avviso: l’assistente utilizza i servizi del server RAFIQ quando disponibili e risposte informative locali quando la connessione non è disponibile. Non formula diagnosi, non prescrive e non modifica i farmaci. In caso di emergenza, contatta i servizi di emergenza locali o il medico curante.',de:'Hinweis: Der Assistent nutzt bei Verfügbarkeit die RAFIQ-Serverdienste und andernfalls lokale Informationen. Er stellt keine Diagnosen, verschreibt keine Medikamente und ändert keine Medikation. Wenden Sie sich im Notfall an den örtlichen Rettungsdienst oder die behandelnde medizinische Fachkraft.'},


    'دليل المستشفيات': {en:'Hospital directory',fr:'Annuaire des hôpitaux',it:'Elenco degli ospedali',de:'Krankenhausverzeichnis'},
    'بدل $35': {en:'instead of $35',fr:'au lieu de 35 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;,it:'invece di 35 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;,de:'statt 35 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;},
    'بدل $16': {en:'instead of $16',fr:'au lieu de 16 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;,it:'invece di 16 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;,de:'statt 16 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;},
    'بدل $51': {en:'instead of $51',fr:'au lieu de 51 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;,it:'invece di 51 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;,de:'statt 51 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;},
    'لغة إضافية': {en:'Additional language',fr:'Langue supplémentaire',it:'Lingua aggiuntiva',de:'Zusätzliche Sprache'},
    'بدل +$28': {en:'instead of +$28',fr:'au lieu de +28 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;,it:'invece di +28 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;,de:'statt +28 (s) {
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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;},
    'لا يوجد نموذج تقديم أو تسجيل في هذه الصفحة. تُعرض بيانات المختبرات والعروض فقط بعد مراجعة إدارة RAFIQ والموافقة عليها.': {en:'This page has no application or registration form. Laboratory details and offers are displayed only after RAFIQ management has reviewed and approved them.',fr:'Cette page ne contient aucun formulaire de candidature ou d’inscription. Les informations sur les laboratoires et leurs offres sont affichées uniquement après examen et approbation par l’administration RAFIQ.',it:'Questa pagina non contiene moduli di candidatura o registrazione. I dati dei laboratori e le offerte vengono mostrati solo dopo la verifica e l’approvazione della direzione RAFIQ.',de:'Diese Seite enthält kein Bewerbungs- oder Registrierungsformular. Angaben zu Laboren und Angeboten werden erst nach Prüfung und Freigabe durch die RAFIQ-Verwaltung angezeigt.'},

  };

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

  /* ---------------- the switcher button ---------------- */
  function buildButton() {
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
    var host = document.querySelector('.topbar');
    if (host) host.insertBefore(bar, host.firstChild);
    else document.body.appendChild(bar);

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