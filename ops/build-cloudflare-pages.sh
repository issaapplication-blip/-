#!/usr/bin/env bash
set -Eeuo pipefail

# Use the stable project origin for production SEO and canonical links; a Pages deployment URL is immutable and changes on every release.
SITE_URL="${RAFIQ_PUBLIC_BASE_URL:-https://rafiq-lebanon.pages.dev}"
OUT_DIR="${1:-dist}"
if [[ -z "$SITE_URL" ]]; then
  echo "RAFIQ_PUBLIC_BASE_URL must be the final https://<project>.pages.dev or custom domain" >&2
  exit 2
fi
python3 - "$SITE_URL" <<'PY'
from urllib.parse import urlsplit
import sys
u=urlsplit(sys.argv[1].strip().rstrip("/"))
if u.scheme != "https" or not u.netloc or u.path or u.query or u.fragment or u.username or u.password:
    raise SystemExit("RAFIQ_PUBLIC_BASE_URL must be an HTTPS origin with no path/query/credentials")
if "onrender.com" in u.netloc.lower():
    raise SystemExit("The suspended Render host cannot be the Pages origin")
PY

rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"
cp -R public/. "$OUT_DIR/"
python3 ops/build-search-index.py public "$OUT_DIR/search-index.json"
# Never publish the legacy browser-side auto-reply script on a static host.
rm -f "$OUT_DIR/auto-reply.mjs"
# Do not ship the retired public partner-registration client.
rm -f "$OUT_DIR/js/rafiq-partner-join.js"

python3 - "$SITE_URL" "$OUT_DIR" <<'PY'
import os, sys
base=sys.argv[1].rstrip("/")
root=sys.argv[2]
text_ext={".html",".js",".mjs",".css",".xml",".txt",".json",".webmanifest",".svg"}
replaced=0
for here, dirs, files in os.walk(root):
    dirs.sort()
    for name in files:
        path=os.path.join(here,name)
        if os.path.splitext(name)[1].lower() not in text_ext: continue
        try:
            with open(path,"r",encoding="utf-8") as f: text=f.read()
        except UnicodeDecodeError:
            continue
        updated=text.replace("https://rafiq-o6qd.onrender.com",base)
        if os.path.splitext(name)[1].lower() == ".html" and name not in {"admin.html","dashboard.html","partner-management.html","partner-portal.html","agent.html"}:
            assistant_tag = '<script src="/js/rafiq-navigation-assistant.js?v=1" defer></script>'
            if assistant_tag not in updated and "</body>" in updated:
                updated = updated.replace("</body>", assistant_tag + chr(10) + "</body>", 1)
        if updated != text:
            replaced += text.count("https://rafiq-o6qd.onrender.com")
            with open(path,"w",encoding="utf-8",newline="") as f: f.write(updated)
        if "rafiq-o6qd.onrender.com" in updated:
            raise SystemExit("Suspended Render URL remains in static asset: "+os.path.relpath(path,root))
with open(os.path.join(root,"_routes.json"),"w",encoding="utf-8") as f:
    f.write('{"version":1,"include":["/api/*"],"exclude":[]}')
