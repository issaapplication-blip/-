#!/usr/bin/env bash
set -Eeuo pipefail

# Use the stable project origin for production SEO and canonical links; a Pages deployment URL is immutable and changes on every release.
SITE_URL="${RAFIQ_PUBLIC_BASE_URL:-https://rafiq-lebanon.pages.dev}"
REPO_ROOT="$(pwd -P)"
OUT_DIR_INPUT="${1:-dist}"
OUT_DIR="$(realpath -m -- "$OUT_DIR_INPUT")"
case "$OUT_DIR" in
  "$REPO_ROOT/dist"|"$REPO_ROOT/dist/"*) ;;
  *)
    echo "refusing OUT_DIR outside the dedicated repository dist/ directory: $OUT_DIR" >&2
    exit 2
    ;;
esac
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
test -f "$OUT_DIR/assets/rafiq/logo-rafiq.png"
if [[ -e "$OUT_DIR/assets/rafig-logo.png" ]]; then
  echo "retired RAFIQ logo asset path must not be present in the build output" >&2
  exit 1
fi
python3 ops/build-search-index.py public "$OUT_DIR/search-index.json"
# Remove any stale copy of the retired WhatsApp auto-reply worker before publishing.
rm -f "$OUT_DIR/auto-reply.mjs"
# Do not ship the retired public partner-registration client.
rm -f "$OUT_DIR/js/rafiq-partner-join.js"
# Do not publish the retired password-based admin client; admin.html uses the Google OAuth gate.
rm -f "$OUT_DIR/admin.js"

python3 - "$SITE_URL" "$OUT_DIR" <<'PY'
import os, re, sys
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
            assistant_tag = '<script src="/js/rafiq-navigation-assistant.js?v=3" defer></script>'
            if assistant_tag not in updated and "</body>" in updated:
                updated = updated.replace("</body>", assistant_tag + chr(10) + "</body>", 1)
        if updated != text:
            replaced += text.count("https://rafiq-o6qd.onrender.com")
            with open(path,"w",encoding="utf-8",newline="") as f: f.write(updated)
        if "rafiq-o6qd.onrender.com" in updated:
            raise SystemExit("Suspended Render URL remains in static asset: "+os.path.relpath(path,root))
with open(os.path.join(root,"_routes.json"),"w",encoding="utf-8") as f:
    f.write('{"version":1,"include":["/*"],"exclude":[]}')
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
        "",
        "/",
        "  Cache-Control: no-store",
        "",
        "/*.html",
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
        "  X-RAFIQ-Private-Page: protected",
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
        "",
        "/js/*",
        "  Cache-Control: public, max-age=86400, stale-while-revalidate=604800",
        "",
        "/css/*",
        "  Cache-Control: public, max-age=86400, stale-while-revalidate=604800",
    ]
    # Cloudflare Pages may normalize clean URLs before header matching.
    # Protect both the explicit .html assets and their extensionless paths.
    for private_page in ("admin", "dashboard", "manager", "partner-management", "partner-portal", "agent"):
        headers.extend([
            "",
            f"/{private_page}",
            "  Cache-Control: no-store, no-cache, must-revalidate, private",
            "  Pragma: no-cache",
            "  Expires: 0",
            "  X-Robots-Tag: noindex, nofollow, noarchive",
            "  X-RAFIQ-Private-Page: protected",
            "  Referrer-Policy: no-referrer",
        ])
    pages_branch = os.environ.get("CF_PAGES_BRANCH", "")
    if pages_branch and pages_branch != "ui-rafiq-global-header-and-s":
        headers.insert(headers.index("  Referrer-Policy: no-referrer") + 1, "  X-Robots-Tag: noindex, nofollow, noarchive")
        # Keep HTML-level crawler directives consistent with the response header.
        for here, dirs, files in os.walk(root):
            dirs.sort()
            for name in files:
                if not name.lower().endswith(".html"):
                    continue
                path = os.path.join(here, name)
                with open(path, "r", encoding="utf-8") as page_file:
                    page = page_file.read()
                page = re.sub(
                    r'<meta\s+name=["\']robots["\']\s+content=["\'][^"\']*["\']\s*/?>',
                    '<meta name="robots" content="noindex,nofollow,noarchive">',
                    page,
                    flags=re.IGNORECASE,
                )
                if not re.search(r'<meta\s+name=["\']robots["\']', page, flags=re.IGNORECASE):
                    page = page.replace("</head>", '<meta name="robots" content="noindex,nofollow,noarchive">\n</head>', 1)
                with open(path, "w", encoding="utf-8", newline="") as page_file:
                    page_file.write(page)
    f.write(chr(10).join(headers) + chr(10))
print(f"Cloudflare Pages static bundle created at {root}; replaced {replaced} suspended-host URLs.")
PY

