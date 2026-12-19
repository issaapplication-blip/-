/* RAFIQ | رفيق — reliable PWA install controller */
(function () {
  "use strict";
  if (window.__RAFIQ_INSTALL_CONTROLLER_V103__) return;
  window.__RAFIQ_INSTALL_CONTROLLER_V103__ = true;

  var deferredPrompt = null;
  var installBusy = false;
  var installedMedia = window.matchMedia ? window.matchMedia("(display-mode: standalone)") : { matches: false };
  var isIos = /iPad|iPhone|iPod/.test(navigator.userAgent || "") ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(navigator.userAgent || "");
  var isChromium = /Chrome|CriOS|Edg\//i.test(navigator.userAgent || "");

  function log() {
    try { console.info.apply(console, ["[RAFIQ_INSTALL]"].concat([].slice.call(arguments))); } catch (_) {}
  }
  function installed() {
    try {
      return !!(installedMedia.matches || navigator.standalone === true ||
        (window.matchMedia && window.matchMedia("(display-mode: fullscreen)").matches));
    } catch (_) { return false; }
  }
  function installButtons() {
    return document.querySelectorAll("[data-rafiq-install], #installApp, .admin-install-btn");
  }
  function hintNode() {
    var node = document.querySelector("[data-rafiq-install-hint], #installHint");
    if (node) return node;
    node = document.createElement("div");
    node.id = "installHint";
    node.setAttribute("role", "status");
    node.setAttribute("aria-live", "polite");
    node.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483000;width:min(92vw,560px);padding:14px 16px;background:#17372d;color:#fff;border:2px solid #b88a22;border-radius:14px;box-shadow:0 10px 28px rgba(0,0,0,.28);text-align:center;font:700 15px/1.8 Arial,Tahoma,sans-serif;direction:rtl;display:block";
    document.body.appendChild(node);
    return node;
  }
  var lastHintMessage = "";
  function localizedHint(message) {
    var i18n = window.RAFIQ_I18N;
    if (i18n && i18n.current && i18n.current !== "ar" && typeof i18n.translate === "function") {
      return i18n.translate(message, i18n.current) || message;
    }
    return message;
  }
  function showHint(message) {
    if (installed()) return;
    lastHintMessage = message;
    var node = hintNode();
    node.textContent = localizedHint(message);
    node.hidden = false;
    node.style.display = "block";
    log("hint:", node.textContent);
  }
  document.addEventListener("rafiq:i18n", function () {
    if (lastHintMessage && !installed()) showHint(lastHintMessage);
  });
  function hideInstallUI() {
    installButtons().forEach(function (button) { button.hidden = true; });
    document.querySelectorAll("[data-rafiq-install-hint], #installHint").forEach(function (node) {
      node.hidden = true;
    });
  }
  function showInstallButtons() {
    if (installed()) { hideInstallUI(); return; }
    installButtons().forEach(function (button) { button.hidden = false; });
  }
  function isEmbeddedAndroidBrowser() {
    var ua = String(navigator.userAgent || "").toLowerCase();
    var embedded = ua.indexOf("; wv)") !== -1 ||
      ua.indexOf(" wv") !== -1 ||
      ua.indexOf("webview") !== -1 ||
      ua.indexOf("version/4.0") !== -1;
    var chromiumBrowser = ua.indexOf("chrome/") !== -1 || ua.indexOf("crios/") !== -1;
    return isAndroid && (embedded || !chromiumBrowser);
  }
  function openAdminInChrome() {
    if (!isAndroid || !isEmbeddedAndroidBrowser()) return false;
    var current = new URL(window.location.href);
    var fallback = current.href;
    var intent = "intent://" + current.host + current.pathname + current.search + current.hash +
      "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" +
      encodeURIComponent(fallback) + ";end";
    showHint("جارٍ فتح لوحة المدير في Google Chrome. بعد فتحها، اضغط ⋮ ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».");
    log("launching Chrome intent for embedded Android browser");
    window.location.href = intent;
    return true;
  }
  function manualInstructions() {
    if (isIos) {
      showHint("لتثبيت RAFIQ على iPhone: اضغط زر المشاركة ⬆︎ في Safari، ثم «إضافة إلى الشاشة الرئيسية»، ثم «إضافة».");
    } else if (isAndroid) {
      showHint("لإظهار التثبيت المباشر، افتح صفحة المدير في متصفح Google Chrome مباشرةً (وليس داخل تطبيق آخر)، ثم اضغط ⋮ واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». ارجع إلى الصفحة واضغط زر التثبيت مجدداً. لا حاجة لنسخ الرابط أو تنزيل APK.");
    } else {
      showHint("لتثبيت RAFIQ على الكمبيوتر: افتح قائمة Chrome أو Edge ⋮ ثم اختر «تثبيت RAFIQ» أو «التطبيقات ← تثبيت هذا الموقع كتطبيق».");
    }
  }
  async function install() {
    if (installBusy) return;
    if (openAdminInChrome()) return;
    if (installed()) {
      showHint("تطبيق RAFIQ مثبت بالفعل على هذا الجهاز.");
      return;
    }
    if (deferredPrompt) {
      installBusy = true;
      var promptEvent = deferredPrompt;
      deferredPrompt = null;
      try {
        log("calling native install prompt");
        await promptEvent.prompt();
        var choice = await promptEvent.userChoice;
        log("native prompt result:", choice && choice.outcome);
        if (choice && choice.outcome === "accepted") {
          showHint("تم قبول تثبيت RAFIQ. انتظر اكتمال الإضافة إلى جهازك.");
          return;
        }
        manualInstructions();
      } catch (error) {
        log("native prompt failed:", error && (error.message || error));
        manualInstructions();
      } finally {
        installBusy = false;
      }
      return;
    }
    log("native prompt unavailable; showing browser-specific instructions", {
      secure: window.isSecureContext,
      serviceWorker: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
      manifest: !!document.querySelector('link[rel="manifest"]'),
      chromium: isChromium
    });
    manualInstructions();
  }

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredPrompt = event;
    log("beforeinstallprompt captured");
    showInstallButtons();
    showHint("أصبح RAFIQ جاهزاً للتثبيت على هذا الجهاز. اضغط زر «تثبيت الصفحة» لفتح نافذة التثبيت المباشرة.");
  }, { passive: false });

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    log("appinstalled event received");
    hideInstallUI();
    window.dispatchEvent(new CustomEvent("rafig:pwa-installed"));
  });

  /* Delegated click handling catches every install button, including dynamically rendered buttons. */
  document.addEventListener("click", function (event) {
    var target = event.target && event.target.closest
      ? event.target.closest("[data-rafiq-install], #installApp, .admin-install-btn")
      : null;
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    log("install button clicked", target.id || target.className || "button");
    install();
  }, true);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js?v=129", { scope: "/", updateViaCache: "none" })
        .then(function (registration) {
          log("service worker registered", registration.scope);
          if (registration && registration.update) registration.update().catch(function () {});
        })
        .catch(function (error) { log("service worker registration failed", error && error.message); });
    }, { once: true });
  }

  function boot() {
    if (installed()) { hideInstallUI(); return; }
    showInstallButtons();
    log("controller ready", { secure: window.isSecureContext, ios: isIos, android: isAndroid });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  window.RAFIQ_INSTALL = {
    install: install,
    show: showInstallButtons,
    hide: hideInstallUI,
    isInstalled: installed,
    canPrompt: function () { return !!deferredPrompt; }
  };
})();