with open(os.path.join(root,"_headers"),"w",encoding="utf-8") as f:
    headers = [
        "/*",
        "  Strict-Transport-Security: max-age=31536000; includeSubDomains",
        "  X-Content-Type-Options: nosniff",
        "  X-Frame-Options: DENY",
        "  Permissions-Policy: camera=(self), microphone=(), geolocation=()",
        "  X-Permitted-Cross-Domain-Policies: none",
        "  Content-Security-Policy: object-src 'none'; base-uri 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
        "  Referrer-Policy: no-referrer",
        "  Cache-Control: no-store",
        "",
        "/sw.js",
        "  Cache-Control: no-cache",
        "",
        "/manifest.json",
        "  Cache-Control: no-cache",
        "",
        "/manifest.webmanifest",
        "  Cache-Control: no-cache",
        "",
        "/admin.html",
        "  Cache-Control: no-store, no-cache, must-revalidate, private",
        "  Pragma: no-cache",
        "  Expires: 0",
        "  X-Robots-Tag: noindex, nofollow, noarchive",
        "  Referrer-Policy: no-referrer",
        "",
        "/dashboard.html",
        "  Cache-Control: no-store, no-cache, must-revalidate, private",
        "  Pragma: no-cache",
        "  Expires: 0",
        "  X-Robots-Tag: noindex, nofollow, noarchive",
        "  Referrer-Policy: no-referrer",
        "",
        "/partner-management.html",
        "  Cache-Control: no-store, no-cache, must-revalidate, private",
        "  Pragma: no-cache",
        "  Expires: 0",
        "  X-Robots-Tag: noindex, nofollow, noarchive",
        "  Referrer-Policy: no-referrer",
        "",
        "/partner-portal.html",
        "  Cache-Control: no-store, no-cache, must-revalidate, private",
        "  Pragma: no-cache",
        "  Expires: 0",
        "  X-Robots-Tag: noindex, nofollow, noarchive",
        "  Referrer-Policy: no-referrer",
        "",
        "/manager.html",
        "  Cache-Control: no-store, no-cache, must-revalidate, private",
        "  Pragma: no-cache",
        "  Expires: 0",
        "  X-Robots-Tag: noindex, nofollow, noarchive",
        "  Referrer-Policy: no-referrer",
        "",
        "/agent.html",
        "  Cache-Control: no-store, no-cache, must-revalidate, private",
        "  Pragma: no-cache",
        "  Expires: 0",
        "  X-Robots-Tag: noindex, nofollow, noarchive",
        "  Referrer-Policy: no-referrer",
        "",
        "/assets/*",
        "  Cache-Control: public, max-age=86400, stale-while-revalidate=604800",
    ]
    f.write(chr(10).join(headers) + chr(10))
print(f"Cloudflare Pages static bundle created at {root}; replaced {replaced} suspended-host URLs.")
PY

test -f "$OUT_DIR/llms.txt"
test -f "$OUT_DIR/index.html"
test -f "$OUT_DIR/search.html"
test -f "$OUT_DIR/search.js"
test -f "$OUT_DIR/search-index.json"
test -f "$OUT_DIR/laboratories.html"
test -f "$OUT_DIR/radiology.html"
test -f "$OUT_DIR/physiotherapy.html"
test -f "$OUT_DIR/medical-equipment.html"
test -f "$OUT_DIR/admin.html"
test -f "$OUT_DIR/partner-portal.html"
test -f "$OUT_DIR/join-laboratory.html"
test -f "$OUT_DIR/join-radiology.html"
test -f "$OUT_DIR/join-physiotherapy.html"
test -f "$OUT_DIR/join-medical-equipment.html"
test -f "$OUT_DIR/js/rafiq-partner-application.js"
grep -q "^/join-laboratory.html /join-laboratory 301$" "$OUT_DIR/_redirects"
grep -q "^/join-radiology.html /join-radiology 301$" "$OUT_DIR/_redirects"
grep -q "^/join-physiotherapy.html /join-physiotherapy 301$" "$OUT_DIR/_redirects"
grep -q "^/join-medical-equipment.html /join-medical-equipment 301$" "$OUT_DIR/_redirects"
test -f "$OUT_DIR/_redirects"
! grep -Eq "^/admin/?[[:space:]]" "$OUT_DIR/_redirects"
! grep -Eq "^/partner-portal/?[[:space:]]" "$OUT_DIR/_redirects"
test -f "$OUT_DIR/caregivers.html"
test -f "$OUT_DIR/map.html"
test -f "$OUT_DIR/hospitals.html"
test -f "$OUT_DIR/pharmacies.html"
test -f "$OUT_DIR/clinical-studies.html"
test -f "$OUT_DIR/research-library.html"
test -f "$OUT_DIR/allergen-safety.html"
test -f "$OUT_DIR/js/rafiq-research-library.js"
test -f "$OUT_DIR/nutrition.html"
test -f "$OUT_DIR/js/rafiq-nutrition-tracker.js"
test -f "$OUT_DIR/js/rafiq-clinical-studies.js"
test -f "$OUT_DIR/js/rafiq-admin-reports.js"
test ! -e "$OUT_DIR/auto-reply.mjs"
test -f "$OUT_DIR/_routes.json"
test -f "$OUT_DIR/_headers"