# Install the shared RAFIQ language switcher and navigation on internal pages.
# i18n.js owns the actual menu, language controls, layout, and RTL behavior.
python3 - "$OUT_DIR" <<'PY'
import os, re, sys
root=sys.argv[1]
targets=[
    "admin.html",
    "partner-portal.html",
    "join-laboratory.html",
    "join-radiology.html",
    "join-physiotherapy.html",
    "join-medical-equipment.html",
]
tag='<script src="/i18n.js?v=18" defer></script>'
for name in targets:
    path=os.path.join(root,name)
    if not os.path.isfile(path):
        raise SystemExit("Missing internal page for shared navigation: "+name)
    with open(path,"r",encoding="utf-8") as f:
        html=f.read()
    if name.startswith("join-"):
        start=html.find('<header class="card">')
        if start < 0:
            raise SystemExit("Expected specialty form header not found: "+name)
        end=html.find("</header>",start)
        if end < 0:
            raise SystemExit("Unclosed specialty form header: "+name)
        header=html[start:end]
        if 'src="/assets/rafiq/logo-rafiq.png"' in header:
            header=re.sub(r'<img\b(?=[^>]*\bsrc="/assets/rafiq/logo-rafiq\.png")[^>]*>\s*', "", header, count=1)
            html=html[:start]+header+html[end:]
            brand='<div class="rafig-join-brand" style="display:flex;justify-content:center;margin:10px auto 4px"><img src="/assets/rafiq/logo-rafiq.png" alt="شعار RAFIQ" style="display:block;width:min(150px,38vw);height:auto;border-radius:18px"></div>\n'
            html=html.replace('<header class="card">',brand+'<header class="card">',1)
        elif 'class="rafig-join-brand"' not in html:
            raise SystemExit("Specialty logo was not found inside expected header: "+name)
    if tag not in html:
        if "</body>" not in html:
            raise SystemExit("Missing body close for shared navigation injection: "+name)
        html=html.replace("</body>",tag+"\n</body>",1)
    with open(path,"w",encoding="utf-8",newline="") as f:
        f.write(html)
print("Shared RAFIQ navigation enabled on: "+", ".join(targets))
PY


# Normalize the language-engine cache key across all public and internal HTML.
python3 - "$OUT_DIR" <<'PY'
import os, re, sys
root=sys.argv[1]
updated=0
for here, dirs, files in os.walk(root):
    dirs.sort()
    for name in files:
        if not name.lower().endswith(".html"):
            continue
        path=os.path.join(here,name)
        with open(path,"r",encoding="utf-8") as f:
            html=f.read()
        next_html=re.sub(r'(/i18n\.js\?v=)\d+',r'\g<1>18',html)
        if next_html!=html:
            with open(path,"w",encoding="utf-8",newline="") as f:
                f.write(next_html)
            updated+=1
print(f"Aligned the RAFIQ language-engine cache key on {updated} HTML pages.")
PY


for page in admin partner-portal join-laboratory join-radiology join-physiotherapy join-medical-equipment; do
  grep -Fq '<script src="/i18n.js?v=18" defer></script>' "$OUT_DIR/$page.html" || { echo "missing shared i18n script: $page"; exit 1; }
done
for page in join-laboratory join-radiology join-physiotherapy join-medical-equipment; do
  grep -Fq 'class="rafig-join-brand"' "$OUT_DIR/$page.html" || { echo "missing standalone RAFIQ logo: $page"; exit 1; }
  ! sed -n '/<header class="card">/,/<\/header>/p' "$OUT_DIR/$page.html" | grep -q 'rafiq/logo-rafiq.png' || { echo "logo remains inside specialty header: $page"; exit 1; }
done
grep -q '<header class="topbar"' "$OUT_DIR/admin.html" || { echo "admin topbar placeholder missing"; exit 1; }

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
test -f "$OUT_DIR/js/locales/es.js"
grep -Eq "^[[:space:]]*/join-laboratory\\.html[[:space:]]+/join-laboratory[[:space:]]+301[[:space:]]*$" "$OUT_DIR/_redirects"
grep -Eq "^[[:space:]]*/join-radiology\\.html[[:space:]]+/join-radiology[[:space:]]+301[[:space:]]*$" "$OUT_DIR/_redirects"
grep -Eq "^[[:space:]]*/join-physiotherapy\\.html[[:space:]]+/join-physiotherapy[[:space:]]+301[[:space:]]*$" "$OUT_DIR/_redirects"
grep -Eq "^[[:space:]]*/join-medical-equipment\\.html[[:space:]]+/join-medical-equipment[[:space:]]+301[[:space:]]*$" "$OUT_DIR/_redirects"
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
test ! -e "$OUT_DIR/admin.js"
test -f "$OUT_DIR/_routes.json"
test -f "$OUT_DIR/_headers"


# Apply the shared premium visual layer only to the five agreed RAFIQ template groups.
# This is a presentation-only build transform: routes, markup content, forms and scripts stay intact.
python3 - "$OUT_DIR" <<'PY'
import os, sys
root=sys.argv[1]
targets=[
    "index.html",
    "laboratories.html",
    "radiology.html",
    "physiotherapy.html",
    "medical-equipment.html",
    "partner-portal.html",
    "admin.html",
    "manager.html",
    "research-library.html",
]
tag='<link rel="stylesheet" href="/css/rafig-premium.css?v=2">'
for name in targets:
    path=os.path.join(root,name)
    if not os.path.isfile(path):
        raise SystemExit("Missing RAFIQ template for premium stylesheet: "+name)
    with open(path,"r",encoding="utf-8") as f:
        html=f.read()
    if tag not in html:
        if "</head>" not in html:
            raise SystemExit("Missing head close for premium stylesheet injection: "+name)
        html=html.replace("</head>",tag+chr(10)+"</head>",1)
    with open(path,"w",encoding="utf-8",newline="") as f:
        f.write(html)
    if html.count(tag)!=1:
        raise SystemExit("Premium stylesheet must be included exactly once: "+name)
print("RAFIQ premium stylesheet applied to all 9 target pages.")
PY

for page in index laboratories radiology physiotherapy medical-equipment partner-portal admin manager research-library; do
  grep -Fq '<link rel="stylesheet" href="/css/rafig-premium.css?v=2">' "$OUT_DIR/$page.html" || { echo "missing premium design system: $page"; exit 1; }
done
test -f "$OUT_DIR/css/rafig-premium.css"
