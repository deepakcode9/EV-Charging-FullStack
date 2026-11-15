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

  await page.goto('http://localhost:8081/auth');
  await page.evaluate((tok) => {
    localStorage.setItem('ev_auth_token', tok);
    localStorage.setItem('has_seen_ev_tutorial', 'true');
  }, token);

  console.log('Opening dashboard...');
  await page.goto('http://localhost:8081/dashboard');
  await page.waitForTimeout(3000);

  // Scroll down so map is in view
  await page.evaluate(() => window.scrollBy(0, 220));
  await page.waitForTimeout(1000);

  // Find the first station chip in the carousel and click it
  console.log('Clicking on Tata Power EZ Charge chip in carousel...');
  const firstChip = page.locator('button:has-text("Tata Power EZ Charge")').first();
  await firstChip.click();
  await page.waitForTimeout(2000);

  // Take screenshot with selected drawer active
  await page.screenshot({ path: path.join(artifactDir, 'map_with_selected_station_drawer.png') });
  console.log('Saved map_with_selected_station_drawer.png');

  // Also test Auth Step 3 Profile Screen
  console.log('Testing Auth Step 3 profile view...');
  await page.goto('http://localhost:8081/auth');
  await page.waitForTimeout(1000);

  // Fill in email
  await page.locator('input#email').fill('driver@evcharge.in');
  await page.click('button:has-text("Send Verification Code")');
  await page.waitForTimeout(1500);

  await page.screenshot({ path: path.join(artifactDir, 'auth_step2_otp_screen.png') });
  console.log('Saved auth_step2_otp_screen.png');

  await browser.close();
  console.log('Done!');
}

run().catch(console.error);
