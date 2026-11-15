const { chromium } = require('@playwright/test');
const path = require('path');

async function runTest() {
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

  console.log('--- 1. Testing Auth Page Free Mail & Setup ---');
  await page.goto('http://localhost:8081/auth', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Capture Auth Step 1
  await page.screenshot({ path: path.join(artifactDir, 'screen_auth_step1.png') });
  console.log('Saved screen_auth_step1.png');

  // Click on "Want Real OTP on your Gmail? 100% Free"
  await page.click('button:has-text("Want Real OTP on your Gmail?")');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(artifactDir, 'screen_auth_gmail_setup.png') });
  console.log('Saved screen_auth_gmail_setup.png');

  // Fill in email and click Send OTP
  await page.fill('input#email', 'user.testing@evcharge.in');
  await page.click('button:has-text("Send OTP")');
  await page.waitForSelector('text=Verify Your Email', { timeout: 10000 });
  await page.waitForTimeout(1000);

  // Capture Auth Step 2 with rich Verification Email Card
  await page.screenshot({ path: path.join(artifactDir, 'screen_auth_step2_otp.png') });
  console.log('Saved screen_auth_step2_otp.png');

  // Click Auto-Fill
  await page.click('button:has-text("Auto-Fill")');
  await page.waitForTimeout(500);

  // Click Verify OTP
  await page.click('button:has-text("Verify OTP")');
  await page.waitForSelector('text=Complete Your Profile', { timeout: 10000 });
  await page.fill('input#name', 'Ankit Verma');
  await page.click('button:has-text("Complete Setup")');
  await page.waitForTimeout(2500);

  console.log('--- 2. Testing Dashboard & Tutorial Banner (Zero Overlap) ---');
  await page.waitForSelector('text=Live GPS Tracking & Proximity', { timeout: 10000 });
  await page.waitForTimeout(1500);

  // Capture Dashboard with Tutorial banner directly above map
  await page.screenshot({ path: path.join(artifactDir, 'screen_tutorial_and_map_no_overlap.png') });
  console.log('Saved screen_tutorial_and_map_no_overlap.png');

  // Click Next Step
  await page.click('button:has-text("Next Step")');
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(artifactDir, 'screen_tutorial_step2.png') });
  console.log('Saved screen_tutorial_step2.png');

  // Click Dismiss Guide
  await page.click('button:has-text("Dismiss Guide")');
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(artifactDir, 'screen_dashboard_full_map.png') });
  console.log('Saved screen_dashboard_full_map.png');

  // Toggle Quick Tutorial button back on
  await page.click('button:has-text("Quick Tutorial")');
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(artifactDir, 'screen_tutorial_toggled_back.png') });
  console.log('Saved screen_tutorial_toggled_back.png');

  await browser.close();
  console.log('ALL VERIFICATION SCREENSHOTS COMPLETED SUCCESSFULLY!');
}

runTest().catch(err => {
  console.error('Error during test execution:', err);
  process.exit(1);
});
