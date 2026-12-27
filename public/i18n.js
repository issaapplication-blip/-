/* ==========================================================
   RAFIQ | رفيق — language engine
   ------------------------------------------------------------
   One shared language selector across all RAFIQ pages, six languages.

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
if (typeof globalThis.RAFIQ_VERSION === 'undefined') globalThis.RAFIQ_VERSION = '74';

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
  var ready = false;
  var startPromise = null;
  var observerInstalled = false;
  var failedBundles = Object.create(null);
  var bundleExpectedKeys = 0;
  var bundleCounts = Object.create(null);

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

  var loadingBundles = Object.create(null);

  function loadScript(code) {
    if (bundles[code]) return Promise.resolve(bundles[code]);
    if (loadingBundles[code]) return loadingBundles[code];

    // A transient network failure must not permanently disable a language.
    // Keep one in-flight request per locale, but allow later calls to retry.
    delete failedBundles[code];
    loadingBundles[code] = new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = '/js/locales/' + code + '.js?v=' + RAFIQ_VERSION;
      s.async = true;
      function finish(value, failed) {
        if (failed) failedBundles[code] = true;
        else delete failedBundles[code];
        delete loadingBundles[code];
        resolve(value);
      }
      s.onload = function () {
        if (bundles[code]) finish(bundles[code], false);
        else finish(null, true);
      };
      s.onerror = function () { finish(null, true); };
      document.head.appendChild(s);
    });
    return loadingBundles[code];
  }

  /* Register a bundle: called by every js/locales/<lang>.js file */
  function register(code, dict) {
    bundles[code] = dict || {};
    bundleCounts[code] = Object.keys(bundles[code]).length;
  }

  function hasCompleteBundle(code) {
    return !!bundles[code] && bundleExpectedKeys > 0 && bundleCounts[code] === bundleExpectedKeys;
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
  var lastTranslatedTextNodes = new WeakMap();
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
    'لوحة خدمات RAFIQ': {en:'RAFIQ Services Dashboard',fr:'Tableau des services RAFIQ',it:'Pannello dei servizi RAFIQ',de:'RAFIQ-Serviceübersicht',es:'Panel de servicios de RAFIQ'},
    'المدير:': {en:'Manager:',fr:'Directeur :',it:'Responsabile:',de:'Leitung:',es:'Administrador:'},
    'اتصال حي': {en:'Live connection',fr:'Connexion en direct',it:'Connessione attiva',de:'Live-Verbindung',es:'Conexión activa'},
    'بوابة المراكز والإشراف': {en:'Partner & supervisor portal',fr:'Portail des partenaires et de supervision',it:'Portale partner e supervisione',de:'Partner- und Aufsichtsportal',es:'Portal de centros y supervisión'},
    'التقارير': {en:'Reports',fr:'Rapports',it:'Rapporti',de:'Berichte',es:'Informes'},
    'تثبيت لوحة المدير': {en:'Install manager dashboard',fr:'Installer le tableau de bord',it:'Installa il pannello di gestione',de:'Verwaltungsübersicht installieren',es:'Instalar panel de administración'},
    'تحديث': {en:'Refresh',fr:'Actualiser',it:'Aggiorna',de:'Aktualisieren',es:'Actualizar'},
    'تسجيل الخروج': {en:'Sign out',fr:'Se déconnecter',it:'Esci',de:'Abmelden',es:'Cerrar sesión'},
    'إنشاء CV & Cover Letter': {en:'Create CV & Cover Letter',fr:'Créer un CV et une lettre de motivation',it:'Crea CV e lettera di presentazione',de:'Lebenslauf und Anschreiben erstellen',es:'Crear CV y carta de presentación'},
    'فتح الملف الخاص بالخدمة': {en:'Open service file',fr:'Ouvrir le dossier du service',it:'Apri il fascicolo del servizio',de:'Serviceakte öffnen',es:'Abrir expediente del servicio'},
    'تجهيز رسائل المختبرات عبر واتساب': {en:'Prepare laboratory WhatsApp messages',fr:'Préparer les messages WhatsApp des laboratoires',it:'Prepara i messaggi WhatsApp dei laboratori',de:'WhatsApp-Nachrichten für Labore vorbereiten',es:'Preparar mensajes de WhatsApp para laboratorios'},
    'رسائل فردية باسم كل مختبر مع متابعة التواصل': {en:'Individual messages for each laboratory with communication tracking',fr:'Messages individuels pour chaque laboratoire avec suivi des échanges',it:'Messaggi individuali per ogni laboratorio con monitoraggio dei contatti',de:'Individuelle Nachrichten für jedes Labor mit Kontaktverfolgung',es:'Mensajes individuales para cada laboratorio con seguimiento'},
    'المختبرات': {en:'Laboratories',fr:'Laboratoires',it:'Laboratori',de:'Labore',es:'Laboratorios'},
    'مركز': {en:'centres',fr:'centres',it:'centri',de:'Zentren',es:'centros'},
    'Medical imaging centres': {en:'Medical imaging centres',fr:'Centres d’imagerie médicale',it:'Centri di diagnostica per immagini',de:'Medizinische Bildgebungszentren',es:'Centros de diagnóstico por imágenes'},
    'Medical laboratories': {en:'Medical laboratories',fr:'Laboratoires médicaux',it:'Laboratori medici',de:'Medizinische Labore',es:'Laboratorios médicos'},
    'Laboratories': {en:'Laboratories',fr:'Laboratoires',it:'Laboratori',de:'Labore',es:'Laboratorios'},
    'Physiotherapy centres': {en:'Physiotherapy centres',fr:'Centres de physiothérapie',it:'Centri di fisioterapia',de:'Physiotherapiezentren',es:'Centros de fisioterapia'},
    'Medical equipment sales and rental': {en:'Medical equipment sales and rental',fr:'Vente et location de matériel médical',it:'Vendita e noleggio di attrezzature mediche',de:'Verkauf und Vermietung medizinischer Geräte',es:'Venta y alquiler de equipos médicos'},
    'All services': {en:'All services',fr:'Tous les services',it:'Tutti i servizi',de:'Alle Dienste',es:'Todos los servicios'},
    'Under review': {en:'Under review',fr:'En cours d’examen',it:'In revisione',de:'In Prüfung',es:'En revisión'},
    'Rejected': {en:'Rejected',fr:'Refusé',it:'Rifiutato',de:'Abgelehnt',es:'Rechazado'},
    'New': {en:'New',fr:'Nouveau',it:'Nuovo',de:'Neu',es:'Nuevo'},
    'Approved': {en:'Approved',fr:'Approuvé',it:'Approvato',de:'Genehmigt',es:'Aprobado'},
    'مراكز العلاج الفيزيائي': {en:'Physiotherapy centres',fr:'Centres de physiothérapie',it:'Centri di fisioterapia',de:'Physiotherapiezentren',es:'Centros de fisioterapia'},
    'بيع وتأجير المعدات الطبية': {en:'Medical equipment sales and rental',fr:'Vente et location de matériel médical',it:'Vendita e noleggio di attrezzature mediche',de:'Verkauf und Vermietung medizinischer Geräte',es:'Venta y alquiler de equipos médicos'},
    'طلبات انتساب المؤسسات الصحية': {en:'Healthcare institution applications',fr:'Demandes d’adhésion des établissements de santé',it:'Richieste di adesione delle strutture sanitarie',de:'Aufnahmeanträge von Gesundheitseinrichtungen',es:'Solicitudes de adhesión de centros sanitarios'},
    'كل طلب جديد يظهر هنا مباشرة. راجع البيانات ثم اختر وضع قيد المراجعة أو الموافقة أو الرفض.': {en:'Each new application appears here. Review the details, then mark it under review, approve it, or reject it.',fr:'Chaque nouvelle demande apparaît ici. Vérifiez les informations, puis choisissez « En cours d’examen », « Approuver » ou « Refuser ».',it:'Ogni nuova richiesta appare qui. Controlla i dati, quindi seleziona in revisione, approva o rifiuta.',de:'Jeder neue Antrag erscheint hier. Prüfen Sie die Angaben und setzen Sie ihn auf „In Prüfung“, genehmigen oder lehnen Sie ihn ab.',es:'Cada nueva solicitud aparece aquí. Revise los datos y seleccione en revisión, aprobar o rechazar.'},
    'تحديث الطلبات': {en:'Refresh applications',fr:'Actualiser les demandes',it:'Aggiorna richieste',de:'Anträge aktualisieren',es:'Actualizar solicitudes'},
    'طلب قيد المتابعة من أصل': {en:'applications under review out of',fr:'demandes en cours sur',it:'richieste in esame su',de:'Anträge in Bearbeitung von',es:'solicitudes en seguimiento de'},
    'لديك 1 إشعاراً غير مقروء بشأن طلبات انتساب جديدة.': {en:'You have 1 unread notification about new institution applications.',fr:'Vous avez 1 notification non lue concernant de nouvelles demandes d’établissements.',it:'Hai 1 notifica non letta relativa a nuove richieste di adesione.',de:'Sie haben 1 ungelesene Benachrichtigung zu neuen Einrichtungsanträgen.',es:'Tiene 1 notificación sin leer sobre nuevas solicitudes de centros.'},
    'وصل طلب انتساب جديد:': {en:'A new application was received:',fr:'Une nouvelle demande a été reçue :',it:'È stata ricevuta una nuova richiesta:',de:'Ein neuer Antrag ist eingegangen:',es:'Se recibió una nueva solicitud:'},
    'العلاج الفيزيائي': {en:'Physiotherapy',fr:'Physiothérapie',it:'Fisioterapia',de:'Physiotherapie',es:'Fisioterapia'},
    'افتح صندوق طلبات الانتساب في لوحة المدير للمراجعة والموافقة أو الرفض.': {en:'Open the applications inbox in the manager dashboard to review, approve, or reject it.',fr:'Ouvrez la boîte de réception des demandes dans le tableau de bord pour examiner, approuver ou refuser.',it:'Apri la casella delle richieste nel pannello per esaminare, approvare o rifiutare.',de:'Öffnen Sie den Antragseingang im Verwaltungsbereich, um den Antrag zu prüfen, zu genehmigen oder abzulehnen.',es:'Abra la bandeja de solicitudes del panel para revisar, aprobar o rechazar.'},
    'مراكز الأشعة والتصوير الطبي': {en:'Radiology and medical imaging centres',fr:'Centres de radiologie et d’imagerie médicale',it:'Centri di radiologia e diagnostica per immagini',de:'Radiologie- und Bildgebungszentren',es:'Centros de radiología e imagen médica'},
    'جميع الخدمات': {en:'All services',fr:'Tous les services',it:'Tutti i servizi',de:'Alle Dienste',es:'Todos los servicios'},
    'الأشعة': {en:'Radiology',fr:'Radiologie',it:'Radiologia',de:'Radiologie',es:'Radiología'},
    'كل الحالات': {en:'All statuses',fr:'Tous les statuts',it:'Tutti gli stati',de:'Alle Status',es:'Todos los estados'},
    'جديد': {en:'New',fr:'Nouveau',it:'Nuovo',de:'Neu',es:'Nuevo'},
    'قيد المراجعة': {en:'Under review',fr:'En cours d’examen',it:'In revisione',de:'In Prüfung',es:'En revisión'},
    'تمت الموافقة': {en:'Approved',fr:'Approuvé',it:'Approvato',de:'Genehmigt',es:'Aprobado'},
    'رفض': {en:'Rejected',fr:'Refusé',it:'Rifiutato',de:'Abgelehnt',es:'Rechazado'},
    'No partner applications have been registered yet. Laboratory, radiology, physiotherapy and medical equipment applications will appear here when submitted.': {en:'No partner applications have been registered yet. Laboratory, radiology, physiotherapy and medical equipment applications will appear here when submitted.',fr:'Aucune demande de partenaire n’a encore été enregistrée. Les demandes des laboratoires, centres de radiologie, de physiothérapie et d’équipements médicaux apparaîtront ici après leur envoi.',it:'Non è ancora stata registrata alcuna richiesta di adesione. Le richieste di laboratori, radiologia, fisioterapia e attrezzature mediche appariranno qui dopo l’invio.',de:'Es wurden noch keine Partneranträge registriert. Anträge von Laboren, Radiologie-, Physiotherapie- und Medizintechnikzentren erscheinen nach dem Absenden hier.',es:'Aún no se han registrado solicitudes de centros asociados. Las solicitudes de laboratorios, radiología, fisioterapia y equipos médicos aparecerán aquí al enviarse.'},
    'تحديد إشعارات الانتساب كمقروءة': {en:'Mark application notifications as read',fr:'Marquer les notifications de demande comme lues',it:'Segna come lette le notifiche delle richieste',de:'Antragsbenachrichtigungen als gelesen markieren',es:'Marcar como leídas las notificaciones de solicitudes'},
    'الأجهزة المعتمدة للمدير': {en:'Manager’s trusted devices',fr:'Appareils approuvés du directeur',it:'Dispositivi autorizzati del responsabile',de:'Freigegebene Geräte der Leitung',es:'Dispositivos autorizados del administrador'},
    'يسمح النظام بجهازين فقط: الهاتف والكمبيوتر. اعتماد الكمبيوتر يتم من الهاتف المسجّل، ولا يُستخدم QR.': {en:'The system allows only two devices: one phone and one computer. A computer is approved from the registered phone; QR is not used.',fr:'Le système autorise uniquement deux appareils : un téléphone et un ordinateur. L’ordinateur est approuvé depuis le téléphone enregistré ; aucun QR n’est utilisé.',it:'Il sistema consente solo due dispositivi: un telefono e un computer. Il computer viene autorizzato dal telefono registrato; non si usa il QR.',de:'Das System erlaubt nur zwei Geräte: ein Telefon und einen Computer. Der Computer wird über das registrierte Telefon freigegeben; QR wird nicht verwendet.',es:'El sistema permite solo dos dispositivos: un teléfono y un ordenador. El ordenador se autoriza desde el teléfono registrado; no se utiliza QR.'},
    'الأجهزة النشطة:': {en:'Active devices:',fr:'Appareils actifs :',it:'Dispositivi attivi:',de:'Aktive Geräte:',es:'Dispositivos activos:'},
    'من': {en:'of',fr:'sur',it:'di',de:'von',es:'de'},
    'آخر استخدام:': {en:'Last used:',fr:'Dernière utilisation :',it:'Ultimo utilizzo:',de:'Zuletzt verwendet:',es:'Último uso:'},
    'هذا الجهاز': {en:'This device',fr:'Cet appareil',it:'Questo dispositivo',de:'Dieses Gerät',es:'Este dispositivo'},
    'إلغاء الاعتماد': {en:'Revoke access',fr:'Révoquer l’accès',it:'Revoca autorizzazione',de:'Freigabe widerrufen',es:'Revocar autorización'},
    'طلبات اعتماد جديدة': {en:'New device approval requests',fr:'Nouvelles demandes d’approbation d’appareil',it:'Nuove richieste di autorizzazione dispositivo',de:'Neue Gerätefreigabeanträge',es:'Nuevas solicitudes de autorización de dispositivos'},
    'طلب اعتماد:': {en:'Approval request:',fr:'Demande d’approbation :',it:'Richiesta di autorizzazione:',de:'Freigabeantrag:',es:'Solicitud de autorización:'},
    'الموافقة على الجهاز': {en:'Approve device',fr:'Approuver l’appareil',it:'Approva dispositivo',de:'Gerät genehmigen',es:'Aprobar dispositivo'},
    'آخر تحديث:': {en:'Last updated:',fr:'Dernière mise à jour :',it:'Ultimo aggiornamento:',de:'Zuletzt aktualisiert:',es:'Última actualización:'},
    'مؤشرات المنصة المسجّلة': {en:'Recorded platform metrics',fr:'Indicateurs enregistrés de la plateforme',it:'Metriche registrate della piattaforma',de:'Erfasste Plattformkennzahlen',es:'Métricas registradas de la plataforma'},
    'عمليات تثبيت التطبيق المسجّلة': {en:'Recorded app installations',fr:'Installations de l’application enregistrées',it:'Installazioni registrate dell’app',de:'Erfasste App-Installationen',es:'Instalaciones registradas de la aplicación'},
    'طلبات CV وCover Letter': {en:'CV and cover letter requests',fr:'Demandes de CV et lettres de motivation',it:'Richieste di CV e lettere di presentazione',de:'Lebenslauf- und Anschreibenanfragen',es:'Solicitudes de CV y cartas de presentación'},
    'ملفات CV المقدّمة': {en:'Submitted CV files',fr:'Fichiers CV soumis',it:'File CV inviati',de:'Eingereichte Lebenslaufdateien',es:'Archivos de CV enviados'},
    'عمليات تثبيت خلال 7 أيام': {en:'Installations in the last 7 days',fr:'Installations au cours des 7 derniers jours',it:'Installazioni negli ultimi 7 giorni',de:'Installationen in den letzten 7 Tagen',es:'Instalaciones en los últimos 7 días'},
    'تثبيتات أجهزة الهاتف/اللوحي': {en:'Phone/tablet installations',fr:'Installations sur téléphone/tablette',it:'Installazioni su telefono/tablet',de:'Installationen auf Telefon/Tablet',es:'Instalaciones en teléfono/tableta'},
    'تثبيتات أجهزة الكمبيوتر': {en:'Computer installations',fr:'Installations sur ordinateur',it:'Installazioni su computer',de:'Computerinstallationen',es:'Instalaciones en ordenador'},
    'أجهزة مراكز مرتبطة (حد أقصى جهازان لكل مركز)': {en:'Linked centre devices (maximum two per centre)',fr:'Appareils liés aux centres (deux maximum par centre)',it:'Dispositivi collegati ai centri (massimo due per centro)',de:'Verknüpfte Zentrumsgeräte (maximal zwei je Zentrum)',es:'Dispositivos vinculados a centros (máximo dos por centro)'},
    'تعذر تحميل تفاصيل نشاط التثبيت.': {en:'Unable to load installation activity details.',fr:'Impossible de charger les détails de l’activité d’installation.',it:'Impossibile caricare i dettagli dell’attività di installazione.',de:'Details zur Installationsaktivität konnten nicht geladen werden.',es:'No se pudieron cargar los detalles de actividad de instalación.'},
    'تعرض المؤشرات عمليات التثبيت المسجّلة فقط، لا عدد المستخدمين الفريدين. لا تُعرض نسبة مئوية دون مقام موثوق لعدد الزوار. بيانات التثبيت والأجهزة لا تظهر إلا في لوحة الإدارة.': {en:'Metrics show recorded installations only, not unique users. No percentage is shown without a reliable visitor denominator. Installation and device data are visible only in the admin dashboard.',fr:'Les indicateurs affichent uniquement les installations enregistrées, et non les utilisateurs uniques. Aucun pourcentage n’est présenté sans dénominateur fiable du nombre de visiteurs. Les données d’installation et d’appareils ne sont visibles que dans le tableau de bord administratif.',it:'Le metriche mostrano solo le installazioni registrate, non gli utenti unici. Non viene mostrata alcuna percentuale senza un denominatore affidabile di visitatori. I dati di installazione e dei dispositivi sono visibili solo nel pannello amministrativo.',de:'Die Kennzahlen zeigen nur erfasste Installationen, nicht eindeutige Nutzer. Ohne verlässliche Besucherzahl wird kein Prozentsatz angezeigt. Installations- und Gerätedaten sind nur im Verwaltungsbereich sichtbar.',es:'Las métricas muestran solo instalaciones registradas, no usuarios únicos. No se muestra ningún porcentaje sin un denominador fiable de visitantes. Los datos de instalaciones y dispositivos solo son visibles en el panel de administración.'},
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

  // Reviewed page-copy coverage for manager, partner, join, directory and guidance pages.
  Object.assign(extraTranslations, {
    "دخول المدير": {en:"Manager sign-in",fr:"Connexion du directeur",it:"Accesso del responsabile",de:"Anmeldung der Verwaltung",es:"Acceso del administrador"},
    "الدخول إلى لوحة الإدارة متاح عبر حساب Google المصرّح به فقط. فعّل التحقق بخطوتين في إعدادات حساب Google؛ لا يتيح Google OAuth لـ RAFIQ التحقق": {en:"Access to the management dashboard is limited to the authorized Google account. Enable two-step verification in Google settings; Google OAuth does not let RAFIQ verify it independently.",fr:"L’accès au tableau de gestion est réservé au compte Google autorisé. Activez la validation en deux étapes dans Google ; Google OAuth ne permet pas à RAFIQ de la vérifier indépendamment.",it:"L’accesso alla dashboard di gestione è riservato all’account Google autorizzato. Attiva la verifica in due passaggi nelle impostazioni Google; Google OAuth non consente a RAFIQ di verificarla autonomamente.",de:"Der Zugriff auf das Verwaltungs-Dashboard ist auf das autorisierte Google-Konto beschränkt. Aktivieren Sie die Bestätigung in zwei Schritten in Google; Google OAuth ermöglicht RAFIQ keine unabhängige Prüfung.",es:"El acceso al panel de administración está limitado a la cuenta de Google autorizada. Active la verificación en dos pasos en Google; Google OAuth no permite que RAFIQ la compruebe de forma independiente."},
    "ملف خدمة CV & Cover Letter": {en:"CV & Cover Letter service file",fr:"Dossier du service CV et lettre de motivation",it:"Pratica del servizio CV e lettera di presentazione",de:"Akte für Lebenslauf und Anschreiben",es:"Expediente del servicio de CV y carta de presentación"},
    "عرض المعلّقة فقط": {en:"Show pending only",fr:"Afficher uniquement les demandes en attente",it:"Mostra solo quelle in sospeso",de:"Nur ausstehende anzeigen",es:"Mostrar solo pendientes"},
    "المتقدم": {en:"Applicant",fr:"Candidat",it:"Candidato",de:"Bewerber",es:"Solicitante"},
    "نوع الخدمة": {en:"Service type",fr:"Type de service",it:"Tipo di servizio",de:"Dienstleistungsart",es:"Tipo de servicio"},
    "الهاتف": {en:"Phone",fr:"Téléphone",it:"Telefono",de:"Telefon",es:"Teléfono"},
    "المنطقة": {en:"Area",fr:"Région",it:"Zona",de:"Region",es:"Zona"},
    "الحالة": {en:"Status",fr:"Statut",it:"Stato",de:"Status",es:"Estado"},
    "التاريخ": {en:"Date",fr:"Date",it:"Data",de:"Datum",es:"Fecha"},
    "إجراء": {en:"Action",fr:"Action",it:"Azione",de:"Aktion",es:"Acción"},
    "الملفات الحديثة": {en:"Recent files",fr:"Fichiers récents",it:"File recenti",de:"Aktuelle Dateien",es:"Archivos recientes"},
    "ملفات CV وCover Letter المعتمدة": {en:"Approved CV & Cover Letter files",fr:"Fichiers CV et lettres de motivation approuvés",it:"File CV e lettere di presentazione approvati",de:"Freigegebene Lebensläufe und Anschreiben",es:"Archivos de CV y cartas de presentación aprobados"},
    "بوابة المراكز المتعاقدة": {en:"Contracted centres portal",fr:"Portail des centres sous contrat",it:"Portale dei centri convenzionati",de:"Portal der Vertragspartner-Zentren",es:"Portal de centros contratados"},
    "نسخ رابط بوابة الموظفين للمراكز المتعاقدة": {en:"Copy staff portal link for contracted centres",fr:"Copier le lien du portail du personnel des centres sous contrat",it:"Copia il link del portale dipendenti dei centri convenzionati",de:"Link zum Mitarbeiterportal der Vertragspartner-Zentren kopieren",es:"Copiar enlace del portal del personal de centros contratados"},
    "تحديث الأجهزة المرتبطة": {en:"Refresh linked devices",fr:"Actualiser les appareils associés",it:"Aggiorna dispositivi collegati",de:"Verknüpfte Geräte aktualisieren",es:"Actualizar dispositivos vinculados"},
    "أجهزة بوابة المراكز — جهازان كحد أقصى لكل مركز": {en:"Centre portal devices — maximum two per centre",fr:"Appareils du portail des centres — deux au maximum par centre",it:"Dispositivi del portale dei centri — massimo due per centro",de:"Geräte im Zentrumsportal — höchstens zwei je Zentrum",es:"Dispositivos del portal de centros: máximo dos por centro"},
    "إنشاء حساب الموظف": {en:"Create staff account",fr:"Créer un compte employé",it:"Crea account dipendente",de:"Mitarbeiterkonto erstellen",es:"Crear cuenta de empleado"},
    "أدخل البريد الإلكتروني الذي قدمته إدارة المؤسسة وكلمة مرور تختارها. إنشاء الحساب لا يمنح صلاحية الدخول تلقائياً؛ يجب أن تربط إدارة RAFIQ الحساب بالمؤسسة بعد التحقق من الطلب.": {en:"Enter the email address provided by your institution’s management and choose a password. Creating an account does not grant access automatically; RAFIQ management must link it to the institution after reviewing the request.",fr:"Saisissez l’adresse e-mail fournie par la direction de votre établissement et choisissez un mot de passe. La création du compte n’accorde pas automatiquement l’accès ; la direction de RAFIQ doit associer le compte à l’établissement après vérification.",it:"Inserisci l’e-mail fornita dalla direzione della struttura e scegli una password. La creazione dell’account non concede automaticamente l’accesso; la direzione RAFIQ deve collegarlo alla struttura dopo aver verificato la richiesta.",de:"Geben Sie die von Ihrer Einrichtungsleitung bereitgestellte E-Mail-Adresse ein und wählen Sie ein Passwort. Die Kontoerstellung gewährt nicht automatisch Zugriff; die RAFIQ-Verwaltung muss das Konto nach Prüfung mit der Einrichtung verknüpfen.",es:"Introduzca el correo electrónico facilitado por la dirección de su institución y elija una contraseña. Crear la cuenta no concede acceso automáticamente; la administración de RAFIQ debe vincularla a la institución tras revisar la solicitud."},
    "إشراف مدير RAFIQ على المراكز": {en:"RAFIQ manager centre supervision",fr:"Supervision des centres par le responsable RAFIQ",it:"Supervisione dei centri da parte del responsabile RAFIQ",de:"Aufsicht über Zentren durch die RAFIQ-Verwaltung",es:"Supervisión de centros por el administrador de RAFIQ"},
    "وضع إشرافي للمدير المعتمد عبر Google. عرض شامل للاتفاقات والإحالات والتسويات؛ لا يسمح بتعديل بيانات المراكز أو تنفيذ معاملات نيابة عنها.": {en:"Supervisory view for the manager authenticated through Google. View agreements, referrals and settlements; this mode does not allow editing centre data or transacting on their behalf.",fr:"Vue de supervision pour le responsable authentifié via Google. Consultez les accords, références et règlements ; ce mode ne permet pas de modifier les données des centres ni d’effectuer des opérations en leur nom.",it:"Vista di supervisione per il responsabile autenticato tramite Google. Consulta accordi, referral e liquidazioni; questa modalità non consente di modificare i dati dei centri né di operare per loro conto.",de:"Aufsichtsansicht für die über Google authentifizierte Verwaltung. Vereinbarungen, Vermittlungen und Abrechnungen anzeigen; Änderungen an Zentrumsdaten oder Transaktionen in deren Namen sind nicht möglich.",es:"Vista de supervisión para el administrador autenticado mediante Google. Consulte acuerdos, referencias y liquidaciones; este modo no permite modificar datos de centros ni realizar operaciones en su nombre."},
    "العودة إلى لوحة المدير": {en:"Back to manager dashboard",fr:"Retour au tableau de bord du responsable",it:"Torna alla dashboard del responsabile",de:"Zurück zum Verwaltungs-Dashboard",es:"Volver al panel del administrador"},
    "حالة التعاقد": {en:"Contract status",fr:"Statut du contrat",it:"Stato del contratto",de:"Vertragsstatus",es:"Estado del contrato"},
    "العروض النشطة": {en:"Active offers",fr:"Offres actives",it:"Offerte attive",de:"Aktive Angebote",es:"Ofertas activas"},
    "الإحالات": {en:"Referrals",fr:"Références",it:"Referral",de:"Vermittlungen",es:"Referencias"},
    "المعاملات": {en:"Transactions",fr:"Transactions",it:"Transazioni",de:"Transaktionen",es:"Transacciones"},
    "إجمالي حصة RAFIQ": {en:"Total RAFIQ share",fr:"Part totale de RAFIQ",it:"Quota totale RAFIQ",de:"Gesamtanteil von RAFIQ",es:"Participación total de RAFIQ"},
    "قراءة QR الخاص بإحالة العميل": {en:"Scan the client referral QR",fr:"Scanner le QR de référence du client",it:"Scansiona il QR referral del cliente",de:"Kunden-QR-Code zur Vermittlung scannen",es:"Escanear el QR de referencia del cliente"},
    "تشغيل كاميرا QR": {en:"Start QR camera",fr:"Démarrer la caméra QR",it:"Avvia fotocamera QR",de:"QR-Kamera starten",es:"Iniciar cámara QR"},
    "إيقاف الكاميرا": {en:"Stop camera",fr:"Arrêter la caméra",it:"Ferma fotocamera",de:"Kamera stoppen",es:"Detener cámara"},
    "عرض تفاصيل الإحالة": {en:"View referral details",fr:"Afficher les détails de la référence",it:"Mostra dettagli referral",de:"Vermittlungsdetails anzeigen",es:"Ver detalles de la referencia"},
    "قيمة الخدمة الفعلية قبل الخصم": {en:"Actual service value before discount",fr:"Valeur réelle du service avant remise",it:"Valore effettivo del servizio prima dello sconto",de:"Tatsächlicher Dienstleistungswert vor Rabatt",es:"Valor real del servicio antes del descuento"},
    "تأكيد إتمام المعاملة": {en:"Confirm transaction completion",fr:"Confirmer la réalisation de la transaction",it:"Conferma il completamento della transazione",de:"Transaktion abschließen bestätigen",es:"Confirmar finalización de la transacción"},
    "الاتفاقات والأسعار المعتمدة": {en:"Approved agreements and prices",fr:"Accords et tarifs approuvés",it:"Accordi e prezzi approvati",de:"Genehmigte Vereinbarungen und Preise",es:"Acuerdos y precios aprobados"},
    "ملخص الإحالات والأكواد": {en:"Referrals and codes summary",fr:"Résumé des références et des codes",it:"Riepilogo referral e codici",de:"Übersicht über Vermittlungen und Codes",es:"Resumen de referencias y códigos"},
    "المعاملات المكتملة": {en:"Completed transactions",fr:"Transactions terminées",it:"Transazioni completate",de:"Abgeschlossene Transaktionen",es:"Transacciones completadas"},
    "إشعارات RAFIQ": {en:"RAFIQ notifications",fr:"Notifications RAFIQ",it:"Notifiche RAFIQ",de:"RAFIQ-Benachrichtigungen",es:"Notificaciones de RAFIQ"},
    "تقديم طلب إدراج مختبر طبي": {en:"Submit a medical laboratory listing request",fr:"Soumettre une demande d’inscription d’un laboratoire médical",it:"Invia una richiesta di inserimento di un laboratorio medico",de:"Antrag auf Aufnahme eines medizinischen Labors einreichen",es:"Enviar solicitud para incluir un laboratorio médico"},
    "تقديم طلب إدراج مركز أشعة وتصوير طبي": {en:"Submit a radiology and medical imaging centre listing request",fr:"Soumettre une demande d’inscription d’un centre de radiologie et d’imagerie médicale",it:"Invia una richiesta di inserimento di un centro di radiologia e diagnostica per immagini",de:"Antrag auf Aufnahme eines Radiologie- und Bildgebungszentrums einreichen",es:"Enviar solicitud para incluir un centro de radiología e imagen médica"},
    "تقديم طلب إدراج مركز علاج فيزيائي": {en:"Submit a physiotherapy centre listing request",fr:"Soumettre une demande d’inscription d’un centre de physiothérapie",it:"Invia una richiesta di inserimento di un centro di fisioterapia",de:"Antrag auf Aufnahme eines Physiotherapiezentrums einreichen",es:"Enviar solicitud para incluir un centro de fisioterapia"},
    "تقديم طلب إدراج جهة معدات طبية": {en:"Submit a medical equipment provider listing request",fr:"Soumettre une demande d’inscription d’un fournisseur de matériel médical",it:"Invia una richiesta di inserimento di un fornitore di attrezzature mediche",de:"Antrag auf Aufnahme eines Anbieters für Medizintechnik einreichen",es:"Enviar solicitud para incluir un proveedor de equipos médicos"},
    "النموذج مخصص للمختبرات الطبية الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {en:"This form is for medical laboratories requesting a listing and review of their details by RAFIQ management.",fr:"Ce formulaire est destiné aux laboratoires médicaux souhaitant demander une inscription et la vérification de leurs informations par RAFIQ.",it:"Questo modulo è destinato ai laboratori medici che richiedono l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",de:"Dieses Formular ist für medizinische Labore bestimmt, die einen Eintrag und die Prüfung ihrer Angaben durch die RAFIQ-Verwaltung beantragen.",es:"Este formulario es para laboratorios médicos que solicitan su inclusión y la revisión de sus datos por la administración de RAFIQ."},
    "إرسال الطلب لا يعني الموافقة أو النشر. يصل الطلب إلى ملف طلبات هذا الاختصاص في لوحة إدارة RAFIQ، وتراجعه الإدارة قبل إنشاء ملف المركز. ولا يُنشر أي مركز إلا بعد التحقق واستكمال المتطلبات والعقد وتفعيل النشر من الإدارة.": {en:"Submitting a request does not mean approval or publication. The request is sent to this specialty’s queue in the RAFIQ management dashboard for review before a centre profile is created. A centre is published only after verification, completion of requirements and contract, and activation by management.",fr:"L’envoi d’une demande ne signifie ni approbation ni publication. La demande est transmise à la file de cette spécialité dans le tableau de gestion RAFIQ pour examen avant la création d’une fiche de centre. Un centre n’est publié qu’après vérification, satisfaction des exigences, contrat et activation par la direction.",it:"L’invio della richiesta non implica approvazione o pubblicazione. La richiesta viene inviata alla coda di questa specialità nella dashboard RAFIQ per la revisione prima della creazione del profilo del centro. Un centro viene pubblicato solo dopo verifica, completamento dei requisiti e del contratto e attivazione da parte della direzione.",de:"Das Einreichen eines Antrags bedeutet weder Genehmigung noch Veröffentlichung. Der Antrag wird vor Erstellung eines Zentrumsprofils zur Prüfung an die Warteschlange dieses Fachbereichs im RAFIQ-Verwaltungs-Dashboard gesendet. Ein Zentrum wird erst nach Prüfung, Erfüllung der Anforderungen, Vertragsabschluss und Freigabe durch die Verwaltung veröffentlicht.",es:"Enviar una solicitud no implica aprobación ni publicación. La solicitud se envía a la cola de esta especialidad en el panel de RAFIQ para su revisión antes de crear el perfil del centro. Un centro solo se publica tras la verificación, el cumplimiento de los requisitos, el contrato y la activación por parte de la administración."},
    "جارٍ تحميل نموذج التقديم…": {en:"Loading application form…",fr:"Chargement du formulaire de demande…",it:"Caricamento del modulo di richiesta…",de:"Antragsformular wird geladen…",es:"Cargando formulario de solicitud…"},
    "جميع الطلبات تخضع لمراجعة الإدارة": {en:"All requests are subject to management review",fr:"Toutes les demandes sont soumises à l’examen de la direction",it:"Tutte le richieste sono soggette alla revisione della direzione",de:"Alle Anträge werden von der Verwaltung geprüft",es:"Todas las solicitudes están sujetas a revisión administrativa"},
    "استكشف معلومات الفئة": {en:"Explore category information",fr:"Explorer les informations de la catégorie",it:"Esplora le informazioni della categoria",de:"Kategorieinformationen erkunden",es:"Explorar información de la categoría"},
    "تواصل مع إدارة RAFIQ": {en:"Contact RAFIQ management",fr:"Contacter la direction de RAFIQ",it:"Contatta la direzione RAFIQ",de:"RAFIQ-Verwaltung kontaktieren",es:"Contactar con la administración de RAFIQ"},
    "الخدمات والمعلومات التي تشملها هذه الفئة": {en:"Services and information covered by this category",fr:"Services et informations couverts par cette catégorie",it:"Servizi e informazioni inclusi in questa categoria",de:"Dienste und Informationen in dieser Kategorie",es:"Servicios e información incluidos en esta categoría"},
    "المراكز والإعلانات المعتمدة": {en:"Approved centres and listings",fr:"Centres et annonces approuvés",it:"Centri e annunci approvati",de:"Genehmigte Zentren und Einträge",es:"Centros y anuncios aprobados"},
    "تنويه مهم": {en:"Important notice",fr:"Avis important",it:"Avviso importante",de:"Wichtiger Hinweis",es:"Aviso importante"},
    "مساعد رفيق الإرشادي": {en:"RAFIQ guidance assistant",fr:"Assistant d’orientation RAFIQ",it:"Assistente informativo RAFIQ",de:"RAFIQ-Orientierungsassistent",es:"Asistente de orientación RAFIQ"},
    "اسأل عن خدمات RAFIQ، دليل المراكز، خدمات CV وCover Letters، أو كيفية التواصل معنا.": {en:"Ask about RAFIQ services, the centre directory, CV and Cover Letter services, or how to contact us.",fr:"Posez vos questions sur les services RAFIQ, l’annuaire des centres, les CV et lettres de motivation ou nos moyens de contact.",it:"Chiedi informazioni sui servizi RAFIQ, l’elenco dei centri, i servizi CV e lettere di presentazione o come contattarci.",de:"Fragen Sie nach RAFIQ-Diensten, dem Zentrumsverzeichnis, Lebenslauf- und Anschreibendiensten oder Kontaktmöglichkeiten.",es:"Pregunte por los servicios de RAFIQ, el directorio de centros, los servicios de CV y cartas de presentación o cómo contactar."},
    "مرحباً بك في رفيق. يمكنني إرشادك إلى صفحات الخدمات والمعلومات المتاحة. اختر موضوعاً أو اكتب سؤالك.": {en:"Welcome to RAFIQ. I can guide you to available service and information pages. Choose a topic or type your question.",fr:"Bienvenue chez RAFIQ. Je peux vous orienter vers les pages de services et d’informations disponibles. Choisissez un sujet ou saisissez votre question.",it:"Benvenuto su RAFIQ. Posso guidarti alle pagine dei servizi e delle informazioni disponibili. Scegli un argomento o scrivi la tua domanda.",de:"Willkommen bei RAFIQ. Ich kann Sie zu verfügbaren Dienstleistungs- und Informationsseiten führen. Wählen Sie ein Thema oder geben Sie Ihre Frage ein.",es:"Bienvenido a RAFIQ. Puedo orientarle a las páginas de servicios e información disponibles. Elija un tema o escriba su pregunta."},
    "فئات الدليل": {en:"Directory categories",fr:"Catégories de l’annuaire",it:"Categorie dell’elenco",de:"Verzeichniskategorien",es:"Categorías del directorio"},
    "التوعية بسلامة الغذاء": {en:"Food safety awareness",fr:"Sensibilisation à la sécurité alimentaire",it:"Consapevolezza della sicurezza alimentare",de:"Bewusstsein für Lebensmittelsicherheit",es:"Concienciación sobre seguridad alimentaria"},
    "مساعد سلامة الغذاء والحساسية": {en:"Food safety and allergen assistant",fr:"Assistant sécurité alimentaire et allergènes",it:"Assistente per sicurezza alimentare e allergeni",de:"Assistent für Lebensmittelsicherheit und Allergene",es:"Asistente de seguridad alimentaria y alérgenos"},
    "هذه الأداة لا تفحص العبوات تلقائياً ولا تتحقق من الموردين، ولا تمنح شهادة بأن الطعام آمن. النتيجة تعتمد حصراً على المعلومات التي تدخلها. عند وجود حساسية شديدة أو شك في التلوث التبادلي، لا تعتمد على هذه المقارنة وحدها واطلب تأكيداً مباشراً من الجهة المسؤولة.": {en:"This tool does not automatically inspect packages, verify suppliers, or certify food as safe. Results rely solely on the information you enter. For severe allergies or suspected cross-contact, do not rely on this comparison alone; obtain direct confirmation from the responsible provider.",fr:"Cet outil n’inspecte pas automatiquement les emballages, ne vérifie pas les fournisseurs et ne certifie pas l’innocuité des aliments. Le résultat dépend uniquement des informations saisies. En cas d’allergie grave ou de contamination croisée suspectée, ne vous fiez pas uniquement à cette comparaison et demandez une confirmation directe au responsable.",it:"Questo strumento non esamina automaticamente le confezioni, non verifica i fornitori e non certifica che un alimento sia sicuro. Il risultato dipende esclusivamente dalle informazioni inserite. In caso di allergia grave o sospetta contaminazione incrociata, non affidarti solo a questo confronto e chiedi conferma diretta al responsabile.",de:"Dieses Tool prüft Verpackungen nicht automatisch, verifiziert keine Lieferanten und bescheinigt nicht, dass Lebensmittel sicher sind. Das Ergebnis basiert ausschließlich auf Ihren Angaben. Bei schweren Allergien oder Verdacht auf Kreuzkontakt verlassen Sie sich nicht allein auf diesen Vergleich und holen Sie eine direkte Bestätigung der verantwortlichen Stelle ein.",es:"Esta herramienta no inspecciona automáticamente los envases, no verifica a los proveedores ni certifica que un alimento sea seguro. El resultado depende exclusivamente de la información introducida. Ante alergias graves o sospecha de contacto cruzado, no confíe solo en esta comparación y solicite confirmación directa al responsable."},
    "مقارنة مسببات الحساسية المعلنة": {en:"Compare declared allergens",fr:"Comparer les allergènes déclarés",it:"Confronta gli allergeni dichiarati",de:"Deklarierte Allergene vergleichen",es:"Comparar alérgenos declarados"},
    "مراجعة استبدال مكوّن غذائي": {en:"Review a food ingredient substitution",fr:"Examiner le remplacement d’un ingrédient alimentaire",it:"Esamina la sostituzione di un ingrediente alimentare",de:"Austausch einer Lebensmittelzutat prüfen",es:"Revisar la sustitución de un ingrediente alimentario"},
    "إعداد أسئلة للمطعم أو المورد": {en:"Prepare questions for a restaurant or supplier",fr:"Préparer des questions pour un restaurant ou un fournisseur",it:"Prepara domande per un ristorante o fornitore",de:"Fragen für ein Restaurant oder einen Lieferanten vorbereiten",es:"Preparar preguntas para un restaurante o proveedor"},
    "قارن المعلومات المعلنة": {en:"Compare declared information",fr:"Comparer les informations déclarées",it:"Confronta le informazioni dichiarate",de:"Deklarierte Angaben vergleichen",es:"Comparar la información declarada"},
    "راجع البديل": {en:"Review the alternative",fr:"Examiner l’alternative",it:"Esamina l’alternativa",de:"Alternative prüfen",es:"Revisar la alternativa"},
    "أنشئ قائمة الأسئلة": {en:"Create question list",fr:"Créer la liste de questions",it:"Crea elenco di domande",de:"Fragenliste erstellen",es:"Crear lista de preguntas"},
    "المكتبة الطبية والعلمية": {en:"Medical and scientific library",fr:"Bibliothèque médicale et scientifique",it:"Biblioteca medica e scientifica",de:"Medizinische und wissenschaftliche Bibliothek",es:"Biblioteca médica y científica"},
    "الدراسات السريرية": {en:"Clinical studies",fr:"Études cliniques",it:"Studi clinici",de:"Klinische Studien",es:"Estudios clínicos"},
    "الأشعة السينية (X-ray)": {en:"X-ray",fr:"Radiographie (rayons X)",it:"Radiografia (raggi X)",de:"Röntgen",es:"Radiografía (rayos X)"},
    "التصوير بالموجات فوق الصوتية (Ultrasound / Echo)": {en:"Ultrasound / Echo",fr:"Échographie",it:"Ecografia",de:"Ultraschall / Echo",es:"Ecografía"},
    "التصوير بالرنين المغناطيسي (MRI)": {en:"Magnetic resonance imaging (MRI)",fr:"Imagerie par résonance magnétique (IRM)",it:"Risonanza magnetica (RM)",de:"Magnetresonanztomographie (MRT)",es:"Resonancia magnética (RM)"},
    "التصوير الطبقي المحوري (CT Scan)": {en:"Computed tomography (CT scan)",fr:"Tomodensitométrie (scanner)",it:"Tomografia computerizzata (TC)",de:"Computertomographie (CT)",es:"Tomografía computarizada (TC)"},
    "العلاج الفيزيائي وإعادة التأهيل الحركي": {en:"Physiotherapy and motor rehabilitation",fr:"Physiothérapie et rééducation motrice",it:"Fisioterapia e riabilitazione motoria",de:"Physiotherapie und motorische Rehabilitation",es:"Fisioterapia y rehabilitación motora"},
    "بيع وتأجير المعدات الطبية": {en:"Medical equipment sales and rental",fr:"Vente et location de matériel médical",it:"Vendita e noleggio di attrezzature mediche",de:"Verkauf und Vermietung medizinischer Geräte",es:"Venta y alquiler de equipos médicos"},
    "دليل المراكز والخدمات الطبية المعتمدة": {en:"Approved medical centres and services directory",fr:"Annuaire des centres et services médicaux agréés",it:"Elenco dei centri e servizi medici approvati",de:"Verzeichnis zugelassener medizinischer Zentren und Dienste",es:"Directorio de centros y servicios médicos aprobados"},
    "البحث في الدليل": {en:"Search the directory",fr:"Rechercher dans l’annuaire",it:"Cerca nell’elenco",de:"Verzeichnis durchsuchen",es:"Buscar en el directorio"},
    "الإعلانات والعروض والخصومات": {en:"Listings, offers and discounts",fr:"Annonces, offres et réductions",it:"Annunci, offerte e sconti",de:"Einträge, Angebote und Rabatte",es:"Anuncios, ofertas y descuentos"},
    "التواصل الرسمي": {en:"Official contact",fr:"Contact officiel",it:"Contatto ufficiale",de:"Offizieller Kontakt",es:"Contacto oficial"},
    "واتساب RAFIQ": {en:"RAFIQ WhatsApp",fr:"WhatsApp RAFIQ",it:"WhatsApp RAFIQ",de:"RAFIQ WhatsApp",es:"WhatsApp de RAFIQ"},
    "المناطق": {en:"Regions",fr:"Régions",it:"Regioni",de:"Regionen",es:"Regiones"}
  });

  // Additional reviewed translations for admin, FAQ, care and legacy pages.
  Object.assign(extraTranslations, {
    "الصفحة غير موجودة": {en:"Page not found",fr:"Page introuvable",it:"Pagina non trovata",de:"Seite nicht gefunden",es:"Página no encontrada"},
    "يبدو أن هذا الرابط قديم أو لم يعد مستخدمًا. افتح الصفحة الرئيسية لـ RAFIQ.": {en:"This link may be outdated or no longer in use. Open the RAFIQ homepage.",fr:"Ce lien est peut-être obsolète ou n’est plus utilisé. Ouvrez la page d’accueil de RAFIQ.",it:"Questo link potrebbe essere obsoleto o non più utilizzato. Apri la home page di RAFIQ.",de:"Dieser Link ist möglicherweise veraltet oder wird nicht mehr verwendet. Öffnen Sie die RAFIQ-Startseite.",es:"Este enlace puede estar desactualizado o ya no utilizarse. Abra la página de inicio de RAFIQ."},
    "العودة إلى RAFIQ": {en:"Back to RAFIQ",fr:"Retour à RAFIQ",it:"Torna a RAFIQ",de:"Zurück zu RAFIQ",es:"Volver a RAFIQ"},
    "لوحة المدير": {en:"Manager dashboard",fr:"Tableau de bord du responsable",it:"Dashboard del responsabile",de:"Verwaltungs-Dashboard",es:"Panel del administrador"},
    "لوحة مدير RAFIQ": {en:"RAFIQ manager dashboard",fr:"Tableau de bord du responsable RAFIQ",it:"Dashboard del responsabile RAFIQ",de:"RAFIQ-Verwaltungs-Dashboard",es:"Panel del administrador de RAFIQ"},
    "إدارة RAFIQ: طلبات التعاقد، دليل المراكز، وطلبات CV وCover Letter": {en:"RAFIQ management: partnership applications, centre directory, and CV and Cover Letter requests",fr:"Gestion RAFIQ : demandes de partenariat, annuaire des centres et demandes de CV et lettres de motivation",it:"Gestione RAFIQ: richieste di partnership, elenco centri e richieste di CV e lettere di presentazione",de:"RAFIQ-Verwaltung: Partnerschaftsanträge, Zentrumsverzeichnis sowie CV- und Anschreiben-Anfragen",es:"Administración de RAFIQ: solicitudes de colaboración, directorio de centros y solicitudes de CV y cartas de presentación"},
    "الوصول الفعلي محمي بتسجيل دخول حساب المدير وصلاحية Admin نشطة في Supabase. لا تعتمد المنصة على إخفاء الرابط لحماية البيانات.": {en:"Access is protected by manager sign-in and an active Admin role in Supabase. Hiding the link is not used as data protection.",fr:"L’accès est protégé par la connexion du responsable et un rôle Admin actif dans Supabase. La dissimulation du lien ne constitue pas une protection des données.",it:"L’accesso è protetto dall’autenticazione del responsabile e da un ruolo Admin attivo in Supabase. Nascondere il link non è una protezione dei dati.",de:"Der Zugriff wird durch die Anmeldung des Managers und eine aktive Admin-Rolle in Supabase geschützt. Das Verbergen des Links gilt nicht als Datenschutzmaßnahme.",es:"El acceso está protegido mediante el inicio de sesión del administrador y un rol Admin activo en Supabase. Ocultar el enlace no protege los datos."},
    "الدخول الآمن باستخدام Google": {en:"Secure sign-in with Google",fr:"Connexion sécurisée avec Google",it:"Accesso sicuro con Google",de:"Sichere Anmeldung mit Google",es:"Inicio de sesión seguro con Google"},
    "قائمة الخدمات": {en:"Services menu",fr:"Menu des services",it:"Menu dei servizi",de:"Dienstemenü",es:"Menú de servicios"},
    "إنشاء CV & Cover Letter": {en:"Create CV & Cover Letter",fr:"Créer un CV et une lettre de motivation",it:"Crea CV e lettera di presentazione",de:"Lebenslauf und Anschreiben erstellen",es:"Crear CV y carta de presentación"},
    "ملف خدمة إعداد السيرة الذاتية ورسالة التغطية: الطلبات، الملفات المرفقة، مراجعة الدفع، والملفات المعتمدة.": {en:"CV and Cover Letter service workspace: requests, attachments, payment review, and approved files.",fr:"Espace du service CV et lettre de motivation : demandes, pièces jointes, vérification du paiement et fichiers approuvés.",it:"Area del servizio CV e lettera di presentazione: richieste, allegati, verifica del pagamento e file approvati.",de:"Arbeitsbereich für Lebensläufe und Anschreiben: Anfragen, Anhänge, Zahlungsprüfung und freigegebene Dateien.",es:"Área del servicio de CV y carta de presentación: solicitudes, archivos adjuntos, revisión de pagos y archivos aprobados."},
    "تظهر الملفات المرتبطة بالطلبات مع حالتها. الرفض يحفظ السجل ولا يحذف الملف.": {en:"Files linked to requests appear with their status. Rejection preserves the record and does not delete the file.",fr:"Les fichiers associés aux demandes apparaissent avec leur statut. Un refus conserve l’enregistrement sans supprimer le fichier.",it:"I file collegati alle richieste vengono mostrati con il relativo stato. Il rifiuto conserva il record e non elimina il file.",de:"Mit Anfragen verknüpfte Dateien werden mit ihrem Status angezeigt. Eine Ablehnung bewahrt den Datensatz und löscht die Datei nicht.",es:"Los archivos vinculados a las solicitudes aparecen con su estado. El rechazo conserva el registro y no elimina el archivo."},
    "تظهر هنا ملفات CV وCover Letter التي اعتمدتها الإدارة بعد مراجعة الدفع والملفات.": {en:"CV and Cover Letter files approved by management after payment and file review appear here.",fr:"Les fichiers CV et lettres de motivation approuvés par la direction après vérification du paiement et des documents apparaissent ici.",it:"Qui vengono mostrati i file CV e lettere di presentazione approvati dalla direzione dopo la verifica del pagamento e dei documenti.",de:"Hier erscheinen Lebensläufe und Anschreiben, die nach Prüfung der Zahlung und Unterlagen von der Verwaltung freigegeben wurden.",es:"Aquí aparecen los archivos de CV y cartas de presentación aprobados por la administración tras revisar el pago y los documentos."},
    "تُضاف المراكز إلى الدليل وتُراجع بياناتها من الإدارة مباشرة. لا توجد نماذج انتساب عامة. بوابة الموظفين مخصصة للمراكز التي تم ربط حساباتها واعتمادها.": {en:"Centres are added to the directory and their details are reviewed directly by management. There are no public registration forms. The staff portal is for centres whose accounts have been linked and approved.",fr:"Les centres sont ajoutés à l’annuaire et leurs informations sont vérifiées directement par la direction. Il n’existe pas de formulaire public d’adhésion. Le portail du personnel est réservé aux centres dont les comptes ont été associés et approuvés.",it:"I centri vengono aggiunti all’elenco e i relativi dati sono verificati direttamente dalla direzione. Non esistono moduli pubblici di adesione. Il portale del personale è riservato ai centri i cui account sono stati collegati e approvati.",de:"Zentren werden in das Verzeichnis aufgenommen und ihre Angaben direkt von der Verwaltung geprüft. Es gibt keine öffentlichen Registrierungsformulare. Das Mitarbeiterportal ist Zentren vorbehalten, deren Konten verknüpft und genehmigt wurden.",es:"Los centros se añaden al directorio y la administración revisa directamente sus datos. No hay formularios públicos de afiliación. El portal de empleados es para centros cuyas cuentas han sido vinculadas y aprobadas."},
    "تعرض الإدارة الأجهزة المرتبطة بالمراكز. عند تبديل هاتف أو كمبيوتر، ألغِ ربط الجهاز القديم أولاً ثم سجّل الجهاز الجديد.": {en:"Management can view devices linked to centres. When replacing a phone or computer, unlink the old device before registering the new one.",fr:"La direction peut consulter les appareils associés aux centres. Lors du remplacement d’un téléphone ou ordinateur, dissociez d’abord l’ancien appareil avant d’enregistrer le nouveau.",it:"La direzione può visualizzare i dispositivi collegati ai centri. Quando si sostituisce un telefono o computer, scollega prima il vecchio dispositivo e poi registra il nuovo.",de:"Die Verwaltung kann die mit Zentren verknüpften Geräte anzeigen. Beim Austausch eines Telefons oder Computers muss zuerst das alte Gerät getrennt und dann das neue registriert werden.",es:"La administración puede ver los dispositivos vinculados a los centros. Al cambiar un teléfono u ordenador, desvincule primero el dispositivo antiguo y registre el nuevo."},
    "جارٍ تحميل الأجهزة…": {en:"Loading devices…",fr:"Chargement des appareils…",it:"Caricamento dei dispositivi…",de:"Geräte werden geladen…",es:"Cargando dispositivos…"},
    "طلبات انتساب المؤسسات الصحية": {en:"Healthcare institution applications",fr:"Demandes d’adhésion des établissements de santé",it:"Richieste di adesione delle strutture sanitarie",de:"Anträge von Gesundheitseinrichtungen",es:"Solicitudes de afiliación de instituciones sanitarias"},
    "كل طلب جديد يظهر هنا مباشرة. راجع البيانات ثم اختر وضع قيد المراجعة أو الموافقة أو الرفض.": {en:"Each new request appears here. Review the details, then choose under review, approve, or reject.",fr:"Chaque nouvelle demande apparaît ici. Vérifiez les informations, puis choisissez en cours d’examen, approuver ou refuser.",it:"Ogni nuova richiesta appare qui. Controlla i dati e scegli in esame, approva o rifiuta.",de:"Jeder neue Antrag erscheint hier. Prüfen Sie die Angaben und wählen Sie in Prüfung, genehmigen oder ablehnen.",es:"Cada nueva solicitud aparece aquí. Revise los datos y elija en revisión, aprobar o rechazar."},
    "طلب معلّق": {en:"Pending request",fr:"Demande en attente",it:"Richiesta in sospeso",de:"Ausstehender Antrag",es:"Solicitud pendiente"},
    "تحديد إشعارات الانتساب كمقروءة": {en:"Mark partnership notifications as read",fr:"Marquer les notifications d’adhésion comme lues",it:"Segna come lette le notifiche di adesione",de:"Partnerschaftsbenachrichtigungen als gelesen markieren",es:"Marcar notificaciones de afiliación como leídas"},
    "الأجهزة المعتمدة للمدير": {en:"Manager approved devices",fr:"Appareils approuvés du responsable",it:"Dispositivi approvati del responsabile",de:"Genehmigte Geräte der Verwaltung",es:"Dispositivos aprobados del administrador"},
    "يسمح النظام بجهازين فقط: الهاتف والكمبيوتر. اعتماد الكمبيوتر يتم من الهاتف المسجّل، ولا يُستخدم QR.": {en:"The system allows only two devices: a phone and a computer. The computer is approved from the registered phone; no QR is used.",fr:"Le système autorise uniquement deux appareils : un téléphone et un ordinateur. L’ordinateur est approuvé depuis le téléphone enregistré ; aucun QR n’est utilisé.",it:"Il sistema consente solo due dispositivi: un telefono e un computer. Il computer viene approvato dal telefono registrato; non si usa alcun QR.",de:"Das System erlaubt nur zwei Geräte: ein Telefon und einen Computer. Der Computer wird über das registrierte Telefon freigegeben; QR wird nicht verwendet.",es:"El sistema permite solo dos dispositivos: un teléfono y un ordenador. El ordenador se aprueba desde el teléfono registrado; no se utiliza QR."},
    "مؤشرات المنصة المسجّلة": {en:"Recorded platform metrics",fr:"Indicateurs enregistrés de la plateforme",it:"Metriche registrate della piattaforma",de:"Erfasste Plattformkennzahlen",es:"Métricas registradas de la plataforma"},
    "عمليات تثبيت التطبيق المسجّلة": {en:"Recorded app installations",fr:"Installations enregistrées de l’application",it:"Installazioni registrate dell’app",de:"Erfasste App-Installationen",es:"Instalaciones registradas de la aplicación"},
    "طلبات CV وCover Letter": {en:"CV and Cover Letter requests",fr:"Demandes de CV et lettres de motivation",it:"Richieste CV e lettere di presentazione",de:"Anfragen für Lebensläufe und Anschreiben",es:"Solicitudes de CV y cartas de presentación"},
    "ملفات CV المقدّمة": {en:"Submitted CV files",fr:"Fichiers CV soumis",it:"File CV inviati",de:"Eingereichte Lebensläufe",es:"Archivos de CV enviados"},
    "عمليات تثبيت خلال 7 أيام": {en:"Installations in the last 7 days",fr:"Installations au cours des 7 derniers jours",it:"Installazioni negli ultimi 7 giorni",de:"Installationen in den letzten 7 Tagen",es:"Instalaciones en los últimos 7 días"},
    "تثبيتات أجهزة الهاتف/اللوحي": {en:"Phone/tablet installations",fr:"Installations sur téléphone/tablette",it:"Installazioni su telefono/tablet",de:"Installationen auf Telefon/Tablet",es:"Instalaciones en teléfono/tableta"},
    "تثبيتات أجهزة الكمبيوتر": {en:"Computer installations",fr:"Installations sur ordinateur",it:"Installazioni su computer",de:"Computerinstallationen",es:"Instalaciones en ordenador"},
    "الأسئلة الشائعة حول دليل RAFIQ": {en:"RAFIQ directory FAQs",fr:"FAQ sur l’annuaire RAFIQ",it:"FAQ sull’elenco RAFIQ",de:"FAQ zum RAFIQ-Verzeichnis",es:"Preguntas frecuentes del directorio RAFIQ"},
    "ما الخدمات التي يشملها الدليل؟": {en:"Which services are included in the directory?",fr:"Quels services figurent dans l’annuaire ?",it:"Quali servizi sono inclusi nell’elenco?",de:"Welche Dienste umfasst das Verzeichnis?",es:"¿Qué servicios incluye el directorio?"},
    "المختبرات الطبية، مراكز الأشعة والتصوير، مراكز العلاج الفيزيائي، ومراكز بيع وتأجير المعدات الطبية.": {en:"Medical laboratories, radiology and imaging centres, physiotherapy centres, and medical equipment sales and rental centres.",fr:"Laboratoires médicaux, centres de radiologie et d’imagerie, centres de physiothérapie et centres de vente et de location de matériel médical.",it:"Laboratori medici, centri di radiologia e diagnostica per immagini, centri di fisioterapia e centri di vendita e noleggio di attrezzature mediche.",de:"Medizinische Labore, Radiologie- und Bildgebungszentren, Physiotherapiezentren sowie Verkaufs- und Vermietungsstellen für medizinische Geräte.",es:"Laboratorios médicos, centros de radiología e imagen, centros de fisioterapia y centros de venta y alquiler de equipos médicos."},
    "هل كل مركز أو عرض يظهر في المنصة معتمد؟": {en:"Is every centre or offer shown on the platform approved?",fr:"Chaque centre ou offre affiché sur la plateforme est-il approuvé ?",it:"Ogni centro o offerta mostrata sulla piattaforma è approvata?",de:"Ist jedes auf der Plattform angezeigte Zentrum oder Angebot genehmigt?",es:"¿Están aprobados todos los centros u ofertas que aparecen en la plataforma?"},
    "لا يُنشر أي مركز أو عرض أو خصم قبل مراجعة إدارة RAFIQ والموافقة عليه.": {en:"No centre, offer, or discount is published before RAFIQ management reviews and approves it.",fr:"Aucun centre, offre ou remise n’est publié avant examen et approbation par la direction de RAFIQ.",it:"Nessun centro, offerta o sconto viene pubblicato prima della revisione e dell’approvazione della direzione RAFIQ.",de:"Kein Zentrum, Angebot oder Rabatt wird vor Prüfung und Genehmigung durch die RAFIQ-Verwaltung veröffentlicht.",es:"Ningún centro, oferta o descuento se publica antes de la revisión y aprobación de la administración de RAFIQ."},
    "كيف أتأكد من قيمة الخصم؟": {en:"How can I verify the discount amount?",fr:"Comment vérifier le montant de la remise ?",it:"Come posso verificare l’importo dello sconto?",de:"Wie kann ich den Rabattbetrag überprüfen?",es:"¿Cómo puedo verificar el importe del descuento?"},
    "تُعرض قيمة الخصم وشروطه بعد اعتمادها من الإدارة. لا تعتمد على أي قيمة غير منشورة رسميًا في دليل RAFIQ.": {en:"The discount amount and terms are displayed after management approval. Do not rely on any amount not officially published in the RAFIQ directory.",fr:"Le montant et les conditions de la remise sont affichés après approbation de la direction. Ne vous fiez à aucun montant qui n’est pas officiellement publié dans l’annuaire RAFIQ.",it:"L’importo e le condizioni dello sconto vengono mostrati dopo l’approvazione della direzione. Non fare affidamento su importi non pubblicati ufficialmente nell’elenco RAFIQ.",de:"Rabattbetrag und Bedingungen werden nach Freigabe durch die Verwaltung angezeigt. Verlassen Sie sich nicht auf Beträge, die nicht offiziell im RAFIQ-Verzeichnis veröffentlicht wurden.",es:"El importe y las condiciones del descuento se muestran tras la aprobación administrativa. No confíe en importes que no estén publicados oficialmente en el directorio RAFIQ."},
    "هل يدفع العميل إلى RAFIQ؟": {en:"Does the customer pay RAFIQ?",fr:"Le client paie-t-il RAFIQ ?",it:"Il cliente paga RAFIQ?",de:"Zahlt der Kunde an RAFIQ?",es:"¿El cliente paga a RAFIQ?"},
    "لا. يدفع العميل إلى المركز مباشرة. RAFIQ لا تستلم أموال العملاء ولا تنفذ تحويلات مالية نيابة عنهم.": {en:"No. The customer pays the centre directly. RAFIQ does not receive customer funds or make transfers on their behalf.",fr:"Non. Le client paie directement le centre. RAFIQ ne reçoit pas les fonds des clients et n’effectue pas de virements en leur nom.",it:"No. Il cliente paga direttamente il centro. RAFIQ non riceve denaro dai clienti né effettua trasferimenti per loro conto.",de:"Nein. Der Kunde bezahlt das Zentrum direkt. RAFIQ nimmt keine Kundengelder entgegen und führt keine Überweisungen in ihrem Namen durch.",es:"No. El cliente paga directamente al centro. RAFIQ no recibe fondos de clientes ni realiza transferencias en su nombre."},
    "هل يمكن إصدار كود خصم؟": {en:"Can a discount code be issued?",fr:"Un code de réduction peut-il être émis ?",it:"È possibile emettere un codice sconto?",de:"Kann ein Rabattcode ausgestellt werden?",es:"¿Se puede emitir un código de descuento?"},
    "يصدر الكود بعد اعتماد الإدارة لقيمة الخصم وشروطه والمركز. الكود مخصص لاستخدام واحد ويُغلق بعد تأكيد تنفيذ الخدمة.": {en:"The code is issued after management approves the discount amount, terms, and centre. It is for one-time use and is closed after service completion is confirmed.",fr:"Le code est émis après approbation par la direction du montant, des conditions et du centre. Il est à usage unique et est clôturé après confirmation de la réalisation du service.",it:"Il codice viene emesso dopo l’approvazione da parte della direzione dell’importo, delle condizioni e del centro. È monouso e viene chiuso dopo la conferma del servizio.",de:"Der Code wird ausgestellt, nachdem die Verwaltung Rabattbetrag, Bedingungen und Zentrum genehmigt hat. Er ist einmalig verwendbar und wird nach Bestätigung der Leistung geschlossen.",es:"El código se emite después de que la administración apruebe el importe, las condiciones y el centro. Es de un solo uso y se cierra tras confirmar la prestación del servicio."},
    "ما المناطق التي يغطيها الدليل؟": {en:"Which areas does the directory cover?",fr:"Quelles régions l’annuaire couvre-t-il ?",it:"Quali aree copre l’elenco?",de:"Welche Gebiete deckt das Verzeichnis ab?",es:"¿Qué zonas cubre el directorio?"},
    "طرابلس، الضنية، زغرتا، الكورة، البترون، بيروت، وباقي لبنان تدريجيًا وفق المراكز المعتمدة.": {en:"Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut, and the rest of Lebanon as approved centres become available.",fr:"Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beyrouth et le reste du Liban au fur et à mesure de la disponibilité des centres approuvés.",it:"Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut e il resto del Libano man mano che diventano disponibili centri approvati.",de:"Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut und der übrige Libanon entsprechend der Verfügbarkeit genehmigter Zentren.",es:"Trípoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut y el resto del Líbano a medida que haya centros aprobados."},
    "هل يقدم RAFIQ تشخيصًا أو وصفات طبية؟": {en:"Does RAFIQ provide diagnoses or prescriptions?",fr:"RAFIQ fournit-il des diagnostics ou des ordonnances ?",it:"RAFIQ fornisce diagnosi o prescrizioni?",de:"Bietet RAFIQ Diagnosen oder Rezepte an?",es:"¿RAFIQ ofrece diagnósticos o recetas?"},
    "لا. الدليل لا يشخّص ولا يصف دواء ولا يغيّر العلاج. في الحالات الطارئة يجب التواصل فورًا مع الإسعاف أو الفريق الطبي المعالج.": {en:"No. The directory does not diagnose, prescribe medication, or change treatment. In emergencies, contact emergency services or the treating medical team immediately.",fr:"Non. L’annuaire ne pose pas de diagnostic, ne prescrit pas de médicaments et ne modifie pas les traitements. En cas d’urgence, contactez immédiatement les secours ou l’équipe médicale traitante.",it:"No. L’elenco non formula diagnosi, non prescrive farmaci e non modifica le cure. In caso di emergenza, contatta subito i servizi di emergenza o il team medico curante.",de:"Nein. Das Verzeichnis stellt keine Diagnosen, verschreibt keine Medikamente und ändert keine Behandlung. Wenden Sie sich im Notfall sofort an den Rettungsdienst oder das behandelnde medizinische Team.",es:"No. El directorio no diagnostica, no prescribe medicamentos ni modifica tratamientos. En caso de emergencia, contacte inmediatamente con los servicios de emergencia o el equipo médico tratante."},
    "هل يستقبل الموقع طلبات تسجيل أو انتساب؟": {en:"Does the website accept registration or membership applications?",fr:"Le site accepte-t-il les demandes d’inscription ou d’adhésion ?",it:"Il sito accetta richieste di registrazione o adesione?",de:"Nimmt die Website Registrierungs- oder Mitgliedschaftsanträge an?",es:"¿El sitio acepta solicitudes de registro o afiliación?"},
    "لا. أُزيلت نماذج التقديم والتسجيل العامة. تبقى خدمة CV وCover Letter مستقلة عن دليل المراكز.": {en:"No. Public application and registration forms have been removed. The CV and Cover Letter service remains separate from the centre directory.",fr:"Non. Les formulaires publics de candidature et d’inscription ont été supprimés. Le service CV et lettre de motivation reste indépendant de l’annuaire des centres.",it:"No. I moduli pubblici di candidatura e registrazione sono stati rimossi. Il servizio CV e lettera di presentazione resta separato dall’elenco dei centri.",de:"Nein. Öffentliche Bewerbungs- und Registrierungsformulare wurden entfernt. Der CV- und Anschreibendienst bleibt vom Zentrumsverzeichnis getrennt.",es:"No. Se han eliminado los formularios públicos de solicitud y registro. El servicio de CV y carta de presentación sigue siendo independiente del directorio de centros."},
    "دليل استخدام RAFIQ": {en:"How to use RAFIQ",fr:"Guide d’utilisation de RAFIQ",it:"Guida all’uso di RAFIQ",de:"Anleitung zur Nutzung von RAFIQ",es:"Guía de uso de RAFIQ"},
    "كيف تستخدم دليل RAFIQ؟": {en:"How do you use the RAFIQ directory?",fr:"Comment utiliser l’annuaire RAFIQ ?",it:"Come si usa l’elenco RAFIQ?",de:"Wie verwenden Sie das RAFIQ-Verzeichnis?",es:"¿Cómo se utiliza el directorio RAFIQ?"},
    "اختر نوع الخدمة": {en:"Choose a service type",fr:"Choisissez un type de service",it:"Scegli un tipo di servizio",de:"Wählen Sie eine Dienstleistungsart",es:"Elija un tipo de servicio"},
    "اختر المنطقة": {en:"Choose an area",fr:"Choisissez une région",it:"Scegli un’area",de:"Wählen Sie eine Region",es:"Elija una zona"},
    "راجع المركز والعرض": {en:"Review the centre and offer",fr:"Consultez le centre et l’offre",it:"Controlla il centro e l’offerta",de:"Prüfen Sie das Zentrum und das Angebot",es:"Revise el centro y la oferta"},
    "تواصل وادفع للمركز مباشرة": {en:"Contact and pay the centre directly",fr:"Contactez le centre et payez-le directement",it:"Contatta e paga direttamente il centro",de:"Kontaktieren Sie das Zentrum und bezahlen Sie es direkt",es:"Contacte y pague directamente al centro"},
    "يتواصل العميل مع المركز ويدفع له مباشرة. RAFIQ لا تستلم أموال العملاء ولا تنفذ التحويلات.": {en:"The customer contacts and pays the centre directly. RAFIQ does not receive customer funds or make transfers.",fr:"Le client contacte le centre et le paie directement. RAFIQ ne reçoit pas les fonds des clients et n’effectue pas de virements.",it:"Il cliente contatta e paga direttamente il centro. RAFIQ non riceve denaro dai clienti né effettua trasferimenti.",de:"Der Kunde kontaktiert und bezahlt das Zentrum direkt. RAFIQ nimmt keine Kundengelder entgegen und führt keine Überweisungen durch.",es:"El cliente contacta y paga directamente al centro. RAFIQ no recibe fondos de clientes ni realiza transferencias."},
    "افتح بوت RAFIQ": {en:"Open the RAFIQ bot",fr:"Ouvrir le bot RAFIQ",it:"Apri il bot RAFIQ",de:"RAFIQ-Bot öffnen",es:"Abrir el bot de RAFIQ"},
    "معلومات الرعاية المنزلية": {en:"Home care information",fr:"Informations sur les soins à domicile",it:"Informazioni sull’assistenza domiciliare",de:"Informationen zur häuslichen Pflege",es:"Información sobre atención domiciliaria"},
    "مقدم الرعاية المنزلية": {en:"Home caregiver",fr:"Auxiliaire de vie à domicile",it:"Assistente domiciliare",de:"Häusliche Betreuungskraft",es:"Cuidador domiciliario"},
    "ما هو عمل مقدم الرعاية المنزلية؟": {en:"What does a home caregiver do?",fr:"Quel est le rôle d’un auxiliaire de vie à domicile ?",it:"Qual è il ruolo di un assistente domiciliare?",de:"Was macht eine häusliche Betreuungskraft?",es:"¿Qué hace un cuidador domiciliario?"},
    "المهام اليومية الأساسية": {en:"Core daily tasks",fr:"Tâches quotidiennes essentielles",it:"Attività quotidiane principali",de:"Wichtige tägliche Aufgaben",es:"Tareas diarias principales"},
    "الاستحمام والنظافة": {en:"Bathing and hygiene",fr:"Toilette et hygiène",it:"Bagno e igiene",de:"Baden und Körperpflege",es:"Baño e higiene"},
    "تغيير الحفاض": {en:"Changing incontinence products",fr:"Changement de protection",it:"Cambio del pannolone",de:"Wechsel von Inkontinenzmaterial",es:"Cambio de pañal"},
    "الإطعام": {en:"Assistance with meals",fr:"Aide à l’alimentation",it:"Assistenza durante i pasti",de:"Unterstützung bei der Nahrungsaufnahme",es:"Ayuda con la alimentación"},
    "العناية الشخصية": {en:"Personal care",fr:"Soins personnels",it:"Cura personale",de:"Körperpflege",es:"Cuidado personal"},
    "تغيير وضعية الجسم": {en:"Repositioning",fr:"Changement de position",it:"Cambio di posizione",de:"Umlagern",es:"Cambio de posición"},
    "الرفقة والدعم": {en:"Companionship and support",fr:"Compagnie et soutien",it:"Compagnia e supporto",de:"Begleitung und Unterstützung",es:"Compañía y apoyo"},
    "أهداف مقدم الرعاية وأهميته للعائلة": {en:"Caregiver goals and value to the family",fr:"Objectifs de l’auxiliaire et intérêt pour la famille",it:"Obiettivi dell’assistente e valore per la famiglia",de:"Ziele der Betreuungskraft und Nutzen für die Familie",es:"Objetivos del cuidador y valor para la familia"},
    "ما الذي لا يدخل ضمن مهامه؟": {en:"What is outside their role?",fr:"Qu’est-ce qui ne relève pas de ses fonctions ?",it:"Cosa non rientra nelle sue mansioni?",de:"Was gehört nicht zu seinen Aufgaben?",es:"¿Qué queda fuera de sus funciones?"},
    "التواصل وطلب الخدمة": {en:"Contact and request a service",fr:"Contact et demande de service",it:"Contatti e richiesta del servizio",de:"Kontakt und Serviceanfrage",es:"Contacto y solicitud del servicio"},
    "اطلب الخدمة عبر واتساب": {en:"Request the service via WhatsApp",fr:"Demander le service via WhatsApp",it:"Richiedi il servizio tramite WhatsApp",de:"Service über WhatsApp anfragen",es:"Solicitar el servicio por WhatsApp"},
    "المحتوى للتوعية ولا يغني عن استشارة الطبيب المختص.": {en:"This content is for awareness and does not replace advice from a qualified physician.",fr:"Ce contenu est informatif et ne remplace pas l’avis d’un médecin qualifié.",it:"Questo contenuto è informativo e non sostituisce il parere di un medico qualificato.",de:"Diese Inhalte dienen der Information und ersetzen nicht die Beratung durch einen qualifizierten Arzt.",es:"Este contenido es informativo y no sustituye el consejo de un médico cualificado."},
    "رعاية كبار السن في المنزل في لبنان": {en:"Home care for older adults in Lebanon",fr:"Soins à domicile pour personnes âgées au Liban",it:"Assistenza domiciliare agli anziani in Libano",de:"Häusliche Pflege älterer Menschen im Libanon",es:"Atención domiciliaria a personas mayores en el Líbano"},
    "الخدمات الممكنة": {en:"Available services",fr:"Services possibles",it:"Servizi disponibili",de:"Mögliche Dienstleistungen",es:"Servicios disponibles"},
    "المساعدة في العناية الشخصية والنظافة.": {en:"Assistance with personal care and hygiene.",fr:"Aide aux soins personnels et à l’hygiène.",it:"Assistenza nella cura personale e nell’igiene.",de:"Unterstützung bei Körperpflege und Hygiene.",es:"Ayuda con el cuidado personal y la higiene."},
    "المساعدة في التغذية وإعداد ما يتفق عليه ضمن نطاق الخدمة.": {en:"Assistance with nutrition and agreed meal preparation within the service scope.",fr:"Aide à l’alimentation et à la préparation convenue des repas dans le cadre du service.",it:"Assistenza nell’alimentazione e nella preparazione concordata dei pasti nell’ambito del servizio.",de:"Unterstützung bei der Ernährung und vereinbarten Essenszubereitung im Rahmen der Dienstleistung.",es:"Ayuda con la alimentación y la preparación acordada de comidas dentro del servicio."},
    "المرافقة والدعم للأشخاص غير المستقلين.": {en:"Companionship and support for people who are not fully independent.",fr:"Accompagnement et soutien des personnes qui ne sont pas autonomes.",it:"Compagnia e supporto per persone non autosufficienti.",de:"Begleitung und Unterstützung für nicht selbstständige Personen.",es:"Acompañamiento y apoyo a personas que no son independientes."},
    "رعاية نهارية أو ليلية وفق الطلب.": {en:"Day or night care as requested.",fr:"Soins de jour ou de nuit selon la demande.",it:"Assistenza diurna o notturna su richiesta.",de:"Tages- oder Nachtpflege nach Bedarf.",es:"Atención diurna o nocturna según se solicite."},
    "المساعدة في الخروج أو التنقل وفق الاتفاق.": {en:"Assistance with outings or mobility as agreed.",fr:"Aide aux sorties ou aux déplacements selon accord.",it:"Assistenza nelle uscite o negli spostamenti secondo accordi.",de:"Unterstützung bei Ausgängen oder Mobilität nach Vereinbarung.",es:"Ayuda para salidas o desplazamientos según lo acordado."},
    "التمريض المنزلي في لبنان": {en:"Home nursing in Lebanon",fr:"Soins infirmiers à domicile au Liban",it:"Assistenza infermieristica domiciliare in Libano",de:"Häusliche Krankenpflege im Libanon",es:"Enfermería a domicilio en el Líbano"},
    "المطابقة": {en:"Matching",fr:"Mise en correspondance",it:"Abbinamento",de:"Vermittlung",es:"Asignación"},
    "للممرضين والممرضات": {en:"For nurses",fr:"Pour les infirmiers et infirmières",it:"Per infermieri e infermiere",de:"Für Pflegefachkräfte",es:"Para enfermeros y enfermeras"},
    "دور التمريض المنزلي": {en:"Role of home nursing",fr:"Rôle des soins infirmiers à domicile",it:"Ruolo dell’assistenza infermieristica domiciliare",de:"Aufgaben der häuslichen Krankenpflege",es:"Función de la enfermería a domicilio"},
    "الفرق بين مقدم الرعاية والممرض": {en:"Difference between a caregiver and a nurse",fr:"Différence entre auxiliaire de vie et infirmier",it:"Differenza tra assistente e infermiere",de:"Unterschied zwischen Betreuungskraft und Pflegefachkraft",es:"Diferencia entre cuidador y enfermero"},
    "كيف تختار مقدم رعاية للمسن؟": {en:"How to choose a caregiver for an older adult",fr:"Comment choisir un auxiliaire de vie pour une personne âgée ?",it:"Come scegliere un assistente per una persona anziana",de:"Wie wählt man eine Betreuungskraft für ältere Menschen aus?",es:"¿Cómo elegir un cuidador para una persona mayor?"},
    "رعاية المسن في المنزل": {en:"Caring for an older adult at home",fr:"Prendre soin d’une personne âgée à domicile",it:"Assistenza a una persona anziana a casa",de:"Pflege älterer Menschen zu Hause",es:"Cuidado de una persona mayor en casa"},
    "رعاية منزلية في البترون": {en:"Home care in Batroun",fr:"Soins à domicile à Batroun",it:"Assistenza domiciliare a Batroun",de:"Häusliche Pflege in Batroun",es:"Atención domiciliaria en Batroun"},
    "رعاية منزلية في بيروت": {en:"Home care in Beirut",fr:"Soins à domicile à Beyrouth",it:"Assistenza domiciliare a Beirut",de:"Häusliche Pflege in Beirut",es:"Atención domiciliaria en Beirut"},
    "رعاية منزلية في الضنية": {en:"Home care in Dinniyeh",fr:"Soins à domicile à Dinniyeh",it:"Assistenza domiciliare a Dinniyeh",de:"Häusliche Pflege in Dinniyeh",es:"Atención domiciliaria en Dinniyeh"},
    "رعاية منزلية البترون | RAFIQ": {en:"Batroun home care | RAFIQ",fr:"Soins à domicile à Batroun | RAFIQ",it:"Assistenza domiciliare a Batroun | RAFIQ",de:"Häusliche Pflege Batroun | RAFIQ",es:"Atención domiciliaria en Batroun | RAFIQ"},
    "رعاية منزلية بيروت | RAFIQ": {en:"Beirut home care | RAFIQ",fr:"Soins à domicile à Beyrouth | RAFIQ",it:"Assistenza domiciliare a Beirut | RAFIQ",de:"Häusliche Pflege Beirut | RAFIQ",es:"Atención domiciliaria en Beirut | RAFIQ"},
    "رعاية منزلية الضنية | RAFIQ": {en:"Dinniyeh home care | RAFIQ",fr:"Soins à domicile à Dinniyeh | RAFIQ",it:"Assistenza domiciliare a Dinniyeh | RAFIQ",de:"Häusliche Pflege Dinniyeh | RAFIQ",es:"Atención domiciliaria en Dinniyeh | RAFIQ"}
  });

  // Reviewed translations for hospitals, map, equipment, directories and application forms.
  Object.assign(extraTranslations, {
    "دليل المستشفيات في لبنان": {en:"Hospitals directory in Lebanon",fr:"Annuaire des hôpitaux au Liban",it:"Elenco degli ospedali in Libano",de:"Krankenhausverzeichnis im Libanon",es:"Directorio de hospitales del Líbano"},
    "دليل أولي للمستشفيات المدرجة في دليل المنشآت الصحية لوزارة الصحة العامة اللبنانية، مع أرقام التواصل ومناطق المستشفيات.": {en:"An initial directory of hospitals listed in the Lebanese Ministry of Public Health healthcare facilities directory, with contact numbers and areas.",fr:"Un premier annuaire des hôpitaux répertoriés dans le répertoire des établissements de santé du ministère libanais de la Santé publique, avec leurs numéros de contact et leurs régions.",it:"Un elenco iniziale degli ospedali inclusi nel registro delle strutture sanitarie del Ministero della Salute Pubblica libanese, con numeri di contatto e aree.",de:"Ein erstes Verzeichnis der Krankenhäuser im Verzeichnis der Gesundheitseinrichtungen des libanesischen Gesundheitsministeriums mit Kontaktnummern und Regionen.",es:"Un directorio inicial de hospitales incluidos en el registro de centros sanitarios del Ministerio de Salud Pública del Líbano, con teléfonos y zonas."},
    "ابحث باسم المستشفى أو البلدة أو القضاء": {en:"Search by hospital, town, or district",fr:"Rechercher par hôpital, localité ou district",it:"Cerca per ospedale, località o distretto",de:"Nach Krankenhaus, Ort oder Bezirk suchen",es:"Buscar por hospital, localidad o distrito"},
    "كل المحافظات": {en:"All governorates",fr:"Tous les gouvernorats",it:"Tutti i governatorati",de:"Alle Gouvernements",es:"Todas las gobernaciones"},
    "جارٍ تحميل دليل المستشفيات…": {en:"Loading the hospitals directory…",fr:"Chargement de l’annuaire des hôpitaux…",it:"Caricamento dell’elenco degli ospedali…",de:"Krankenhausverzeichnis wird geladen…",es:"Cargando el directorio de hospitales…"},
    "ملاحظة حول دقة العناوين:": {en:"Note on address accuracy:",fr:"Remarque sur la précision des adresses :",it:"Nota sulla precisione degli indirizzi:",de:"Hinweis zur Adressgenauigkeit:",es:"Nota sobre la precisión de las direcciones:"},
    "بعض السجلات المتاحة من دليل الوزارة تعرض المنطقة أو القضاء فقط، وليس اسم الشارع ورقم المبنى. لذلك نعرض مستوى العنوان المتاح كما ورد في المصدر، ولا نخترع عنواناً تفصيلياً أو إحداثيات.": {en:"Some records in the Ministry directory provide only the area or district, not a street name and building number. We display the available address level as provided by the source and do not invent detailed addresses or coordinates.",fr:"Certains dossiers du répertoire du ministère indiquent uniquement la région ou le district, sans rue ni numéro de bâtiment. Nous affichons le niveau d’adresse disponible dans la source, sans inventer d’adresse détaillée ni de coordonnées.",it:"Alcuni record dell’elenco ministeriale indicano solo l’area o il distretto, non la via e il numero civico. Mostriamo il livello di indirizzo disponibile nella fonte, senza inventare indirizzi dettagliati o coordinate.",de:"Einige Einträge im Verzeichnis des Ministeriums enthalten nur Gebiet oder Bezirk, nicht Straße und Hausnummer. Wir zeigen die in der Quelle verfügbaren Angaben und erfinden keine detaillierten Adressen oder Koordinaten.",es:"Algunos registros del directorio ministerial solo indican la zona o el distrito, no la calle ni el número. Mostramos el nivel de dirección disponible en la fuente y no inventamos direcciones detalladas ni coordenadas."},
    "تُحدّث بيانات كل مستشفى عند التحقق من العنوان التفصيلي معه.": {en:"Each hospital's details are updated after its full address is verified with it.",fr:"Les informations de chaque hôpital sont mises à jour après vérification de son adresse complète auprès de l’établissement.",it:"I dati di ogni ospedale vengono aggiornati dopo averne verificato l’indirizzo completo con la struttura.",de:"Die Angaben zu jedem Krankenhaus werden aktualisiert, sobald die vollständige Adresse mit der Einrichtung überprüft wurde.",es:"Los datos de cada hospital se actualizan tras verificar la dirección completa con el centro."},
    "مصدر بيانات الدفعة الأولى: دليل المنشآت الصحية — وزارة الصحة العامة اللبنانية. إدراج المستشفى في هذا الدليل لا يعني وجود شراكة تجارية أو اعتماد إعلان أو خصم من RAFIQ.": {en:"Initial data source: Healthcare Facilities Directory — Lebanese Ministry of Public Health. A hospital's inclusion does not imply a commercial partnership or approval of an advertisement or discount by RAFIQ.",fr:"Source initiale : Répertoire des établissements de santé — ministère libanais de la Santé publique. La présence d’un hôpital dans cet annuaire n’implique aucun partenariat commercial ni approbation d’une publicité ou d’une remise par RAFIQ.",it:"Fonte iniziale: Elenco delle strutture sanitarie — Ministero della Salute Pubblica libanese. La presenza di un ospedale nell’elenco non implica una partnership commerciale né l’approvazione di pubblicità o sconti da parte di RAFIQ.",de:"Erste Datenquelle: Verzeichnis der Gesundheitseinrichtungen — libanesisches Gesundheitsministerium. Die Aufnahme eines Krankenhauses bedeutet keine Geschäftspartnerschaft und keine Genehmigung von Werbung oder Rabatten durch RAFIQ.",es:"Fuente inicial: Directorio de centros sanitarios — Ministerio de Salud Pública del Líbano. La inclusión de un hospital no implica una asociación comercial ni la aprobación de anuncios o descuentos por parte de RAFIQ."},
    "خريطة لبنان التفاعلية": {en:"Interactive map of Lebanon",fr:"Carte interactive du Liban",it:"Mappa interattiva del Libano",de:"Interaktive Karte des Libanon",es:"Mapa interactivo del Líbano"},
    "استكشف المحافظات والأقضية والبلدات، وانتقل بين عرض الخريطة والقائمة. أُضيف دليل المستشفيات إلى Supabase. لن تظهر علامات على الخريطة إلا للمستشفيات التي تم التحقق من إحداثياتها الدقيقة.": {en:"Explore governorates, districts, and towns, and switch between map and list views. The hospitals directory is connected to Supabase. Map markers appear only for hospitals whose exact coordinates have been verified.",fr:"Explorez les gouvernorats, districts et localités, et passez de la carte à la liste. L’annuaire des hôpitaux est connecté à Supabase. Les marqueurs n’apparaissent que pour les hôpitaux dont les coordonnées exactes ont été vérifiées.",it:"Esplora governatorati, distretti e località e passa dalla mappa all’elenco. Il registro degli ospedali è collegato a Supabase. I segnaposto appaiono solo per gli ospedali con coordinate precise verificate.",de:"Erkunden Sie Gouvernements, Bezirke und Ortschaften und wechseln Sie zwischen Karten- und Listenansicht. Das Krankenhausverzeichnis ist mit Supabase verbunden. Kartenmarkierungen erscheinen nur für Krankenhäuser mit verifizierten genauen Koordinaten.",es:"Explore gobernaciones, distritos y localidades, y cambie entre el mapa y la lista. El directorio de hospitales está conectado a Supabase. Los marcadores solo aparecen para hospitales cuyas coordenadas exactas se han verificado."},
    "كل الأقضية": {en:"All districts",fr:"Tous les districts",it:"Tutti i distretti",de:"Alle Bezirke",es:"Todos los distritos"},
    "كل البلدات": {en:"All towns",fr:"Toutes les localités",it:"Tutte le località",de:"Alle Ortschaften",es:"Todas las localidades"},
    "عرض الخريطة": {en:"Map view",fr:"Vue carte",it:"Vista mappa",de:"Kartenansicht",es:"Vista de mapa"},
    "عرض القائمة": {en:"List view",fr:"Vue liste",it:"Vista elenco",de:"Listenansicht",es:"Vista de lista"},
    "الخريطة الجغرافية مقدمة من OpenStreetMap. لا تمثل العلامات مواقع مؤسسات RAFIQ.": {en:"The geographic map is provided by OpenStreetMap. Markers do not represent RAFIQ institution locations.",fr:"La carte géographique est fournie par OpenStreetMap. Les marqueurs ne représentent pas les emplacements des établissements RAFIQ.",it:"La mappa geografica è fornita da OpenStreetMap. I segnaposto non rappresentano sedi di istituzioni RAFIQ.",de:"Die geografische Karte wird von OpenStreetMap bereitgestellt. Markierungen zeigen keine Standorte von RAFIQ-Einrichtungen.",es:"El mapa geográfico es proporcionado por OpenStreetMap. Los marcadores no representan ubicaciones de instituciones RAFIQ."},
    "المناطق المطابقة": {en:"Matching areas",fr:"Régions correspondantes",it:"Aree corrispondenti",de:"Passende Gebiete",es:"Zonas coincidentes"},
    "المستشفيات على الخريطة": {en:"Hospitals on the map",fr:"Hôpitaux sur la carte",it:"Ospedali sulla mappa",de:"Krankenhäuser auf der Karte",es:"Hospitales en el mapa"},
    "جارٍ التحقق من إحداثيات المستشفيات المنشورة…": {en:"Verifying coordinates of listed hospitals…",fr:"Vérification des coordonnées des hôpitaux répertoriés…",it:"Verifica delle coordinate degli ospedali elencati…",de:"Koordinaten der aufgeführten Krankenhäuser werden überprüft…",es:"Verificando las coordenadas de los hospitales incluidos…"},
    "فتح دليل المستشفيات والعناوين وأرقام الهواتف": {en:"Open the hospitals directory, addresses, and phone numbers",fr:"Ouvrir l’annuaire des hôpitaux, adresses et numéros de téléphone",it:"Apri l’elenco degli ospedali, gli indirizzi e i numeri di telefono",de:"Krankenhausverzeichnis, Adressen und Telefonnummern öffnen",es:"Abrir el directorio de hospitales, direcciones y teléfonos"},
    "حالة الخريطة:": {en:"Map status:",fr:"État de la carte :",it:"Stato della mappa:",de:"Kartenstatus:",es:"Estado del mapa:"},
    "بيانات المستشفيات مرتبطة بقاعدة Supabase. لا تُرسم علامات قبل التحقق من الإحداثيات الدقيقة لكل مستشفى. لا تُعرض مواقع تقديرية أو مواقع مؤسسات من الفئات الأخرى.": {en:"Hospital data is connected to Supabase. Markers are not drawn until each hospital's exact coordinates are verified. Estimated locations or locations of institutions from other categories are not displayed.",fr:"Les données des hôpitaux sont liées à Supabase. Aucun marqueur n’est affiché avant vérification des coordonnées exactes de chaque hôpital. Les emplacements estimés ou ceux d’établissements d’autres catégories ne sont pas affichés.",it:"I dati degli ospedali sono collegati a Supabase. I segnaposto non vengono mostrati prima della verifica delle coordinate esatte di ogni ospedale. Non vengono mostrate posizioni stimate o sedi di istituzioni di altre categorie.",de:"Krankenhausdaten sind mit Supabase verbunden. Markierungen werden erst angezeigt, wenn die genauen Koordinaten jedes Krankenhauses überprüft wurden. Geschätzte Standorte oder Standorte anderer Einrichtungskategorien werden nicht angezeigt.",es:"Los datos de hospitales están conectados a Supabase. No se muestran marcadores hasta verificar las coordenadas exactas de cada hospital. No se muestran ubicaciones estimadas ni ubicaciones de instituciones de otras categorías."},
    "صفحة تعريفية وإعلانية لمراكز وموردي المعدات الطبية، لتسهيل الوصول إلى معلومات البيع والتأجير والتجهيز المنزلي بعد مراجعة بيانات الجهة.": {en:"An information and listings page for medical equipment centres and suppliers, helping visitors find sales, rental, and home setup information after provider details are reviewed.",fr:"Une page d’information et d’annonces pour les centres et fournisseurs de matériel médical, afin de faciliter l’accès aux informations de vente, de location et d’équipement à domicile après vérification des données du prestataire.",it:"Una pagina informativa e di annunci per centri e fornitori di attrezzature mediche, per facilitare l’accesso alle informazioni su vendita, noleggio e allestimento domestico dopo la verifica dei dati del fornitore.",de:"Eine Informations- und Anzeigenseite für Zentren und Anbieter medizinischer Geräte, die den Zugang zu Verkaufs-, Miet- und häuslichen Ausstattungsinformationen nach Prüfung der Anbieterdaten erleichtert.",es:"Una página informativa y de anuncios para centros y proveedores de equipos médicos, que facilita el acceso a información de venta, alquiler y equipamiento doméstico tras revisar los datos del proveedor."},
    "فئات المعدات التي يمكن التعريف بها": {en:"Equipment categories that may be listed",fr:"Catégories d’équipements pouvant être présentées",it:"Categorie di attrezzature che possono essere elencate",de:"Gerätekategorien, die vorgestellt werden können",es:"Categorías de equipos que pueden incluirse"},
    "أسرّة طبية وملحقاتها": {en:"Medical beds and accessories",fr:"Lits médicaux et accessoires",it:"Letti medicali e accessori",de:"Medizinische Betten und Zubehör",es:"Camas médicas y accesorios"},
    "كراسي متحركة ومشايات ومساعدات الحركة": {en:"Wheelchairs, walkers, and mobility aids",fr:"Fauteuils roulants, déambulateurs et aides à la mobilité",it:"Carrozzine, deambulatori e ausili per la mobilità",de:"Rollstühle, Rollatoren und Mobilitätshilfen",es:"Sillas de ruedas, andadores y ayudas para la movilidad"},
    "أجهزة قياس الضغط والسكر والأكسجة": {en:"Blood pressure, glucose, and oxygen saturation monitors",fr:"Appareils de mesure de la tension, de la glycémie et de l’oxygénation",it:"Dispositivi per pressione, glicemia e saturazione dell’ossigeno",de:"Messgeräte für Blutdruck, Blutzucker und Sauerstoffsättigung",es:"Dispositivos para medir presión arterial, glucosa y saturación de oxígeno"},
    "معدات دعم التنفس والأكسجين وفق المتطلبات الطبية": {en:"Respiratory and oxygen support equipment according to medical requirements",fr:"Équipements d’assistance respiratoire et d’oxygène selon les besoins médicaux",it:"Attrezzature per supporto respiratorio e ossigeno secondo le esigenze mediche",de:"Atem- und Sauerstoffunterstützungsgeräte gemäß medizinischen Anforderungen",es:"Equipos de apoyo respiratorio y oxígeno según las necesidades médicas"},
    "مراتب ومستلزمات الوقاية من قرحات الضغط": {en:"Mattresses and pressure injury prevention supplies",fr:"Matelas et matériel de prévention des escarres",it:"Materassi e dispositivi per prevenire le lesioni da pressione",de:"Matratzen und Hilfsmittel zur Dekubitusprophylaxe",es:"Colchones y suministros para prevenir úlceras por presión"},
    "معدات ومستلزمات الرعاية المنزلية": {en:"Home care equipment and supplies",fr:"Équipements et fournitures de soins à domicile",it:"Attrezzature e forniture per l’assistenza domiciliare",de:"Ausrüstung und Zubehör für die häusliche Pflege",es:"Equipos y suministros para atención domiciliaria"},
    "تفاصيل الإعلان المعتمدة": {en:"Approved listing details",fr:"Détails de l’annonce approuvée",it:"Dettagli dell’annuncio approvato",de:"Angaben zum genehmigten Eintrag",es:"Detalles del anuncio aprobado"},
    "اسم الجهة وموقعها وطرق التواصل": {en:"Provider name, location, and contact methods",fr:"Nom du prestataire, emplacement et moyens de contact",it:"Nome del fornitore, posizione e modalità di contatto",de:"Name, Standort und Kontaktmöglichkeiten des Anbieters",es:"Nombre, ubicación y medios de contacto del proveedor"},
    "المعدات المتاحة للبيع أو التأجير": {en:"Equipment available for sale or rental",fr:"Équipements disponibles à la vente ou à la location",it:"Attrezzature disponibili per la vendita o il noleggio",de:"Zum Verkauf oder zur Miete verfügbare Geräte",es:"Equipos disponibles para venta o alquiler"},
    "شروط التأجير والتوصيل والصيانة إن وجدت": {en:"Rental, delivery, and maintenance terms, if applicable",fr:"Conditions de location, livraison et entretien, le cas échéant",it:"Condizioni di noleggio, consegna e manutenzione, se previste",de:"Miet-, Liefer- und Wartungsbedingungen, sofern vorhanden",es:"Condiciones de alquiler, entrega y mantenimiento, si corresponde"},
    "السعر والعرض ومدة الصلاحية بعد تأكيدها من الجهة": {en:"Price, offer, and validity period after confirmation by the provider",fr:"Prix, offre et durée de validité après confirmation par le prestataire",it:"Prezzo, offerta e periodo di validità dopo conferma del fornitore",de:"Preis, Angebot und Gültigkeitsdauer nach Bestätigung durch den Anbieter",es:"Precio, oferta y período de validez tras la confirmación del proveedor"},
    "تُضاف بطاقات الجهات إلى هذا الدليل بعد استلام بياناتها والتحقق منها وموافقة إدارة RAFIQ. لا توجد حالياً قائمة منشورة في هذه الصفحة؛ ولن نعرض أسماء أو أرقاماً أو أسعاراً غير متحقق منها.": {en:"Provider cards are added to this directory only after their details are received, verified, and approved by RAFIQ management. No listings are currently published on this page; unverified names, phone numbers, or prices will not be displayed.",fr:"Les fiches des prestataires sont ajoutées à cet annuaire uniquement après réception, vérification et approbation des informations par la direction RAFIQ. Aucune fiche n’est actuellement publiée sur cette page ; aucun nom, numéro ou prix non vérifié ne sera affiché.",it:"Le schede dei fornitori vengono aggiunte a questo elenco solo dopo aver ricevuto, verificato e approvato i dati dalla direzione RAFIQ. Al momento non ci sono inserzioni pubblicate su questa pagina; non verranno mostrati nomi, numeri o prezzi non verificati.",de:"Anbieterprofile werden erst nach Eingang, Prüfung und Genehmigung der Angaben durch die RAFIQ-Verwaltung in dieses Verzeichnis aufgenommen. Derzeit sind auf dieser Seite keine Einträge veröffentlicht; ungeprüfte Namen, Telefonnummern oder Preise werden nicht angezeigt.",es:"Las fichas de proveedores se añaden a este directorio solo después de recibir, verificar y aprobar sus datos por parte de la administración de RAFIQ. Actualmente no hay anuncios publicados en esta página; no se mostrarán nombres, teléfonos ni precios sin verificar."},
    "سيتم تنظيم الجهات المعتمدة بحسب المحافظة والمنطقة، مع عرض معلومات التواصل والخدمات والعروض التي وافقت الإدارة على نشرها.": {en:"Approved providers will be organized by governorate and area, with contact details, services, and offers approved for publication by management.",fr:"Les prestataires approuvés seront organisés par gouvernorat et région, avec les coordonnées, services et offres dont la publication a été approuvée par la direction.",it:"I fornitori approvati saranno organizzati per governatorato e area, mostrando contatti, servizi e offerte approvati dalla direzione per la pubblicazione.",de:"Genehmigte Anbieter werden nach Gouvernement und Gebiet geordnet, mit Kontaktdaten, Dienstleistungen und Angeboten, deren Veröffentlichung von der Verwaltung genehmigt wurde.",es:"Los proveedores aprobados se organizarán por gobernación y zona, mostrando los datos de contacto, servicios y ofertas cuya publicación haya aprobado la administración."},
    "توفر المعدات وأسعارها وشروط التأجير تتغير؛ يجب تأكيدها مباشرة مع المورد. اختيار الأجهزة الطبية واستخدامها، خصوصاً أجهزة التنفس والأكسجين، يجب أن يكون وفق توجيه المختصين. RAFIQ لا يبيع المعدات ولا يضمن مخزون المورد.": {en:"Equipment availability, prices, and rental terms may change and must be confirmed directly with the supplier. Medical devices, especially respiratory and oxygen equipment, should be selected and used under professional guidance. RAFIQ does not sell equipment or guarantee supplier inventory.",fr:"La disponibilité des équipements, leurs prix et les conditions de location peuvent changer et doivent être confirmés directement auprès du fournisseur. Les dispositifs médicaux, notamment respiratoires et à oxygène, doivent être choisis et utilisés sous la supervision de professionnels. RAFIQ ne vend pas d’équipements et ne garantit pas le stock du fournisseur.",it:"Disponibilità, prezzi e condizioni di noleggio delle attrezzature possono cambiare e devono essere confermati direttamente con il fornitore. I dispositivi medici, in particolare quelli respiratori e per l’ossigeno, devono essere scelti e utilizzati secondo le indicazioni di professionisti. RAFIQ non vende attrezzature né garantisce le scorte del fornitore.",de:"Verfügbarkeit, Preise und Mietbedingungen können sich ändern und müssen direkt beim Anbieter bestätigt werden. Medizinische Geräte, insbesondere Atem- und Sauerstoffgeräte, sollten nur nach fachlicher Anleitung ausgewählt und verwendet werden. RAFIQ verkauft keine Geräte und garantiert keine Lagerbestände.",es:"La disponibilidad, los precios y las condiciones de alquiler pueden cambiar y deben confirmarse directamente con el proveedor. Los dispositivos médicos, especialmente los respiratorios y de oxígeno, deben elegirse y utilizarse bajo orientación profesional. RAFIQ no vende equipos ni garantiza las existencias del proveedor."},
    "مراكز العلاج الفيزيائي والتأهيل": {en:"Physiotherapy and rehabilitation centres",fr:"Centres de physiothérapie et de rééducation",it:"Centri di fisioterapia e riabilitazione",de:"Physiotherapie- und Rehabilitationszentren",es:"Centros de fisioterapia y rehabilitación"},
    "تعرّف على مراكز العلاج الفيزيائي والتأهيل بحسب المناطق، واطّلع على معلومات التواصل والخدمات التي يقدمها كل مركز بعد اعتمادها.": {en:"Find physiotherapy and rehabilitation centres by area and view each centre's contact details and approved services.",fr:"Trouvez des centres de physiothérapie et de rééducation par région et consultez leurs coordonnées et services approuvés.",it:"Trova centri di fisioterapia e riabilitazione per area e consulta i contatti e i servizi approvati di ciascun centro.",de:"Finden Sie Physiotherapie- und Rehabilitationszentren nach Gebiet und sehen Sie deren Kontaktdaten und genehmigte Leistungen.",es:"Encuentre centros de fisioterapia y rehabilitación por zona y consulte los datos de contacto y servicios aprobados de cada centro."},
    "مجالات الخدمات التي يمكن التعريف بها": {en:"Service areas that may be listed",fr:"Domaines de services pouvant être présentés",it:"Aree di servizio che possono essere elencate",de:"Dienstleistungsbereiche, die vorgestellt werden können",es:"Áreas de servicio que pueden incluirse"},
    "التأهيل بعد الإصابات والعمليات الجراحية": {en:"Rehabilitation after injuries and surgery",fr:"Rééducation après blessures et interventions chirurgicales",it:"Riabilitazione dopo infortuni e interventi chirurgici",de:"Rehabilitation nach Verletzungen und Operationen",es:"Rehabilitación tras lesiones y cirugías"},
    "برامج استعادة الحركة والتوازن": {en:"Mobility and balance recovery programmes",fr:"Programmes de récupération de la mobilité et de l’équilibre",it:"Programmi per recuperare mobilità ed equilibrio",de:"Programme zur Wiederherstellung von Mobilität und Gleichgewicht",es:"Programas para recuperar movilidad y equilibrio"},
    "التأهيل لكبار السن ودعم الحركة الوظيفية": {en:"Rehabilitation for older adults and functional mobility support",fr:"Rééducation des personnes âgées et soutien à la mobilité fonctionnelle",it:"Riabilitazione per anziani e supporto alla mobilità funzionale",de:"Rehabilitation älterer Menschen und Unterstützung der funktionellen Mobilität",es:"Rehabilitación de personas mayores y apoyo a la movilidad funcional"},
    "العلاج والتأهيل المنزلي إذا كان المركز يوفره": {en:"Home physiotherapy and rehabilitation, if offered by the centre",fr:"Physiothérapie et rééducation à domicile, si le centre les propose",it:"Fisioterapia e riabilitazione domiciliare, se offerte dal centro",de:"Häusliche Physiotherapie und Rehabilitation, sofern vom Zentrum angeboten",es:"Fisioterapia y rehabilitación a domicilio, si el centro las ofrece"},
    "معلومات المركز": {en:"Centre information",fr:"Informations sur le centre",it:"Informazioni sul centro",de:"Informationen zum Zentrum",es:"Información del centro"},
    "اسم المركز وموقعه والمنطقة": {en:"Centre name, location, and area",fr:"Nom du centre, emplacement et région",it:"Nome del centro, posizione e area",de:"Name, Standort und Gebiet des Zentrums",es:"Nombre, ubicación y zona del centro"},
    "أسماء الاختصاصيين ومؤهلاتهم بعد التحقق": {en:"Specialists' names and qualifications after verification",fr:"Noms et qualifications des spécialistes après vérification",it:"Nomi e qualifiche degli specialisti dopo verifica",de:"Namen und Qualifikationen der Fachkräfte nach Überprüfung",es:"Nombres y cualificaciones de los especialistas tras su verificación"},
    "الخدمات والفئات التي يستقبلها المركز": {en:"Services and patient groups accepted by the centre",fr:"Services et catégories de patients accueillis par le centre",it:"Servizi e categorie di pazienti accettati dal centro",de:"Leistungen und Patientengruppen des Zentrums",es:"Servicios y grupos de pacientes atendidos por el centro"},
    "وسائل التواصل وساعات العمل والعروض المعتمدة": {en:"Contact methods, opening hours, and approved offers",fr:"Moyens de contact, horaires et offres approuvées",it:"Contatti, orari di apertura e offerte approvate",de:"Kontaktmöglichkeiten, Öffnungszeiten und genehmigte Angebote",es:"Medios de contacto, horarios y ofertas aprobadas"},
    "لا يقدم RAFIQ تشخيصاً أو خطة علاجية ولا يضمن نتائج العلاج. تقييم الحالة ووضع الخطة ومتابعتها من مسؤولية المعالج الفيزيائي والفريق الطبي المختص.": {en:"RAFIQ does not provide diagnoses or treatment plans and does not guarantee treatment outcomes. Assessment, planning, and follow-up are the responsibility of the physiotherapist and qualified medical team.",fr:"RAFIQ ne fournit ni diagnostic ni plan de traitement et ne garantit pas les résultats. L’évaluation, la planification et le suivi relèvent du physiothérapeute et de l’équipe médicale compétente.",it:"RAFIQ non fornisce diagnosi o piani terapeutici e non garantisce i risultati del trattamento. Valutazione, pianificazione e follow-up sono responsabilità del fisioterapista e del team medico qualificato.",de:"RAFIQ stellt keine Diagnosen oder Behandlungspläne und garantiert keine Behandlungsergebnisse. Beurteilung, Planung und Nachsorge liegen in der Verantwortung der Physiotherapeuten und des qualifizierten medizinischen Teams.",es:"RAFIQ no proporciona diagnósticos ni planes de tratamiento y no garantiza resultados. La evaluación, planificación y seguimiento son responsabilidad del fisioterapeuta y del equipo médico cualificado."},
    "مراكز الأشعة والتصوير الطبي": {en:"Radiology and medical imaging centres",fr:"Centres de radiologie et d’imagerie médicale",it:"Centri di radiologia e diagnostica per immagini",de:"Radiologie- und medizinische Bildgebungszentren",es:"Centros de radiología e imagen médica"},
    "تعرّف على خدمات التصوير الطبي ومراكز الأشعة في لبنان من خلال معلومات المركز ووسائل التواصل والخدمات التي تم التحقق منها واعتمادها.": {en:"Explore medical imaging services and radiology centres in Lebanon through verified and approved centre information, contact details, and services.",fr:"Découvrez les services d’imagerie médicale et les centres de radiologie au Liban grâce aux informations, coordonnées et services vérifiés et approuvés.",it:"Scopri i servizi di diagnostica per immagini e i centri di radiologia in Libano tramite informazioni, contatti e servizi verificati e approvati.",de:"Entdecken Sie medizinische Bildgebungsdienste und Radiologiezentren im Libanon anhand geprüfter und genehmigter Zentrumsinformationen, Kontaktdaten und Leistungen.",es:"Explore servicios de diagnóstico por imagen y centros de radiología en el Líbano mediante información, contactos y servicios verificados y aprobados."},
    "مجالات التصوير التي يمكن إدراجها": {en:"Imaging services that may be listed",fr:"Examens d’imagerie pouvant être répertoriés",it:"Esami di diagnostica per immagini che possono essere elencati",de:"Bildgebungsverfahren, die aufgeführt werden können",es:"Servicios de imagen que pueden incluirse"},
    "تخطيط القلب والدماغ (ECG / EEG) عند توفرها لدى المركز": {en:"ECG / EEG when available at the centre",fr:"ECG / EEG lorsqu’ils sont disponibles au centre",it:"ECG / EEG se disponibili presso il centro",de:"EKG / EEG, sofern im Zentrum verfügbar",es:"ECG / EEG cuando estén disponibles en el centro"},
    "معلومات المركز الإعلانية": {en:"Centre listing information",fr:"Informations de présentation du centre",it:"Informazioni promozionali del centro",de:"Angaben zum Zentrumseintrag",es:"Información del anuncio del centro"},
    "اسم المركز وعنوانه والمنطقة": {en:"Centre name, address, and area",fr:"Nom, adresse et région du centre",it:"Nome, indirizzo e area del centro",de:"Name, Adresse und Gebiet des Zentrums",es:"Nombre, dirección y zona del centro"},
    "وسائل التواصل وساعات استقبال المراجعين": {en:"Contact methods and patient reception hours",fr:"Moyens de contact et horaires d’accueil des patients",it:"Contatti e orari di accoglienza dei pazienti",de:"Kontaktmöglichkeiten und Sprechzeiten",es:"Medios de contacto y horarios de atención a pacientes"},
    "أنواع التصوير المتاحة فعلياً": {en:"Imaging services actually available",fr:"Examens d’imagerie réellement disponibles",it:"Esami di diagnostica effettivamente disponibili",de:"Tatsächlich verfügbare Bildgebungsverfahren",es:"Servicios de imagen realmente disponibles"},
    "العروض المعتمدة وشروطها ومدتها": {en:"Approved offers, terms, and duration",fr:"Offres approuvées, conditions et durée",it:"Offerte approvate, condizioni e durata",de:"Genehmigte Angebote, Bedingungen und Laufzeit",es:"Ofertas aprobadas, condiciones y duración"},
    "تختلف الخدمات والتجهيزات من مركز إلى آخر. لا تعتبر هذه الصفحة حجزاً أو إحالة طبية، ولا تغني عن طلب توجيه الطبيب بشأن نوع التصوير المناسب. يجب التأكد من التوفر والسعر مباشرة من المركز.": {en:"Services and equipment vary by centre. This page is not a booking or medical referral and does not replace a doctor's guidance on appropriate imaging. Confirm availability and price directly with the centre.",fr:"Les services et équipements varient selon les centres. Cette page ne constitue ni une réservation ni une orientation médicale et ne remplace pas l’avis du médecin sur l’examen approprié. Vérifiez directement la disponibilité et le prix auprès du centre.",it:"Servizi e attrezzature variano da un centro all’altro. Questa pagina non è una prenotazione né un invio medico e non sostituisce il parere del medico sull’esame appropriato. Verifica disponibilità e prezzo direttamente con il centro.",de:"Leistungen und Ausstattung unterscheiden sich je nach Zentrum. Diese Seite ist weder eine Buchung noch eine medizinische Überweisung und ersetzt nicht die ärztliche Beratung zur geeigneten Bildgebung. Verfügbarkeit und Preis sind direkt beim Zentrum zu bestätigen.",es:"Los servicios y equipos varían según el centro. Esta página no constituye una reserva ni una derivación médica y no sustituye la orientación del médico sobre la prueba adecuada. Confirme la disponibilidad y el precio directamente con el centro."},
    "تثبيت صفحة RAFIQ على الجهاز": {en:"Install the RAFIQ page on your device",fr:"Installer la page RAFIQ sur votre appareil",it:"Installa la pagina RAFIQ sul dispositivo",de:"RAFIQ-Seite auf Ihrem Gerät installieren",es:"Instalar la página RAFIQ en su dispositivo"},
    "النموذج مخصص للمؤسسات العاملة في بيع وتأجير المعدات الطبية والراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {en:"This form is for medical equipment sales and rental providers requesting a listing and review of their details by RAFIQ management.",fr:"Ce formulaire est destiné aux fournisseurs de vente et de location de matériel médical souhaitant demander une inscription et la vérification de leurs informations par la direction RAFIQ.",it:"Questo modulo è destinato ai fornitori di vendita e noleggio di attrezzature mediche che richiedono l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",de:"Dieses Formular richtet sich an Anbieter von Verkauf und Vermietung medizinischer Geräte, die einen Eintrag und die Prüfung ihrer Angaben durch die RAFIQ-Verwaltung beantragen.",es:"Este formulario está destinado a proveedores de venta y alquiler de equipos médicos que solicitan su inclusión y la revisión de sus datos por la administración de RAFIQ."},
    "النموذج مخصص لمراكز العلاج الفيزيائي والتأهيل الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {en:"This form is for physiotherapy and rehabilitation centres requesting a listing and review of their details by RAFIQ management.",fr:"Ce formulaire est destiné aux centres de physiothérapie et de rééducation souhaitant demander une inscription et la vérification de leurs informations par la direction RAFIQ.",it:"Questo modulo è destinato ai centri di fisioterapia e riabilitazione che richiedono l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",de:"Dieses Formular richtet sich an Physiotherapie- und Rehabilitationszentren, die einen Eintrag und die Prüfung ihrer Angaben durch die RAFIQ-Verwaltung beantragen.",es:"Este formulario está destinado a centros de fisioterapia y rehabilitación que solicitan su inclusión y la revisión de sus datos por la administración de RAFIQ."},
    "النموذج مخصص لمراكز الأشعة والتصوير الطبي الراغبة في تقديم طلب إدراج ومراجعة بياناتها لدى إدارة RAFIQ.": {en:"This form is for radiology and medical imaging centres requesting a listing and review of their details by RAFIQ management.",fr:"Ce formulaire est destiné aux centres de radiologie et d’imagerie médicale souhaitant demander une inscription et la vérification de leurs informations par la direction RAFIQ.",it:"Questo modulo è destinato ai centri di radiologia e diagnostica per immagini che richiedono l’inserimento e la verifica dei propri dati da parte della direzione RAFIQ.",de:"Dieses Formular richtet sich an Radiologie- und medizinische Bildgebungszentren, die einen Eintrag und die Prüfung ihrer Angaben durch die RAFIQ-Verwaltung beantragen.",es:"Este formulario está destinado a centros de radiología e imagen médica que solicitan su inclusión y la revisión de sus datos por la administración de RAFIQ."},
    "ثبّت رفيق على جهازك للوصول السريع إلى خدمات الرعاية المنزلية.": {en:"Install RAFIQ on your device for quick access to home care services.",fr:"Installez RAFIQ sur votre appareil pour accéder rapidement aux services de soins à domicile.",it:"Installa RAFIQ sul dispositivo per accedere rapidamente ai servizi di assistenza domiciliare.",de:"Installieren Sie RAFIQ auf Ihrem Gerät, um schnell auf häusliche Pflegedienste zuzugreifen.",es:"Instale RAFIQ en su dispositivo para acceder rápidamente a los servicios de atención domiciliaria."},
    "إذا لم يظهر التثبيت المباشر، سيعرض رفيق خطوات التثبيت المناسبة لجهازك.": {en:"If direct installation is unavailable, RAFIQ will show the installation steps for your device.",fr:"Si l’installation directe n’est pas disponible, RAFIQ affichera les étapes adaptées à votre appareil.",it:"Se l’installazione diretta non è disponibile, RAFIQ mostrerà i passaggi adatti al tuo dispositivo.",de:"Wenn die direkte Installation nicht verfügbar ist, zeigt RAFIQ die passenden Installationsschritte für Ihr Gerät an.",es:"Si la instalación directa no está disponible, RAFIQ mostrará los pasos adecuados para su dispositivo."},
    "العودة إلى منصة رفيق": {en:"Back to the RAFIQ platform",fr:"Retour à la plateforme RAFIQ",it:"Torna alla piattaforma RAFIQ",de:"Zurück zur RAFIQ-Plattform",es:"Volver a la plataforma RAFIQ"},
    "المساعدة الطبية عبر دليل RAFIQ": {en:"Medical help through the RAFIQ directory",fr:"Aide médicale via l’annuaire RAFIQ",it:"Assistenza medica tramite l’elenco RAFIQ",de:"Medizinische Hilfe über das RAFIQ-Verzeichnis",es:"Ayuda médica a través del directorio RAFIQ"},
    "يساعد دليل RAFIQ العائلات على العثور على مراكز طبية معتمدة بحسب نوع الخدمة والمنطقة.": {en:"The RAFIQ directory helps families find approved medical centres by service type and area.",fr:"L’annuaire RAFIQ aide les familles à trouver des centres médicaux approuvés selon le type de service et la région.",it:"L’elenco RAFIQ aiuta le famiglie a trovare centri medici approvati in base al tipo di servizio e all’area.",de:"Das RAFIQ-Verzeichnis hilft Familien, genehmigte medizinische Zentren nach Dienstleistungsart und Gebiet zu finden.",es:"El directorio RAFIQ ayuda a las familias a encontrar centros médicos aprobados según el tipo de servicio y la zona."},
    "لا يقدم RAFIQ تشخيصًا طبيًا أو وصفات علاجية. يجب الرجوع إلى الطبيب أو الفريق الطبي المعالج، وفي الطوارئ التواصل فورًا مع خدمات الإسعاف المحلية.": {en:"RAFIQ does not provide medical diagnoses or prescriptions. Consult a physician or treating medical team; in an emergency, contact local emergency services immediately.",fr:"RAFIQ ne fournit ni diagnostic médical ni ordonnance. Consultez un médecin ou l’équipe médicale traitante ; en cas d’urgence, contactez immédiatement les services de secours locaux.",it:"RAFIQ non fornisce diagnosi mediche o prescrizioni. Rivolgiti a un medico o al team curante; in caso di emergenza contatta immediatamente i servizi di emergenza locali.",de:"RAFIQ stellt keine medizinischen Diagnosen oder Rezepte aus. Wenden Sie sich an einen Arzt oder das behandelnde Team; im Notfall kontaktieren Sie sofort den örtlichen Rettungsdienst.",es:"RAFIQ no proporciona diagnósticos médicos ni recetas. Consulte a un médico o al equipo tratante; en caso de emergencia, contacte inmediatamente con los servicios locales de urgencias."}
  });

  // Reviewed translations for homepage, services, regions, research, search and community pages.
  Object.assign(extraTranslations, {
    "رفيق — دليل الخدمات والمراكز الطبية في لبنان، والمكتبة الطبية والعلمية للبحث في الأبحاث المنشورة.": {en:"RAFIQ — directory of medical services and centres in Lebanon, plus a medical and scientific library for published research.",fr:"RAFIQ — annuaire des services et centres médicaux au Liban, et bibliothèque médicale et scientifique de recherche.",it:"RAFIQ — elenco di servizi e centri medici in Libano e biblioteca medica e scientifica per la ricerca.",de:"RAFIQ — Verzeichnis medizinischer Dienste und Zentren im Libanon sowie medizinische und wissenschaftliche Bibliothek für veröffentlichte Forschung.",es:"RAFIQ — directorio de servicios y centros médicos en el Líbano y biblioteca médica y científica de investigación."},
    "اكتشف الأبحاث الطبية المنشورة عبر المكتبة الطبية والعلمية، إلى جانب دليل المراكز والخدمات الطبية من RAFIQ.": {en:"Discover published medical research through the medical and scientific library, alongside RAFIQ's directory of medical centres and services.",fr:"Découvrez les recherches médicales publiées dans la bibliothèque médicale et scientifique, ainsi que l’annuaire des centres et services médicaux de RAFIQ.",it:"Scopri la ricerca medica pubblicata nella biblioteca medica e scientifica, insieme all’elenco RAFIQ di centri e servizi medici.",de:"Entdecken Sie veröffentlichte medizinische Forschung in der medizinischen und wissenschaftlichen Bibliothek sowie das RAFIQ-Verzeichnis medizinischer Zentren und Dienste.",es:"Descubra investigaciones médicas publicadas en la biblioteca médica y científica, junto con el directorio de centros y servicios médicos de RAFIQ."},
    "دليل RAFIQ للمراكز والخدمات الطبية في لبنان": {en:"RAFIQ directory of medical centres and services in Lebanon",fr:"Annuaire RAFIQ des centres et services médicaux au Liban",it:"Elenco RAFIQ di centri e servizi medici in Libano",de:"RAFIQ-Verzeichnis medizinischer Zentren und Dienste im Libanon",es:"Directorio RAFIQ de centros y servicios médicos en el Líbano"},
    "يعرّفك بالمستشفيات، والمختبرات، ومراكز الأشعة والتصوير، والعلاج الفيزيائي، وموردي المعدات الطبية. لكل فئة صفحة مستقلة؛ وتُضاف بيانات الجهات والإعلانات بعد التحقق وموافقة الإدارة.": {en:"Find hospitals, laboratories, radiology and imaging centres, physiotherapy services, and medical equipment suppliers. Each category has a dedicated page; provider details and listings are added after verification and management approval.",fr:"Découvrez les hôpitaux, laboratoires, centres de radiologie et d’imagerie, services de physiothérapie et fournisseurs de matériel médical. Chaque catégorie dispose d’une page dédiée ; les informations et annonces sont ajoutées après vérification et approbation de la direction.",it:"Trova ospedali, laboratori, centri di radiologia e diagnostica per immagini, servizi di fisioterapia e fornitori di attrezzature mediche. Ogni categoria ha una pagina dedicata; i dati e gli annunci vengono aggiunti dopo verifica e approvazione della direzione.",de:"Finden Sie Krankenhäuser, Labore, Radiologie- und Bildgebungszentren, Physiotherapiedienste und Anbieter medizinischer Geräte. Jede Kategorie hat eine eigene Seite; Anbieterinformationen und Einträge werden nach Prüfung und Freigabe durch die Verwaltung hinzugefügt.",es:"Encuentre hospitales, laboratorios, centros de radiología e imagen, servicios de fisioterapia y proveedores de equipos médicos. Cada categoría tiene su propia página; los datos y anuncios se añaden tras la verificación y aprobación administrativa."},
    "دليل المراكز الطبية المعتمدة وخدماتها، مع معلومات واضحة وتواصل مباشر مع الجهة المقدمة للخدمة.": {en:"Directory of approved medical centres and their services, with clear information and direct contact with the provider.",fr:"Annuaire des centres médicaux approuvés et de leurs services, avec des informations claires et un contact direct avec le prestataire.",it:"Elenco dei centri medici approvati e dei relativi servizi, con informazioni chiare e contatto diretto con il fornitore.",de:"Verzeichnis genehmigter medizinischer Zentren und ihrer Leistungen mit klaren Informationen und direktem Kontakt zum Anbieter.",es:"Directorio de centros médicos aprobados y sus servicios, con información clara y contacto directo con el proveedor."},
    "مساحة المعرفة والبحث الطبي في RAFIQ": {en:"RAFIQ medical knowledge and research",fr:"Espace de connaissance et de recherche médicale RAFIQ",it:"Spazio RAFIQ per conoscenza e ricerca medica",de:"RAFIQ-Bereich für medizinisches Wissen und Forschung",es:"Espacio de conocimiento e investigación médica de RAFIQ"},
    "بوابة معلوماتية تساعد الطلاب والباحثين والعائلات والمهتمين على اكتشاف الدراسات السريرية المسجلة التي لديها مواقع دراسة في لبنان، وفهم موضوع كل دراسة ومعلوماتها المنشورة.": {en:"An information portal helping students, researchers, families, and interested visitors discover registered clinical studies with study locations in Lebanon and understand each study's topic and published details.",fr:"Un portail d’information aidant les étudiants, chercheurs, familles et personnes intéressées à découvrir les études cliniques enregistrées ayant des sites au Liban et à comprendre leur sujet et leurs informations publiées.",it:"Un portale informativo che aiuta studenti, ricercatori, famiglie e interessati a scoprire studi clinici registrati con sedi in Libano e a comprenderne l’argomento e i dettagli pubblicati.",de:"Ein Informationsportal, das Studierenden, Forschenden, Familien und Interessierten hilft, registrierte klinische Studien mit Studienorten im Libanon zu entdecken und deren Themen und veröffentlichte Angaben zu verstehen.",es:"Un portal informativo que ayuda a estudiantes, investigadores, familias e interesados a descubrir estudios clínicos registrados con centros en el Líbano y comprender sus temas y datos publicados."},
    "للطلاب والباحثين": {en:"For students and researchers",fr:"Pour les étudiants et chercheurs",it:"Per studenti e ricercatori",de:"Für Studierende und Forschende",es:"Para estudiantes e investigadores"},
    "مصدر منظم لاستكشاف الأبحاث والدراسات السريرية ودعم الاطلاع والتعلم.": {en:"An organized resource for exploring research and clinical studies and supporting learning.",fr:"Une ressource structurée pour explorer la recherche et les études cliniques et favoriser l’apprentissage.",it:"Una risorsa organizzata per esplorare la ricerca e gli studi clinici e favorire l’apprendimento.",de:"Eine strukturierte Ressource zur Erkundung von Forschung und klinischen Studien und zur Unterstützung des Lernens.",es:"Un recurso organizado para explorar investigaciones y estudios clínicos y apoyar el aprendizaje."},
    "للـعائلات": {en:"For families",fr:"Pour les familles",it:"Per le famiglie",de:"Für Familien",es:"Para las familias"},
    "للـمهتمين بالصحة": {en:"For health-interested visitors",fr:"Pour les personnes intéressées par la santé",it:"Per chi è interessato alla salute",de:"Für Gesundheitsinteressierte",es:"Para personas interesadas en salud"},
    "نافذة لاكتشاف الأبحاث الطبية الجارية والمسجلة ذات الصلة بلبنان.": {en:"A window into ongoing and registered medical research relevant to Lebanon.",fr:"Une fenêtre sur la recherche médicale en cours et enregistrée concernant le Liban.",it:"Una finestra sulla ricerca medica in corso e registrata relativa al Libano.",de:"Ein Einblick in laufende und registrierte medizinische Forschung mit Bezug zum Libanon.",es:"Una ventana a la investigación médica en curso y registrada relacionada con el Líbano."},
    "دليل المستشفيات المدرجة في مصدر وزارة الصحة، مع أرقام الاتصال والعناوين المتاحة.": {en:"Directory of hospitals listed in the Ministry of Health source, with available phone numbers and addresses.",fr:"Annuaire des hôpitaux répertoriés dans la source du ministère de la Santé, avec les numéros de téléphone et adresses disponibles.",it:"Elenco degli ospedali inclusi nella fonte del Ministero della Salute, con numeri di telefono e indirizzi disponibili.",de:"Verzeichnis der im Gesundheitsministerium aufgeführten Krankenhäuser mit verfügbaren Telefonnummern und Adressen.",es:"Directorio de hospitales incluidos en la fuente del Ministerio de Salud, con teléfonos y direcciones disponibles."},
    "صفحة تعريفية وإعلانية للمختبرات، مع إدراج الجهات وخدماتها بحسب المنطقة بعد التحقق والاعتماد.": {en:"An information and listings page for laboratories, with providers and services organized by area after verification and approval.",fr:"Une page d’information et d’annonces pour les laboratoires, avec les prestataires et services classés par région après vérification et approbation.",it:"Una pagina informativa e di annunci per laboratori, con fornitori e servizi organizzati per area dopo verifica e approvazione.",de:"Eine Informations- und Anzeigenseite für Labore mit nach Gebieten geordneten Anbietern und Leistungen nach Prüfung und Freigabe.",es:"Una página informativa y de anuncios para laboratorios, con proveedores y servicios organizados por zona tras verificación y aprobación."},
    "صفحة تعريفية وإعلانية لمراكز الأشعة والتصوير الطبي، وتُدرج بيانات المراكز المعتمدة بعد مراجعتها.": {en:"An information and listings page for radiology and medical imaging centres; approved centre details are added after review.",fr:"Une page d’information et d’annonces pour les centres de radiologie et d’imagerie médicale ; les informations des centres approuvés sont ajoutées après vérification.",it:"Una pagina informativa e di annunci per centri di radiologia e diagnostica per immagini; i dati dei centri approvati vengono aggiunti dopo la revisione.",de:"Eine Informations- und Anzeigenseite für Radiologie- und medizinische Bildgebungszentren; Angaben genehmigter Zentren werden nach Prüfung hinzugefügt.",es:"Una página informativa y de anuncios para centros de radiología e imagen médica; los datos de los centros aprobados se añaden tras su revisión."},
    "صفحة تعريفية وإعلانية لمراكز العلاج والتأهيل الفيزيائي والخدمات التي تم التحقق منها.": {en:"An information and listings page for physiotherapy and rehabilitation centres and verified services.",fr:"Une page d’information et d’annonces pour les centres de physiothérapie et de rééducation et les services vérifiés.",it:"Una pagina informativa e di annunci per centri di fisioterapia e riabilitazione e servizi verificati.",de:"Eine Informations- und Anzeigenseite für Physiotherapie- und Rehabilitationszentren und geprüfte Leistungen.",es:"Una página informativa y de anuncios para centros de fisioterapia y rehabilitación y servicios verificados."},
    "صفحة تعريفية وإعلانية لموردي المعدات الطبية وخيارات البيع والتأجير بعد اعتماد المعلومات.": {en:"An information and listings page for medical equipment suppliers and sales and rental options after details are approved.",fr:"Une page d’information et d’annonces pour les fournisseurs de matériel médical et les options de vente et de location après approbation des informations.",it:"Una pagina informativa e di annunci per fornitori di attrezzature mediche e opzioni di vendita e noleggio dopo l’approvazione dei dati.",de:"Eine Informations- und Anzeigenseite für Anbieter medizinischer Geräte sowie Verkaufs- und Mietoptionen nach Freigabe der Angaben.",es:"Una página informativa y de anuncios para proveedores de equipos médicos y opciones de venta y alquiler tras aprobar los datos."},
    "يمكن للجهات إرسال بياناتها إلى الإدارة عبر واتساب لمراجعة إمكانية الإعلان. لا تُنشر أسماء المراكز أو الإعلانات أو الأسعار أو العروض إلا بعد مراجعة الإدارة وموافقتها. تختلف الخصومات بحسب نوع الخدمة والسعر الفعلي لدى المركز؛ لا توجد نسبة موحدة أو كود قبل الاعتماد. كل كود معتمد صالح لاستخدام واحد فقط.": {en:"Providers can send their details to management via WhatsApp for advertising review. Centre names, listings, prices, or offers are published only after management review and approval. Discounts vary by service and the centre's actual price; no standard rate or code exists before approval. Each approved code is valid for one use only.",fr:"Les prestataires peuvent envoyer leurs informations à la direction via WhatsApp pour examen publicitaire. Les noms des centres, annonces, prix ou offres ne sont publiés qu’après examen et approbation. Les remises varient selon le service et le prix réel du centre ; aucun taux standard ni code n’existe avant approbation. Chaque code approuvé est à usage unique.",it:"I fornitori possono inviare i propri dati alla direzione tramite WhatsApp per la valutazione pubblicitaria. Nomi dei centri, annunci, prezzi e offerte vengono pubblicati solo dopo revisione e approvazione. Gli sconti variano in base al servizio e al prezzo effettivo del centro; prima dell’approvazione non esistono percentuali standard o codici. Ogni codice approvato è monouso.",de:"Anbieter können ihre Angaben zur Prüfung von Werbung per WhatsApp an die Verwaltung senden. Namen von Zentren, Einträge, Preise oder Angebote werden erst nach Prüfung und Genehmigung veröffentlicht. Rabatte hängen von der Leistung und dem tatsächlichen Preis des Zentrums ab; vor der Genehmigung gibt es weder einen Standardsatz noch einen Code. Jeder genehmigte Code ist einmalig gültig.",es:"Los proveedores pueden enviar sus datos a la administración por WhatsApp para revisar la publicidad. Los nombres de centros, anuncios, precios u ofertas solo se publican tras la revisión y aprobación administrativa. Los descuentos varían según el servicio y el precio real del centro; antes de la aprobación no hay porcentajes estándar ni códigos. Cada código aprobado es válido para un solo uso."},
    "التواصل مع إدارة RAFIQ للإعلان": {en:"Contact RAFIQ management about advertising",fr:"Contacter la direction de RAFIQ au sujet de la publicité",it:"Contatta la direzione RAFIQ per la pubblicità",de:"RAFIQ-Verwaltung wegen Werbung kontaktieren",es:"Contactar con la administración de RAFIQ sobre publicidad"},
    "مساحة RAFIQ للتعريف بتحديات المشي المجتمعية عبر منصة Instingo الخارجية.": {en:"RAFIQ information page about community walking challenges on the external Instingo platform.",fr:"Page d’information RAFIQ sur les défis de marche communautaires via la plateforme externe Instingo.",it:"Pagina informativa RAFIQ sulle sfide di camminata comunitarie tramite la piattaforma esterna Instingo.",de:"RAFIQ-Informationsseite zu gemeinschaftlichen Geh-Challenges über die externe Plattform Instingo.",es:"Página informativa de RAFIQ sobre retos comunitarios de caminata mediante la plataforma externa Instingo."},
    "تحدّي المشي المجتمعي": {en:"Community walking challenge",fr:"Défi de marche communautaire",it:"Sfida di camminata comunitaria",de:"Gemeinschaftliche Geh-Challenge",es:"Reto comunitario de caminata"},
    "يمكن للمهتمين زيارة موقع Instingo للاطلاع على التحديات المتاحة وشروط المشاركة الحالية. اختيار التحدي، إنشاء الحساب، إدخال الخطوات، ولوحة النتائج تتم لدى Instingo وليس داخل RAFIQ.": {en:"Interested users can visit Instingo to review available challenges and current participation terms. Challenge selection, account creation, step entry, and leaderboards are handled by Instingo, not RAFIQ.",fr:"Les personnes intéressées peuvent consulter Instingo pour découvrir les défis disponibles et les conditions actuelles. Le choix du défi, la création du compte, la saisie des pas et les classements sont gérés par Instingo, et non par RAFIQ.",it:"Gli interessati possono visitare Instingo per consultare le sfide disponibili e le condizioni di partecipazione. Scelta della sfida, creazione dell’account, inserimento dei passi e classifiche sono gestiti da Instingo, non da RAFIQ.",de:"Interessierte können Instingo besuchen, um verfügbare Challenges und aktuelle Teilnahmebedingungen einzusehen. Auswahl der Challenge, Kontoerstellung, Schritteingabe und Ranglisten werden von Instingo und nicht von RAFIQ verwaltet.",es:"Las personas interesadas pueden visitar Instingo para consultar los retos disponibles y las condiciones actuales. La elección del reto, la creación de la cuenta, el registro de pasos y las clasificaciones se gestionan en Instingo, no en RAFIQ."},
    "زيارة منصة Instingo": {en:"Visit the Instingo platform",fr:"Visiter la plateforme Instingo",it:"Visita la piattaforma Instingo",de:"Instingo-Plattform besuchen",es:"Visitar la plataforma Instingo"},
    "كيف تبدأ؟": {en:"How to get started",fr:"Comment commencer ?",it:"Come iniziare",de:"Erste Schritte",es:"Cómo empezar"},
    "استكشف": {en:"Explore",fr:"Explorer",it:"Esplora",de:"Entdecken",es:"Explorar"},
    "افتح موقع Instingo وتعرّف إلى التحديات المتاحة حالياً.": {en:"Open the Instingo website and review currently available challenges.",fr:"Ouvrez le site Instingo et consultez les défis actuellement disponibles.",it:"Apri il sito Instingo e consulta le sfide attualmente disponibili.",de:"Öffnen Sie die Instingo-Website und sehen Sie sich die derzeit verfügbaren Challenges an.",es:"Abra el sitio de Instingo y consulte los retos disponibles actualmente."},
    "تحقق من الشروط": {en:"Check the terms",fr:"Vérifiez les conditions",it:"Controlla le condizioni",de:"Bedingungen prüfen",es:"Revise las condiciones"},
    "راجع السعر، مدة التحدي، عدد المشاركين، وطريقة إدخال الخطوات قبل التسجيل.": {en:"Review the price, challenge duration, participant count, and step-entry method before registering.",fr:"Vérifiez le prix, la durée du défi, le nombre de participants et la méthode de saisie des pas avant de vous inscrire.",it:"Controlla prezzo, durata della sfida, numero di partecipanti e modalità di inserimento dei passi prima di registrarti.",de:"Prüfen Sie vor der Anmeldung Preis, Dauer der Challenge, Teilnehmerzahl und Methode zur Schritteingabe.",es:"Revise el precio, la duración del reto, el número de participantes y el método para registrar pasos antes de inscribirse."},
    "شارك اختيارياً": {en:"Participate optionally",fr:"Participez librement",it:"Partecipa facoltativamente",de:"Freiwillig teilnehmen",es:"Participe de forma voluntaria"},
    "أنشئ حساباً لدى مزوّد الخدمة فقط إذا وافقت على شروطه وسياسة الخصوصية.": {en:"Create an account with the provider only if you agree to its terms and privacy policy.",fr:"Créez un compte auprès du fournisseur uniquement si vous acceptez ses conditions et sa politique de confidentialité.",it:"Crea un account presso il fornitore solo se accetti i suoi termini e la sua informativa sulla privacy.",de:"Erstellen Sie beim Anbieter nur dann ein Konto, wenn Sie dessen Bedingungen und Datenschutzrichtlinie zustimmen.",es:"Cree una cuenta con el proveedor solo si acepta sus condiciones y su política de privacidad."},
    "الخصوصية وحدود الخدمة": {en:"Privacy and service limitations",fr:"Confidentialité et limites du service",it:"Privacy e limiti del servizio",de:"Datenschutz und Leistungsgrenzen",es:"Privacidad y límites del servicio"},
    "هذا ربط تعريفي مجاني عبر رابط خارجي فقط، وليس تكاملاً تقنياً أو مزامنة بيانات بين RAFIQ وInstingo. لا يرسل RAFIQ عدد خطواتك أو بيانات جهازك أو معلوماتك الصحية إلى Instingo، ولا يجمعها عبر هذه الصفحة.": {en:"This is a free informational link to an external service, not a technical integration or data synchronization between RAFIQ and Instingo. RAFIQ does not send your step count, device data, or health information to Instingo and does not collect them through this page.",fr:"Il s’agit uniquement d’un lien informatif gratuit vers un service externe, et non d’une intégration technique ou d’une synchronisation de données entre RAFIQ et Instingo. RAFIQ n’envoie à Instingo ni votre nombre de pas, ni les données de votre appareil, ni vos informations de santé, et ne les collecte pas via cette page.",it:"Si tratta solo di un collegamento informativo gratuito a un servizio esterno, non di un’integrazione tecnica o sincronizzazione dei dati tra RAFIQ e Instingo. RAFIQ non invia a Instingo il conteggio dei passi, i dati del dispositivo o le informazioni sanitarie e non li raccoglie tramite questa pagina.",de:"Dies ist lediglich ein kostenloser Informationslink zu einem externen Dienst und keine technische Integration oder Datensynchronisierung zwischen RAFIQ und Instingo. RAFIQ sendet weder Ihre Schrittzahl noch Geräte- oder Gesundheitsdaten an Instingo und erhebt diese Daten nicht über diese Seite.",es:"Este es solo un enlace informativo gratuito a un servicio externo, no una integración técnica ni sincronización de datos entre RAFIQ e Instingo. RAFIQ no envía a Instingo el recuento de pasos, los datos del dispositivo ni información de salud, y no los recopila mediante esta página."},
    "خدمة مستقلة؛ قد تتغير خططها وأسعارها وشروطها. لا نفترض أن كل تحدٍّ مجاني أو متاح للاستخدام العام في لبنان. تحقق من الشروط الظاهرة على موقعها قبل المشاركة.": {en:"This is an independent service; its plans, prices, and terms may change. Do not assume every challenge is free or available to the public in Lebanon. Check the terms shown on its website before participating.",fr:"Il s’agit d’un service indépendant ; ses formules, prix et conditions peuvent changer. Ne supposez pas que tous les défis sont gratuits ou accessibles au public au Liban. Vérifiez les conditions affichées sur son site avant de participer.",it:"È un servizio indipendente; piani, prezzi e condizioni possono cambiare. Non presumere che ogni sfida sia gratuita o disponibile al pubblico in Libano. Controlla le condizioni sul sito prima di partecipare.",de:"Es handelt sich um einen unabhängigen Dienst; Tarife, Preise und Bedingungen können sich ändern. Gehen Sie nicht davon aus, dass jede Challenge kostenlos oder im Libanon öffentlich verfügbar ist. Prüfen Sie vor der Teilnahme die Website-Bedingungen.",es:"Es un servicio independiente; sus planes, precios y condiciones pueden cambiar. No suponga que todos los retos son gratuitos o están disponibles para el público en el Líbano. Consulte las condiciones en su sitio antes de participar."},
    "رعاية منزلية في طرابلس": {en:"Home care in Tripoli",fr:"Soins à domicile à Tripoli",it:"Assistenza domiciliare a Tripoli",de:"Häusliche Pflege in Tripoli",es:"Atención domiciliaria en Trípoli"},
    "رعاية منزلية في الكورة": {en:"Home care in Koura",fr:"Soins à domicile à Koura",it:"Assistenza domiciliare a Koura",de:"Häusliche Pflege in Koura",es:"Atención domiciliaria en Koura"},
    "رعاية منزلية في لبنان": {en:"Home care in Lebanon",fr:"Soins à domicile au Liban",it:"Assistenza domiciliare in Libano",de:"Häusliche Pflege im Libanon",es:"Atención domiciliaria en el Líbano"},
    "رعاية منزلية طرابلس | RAFIQ": {en:"Tripoli home care | RAFIQ",fr:"Soins à domicile à Tripoli | RAFIQ",it:"Assistenza domiciliare a Tripoli | RAFIQ",de:"Häusliche Pflege Tripoli | RAFIQ",es:"Atención domiciliaria en Trípoli | RAFIQ"},
    "رعاية منزلية زغرتا | RAFIQ": {en:"Zgharta home care | RAFIQ",fr:"Soins à domicile à Zgharta | RAFIQ",it:"Assistenza domiciliare a Zgharta | RAFIQ",de:"Häusliche Pflege Zgharta | RAFIQ",es:"Atención domiciliaria en Zgharta | RAFIQ"},
    "رعاية منزلية الكورة | RAFIQ": {en:"Koura home care | RAFIQ",fr:"Soins à domicile à Koura | RAFIQ",it:"Assistenza domiciliare a Koura | RAFIQ",de:"Häusliche Pflege Koura | RAFIQ",es:"Atención domiciliaria en Koura | RAFIQ"},
    "رعاية منزلية لبنان | RAFIQ": {en:"Lebanon home care | RAFIQ",fr:"Soins à domicile au Liban | RAFIQ",it:"Assistenza domiciliare in Libano | RAFIQ",de:"Häusliche Pflege im Libanon | RAFIQ",es:"Atención domiciliaria en el Líbano | RAFIQ"},
    "يُضاف إلى دليل RAFIQ في زغرتا المختبرات ومراكز الأشعة والعلاج الفيزيائي ومراكز بيع وتأجير المعدات الطبية بعد مراجعة بيانات كل مركز واعتمادها.": {en:"Laboratories, radiology centres, physiotherapy centres, and medical equipment sales and rental providers are added to the RAFIQ directory in Zgharta after each centre's details are reviewed and approved.",fr:"Les laboratoires, centres de radiologie, centres de physiothérapie et fournisseurs de vente et de location de matériel médical sont ajoutés à l’annuaire RAFIQ de Zgharta après vérification et approbation des informations de chaque centre.",it:"Laboratori, centri di radiologia, centri di fisioterapia e fornitori di vendita e noleggio di attrezzature mediche vengono aggiunti all’elenco RAFIQ di Zgharta dopo la verifica e l’approvazione dei dati di ogni centro.",de:"Labore, Radiologiezentren, Physiotherapiezentren sowie Anbieter für Verkauf und Vermietung medizinischer Geräte werden nach Prüfung und Freigabe der Angaben jedes Zentrums in das RAFIQ-Verzeichnis für Zgharta aufgenommen.",es:"Los laboratorios, centros de radiología, fisioterapia y proveedores de venta y alquiler de equipos médicos se añaden al directorio RAFIQ de Zgharta tras revisar y aprobar los datos de cada centro."},
    "مناطق لبنان في RAFIQ": {en:"Lebanon areas on RAFIQ",fr:"Régions du Liban sur RAFIQ",it:"Aree del Libano su RAFIQ",de:"Gebiete des Libanon auf RAFIQ",es:"Zonas del Líbano en RAFIQ"},
    "تصفح المراكز الطبية بحسب المنطقة:": {en:"Browse medical centres by area:",fr:"Parcourez les centres médicaux par région :",it:"Esplora i centri medici per area:",de:"Medizinische Zentren nach Gebiet durchsuchen:",es:"Explore centros médicos por zona:"},
    "المحافظة → القضاء → المنطقة / البلدة / المحلة": {en:"Governorate → district → area / town / neighbourhood",fr:"Gouvernorat → district → région / localité / quartier",it:"Governatorato → distretto → area / località / quartiere",de:"Gouvernement → Bezirk → Gebiet / Ort / Viertel",es:"Gobernación → distrito → zona / localidad / barrio"},
    "المصدر الإداري: بيانات لبنان الإدارية المحدثة، مع مراجعة قوائم البلديات الرسمية.": {en:"Administrative source: updated Lebanese administrative data, reviewed against official municipality lists.",fr:"Source administrative : données administratives libanaises actualisées, vérifiées par rapport aux listes officielles des municipalités.",it:"Fonte amministrativa: dati amministrativi aggiornati del Libano, confrontati con gli elenchi ufficiali dei comuni.",de:"Verwaltungsquelle: aktualisierte libanesische Verwaltungsdaten, abgeglichen mit offiziellen Gemeindelisten.",es:"Fuente administrativa: datos administrativos actualizados del Líbano, contrastados con listas oficiales de municipios."},
    "القائمة تعرض التقسيم الإداري للبنان لتسهيل تصفح المناطق وربطها بالمراكز الطبية التي تعتمدها إدارة RAFIQ.": {en:"The list shows Lebanon's administrative divisions to make areas easier to browse and connect them with medical centres approved by RAFIQ management.",fr:"La liste présente les divisions administratives du Liban afin de faciliter la navigation par région et leur association aux centres médicaux approuvés par la direction RAFIQ.",it:"L’elenco mostra le suddivisioni amministrative del Libano per facilitare la consultazione delle aree e il collegamento con i centri medici approvati dalla direzione RAFIQ.",de:"Die Liste zeigt die Verwaltungsgliederung des Libanon, um die Gebiete leichter zu durchsuchen und mit von der RAFIQ-Verwaltung genehmigten medizinischen Zentren zu verknüpfen.",es:"La lista muestra las divisiones administrativas del Líbano para facilitar la navegación por zonas y vincularlas con los centros médicos aprobados por la administración de RAFIQ."},
    "جارٍ تحميل كامل مناطق لبنان…": {en:"Loading all areas of Lebanon…",fr:"Chargement de toutes les régions du Liban…",it:"Caricamento di tutte le aree del Libano…",de:"Alle Gebiete des Libanon werden geladen…",es:"Cargando todas las zonas del Líbano…"},
    "ابحث عن الدراسات والأبحاث المنشورة في قواعد بيانات علمية مفتوحة، مع روابط مباشرة إلى السجلات الأصلية.": {en:"Search published studies and research in open scientific databases, with direct links to the original records.",fr:"Recherchez des études et recherches publiées dans des bases scientifiques ouvertes, avec des liens directs vers les notices originales.",it:"Cerca studi e ricerche pubblicati in database scientifici aperti, con link diretti ai record originali.",de:"Suchen Sie veröffentlichte Studien und Forschung in offenen wissenschaftlichen Datenbanken mit direkten Links zu den Originaleinträgen.",es:"Busque estudios e investigaciones publicados en bases de datos científicas abiertas, con enlaces directos a los registros originales."},
    "موضوع البحث أو الكلمات المفتاحية": {en:"Research topic or keywords",fr:"Sujet de recherche ou mots-clés",it:"Argomento di ricerca o parole chiave",de:"Forschungsthema oder Stichwörter",es:"Tema de investigación o palabras clave"},
    "كل الاختصاصات": {en:"All specialties",fr:"Toutes les spécialités",it:"Tutte le specialità",de:"Alle Fachgebiete",es:"Todas las especialidades"},
    "بحث في المصادر العلمية": {en:"Search scientific sources",fr:"Rechercher dans les sources scientifiques",it:"Cerca nelle fonti scientifiche",de:"Wissenschaftliche Quellen durchsuchen",es:"Buscar en fuentes científicas"},
    "حدود الاستخدام والخصوصية": {en:"Usage limits and privacy",fr:"Limites d’utilisation et confidentialité",it:"Limiti d’uso e privacy",de:"Nutzungsgrenzen und Datenschutz",es:"Límites de uso y privacidad"},
    "هذه المكتبة للبحث والاطلاع فقط. لا تقدم تشخيصاً أو تفسيراً لنتائج التحاليل أو توصيات علاجية، ولا تعتمد المراكز أو الأسعار. لا تكتب أسماء المرضى أو أرقام الهواتف أو أي معلومات صحية أو شخصية يمكن أن تكشف هوية شخص.": {en:"This library is for research and reference only. It does not provide diagnoses, interpret lab results, recommend treatment, or approve centres or prices. Do not enter patient names, phone numbers, or any health or personal information that could identify someone.",fr:"Cette bibliothèque est réservée à la recherche et à la consultation. Elle ne fournit aucun diagnostic, n’interprète pas les résultats d’analyses, ne recommande pas de traitement et n’approuve ni centres ni tarifs. N’indiquez aucun nom de patient, numéro de téléphone ou renseignement personnel ou médical permettant d’identifier une personne.",it:"Questa biblioteca è solo per ricerca e consultazione. Non fornisce diagnosi, non interpreta risultati di laboratorio, non raccomanda trattamenti e non approva centri o prezzi. Non inserire nomi di pazienti, numeri di telefono o informazioni sanitarie o personali che possano identificare qualcuno.",de:"Diese Bibliothek dient ausschließlich der Recherche und Information. Sie stellt keine Diagnosen, interpretiert keine Laborergebnisse, empfiehlt keine Behandlungen und genehmigt weder Zentren noch Preise. Geben Sie keine Patientennamen, Telefonnummern oder identifizierenden Gesundheits- oder Personendaten ein.",es:"Esta biblioteca es solo para investigación y consulta. No ofrece diagnósticos, no interpreta resultados de laboratorio, no recomienda tratamientos ni aprueba centros o precios. No introduzca nombres de pacientes, teléfonos ni datos personales o sanitarios que permitan identificar a alguien."},
    "تُرسل عبارة البحث عبر واجهة RAFIQ إلى PubMed وOpenAlex لاسترجاع السجلات. لا تُخزَّن عبارات البحث في قاعدة بيانات RAFIQ؛ ولا ترسل بيانات مرضى أو معلومات تعريفية.": {en:"The search query is sent through RAFIQ's interface to PubMed and OpenAlex to retrieve records. Search queries are not stored in the RAFIQ database. Do not submit patient data or identifying information.",fr:"La requête est transmise via l’interface RAFIQ à PubMed et OpenAlex pour récupérer les notices. Les requêtes ne sont pas stockées dans la base de données RAFIQ. N’envoyez aucune donnée patient ni information identifiante.",it:"La query viene inviata tramite l’interfaccia RAFIQ a PubMed e OpenAlex per recuperare i record. Le query non vengono archiviate nel database RAFIQ. Non inviare dati dei pazienti o informazioni identificative.",de:"Die Suchanfrage wird über die RAFIQ-Schnittstelle an PubMed und OpenAlex gesendet, um Einträge abzurufen. Suchanfragen werden nicht in der RAFIQ-Datenbank gespeichert. Übermitteln Sie keine Patientendaten oder identifizierenden Informationen.",es:"La consulta se envía mediante la interfaz de RAFIQ a PubMed y OpenAlex para recuperar registros. Las consultas no se guardan en la base de datos de RAFIQ. No envíe datos de pacientes ni información identificativa."},
    "المصادر: PubMed / U.S. National Library of Medicine وOpenAlex. قد تختلف تغطية البيانات وتواريخ تحديثها؛ راجع السجل الأصلي دائماً.": {en:"Sources: PubMed / U.S. National Library of Medicine and OpenAlex. Data coverage and update dates may vary; always check the original record.",fr:"Sources : PubMed / U.S. National Library of Medicine et OpenAlex. La couverture des données et les dates de mise à jour peuvent varier ; consultez toujours la notice originale.",it:"Fonti: PubMed / U.S. National Library of Medicine e OpenAlex. La copertura dei dati e le date di aggiornamento possono variare; consulta sempre il record originale.",de:"Quellen: PubMed / U.S. National Library of Medicine und OpenAlex. Datenabdeckung und Aktualisierungsdaten können variieren; prüfen Sie stets den Originaleintrag.",es:"Fuentes: PubMed / U.S. National Library of Medicine y OpenAlex. La cobertura de datos y las fechas de actualización pueden variar; consulte siempre el registro original."},
    "الانتقال إلى سجل الدراسات السريرية في لبنان": {en:"Go to the clinical studies registry in Lebanon",fr:"Accéder au registre des études cliniques au Liban",it:"Vai al registro degli studi clinici in Libano",de:"Zum Register klinischer Studien im Libanon",es:"Ir al registro de estudios clínicos en el Líbano"},
    "ابحث في دليل RAFIQ الطبي": {en:"Search the RAFIQ medical directory",fr:"Rechercher dans l’annuaire médical RAFIQ",it:"Cerca nell’elenco medico RAFIQ",de:"Im RAFIQ-Medizinverzeichnis suchen",es:"Buscar en el directorio médico de RAFIQ"},
    "ابحث بالعربية عن مستشفى أو مختبر أو أشعة أو علاج فيزيائي أو معدات طبية أو منطقة في لبنان.": {en:"Search in Arabic for a hospital, laboratory, radiology service, physiotherapy, medical equipment, or an area in Lebanon.",fr:"Recherchez en arabe un hôpital, un laboratoire, un service de radiologie, de physiothérapie, du matériel médical ou une région du Liban.",it:"Cerca in arabo un ospedale, laboratorio, servizio di radiologia, fisioterapia, attrezzature mediche o un’area del Libano.",de:"Suchen Sie auf Arabisch nach einem Krankenhaus, Labor, Radiologiedienst, Physiotherapie, medizinischen Geräten oder einem Gebiet im Libanon.",es:"Busque en árabe un hospital, laboratorio, servicio de radiología, fisioterapia, equipos médicos o una zona del Líbano."},
    "عبارة البحث": {en:"Search query",fr:"Requête de recherche",it:"Query di ricerca",de:"Suchbegriff",es:"Consulta de búsqueda"},
    "دليل RAFIQ للمستشفيات في لبنان مع العناوين وأرقام التواصل.": {en:"RAFIQ directory of hospitals in Lebanon with addresses and contact numbers.",fr:"Annuaire RAFIQ des hôpitaux au Liban avec adresses et numéros de contact.",it:"Elenco RAFIQ degli ospedali in Libano con indirizzi e numeri di contatto.",de:"RAFIQ-Krankenhausverzeichnis im Libanon mit Adressen und Kontaktnummern.",es:"Directorio RAFIQ de hospitales en el Líbano con direcciones y teléfonos."},
    "منصة RAFIQ معلوماتية وإعلانية. تعرض المراكز والخدمات التي راجعتها الإدارة واعتمدت بياناتها فقط.": {en:"RAFIQ is an information and listings platform. It displays only centres and services whose details have been reviewed and approved by management.",fr:"RAFIQ est une plateforme d’information et d’annonces. Elle affiche uniquement les centres et services dont les informations ont été vérifiées et approuvées par la direction.",it:"RAFIQ è una piattaforma informativa e di annunci. Mostra solo centri e servizi i cui dati sono stati verificati e approvati dalla direzione.",de:"RAFIQ ist eine Informations- und Anzeigenplattform. Sie zeigt nur Zentren und Dienstleistungen, deren Angaben von der Verwaltung geprüft und genehmigt wurden.",es:"RAFIQ es una plataforma informativa y de anuncios. Solo muestra centros y servicios cuyos datos han sido revisados y aprobados por la administración."},
    "أصبحت لكل فئة صفحة تعريفية وإعلانية مستقلة مرتبطة مباشرة بأزرار هذا الدليل والصفحة الرئيسية. أما قوائم المختبرات ومراكز الأشعة والعلاج الفيزيائي وموردي المعدات، فتُضاف بعد استلام بيانات الجهات والتحقق منها وموافقة الإدارة؛ لذلك لا نعرض حالياً أسماء أو أسعاراً غير معتمدة. لا يستقبل الموقع طلبات رعاية منزلية أو انتساب أو حجوزات.": {en:"Each category now has its own information and listings page, linked directly from this directory and the homepage. Laboratory, radiology, physiotherapy, and equipment supplier listings are added only after receiving and verifying provider details and obtaining management approval; therefore, unapproved names or prices are not displayed. The website does not accept home-care, membership, or booking requests.",fr:"Chaque catégorie dispose désormais d’une page d’information et d’annonces dédiée, accessible depuis cet annuaire et la page d’accueil. Les listes de laboratoires, centres de radiologie, de physiothérapie et fournisseurs d’équipements ne sont ajoutées qu’après réception et vérification des informations et approbation de la direction ; aucun nom ni tarif non approuvé n’est donc affiché. Le site n’accepte pas les demandes de soins à domicile, d’adhésion ou de réservation.",it:"Ogni categoria dispone ora di una pagina informativa e di annunci dedicata, collegata direttamente da questo elenco e dalla home page. Gli elenchi di laboratori, radiologia, fisioterapia e fornitori di attrezzature vengono aggiunti solo dopo aver ricevuto e verificato i dati e ottenuto l’approvazione della direzione; pertanto non vengono mostrati nomi o prezzi non approvati. Il sito non accetta richieste di assistenza domiciliare, adesione o prenotazione.",de:"Jede Kategorie verfügt nun über eine eigene Informations- und Anzeigenseite, die direkt mit diesem Verzeichnis und der Startseite verknüpft ist. Einträge für Labore, Radiologie, Physiotherapie und Geräteanbieter werden erst nach Eingang und Prüfung der Angaben sowie Genehmigung durch die Verwaltung hinzugefügt; daher werden keine ungeprüften Namen oder Preise angezeigt. Die Website nimmt keine Anfragen für häusliche Pflege, Mitgliedschaft oder Buchungen entgegen.",es:"Cada categoría dispone ahora de una página informativa y de anuncios propia, enlazada directamente desde este directorio y la página de inicio. Los listados de laboratorios, radiología, fisioterapia y proveedores de equipos solo se añaden tras recibir y verificar los datos y obtener la aprobación administrativa; por tanto, no se muestran nombres ni precios no aprobados. El sitio no acepta solicitudes de atención domiciliaria, afiliación ni reservas."},
    "التواصل مع إدارة RAFIQ للإعلان": {en:"Contact RAFIQ management about advertising",fr:"Contacter la direction RAFIQ au sujet de la publicité",it:"Contatta la direzione RAFIQ per la pubblicità",de:"RAFIQ-Verwaltung wegen Werbung kontaktieren",es:"Contactar con la administración de RAFIQ sobre publicidad"},
    "تصفح المراكز الطبية بحسب المنطقة:": {en:"Browse medical centres by area:",fr:"Parcourez les centres médicaux par région :",it:"Esplora i centri medici per area:",de:"Medizinische Zentren nach Gebiet durchsuchen:",es:"Explore centros médicos por zona:"}
  });

  // Reviewed translations for home physiotherapy, nursing and regional landing pages.
  Object.assign(extraTranslations, {
    "العلاج الفيزيائي المنزلي: الأهمية والفوائد": {en:"Home physiotherapy: importance and benefits",fr:"Physiothérapie à domicile : importance et avantages",it:"Fisioterapia domiciliare: importanza e benefici",de:"Physiotherapie zu Hause: Bedeutung und Vorteile",es:"Fisioterapia a domicilio: importancia y beneficios"},
    "ما هو العلاج الفيزيائي المنزلي؟": {en:"What is home physiotherapy?",fr:"Qu’est-ce que la physiothérapie à domicile ?",it:"Che cos’è la fisioterapia domiciliare?",de:"Was ist Physiotherapie zu Hause?",es:"¿Qué es la fisioterapia a domicilio?"},
    "هو تقييم وتأهيل حركي يقدمه اختصاصي علاج فيزيائي مؤهل داخل منزل المريض عندما تكون الزيارة المنزلية مناسبة. يضع الاختصاصي أهدافاً واقعية وبرنامجاً فردياً، ويتابع الاستجابة ويعدّل الخطة وفق تطور الحالة.": {en:"It is a movement assessment and rehabilitation service delivered at the patient's home by a qualified physiotherapist when a home visit is appropriate. The specialist sets realistic goals and an individualized programme, monitors the response, and adjusts the plan as the condition changes.",fr:"Il s’agit d’une évaluation et d’une rééducation motrice réalisées au domicile du patient par un physiothérapeute qualifié lorsque la visite à domicile est appropriée. Le spécialiste fixe des objectifs réalistes et un programme individualisé, suit la réponse et adapte le plan selon l’évolution de l’état.",it:"È una valutazione e riabilitazione motoria svolta a casa del paziente da un fisioterapista qualificato quando la visita domiciliare è appropriata. Lo specialista definisce obiettivi realistici e un programma individuale, monitora la risposta e adatta il piano all’evoluzione della condizione.",de:"Dabei handelt es sich um eine Bewegungsbeurteilung und Rehabilitation, die von einer qualifizierten Physiotherapeutin oder einem qualifizierten Physiotherapeuten zu Hause durchgeführt wird, sofern ein Hausbesuch geeignet ist. Die Fachkraft legt realistische Ziele und ein individuelles Programm fest, beobachtet die Reaktion und passt den Plan an den Verlauf an.",es:"Es una evaluación y rehabilitación del movimiento realizada en el domicilio por un fisioterapeuta cualificado cuando la visita a domicilio es adecuada. El especialista establece objetivos realistas y un programa individual, supervisa la respuesta y ajusta el plan según evolucione la situación."},
    "لمن يُنصح به؟": {en:"Who may benefit?",fr:"À qui s’adresse-t-elle ?",it:"A chi è indicata?",de:"Für wen ist sie geeignet?",es:"¿A quién puede beneficiar?"},
    "كبار السن": {en:"Older adults",fr:"Personnes âgées",it:"Anziani",de:"Ältere Menschen",es:"Personas mayores"},
    "المرضى محدودو الحركة": {en:"People with limited mobility",fr:"Personnes à mobilité réduite",it:"Persone con mobilità limitata",de:"Menschen mit eingeschränkter Mobilität",es:"Personas con movilidad reducida"},
    "بعد العمليات الجراحية": {en:"After surgery",fr:"Après une intervention chirurgicale",it:"Dopo un intervento chirurgico",de:"Nach Operationen",es:"Después de una cirugía"},
    "بعد الجلطات والحالات العصبية": {en:"After strokes and neurological conditions",fr:"Après un AVC et en cas de troubles neurologiques",it:"Dopo ictus e condizioni neurologiche",de:"Nach Schlaganfällen und bei neurologischen Erkrankungen",es:"Después de accidentes cerebrovasculares y afecciones neurológicas"},
    "الإصابات والكسور": {en:"Injuries and fractures",fr:"Blessures et fractures",it:"Lesioni e fratture",de:"Verletzungen und Frakturen",es:"Lesiones y fracturas"},
    "فوائد العلاج الفيزيائي المنزلي": {en:"Benefits of home physiotherapy",fr:"Avantages de la physiothérapie à domicile",it:"Benefici della fisioterapia domiciliare",de:"Vorteile der Physiotherapie zu Hause",es:"Beneficios de la fisioterapia a domicilio"},
    "تحسين الحركة والقدرة على أداء الأنشطة اليومية.": {en:"Improve mobility and the ability to perform daily activities.",fr:"Améliorer la mobilité et la capacité à effectuer les activités quotidiennes.",it:"Migliorare la mobilità e la capacità di svolgere le attività quotidiane.",de:"Mobilität und Fähigkeit zur Ausführung alltäglicher Aktivitäten verbessern.",es:"Mejorar la movilidad y la capacidad para realizar actividades diarias."},
    "تطوير التوازن والتدريب على المشي والانتقال وتقليل مخاطر السقوط عند ملاءمة البرنامج.": {en:"Develop balance, practise walking and transfers, and reduce fall risks when the programme is appropriate.",fr:"Développer l’équilibre, travailler la marche et les transferts, et réduire les risques de chute lorsque le programme est adapté.",it:"Sviluppare l’equilibrio, esercitare la deambulazione e i trasferimenti e ridurre il rischio di cadute quando il programma è appropriato.",de:"Gleichgewicht verbessern, Gehen und Transfers üben und bei geeignetem Programm das Sturzrisiko senken.",es:"Desarrollar el equilibrio, practicar la marcha y las transferencias y reducir el riesgo de caídas cuando el programa sea adecuado."},
    "متى يجب طلب تقييم اختصاصي؟": {en:"When should a specialist assessment be requested?",fr:"Quand demander une évaluation spécialisée ?",it:"Quando richiedere una valutazione specialistica?",de:"Wann sollte eine fachliche Beurteilung erfolgen?",es:"¿Cuándo debe solicitarse una evaluación especializada?"},
    "التمريض المنزلي: المهام والتنسيق الطبي": {en:"Home nursing: duties and medical coordination",fr:"Soins infirmiers à domicile : tâches et coordination médicale",it:"Assistenza infermieristica domiciliare: attività e coordinamento medico",de:"Häusliche Krankenpflege: Aufgaben und medizinische Koordination",es:"Enfermería a domicilio: tareas y coordinación médica"},
    "ما هو التمريض المنزلي؟": {en:"What is home nursing?",fr:"Que sont les soins infirmiers à domicile ?",it:"Che cos’è l’assistenza infermieristica domiciliare?",de:"Was ist häusliche Krankenpflege?",es:"¿Qué es la enfermería a domicilio?"},
    "التمريض المنزلي رعاية صحية يقدمها ممرض أو ممرضة مؤهلان للمريض في منزله. تشمل تنفيذ الخطة العلاجية ومراقبة الحالة وتوثيق الرعاية والتنسيق مع الطبيب المعالج، بما يتناسب مع حاجة المريض ومؤهلات الممرض ونطاق ممارسته المهنية.": {en:"Home nursing is healthcare delivered to a patient at home by a qualified nurse. It includes carrying out the care plan, monitoring the condition, documenting care, and coordinating with the treating physician, according to the patient's needs, the nurse's qualifications, and professional scope.",fr:"Les soins infirmiers à domicile sont des soins de santé dispensés au domicile par un infirmier qualifié. Ils comprennent l’exécution du plan de soins, la surveillance de l’état, la documentation des soins et la coordination avec le médecin traitant, selon les besoins du patient, les qualifications de l’infirmier et son champ professionnel.",it:"L’assistenza infermieristica domiciliare è un servizio sanitario fornito a casa da un infermiere qualificato. Comprende l’attuazione del piano assistenziale, il monitoraggio delle condizioni, la documentazione e il coordinamento con il medico curante, in base alle esigenze del paziente, alle qualifiche e all’ambito professionale dell’infermiere.",de:"Häusliche Krankenpflege ist eine Gesundheitsversorgung durch eine qualifizierte Pflegefachkraft zu Hause. Sie umfasst die Umsetzung des Pflegeplans, die Überwachung des Zustands, die Dokumentation und die Abstimmung mit dem behandelnden Arzt entsprechend dem Bedarf des Patienten, der Qualifikation und dem beruflichen Tätigkeitsbereich.",es:"La enfermería a domicilio es atención sanitaria prestada en casa por un enfermero cualificado. Incluye ejecutar el plan de cuidados, vigilar el estado, documentar la atención y coordinarse con el médico tratante según las necesidades del paciente, la cualificación y el ámbito profesional del enfermero."},
    "أبرز مهام التمريض المنزلي": {en:"Key home nursing duties",fr:"Principales tâches des soins infirmiers à domicile",it:"Principali attività infermieristiche domiciliari",de:"Wichtige Aufgaben der häuslichen Krankenpflege",es:"Principales tareas de enfermería a domicilio"},
    "الأدوية والحبوب": {en:"Medicines and tablets",fr:"Médicaments et comprimés",it:"Farmaci e compresse",de:"Medikamente und Tabletten",es:"Medicamentos y comprimidos"},
    "الإبر والحقن": {en:"Needles and injections",fr:"Aiguilles et injections",it:"Aghi e iniezioni",de:"Nadeln und Injektionen",es:"Agujas e inyecciones"},
    "المصل والسوائل الوريدية": {en:"IV fluids and infusions",fr:"Perfusions et liquides intraveineux",it:"Flebo e liquidi endovenosi",de:"Infusionen und intravenöse Flüssigkeiten",es:"Sueros y líquidos intravenosos"},
    "القسطرة البولية (الميل)": {en:"Urinary catheter",fr:"Sonde urinaire",it:"Catetere urinario",de:"Blasenkatheter",es:"Sonda urinaria"},
    "الجروح وقرح الفراش": {en:"Wounds and pressure injuries",fr:"Plaies et escarres",it:"Ferite e lesioni da pressione",de:"Wunden und Druckverletzungen",es:"Heridas y lesiones por presión"},
    "العناية بقدم السكري": {en:"Diabetic foot care",fr:"Soins du pied diabétique",it:"Cura del piede diabetico",de:"Pflege des diabetischen Fußes",es:"Cuidado del pie diabético"},
    "العلامات الحيوية": {en:"Vital signs",fr:"Signes vitaux",it:"Parametri vitali",de:"Vitalzeichen",es:"Signos vitales"},
    "مهام أخرى حسب الحالة": {en:"Other duties depending on the condition",fr:"Autres tâches selon l’état du patient",it:"Altre attività in base alla condizione",de:"Weitere Aufgaben je nach Zustand",es:"Otras tareas según la situación"},
    "التنسيق مع الطبيب المعالج": {en:"Coordination with the treating physician",fr:"Coordination avec le médecin traitant",it:"Coordinamento con il medico curante",de:"Abstimmung mit dem behandelnden Arzt",es:"Coordinación con el médico tratante"},
    "تنفيذ الأدوية والإجراءات وفق وصفة أو أمر طبي واضح عندما يكون ذلك مطلوباً.": {en:"Administer medicines and procedures according to a clear prescription or medical order when required.",fr:"Administrer les médicaments et réaliser les actes selon une prescription ou un ordre médical clair lorsque nécessaire.",it:"Somministrare farmaci ed eseguire procedure secondo una prescrizione o un ordine medico chiaro quando necessario.",de:"Medikamente und Maßnahmen bei Bedarf gemäß eindeutiger Verordnung oder ärztlicher Anordnung durchführen.",es:"Administrar medicamentos y realizar procedimientos según una receta u orden médica clara cuando sea necesario."},
    "عدم إيقاف الدواء أو تغيير الجرعة أو استبدال العلاج دون الرجوع إلى الطبيب.": {en:"Do not stop a medicine, change a dose, or substitute treatment without consulting the physician.",fr:"Ne pas arrêter un médicament, modifier une dose ou remplacer un traitement sans consulter le médecin.",it:"Non interrompere un farmaco, modificare una dose o sostituire una terapia senza consultare il medico.",de:"Setzen Sie Medikamente nicht ab, ändern Sie keine Dosierung und ersetzen Sie keine Behandlung ohne Rücksprache mit dem Arzt.",es:"No suspenda medicamentos, cambie dosis ni sustituya tratamientos sin consultar al médico."},
    "أهداف وأهمية التمريض المنزلي": {en:"Goals and importance of home nursing",fr:"Objectifs et importance des soins infirmiers à domicile",it:"Obiettivi e importanza dell’assistenza infermieristica domiciliare",de:"Ziele und Bedeutung der häuslichen Krankenpflege",es:"Objetivos e importancia de la enfermería a domicilio"},
    "تعمل RAFIQ على تنظيم طلبات التمريض المنزلي وربط العائلات بالممرضين والممرضات المسجلين في شبكة المنصة بعد مراجعة البيانات والوثائق المهنية.": {en:"RAFIQ organizes home nursing requests and connects families with nurses registered in the platform network after reviewing their details and professional documents.",fr:"RAFIQ organise les demandes de soins infirmiers à domicile et met les familles en relation avec des infirmiers inscrits dans le réseau de la plateforme après vérification de leurs informations et documents professionnels.",it:"RAFIQ organizza le richieste di assistenza infermieristica domiciliare e mette in contatto le famiglie con infermieri registrati nella rete della piattaforma dopo aver verificato dati e documenti professionali.",de:"RAFIQ organisiert Anfragen für häusliche Krankenpflege und vermittelt Familien an Pflegefachkräfte im Plattformnetzwerk, nachdem Angaben und berufliche Unterlagen geprüft wurden.",es:"RAFIQ organiza solicitudes de enfermería a domicilio y conecta a las familias con enfermeros registrados en la red de la plataforma tras revisar sus datos y documentos profesionales."},
    "تعمل RAFIQ على بناء شبكة وطنية للرعاية المنزلية تبدأ بالمناطق التي يتوفر فيها مقدمو خدمات مناسبون وتتوسع تدريجيًا إلى باقي لبنان.": {en:"RAFIQ is building a national home care network, starting in areas with suitable service providers and gradually expanding across Lebanon.",fr:"RAFIQ construit un réseau national de soins à domicile, en commençant par les régions où des prestataires adaptés sont disponibles, puis en s’étendant progressivement au reste du Liban.",it:"RAFIQ sta costruendo una rete nazionale di assistenza domiciliare, iniziando dalle aree in cui sono disponibili fornitori adeguati ed espandendosi gradualmente nel resto del Libano.",de:"RAFIQ baut ein landesweites Netzwerk für häusliche Pflege auf, beginnend in Gebieten mit geeigneten Dienstleistern und mit schrittweiser Ausweitung auf den übrigen Libanon.",es:"RAFIQ está creando una red nacional de atención domiciliaria, comenzando por las zonas donde hay proveedores adecuados y ampliándose gradualmente al resto del Líbano."},
    "تنظم RAFIQ طلبات العائلات في الكورة وتعمل على مطابقتها مع مقدمي الرعاية والتمريض والخدمات المساندة بحسب التوفر.": {en:"RAFIQ organizes family requests in Koura and works to match them with care, nursing, and support providers according to availability.",fr:"RAFIQ organise les demandes des familles à Koura et cherche à les mettre en relation avec des prestataires de soins, de services infirmiers et d’assistance selon les disponibilités.",it:"RAFIQ organizza le richieste delle famiglie a Koura e cerca di abbinarle a fornitori di assistenza, infermieristica e servizi di supporto in base alla disponibilità.",de:"RAFIQ organisiert Familienanfragen in Koura und vermittelt je nach Verfügbarkeit an Betreuungs-, Pflege- und Unterstützungsanbieter.",es:"RAFIQ organiza las solicitudes familiares en Koura e intenta vincularlas con proveedores de atención, enfermería y apoyo según disponibilidad."},
    "خدمات الرعاية المنزلية ورعاية المسنين والتمريض في زغرتا عبر RAFIQ.": {en:"Home care, elderly care, and nursing services in Zgharta through RAFIQ.",fr:"Services de soins à domicile, d’accompagnement des personnes âgées et de soins infirmiers à Zgharta via RAFIQ.",it:"Servizi di assistenza domiciliare, cura degli anziani e infermieristica a Zgharta tramite RAFIQ.",de:"Häusliche Pflege, Seniorenbetreuung und Krankenpflege in Zgharta über RAFIQ.",es:"Servicios de atención domiciliaria, cuidado de mayores y enfermería en Zgharta a través de RAFIQ."},
    "خدمات الرعاية المنزلية ورعاية المسنين والتمريض في طرابلس عبر RAFIQ، وفق توفر مقدمي الخدمات.": {en:"Home care, elderly care, and nursing services in Tripoli through RAFIQ, subject to provider availability.",fr:"Services de soins à domicile, d’accompagnement des personnes âgées et de soins infirmiers à Tripoli via RAFIQ, selon la disponibilité des prestataires.",it:"Servizi di assistenza domiciliare, cura degli anziani e infermieristica a Tripoli tramite RAFIQ, secondo la disponibilità dei fornitori.",de:"Häusliche Pflege, Seniorenbetreuung und Krankenpflege in Tripoli über RAFIQ, je nach Verfügbarkeit der Anbieter.",es:"Servicios de atención domiciliaria, cuidado de mayores y enfermería en Trípoli a través de RAFIQ, según disponibilidad de proveedores."},
    "خدمات الرعاية المنزلية ورعاية المسنين والتمريض في الكورة عبر RAFIQ.": {en:"Home care, elderly care, and nursing services in Koura through RAFIQ.",fr:"Services de soins à domicile, d’accompagnement des personnes âgées et de soins infirmiers à Koura via RAFIQ.",it:"Servizi di assistenza domiciliare, cura degli anziani e infermieristica a Koura tramite RAFIQ.",de:"Häusliche Pflege, Seniorenbetreuung und Krankenpflege in Koura über RAFIQ.",es:"Servicios de atención domiciliaria, cuidado de mayores y enfermería en Koura a través de RAFIQ."},
    "خدمات الرعاية المنزلية ورعاية المسنين والتمريض في البترون عبر RAFIQ.": {en:"Home care, elderly care, and nursing services in Batroun through RAFIQ.",fr:"Services de soins à domicile, d’accompagnement des personnes âgées et de soins infirmiers à Batroun via RAFIQ.",it:"Servizi di assistenza domiciliare, cura degli anziani e infermieristica a Batroun tramite RAFIQ.",de:"Häusliche Pflege, Seniorenbetreuung und Krankenpflege in Batroun über RAFIQ.",es:"Servicios de atención domiciliaria, cuidado de mayores y enfermería en Batroun a través de RAFIQ."},
    "خدمات الرعاية المنزلية ورعاية المسنين والتمريض في بيروت عبر RAFIQ.": {en:"Home care, elderly care, and nursing services in Beirut through RAFIQ.",fr:"Services de soins à domicile, d’accompagnement des personnes âgées et de soins infirmiers à Beyrouth via RAFIQ.",it:"Servizi di assistenza domiciliare, cura degli anziani e infermieristica a Beirut tramite RAFIQ.",de:"Häusliche Pflege, Seniorenbetreuung und Krankenpflege in Beirut über RAFIQ.",es:"Servicios de atención domiciliaria, cuidado de mayores y enfermería en Beirut a través de RAFIQ."}
  });

  // Reviewed translations for allergen safety and clinical studies pages.
  Object.assign(extraTranslations, {
    "أداة معلوماتية لمقارنة مسببات الحساسية التي تُدخلها مع البيانات المعلنة على الملصق، ومراجعة البدائل، وتجهيز أسئلة واضحة للمطاعم والموردين.": {en:"An informational tool to compare allergens you enter with label declarations, review alternatives, and prepare clear questions for restaurants and suppliers.",fr:"Un outil d’information permettant de comparer les allergènes saisis avec les déclarations de l’étiquette, d’examiner des alternatives et de préparer des questions claires pour les restaurants et fournisseurs.",it:"Uno strumento informativo per confrontare gli allergeni inseriti con quelli dichiarati in etichetta, valutare alternative e preparare domande chiare per ristoranti e fornitori.",de:"Ein Informationstool zum Vergleich eingegebener Allergene mit Etikettangaben, zur Prüfung von Alternativen und zur Vorbereitung klarer Fragen an Restaurants und Lieferanten.",es:"Una herramienta informativa para comparar los alérgenos introducidos con los declarados en la etiqueta, revisar alternativas y preparar preguntas claras para restaurantes y proveedores."},
    "أدخل ما هو مكتوب فعلياً على العبوة، وحدد ما تريد التحقق منه. لا تُفسّر الأداة أسماء المكونات غير الواضحة أو المصطلحات المركبة تلقائياً.": {en:"Enter exactly what is written on the package and specify what you want to check. The tool does not automatically interpret unclear ingredient names or compound terms.",fr:"Saisissez exactement ce qui est écrit sur l’emballage et indiquez ce que vous souhaitez vérifier. L’outil n’interprète pas automatiquement les noms d’ingrédients ambigus ou les termes composés.",it:"Inserisci esattamente ciò che è scritto sulla confezione e indica cosa vuoi verificare. Lo strumento non interpreta automaticamente nomi di ingredienti poco chiari o termini composti.",de:"Geben Sie genau ein, was auf der Verpackung steht, und legen Sie fest, was Sie prüfen möchten. Das Tool interpretiert unklare Zutatenbezeichnungen oder zusammengesetzte Begriffe nicht automatisch.",es:"Introduzca exactamente lo que aparece en el envase e indique qué desea comprobar. La herramienta no interpreta automáticamente nombres de ingredientes poco claros ni términos compuestos."},
    "اسم المنتج": {en:"Product name",fr:"Nom du produit",it:"Nome del prodotto",de:"Produktname",es:"Nombre del producto"},
    "حالة التلوث التبادلي": {en:"Cross-contact status",fr:"Statut du contact croisé",it:"Stato del contatto incrociato",de:"Status des Kreuzkontakts",es:"Estado del contacto cruzado"},
    "غير معروفة / لم يتم السؤال": {en:"Unknown / not asked",fr:"Inconnu / non demandé",it:"Sconosciuto / non chiesto",de:"Unbekannt / nicht gefragt",es:"Desconocido / no consultado"},
    "أفاد المورد بأنه تم التحقق": {en:"Supplier reported that it was checked",fr:"Le fournisseur indique que cela a été vérifié",it:"Il fornitore dichiara che è stato verificato",de:"Anbieter gibt an, dass dies geprüft wurde",es:"El proveedor indica que se ha comprobado"},
    "أفاد المورد بأنها غير منطبقة": {en:"Supplier reported that it does not apply",fr:"Le fournisseur indique que cela ne s’applique pas",it:"Il fornitore dichiara che non è applicabile",de:"Anbieter gibt an, dass dies nicht zutrifft",es:"El proveedor indica que no se aplica"},
    "مسببات الحساسية المذكورة على الملصق (افصل بينها بفواصل)": {en:"Allergens listed on the label (separate with commas)",fr:"Allergènes indiqués sur l’étiquette (séparez-les par des virgules)",it:"Allergeni indicati in etichetta (separare con virgole)",de:"Auf dem Etikett angegebene Allergene (durch Kommas trennen)",es:"Alérgenos indicados en la etiqueta (sepárelos con comas)"},
    "قائمة المكونات كما تظهر على العبوة": {en:"Ingredient list as shown on the package",fr:"Liste des ingrédients telle qu’elle figure sur l’emballage",it:"Elenco degli ingredienti come riportato sulla confezione",de:"Zutatenliste wie auf der Verpackung angegeben",es:"Lista de ingredientes tal como aparece en el envase"},
    "انسخ نص المكونات هنا للمراجعة اليدوية؛ لا تُرسل صوراً أو بيانات شخصية.": {en:"Paste the ingredient text here for manual review; do not send images or personal data.",fr:"Collez ici le texte des ingrédients pour un examen manuel ; n’envoyez pas d’images ni de données personnelles.",it:"Incolla qui il testo degli ingredienti per una revisione manuale; non inviare immagini o dati personali.",de:"Fügen Sie hier den Zutatentext zur manuellen Prüfung ein; senden Sie keine Bilder oder personenbezogenen Daten.",es:"Pegue aquí el texto de los ingredientes para una revisión manual; no envíe imágenes ni datos personales."},
    "راجعت الملصق الفعلي للعبوة الحالية": {en:"I reviewed the actual label on the current package",fr:"J’ai vérifié l’étiquette réelle de l’emballage actuel",it:"Ho controllato l’etichetta effettiva della confezione attuale",de:"Ich habe das tatsächliche Etikett der aktuellen Verpackung geprüft",es:"He revisado la etiqueta real del envase actual"},
    "مسببات الحساسية المطلوب التحقق منها:": {en:"Allergens to check:",fr:"Allergènes à vérifier :",it:"Allergeni da verificare:",de:"Zu prüfende Allergene:",es:"Alérgenos que deben comprobarse:"},
    "مسح الحقول": {en:"Clear fields",fr:"Effacer les champs",it:"Cancella i campi",de:"Felder löschen",es:"Borrar campos"},
    "المكوّن الأصلي": {en:"Original ingredient",fr:"Ingrédient d’origine",it:"Ingrediente originale",de:"Ursprüngliche Zutat",es:"Ingrediente original"},
    "البديل المقترح": {en:"Suggested alternative",fr:"Alternative proposée",it:"Alternativa proposta",de:"Vorgeschlagene Alternative",es:"Alternativa propuesta"},
    "وظيفة المكوّن في الوصفة": {en:"Ingredient function in the recipe",fr:"Fonction de l’ingrédient dans la recette",it:"Funzione dell’ingrediente nella ricetta",de:"Funktion der Zutat im Rezept",es:"Función del ingrediente en la receta"},
    "إضافة الرطوبة": {en:"Adding moisture",fr:"Apport d’humidité",it:"Aggiunta di umidità",de:"Feuchtigkeit hinzufügen",es:"Aportar humedad"},
    "الربط والتماسك": {en:"Binding and cohesion",fr:"Liaison et cohésion",it:"Legame e coesione",de:"Bindung und Zusammenhalt",es:"Unión y cohesión"},
    "التكثيف": {en:"Thickening",fr:"Épaississement",it:"Addensamento",de:"Andicken",es:"Espesamiento"},
    "النكهة": {en:"Flavor",fr:"Saveur",it:"Sapore",de:"Geschmack",es:"Sabor"},
    "البنية والقوام": {en:"Structure and texture",fr:"Structure et texture",it:"Struttura e consistenza",de:"Struktur und Textur",es:"Estructura y textura"},
    "مسببات الحساسية المعلنة في البديل": {en:"Allergens declared in the alternative",fr:"Allergènes déclarés dans l’alternative",it:"Allergeni dichiarati nell’alternativa",de:"In der Alternative angegebene Allergene",es:"Alérgenos declarados en la alternativa"},
    "راجعت ملصق البديل الفعلي": {en:"I reviewed the actual alternative label",fr:"J’ai vérifié l’étiquette réelle de l’alternative",it:"Ho controllato l’etichetta effettiva dell’alternativa",de:"Ich habe das tatsächliche Etikett der Alternative geprüft",es:"He revisado la etiqueta real de la alternativa"},
    "مسببات الحساسية المطلوب تجنبها:": {en:"Allergens to avoid:",fr:"Allergènes à éviter :",it:"Allergeni da evitare:",de:"Zu vermeidende Allergene:",es:"Alérgenos que deben evitarse:"},
    "أنشئ قائمة أسئلة قابلة للنسخ قبل الطلب أو الشراء، واطلب إجابات واضحة حول المكونات والتحضير والتلوث التبادلي.": {en:"Create a copyable list of questions before ordering or buying, and request clear answers about ingredients, preparation, and cross-contact.",fr:"Créez une liste de questions à copier avant de commander ou d’acheter, et demandez des réponses claires sur les ingrédients, la préparation et le contact croisé.",it:"Crea un elenco di domande da copiare prima di ordinare o acquistare e chiedi risposte chiare su ingredienti, preparazione e contatto incrociato.",de:"Erstellen Sie vor einer Bestellung oder einem Kauf eine kopierbare Fragenliste und bitten Sie um klare Antworten zu Zutaten, Zubereitung und Kreuzkontakt.",es:"Cree una lista de preguntas para copiar antes de pedir o comprar y solicite respuestas claras sobre ingredientes, preparación y contacto cruzado."},
    "اسم الطبق أو المنتج": {en:"Dish or product name",fr:"Nom du plat ou du produit",it:"Nome del piatto o prodotto",de:"Name des Gerichts oder Produkts",es:"Nombre del plato o producto"},
    "أسئلة إضافية (كل سؤال في سطر)": {en:"Additional questions (one per line)",fr:"Questions supplémentaires (une par ligne)",it:"Domande aggiuntive (una per riga)",de:"Zusätzliche Fragen (eine pro Zeile)",es:"Preguntas adicionales (una por línea)"},
    "مصادر ومعلومات مساندة": {en:"Sources and supporting information",fr:"Sources et informations complémentaires",it:"Fonti e informazioni di supporto",de:"Quellen und ergänzende Informationen",es:"Fuentes e información complementaria"},
    "راجع الملصق الأصلي دائماً، وتحقق من اختلاف الوصفات أو خطوط الإنتاج بين الدفعات. قد تتغير المكونات دون تغيير اسم المنتج.": {en:"Always check the original label and verify whether recipes or production lines differ between batches. Ingredients may change without a product name change.",fr:"Vérifiez toujours l’étiquette d’origine et les différences éventuelles de recettes ou de lignes de production entre les lots. Les ingrédients peuvent changer sans modification du nom du produit.",it:"Controlla sempre l’etichetta originale e verifica eventuali differenze nelle ricette o nelle linee di produzione tra i lotti. Gli ingredienti possono cambiare senza modificare il nome del prodotto.",de:"Prüfen Sie stets das Originaletikett und mögliche Unterschiede bei Rezepturen oder Produktionslinien zwischen Chargen. Zutaten können sich ändern, ohne dass sich der Produktname ändert.",es:"Revise siempre la etiqueta original y compruebe si hay diferencias de recetas o líneas de producción entre lotes. Los ingredientes pueden cambiar sin que cambie el nombre del producto."},
    "إرشادات إدارة الغذاء والدواء الأمريكية حول الحساسية الغذائية والملصقات": {en:"U.S. Food and Drug Administration guidance on food allergies and labels",fr:"Conseils de la Food and Drug Administration américaine sur les allergies alimentaires et l’étiquetage",it:"Indicazioni della Food and Drug Administration statunitense su allergie alimentari ed etichette",de:"Leitlinien der US-amerikanischen Food and Drug Administration zu Lebensmittelallergien und Kennzeichnung",es:"Orientación de la Administración de Alimentos y Medicamentos de EE. UU. sobre alergias alimentarias y etiquetado"},
    "إرشادات سلامة الغذاء والحساسية للمستهلكين والمنشآت": {en:"Food safety and allergen guidance for consumers and businesses",fr:"Conseils de sécurité alimentaire et d’allergènes pour les consommateurs et les établissements",it:"Indicazioni su sicurezza alimentare e allergeni per consumatori e strutture",de:"Leitlinien zu Lebensmittelsicherheit und Allergenen für Verbraucher und Einrichtungen",es:"Orientación sobre seguridad alimentaria y alérgenos para consumidores y establecimientos"},
    "الدراسات السريرية في لبنان": {en:"Clinical studies in Lebanon",fr:"Études cliniques au Liban",it:"Studi clinici in Libano",de:"Klinische Studien im Libanon",es:"Estudios clínicos en el Líbano"},
    "بحث معلوماتي في السجلات المنشورة على ClinicalTrials.gov، مع إظهار مواقع الدراسة المسجلة في لبنان فقط.": {en:"An informational search of records published on ClinicalTrials.gov, showing only study locations registered in Lebanon.",fr:"Recherche informative dans les notices publiées sur ClinicalTrials.gov, affichant uniquement les sites d’étude enregistrés au Liban.",it:"Ricerca informativa nei record pubblicati su ClinicalTrials.gov, mostrando solo i siti di studio registrati in Libano.",de:"Eine informative Suche in den auf ClinicalTrials.gov veröffentlichten Einträgen, die nur im Libanon registrierte Studienorte anzeigt.",es:"Búsqueda informativa en los registros publicados en ClinicalTrials.gov, mostrando solo centros de estudio registrados en el Líbano."},
    "الحالة أو المرض أو التدخل البحثي": {en:"Condition, disease, or research intervention",fr:"Affection, maladie ou intervention de recherche",it:"Condizione, malattia o intervento di ricerca",de:"Erkrankung, Krankheit oder Forschungsintervention",es:"Afección, enfermedad o intervención de investigación"},
    "اعرض الدراسات التي حالتها «تستقبل مشاركين» فقط": {en:"Show only studies marked as recruiting participants",fr:"Afficher uniquement les études indiquées comme recrutant des participants",it:"Mostra solo gli studi indicati come in reclutamento",de:"Nur Studien anzeigen, die Teilnehmende aufnehmen",es:"Mostrar solo estudios que indican que están reclutando participantes"},
    "بيانات الدراسة يقدّمها الراعي أو الباحث ويحدّثها. إدراج الدراسة لا يعني أن الحكومة الأمريكية راجعت أو وافقت على سلامتها أو منهجيتها، كما أن حالة الاستقطاب قد تتغير. لا يقيّم RAFIQ الأهلية للمشاركة ولا ينظم التسجيل أو المواعيد؛ تواصل مباشرة مع فريق الدراسة وتحقق من التفاصيل قبل اتخاذ أي قرار.": {en:"Study information is provided and updated by the sponsor or investigator. Listing does not mean the U.S. government has reviewed or approved its safety or methods, and recruitment status may change. RAFIQ does not assess eligibility or arrange registration or appointments; contact the study team directly and verify details before deciding.",fr:"Les informations de l’étude sont fournies et mises à jour par le promoteur ou le chercheur. La présence dans le registre ne signifie pas que le gouvernement américain a examiné ou approuvé sa sécurité ou sa méthodologie, et le statut de recrutement peut changer. RAFIQ n’évalue pas l’éligibilité et n’organise ni inscription ni rendez-vous ; contactez directement l’équipe de l’étude et vérifiez les détails avant toute décision.",it:"Le informazioni dello studio sono fornite e aggiornate dallo sponsor o dal ricercatore. La presenza nel registro non significa che il governo statunitense ne abbia esaminato o approvato la sicurezza o i metodi; lo stato di reclutamento può cambiare. RAFIQ non valuta l’idoneità né organizza iscrizioni o appuntamenti; contatta direttamente il team dello studio e verifica i dettagli prima di decidere.",de:"Studieninformationen werden vom Sponsor oder Prüfer bereitgestellt und aktualisiert. Die Aufnahme bedeutet nicht, dass die US-Regierung Sicherheit oder Methoden geprüft oder genehmigt hat; der Rekrutierungsstatus kann sich ändern. RAFIQ beurteilt keine Teilnahmeberechtigung und organisiert weder Anmeldung noch Termine. Wenden Sie sich direkt an das Studienteam und prüfen Sie die Angaben vor einer Entscheidung.",es:"La información del estudio la proporciona y actualiza el patrocinador o investigador. Su inclusión no significa que el gobierno de EE. UU. haya revisado o aprobado su seguridad o metodología, y el estado de reclutamiento puede cambiar. RAFIQ no evalúa la elegibilidad ni organiza inscripciones o citas; contacte directamente con el equipo del estudio y verifique los detalles antes de decidir."},
    "تُرسل عبارة البحث إلى ClinicalTrials.gov مباشرةً لاسترجاع النتائج؛ لا يحفظ RAFIQ عبارة البحث أو بيانات صحية شخصية.": {en:"The search query is sent directly to ClinicalTrials.gov to retrieve results; RAFIQ does not store the query or personal health data.",fr:"La requête est envoyée directement à ClinicalTrials.gov pour récupérer les résultats ; RAFIQ ne conserve ni la requête ni les données de santé personnelles.",it:"La query viene inviata direttamente a ClinicalTrials.gov per recuperare i risultati; RAFIQ non salva la query né i dati sanitari personali.",de:"Die Suchanfrage wird direkt an ClinicalTrials.gov gesendet, um Ergebnisse abzurufen; RAFIQ speichert weder die Suchanfrage noch persönliche Gesundheitsdaten.",es:"La consulta se envía directamente a ClinicalTrials.gov para obtener resultados; RAFIQ no guarda la consulta ni datos personales de salud."}
  });

  // Additional partner management action label.
  Object.assign(extraTranslations, {
    "تسجيل اتفاق خصم للمؤسسة": {en:"Register a discount agreement for the institution",fr:"Enregistrer un accord de réduction pour l’établissement",it:"Registra un accordo di sconto per la struttura",de:"Rabattvereinbarung für die Einrichtung erfassen",es:"Registrar un acuerdo de descuento para la institución"}
  });

  // Reviewed translations for caregiver work, safety, and after-discharge guidance pages.
  Object.assign(extraTranslations, {
    "مقدم الرعاية المنزلية شخص يساعد المسن أو من يحتاج إلى دعم في أنشطة الحياة اليومية داخل المنزل. يقدّم المساعدة باحترام وخصوصية، ويشجع الشخص على القيام بما يستطيع بنفسه، ولا يحل محل الطبيب أو الممرض.": {en:"A home caregiver helps an older adult or someone who needs support with daily activities at home. They provide assistance respectfully and privately, encourage the person to do what they can independently, and do not replace a doctor or nurse.",fr:"Un auxiliaire de vie à domicile aide une personne âgée ou une personne ayant besoin d’assistance dans les activités quotidiennes à domicile. Il apporte son aide avec respect et discrétion, encourage l’autonomie et ne remplace ni le médecin ni l’infirmier.",it:"Un assistente domiciliare aiuta una persona anziana o chi necessita di supporto nelle attività quotidiane a casa. Offre aiuto con rispetto e riservatezza, incoraggia l’autonomia e non sostituisce il medico o l’infermiere.",de:"Eine häusliche Betreuungskraft unterstützt ältere Menschen oder Personen mit Hilfebedarf bei alltäglichen Aktivitäten zu Hause. Sie hilft respektvoll und unter Wahrung der Privatsphäre, fördert Selbstständigkeit und ersetzt weder Arzt noch Pflegefachkraft.",es:"Un cuidador domiciliario ayuda a personas mayores o que necesitan apoyo con las actividades diarias en casa. Presta ayuda con respeto y privacidad, fomenta la autonomía y no sustituye a un médico ni a un enfermero."},
    "المساعدة في الاستحمام وغسل الشعر وتنظيف الجسم والأسنان والعناية بالنظافة الشخصية مع حفظ الخصوصية والكرامة.": {en:"Assist with bathing, hair washing, body and dental hygiene, and personal care while preserving privacy and dignity.",fr:"Aider au bain, au lavage des cheveux, à l’hygiène du corps et des dents et aux soins personnels, tout en préservant l’intimité et la dignité.",it:"Aiutare con il bagno, il lavaggio dei capelli, l’igiene del corpo e dei denti e la cura personale, tutelando privacy e dignità.",de:"Beim Baden, Haarewaschen, bei Körper- und Zahnhygiene sowie Körperpflege helfen und dabei Privatsphäre und Würde wahren.",es:"Ayudar con el baño, el lavado del cabello, la higiene corporal y dental y el cuidado personal, preservando la privacidad y la dignidad."},
    "تغيير الحفاض عند الحاجة، وتنظيف البشرة وتجفيفها بلطف، وملاحظة الاحمرار أو التهيّج وإبلاغ العائلة أو الممرض.": {en:"Change incontinence products when needed, gently clean and dry the skin, watch for redness or irritation, and inform the family or nurse.",fr:"Changer les protections si nécessaire, nettoyer et sécher délicatement la peau, repérer les rougeurs ou irritations et en informer la famille ou l’infirmier.",it:"Cambiare il pannolone quando necessario, pulire e asciugare delicatamente la pelle, osservare rossori o irritazioni e informare la famiglia o l’infermiere.",de:"Bei Bedarf Inkontinenzmaterial wechseln, die Haut sanft reinigen und trocknen, Rötungen oder Reizungen beobachten und Familie oder Pflegefachkraft informieren.",es:"Cambiar el pañal cuando sea necesario, limpiar y secar suavemente la piel, observar rojeces o irritaciones e informar a la familia o al enfermero."},
    "مساعدة المسن على تناول الطعام والشراب وفق النظام الغذائي وخطة البلع التي يحددها الفريق الصحي، مع الجلوس بوضعية آمنة وعدم الاستعجال.": {en:"Help the older adult eat and drink according to the diet and swallowing plan set by the healthcare team, ensuring a safe seated position and allowing enough time.",fr:"Aider la personne âgée à manger et boire selon le régime et le plan de déglutition définis par l’équipe de santé, en veillant à une position assise sûre et sans précipitation.",it:"Aiutare la persona anziana a mangiare e bere secondo la dieta e il piano di deglutizione stabiliti dal team sanitario, mantenendo una posizione seduta sicura e senza fretta.",de:"Ältere Menschen entsprechend dem Ernährungs- und Schluckplan des Gesundheitsteams beim Essen und Trinken unterstützen, auf eine sichere Sitzposition achten und nichts überstürzen.",es:"Ayudar a la persona mayor a comer y beber según la dieta y el plan de deglución del equipo sanitario, manteniendo una postura sentada segura y sin prisas."},
    "مساعدة الشخص محدود الحركة على تغيير وضعيته من جانب إلى آخر وفق خطة الرعاية، مع استخدام الوسائد ووسائل المساعدة بالطريقة التي تم تدريبه عليها.": {en:"Help a person with limited mobility change position according to the care plan, using pillows and assistive devices as trained.",fr:"Aider une personne à mobilité réduite à changer de position selon le plan de soins, en utilisant les coussins et aides comme indiqué lors de la formation.",it:"Aiutare una persona con mobilità ridotta a cambiare posizione secondo il piano assistenziale, usando cuscini e ausili come previsto dalla formazione.",de:"Menschen mit eingeschränkter Mobilität gemäß Pflegeplan umlagern und dabei Kissen und Hilfsmittel entsprechend der erhaltenen Schulung verwenden.",es:"Ayudar a una persona con movilidad reducida a cambiar de posición según el plan de cuidados, utilizando almohadas y ayudas según la formación recibida."},
    "الحديث والإصغاء والمرافقة وتشجيع النشاط المناسب، مع احترام رغبات الشخص وعاداته واستقلاليته.": {en:"Talk, listen, provide companionship, and encourage suitable activities while respecting the person's wishes, habits, and independence.",fr:"Parler, écouter, accompagner et encourager des activités adaptées, tout en respectant les souhaits, habitudes et l’autonomie de la personne.",it:"Parlare, ascoltare, fare compagnia e incoraggiare attività adeguate, rispettando desideri, abitudini e autonomia della persona.",de:"Gespräche führen, zuhören, begleiten und geeignete Aktivitäten fördern, wobei Wünsche, Gewohnheiten und Selbstständigkeit der Person respektiert werden.",es:"Conversar, escuchar, acompañar y fomentar actividades adecuadas, respetando los deseos, hábitos y autonomía de la persona."},
    "البقاء طويلاً في وضعية واحدة قد يزيد الضغط على مناطق معينة من الجسم ويرفع خطر إصابة الجلد وظهور قرح الضغط. لذلك تُحدّد أوقات تغيير الوضعية وفق تقييم خطر قرح الضغط، وقدرة الشخص على الحركة، وحالة الجلد، وراحته، والمرتبة أو سطح تخفيف الضغط المستخدم.": {en:"Remaining in one position for a long time can increase pressure on certain body areas and raise the risk of skin damage and pressure injuries. Repositioning schedules should therefore be based on pressure-injury risk, mobility, skin condition, comfort, and the mattress or pressure-relieving surface used.",fr:"Rester longtemps dans la même position peut augmenter la pression sur certaines zones du corps et le risque de lésions cutanées et d’escarres. Les horaires de repositionnement doivent donc tenir compte du risque d’escarres, de la mobilité, de l’état de la peau, du confort et du matelas ou support utilisé.",it:"Rimanere a lungo nella stessa posizione può aumentare la pressione su alcune aree del corpo e il rischio di danni cutanei e lesioni da pressione. Gli orari di riposizionamento devono quindi considerare il rischio, la mobilità, la condizione della pelle, il comfort e il materasso o supporto utilizzato.",de:"Langes Verbleiben in einer Position kann den Druck auf bestimmte Körperbereiche erhöhen und das Risiko von Hautschäden und Druckverletzungen steigern. Umlagerungsintervalle sollten daher anhand des Risikos, der Mobilität, des Hautzustands, des Komforts und der verwendeten Matratze oder Druckentlastungsfläche festgelegt werden.",es:"Permanecer mucho tiempo en una misma posición puede aumentar la presión en ciertas zonas del cuerpo y el riesgo de lesiones cutáneas y por presión. Los horarios de cambios posturales deben basarse en el riesgo, la movilidad, el estado de la piel, la comodidad y el colchón o superficie de alivio de presión utilizados."},
    "لا توجد فترة زمنية واحدة تناسب جميع الأشخاص؛ لذلك لا ينبغي اعتماد قاعدة ثابتة مثل التقليب كل ثلاث ساعات من دون تقييم. يلتزم مقدم الرعاية بالجدول المحدد في خطة الرعاية وبالتدريب الذي تلقاه، ويطلب المساعدة إذا كان النقل أو التقليب يتجاوز قدرته.": {en:"There is no single interval suitable for everyone; do not follow a fixed rule such as turning every three hours without an assessment. The caregiver must follow the care plan and their training, and seek help if a transfer or repositioning task exceeds their ability.",fr:"Il n’existe pas d’intervalle unique adapté à tous ; n’appliquez pas une règle fixe, comme tourner la personne toutes les trois heures, sans évaluation. L’auxiliaire doit suivre le plan de soins et sa formation, et demander de l’aide si un transfert ou repositionnement dépasse ses capacités.",it:"Non esiste un intervallo unico adatto a tutti; non applicare una regola fissa come girare la persona ogni tre ore senza una valutazione. L’assistente deve seguire il piano assistenziale e la formazione ricevuta e chiedere aiuto se un trasferimento o riposizionamento supera le sue capacità.",de:"Es gibt kein einheitliches Intervall für alle; wenden Sie ohne Beurteilung keine feste Regel wie das Umlagern alle drei Stunden an. Die Betreuungskraft muss Pflegeplan und Schulung befolgen und Hilfe holen, wenn eine Bewegung oder Umlagerung ihre Fähigkeiten übersteigt.",es:"No existe un intervalo único para todas las personas; no aplique una regla fija como girar al paciente cada tres horas sin una evaluación. El cuidador debe seguir el plan de cuidados y su formación y pedir ayuda si una transferencia o cambio postural supera sus capacidades."},
    "تقليب المسن وحده لا يمنع الإمساك. قد تساعد الحركة المناسبة والسوائل والتغذية وفق الخطة الطبية، ويجب إبلاغ الفريق الصحي عند استمرار الإمساك أو ظهور ألم أو انتفاخ أو قيء.": {en:"Repositioning alone does not prevent constipation. Appropriate movement, fluids, and nutrition according to the medical plan may help. Inform the healthcare team if constipation persists or pain, swelling, or vomiting occurs.",fr:"Le repositionnement seul ne prévient pas la constipation. Une activité adaptée, les liquides et l’alimentation selon le plan médical peuvent aider. Informez l’équipe de santé si la constipation persiste ou en cas de douleur, gonflement ou vomissements.",it:"Il solo riposizionamento non previene la stitichezza. Movimento adeguato, liquidi e alimentazione secondo il piano medico possono aiutare. Informare il team sanitario se la stitichezza persiste o compaiono dolore, gonfiore o vomito.",de:"Umlagern allein verhindert keine Verstopfung. Geeignete Bewegung, Flüssigkeit und Ernährung gemäß medizinischem Plan können helfen. Informieren Sie das Gesundheitsteam bei anhaltender Verstopfung oder Schmerzen, Schwellungen oder Erbrechen.",es:"El cambio postural por sí solo no previene el estreñimiento. El movimiento adecuado, los líquidos y la alimentación según el plan médico pueden ayudar. Informe al equipo sanitario si persiste el estreñimiento o aparecen dolor, hinchazón o vómitos."},
    "عند ملاحظة احمرار لا يزول أو تغير لون الجلد أو ألم أو تورم أو جرح، يجب إبلاغ الممرض أو الطبيب. لا يقوم مقدم الرعاية بتشخيص قرح الضغط أو تدليك مناطق الضغط أو معالجة الجروح من تلقاء نفسه.": {en:"If redness that does not fade, skin discoloration, pain, swelling, or a wound is observed, inform the nurse or physician. A caregiver must not diagnose pressure injuries, massage pressure areas, or treat wounds independently.",fr:"En cas de rougeur persistante, changement de couleur de la peau, douleur, gonflement ou plaie, informez l’infirmier ou le médecin. L’auxiliaire ne doit pas diagnostiquer les escarres, masser les zones de pression ni traiter les plaies de sa propre initiative.",it:"Se si osservano rossore persistente, cambiamento del colore della pelle, dolore, gonfiore o ferite, informare l’infermiere o il medico. L’assistente non deve diagnosticare lesioni da pressione, massaggiare le aree interessate o trattare ferite autonomamente.",de:"Bei anhaltender Rötung, Hautverfärbung, Schmerzen, Schwellungen oder Wunden müssen Pflegefachkraft oder Arzt informiert werden. Betreuungskräfte dürfen Druckverletzungen nicht diagnostizieren, Druckstellen nicht massieren und Wunden nicht eigenständig behandeln.",es:"Si observa enrojecimiento persistente, cambio de color de la piel, dolor, hinchazón o una herida, informe al enfermero o al médico. El cuidador no debe diagnosticar lesiones por presión, masajear zonas de presión ni tratar heridas por su cuenta."},
    "توفير الراحة والنظافة والكرامة والأمان في المنزل.": {en:"Provide comfort, hygiene, dignity, and safety at home.",fr:"Assurer confort, hygiène, dignité et sécurité à domicile.",it:"Garantire comfort, igiene, dignità e sicurezza a casa.",de:"Komfort, Hygiene, Würde und Sicherheit zu Hause gewährleisten.",es:"Proporcionar comodidad, higiene, dignidad y seguridad en el hogar."},
    "دعم استقلالية المسن وتشجيعه على المشاركة في الأنشطة التي يستطيع أداءها.": {en:"Support the older adult's independence and encourage participation in activities they can perform.",fr:"Soutenir l’autonomie de la personne âgée et l’encourager à participer aux activités qu’elle peut accomplir.",it:"Sostenere l’autonomia della persona anziana e incoraggiarla a partecipare alle attività che è in grado di svolgere.",de:"Die Selbstständigkeit älterer Menschen unterstützen und sie zur Teilnahme an Aktivitäten ermutigen, die sie ausführen können.",es:"Apoyar la autonomía de la persona mayor y animarla a participar en las actividades que pueda realizar."},
    "المساعدة في تقليل مخاطر الإهمال والجفاف وسوء النظافة ومضاعفات قلة الحركة ضمن خطة الرعاية.": {en:"Help reduce risks of neglect, dehydration, poor hygiene, and complications of immobility within the care plan.",fr:"Aider à réduire les risques de négligence, de déshydratation, de mauvaise hygiène et de complications liées à l’immobilité dans le cadre du plan de soins.",it:"Aiutare a ridurre i rischi di trascuratezza, disidratazione, scarsa igiene e complicanze dell’immobilità nell’ambito del piano assistenziale.",de:"Im Rahmen des Pflegeplans dazu beitragen, Risiken durch Vernachlässigung, Dehydrierung, mangelnde Hygiene und Immobilitätskomplikationen zu verringern.",es:"Ayudar a reducir los riesgos de abandono, deshidratación, mala higiene y complicaciones de la inmovilidad dentro del plan de cuidados."},
    "ملاحظة التغيرات الظاهرة وإبلاغ العائلة أو الفريق الصحي في الوقت المناسب.": {en:"Observe visible changes and inform the family or healthcare team in a timely manner.",fr:"Observer les changements visibles et en informer la famille ou l’équipe de santé en temps utile.",it:"Osservare i cambiamenti visibili e informare tempestivamente la famiglia o il team sanitario.",de:"Sichtbare Veränderungen beobachten und Familie oder Gesundheitsteam rechtzeitig informieren.",es:"Observar cambios visibles e informar oportunamente a la familia o al equipo sanitario."},
    "تخفيف العبء اليومي عن أفراد العائلة ومنحهم وقتاً للراحة والعمل.": {en:"Reduce the family's daily burden and give them time to rest and work.",fr:"Alléger la charge quotidienne de la famille et lui permettre de se reposer et de travailler.",it:"Alleggerire il carico quotidiano della famiglia e darle tempo per riposare e lavorare.",de:"Die tägliche Belastung der Familie verringern und ihr Zeit für Erholung und Arbeit geben.",es:"Reducir la carga diaria de la familia y darles tiempo para descansar y trabajar."},
    "دليل RAFIQ لتنظيم احتياجات الرعاية المنزلية بعد خروج المريض من المستشفى.": {en:"RAFIQ guide to organizing home care needs after hospital discharge.",fr:"Guide RAFIQ pour organiser les besoins de soins à domicile après la sortie de l’hôpital.",it:"Guida RAFIQ per organizzare le esigenze di assistenza domiciliare dopo la dimissione dall’ospedale.",de:"RAFIQ-Leitfaden zur Organisation des häuslichen Pflegebedarfs nach der Krankenhausentlassung.",es:"Guía RAFIQ para organizar las necesidades de atención domiciliaria tras el alta hospitalaria."},
    "رعاية مريض بعد الخروج من المستشفى": {en:"Caring for a patient after hospital discharge",fr:"Soins d’un patient après sa sortie de l’hôpital",it:"Assistenza a un paziente dopo la dimissione ospedaliera",de:"Versorgung eines Patienten nach der Krankenhausentlassung",es:"Atención de un paciente tras el alta hospitalaria"},
    "حدد نوع الخدمة": {en:"Choose the service type",fr:"Choisissez le type de service",it:"Scegli il tipo di servizio",de:"Dienstleistungsart auswählen",es:"Elija el tipo de servicio"},
    "تصفح طرابلس، الضنية، زغرتا، الكورة، البترون، بيروت، وباقي لبنان.": {en:"Browse Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut, and the rest of Lebanon.",fr:"Parcourez Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beyrouth et le reste du Liban.",it:"Esplora Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut e il resto del Libano.",de:"Durchsuchen Sie Tripoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut und den übrigen Libanon.",es:"Explore Trípoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut y el resto del Líbano."},
    "تعرض المنصة بيانات المراكز والعروض التي راجعتها إدارة RAFIQ واعتمدتها فقط.": {en:"The platform displays only centre details and offers reviewed and approved by RAFIQ management.",fr:"La plateforme affiche uniquement les informations des centres et les offres examinées et approuvées par la direction RAFIQ.",it:"La piattaforma mostra solo i dati dei centri e le offerte esaminati e approvati dalla direzione RAFIQ.",de:"Die Plattform zeigt nur Zentrumsdaten und Angebote, die von der RAFIQ-Verwaltung geprüft und genehmigt wurden.",es:"La plataforma muestra únicamente datos de centros y ofertas revisados y aprobados por la administración de RAFIQ."}
  });

  // Reviewed translations for dynamic institution application forms and validation messages.
  Object.assign(extraTranslations, {
    "تسجيل مختبر طبي": {en:"Register a medical laboratory",fr:"Enregistrer un laboratoire médical",it:"Registra un laboratorio medico",de:"Medizinisches Labor registrieren",es:"Registrar un laboratorio médico"},
    "تسجيل مركز أشعة وتصوير طبي": {en:"Register a radiology and medical imaging centre",fr:"Enregistrer un centre de radiologie et d’imagerie médicale",it:"Registra un centro di radiologia e diagnostica per immagini",de:"Radiologie- und Bildgebungszentrum registrieren",es:"Registrar un centro de radiología e imagen médica"},
    "تسجيل مركز علاج فيزيائي": {en:"Register a physiotherapy centre",fr:"Enregistrer un centre de physiothérapie",it:"Registra un centro di fisioterapia",de:"Physiotherapiezentrum registrieren",es:"Registrar un centro de fisioterapia"},
    "تسجيل جهة بيع وتأجير المعدات الطبية": {en:"Register a medical equipment sales and rental provider",fr:"Enregistrer un fournisseur de vente et de location de matériel médical",it:"Registra un fornitore di vendita e noleggio di attrezzature mediche",de:"Anbieter für Verkauf und Vermietung medizinischer Geräte registrieren",es:"Registrar un proveedor de venta y alquiler de equipos médicos"},
    "الفحوصات والتحاليل المخبرية": {en:"Laboratory tests and analyses",fr:"Examens et analyses de laboratoire",it:"Esami e analisi di laboratorio",de:"Laboruntersuchungen und Analysen",es:"Pruebas y análisis de laboratorio"},
    "اذكر أنواع التحاليل والفحوصات المتوفرة، مثل تحاليل الدم والكيمياء والهرمونات والفيتامينات والفحوصات المتخصصة.": {en:"List the available tests and analyses, such as blood tests, chemistry, hormones, vitamins, and specialized tests.",fr:"Indiquez les analyses disponibles, telles que les analyses sanguines, la biochimie, les hormones, les vitamines et les examens spécialisés.",it:"Indica gli esami disponibili, come analisi del sangue, chimica, ormoni, vitamine ed esami specialistici.",de:"Nennen Sie verfügbare Untersuchungen wie Bluttests, klinische Chemie, Hormone, Vitamine und Spezialuntersuchungen.",es:"Indique los análisis disponibles, como análisis de sangre, química, hormonas, vitaminas y pruebas especializadas."},
    "خدمات التصوير الطبي": {en:"Medical imaging services",fr:"Services d’imagerie médicale",it:"Servizi di diagnostica per immagini",de:"Medizinische Bildgebungsdienste",es:"Servicios de diagnóstico por imagen"},
    "اذكر أنواع التصوير المتوفرة، مثل الأشعة السينية والسونار والطبقي والرنين، بحسب تجهيزات المركز.": {en:"List available imaging types, such as X-ray, ultrasound, CT, and MRI, according to the centre's equipment.",fr:"Indiquez les types d’imagerie disponibles, comme la radiographie, l’échographie, le scanner et l’IRM, selon l’équipement du centre.",it:"Indica i tipi di diagnostica disponibili, come radiografia, ecografia, TC e risonanza magnetica, in base alle attrezzature del centro.",de:"Nennen Sie verfügbare Bildgebungsverfahren wie Röntgen, Ultraschall, CT und MRT entsprechend der Ausstattung des Zentrums.",es:"Indique los tipos de imagen disponibles, como radiografía, ecografía, TC y resonancia magnética, según el equipo del centro."},
    "خدمات العلاج الفيزيائي والتأهيل": {en:"Physiotherapy and rehabilitation services",fr:"Services de physiothérapie et de rééducation",it:"Servizi di fisioterapia e riabilitazione",de:"Physiotherapie- und Rehabilitationsdienste",es:"Servicios de fisioterapia y rehabilitación"},
    "اذكر مجالات العلاج والتأهيل والتجهيزات المتوفرة، وأسماء الاختصاصات دون إدخال بيانات المرضى.": {en:"List the available treatment and rehabilitation areas, equipment, and specialties. Do not enter patient information.",fr:"Indiquez les domaines de traitement et de rééducation, les équipements et les spécialités disponibles. N’inscrivez aucune donnée de patient.",it:"Indica le aree di trattamento e riabilitazione, le attrezzature e le specialità disponibili. Non inserire dati dei pazienti.",de:"Nennen Sie verfügbare Behandlungs- und Rehabilitationsbereiche, Ausstattung und Fachgebiete. Geben Sie keine Patientendaten ein.",es:"Indique las áreas de tratamiento y rehabilitación, los equipos y las especialidades disponibles. No introduzca datos de pacientes."},
    "فئات المعدات الطبية": {en:"Medical equipment categories",fr:"Catégories de matériel médical",it:"Categorie di attrezzature mediche",de:"Kategorien medizinischer Geräte",es:"Categorías de equipos médicos"},
    "اذكر فئات المعدات التي تبيعها أو تؤجرها، والعلامات التجارية ومناطق التغطية إن وجدت.": {en:"List the equipment categories you sell or rent, brands, and service areas if applicable.",fr:"Indiquez les catégories de matériel vendues ou louées, les marques et les régions couvertes, le cas échéant.",it:"Indica le categorie di attrezzature vendute o noleggiate, i marchi e le aree coperte, se disponibili.",de:"Nennen Sie die Kategorien der verkauften oder vermieteten Geräte, Marken und Versorgungsgebiete, sofern vorhanden.",es:"Indique las categorías de equipos que vende o alquila, las marcas y las zonas de cobertura, si corresponde."},
    "هذا نموذج طلب إدراج وتعاقد للمؤسسات والجهات الصحية فقط. إرسال الطلب لا يعني قبول المركز أو نشره؛ تراجع إدارة RAFIQ المعلومات وتتواصل مع الجهة لاستكمال التحقق والعقد.": {en:"This listing and partnership request form is for healthcare institutions and providers only. Submission does not mean the centre is accepted or published; RAFIQ management reviews the information and contacts the provider to complete verification and contracting.",fr:"Ce formulaire de demande d’inscription et de partenariat est réservé aux établissements et prestataires de santé. L’envoi ne signifie pas que le centre est accepté ou publié ; la direction RAFIQ examine les informations et contacte le prestataire pour terminer la vérification et le contrat.",it:"Questo modulo di richiesta di inserimento e partnership è riservato a istituzioni e fornitori sanitari. L’invio non significa che il centro sia accettato o pubblicato; la direzione RAFIQ esamina i dati e contatta il fornitore per completare verifica e contratto.",de:"Dieses Formular für Eintrag und Partnerschaft ist ausschließlich für Gesundheitseinrichtungen und Anbieter bestimmt. Das Absenden bedeutet nicht, dass das Zentrum angenommen oder veröffentlicht wird; die RAFIQ-Verwaltung prüft die Angaben und kontaktiert den Anbieter zur weiteren Prüfung und Vertragsabwicklung.",es:"Este formulario de solicitud de inclusión y colaboración es solo para instituciones y proveedores sanitarios. Enviar la solicitud no implica aceptación ni publicación; la administración de RAFIQ revisa la información y contacta con el proveedor para completar la verificación y el contrato."},
    "الاسم الرسمي للمختبر / المركز / المؤسسة *": {en:"Official laboratory / centre / institution name *",fr:"Nom officiel du laboratoire / centre / établissement *",it:"Nome ufficiale del laboratorio / centro / istituzione *",de:"Offizieller Name des Labors / Zentrums / der Einrichtung *",es:"Nombre oficial del laboratorio / centro / institución *"},
    "الاسم كما يظهر في السجل أو الترخيص": {en:"Name as shown on the register or licence",fr:"Nom figurant sur le registre ou la licence",it:"Nome come riportato nel registro o nella licenza",de:"Name laut Register oder Lizenz",es:"Nombre tal como aparece en el registro o licencia"},
    "رقم الترخيص أو السجل التجاري": {en:"Licence or commercial registration number",fr:"Numéro de licence ou d’immatriculation commerciale",it:"Numero di licenza o registrazione commerciale",de:"Lizenz- oder Handelsregisternummer",es:"Número de licencia o registro mercantil"},
    "رقم الترخيص أو السجل إن وجد": {en:"Licence or registration number, if available",fr:"Numéro de licence ou d’enregistrement, le cas échéant",it:"Numero di licenza o registrazione, se disponibile",de:"Lizenz- oder Registrierungsnummer, falls vorhanden",es:"Número de licencia o registro, si existe"},
    "المحافظة / المنطقة *": {en:"Governorate / area *",fr:"Gouvernorat / région *",it:"Governatorato / area *",de:"Gouvernement / Gebiet *",es:"Gobernación / zona *"},
    "العنوان التفصيلي *": {en:"Full address *",fr:"Adresse complète *",it:"Indirizzo completo *",de:"Vollständige Adresse *",es:"Dirección completa *"},
    "البلدة، الشارع، المبنى، الطابق": {en:"Town, street, building, floor",fr:"Localité, rue, bâtiment, étage",it:"Località, via, edificio, piano",de:"Ort, Straße, Gebäude, Etage",es:"Localidad, calle, edificio, piso"},
    "رقم هاتف المؤسسة المنشور *": {en:"Published institution phone number *",fr:"Numéro de téléphone public de l’établissement *",it:"Numero di telefono pubblico dell’istituzione *",de:"Veröffentlichte Telefonnummer der Einrichtung *",es:"Teléfono público de la institución *"},
    "واتساب المؤسسة (اختياري)": {en:"Institution WhatsApp (optional)",fr:"WhatsApp de l’établissement (facultatif)",it:"WhatsApp dell’istituzione (facoltativo)",de:"WhatsApp der Einrichtung (optional)",es:"WhatsApp de la institución (opcional)"},
    "اسم الشخص المخوّل بالتواصل *": {en:"Authorized contact person's name *",fr:"Nom de la personne autorisée à communiquer *",it:"Nome della persona autorizzata al contatto *",de:"Name der bevollmächtigten Kontaktperson *",es:"Nombre de la persona autorizada de contacto *"},
    "البريد الإلكتروني للشخص المسؤول *": {en:"Responsible contact email *",fr:"E-mail de la personne responsable *",it:"E-mail della persona responsabile *",de:"E-Mail der verantwortlichen Person *",es:"Correo electrónico de la persona responsable *"},
    "رقم هاتف الشخص المسؤول *": {en:"Responsible contact phone number *",fr:"Téléphone de la personne responsable *",it:"Telefono della persona responsabile *",de:"Telefonnummer der verantwortlichen Person *",es:"Teléfono de la persona responsable *"},
    "البريد الذي سيُستخدم لحساب موظف المؤسسة لاحقاً *": {en:"Email to be used later for the institution staff account *",fr:"Adresse e-mail qui sera utilisée ultérieurement pour le compte du personnel *",it:"E-mail da utilizzare successivamente per l’account del personale *",de:"E-Mail für das spätere Mitarbeiterkonto der Einrichtung *",es:"Correo que se utilizará más adelante para la cuenta del personal *"},
    "اسم مسؤول الفواتير (اختياري)": {en:"Billing contact name (optional)",fr:"Nom du responsable de facturation (facultatif)",it:"Nome del referente per la fatturazione (facoltativo)",de:"Name der Rechnungsstelle (optional)",es:"Nombre del responsable de facturación (opcional)"},
    "بريد الفواتير (اختياري)": {en:"Billing email (optional)",fr:"E-mail de facturation (facultatif)",it:"E-mail di fatturazione (facoltativo)",de:"Rechnungs-E-Mail (optional)",es:"Correo de facturación (opcional)"},
    "واتساب الفواتير (اختياري)": {en:"Billing WhatsApp (optional)",fr:"WhatsApp de facturation (facultatif)",it:"WhatsApp per la fatturazione (facoltativo)",de:"WhatsApp für Rechnungen (optional)",es:"WhatsApp de facturación (opcional)"},
    "الخدمات أو المنتجات التي تقدمها المؤسسة *": {en:"Services or products offered by the institution *",fr:"Services ou produits proposés par l’établissement *",it:"Servizi o prodotti offerti dall’istituzione *",de:"Von der Einrichtung angebotene Dienste oder Produkte *",es:"Servicios o productos ofrecidos por la institución *"},
    "اكتب كل خدمة في سطر مستقل": {en:"Write each service on a separate line",fr:"Écrivez chaque service sur une ligne distincte",it:"Scrivi ogni servizio su una riga separata",de:"Jede Dienstleistung in eine eigene Zeile schreiben",es:"Escriba cada servicio en una línea independiente"},
    "فروع المؤسسة (اختياري)": {en:"Institution branches (optional)",fr:"Succursales de l’établissement (facultatif)",it:"Filiali dell’istituzione (facoltativo)",de:"Niederlassungen der Einrichtung (optional)",es:"Sucursales de la institución (opcional)"},
    "اسم المنطقة أو عنوان كل فرع في سطر مستقل": {en:"Enter each branch area or address on a separate line",fr:"Indiquez la région ou l’adresse de chaque succursale sur une ligne distincte",it:"Inserisci l’area o l’indirizzo di ogni filiale su una riga separata",de:"Gebiet oder Adresse jeder Niederlassung in einer eigenen Zeile angeben",es:"Indique la zona o dirección de cada sucursal en una línea independiente"},
    "تفاصيل إضافية": {en:"Additional details",fr:"Détails supplémentaires",it:"Dettagli aggiuntivi",de:"Weitere Angaben",es:"Detalles adicionales"},
    "نبذة عن المؤسسة وملاحظات للإدارة (اختياري)": {en:"Institution overview and notes for management (optional)",fr:"Présentation de l’établissement et remarques pour la direction (facultatif)",it:"Descrizione dell’istituzione e note per la direzione (facoltativo)",de:"Kurzbeschreibung der Einrichtung und Hinweise an die Verwaltung (optional)",es:"Descripción de la institución y notas para la administración (opcional)"},
    "نبذة مختصرة عن المؤسسة وخبرتها ونطاق عملها": {en:"Brief overview of the institution, its experience, and scope of work",fr:"Brève présentation de l’établissement, de son expérience et de son champ d’activité",it:"Breve descrizione dell’istituzione, della sua esperienza e del suo ambito di attività",de:"Kurze Beschreibung der Einrichtung, ihrer Erfahrung und ihres Tätigkeitsbereichs",es:"Breve descripción de la institución, su experiencia y ámbito de trabajo"},
    "ملاحظات إضافية (اختياري)": {en:"Additional notes (optional)",fr:"Remarques supplémentaires (facultatif)",it:"Note aggiuntive (facoltativo)",de:"Zusätzliche Hinweise (optional)",es:"Notas adicionales (opcional)"},
    "أي معلومات تساعد الإدارة على مراجعة الطلب": {en:"Any information that helps management review the application",fr:"Toute information aidant la direction à examiner la demande",it:"Qualsiasi informazione utile alla revisione della richiesta da parte della direzione",de:"Alle Angaben, die der Verwaltung bei der Prüfung des Antrags helfen",es:"Cualquier información que ayude a la administración a revisar la solicitud"},
    "اترك هذا الحقل فارغاً": {en:"Leave this field empty",fr:"Laissez ce champ vide",it:"Lascia vuoto questo campo",de:"Dieses Feld leer lassen",es:"Deje este campo vacío"},
    "أقرّ بأن المعلومات المقدمة صحيحة، وأن RAFIQ يحق لها مراجعتها والتواصل معي، وأفهم أن الإدراج والنشر لا يتمان إلا بعد التحقق وموافقة الإدارة وتوقيع الاتفاق المناسب. *": {en:"I confirm that the information provided is accurate, RAFIQ may review it and contact me, and I understand that listing and publication occur only after verification, management approval, and signing the appropriate agreement. *",fr:"Je confirme que les informations fournies sont exactes, que RAFIQ peut les examiner et me contacter, et je comprends que l’inscription et la publication n’auront lieu qu’après vérification, approbation de la direction et signature de l’accord approprié. *",it:"Dichiaro che le informazioni fornite sono corrette, che RAFIQ può verificarle e contattarmi e che l’inserimento e la pubblicazione avverranno solo dopo verifica, approvazione della direzione e firma dell’accordo appropriato. *",de:"Ich bestätige, dass die Angaben korrekt sind, RAFIQ sie prüfen und mich kontaktieren darf und dass Eintrag und Veröffentlichung erst nach Prüfung, Freigabe durch die Verwaltung und Unterzeichnung der entsprechenden Vereinbarung erfolgen. *",es:"Confirmo que la información facilitada es correcta, que RAFIQ puede revisarla y ponerse en contacto conmigo, y que la inclusión y publicación solo se realizarán tras la verificación, aprobación administrativa y firma del acuerdo correspondiente. *"},
    "إرسال طلب تسجيل المؤسسة إلى RAFIQ": {en:"Submit the institution registration request to RAFIQ",fr:"Envoyer la demande d’inscription de l’établissement à RAFIQ",it:"Invia la richiesta di registrazione dell’istituzione a RAFIQ",de:"Registrierungsantrag der Einrichtung an RAFIQ senden",es:"Enviar la solicitud de registro de la institución a RAFIQ"},
    "جارٍ إرسال الطلب…": {en:"Submitting the request…",fr:"Envoi de la demande…",it:"Invio della richiesta…",de:"Antrag wird gesendet…",es:"Enviando la solicitud…"},
    "تم استلام الطلب.": {en:"Request received.",fr:"Demande reçue.",it:"Richiesta ricevuta.",de:"Antrag eingegangen.",es:"Solicitud recibida."},
    "تم إرسال طلبك بنجاح. رقم المتابعة:": {en:"Your request was submitted successfully. Tracking number:",fr:"Votre demande a été envoyée. Numéro de suivi :",it:"La richiesta è stata inviata correttamente. Numero di tracciamento:",de:"Ihr Antrag wurde erfolgreich übermittelt. Nachverfolgungsnummer:",es:"Su solicitud se envió correctamente. Número de seguimiento:"},
    "ستراجع الإدارة البيانات وتتواصل مع الشخص المسؤول.": {en:"Management will review the information and contact the responsible person.",fr:"La direction examinera les informations et contactera la personne responsable.",it:"La direzione esaminerà i dati e contatterà la persona responsabile.",de:"Die Verwaltung prüft die Angaben und kontaktiert die verantwortliche Person.",es:"La administración revisará los datos y contactará con la persona responsable."},
    "تم استلام طلب حديث باستخدام بيانات التواصل نفسها. يرجى الانتظار أو التواصل مع الإدارة.": {en:"A recent request using the same contact details has already been received. Please wait or contact management.",fr:"Une demande récente utilisant les mêmes coordonnées a déjà été reçue. Veuillez patienter ou contacter la direction.",it:"È già stata ricevuta una richiesta recente con gli stessi dati di contatto. Attendi o contatta la direzione.",de:"Ein kürzlich eingereichter Antrag mit denselben Kontaktdaten wurde bereits empfangen. Bitte warten Sie oder wenden Sie sich an die Verwaltung.",es:"Ya se recibió una solicitud reciente con los mismos datos de contacto. Espere o contacte con la administración."},
    "تحقق من صحة عناوين البريد الإلكتروني.": {en:"Check that the email addresses are valid.",fr:"Vérifiez que les adresses e-mail sont valides.",it:"Verifica che gli indirizzi e-mail siano validi.",de:"Prüfen Sie die Gültigkeit der E-Mail-Adressen.",es:"Compruebe que las direcciones de correo electrónico sean válidas."},
    "يرجى تعبئة الحقول الإلزامية والموافقة على الإقرار.": {en:"Please complete the required fields and accept the declaration.",fr:"Veuillez remplir les champs obligatoires et accepter la déclaration.",it:"Compila i campi obbligatori e accetta la dichiarazione.",de:"Bitte füllen Sie die Pflichtfelder aus und stimmen Sie der Erklärung zu.",es:"Complete los campos obligatorios y acepte la declaración."},
    "تعذر إرسال الطلب حالياً. حاول مجدداً لاحقاً أو تواصل مع إدارة RAFIQ.": {en:"The request could not be submitted at this time. Please try again later or contact RAFIQ management.",fr:"La demande n’a pas pu être envoyée pour le moment. Réessayez plus tard ou contactez la direction RAFIQ.",it:"Impossibile inviare la richiesta al momento. Riprova più tardi o contatta la direzione RAFIQ.",de:"Der Antrag konnte derzeit nicht gesendet werden. Versuchen Sie es später erneut oder wenden Sie sich an die RAFIQ-Verwaltung.",es:"No se pudo enviar la solicitud en este momento. Inténtelo más tarde o contacte con la administración de RAFIQ."}
  });

  // Localize administrative area options in institution forms.
  Object.assign(extraTranslations, {
    "عكار": {en:"Akkar",fr:"Akkar",it:"Akkar",de:"Akkar",es:"Akkar"},
    "طرابلس": {en:"Tripoli",fr:"Tripoli",it:"Tripoli",de:"Tripoli",es:"Trípoli"},
    "المنية": {en:"Minieh",fr:"Minieh",it:"Minieh",de:"Minieh",es:"Minieh"},
    "الضنية": {en:"Dinniyeh",fr:"Dinniyeh",it:"Dinniyeh",de:"Dinniyeh",es:"Dinniyeh"},
    "زغرتا": {en:"Zgharta",fr:"Zgharta",it:"Zgharta",de:"Zgharta",es:"Zgharta"},
    "إهدن": {en:"Ehden",fr:"Ehden",it:"Ehden",de:"Ehden",es:"Ehden"},
    "الكورة": {en:"Koura",fr:"Koura",it:"Koura",de:"Koura",es:"Koura"},
    "بشري": {en:"Bcharre",fr:"Bcharré",it:"Bsharri",de:"Bcharre",es:"Bcharre"},
    "مجدليا": {en:"Majdalia",fr:"Majdalia",it:"Majdalia",de:"Majdalia",es:"Majdalia"},
    "أبي سمراء": {en:"Abi Samra",fr:"Abi Samra",it:"Abi Samra",de:"Abi Samra",es:"Abi Samra"},
    "بيروت": {en:"Beirut",fr:"Beyrouth",it:"Beirut",de:"Beirut",es:"Beirut"},
    "جبل لبنان": {en:"Mount Lebanon",fr:"Mont-Liban",it:"Monte Libano",de:"Libanongebirge",es:"Monte Líbano"},
    "كسروان": {en:"Keserwan",fr:"Kesrouan",it:"Keserwan",de:"Keserwan",es:"Keserwan"},
    "جبيل": {en:"Jbeil",fr:"Byblos / Jbeil",it:"Jbeil",de:"Byblos / Jbeil",es:"Biblos / Jbeil"},
    "البقاع": {en:"Bekaa",fr:"Békaa",it:"Beqaa",de:"Bekaa",es:"Bekaa"},
    "بعلبك الهرمل": {en:"Baalbek-Hermel",fr:"Baalbek-Hermel",it:"Baalbek-Hermel",de:"Baalbek-Hermel",es:"Baalbek-Hermel"},
    "الجنوب": {en:"South Lebanon",fr:"Liban-Sud",it:"Libano meridionale",de:"Südlibanon",es:"Sur del Líbano"},
    "النبطية": {en:"Nabatieh",fr:"Nabatiyeh",it:"Nabatiyeh",de:"Nabatiyeh",es:"Nabatiyeh"},
    "منطقة أخرى": {en:"Other area",fr:"Autre région",it:"Altra area",de:"Anderes Gebiet",es:"Otra zona"}
  });

  // Reviewed translations for dynamically rendered manager analytics and activity reports.
  Object.assign(extraTranslations, {
    "غير متاح": {en:"Unavailable",fr:"Indisponible",it:"Non disponibile",de:"Nicht verfügbar",es:"No disponible"},
    "تعذر تحميل سجل النشاط الإداري.": {en:"Unable to load the administrative activity log.",fr:"Impossible de charger le journal d’activité administrative.",it:"Impossibile caricare il registro delle attività amministrative.",de:"Das Verwaltungsaktivitätsprotokoll konnte nicht geladen werden.",es:"No se pudo cargar el registro de actividad administrativa."},
    "لا توجد أحداث إدارية مسجلة خلال الفترة المحددة.": {en:"No administrative events were recorded during the selected period.",fr:"Aucun événement administratif n’a été enregistré pendant la période sélectionnée.",it:"Nessun evento amministrativo registrato nel periodo selezionato.",de:"Im ausgewählten Zeitraum wurden keine Verwaltungsvorgänge erfasst.",es:"No se registraron eventos administrativos durante el período seleccionado."},
    "المؤشر": {en:"Metric",fr:"Indicateur",it:"Indicatore",de:"Kennzahl",es:"Indicador"},
    "القيمة": {en:"Value",fr:"Valeur",it:"Valore",de:"Wert",es:"Valor"},
    "الفترة": {en:"Period",fr:"Période",it:"Periodo",de:"Zeitraum",es:"Período"},
    "العقود السارية": {en:"Active contracts",fr:"Contrats actifs",it:"Contratti attivi",de:"Aktive Verträge",es:"Contratos activos"},
    "إجمالي حالي": {en:"Current total",fr:"Total actuel",it:"Totale attuale",de:"Aktuelle Summe",es:"Total actual"},
    "القسائم الصادرة": {en:"Issued coupons",fr:"Coupons émis",it:"Coupon emessi",de:"Ausgestellte Gutscheine",es:"Cupones emitidos"},
    "القسائم المستعملة": {en:"Redeemed coupons",fr:"Coupons utilisés",it:"Coupon utilizzati",de:"Eingelöste Gutscheine",es:"Cupones canjeados"},
    "عمليات الاستعمال": {en:"Redemption transactions",fr:"Opérations d’utilisation",it:"Operazioni di utilizzo",de:"Einlösevorgänge",es:"Operaciones de canje"},
    "رسوم RAFIQ": {en:"RAFIQ fees",fr:"Frais RAFIQ",it:"Commissioni RAFIQ",de:"RAFIQ-Gebühren",es:"Comisiones de RAFIQ"},
    "التسويات المستحقة": {en:"Settlements due",fr:"Règlements dus",it:"Liquidazioni dovute",de:"Fällige Abrechnungen",es:"Liquidaciones pendientes"},
    "عمليات التثبيت المسجلة": {en:"Recorded installations",fr:"Installations enregistrées",it:"Installazioni registrate",de:"Erfasste Installationen",es:"Instalaciones registradas"},
    "مراجعات التحقق المسجلة": {en:"Recorded verification reviews",fr:"Examens de vérification enregistrés",it:"Revisioni di verifica registrate",de:"Erfasste Prüfungen",es:"Revisiones de verificación registradas"},
    "الأحداث الإدارية المسجلة": {en:"Recorded administrative events",fr:"Événements administratifs enregistrés",it:"Eventi amministrativi registrati",de:"Erfasste Verwaltungsvorgänge",es:"Eventos administrativos registrados"},
    "نشاط:": {en:"Activity:",fr:"Activité :",it:"Attività:",de:"Aktivität:",es:"Actividad:"},
    "آخر": {en:"Last",fr:"Derniers",it:"Ultimi",de:"Letzte",es:"Últimos"},
    "يوماً": {en:"days",fr:"jours",it:"giorni",de:"Tage",es:"días"},
    "جارٍ تحديث التقارير من سجلات المنصة…": {en:"Updating reports from platform records…",fr:"Mise à jour des rapports à partir des registres de la plateforme…",it:"Aggiornamento dei report dai registri della piattaforma…",de:"Berichte werden anhand der Plattformprotokolle aktualisiert…",es:"Actualizando informes desde los registros de la plataforma…"},
    "المراكز": {en:"Centres",fr:"Centres",it:"Centri",de:"Zentren",es:"Centros"},
    "القسائم": {en:"Coupons",fr:"Coupons",it:"Coupon",de:"Gutscheine",es:"Cupones"},
    "التسويات": {en:"Settlements",fr:"Règlements",it:"Liquidazioni",de:"Abrechnungen",es:"Liquidaciones"},
    "طلبات CV": {en:"CV requests",fr:"Demandes de CV",it:"Richieste CV",de:"CV-Anfragen",es:"Solicitudes de CV"},
    "التثبيتات": {en:"Installations",fr:"Installations",it:"Installazioni",de:"Installationen",es:"Instalaciones"},
    "مراجعات التحقق": {en:"Verification reviews",fr:"Examens de vérification",it:"Revisioni di verifica",de:"Prüfungen",es:"Revisiones de verificación"},
    "سجل النشاط الإداري": {en:"Administrative activity log",fr:"Journal d’activité administrative",it:"Registro delle attività amministrative",de:"Verwaltungsaktivitätsprotokoll",es:"Registro de actividad administrativa"},
    "تعذر تحميل بيانات الاختصاصات.": {en:"Unable to load specialty data.",fr:"Impossible de charger les données des spécialités.",it:"Impossibile caricare i dati delle specialità.",de:"Fachdaten konnten nicht geladen werden.",es:"No se pudieron cargar los datos de especialidades."},
    "تعذر تحميل:": {en:"Unable to load:",fr:"Impossible de charger :",it:"Impossibile caricare:",de:"Laden fehlgeschlagen:",es:"No se pudo cargar:"},
    "وصل أحد الاستعلامات إلى حد العرض البالغ 1000 سجل؛ قد تكون النتائج جزئية.": {en:"A query reached the 1,000-record display limit; results may be partial.",fr:"Une requête a atteint la limite d’affichage de 1 000 enregistrements ; les résultats peuvent être partiels.",it:"Una query ha raggiunto il limite di visualizzazione di 1.000 record; i risultati potrebbero essere parziali.",de:"Eine Abfrage hat das Anzeigelimit von 1.000 Datensätzen erreicht; die Ergebnisse können unvollständig sein.",es:"Una consulta alcanzó el límite de visualización de 1.000 registros; los resultados pueden ser parciales."},
    "الفترة:": {en:"Period:",fr:"Période :",it:"Periodo:",de:"Zeitraum:",es:"Período:"},
    "آخر تحديث:": {en:"Last updated:",fr:"Dernière mise à jour :",it:"Ultimo aggiornamento:",de:"Zuletzt aktualisiert:",es:"Última actualización:"}
  });

  var spanishLegacy = {"دليل المراكز والخدمات الطبية المعتمدة":"Directorio de centros y servicios médicos aprobados","منصة RAFIQ معلوماتية وإعلانية. تعرض المراكز والخدمات التي راجعتها الإدارة واعتمدت بياناتها فقط.":"RAFIQ es una plataforma informativa y publicitaria. Muestra únicamente los centros y servicios cuyos datos ha revisado y aprobado la administración.","لا يستقبل الموقع طلبات رعاية منزلية أو انتساب أو توظيف أو تسجيل مراكز أو حجوزات. للاستفسار عن خدمة CV وCover Letter، استخدم الصفحة المخصصة لها.":"El sitio no acepta solicitudes de atención domiciliaria, afiliación, empleo, registro de centros ni reservas. Para consultar el servicio de currículum y carta de presentación, utilice la página específica.","مختبرات التحاليل والفحوصات الطبية المعتمدة بحسب المنطقة.":"Laboratorios aprobados para análisis y pruebas médicas, organizados por zona.","الأشعة والتصوير":"Radiología y diagnóstico por imagen","مراكز الأشعة والتصوير الطبي بعد التحقق من بياناتها.":"Centros de radiología y diagnóstico por imagen cuyos datos han sido verificados.","مراكز العلاج والتأهيل الفيزيائي المعتمدة.":"Centros aprobados de fisioterapia y rehabilitación.","مراكز بيع المعدات الطبية وتأجيرها.":"Centros de venta y alquiler de equipos médicos.","فتح الفئة":"Abrir categoría","الإعلانات والعروض والخصومات":"Publicidad, ofertas y descuentos","لا تُنشر أسماء المراكز أو الإعلانات أو الأسعار أو العروض إلا بعد مراجعة الإدارة وموافقتها. تختلف الخصومات بحسب نوع الخدمة والسعر الفعلي لدى المركز؛ لا توجد نسبة موحدة أو كود قبل الاعتماد. كل كود معتمد صالح لاستخدام واحد فقط.":"Los nombres de los centros, anuncios, precios y ofertas solo se publican después de la revisión y aprobación de la administración. Los descuentos varían según el servicio y el precio real del centro; no existe un porcentaje uniforme ni un código antes de su aprobación. Cada código aprobado es válido para un solo uso.","التواصل الرسمي":"Contacto oficial","بوت RAFIQ على Telegram":"Bot de RAFIQ en Telegram","قناة Telegram":"Canal de Telegram","قناة WhatsApp":"Canal de WhatsApp","فئات الدليل الطبي":"Categorías del directorio médico","دليل للمختبرات الطبية وخدمات التحاليل والفحوصات في لبنان.":"Directorio de laboratorios médicos y servicios de análisis y pruebas en el Líbano.","دليل مراكز الأشعة والتصوير الطبي والخدمات المتاحة في لبنان.":"Directorio de centros de radiología y diagnóstico por imagen y de los servicios disponibles en el Líbano.","دليل مراكز العلاج والتأهيل الفيزيائي في لبنان بحسب المنطقة.":"Directorio de centros de fisioterapia y rehabilitación en el Líbano, organizado por zona.","دليل مراكز بيع المعدات الطبية وتأجيرها في لبنان.":"Directorio de centros de venta y alquiler de equipos médicos en el Líbano.","لا يوجد نموذج تقديم أو تسجيل في هذه الصفحة. تُعرض بيانات المراكز والعروض فقط بعد مراجعة إدارة RAFIQ والموافقة عليها.":"Esta página no contiene formularios de solicitud ni de registro. Los datos de los centros y las ofertas solo se muestran después de la revisión y aprobación de la administración de RAFIQ.","ستُضاف المراكز المعتمدة إلى الدليل بحسب المنطقة عند اكتمال مراجعة بياناتها.":"Los centros aprobados se añadirán al directorio por zona una vez finalizada la revisión de sus datos.","تقييم الحالة والخطة العلاجية من اختصاص المعالج الفيزيائي والفريق الطبي المعالج. لا يقدم RAFIQ تشخيصًا أو خطة علاج.":"La evaluación del caso y el plan terapéutico corresponden al fisioterapeuta y al equipo médico tratante. RAFIQ no ofrece diagnósticos ni planes de tratamiento.","الأسئلة الشائعة حول دليل RAFIQ":"Preguntas frecuentes sobre el directorio RAFIQ","ما الخدمات التي يشملها الدليل؟":"¿Qué servicios incluye el directorio?","المختبرات الطبية، مراكز الأشعة والتصوير، مراكز العلاج الفيزيائي، ومراكز بيع وتأجير المعدات الطبية.":"Laboratorios médicos, centros de radiología y diagnóstico por imagen, centros de fisioterapia y centros de venta y alquiler de equipos médicos.","هل كل مركز أو عرض يظهر في المنصة معتمد؟":"¿Están aprobados todos los centros y ofertas que aparecen en la plataforma?","لا يُنشر أي مركز أو عرض أو خصم قبل مراجعة إدارة RAFIQ والموافقة عليه.":"No se publica ningún centro, oferta ni descuento antes de la revisión y aprobación de la administración de RAFIQ.","كيف أتأكد من قيمة الخصم؟":"¿Cómo puedo confirmar el importe del descuento?","تُعرض قيمة الخصم وشروطه بعد اعتمادها من الإدارة. لا تعتمد على أي قيمة غير منشورة رسميًا في دليل RAFIQ.":"El importe del descuento y sus condiciones se muestran después de la aprobación de la administración. No confíe en ningún importe que no esté publicado oficialmente en el directorio RAFIQ.","هل يدفع العميل إلى RAFIQ؟":"¿El cliente paga a RAFIQ?","لا. يدفع العميل إلى المركز مباشرة. RAFIQ لا تستلم أموال العملاء ولا تنفذ تحويلات مالية نيابة عنهم.":"No. El cliente paga directamente al centro. RAFIQ no recibe dinero de los clientes ni realiza transferencias en su nombre.","هل يمكن إصدار كود خصم؟":"¿Se puede emitir un código de descuento?","يصدر الكود بعد اعتماد الإدارة لقيمة الخصم وشروطه والمركز. الكود مخصص لاستخدام واحد ويُغلق بعد تأكيد تنفيذ الخدمة.":"El código se emite después de que la administración apruebe el centro, el importe del descuento y sus condiciones. Es válido para un solo uso y se cierra tras confirmar la prestación del servicio.","ما المناطق التي يغطيها الدليل؟":"¿Qué zonas cubre el directorio?","طرابلس، الضنية، زغرتا، الكورة، البترون، بيروت، وباقي لبنان تدريجيًا وفق المراكز المعتمدة.":"Trípoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut y, gradualmente, el resto del Líbano según los centros aprobados.","هل يقدم RAFIQ تشخيصًا أو وصفات طبية؟":"¿RAFIQ ofrece diagnósticos o recetas médicas?","لا. الدليل لا يشخّص ولا يصف دواء ولا يغيّر العلاج. في الحالات الطارئة يجب التواصل فورًا مع الإسعاف أو الفريق الطبي المعالج.":"No. El directorio no diagnostica, no prescribe medicamentos ni modifica tratamientos. En caso de emergencia, contacte inmediatamente con los servicios de emergencia o con el equipo médico tratante.","هل يستقبل الموقع طلبات تسجيل أو انتساب؟":"¿El sitio acepta solicitudes de registro o afiliación?","لا. أُزيلت نماذج التقديم والتسجيل العامة. تبقى خدمة CV وCover Letter مستقلة عن دليل المراكز.":"No. Se han eliminado los formularios públicos de solicitud y registro. El servicio de currículum y carta de presentación sigue siendo independiente del directorio de centros.","كيف تستخدم دليل RAFIQ؟":"¿Cómo se utiliza el directorio RAFIQ?","1. اختر نوع الخدمة":"1. Elija el tipo de servicio","مختبر طبي، أشعة وتصوير، علاج فيزيائي، بيع معدات طبية، أو تأجير معدات طبية.":"Laboratorio médico, radiología y diagnóstico por imagen, fisioterapia, venta de equipos médicos o alquiler de equipos médicos.","2. اختر المنطقة":"2. Elija la zona","تصفح طرابلس، الضنية، زغرتا، الكورة، البترون، بيروت، وباقي لبنان.":"Explore Trípoli, Dinniyeh, Zgharta, Koura, Batroun, Beirut y el resto del Líbano.","3. راجع المركز والعرض":"3. Revise el centro y la oferta","تعرض المنصة بيانات المراكز والعروض التي راجعتها إدارة RAFIQ واعتمدتها فقط.":"La plataforma muestra únicamente los datos de centros y ofertas revisados y aprobados por la administración de RAFIQ.","4. تواصل وادفع للمركز مباشرة":"4. Contacte y pague directamente al centro","يتواصل العميل مع المركز ويدفع له مباشرة. RAFIQ لا تستلم أموال العملاء ولا تنفذ التحويلات.":"El cliente contacta con el centro y le paga directamente. RAFIQ no recibe dinero de los clientes ni realiza transferencias."};
  Object.keys(spanishLegacy).forEach(function (source) { if (extraTranslations[source]) extraTranslations[source].es = spanishLegacy[source]; });

  var spanishLegacy = {"أي خصم أو كود استخدام يجب أن يكون معتمدًا من الإدارة. الكود مخصص لاستخدام واحد ويُغلق بعد تأكيد إتمام الخدمة من المركز.":"Cualquier descuento o código de uso debe estar aprobado por la administración. El código es válido para un solo uso y se cierra después de que el centro confirme la prestación del servicio.","لا يستقبل الموقع طلبات رعاية أو انتساب أو تسجيل مراكز. خدمة CV وCover Letter مستقلة عن دليل المراكز.":"El sitio no acepta solicitudes de atención, afiliación ni registro de centros. El servicio de currículum y carta de presentación es independiente del directorio.","افتح بوت RAFIQ":"Abrir el bot de RAFIQ","خدمة CV وCover Letter":"Servicio de currículum y carta de presentación","الرئيسية":"Inicio","المناطق":"Zonas","الأسئلة الشائعة":"Preguntas frecuentes","فئات الدليل":"Categorías del directorio","بوت RAFIQ":"Bot de RAFIQ","واتساب RAFIQ":"WhatsApp de RAFIQ","واتساب الإدارة":"WhatsApp de la administración","خدمات CV وCover Letters من RAFIQ":"Servicios de currículum y cartas de presentación de RAFIQ","إعداد مهني بالعربية والإنجليزية، بصيغتي PDF وWord، مع مراعاة قابلية القراءة بواسطة ATS.":"Preparación profesional en árabe e inglés, en formatos PDF y Word, con atención a la legibilidad para sistemas ATS.","الخدمات والأسعار":"Servicios y precios","الدفع المسبق عبر Whish Money فقط. لا ترسل ملفات CV أو مستندات شخصية قبل تأكيد الدفع من إدارة RAFIQ. لا تشارك كلمة مرور Whish أو رمز OTP.":"El pago se realiza por adelantado únicamente mediante Whish Money. No envíe currículums ni documentos personales antes de que la administración de RAFIQ confirme el pago. No comparta su contraseña de Whish ni códigos OTP.","يبدأ إعداد الملف بعد مراجعة الإدارة لتأكيد الدفع والاتفاق على الخدمة المطلوبة.":"La preparación del documento comienza después de que la administración revise y confirme el pago y el servicio solicitado.","التواصل مع إدارة RAFIQ لخدمة CV":"Contactar con la administración de RAFIQ para el servicio de currículum","دليل الخدمات":"Directorio de servicios","الدليل والخدمات":"Directorio y servicios","دليل استخدام RAFIQ لتصفح المراكز الطبية والعروض المعتمدة في لبنان.":"Guía para utilizar RAFIQ y consultar los centros médicos y ofertas aprobados en el Líbano.","دليل المراكز والخدمات الطبية | RAFIQ":"Directorio de centros y servicios médicos | RAFIQ","مناطق لبنان | RAFIQ":"Zonas del Líbano | RAFIQ","المختبرات الطبية | RAFIQ":"Laboratorios médicos | RAFIQ","الأشعة والتصوير الطبي | RAFIQ":"Radiología y diagnóstico por imagen | RAFIQ","مراكز العلاج الفيزيائي | RAFIQ":"Centros de fisioterapia | RAFIQ","المعدات الطبية | RAFIQ":"Equipos médicos | RAFIQ","الأسئلة الشائعة | RAFIQ":"Preguntas frecuentes | RAFIQ","دليل استخدام RAFIQ | رفيق":"Guía de uso de RAFIQ | Rafiq","خدمات CV وCover Letters | RAFIQ":"Servicios de currículum y cartas de presentación | RAFIQ","دليل المختبرات الطبية المعتمدة ضمن RAFIQ في لبنان.":"Directorio de laboratorios médicos aprobados por RAFIQ en el Líbano.","دليل مراكز الأشعة والتصوير الطبي المعتمدة ضمن RAFIQ في لبنان.":"Directorio de centros de radiología y diagnóstico por imagen aprobados por RAFIQ en el Líbano.","دليل مراكز العلاج الفيزيائي المعتمدة ضمن RAFIQ في لبنان.":"Directorio de centros de fisioterapia aprobados por RAFIQ en el Líbano.","دليل مراكز بيع وتأجير المعدات الطبية المعتمدة ضمن RAFIQ في لبنان.":"Directorio de centros de venta y alquiler de equipos médicos aprobados por RAFIQ en el Líbano.","🧪 المختبرات الطبية":"🧪 Laboratorios médicos","🩻 مراكز الأشعة والتصوير الطبي":"🩻 Centros de radiología y diagnóstico por imagen","🦿 مراكز العلاج الفيزيائي":"🦿 Centros de fisioterapia","🦽 المعدات الطبية":"🦽 Equipos médicos","📍 مناطق لبنان في RAFIQ":"📍 Zonas del Líbano en RAFIQ","تصفح المراكز الطبية بحسب المنطقة: المحافظة → القضاء → المنطقة / البلدة / المحلة.":"Explore los centros médicos por zona: gobernación → distrito → zona / localidad / barrio.","المصدر الإداري: بيانات لبنان الإدارية المحدثة، مع مراجعة قوائم البلديات الرسمية.":"Fuente administrativa: datos administrativos actualizados del Líbano, contrastados con las listas oficiales de municipios.","مهم:":"Importante:","القائمة تعرض التقسيم الإداري للبنان لتسهيل تصفح المناطق وربطها بالمراكز الطبية التي تعتمدها إدارة RAFIQ.":"La lista muestra la división administrativa del Líbano para facilitar la consulta de zonas y vincularlas con los centros médicos aprobados por la administración de RAFIQ.","جارٍ تحميل كامل مناطق لبنان…":"Cargando todas las zonas del Líbano…","تعذر تحميل المناطق. حاول تحديث الصفحة.":"No se pudieron cargar las zonas. Actualice la página.","دليل المراكز والخدمات":"Directorio de centros y servicios","معلومات الرعاية المنزلية":"Información sobre atención domiciliaria","مقدم الرعاية المنزلية":"Proveedor de atención domiciliaria","التمريض المنزلي":"Enfermería a domicilio","العلاج الفيزيائي المنزلي":"Fisioterapia a domicilio","التواصل اليدوي مع الإدارة":"Contacto directo con la administración","📄 خدمات CV وCover Letters من RAFIQ":"📄 Servicios de currículum y cartas de presentación de RAFIQ","محافظات وأقضية ومناطق وبلدات لبنان في منصة رفيق.":"Gobernaciones, distritos, zonas y localidades del Líbano en la plataforma Rafiq.","دليل RAFIQ للمراكز الطبية المعتمدة في لبنان: المختبرات، الأشعة والتصوير، العلاج الفيزيائي، وبيع وتأجير المعدات الطبية.":"Directorio RAFIQ de centros médicos aprobados en el Líbano: laboratorios, radiología y diagnóstico por imagen, fisioterapia y venta y alquiler de equipos médicos.","الأسئلة الشائعة حول دليل المراكز الطبية والخصومات المعتمدة في RAFIQ لبنان.":"Preguntas frecuentes sobre el directorio de centros médicos y descuentos aprobados de RAFIQ en el Líbano."};
  Object.keys(spanishLegacy).forEach(function (source) { if (extraTranslations[source]) extraTranslations[source].es = spanishLegacy[source]; });

  if (extraTranslations['واتساب الإدارة']) extraTranslations['واتساب الإدارة'].es = 'WhatsApp de la administración';

  if (extraTranslations['WhatsApp الإدارة']) extraTranslations['WhatsApp الإدارة'].es = 'WhatsApp de la administración';
  Object.assign(extraTranslations, {
  "مساعد رفيق الإرشادي": {
    "en": "RAFIQ guidance assistant",
    "fr": "Assistant d’orientation RAFIQ",
    "it": "Assistente informativo RAFIQ",
    "de": "RAFIQ-Orientierungsassistent",
    "es": "Asistente de orientación de RAFIQ"
  },
  "اسأل عن خدمات RAFIQ، دليل المراكز، خدمات CV وCover Letters، أو كيفية التواصل معنا.": {
    "en": "Ask about RAFIQ services, the centre directory, CV and cover-letter services, or how to contact us.",
    "fr": "Posez vos questions sur les services RAFIQ, l’annuaire des centres, les CV et lettres de motivation ou nos moyens de contact.",
    "it": "Chiedi informazioni sui servizi RAFIQ, sull’elenco dei centri, sui CV e sulle lettere di presentazione o su come contattarci.",
    "de": "Fragen Sie nach RAFIQ-Diensten, dem Zentrenverzeichnis, Lebensläufen und Anschreiben oder unseren Kontaktmöglichkeiten.",
    "es": "Pregunte por los servicios de RAFIQ, el directorio de centros, los currículums y las cartas de presentación o cómo contactarnos."
  },
  "مرحباً بك في رفيق. يمكنني إرشادك إلى صفحات الخدمات والمعلومات المتاحة. اختر موضوعاً أو اكتب سؤالك.": {
    "en": "Welcome to RAFIQ. I can guide you to available service and information pages. Choose a topic or type your question.",
    "fr": "Bienvenue chez RAFIQ. Je peux vous orienter vers les pages des services et des informations disponibles. Choisissez un sujet ou saisissez votre question.",
    "it": "Benvenuto su RAFIQ. Posso indirizzarti alle pagine dei servizi e delle informazioni disponibili. Scegli un argomento o scrivi la tua domanda.",
    "de": "Willkommen bei RAFIQ. Ich kann Sie zu verfügbaren Dienstleistungs- und Informationsseiten führen. Wählen Sie ein Thema oder geben Sie Ihre Frage ein.",
    "es": "Bienvenido a RAFIQ. Puedo orientarle a las páginas de servicios e información disponibles. Elija un tema o escriba su pregunta."
  },
  "فئات الدليل": {
    "en": "Directory categories",
    "fr": "Catégories de l’annuaire",
    "it": "Categorie dell’elenco",
    "de": "Verzeichniskategorien",
    "es": "Categorías del directorio"
  },
  "التوعية بسلامة الغذاء": {
    "en": "Food safety awareness",
    "fr": "Sensibilisation à la sécurité alimentaire",
    "it": "Consapevolezza della sicurezza alimentare",
    "de": "Bewusstsein für Lebensmittelsicherheit",
    "es": "Concienciación sobre seguridad alimentaria"
  },
  "مساعد سلامة الغذاء والحساسية": {
    "en": "Food safety and allergen assistant",
    "fr": "Assistant sécurité alimentaire et allergènes",
    "it": "Assistente per sicurezza alimentare e allergeni",
    "de": "Assistent für Lebensmittelsicherheit und Allergene",
    "es": "Asistente de seguridad alimentaria y alérgenos"
  },
  "هذه الأداة لا تفحص العبوات تلقائياً ولا تتحقق من الموردين، ولا تمنح شهادة بأن الطعام آمن. النتيجة تعتمد حصراً على المعلومات التي تدخلها. عند وجود حساسية شديدة أو شك في التلوث التبادلي، لا تعتمد على هذه المقارنة وحدها واطلب تأكيداً مباشراً من الجهة المسؤولة.": {
    "en": "This tool does not automatically inspect packages, verify suppliers, or certify food as safe. Results rely solely on the information you enter. For severe allergies or suspected cross-contact, do not rely on this comparison alone; obtain direct confirmation from the responsible provider.",
    "fr": "Cet outil n’inspecte pas automatiquement les emballages, ne vérifie pas les fournisseurs et ne certifie pas l’innocuité des aliments. Le résultat dépend uniquement des informations saisies. En cas d’allergie grave ou de contamination croisée suspectée, ne vous fiez pas uniquement à cette comparaison et demandez une confirmation directe au responsable.",
    "it": "Questo strumento non esamina automaticamente le confezioni, non verifica i fornitori e non certifica che un alimento sia sicuro. Il risultato dipende esclusivamente dalle informazioni inserite. In caso di allergia grave o sospetta contaminazione incrociata, non affidarti solo a questo confronto e chiedi conferma diretta al responsabile.",
    "de": "Dieses Tool prüft Verpackungen nicht automatisch, verifiziert keine Lieferanten und bescheinigt nicht, dass Lebensmittel sicher sind. Das Ergebnis basiert ausschließlich auf Ihren Angaben. Bei schweren Allergien oder Verdacht auf Kreuzkontakt verlassen Sie sich nicht allein auf diesen Vergleich und holen Sie eine direkte Bestätigung der verantwortlichen Stelle ein.",
    "es": "Esta herramienta no inspecciona automáticamente los envases, no verifica a los proveedores ni certifica que un alimento sea seguro. El resultado depende exclusivamente de la información introducida. Ante alergias graves o sospecha de contacto cruzado, no confíe solo en esta comparación y solicite confirmación directa al responsable."
  },
  "مقارنة مسببات الحساسية المعلنة": {
    "en": "Compare declared allergens",
    "fr": "Comparer les allergènes déclarés",
    "it": "Confronta gli allergeni dichiarati",
    "de": "Deklarierte Allergene vergleichen",
    "es": "Comparar alérgenos declarados"
  },
  "مراجعة استبدال مكوّن غذائي": {
    "en": "Review a food ingredient substitution",
    "fr": "Examiner le remplacement d’un ingrédient alimentaire",
    "it": "Esamina la sostituzione di un ingrediente alimentare",
    "de": "Austausch einer Lebensmittelzutat prüfen",
    "es": "Revisar la sustitución de un ingrediente alimentario"
  },
  "إعداد أسئلة للمطعم أو المورد": {
    "en": "Prepare questions for a restaurant or supplier",
    "fr": "Préparer des questions pour un restaurant ou un fournisseur",
    "it": "Prepara domande per un ristorante o fornitore",
    "de": "Fragen für ein Restaurant oder einen Lieferanten vorbereiten",
    "es": "Preparar preguntas para un restaurante o proveedor"
  },
  "قارن المعلومات المعلنة": {
    "en": "Compare declared information",
    "fr": "Comparer les informations déclarées",
    "it": "Confronta le informazioni dichiarate",
    "de": "Deklarierte Angaben vergleichen",
    "es": "Comparar la información declarada"
  },
  "راجع البديل": {
    "en": "Review the alternative",
    "fr": "Examiner l’alternative",
    "it": "Esamina l’alternativa",
    "de": "Alternative prüfen",
    "es": "Revisar la alternativa"
  },
  "أنشئ قائمة الأسئلة": {
    "en": "Create question list",
    "fr": "Créer la liste de questions",
    "it": "Crea elenco di domande",
    "de": "Fragenliste erstellen",
    "es": "Crear lista de preguntas"
  },
  "المكتبة الطبية والعلمية": {
    "en": "Medical and scientific library",
    "fr": "Bibliothèque médicale et scientifique",
    "it": "Biblioteca medica e scientifica",
    "de": "Medizinische und wissenschaftliche Bibliothek",
    "es": "Biblioteca médica y científica"
  },
  "هذه المكتبة للبحث والاطلاع فقط. لا تقدم تشخيصاً أو تفسيراً لنتائج التحاليل أو توصيات علاجية، ولا تعتمد المراكز أو الأسعار. لا تكتب أسماء المرضى أو أرقام الهواتف أو أي معلومات صحية أو شخصية يمكن أن تكشف هوية شخص.": {
    "en": "This library is for research and reference only. It does not provide diagnoses, interpret test results, recommend treatment, or approve centres or prices. Do not enter patient names, phone numbers, or health or personal information that could identify anyone.",
    "fr": "Cette bibliothèque est réservée à la recherche et à la consultation. Elle ne fournit aucun diagnostic, n’interprète pas les résultats d’analyses, ne recommande pas de traitement et n’approuve ni les centres ni les prix. Ne saisissez aucun nom de patient, numéro de téléphone ou renseignement médical ou personnel permettant d’identifier une personne.",
    "it": "Questa biblioteca è destinata esclusivamente alla ricerca e alla consultazione. Non fornisce diagnosi, non interpreta risultati di analisi, non raccomanda trattamenti e non approva centri o prezzi. Non inserire nomi di pazienti, numeri di telefono o informazioni sanitarie o personali che possano identificare qualcuno.",
    "de": "Diese Bibliothek dient ausschließlich der Recherche und Information. Sie stellt keine Diagnosen, interpretiert keine Untersuchungsergebnisse, empfiehlt keine Behandlungen und genehmigt weder Zentren noch Preise. Geben Sie keine Patientennamen, Telefonnummern oder Gesundheits- bzw. persönlichen Daten ein, durch die eine Person identifiziert werden könnte.",
    "es": "Esta biblioteca es solo para investigación y consulta. No ofrece diagnósticos, interpreta resultados de pruebas, recomienda tratamientos ni aprueba centros o precios. No introduzca nombres de pacientes, números de teléfono ni información médica o personal que pueda identificar a alguien."
  },
  "تنبيه مهم:": {
    "en": "Important notice:",
    "fr": "Avertissement important :",
    "it": "Avviso importante:",
    "de": "Wichtiger Hinweis:",
    "es": "Aviso importante:"
  },
  "فحص المكونات والملصق": {
    "en": "Ingredient and label check",
    "fr": "Vérification des ingrédients et de l’étiquette",
    "it": "Controllo di ingredienti ed etichetta",
    "de": "Prüfung von Zutaten und Etikett",
    "es": "Revisión de ingredientes y etiqueta"
  },
  "مقارنة بديل غذائي": {
    "en": "Food substitute comparison",
    "fr": "Comparaison d’un substitut alimentaire",
    "it": "Confronto di un alimento sostitutivo",
    "de": "Vergleich eines Lebensmittelersatzes",
    "es": "Comparación de un sustituto alimentario"
  },
  "أسئلة المطاعم والموردين": {
    "en": "Questions for restaurants and suppliers",
    "fr": "Questions pour les restaurants et fournisseurs",
    "it": "Domande per ristoranti e fornitori",
    "de": "Fragen an Restaurants und Lieferanten",
    "es": "Preguntas para restaurantes y proveedores"
  },
  "مسببات الحساسية المذكورة على الملصق (افصل بينها بفواصل)": {
    "en": "Allergens listed on the label (separate with commas)",
    "fr": "Allergènes indiqués sur l’étiquette (séparez-les par des virgules)",
    "it": "Allergeni indicati sull’etichetta (separarli con virgole)",
    "de": "Auf dem Etikett angegebene Allergene (durch Kommas trennen)",
    "es": "Alérgenos indicados en la etiqueta (sepárelos con comas)"
  },
  "قائمة المكونات كما تظهر على العبوة": {
    "en": "Ingredient list exactly as shown on the package",
    "fr": "Liste des ingrédients telle qu’elle apparaît sur l’emballage",
    "it": "Elenco degli ingredienti come riportato sulla confezione",
    "de": "Zutatenliste wie auf der Verpackung angegeben",
    "es": "Lista de ingredientes tal como aparece en el envase"
  }
});

  Object.assign(extraTranslations, {
    "بوابة المؤسسة المعتمدة | RAFIQ": {en:"Approved institution portal | RAFIQ",fr:"Portail de l’établissement agréé | RAFIQ",it:"Portale dell’istituzione approvata | RAFIQ",de:"Portal der zugelassenen Einrichtung | RAFIQ",es:"Portal de la institución aprobada | RAFIQ"},
    "بوابة المؤسسة المتعاقدة": {en:"Contracted institution portal",fr:"Portail de l’établissement partenaire",it:"Portale dell’istituzione convenzionata",de:"Portal der Vertragseinrichtung",es:"Portal de la institución contratada"},
    "سجّل الدخول بحساب المؤسسة المعتمد. لا يمكن لحساب مؤسسة الاطلاع على بيانات مؤسسة أخرى.": {en:"Sign in with the approved institution account. An institution account cannot view another institution’s data.",fr:"Connectez-vous avec le compte de l’établissement agréé. Un établissement ne peut pas consulter les données d’un autre établissement.",it:"Accedi con l’account dell’istituzione approvata. Un’istituzione non può visualizzare i dati di un’altra istituzione.",de:"Melden Sie sich mit dem genehmigten Einrichtungskonto an. Ein Einrichtungskonto kann nicht auf Daten einer anderen Einrichtung zugreifen.",es:"Inicie sesión con la cuenta de la institución aprobada. Una institución no puede ver los datos de otra."},
    "البريد الإلكتروني": {en:"Email address",fr:"Adresse e-mail",it:"Indirizzo email",de:"E-Mail-Adresse",es:"Correo electrónico"},
    "كلمة المرور": {en:"Password",fr:"Mot de passe",it:"Password",de:"Passwort",es:"Contraseña"},
    "دخول": {en:"Sign in",fr:"Se connecter",it:"Accedi",de:"Anmelden",es:"Iniciar sesión"},
    "دخول مدير RAFIQ والإشراف عبر Google": {en:"RAFIQ manager and supervisor sign-in via Google",fr:"Connexion du responsable RAFIQ et de la supervision via Google",it:"Accesso del responsabile RAFIQ e supervisione tramite Google",de:"Anmeldung der RAFIQ-Verwaltung und Aufsicht über Google",es:"Acceso de administración y supervisión de RAFIQ mediante Google"},
    "بوابة المدير الرئيسية": {en:"Main manager portal",fr:"Portail principal de gestion",it:"Portale principale di gestione",de:"Hauptportal der Verwaltung",es:"Portal principal de administración"},
    "إنشاء كلمة مرور (8 أحرف على الأقل)": {en:"Create a password (at least 8 characters)",fr:"Créer un mot de passe (8 caractères minimum)",it:"Crea una password (almeno 8 caratteri)",de:"Passwort erstellen (mindestens 8 Zeichen)",es:"Crear una contraseña (al menos 8 caracteres)"},
    "تحديث البيانات": {en:"Update details",fr:"Mettre à jour les informations",it:"Aggiorna i dati",de:"Daten aktualisieren",es:"Actualizar datos"},
    "خروج المدير": {en:"Manager sign out",fr:"Déconnexion du responsable",it:"Esci dall’account responsabile",de:"Abmeldung der Verwaltung",es:"Cerrar sesión de administración"},
    "المركز": {en:"Centre",fr:"Centre",it:"Centro",de:"Zentrum",es:"Centro"},
    "الاختصاص والمنطقة": {en:"Specialty and area",fr:"Spécialité et région",it:"Specialità e zona",de:"Fachgebiet und Region",es:"Especialidad y zona"},
    "إدارة المؤسسات والخصومات | RAFIQ": {en:"Institution and discount management | RAFIQ",fr:"Gestion des établissements et réductions | RAFIQ",it:"Gestione istituzioni e sconti | RAFIQ",de:"Einrichtungs- und Rabattverwaltung | RAFIQ",es:"Gestión de instituciones y descuentos | RAFIQ"},
    "لوحة إدارة المؤسسات والخصومات": {en:"Institution and discount management dashboard",fr:"Tableau de gestion des établissements et réductions",it:"Pannello di gestione di istituzioni e sconti",de:"Dashboard zur Verwaltung von Einrichtungen und Rabatten",es:"Panel de gestión de instituciones y descuentos"},
    "دخول مخصص لحساب المدير النشط فقط.": {en:"Access is restricted to the active manager account only.",fr:"L’accès est réservé exclusivement au compte du responsable actif.",it:"L’accesso è riservato esclusivamente all’account del responsabile attivo.",de:"Der Zugriff ist ausschließlich dem aktiven Verwaltungskonto vorbehalten.",es:"El acceso está reservado únicamente a la cuenta activa de administración."},
    "الدخول عبر حساب Google المصرّح به فقط. فعّل التحقق بخطوتين في إعدادات Google؛ لا تستطيع RAFIQ التحقق من حالته عبر OAuth.": {en:"Sign in only with the authorized Google account. Enable two-step verification in Google settings; RAFIQ cannot verify its status through OAuth.",fr:"Connectez-vous uniquement avec le compte Google autorisé. Activez la validation en deux étapes dans les paramètres Google ; RAFIQ ne peut pas vérifier son état via OAuth.",it:"Accedi solo con l’account Google autorizzato. Attiva la verifica in due passaggi nelle impostazioni Google; RAFIQ non può verificarne lo stato tramite OAuth.",de:"Melden Sie sich nur mit dem autorisierten Google-Konto an. Aktivieren Sie die Bestätigung in zwei Schritten in den Google-Einstellungen; RAFIQ kann deren Status nicht über OAuth überprüfen.",es:"Inicie sesión solo con la cuenta de Google autorizada. Active la verificación en dos pasos en Google; RAFIQ no puede comprobar su estado mediante OAuth."},
    "العودة إلى لوحة RAFIQ": {en:"Return to RAFIQ dashboard",fr:"Retour au tableau de bord RAFIQ",it:"Torna alla dashboard RAFIQ",de:"Zurück zum RAFIQ-Dashboard",es:"Volver al panel de RAFIQ"},
    "إدارة المؤسسات المتعاقدة": {en:"Manage contracted institutions",fr:"Gérer les établissements partenaires",it:"Gestisci le istituzioni convenzionate",de:"Vertragseinrichtungen verwalten",es:"Gestionar instituciones contratadas"},
    "إدارة الإعلانات والاتفاقات والأكواد والإحالات والتسويات الأسبوعية.": {en:"Manage listings, agreements, codes, referrals, and weekly settlements.",fr:"Gérer les annonces, accords, codes, recommandations et règlements hebdomadaires.",it:"Gestisci annunci, accordi, codici, referral e rendicontazioni settimanali.",de:"Einträge, Vereinbarungen, Codes, Empfehlungen und wöchentliche Abrechnungen verwalten.",es:"Gestionar anuncios, acuerdos, códigos, referencias y liquidaciones semanales."},
    "إضافة مؤسسة أو مركز": {en:"Add an institution or centre",fr:"Ajouter un établissement ou un centre",it:"Aggiungi un’istituzione o un centro",de:"Einrichtung oder Zentrum hinzufügen",es:"Añadir una institución o centro"},
    "اسم المؤسسة": {en:"Institution name",fr:"Nom de l’établissement",it:"Nome dell’istituzione",de:"Name der Einrichtung",es:"Nombre de la institución"},
    "الفئة": {en:"Category",fr:"Catégorie",it:"Categoria",de:"Kategorie",es:"Categoría"},
    "مختبرات": {en:"Laboratories",fr:"Laboratoires",it:"Laboratori",de:"Labore",es:"Laboratorios"},
    "مراكز الأشعة والتصوير الطبي | RAFIQ رفيق": {en:"Radiology and medical imaging centres | RAFIQ",fr:"Centres de radiologie et d’imagerie médicale | RAFIQ",it:"Centri di radiologia e diagnostica per immagini | RAFIQ",de:"Radiologie- und medizinische Bildgebungszentren | RAFIQ",es:"Centros de radiología e imagen médica | RAFIQ"},
    "مراكز العلاج الفيزيائي والتأهيل | RAFIQ رفيق": {en:"Physiotherapy and rehabilitation centres | RAFIQ",fr:"Centres de physiothérapie et de réadaptation | RAFIQ",it:"Centri di fisioterapia e riabilitazione | RAFIQ",de:"Physiotherapie- und Rehabilitationszentren | RAFIQ",es:"Centros de fisioterapia y rehabilitación | RAFIQ"},
    "بيع وتأجير المعدات الطبية | RAFIQ رفيق": {en:"Medical equipment sales and rentals | RAFIQ",fr:"Vente et location de matériel médical | RAFIQ",it:"Vendita e noleggio di attrezzature mediche | RAFIQ",de:"Verkauf und Vermietung medizinischer Geräte | RAFIQ",es:"Venta y alquiler de equipos médicos | RAFIQ"},
    "RAFIQ | رفيق — نصل بالحب والأمان لرعاية العائلة": {en:"RAFIQ | A trusted companion for family care",fr:"RAFIQ | Un compagnon de confiance pour les soins de la famille",it:"RAFIQ | Un compagno affidabile per la cura della famiglia",de:"RAFIQ | Ein verlässlicher Begleiter für die Familienversorgung",es:"RAFIQ | Un aliado de confianza para el cuidado familiar"},
    "© RAFIQ | رفيق · المعلومات والإعلانات تخضع لمراجعة الإدارة": {en:"© RAFIQ | Information and listings are subject to management review",fr:"© RAFIQ | Les informations et annonces sont soumises à l’examen de la direction",it:"© RAFIQ | Informazioni e annunci sono soggetti alla revisione della direzione",de:"© RAFIQ | Informationen und Einträge unterliegen der Prüfung durch die Verwaltung",es:"© RAFIQ | La información y los anuncios están sujetos a revisión administrativa"},
    "لوحة مدير RAFIQ": {en:"RAFIQ Manager Dashboard",fr:"Tableau de bord du responsable RAFIQ",it:"Dashboard del responsabile RAFIQ",de:"RAFIQ-Verwaltungsdashboard",es:"Panel del administrador de RAFIQ"},
    "🔐 دخول المدير": {en:"🔐 Manager sign-in",fr:"🔐 Connexion du responsable",it:"🔐 Accesso del responsabile",de:"🔐 Anmeldung der Verwaltung",es:"🔐 Acceso del administrador"},
    "إدارة RAFIQ: طلبات التعاقد، دليل المراكز، وطلبات CV وCover Letter": {en:"RAFIQ management: partnership applications, centre directory, and CV and cover letter requests",fr:"Gestion de RAFIQ : demandes de partenariat, annuaire des centres et demandes de CV et de lettres de motivation",it:"Gestione RAFIQ: richieste di collaborazione, elenco dei centri e richieste di CV e lettere di presentazione",de:"RAFIQ-Verwaltung: Kooperationsanträge, Einrichtungsverzeichnis sowie Anfragen zu Lebensläufen und Anschreiben",es:"Gestión de RAFIQ: solicitudes de colaboración, directorio de centros y solicitudes de currículums y cartas de presentación"},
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
    var targetLang = lang || current;
    var direct = extraTranslations[normalized];
    if (direct && direct[targetLang]) return direct[targetLang];
    var key = sourceToKey[normalized];
    if (key) return translate(key, targetLang);

    // Translate known phrases inside dynamic notices that also contain
    // names, counts, dates, or other runtime values.
    var partial = normalized;
    var changed = false;
    Object.keys(extraTranslations).sort(function (a, b) { return b.length - a.length; }).forEach(function (source) {
      if (source.length < 5 || partial.indexOf(source) === -1) return;
      var translated = extraTranslations[source] && extraTranslations[source][targetLang];
      if (translated) {
        partial = partial.split(source).join(translated);
        changed = true;
      }
    });
    var countMatch = normalized.match(/^(\d+)\s*طلب قيد المتابعة من أصل\s*(\d+)$/);
    if (countMatch) {
      var countLabels = {
        en: countMatch[1] + ' applications under review out of ' + countMatch[2],
        fr: countMatch[1] + ' demandes en cours sur ' + countMatch[2],
        it: countMatch[1] + ' richieste in esame su ' + countMatch[2],
        de: countMatch[1] + ' Anträge in Bearbeitung von ' + countMatch[2],
        es: countMatch[1] + ' solicitudes en revisión de ' + countMatch[2]
      };
      if (countLabels[targetLang]) return countLabels[targetLang];
    }
    return changed ? partial : null;
  }

  function translateLegacyPage(lang) {
    rebuildSourceIndex();
    var changed = 0;
    var root = document.body;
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
        lastTranslatedTextNodes.set(node, raw);
        continue;
      }
      var translated = lang === DEFAULT ? raw : (translateSource(raw, lang) || raw);
      if (translated) {
        var leading = raw.match(/^\s*/)?.[0] || '';
        var trailing = raw.match(/\s*$/)?.[0] || '';
        var next = leading + translated + trailing;
        if (node.nodeValue !== next) { node.nodeValue = next; changed++; }
        lastTranslatedTextNodes.set(node, next);
      }
    }
    return changed;
  }

  function translateAttributes(lang) {
    var changed = 0;
    var attrs = ['title','alt','aria-label','content','placeholder'];
    var els = document.querySelectorAll('[title],[alt],[aria-label],[placeholder],meta[name="description"],meta[property^="og:"]');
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
      if (val !== null && val !== '') { if (el.textContent !== val) el.textContent = val; filled++; }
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
      if (p && ph[j].getAttribute('placeholder') !== p) ph[j].setAttribute('placeholder', p);
    }

    // aria-labels
    var al = document.querySelectorAll('[data-i18n-aria]');
    for (var k = 0; k < al.length; k++) {
      var a = translate(al[k].getAttribute('data-i18n-aria'), code);
      if (a && al[k].getAttribute('aria-label') !== a) al[k].setAttribute('aria-label', a);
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
      b.disabled = true;
      b.setAttribute('aria-disabled', 'true');
      b.addEventListener('click', function () {
        if (!ready || !hasCompleteBundle(L.code)) return;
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
    btn.setAttribute('aria-busy', String(!ready));
    var lbl = btn.querySelector('.lbl');
    // the button label is always in its own language, so it is never lost
    lbl.textContent = m.label;
    Array.prototype.forEach.call(menu.querySelectorAll('button'), function (b) {
      var L = langMeta(b.dataset.lang);
      b.querySelector('.nm').textContent = L.label;
      b.disabled = !ready || !hasCompleteBundle(b.dataset.lang);
      b.setAttribute('aria-disabled', String(b.disabled));
      b.setAttribute('aria-current', String(b.dataset.lang === code));
      b.querySelector('.tick').style.visibility = b.dataset.lang === code ? 'visible' : 'hidden';
    });
    var unavailable = LANGS.filter(function (item) { return failedBundles[item.code] || !hasCompleteBundle(item.code); }).map(function (item) { return item.label; });
    var nt = translate('lang.note', code);
    if (!ready) note.textContent = 'Loading language resources…';
    else if (unavailable.length) note.textContent = 'Unavailable language resources: ' + unavailable.join(', ');
    else if (nt !== null) note.textContent = nt;
  }

  function setLanguage(code) {
    var run = function () {
      var r = apply(code);
      var w = document.querySelector('.ra-lang');
      if (w) paintButton(w.querySelector('.ra-lang-btn'), w.querySelector('.ra-lang-menu'),
                         w.querySelector('.note'), code);
      return r;
    };
    if (ready && hasCompleteBundle(code)) return run();
    return loadScript(code).then(function (bundle) {
      if (!bundle || !hasCompleteBundle(code)) throw new Error('Language resources are incomplete: ' + code);
      return run();
    });
  }

  function installLiveTranslationObserver() {
    if (observerInstalled || !document.body || !window.MutationObserver) return;
    observerInstalled = true;
    var queued = false;
    new MutationObserver(function (records) {
      var hasRelevantMutation = false;
      records.forEach(function (record) {
        if (record.type === 'childList' && record.addedNodes && record.addedNodes.length) {
          hasRelevantMutation = true;
          return;
        }
        if (record.type === 'characterData' && record.target) {
          if (originalTextNodes.has(record.target)) {
            var last = lastTranslatedTextNodes.get(record.target);
            if (record.target.nodeValue !== last) {
              // The page updated a previously translated text node. Treat
              // its new value as the fresh source before translating again.
              originalTextNodes.set(record.target, record.target.nodeValue);
              hasRelevantMutation = true;
            }
          } else {
            // Some widgets update an existing text node in place instead of
            // inserting a new node. Those updates must also be translated.
            hasRelevantMutation = true;
          }
        }
      });
      if (!hasRelevantMutation || queued) return;
      queued = true;
      Promise.resolve().then(function () {
        queued = false;
        apply(current, { silent: true });
      });
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
    document.addEventListener('rafiq:i18n:refresh', function () {
      apply(current, { silent: true });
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
    if (startPromise) return startPromise;
    startPromise = Promise.all(LANGS.map(function (item) { return loadScript(item.code); })).then(function () {
      bundleExpectedKeys = bundleCounts[DEFAULT] || 0;
      LANGS.forEach(function (item) {
        if (!hasCompleteBundle(item.code)) failedBundles[item.code] = true;
      });
      ready = true;
      var r = setLanguage(hasCompleteBundle(want) ? want : DEFAULT);
      var bar = document.querySelector('.ra-lang');
      if (bar) paintButton(bar.querySelector('.ra-lang-btn'), bar.querySelector('.ra-lang-menu'), bar.querySelector('.note'), current);
      installLiveTranslationObserver();
      r.auto = auto;
      r.detected = detected;
      r.failedLanguages = LANGS.filter(function (item) { return !hasCompleteBundle(item.code); }).map(function (item) { return item.code; });
      return r;
    });
    return startPromise;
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
    get ready() { return ready; },
    get coverage() { return { expected: bundleExpectedKeys, loaded: bundleCounts }; },
    get detected() { return detected; },
    version: '4'
  };
})();

if (typeof globalThis !== 'undefined') globalThis.RAFIQ_I18N = RAFIQ_I18N;

/* Start automatically on every RAFIQ page. All locale bundles are preloaded
   before the selector is enabled, so a language tap never waits for a network request. */
(function () {
  function boot() {
    try { RAFIQ_I18N.start().catch(function (e) { console.error('RAFIQ i18n boot failed', e); }); }
    catch (e) { console.error('RAFIQ i18n boot failed', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
if (typeof module !== 'undefined' && module.exports) module.exports = RAFIQ_I18N;