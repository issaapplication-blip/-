import {defineConfig,devices} from '@playwright/test';
const baseURL=process.env.BASE_URL||'https://rafiq-lebanon.pages.dev';
export default defineConfig({
 testDir:'.',timeout:45000,fullyParallel:true,retries:1,
 reporter:[['html',{outputFolder:'playwright-report'}],['json',{outputFile:'playwright-results.json'}]],
 projects:[
  {name:'chromium',use:{...devices['Desktop Chrome'],baseURL}},
  {name:'webkit',use:{...devices['Desktop Safari'],baseURL}},
  {name:'android',use:{...devices['Pixel 5'],baseURL}},
  {name:'iphone',use:{...devices['iPhone 13'],baseURL}}
 ]
});
