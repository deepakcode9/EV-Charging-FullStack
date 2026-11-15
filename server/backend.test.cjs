const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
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

test('Comprehensive EV CSMS Backend Suite', async (t) => {
  const tmpDir = path.join(__dirname, 'data', `test-backend-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  const dbFile = path.join(tmpDir, 'db.json');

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

  const { loadDb: loadTestDb, saveDb: saveTestDb } = require('./db.cjs');
  const tdb = loadTestDb(dbFile);
  if (!tdb.stations || tdb.stations.length === 0) {
    tdb.stations = [{
      id: 'st-test-01',
      name: 'Test Fast Charging Hub',
      location: 'Connaught Place, New Delhi',
      latitude: 28.6304,
      longitude: 77.2177,
      total_slots: 6,
      available_slots: 4,
      charging_speed: 'ultra',
      current_load: 33,
      price_per_unit: 14,
      waiting_time: 0,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }];
    saveTestDb(tdb, dbFile);
  }

  let driverToken = '';
  let adminToken = '';
  let sampleStationId = '';

  await t.test('1. OpenAPI Specification & Swagger UI Documentation', async () => {
    const specRes = await request(baseUrl, '/api/openapi.json');
    assert.equal(specRes.status, 200);
    assert.equal(specRes.data.openapi, '3.0.3');
    assert.ok(specRes.data.paths['/api/stations']);
    assert.ok(specRes.data.paths['/api/ocpp/boot-notification']);
    assert.ok(specRes.data.paths['/api/wallet']);

    const docsRes = await request(baseUrl, '/api/docs');
    assert.equal(docsRes.status, 200);
    assert.ok(typeof docsRes.data === 'string');
    assert.ok(docsRes.data.includes('SwaggerUIBundle'));
  });

  await t.test('2. User Registration & Role-based Authentication', async () => {
    // Signup Driver
    const signupRes = await request(baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'vikram@evdriver.in',
        password: 'password123',
        full_name: 'Vikram Malhotra',
        phone: '+919876543210',
        vehicle_details: 'Tata Nexon EV Max (40.5 kWh)'
      }
    });
    assert.equal(signupRes.status, 201);
    assert.ok(signupRes.data.token);
    assert.equal(signupRes.data.user.role, 'driver');
    driverToken = signupRes.data.token;

    // Signup Admin
    const adminRes = await request(baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'admin@evcharge.in',
        password: 'adminPassword123',
        full_name: 'Super Admin'
      }
    });
    assert.equal(adminRes.status, 201);
    assert.equal(adminRes.data.user.role, 'admin');
    adminToken = adminRes.data.token;
  });

  await t.test('3. Stations API & Filtering', async () => {
    const stationsRes = await request(baseUrl, '/api/stations');
    assert.equal(stationsRes.status, 200);
    assert.ok(Array.isArray(stationsRes.data));
    assert.ok(stationsRes.data.length > 0);
    sampleStationId = stationsRes.data[0].id;

    // Filter available
    const availRes = await request(baseUrl, '/api/stations?available=true');
    assert.equal(availRes.status, 200);
    assert.ok(availRes.data.every(s => s.available_slots > 0));

    // Station details by ID
    const singleRes = await request(baseUrl, `/api/stations/${sampleStationId}`);
    assert.equal(singleRes.status, 200);
    assert.equal(singleRes.data.id, sampleStationId);
  });

  await t.test('4. OCPP 2.0.1 Protocol Handshake & State Machine', async () => {
    // 4.1 Boot Notification
    const bootRes = await request(baseUrl, '/api/ocpp/boot-notification', {
      method: 'POST',
      body: {
        stationId: sampleStationId,
        chargePointVendor: 'ABB / Delta Electronics',
        chargePointModel: 'Terra 54 Fast DC',
        firmwareVersion: 'v3.8.4'
      }
    });
    assert.equal(bootRes.status, 200);
    assert.equal(bootRes.data.status, 'Accepted');
    assert.equal(bootRes.data.interval, 60);

    // 4.2 Heartbeat
    const hbRes = await request(baseUrl, '/api/ocpp/heartbeat', {
      method: 'POST',
      body: { stationId: sampleStationId }
    });
    assert.equal(hbRes.status, 200);
    assert.equal(hbRes.data.status, 'Accepted');

    // 4.3 Status Notification (Occupied)
    const statusRes = await request(baseUrl, '/api/ocpp/status-notification', {
      method: 'POST',
      body: {
        stationId: sampleStationId,
        connectorId: 1,
        status: 'Occupied'
      }
    });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.data.status, 'Accepted');

    // 4.4 Emergency Unlock Connector
    const unlockRes = await request(baseUrl, '/api/ocpp/unlock-connector', {
      method: 'POST',
      headers: { Authorization: `Bearer ${driverToken}` },
      body: { stationId: sampleStationId, connectorId: 1 }
    });
    assert.equal(unlockRes.status, 200);
    assert.equal(unlockRes.data.status, 'Unlocked');

    // 4.5 OCPP Audit Logs
    const logsRes = await request(baseUrl, '/api/ocpp/logs', {
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    assert.equal(logsRes.status, 200);
    assert.ok(Array.isArray(logsRes.data));
    assert.ok(logsRes.data.length >= 2);
  });

  let activeSessionId = '';

  await t.test('5. Charging Sessions Lifecycle, Telemetry & Invoice CDR', async () => {
    // 5.1 Start Session
    const startRes = await request(baseUrl, '/api/sessions/start', {
      method: 'POST',
      headers: { Authorization: `Bearer ${driverToken}` },
      body: {
        stationId: sampleStationId,
        bay: 1,
        vehicleModel: 'Tata Nexon EV Max',
        initialSoc: 30,
        targetSoc: 80
      }
    });
    assert.equal(startRes.status, 201);
    assert.ok(startRes.data.session.id);
    activeSessionId = startRes.data.session.id;

    // 5.2 Active Session query
    const activeRes = await request(baseUrl, '/api/sessions/active', {
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    assert.equal(activeRes.status, 200);
    assert.equal(activeRes.data.active, true);
    assert.equal(activeRes.data.session.id, activeSessionId);

    // 5.3 Ingest Telemetry
    const telemRes = await request(baseUrl, `/api/sessions/${activeSessionId}/telemetry`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${driverToken}` },
      body: {
        energyIncrementKwh: 12.5,
        currentPowerKw: 50.0,
        voltageV: 402,
        amps: 124,
        socPercent: 61
      }
    });
    assert.equal(telemRes.status, 200);
    assert.equal(telemRes.data.session.current_energy_kwh, 12.5);
    assert.equal(telemRes.data.session.battery_soc_percent, 61);

    // 5.4 Stop Session
    const stopRes = await request(baseUrl, `/api/sessions/${activeSessionId}/stop`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    assert.equal(stopRes.status, 200);
    assert.equal(stopRes.data.session.status, 'completed');
    assert.ok(stopRes.data.session.total_cost > 0);

    // 5.5 Electronic Tax Invoice (CDR)
    const invoiceRes = await request(baseUrl, `/api/sessions/${activeSessionId}/invoice`, {
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    assert.equal(invoiceRes.status, 200);
    assert.ok(invoiceRes.data.invoice_number);
    assert.ok(invoiceRes.data.tax_breakup.total_gst_18_percent >= 0);
    assert.equal(invoiceRes.data.status, 'PAID');
  });

  await t.test('6. Driver Wallet & Balance Top-Up', async () => {
    // Get balance
    const walletRes = await request(baseUrl, '/api/wallet', {
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    assert.equal(walletRes.status, 200);
    assert.ok(Number.isFinite(walletRes.data.balance));

    // Top-up ₹500
    const topupRes = await request(baseUrl, '/api/wallet/topup', {
      method: 'POST',
      headers: { Authorization: `Bearer ${driverToken}` },
      body: { amount: 500, paymentMethod: 'UPI' }
    });
    assert.equal(topupRes.status, 200);
    assert.equal(topupRes.data.success, true);
    assert.ok(topupRes.data.new_balance >= 500);

    // View transactions ledger
    const txnsRes = await request(baseUrl, '/api/wallet/transactions', {
      headers: { Authorization: `Bearer ${driverToken}` }
    });
    assert.equal(txnsRes.status, 200);
    assert.ok(Array.isArray(txnsRes.data));
    assert.ok(txnsRes.data.some(t => t.type === 'credit'));
  });

  await t.test('7. Smart Grid Load Balancing & Telemetry', async () => {
    const gridRes = await request(baseUrl, '/api/grid/metrics');
    assert.equal(gridRes.status, 200);
    assert.equal(gridRes.data.transformer_capacity_kw, 250);
    assert.ok(Number.isFinite(gridRes.data.grid_frequency_hz));
    assert.ok(Number.isFinite(gridRes.data.available_headroom_kw));

    // 24h Demand curve
    const curveRes = await request(baseUrl, '/api/grid/demand-curve');
    assert.equal(curveRes.status, 200);
    assert.ok(Array.isArray(curveRes.data.curve));

    // Throttle parameters update (Admin)
    const throttleRes = await request(baseUrl, '/api/grid/throttle', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { transformerCapacityKw: 300, safetyHeadroomPercent: 20 }
    });
    assert.equal(throttleRes.status, 200);
    assert.equal(throttleRes.data.grid_metrics.transformer_capacity_kw, 300);
  });

  await t.test('8. Station Ratings, Reviews & Incident Reporting', async () => {
    // 8.1 Submit Review
    const reviewRes = await request(baseUrl, `/api/stations/${sampleStationId}/reviews`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${driverToken}` },
      body: {
        rating: 5,
        comment: 'Ultra-fast 60kW charging! Very clean café and clean restrooms nearby.',
        tags: ['Fast DC', 'Clean Restrooms', 'Covered Bay']
      }
    });
    assert.equal(reviewRes.status, 201);
    assert.equal(reviewRes.data.review.rating, 5);

    // 8.2 Get Reviews
    const getReviewsRes = await request(baseUrl, `/api/stations/${sampleStationId}/reviews`);
    assert.equal(getReviewsRes.status, 200);
    assert.ok(getReviewsRes.data.total_reviews >= 1);
    assert.equal(getReviewsRes.data.distribution['5'], 1);

    // 8.3 Report Fault / Maintenance Ticket
    const faultRes = await request(baseUrl, `/api/stations/${sampleStationId}/report-fault`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${driverToken}` },
      body: {
        category: 'cable_damage',
        bay: 2,
        description: 'Gun 2 cable connector latch has minor rubber wear. Charging works but requires firm insertion.'
      }
    });
    assert.equal(faultRes.status, 201);
    assert.ok(faultRes.data.ticket_id);
    const ticketId = faultRes.data.ticket_id;

    // 8.4 Admin View Incidents
    const incRes = await request(baseUrl, '/api/incidents', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(incRes.status, 200);
    assert.ok(incRes.data.some(i => i.id === ticketId));

    // 8.5 Admin Update Ticket Status
    const updateIncRes = await request(baseUrl, `/api/incidents/${ticketId}/status`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { status: 'investigating', resolutionNotes: 'Field technician dispatched to site.' }
    });
    assert.equal(updateIncRes.status, 200);
    assert.equal(updateIncRes.data.incident.status, 'investigating');
  });

  await t.test('9. CPO Executive Business Intelligence & Analytics', async () => {
    const analyticsRes = await request(baseUrl, '/api/analytics/overview', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(analyticsRes.status, 200);
    assert.ok(analyticsRes.data.total_energy_dispensed_kwh > 0);
    assert.ok(analyticsRes.data.total_revenue_inr > 0);
    assert.ok(analyticsRes.data.co2_emissions_offset_kg > 0);
    assert.ok(analyticsRes.data.equivalent_trees_planted > 0);

    // Top stations
    const topRes = await request(baseUrl, '/api/analytics/top-stations');
    assert.equal(topRes.status, 200);
    assert.ok(Array.isArray(topRes.data.top_stations));
  });

  await t.test('10. Real-time Events Status Check', async () => {
    const sseStatus = await request(baseUrl, '/api/events/status');
    assert.equal(sseStatus.status, 200);
    assert.equal(sseStatus.data.status, 'operational');
  });
});
