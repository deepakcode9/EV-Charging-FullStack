const { chromium } = require('@playwright/test');
const path = require('path');

async function testAndCapture() {
  const artifactDir = path.resolve('C:/Users/Ankit/.gemini/antigravity/brain/d1b1f8c5-3ef7-44e1-85a0-87e873b50a43');
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 850 },
    permissions: ['geolocation'],
    geolocation: { latitude: 28.6139, longitude: 77.2090 }, // New Delhi
  });

  const page = await context.newPage();

  console.log('1. Testing Dashboard Map on Dell (http://localhost:3000/dashboard)...');
  try {
    await page.goto('http://localhost:3000/dashboard', { waitUntil: 'networkidle', timeout: 15000 });
  } catch (e) {
    console.log('Navigated with potential timeout:', e.message);
  }
  await page.waitForTimeout(2500);

  // Take screenshot of Map on Dashboard
  await page.screenshot({ path: path.join(artifactDir, 'map_user_friendly_carousel.png') });
  console.log('Captured map_user_friendly_carousel.png');

  // Click on one of the station pills in the carousel to select it
  try {
    const stationButton = page.locator('button:has-text("slots")').first();
    if (await stationButton.isVisible()) {
      await stationButton.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(artifactDir, 'map_station_selected_card.png') });
      console.log('Captured map_station_selected_card.png');
    }
  } catch (err) {
    console.log('Carousel click error:', err.message);
  }

  // Test Mobile View of the Map
  console.log('2. Testing Mobile view (390x844)...');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(artifactDir, 'map_mobile_view.png') });
  console.log('Captured map_mobile_view.png');

  // 3. Test Auth Page Step 3 Profile Details Screen
  console.log('3. Testing Auth Page Profile Step...');
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto('http://localhost:3000/auth', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Type an email and click Send OTP
  try {
    const input = page.locator('input[type="text"], input[type="email"]').first();
    await input.fill('testdriver@example.com');
    const sendBtn = page.locator('button:has-text("Send Verification Code")');
    if (await sendBtn.isVisible()) {
      await sendBtn.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(artifactDir, 'auth_step2_otp_waiting.png') });
      console.log('Captured auth_step2_otp_waiting.png');
    }
  } catch (err) {
    console.log('Auth step test notice:', err.message);
  }

  // Let's also check localhost:8081 dashboard
  console.log('4. Testing Standalone localhost:8081...');
  try {
    await page.goto('http://localhost:8081/dashboard', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(artifactDir, 'standalone_8081_map.png') });
    console.log('Captured standalone_8081_map.png');
  } catch (err) {
    console.log('Standalone 8081 capture notice:', err.message);
  }

  await browser.close();
  console.log('All tests and captures completed!');
}

testAndCapture().catch(console.error);
