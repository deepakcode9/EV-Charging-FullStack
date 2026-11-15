const { chromium } = require('@playwright/test');
const jwt = require('jsonwebtoken');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function run() {
  const artifactDir = path.resolve('C:/Users/Ankit/.gemini/antigravity/brain/d1b1f8c5-3ef7-44e1-85a0-87e873b50a43');
  const secret = process.env.JWT_SECRET;

  const token = jwt.sign(
    { id: 'driver-01', email: 'driver@evcharge.in', role: 'driver' },
    secret,
    { algorithm: 'HS256', issuer: 'ev-charge', audience: 'ev-charge-web', expiresIn: '1d' }
  );

  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });

  const context = await browser.newContext({
    viewport: { width: 1300, height: 950 },
    permissions: ['geolocation'],
    geolocation: { latitude: 28.5678, longitude: 77.3210 }, // Sector 18 Noida
  });

  const page = await context.newPage();

  // Navigate to 8081 and inject token & dismiss tutorial
  await page.goto('http://localhost:8081/auth');
  await page.evaluate((tok) => {
    localStorage.setItem('ev_auth_token', tok);
    localStorage.setItem('has_seen_ev_tutorial', 'true');
  }, token);

  console.log('Navigating to http://localhost:8081/dashboard...');
  await page.goto('http://localhost:8081/dashboard');
  await page.waitForTimeout(2500);

  // Scroll into view of the map
  const mapEl = page.locator('.isolate.relative').first();
  await mapEl.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);

  // Take screenshot of the map component with carousel
  await mapEl.screenshot({ path: path.join(artifactDir, 'interactive_station_map.png') });
  console.log('Saved interactive_station_map.png');

  // Click on a station in the bottom carousel to select it
  try {
    const stationChip = page.locator('button:has-text("slots")').first();
    if (await stationChip.isVisible()) {
      await stationChip.click();
      await page.waitForTimeout(1500);
      await mapEl.screenshot({ path: path.join(artifactDir, 'station_selected_preview_card.png') });
      console.log('Saved station_selected_preview_card.png');
    }
  } catch (e) {
    console.log('Error selecting station chip:', e.message);
  }

  // Mobile viewport test (390x844)
  console.log('Testing mobile layout...');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1000);
  await mapEl.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  await mapEl.screenshot({ path: path.join(artifactDir, 'mobile_station_map_carousel.png') });
  console.log('Saved mobile_station_map_carousel.png');

  await browser.close();
  console.log('Finished testing dashboard map successfully!');
}

run().catch(console.error);
