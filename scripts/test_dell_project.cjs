const { chromium } = require('@playwright/test');
const path = require('path');

async function testDellApp() {
  const artifactDir = path.resolve('C:/Users/Ankit/.gemini/antigravity/brain/d1b1f8c5-3ef7-44e1-85a0-87e873b50a43');
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 850 },
    permissions: ['geolocation'],
    geolocation: { latitude: 28.5678, longitude: 77.3210 }
  });

  const page = await context.newPage();

  console.log('1. Loading http://localhost:3000/ ...');
  await page.goto('http://localhost:3000/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  console.log('Page title:', await page.title());
  console.log('Current URL:', page.url());

  await page.screenshot({ path: path.join(artifactDir, 'dell_zip_step1_home.png') });

  // Navigate to auth
  console.log('2. Navigating to /auth ...');
  await page.goto('http://localhost:3000/auth');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  console.log('Auth URL:', page.url());
  await page.screenshot({ path: path.join(artifactDir, 'dell_zip_step2_auth.png') });

  console.log('Done!');
  await browser.close();
}

testDellApp().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
