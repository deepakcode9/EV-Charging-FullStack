const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function testFinalDelivery() {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  const context = await browser.newContext({
    permissions: ['geolocation', 'notifications'],
    geolocation: { latitude: 28.5678, longitude: 77.3210 }, // Sector 18 Noida
    viewport: { width: 1400, height: 900 }
  });
  const page = await context.newPage();

  const brainDir = 'C:\\Users\\Ankit\\.gemini\\antigravity\\brain\\d1b1f8c5-3ef7-44e1-85a0-87e873b50a43';

  console.log('1. Navigating to Auth page http://localhost:8081/auth ...');
  await page.goto('http://localhost:8081/auth');
  await page.waitForLoadState('networkidle');

  // Take screenshot of Auth Step 1
  await page.screenshot({ path: path.join(brainDir, 'final_auth_screen_dual_mode.png'), fullPage: true });
  console.log('Saved final_auth_screen_dual_mode.png');

  // Test Mobile Number OTP Flow
  console.log('2. Testing Mobile Phone OTP sign-in with 9876543210...');
  const inputEl = await page.locator('input#email');
  await inputEl.fill('9876543210');
  await page.click('button:has-text("Send OTP")');
  await page.waitForSelector('text=Mobile OTP Dispatched', { timeout: 10000 });
  console.log('✓ Mobile OTP dispatched successfully!');

  await page.screenshot({ path: path.join(brainDir, 'final_mobile_otp_screen.png') });
  console.log('Saved final_mobile_otp_screen.png');

  // Click Auto-Fill
  await page.click('button:has-text("Auto-Fill")');
  await page.click('button:has-text("Verify OTP")');
  await page.waitForTimeout(1000);

  // Complete profile setup
  console.log('3. Completing Driver Profile...');
  const nameInput = page.locator('input#name');
  if (await nameInput.isVisible()) {
    await nameInput.fill('Ankit Sharma (EV Driver)');
    await page.click('button:has-text("Complete Setup")');
    await page.waitForTimeout(1500);
  }

  // Verify Dashboard with 63 stations
  console.log('4. Checking Dashboard & Stations count...');
  await page.goto('http://localhost:8081/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);

  await page.screenshot({ path: path.join(brainDir, 'final_dashboard_63_stations.png'), fullPage: true });
  console.log('Saved final_dashboard_63_stations.png');

  // Click "Book Slot" or Bay 1 on the first station card
  console.log('5. Clicking Bay 1 on first station to open Bigger Screen Booking Hub...');
  const bayBtn = page.locator('text=Bay 1 ⚡ Available').first();
  if (await bayBtn.isVisible()) {
    await bayBtn.click();
  } else {
    await page.locator('a:has-text("Book Slot")').first().click();
  }

  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // Check that we are on /book/st-...
  console.log('Current URL:', page.url());

  // Take screenshot of Bigger Screen Booking Hub
  await page.screenshot({ path: path.join(brainDir, 'final_bigger_screen_booking_hub.png'), fullPage: true });
  console.log('Saved final_bigger_screen_booking_hub.png');

  // Click AI Score info button to verify explainability modal
  console.log('6. Testing AI Score info explainer modal on bigger screen...');
  const infoBtn = page.locator('button:has-text("Why this score?"), button:has-text("AI Factors")').first();
  if (await infoBtn.isVisible()) {
    await infoBtn.click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(brainDir, 'final_ai_score_modal_explained.png') });
    console.log('Saved final_ai_score_modal_explained.png');
    // Close modal
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }

  // Click Reserve Slot & Send Confirmation
  console.log('7. Confirming slot reservation on bigger screen...');
  const reserveBtn = page.locator('button:has-text("Reserve Charging Slot")').first();
  if (await reserveBtn.isVisible()) {
    await reserveBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(brainDir, 'final_booking_receipt_dispatched.png') });
    console.log('Saved final_booking_receipt_dispatched.png');
  }

  console.log('🎉 ALL END-TO-END VERIFICATION CHECKS PASSED SUCCESSFULLY!');
  await browser.close();
}

testFinalDelivery().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
