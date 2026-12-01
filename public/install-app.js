/* RAFIQ | رفيق — localized direct PWA installer */
(function () {
  "use strict";
  if (window.__RAFIQ_INSTALL_CONTROLLER_V93__) return;
  window.__RAFIQ_INSTALL_CONTROLLER_V93__ = true;

  var deferredPrompt = null;
  var activeHintKey = null;
  var installedMedia = window.matchMedia("(display-mode: standalone)");
  var isIos = /iPad|iPhone|iPod/.test(navigator.userAgent || "") ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  var fallbackText = {
    "reason.ios": {
      ar: "على iPhone/iPad: اضغط مشاركة ⬆︎ ثم «إضافة إلى الشاشة الرئيسية» ثم «إضافة».",
      en: "On iPhone/iPad: tap Share ⬆︎, then “Add to Home Screen”, then “Add”.",
      fr: "Sur iPhone/iPad : touchez Partager ⬆︎, puis « Sur l’écran d’accueil », puis « Ajouter ».",
      it: "Su iPhone/iPad: tocca Condividi ⬆︎, poi «Aggiungi alla schermata Home», quindi «Aggiungi».",
      de: "Auf iPhone/iPad: Tippen Sie auf „Teilen“ ⬆︎, dann „Zum Home-Bildschirm“, dann „Hinzufügen“."
    },
    "reason.noPrompt": {
      ar: "افتح قائمة المتصفح ⋮ ← «تثبيت التطبيق». إن لم يظهر الخيار، أعد فتح الموقع من الرابط المباشر.",
      en: "Open the browser menu ⋮ and choose “Install app”. If unavailable, reopen the site from its direct link.",
      fr: "Ouvrez le menu du navigateur ⋮ et choisissez « Installer l’application ». Si l’option manque, rouvrez le site via son lien direct.",
      it: "Apri il menu del browser ⋮ e scegli «Installa app». Se l’opzione non compare, riapri il sito dal link diretto.",
      de: "Öffnen Sie das Browsermenü ⋮ und wählen Sie „App installieren“. Falls die Option fehlt, öffnen Sie die Seite erneut über den direkten Link."
    },
    "install.ready": {
      ar: "التطبيق جاهز للتثبيت. اضغط «تثبيت منصة رفيق» لإضافته مباشرة إلى جهازك.",
      en: "RAFIQ is ready to install. Select “Install RAFIQ” to add it to your device.",
      fr: "RAFIQ est prêt à être installé. Sélectionnez « Installer RAFIQ » pour l’ajouter à votre appareil.",
      it: "RAFIQ è pronto per l’installazione. Seleziona «Installa RAFIQ» per aggiungerlo al dispositivo.",
      de: "RAFIQ ist bereit zur Installation. Wählen Sie „RAFIQ installieren“, um die App hinzuzufügen."
    }
  };

  var apkLabels = {
    ar: "📦 تنزيل RAFIQ APK",
    en: "📦 Download RAFIQ APK",
    fr: "📦 Télécharger RAFIQ APK",
    it: "📦 Scarica RAFIQ APK",
    de: "📦 RAFIQ APK herunterladen"
  };

  function currentLanguage() {
    var raw = "";
    try {
      raw = (window.RAFIQ_I18N && window.RAFIQ_I18N.current) ||
        localStorage.getItem("rafiq.lang") ||
        document.documentElement.lang ||
        navigator.language ||
        "ar";
    } catch (_) {
      raw = document.documentElement.lang || navigator.language || "ar";
    }
    var code = String(raw).toLowerCase().replace(/_/g, "-").split("-")[0];
    return Object.prototype.hasOwnProperty.call(apkLabels, code) ? code : "ar";
  }

  function translate(key) {
    var code = currentLanguage();
    try {
      var translated = window.RAFIQ_I18N && window.RAFIQ_I18N.translate(key, code);
      if (translated) return translated;
    } catch (_) {}
    return fallbackText[key] && fallbackText[key][code] || fallbackText[key] && fallbackText[key].ar || "";
  }

  function installed() {
    try {
      return installedMedia.matches || navigator.standalone === true ||
        window.matchMedia("(display-mode: fullscreen)").matches;
    } catch (_) {
      return false;
    }
  }

  function buttons() {
    return document.querySelectorAll("[data-rafiq-install],#installApp");
  }

  function hints() {
    return document.querySelectorAll("[data-rafiq-install-hint],#installHint");
  }

  function hide() {
    activeHintKey = null;
    buttons().forEach(function (button) { button.hidden = true; });
    hints().forEach(function (hint) { hint.hidden = true; });
    document.querySelectorAll("[data-rafiq-apk]").forEach(function (link) { link.hidden = true; });
  }

  function ensureHint() {
    var hint = document.querySelector("[data-rafiq-install-hint],#installHint");
    if (hint) return hint;
    hint = document.createElement("div");
    hint.id = "installHint";
    hint.setAttribute("role", "status");
    hint.setAttribute("aria-live", "polite");
    hint.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:100001;width:min(92vw,560px);padding:12px 15px;background:#17372d;color:#fff;border-radius:14px;box-shadow:0 10px 28px rgba(0,0,0,.22);text-align:center;font:700 14px/1.7 Arial,Tahoma,sans-serif";
    document.body.appendChild(hint);
    return hint;
  }

  function showHint(key) {
    if (installed()) { hide(); return; }
    activeHintKey = key;
    var direction = document.documentElement.dir || "rtl";
    var value = translate(key);
    var hint = ensureHint();
    hint.textContent = value;
    hint.dir = direction;
    hint.style.direction = direction;
    hint.hidden = false;
    hints().forEach(function (node) {
      node.textContent = value;
      node.dir = direction;
      node.style.direction = direction;
      node.hidden = false;
    });
  }

  function showInstallButton() {
    if (installed()) { hide(); return; }
    buttons().forEach(function (button) { button.hidden = false; });
  }

  function iosInstructions() {
    showInstallButton();
    showHint("reason.ios");
  }

  async function apkFallback() {
    var candidates = ["/rafig.apk", "/downloads/rafig.apk"];
    for (var i = 0; i < candidates.length; i++) {
      try {
        var response = await fetch(candidates[i], { method: "HEAD", cache: "no-store" });
        if (!response.ok) continue;
        var links = document.querySelectorAll("[data-rafiq-apk]");
        if (!links.length) {
          var link = document.createElement("a");
          link.href = candidates[i];
          link.download = "RAFIQ.apk";
          link.textContent = apkLabels[currentLanguage()];
          link.setAttribute("data-rafiq-apk", "");
          link.style.cssText = "display:inline-flex;align-items:center;justify-content:center;margin:6px;padding:10px 15px;border-radius:12px;background:#edf6f2;color:#087f58;font-weight:900;text-decoration:none";
          (document.querySelector("[data-rafiq-install-container]") || document.body).appendChild(link);
        } else {
          links.forEach(function (link) {
            link.href = candidates[i];
            link.textContent = apkLabels[currentLanguage()];
            link.hidden = false;
          });
        }
        return true;
      } catch (_) {}
    }
    return false;
  }

  async function install() {
    if (installed()) { hide(); return; }
    if (deferredPrompt) {
      var prompt = deferredPrompt;
      deferredPrompt = null;
      try {
        await prompt.prompt();
        var choice = await prompt.userChoice;
        if (choice && choice.outcome === "accepted") { hide(); return; }
      } catch (_) {}
      await apkFallback();
      return;
    }
    if (isIos) { iosInstructions(); return; }
    var apk = await apkFallback();
    if (!apk) showHint("reason.noPrompt");
  }

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredPrompt = event;
    showInstallButton();
    showHint("install.ready");
  }, { passive: false });

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    hide();
    window.dispatchEvent(new CustomEvent("rafig:pwa-installed"));
  });

  document.addEventListener("rafiq:i18n", function () {
    if (activeHintKey) showHint(activeHintKey);
    document.querySelectorAll("[data-rafiq-apk]").forEach(function (link) {
      link.textContent = apkLabels[currentLanguage()];
    });
  });

  try {
    installedMedia.addEventListener("change", function () {
      if (installed()) hide();
    });
  } catch (_) {}

  function bind() {
    buttons().forEach(function (button) {
      if (button.__rafigBound) return;
      button.__rafigBound = true;
      button.addEventListener("click", function (event) {
        event.preventDefault();
        install();
      });
    });
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js?v=93", {
      scope: "/",
      updateViaCache: "none"
    }).then(function (registration) {
      if (registration && registration.update) registration.update();
    }).catch(function (error) {
      console.warn("[RAFIQ PWA] Service Worker registration failed", error);
    });
  }

  function boot() {
    bind();
    if (installed()) { hide(); return; }
    if (isIos) { iosInstructions(); return; }
    buttons().forEach(function (button) { button.hidden = true; });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  window.RAFIQ_INSTALL = {
    install: install,
    show: showInstallButton,
    hide: hide,
    isInstalled: installed,
    canPrompt: function () { return !!deferredPrompt; }
  };
})();
