const { chromium } = require('@playwright/test');
const path = require('path');

async function testAll() {
  const artifactDir = path.resolve('C:/Users/Ankit/.gemini/antigravity/brain/d1b1f8c5-3ef7-44e1-85a0-87e873b50a43');
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });

  const page = await browser.newPage({
    viewport: { width: 1400, height: 950 },
    geolocation: { latitude: 28.5678, longitude: 77.3210 }, // Sector 18 Noida
    permissions: ['geolocation']
  });

  console.log('=== TEST 1: Login & OTP Verification ===');
  await page.goto('http://localhost:8081/auth', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Fill in email
  await page.fill('input#email', 'driver.noida@evcharge.in');
  await page.click('button:has-text("Send OTP")');
  await page.waitForSelector('text=Verify Your Email', { timeout: 10000 });
  await page.waitForTimeout(1000);

  // Take screenshot of OTP screen
  await page.screenshot({ path: path.join(artifactDir, 'feature_login_otp_screen.png') });
  console.log('Saved feature_login_otp_screen.png');

  // Click Auto-Fill or enter code
  await page.click('button:has-text("Auto-Fill")');
  await page.waitForTimeout(500);

  // Click Verify OTP
  await page.click('button:has-text("Verify OTP")');
  await page.waitForTimeout(2000);

  // If profile setup appears
  const isProfile = await page.$('text=Complete Your Profile');
  if (isProfile) {
    await page.fill('input#name', 'Noida EV Driver');
    await page.click('button:has-text("Complete Setup")');
    await page.waitForTimeout(2000);
  }

  console.log('=== TEST 2: Dashboard with Noida Stations & AI Score Info Button ===');
  await page.waitForSelector('text=Dashboard', { timeout: 10000 });
  await page.waitForTimeout(1500);

  // Take screenshot of Dashboard with Noida stations
  await page.screenshot({ path: path.join(artifactDir, 'feature_dashboard_noida_stations.png') });
  console.log('Saved feature_dashboard_noida_stations.png');

  // Click "How AI calculates this?" button on one of the station cards
  const aiInfoBtn = await page.waitForSelector('button:has-text("How AI calculates this?")', { timeout: 5000 });
  await aiInfoBtn.click();
  await page.waitForSelector('text=Machine Learning Explainability', { timeout: 5000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(artifactDir, 'feature_ai_score_modal.png') });
  console.log('Saved feature_ai_score_modal.png');

  // Close the AI explainability modal
  await page.click('button:has-text("Understood")');
  await page.waitForTimeout(600);

  console.log('=== TEST 3: Slot Booking Page with Large Map & Live ETA ===');
  // Find a DLF Mall or Sector 18 station and click Book Slot
  await page.click('text=Book Slot >> nth=0');
  await page.waitForSelector('text=Live Transit ETA:', { timeout: 10000 });
  await page.waitForTimeout(1500);

  // Capture the full booking page showing large map and ETA
  await page.screenshot({ path: path.join(artifactDir, 'feature_booking_page_large_map_eta.png') });
  console.log('Saved feature_booking_page_large_map_eta.png');

  // Select Bay 2
  const bay2 = await page.$('button:has-text("Bay 2")');
  if (bay2) await bay2.click();

  // Click Quick time +30 Mins
  await page.click('button:has-text("+30 Mins")');
  await page.waitForTimeout(500);

  // Click Confirm & Book Charging Slot
  await page.click('button:has-text("Confirm & Book Charging Slot")');
  await page.waitForSelector('text=Booking Confirmed!', { timeout: 10000 });
  await page.waitForTimeout(1000);

  // Capture Booking Confirmed
  await page.screenshot({ path: path.join(artifactDir, 'feature_booking_confirmed.png') });
  console.log('Saved feature_booking_confirmed.png');

  await browser.close();
  console.log('ALL NEW FEATURES VERIFIED SUCCESSFULLY WITH HIGH-RESOLUTION SCREENSHOTS!');
}

testAll().catch(e => {
  console.error('Test error:', e);
  process.exit(1);
});
