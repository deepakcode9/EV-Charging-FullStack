process.env.NODE_ENV = 'test';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const { createBackend } = require('./server.cjs');

function getFreePort() {
  return new Promise((resolve) => {
    const s = http.createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

function mockMailer() {
  return {
    sent: [],
    async verify() { return true; },
    async sendMail(opts) {
      this.sent.push(opts);
      return { accepted: [opts.to], rejected: [], messageId: `<mock-${Date.now()}@evcharge.in>` };
    },
    close() {}
  };
}

async function request(baseUrl, pathname, options = {}) {
  const url = new URL(pathname, baseUrl);
  const headers = { ...(options.headers || {}) };
  let body = options.body;
  if (body && typeof body === 'object' && !(body instanceof Buffer)) {
    body = JSON.stringify(body);
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url.href, {
    method: options.method || 'GET',
    headers,
    body
  });

  const contentType = res.headers.get('content-type') || '';
  let data;
  if (contentType.includes('application/json')) {
    data = await res.json();
  } else {
    data = await res.text();
  }

  return { status: res.status, headers: res.headers, data };
}

test('EV Charging Session Auto-Start & Zero-401 Driver Telemetry Suite', async (t) => {
  const tmpDir = path.join(__dirname, 'data', `test-autostart-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  const dbFile = path.join(tmpDir, 'db.json');

  const initialDb = {
    users: [
      {
        id: 'usr-auto-driver',
        email: 'autodriver@evcharge.in',
        password_hash: 'mockhash',
        role: 'driver',
        full_name: 'Auto Plug EV Driver',
        email_verified_at: new Date().toISOString()
      }
    ],
    stations: [
      {
        id: 'station-auto-1',
        name: 'Auto-Start Supercharger Bay',
        location: 'Connaught Place, New Delhi',
        latitude: 28.6315,
        longitude: 77.2167,
        total_slots: 4,
        available_slots: 4,
        charging_speed: 'ultra',
        price_per_unit: 18,
        power_output_kw: 150,
        status: 'Active'
      }
    ],
    sessions: [],
    wallets: []
  };

  fs.writeFileSync(dbFile, JSON.stringify(initialDb, null, 2), 'utf8');

  const env = {
    NODE_ENV: 'test',
    JWT_SECRET: 'test-jwt-secret-at-least-32-chars-long-strictly-private',
    OTP_SECRET: 'test-otp-secret-at-least-32-chars-long-strictly-private',
    FRONTEND_URL: 'http://localhost:8081',
    ADMIN_EMAILS: 'admin@evcharge.in',
    STATION_OWNER_EMAILS: 'owner@evcharge.in'
  };

  const mailer = mockMailer();
  const app = createBackend({ env, dbFile, mailer });
  const port = await getFreePort();

  const server = await new Promise((resolve) => {
    const s = app.listen(port, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${port}`;

  t.after(() => {
    server.close();
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  });

  let activeSessionId = '';

  await t.test('1. Hardware Plug Auto-Start without Token: NEVER returns 401 Unauthorized', async () => {
    // Calling POST /api/sessions/start without any Authorization header or cookie
    const res = await request(baseUrl, '/api/sessions/start', {
      method: 'POST',
      body: {
        stationId: 'station-auto-1',
        bay: 1,
        vehicleModel: 'Hyundai Ioniq 5 (72.6 kWh)',
        initialSoc: 32,
        targetSoc: 85
      }
    });

    assert.equal(res.status, 201, 'Must return 201 Created (never 401 Unauthorized)');
    assert.equal(res.data.success, true);
    assert.ok(res.data.session.id, 'Session ID must be generated');
    assert.equal(res.data.session.status, 'active');
    assert.equal(res.data.session.battery_soc_percent, 32);
    assert.equal(res.data.session.station_id, 'station-auto-1');
    assert.equal(res.data.session.vehicle_model, 'Hyundai Ioniq 5 (72.6 kWh)');

    activeSessionId = res.data.session.id;
  });

  await t.test('2. Query Active Session without Token: Seamlessly discovers active plug session', async () => {
    const res = await request(baseUrl, '/api/sessions/active', {
      method: 'GET'
    });

    assert.equal(res.status, 200);
    assert.equal(res.data.active, true);
    assert.equal(res.data.session.id, activeSessionId);
    assert.equal(res.data.session.status, 'active');
  });

  await t.test('3. Accurate Power Supply & Driving Range Telemetry Ingestion', async () => {
    const res = await request(baseUrl, `/api/sessions/${activeSessionId}/telemetry`, {
      method: 'POST',
      body: {
        energyIncrementKwh: 3.5,
        currentPowerKw: 120.0,
        voltageV: 400,
        amps: 300,
        socPercent: 45.5
      }
    });

    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.equal(res.data.session.current_energy_kwh, 3.5);
    assert.equal(res.data.session.current_power_kw, 120.0);
    assert.equal(res.data.session.current_voltage_v, 400);
    assert.equal(res.data.session.current_amps, 300);
    assert.equal(res.data.session.battery_soc_percent, 45.5);
  });

  await t.test('4. Stop Session without Token: Finalizes invoice with zero 401 Unauthorized', async () => {
    const res = await request(baseUrl, `/api/sessions/${activeSessionId}/stop`, {
      method: 'POST'
    });

    assert.equal(res.status, 200, 'Stop session must succeed without 401');
    assert.equal(res.data.success, true);
    assert.equal(res.data.session.status, 'completed');
    assert.ok(res.data.session.transaction_id.startsWith('TXN-'));
  });

  await t.test('5. Digital Tax Invoice: Official GST CDR generated cleanly without auth block', async () => {
    const res = await request(baseUrl, `/api/sessions/${activeSessionId}/invoice`, {
      method: 'GET'
    });

    assert.equal(res.status, 200);
    assert.ok(res.data.invoice_number.startsWith('INV-EV-'));
    assert.equal(res.data.status, 'PAID');
    assert.ok(res.data.tax_breakup.total_payable_inr > 0);
  });
});
