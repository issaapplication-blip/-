/* ==========================================================
   RAFIQ | رفيق — Service Worker
   Required for the install button to appear.
   ========================================================== */
self.addEventListener("message", function (e) {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

// Previous cache key retired after the v127 release: rafig-v127-20261216.
var CACHE = "rafig-v128-20261218";
var ASSETS = [
  "/",
  "/index.html",
  "/about-rafiq.html",
  "/offline.html",
  "/barcode.html",
  
  "/faq.html",
  "/clinical-studies.html",
  "/steps-to-calories.html",
  "/js/steps-to-calories.js?v=1",
  "/js/rafiq-clinical-studies.js",
  "/research-library.html",
  "/allergen-safety.html",
  "/js/rafiq-allergen-checks.js",
  "/js/rafiq-allergen-safety.js",
  "/nutrition.html",
  "/js/rafiq-research-library.js?v=1",
  "/js/rafiq-nutrition-tracker.js?v=1",
  "/services.html",
  "/hospitals.html",
  "/pharmacies.html",
  "/laboratories.html",
  "/laboratories.webmanifest",
  "/radiology.html",
  "/radiology.webmanifest",
  "/medical-equipment.html",
  "/medical-equipment.webmanifest",
  "/caregivers.html",
  "/regions.html",
  "/map.html",
  "/guide.html",
  "/lebanon.html",
  "/elderly-care.html",
  "/patient-care.html",
  "/home-nursing.html",
  "/caregiver-work.html",
  "/nursing-work.html",
  "/home-physiotherapy.html",
  "/home-services-menu.js",
  "/physiotherapy.html",
  "/join-laboratory.html",
  "/join-radiology.html",
  "/join-physiotherapy.html",
  "/join-medical-equipment.html",
  "/physiotherapy.webmanifest",
  "/js/rafiq-partner-directory.js",
  "/js/rafiq-partner-application.js?v=9",
  "/js/rafiq-partner-writing-assistant.js?v=1",
  "/manifest.webmanifest",
  "/manifest.json",
  "/install-app.js",
  "/js/rafiq-navigation-assistant.js",
  "/js/rafiq-approved-offers.js",
  "/js/rafiq-home-partners.js?v=1",
  "/install-pwa.js",
  "/i18n.js",
  "/js/locales/es.js?v=78",
  "/js/rafiq-kb.js",
  "/js/rafiq-agent.js",
  "/js/rafiq-welcome.js",
  "/js/rafig-locations.js",
  "/assets/rafig-logo.png",
  "/assets/1797537132635.jpg?v=20261218-family-card",
  "/assets/1797542058625.jpg?v=20261218-mobile-cover",
  "/assets/1797542040381.jpg?v=20261218-tablet-cover",
  "/assets/1797542068539.jpg?v=20261218-desktop-cover",

  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
  "/apple-touch-icon.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      // cache each file separately so one 404 cannot break the whole install
      return Promise.all(ASSETS.map(function (u) {
        return c.add(new Request(u, { cache: "reload" })).catch(function () { return null; });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      // Remove only RAFIQ-owned caches. Never clear unrelated apps on this origin.
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE && /^(rafig|rafiq)-/i.test(k)) return caches.delete(k);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  // Never cache API responses or private/admin surfaces.
  if (url.pathname.indexOf("/api/") === 0) return;
  var privatePath = /^\/(?:admin(?:\.html|\/|\.js)?|manager(?:\.html|\/)?|agent\.html|dashboard\.html|partner-management\.html|partner-portal\.html|js\/rafiq-openfda-admin\.js|js\/rafiq-admin-reports\.js)(?:$|\/)/i.test(url.pathname);

  if (req.mode === "navigate") {
    if (privatePath) {
      e.respondWith(fetch(req, { cache: "no-store" }).catch(function () {
        return new Response("RAFIQ is temporarily unavailable. Please reconnect to access this page.", {
          status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
        });
      }));
      return;
    }
    e.respondWith(
      fetch(req, { cache: "no-store" }).catch(function () {
        return caches.match("/offline.html").then(function (offline) {
          if (offline) return offline;
          return caches.match("/index.html").then(function (c) {
            return c || new Response(
              "RAFIQ is temporarily unavailable. Please refresh in a moment.",
              { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }
            );
          });
        });
      })
    );
    return;
  }

  // Never cache scripts or responses used by private/admin screens.
  if (privatePath) return;

  e.respondWith(
    fetch(req, { cache: "no-store" }).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (k) {
          return k.put(req, copy);
        }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (c) {
        return c || new Response("unavailable", { status: 503 });
      });
    })
  );
});
