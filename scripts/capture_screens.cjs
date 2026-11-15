const { chromium } = require('@playwright/test');
const path = require('path');

async function captureAll() {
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

  // 1. Auth Page
  console.log('1. Navigating to /auth...');
  await page.goto('http://localhost:8081/auth', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(artifactDir, 'screen_auth_complete.png') });
  console.log('Saved screen_auth_complete.png');

  // 2. Click Driver Demo
  console.log('2. Clicking Driver Demo button...');
  await page.click('button:has-text("Driver Demo")');
  await page.waitForSelector('text=Active Tracking', { timeout: 10000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(artifactDir, 'screen_driver_dashboard.png') });
  console.log('Saved screen_driver_dashboard.png');

  // 3. Stations Page with Live Map
  console.log('3. Navigating to /stations...');
  await page.goto('http://localhost:8081/stations', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(artifactDir, 'screen_stations_map.png') });
  console.log('Saved screen_stations_map.png');

  // 4. Station Detail with ML Predictions & Booking
  console.log('4. Navigating to first station detail...');
  await page.goto('http://localhost:8081/stations/del-01', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(artifactDir, 'screen_station_detail.png') });
  console.log('Saved screen_station_detail.png');

  // 5. Bookings Page with Schedule View
  console.log('5. Navigating to /bookings...');
  await page.goto('http://localhost:8081/bookings', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(artifactDir, 'screen_driver_bookings.png') });
  console.log('Saved screen_driver_bookings.png');

  // 6. Station Owner Demo & Admin Dashboard
  console.log('6. Navigating to /auth and clicking Owner Demo...');
  await page.goto('http://localhost:8081/auth', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.click('button:has-text("Owner Demo")');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(artifactDir, 'screen_owner_admin.png') });
  console.log('Saved screen_owner_admin.png');

  await browser.close();
  console.log('All detailed screenshots captured successfully!');
}

captureAll().catch(err => {
  console.error(err);
  process.exit(1);
});
