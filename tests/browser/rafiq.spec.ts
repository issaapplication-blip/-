import {test,expect} from '@playwright/test';
const BASE=process.env.BASE_URL||'http://127.0.0.1:8788';
const pages=['/','/services.html','/caregivers.html','/faq.html','/regions.html','/laboratories.html','/radiology.html','/medical-equipment.html','/admin.html'];
for(const p of pages){
 test(`loads ${p}`,async({page})=>{
   const errors:string[]=[]; const missing:string[]=[];
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.status()>=400)missing.push(r.status()+' '+r.url())});
   await page.goto(BASE+p,{waitUntil:'domcontentloaded',timeout:30000});
   await expect(page.locator('body')).toBeVisible();
   expect(missing,missing.join('\n')).toEqual([]);
   expect(errors,errors.join('\n')).toEqual([]);
 });
}
test('public directory categories expose no registration forms',async({page})=>{
 for(const p of ['/services.html','/laboratories.html','/radiology.html','/medical-equipment.html']){
  await page.goto(BASE+p);
  await expect(page.locator('form')).toHaveCount(0);
  await expect(page.getByRole('button',{name:/تسجيل|إرسال طلب/})).toHaveCount(0);
 }
});
test('CV and Cover Letter service remains available',async({page})=>{
 await page.goto(BASE+'/caregivers.html');
 await expect(page.getByRole('heading',{name:/CV وCover Letter/})).toBeVisible();
 await expect(page.locator('body')).toContainText('CV + Cover Letter');
 await expect(page.locator('form')).toHaveCount(0);
});
test('official communication links remain available',async({page})=>{
 await page.goto(BASE+'/');
 const hrefs=await page.locator('a').evaluateAll(as=>as.map(a=>(a as HTMLAnchorElement).href));
 expect(hrefs.some(x=>x.includes('t.me/RAFIQ_Care_Bot'))).toBeTruthy();
 expect(hrefs.some(x=>x.includes('t.me/+a7CDblNyGkw1Yjg8'))).toBeTruthy();
 expect(hrefs.some(x=>x.includes('whatsapp.com/channel/0029Vb90gxSC6Zvj6gjLWs1K'))).toBeTruthy();
 expect(hrefs.some(x=>x.includes('https://chat.whatsapp.com/GYzi4ZfJSx0KAUIPIycp1Z'))).toBeTruthy();
 expect(hrefs.some(x=>x.includes('https://chat.whatsapp.com/EG1B0hPBtTt5rGVEGqv6Kc'))).toBeTruthy();
});

test('homepage and specialty cards provide motion feedback and respect reduced-motion settings',async({page})=>{
 for(const route of ['/','/laboratories.html','/radiology.html','/physiotherapy.html','/medical-equipment.html']){
  await page.goto(BASE+route,{waitUntil:'domcontentloaded'});
  await expect(page.locator('link[href^="/css/rafig-premium.css"]')).toHaveCount(1);
  const target=route==='/'?page.locator('#rafiq-service-overview .rafiq-service-tile').first():page.locator('a.btn,button.btn,.item').first();
  await expect(target).toBeVisible();
  const normal=await target.evaluate(el=>getComputedStyle(el).transitionDuration);
  expect(normal,route+' should have an interactive transition').not.toBe('0s');
  await page.emulateMedia({reducedMotion:'reduce'});
  const reduced=await target.evaluate(el=>getComputedStyle(el).transitionDuration);
  expect(reduced,route+' should disable motion when reduced motion is requested').toBe('0s');
  await page.emulateMedia({reducedMotion:'no-preference'});
 }
});
