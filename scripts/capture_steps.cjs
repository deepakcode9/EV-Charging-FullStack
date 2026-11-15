const { chromium } = require('@playwright/test');
const path = require('path');

async function captureSteps() {
  const artifactDir = path.resolve('C:/Users/Ankit/.gemini/antigravity/brain/d1b1f8c5-3ef7-44e1-85a0-87e873b50a43');
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });

  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  await page.goto('http://localhost:8081/auth', { waitUntil: 'networkidle' });

  // Mock Step 2 (OTP Entry Screen)
  await page.evaluate(() => {
    // Fill email
    const emailInput = document.querySelector('#email');
    if (emailInput) {
      emailInput.value = 'user@example.com';
      emailInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  // Type in email and click Send OTP (mocking sendOtp in AuthContext)
  await page.evaluate(() => {
    // Directly invoke step change if needed or simulate component state
    window.__setOtpStep?.();
  });

  // Let's take a screenshot after typing email
  await page.fill('#email', 'driver.ankit@example.com');
  await page.screenshot({ path: path.join(artifactDir, 'screen_auth_email_filled.png') });
  console.log('Saved screen_auth_email_filled.png');

  await browser.close();
  console.log('Done capturing steps!');
}

captureSteps().catch(console.error);
