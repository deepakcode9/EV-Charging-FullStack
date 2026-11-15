const { chromium } = require('@playwright/test');
const path = require('path');

async function testDellOtpSend() {
  const artifactDir = path.resolve('C:/Users/Ankit/.gemini/antigravity/brain/d1b1f8c5-3ef7-44e1-85a0-87e873b50a43');
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });

  const page = await browser.newPage();
  await page.goto('http://localhost:3000/auth');
  await page.waitForLoadState('networkidle');

  console.log('Filling email test.driver@gmail.com ...');
  await page.fill('input#email', 'test.driver@gmail.com');
  await page.click('button:has-text("Send OTP")');

  await page.waitForTimeout(4000);
  console.log('After Send OTP URL:', page.url());

  // Check for any toasts or messages
  const toastText = await page.locator('[data-sonner-toast]').allInnerTexts().catch(() => []);
  console.log('Toast messages:', toastText);

  await page.screenshot({ path: path.join(artifactDir, 'dell_zip_step3_otp_sent.png') });
  await browser.close();
}

testDellOtpSend().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
