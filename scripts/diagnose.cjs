const { chromium } = require('@playwright/test');
const jwt = require('jsonwebtoken');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function diagnose() {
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

  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  page.on('console', msg => console.log('[BROWSER CONSOLE]', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('[PAGE ERROR]', err.message));
  page.on('response', resp => {
    if (resp.url().includes('/api/')) {
      console.log('[API RESPONSE]', resp.status(), resp.url());
    }
  });

  await page.goto('http://localhost:8081/auth');
  await page.evaluate((tok) => {
    localStorage.setItem('ev_auth_token', tok);
    localStorage.setItem('has_seen_ev_tutorial', 'true');
  }, token);

  console.log('Navigating to http://localhost:8081/dashboard...');
  await page.goto('http://localhost:8081/dashboard');
  await page.waitForTimeout(4000);

  console.log('Current URL after navigation:', page.url());
  await browser.close();
}

diagnose().catch(console.error);
