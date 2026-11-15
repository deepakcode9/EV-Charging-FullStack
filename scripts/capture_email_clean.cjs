const { chromium } = require('@playwright/test');
const path = require('path');

async function captureEmailClean() {
  const artifactDir = path.resolve('C:/Users/Ankit/.gemini/antigravity/brain/d1b1f8c5-3ef7-44e1-85a0-87e873b50a43');
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 } });
  const page = await context.newPage();

  await page.goto('http://localhost:8081/auth');
  await page.waitForLoadState('networkidle');

  await page.fill('input#email', 'user@evcharge.in');
  await page.click('button:has-text("Send OTP")');

  await page.waitForSelector('text=OTP Dispatched to: user@evcharge.in', { timeout: 10000 });
  await page.screenshot({ path: path.join(artifactDir, 'auth_clean_step2_email_mode.png') });
  console.log('✓ Email mode clean screenshot captured!');
  await browser.close();
}

captureEmailClean().catch(console.error);
