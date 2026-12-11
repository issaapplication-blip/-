import assert from 'node:assert/strict';

const BASE_URL = (process.env.BASE_URL || 'https://ui-rafiq-global-header-and-s.rafiq-lebanon.pages.dev').replace(/\/$/, '');
const origin = new URL(BASE_URL);
assert.equal(origin.protocol, 'https:', 'QA target must use HTTPS');
assert.equal(origin.origin, 'https://ui-rafiq-global-header-and-s.rafiq-lebanon.pages.dev',
  'QA is intentionally pinned to the approved RAFIQ preview URL; do not redirect tests to Render or main.');

const pages = [
  { path: '/', title: /RAFIQ.*رفيق|رفيق.*RAFIQ/i, checks: [
    ['Clinical studies feature', /الدراسات السريرية في لبنان/],
    ['Clinical studies destination', /href=["']\/clinical-studies\.html["']/],
    ['Laboratories destination', /href=["']\/laboratories\.html["']/],
    ['Radiology destination', /href=["']\/radiology\.html["']/],
    ['Physiotherapy destination', /href=["']\/physiotherapy\.html["']/],
    ['Medical equipment destination', /href=["']\/medical-equipment\.html["']/],
    ['Telegram bot', /https:\/\/t\.me\/RAFIQ_Care_Bot/],
    ['Telegram channel', /https:\/\/t\.me\/\+a7CDblNyGkw1Yjg8/],
    ['WhatsApp channel', /https:\/\/whatsapp\.com\/channel\/0029Vb90gxSC6Zvj6gjLWs1K/],
    ['WhatsApp management', /https:\/\/wa\.me\/96181506299/],
    ['Install control', /data-rafiq-install|rafig-install-app/i]
  ]},
  { path: '/clinical-studies.html', title: /الدراسات السريرية في لبنان/, checks: [
    ['Page-specific header exclusions', /data-rafiq-nav-exclude=["'][^"']*\/regions\.html[^"']*\/faq\.html/],
    ['Clinical studies disclaimer', /تنبيه مهم/],
    ['i18n header script', /\/i18n\.js/]
  ]},
  { path: '/services.html', title: /دليل المراكز والخدمات الطبية/, checks: [
    ['Laboratories category', /href=["']\/laboratories\.html["']/],
    ['Radiology category', /href=["']\/radiology\.html["']/],
    ['Physiotherapy category', /href=["']\/physiotherapy\.html["']/],
    ['Medical equipment category', /href=["']\/medical-equipment\.html["']/]
  ]},
  { path: '/laboratories.html', title: /المختبرات الطبية/, checks: [['Approved centers section', /المراكز والإعلانات المعتمدة/]] },
  { path: '/radiology.html', title: /مراكز الأشعة والتصوير الطبي/, checks: [['Approved centers section', /المراكز والإعلانات المعتمدة/]] },
  { path: '/physiotherapy.html', title: /مراكز العلاج الفيزيائي/, checks: [['Approved centers section', /المراكز والإعلانات المعتمدة/]] },
  { path: '/medical-equipment.html', title: /بيع وتأجير المعدات الطبية/, checks: [['Approved centers section', /المراكز والإعلانات المعتمدة/]] },
  { path: '/caregivers.html', title: /خدمات CV وCover Letters/, checks: [
    ['CV price', /\$25/], ['Cover Letter price', /\$10/], ['Bundle price', /\$35/]
  ]},
  { path: '/regions.html', title: /مناطق لبنان/, checks: [['Lebanon regions section', /مناطق لبنان/]] },
  { path: '/faq.html', title: /الأسئلة الشائعة/, checks: [['FAQ content', /ما الخدمات التي يشملها الدليل/]] },
  { path: '/admin.html', title: /RAFIQ.*لوحة المدير|لوحة المدير.*RAFIQ/i, checks: [
    ['Google-only admin sign-in notice', /الدخول إلى لوحة الإدارة متاح عبر حساب Google المصرّح به فقط/],
    ['Private reports navigation', /data-open-admin-reports/]
  ]}
];

const results = [];
for (const page of pages) {
  const response = await fetch(BASE_URL + page.path, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, `${page.path}: expected HTTP 200, received ${response.status}`);
  assert.match(response.headers.get('content-type') || '', /text\/html/i, `${page.path}: not served as HTML`);
  const finalUrl = new URL(response.url);
  assert.equal(finalUrl.origin, origin.origin, `${page.path}: unexpected redirect to ${finalUrl.origin}`);
  const html = await response.text();
  assert.ok(html.length > 700, `${page.path}: response unexpectedly short (${html.length} bytes)`);
  assert.match(html, page.title, `${page.path}: page title/content does not match expected page`);
  for (const [label, pattern] of page.checks) {
    assert.match(html, pattern, `${page.path}: missing expected feature: ${label}`);
  }
  results.push({ path: page.path, status: response.status, bytes: html.length, checks: page.checks.length });
}

for (const path of ['/manifest.webmanifest', '/sw.js', '/i18n.js']) {
  const response = await fetch(BASE_URL + path, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, `${path}: expected HTTP 200, received ${response.status}`);
  const body = await response.text();
  assert.ok(body.length > 50, `${path}: unexpectedly empty asset`);
  results.push({ path, status: response.status, bytes: body.length });
}

console.log(JSON.stringify({
  result: 'PASS',
  target: BASE_URL,
  mode: 'read-only synthetic smoke test',
  pages_checked: pages.length,
  assets_checked: 3,
  database_writes: 0,
  customer_submissions: 0,
  details: results
}, null, 2));


for (const page of [
  { path: '/join-laboratory', title: /تقديم طلب إدراج مختبر طبي/ },
  { path: '/join-radiology', title: /تقديم طلب إدراج مركز أشعة وتصوير طبي/ },
  { path: '/join-physiotherapy', title: /تقديم طلب إدراج مركز علاج فيزيائي/ },
  { path: '/join-medical-equipment', title: /تقديم طلب إدراج جهة معدات طبية/ }
]) {
  const response = await fetch(BASE_URL + page.path, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, `${page.path}: expected HTTP 200, received ${response.status}`);
  assert.equal(new URL(response.url).origin, origin.origin, `${page.path}: unexpected redirect origin`);
  const html = await response.text();
  assert.match(html, page.title, `${page.path}: application page title mismatch`);
  assert.match(html, /rafigPartnerApplication/ , `${page.path}: application mount missing`);
  assert.match(html, /rafiq-partner-application\.js\?v=4/, `${page.path}: refreshed application script missing`);
}
