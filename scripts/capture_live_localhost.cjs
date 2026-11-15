const { chromium } = require('@playwright/test');
const path = require('path');

async function capture() {
  const artifactDir = path.resolve('C:/Users/Ankit/.gemini/antigravity/brain/d1b1f8c5-3ef7-44e1-85a0-87e873b50a43');
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });

  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  console.log('Capturing http://localhost:3000/auth ...');
  await page.goto('http://localhost:3000/auth');
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: path.join(artifactDir, 'localhost_3000_live.png') });

  console.log('Capturing http://localhost:8081/auth ...');
  await page.goto('http://localhost:8081/auth');
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: path.join(artifactDir, 'localhost_8081_live.png') });

  console.log('Screenshots captured successfully!');
  await browser.close();
}

capture().catch(console.error);
