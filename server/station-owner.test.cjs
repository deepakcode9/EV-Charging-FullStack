const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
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

test('Station Owner & CPO Multi-Tenant Operations Suite', async (t) => {
  const tmpDir = path.join(os.tmpdir(), `test-cpo-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  const dbFile = path.join(tmpDir, 'db.json');

  // Copy current db so we have the full stations inventory
  const prodDb = path.join(__dirname, 'data', 'db.json');
  fs.copyFileSync(prodDb, dbFile);

  const env = {
    NODE_ENV: 'test',
    JWT_SECRET: 'test_jwt_secret_station_owner_portal_32chars!',
    OTP_SECRET: 'test_otp_secret_station_owner_portal_32chars!',
    FRONTEND_URL: 'http://localhost:8081',
    ADMIN_EMAILS: 'admin@evcharge.in',
    STATION_OWNER_EMAILS: 'owner@evcharge.in,tatapower@cpo.ev,bpcl@cpo.ev,ather@cpo.ev'
  };

  const mailer = mockMailer();
  const app = createBackend({ env, dbFile, mailer });
  const port = await getFreePort();

  const server = await new Promise((resolve) => {
    const s = app.listen(port, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${port}`;

  let tataToken = '';
  let bpclToken = '';
  let atherToken = '';
  let createdStationId = '';

  t.after(() => {
    server.close();
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  });

  await t.test('1. Pre-built CPO Credentials Directory: Exposes public accounts list', async () => {
    const res = await request(baseUrl, '/api/auth/cpo-accounts');
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.ok(Array.isArray(res.data.accounts));
    assert.ok(res.data.accounts.length >= 10);

    const tataAcc = res.data.accounts.find(a => a.cpo === 'Tata Power EZ Charge');
    assert.ok(tataAcc, 'Tata Power account exists in CPO directory');
    assert.equal(tataAcc.email, 'tatapower@cpo.ev');
    assert.equal(tataAcc.passwordHint, 'TataPower@2025');
  });

  await t.test('2. CPO Authentication: Unique pre-built login for Tata Power, BPCL, Ather Grid', async () => {
    // Tata Power Login
    const tataLogin = await request(baseUrl, '/api/auth/v2/login', {
      method: 'POST',
      body: {
        email: 'tatapower@cpo.ev',
        password: 'TataPower@2025'
      }
    });

    assert.equal(tataLogin.status, 200);
    assert.equal(tataLogin.data.success, true);
    assert.ok(tataLogin.data.token);
    assert.equal(tataLogin.data.user.role, 'station_owner');
    assert.equal(tataLogin.data.user.cpo, 'Tata Power EZ Charge');
    tataToken = tataLogin.data.token;

    // BPCL Login
    const bpclLogin = await request(baseUrl, '/api/auth/v2/login', {
      method: 'POST',
      body: {
        email: 'bpcl@cpo.ev',
        password: 'Bpcl@2025'
      }
    });

    assert.equal(bpclLogin.status, 200);
    assert.equal(bpclLogin.data.success, true);
    assert.equal(bpclLogin.data.user.role, 'station_owner');
    assert.equal(bpclLogin.data.user.cpo, 'BPCL');
    bpclToken = bpclLogin.data.token;

    // Ather Grid 2-Wheeler Login
    const atherLogin = await request(baseUrl, '/api/auth/v2/login', {
      method: 'POST',
      body: {
        email: 'ather@cpo.ev',
        password: 'AtherGrid@2025'
      }
    });

    assert.equal(atherLogin.status, 200);
    assert.equal(atherLogin.data.success, true);
    assert.equal(atherLogin.data.user.role, 'station_owner');
    assert.equal(atherLogin.data.user.cpo, 'Ather Grid');
    atherToken = atherLogin.data.token;
  });

  await t.test('3. Station Owner Inventory: GET /api/owner/stations returns CPO-isolated stations & metrics', async () => {
    const res = await request(baseUrl, '/api/owner/stations', {
      headers: {
        'Authorization': `Bearer ${tataToken}`
      }
    });

    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.equal(res.data.cpo, 'Tata Power EZ Charge');
    assert.ok(res.data.metrics.total_stations >= 1000);
    assert.ok(res.data.metrics.total_slots > 0);
    assert.ok(Array.isArray(res.data.stations));
    
    // Check that stations belong to Tata Power
    const sample = res.data.stations[0];
    assert.ok(sample.cpo === 'Tata Power EZ Charge' || sample.operator === 'Tata Power EZ Charge' || sample.name.includes('Tata Power'));
  });

  await t.test('4. Add Station: POST /api/stations creates new charging station for logged-in CPO', async () => {
    const payload = {
      name: 'Tata Power Supercharging Hub - Sector 62 Noida',
      location: 'Block B, Sector 62, Noida, Uttar Pradesh 201309',
      address: 'Block B, Sector 62',
      city: 'Noida',
      district: 'Gautam Buddha Nagar',
      state: 'Uttar Pradesh',
      pincode: '201309',
      latitude: 28.6280,
      longitude: 77.3649,
      total_slots: 6,
      available_slots: 6,
      charging_speed: 'Ultra Fast',
      price_per_unit: 19.5,
      vehicle_classes: ['car'],
      standards: ['CCS-2'],
      chargers: [
        {
          id: 'ch-noida-60kw',
          type: 'CCS-2',
          standard: 'CCS-2',
          power_kw: 60,
          status: 'available',
          count: 6
        }
      ],
      amenities: ['Restroom', 'Cafe', '24/7 Security Guard', 'WiFi'],
      is_active: true
    };

    const res = await request(baseUrl, '/api/stations', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${tataToken}`
      },
      body: payload
    });

    assert.equal(res.status, 201);
    assert.equal(res.data.success, true);
    assert.ok(res.data.station);
    assert.equal(res.data.station.name, payload.name);
    assert.equal(res.data.station.cpo, 'Tata Power EZ Charge');
    assert.equal(res.data.station.total_slots, 6);
    assert.equal(res.data.station.price_per_unit, 19.5);
    createdStationId = res.data.station.id;
    assert.ok(createdStationId, 'Station ID returned');
  });

  await t.test('5. Show Bookings in Area: GET /api/bookings returns area reservations with rich metadata', async () => {
    const res = await request(baseUrl, '/api/bookings', {
      headers: {
        'Authorization': `Bearer ${tataToken}`
      }
    });

    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.data));
    assert.ok(res.data.length > 0, 'Station owner has bookings');

    const firstBooking = res.data[0];
    assert.ok(firstBooking.id);
    assert.ok(firstBooking.station_name);
    assert.ok(firstBooking.station_location);
    assert.ok(firstBooking.plug_type);
    assert.ok(firstBooking.booking_time);
  });

  await t.test('6. Delete Station: DELETE /api/stations/:id removes station from database', async () => {
    assert.ok(createdStationId, 'Target station ID exists');

    const res = await request(baseUrl, `/api/stations/${createdStationId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${tataToken}`
      }
    });

    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);

    // Verify deletion: query station details
    const verifyRes = await request(baseUrl, `/api/stations/${createdStationId}`);
    assert.equal(verifyRes.status, 404, 'Deleted station no longer exists');
  });
});
