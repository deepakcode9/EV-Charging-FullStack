const { chromium } = require('@playwright/test');
const path = require('path');

async function run() {
  const artifactDir = path.resolve('C:/Users/Ankit/.gemini/antigravity/brain/d1b1f8c5-3ef7-44e1-85a0-87e873b50a43');
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });

  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });

  console.log('Opening http://localhost:8081/auth ...');
  await page.goto('http://localhost:8081/auth');
  await page.waitForTimeout(1000);

  // In AuthPage, let's trigger step 3 directly in React state or inspect
  // Or in Dell project http://localhost:3000/auth
  console.log('Testing Dell project http://localhost:3000/auth ...');
  await page.goto('http://localhost:3000/auth');
  await page.waitForTimeout(1000);

  // Take screenshot of Dell auth
  await page.screenshot({ path: path.join(artifactDir, 'dell_auth_screen_ready.png') });
  console.log('Saved dell_auth_screen_ready.png');

  await browser.close();
  console.log('Captured auth screen!');
}

run().catch(console.error);
