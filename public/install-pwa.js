/* RAFIQ | رفيق — PWA installation telemetry only.
   Public registration, membership and application forms are not part of the
   current RAFIQ website. CV and Cover Letter enquiries go through management
   after payment confirmation. */
(() => {
  "use strict";

  const PWA_INSTALL_URL = "https://qmuxaehrahfsnabyjens.supabase.co/functions/v1/public-pwa-install";
  const INSTALL_ID_KEY = "rafig-pwa-install-id-v1";
  const APP_VERSION = "2026.12.01.1";

  function getInstallId() {
    try {
      let id = localStorage.getItem(INSTALL_ID_KEY);
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(INSTALL_ID_KEY, id);
      }
      return id;
    } catch {
      return null;
    }
  }

  async function recordPwaInstallation() {
    const installationId = getInstallId();
    if (!installationId) return;
    try {
      await fetch(PWA_INSTALL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          p_installation_id: installationId,
          p_user_agent: String(navigator.userAgent || ""),
          p_platform: String(navigator.platform || ""),
          p_language: String(document.documentElement.lang || navigator.language || ""),
          p_app_version: APP_VERSION,
          p_source_path: location.pathname
        }),
        keepalive: true
      });
    } catch {
      // Installation telemetry must never block the public website.
    }
  }

  const isStandalone = () =>
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  window.addEventListener("rafig:pwa-installed", () => {
    void recordPwaInstallation();
  });

  const start = () => {
    if (isStandalone()) void recordPwaInstallation();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
