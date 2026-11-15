const { chromium } = require('@playwright/test');
const path = require('path');

async function testFixes() {
  const artifactDir = path.resolve('C:/Users/Ankit/.gemini/antigravity/brain/d1b1f8c5-3ef7-44e1-85a0-87e873b50a43');
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });

  const page = await browser.newPage({
    viewport: { width: 1366, height: 900 },
    geolocation: { latitude: 28.6139, longitude: 77.2090 },
    permissions: ['geolocation']
  });

  // 1. Login as demo driver
  console.log('1. Logging in as demo driver...');
  await page.goto('http://localhost:8081/auth', { waitUntil: 'networkidle' });
  await page.click('button:has-text("Driver Demo")');
  
  // Wait for tutorial dialog which auto-opens
  console.log('2. Waiting for auto-opened User Tutorial...');
  await page.waitForSelector('text=STEP 1 OF 5', { timeout: 10000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(artifactDir, 'fix_tutorial_no_overlap.png') });
  console.log('Saved fix_tutorial_no_overlap.png (Clean modal on top of map)');

  // Close tutorial by clicking Skip Tour
  await page.click('button:has-text("Skip Tour")');
  await page.waitForTimeout(1000);

  // 3. Open Mail Settings Modal from header
  console.log('3. Opening Mail Settings...');
  await page.click('button:has-text("Mail Settings")');
  await page.waitForSelector('text=Email Service Setup', { timeout: 8000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(artifactDir, 'fix_mail_settings.png') });
  console.log('Saved fix_mail_settings.png');

  // Close Mail Settings
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);

  // 4. Open Live Mailbox Hub
  console.log('4. Opening Live Mailbox Hub...');
  await page.click('button:has-text("Live Inbox")');
  await page.waitForSelector('text=Live Mailbox & OTP Hub', { timeout: 8000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(artifactDir, 'fix_live_mailbox.png') });
  console.log('Saved fix_live_mailbox.png');

  await browser.close();
  console.log('All verification screenshots captured successfully!');
}

testFixes().catch(err => {
  console.error('Error during verification:', err);
  process.exit(1);
});
