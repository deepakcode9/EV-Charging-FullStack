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
    viewport: { width: 1360, height: 950 },
    permissions: ['geolocation'],
    geolocation: { latitude: 28.5678, longitude: 77.3210 }, // Sector 18 Noida
  });

  const page = await context.newPage();

  // Navigate to 8081 and inject token
  await page.goto('http://localhost:8081/auth');
  await page.evaluate((tok) => {
    localStorage.setItem('ev_auth_token', tok);
    localStorage.setItem('has_seen_ev_tutorial', 'true');
  }, token);

  console.log('Navigating to http://localhost:8081/dashboard...');
  await page.goto('http://localhost:8081/dashboard');
  await page.waitForTimeout(3000);

  // Scroll down slightly so the map and carousel are perfectly in view
  await page.evaluate(() => window.scrollBy(0, 200));
  await page.waitForTimeout(1000);

  // Take full desktop dashboard view with map centered
  await page.screenshot({ path: path.join(artifactDir, 'map_full_desktop_carousel.png') });
  console.log('Saved map_full_desktop_carousel.png');

  // Click on the first station chip in the carousel to see the selected station drawer
  try {
    const stationChip = page.locator('button:has-text("slots")').first();
    if (await stationChip.isVisible()) {
      await stationChip.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(artifactDir, 'map_selected_card_visible.png') });
      console.log('Saved map_selected_card_visible.png');
    }
  } catch (e) {
    console.log('Error clicking chip:', e.message);
  }

  // Mobile layout capture (390x844)
  console.log('Capturing mobile view...');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.scrollBy(0, 180));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(artifactDir, 'map_mobile_carousel_centered.png') });
  console.log('Saved map_mobile_carousel_centered.png');

  await browser.close();
  console.log('Screenshots captured successfully!');
}

run().catch(console.error);
