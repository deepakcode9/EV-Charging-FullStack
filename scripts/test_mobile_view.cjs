const { chromium, devices } = require('@playwright/test');
const path = require('path');

async function testMobileViewport() {
  const artifactDir = path.resolve('C:/Users/Ankit/.gemini/antigravity/brain/d1b1f8c5-3ef7-44e1-85a0-87e873b50a43');
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });

  const pixel = devices['Pixel 7'];
  const context = await browser.newContext({
    ...pixel,
  });

  const page = await context.newPage();
  console.log('Testing mobile view on tunnel URL...');
  await page.goto('https://rfc-close-discussions-minister.trycloudflare.com/auth');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  await page.screenshot({ path: path.join(artifactDir, 'phone_view_dell_auth.png') });
  console.log('Phone screenshot saved!');
  await browser.close();
}

testMobileViewport().catch(console.error);
