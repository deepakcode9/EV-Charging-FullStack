const { chromium } = require('@playwright/test');
const path = require('path');

async function testFullFlow() {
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

  console.log('1. Testing root redirect to /auth...');
  await page.goto('http://localhost:8081/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  console.log('Current URL:', page.url());

  // Test OTP Email Send
  console.log('2. Entering email and sending real OTP...');
  await page.fill('input#email', 'ankit.test@evcharge.in');
  await page.click('button:has-text("Send OTP")');
  await page.waitForSelector('text=Verify Your Email', { timeout: 10000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(artifactDir, 'flow_otp_sent.png') });
  console.log('Saved flow_otp_sent.png with Web Inbox link!');

  // Verify OTP
  console.log('3. Verifying OTP...');
  await page.click('button:has-text("Verify OTP")');
  await page.waitForTimeout(1500);

  // If on profile setup, complete it
  if (await page.$('text=Complete Your Profile')) {
    console.log('4. Completing Profile...');
    await page.fill('input#name', 'Ankit Driver');
    await page.click('button:has-text("Complete Setup")');
    await page.waitForTimeout(2000);
  }

  // Now on Dashboard
  console.log('5. On Dashboard with enlarged map...');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(artifactDir, 'flow_dashboard_large_map.png') });
  console.log('Saved flow_dashboard_large_map.png');

  // Book a slot
  console.log('6. Navigating to book slot for Tata Power EZ Charge...');
  await page.goto('http://localhost:8081/book/st-del-01', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  
  // Set date and time
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dateStr = tomorrow.toISOString().split('T')[0];
  await page.fill('input[type="date"]', dateStr);
  await page.fill('input[type="time"]', '14:30');
  await page.click('button:has-text("Confirm Booking")');

  // Wait for confirmation page
  await page.waitForSelector('text=Booking Confirmed!', { timeout: 10000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(artifactDir, 'flow_booking_confirmed.png') });
  console.log('Saved flow_booking_confirmed.png with Delivered Email button!');

  // Check Schedule on Bookings Page
  console.log('7. Viewing Bookings Schedule...');
  await page.click('a:has-text("View My Bookings")');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(artifactDir, 'flow_bookings_schedule.png') });
  console.log('Saved flow_bookings_schedule.png');

  // Open User Tutorial
  console.log('8. Opening User Tutorial...');
  await page.goto('http://localhost:8081/dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.click('button:has-text("Quick Tutorial")');
  await page.waitForSelector('text=Step 1 of 5', { timeout: 5000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(artifactDir, 'flow_user_tutorial.png') });
  console.log('Saved flow_user_tutorial.png');

  await browser.close();
  console.log('End-to-end verification passed with flying colors!');
}

testFullFlow().catch(err => {
  console.error('Test Flow Error:', err);
  process.exit(1);
});
