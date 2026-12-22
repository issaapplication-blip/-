import { test, expect } from '@playwright/test';

test('clinical studies page keeps language and menu controls while hiding excluded links', async ({ page }) => {
  await page.goto('/clinical-studies.html', { waitUntil: 'domcontentloaded' });
  const header = page.locator('header.topbar');
  await expect(header.locator('.topbar-menu summary')).toBeVisible();
  await expect(header.locator('.ra-lang-btn')).toBeVisible();

  await header.locator('.topbar-menu summary').click();
  const menu = header.locator('.menu-panel');
  await expect(menu.locator('a[href="/services.html"]')).toHaveCount(1);
  await expect(menu.locator('a[href="/clinical-studies.html"]')).toHaveCount(1);
  for (const excluded of ['/', '/regions.html', '/faq.html', '/caregivers.html#cv-service']) {
    await expect(menu.locator('a').evaluateAll(links => links.map(a => (a as HTMLAnchorElement).getAttribute('href'))))
      .resolves.not.toContain(excluded);
  }

  await header.locator('.ra-lang-btn').click();
  await expect(header.locator('.ra-lang-menu')).toBeVisible();
  await expect(header.locator('.ra-lang-menu button[data-lang="ar"]')).toBeVisible();
});

test('homepage install button displays device-appropriate instructions when native prompt is unavailable', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const button = page.locator('#rafig-install-app');
  await expect(button).toBeVisible();
  await button.click();

  const hint = page.locator('#installHint');
  await expect(hint).toBeVisible();
  const android = await page.evaluate(() => /Android/i.test(navigator.userAgent));
  await expect(hint).toContainText(android
    ? 'افتح قائمة Chrome'
    : 'لتثبيت RAFIQ على الكمبيوتر');
});

test('homepage install button calls the native install prompt when the browser offers it', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.defineProperty(event, 'prompt', {
      value: async () => { (window as any).__rafigSyntheticPromptCalled = true; }
    });
    Object.defineProperty(event, 'userChoice', {
      value: Promise.resolve({ outcome: 'accepted' })
    });
    window.dispatchEvent(event);
  });

  await page.locator('#rafig-install-app').click();
  await expect.poll(() => page.evaluate(() => (window as any).__rafigSyntheticPromptCalled === true)).toBe(true);
  await expect(page.locator('#installHint')).toContainText('تم قبول تثبيت RAFIQ');
});

test('admin install control responds without requiring an admin login', async ({ page }) => {
  await page.goto('/admin.html', { waitUntil: 'domcontentloaded' });
  const button = page.locator('.admin-install-btn').first();
  await expect(button).toBeVisible();
  await button.click();
  await expect(page.locator('#installHint')).toBeVisible();
});

test('homepage presents RAFIQ mission, family pass and CV service', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#rafiq-platform-purpose')).toBeVisible();
  await expect(page.locator('#rafiq-family-membership')).toBeVisible();
  await expect(page.locator('#rafiq-family-membership img[alt*="FAMILY PASS"]')).toBeVisible();
  await expect(page.locator('#cv-service a[href="/caregivers.html#cv-service"]')).toBeVisible();
  await expect(page.locator('#cv-service')).toContainText('$25');
  await expect(page.locator('#cv-service')).toContainText('$35');
});

test('homepage search and bottom service navigation expose existing RAFIQ routes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('rafiq.lang', 'ar'));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#rafiq-search-open').click();
  await expect(page.locator('#rafiq-search-dialog')).toBeVisible();
  await page.locator('#rafiq-search-input').fill('المختبرات');
  await expect(page.locator('#rafiq-search-results a[href="/laboratories.html"]').first()).toBeVisible();
  await page.locator('[data-close-dialog="rafiq-search-dialog"]').click();
  await page.locator('[data-bottom-action="services"]').click();
  await expect(page.locator('#rafiq-services-dialog')).toBeVisible();
  for (const route of ['/laboratories.html', '/radiology.html', '/physiotherapy.html', '/medical-equipment.html', '/caregivers.html#cv-service', '/research-library.html']) {
    await expect(page.locator('#rafiq-services-dialog a[href="' + route + '"]')).toHaveCount(1);
  }
});

test('homepage share button shares the canonical RAFIQ URL', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (data: ShareData) => { (window as any).__rafiqShared = data; } });
  });
  await page.locator('[data-bottom-action="share"]').click();
  await expect.poll(() => page.evaluate(() => (window as any).__rafiqShared?.url)).toBe('https://rafiq-lebanon.pages.dev/');
});
test('bottom language control opens the existing six-language selector', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-bottom-action="language"]').click();
  await expect(page.locator('.topbar .ra-lang-menu')).toBeVisible();
  await expect(page.locator('.topbar .ra-lang-menu button[data-lang="ar"]')).toBeVisible();
});
