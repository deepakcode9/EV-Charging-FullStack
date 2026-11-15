const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createBackend } = require('./server.cjs');

test('Booking Slot Page API Reliability Suite', async (t) => {
  process.env.NODE_ENV = 'test';
  const mailer = {
    async sendMail(opts) {
      return { messageId: 'mock-mail-id', accepted: [opts.to] };
    },
    verify: async () => true,
    isReal: false
  };

  const app = createBackend({
    env: { ...process.env, JWT_SECRET: 'test-jwt-secret-key-for-test-32char' },
    mailer
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://localhost:${port}`;

  t.after(() => {
    server.close();
  });

  // Ensure a dedicated test station with ample slots exists
  const { loadDb, saveDb } = require('./db.cjs');
  const db = loadDb();
  // Clear past test bookings for this test station so slots don't saturate across test runs
  db.bookings = (db.bookings || []).filter(b => b.station_id !== 'st-test-hub-reliability');
  let testStation = (db.stations || []).find(s => s.id === 'st-test-hub-reliability');
  if (!testStation) {
    testStation = {
      id: 'st-test-hub-reliability',
      name: 'Central Multi-Bay EV Supercharger Hub',
      location: 'Connaught Place, New Delhi',
      latitude: 28.6304,
      longitude: 77.2177,
      total_slots: 20,
      available_slots: 20,
      charging_speed: 'ultra',
      current_load: 0,
      price_per_unit: 15,
      waiting_time: 0,
      is_active: true,
      max_power_kw: 120,
      standards: ['CCS-II', 'Type-II AC', 'Bharat DC-001'],
      vehicle_classes: ['car', 'two_wheeler']
    };
    db.stations.unshift(testStation);
  } else {
    testStation.total_slots = 20;
    testStation.available_slots = 20;
  }
  saveDb(db);

  await t.test('1. Guest Booking: Reserving slot without auth token succeeds with 201 (NEVER returns 401)', async () => {
    // Book 5 hours in future so there are zero overlapping bookings
    const futureTime = new Date(Date.now() + 5 * 3600 * 1000).toISOString();

    const res = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        station_id: testStation.id,
        booking_time: futureTime,
        charging_duration: 60,
        bay_number: 1,
        plug_type: 'CCS-2 DC Fast (60kW)',
        vehicle_type: 'car',
        user_name: 'Rahul Sharma',
        user_email: 'rahul.ev@test.com'
      })
    });

    const data = await res.json();
    assert.equal(res.status, 201, `Expected 201 Created, got ${res.status}: ${JSON.stringify(data)}`);
    assert.equal(data.success, true);
    assert.ok(data.booking);
    assert.equal(data.booking.user_name, 'Rahul Sharma');
    assert.equal(data.booking.plug_type, 'CCS-2 DC Fast (60kW)');
    assert.equal(data.booking.bay_number, 1);
  });

  await t.test('2. "Now" Immediate Booking: Allows same-minute booking within 10-minute grace window', async () => {
    const immediateTime = new Date(Date.now() - 30000).toISOString();

    const res = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        station_id: testStation.id,
        booking_time: immediateTime,
        charging_duration: 30,
        bay_number: 1,
        plug_type: 'CCS-2 DC Fast (25kW)',
        vehicle_type: 'car',
        user_name: 'Deepak',
        user_email: 'deepak.ev@test.com'
      })
    });

    const data = await res.json();
    assert.equal(res.status, 201, `Immediate booking should succeed within grace period, got ${res.status}: ${JSON.stringify(data)}`);
    assert.equal(data.success, true);
    assert.equal(data.booking.status, 'confirmed');
  });

  await t.test('3. Vehicle Type & Connector Preservation: Correctly records 2-wheeler LEV bookings', async () => {
    const futureTime = new Date(Date.now() + 30 * 60000).toISOString();

    const res = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        station_id: testStation.id,
        booking_time: futureTime,
        charging_duration: 60,
        bay_number: 1,
        plug_type: 'LEV DC (2-Wheeler / Ather)',
        vehicle_type: 'two_wheeler',
        user_name: 'Ather Driver',
        user_email: 'driver.ather@test.com'
      })
    });

    const data = await res.json();
    assert.equal(res.status, 201, `Expected 201, got ${res.status}: ${JSON.stringify(data)}`);
    assert.equal(data.booking.vehicle_type, 'two_wheeler');
    assert.equal(data.booking.plug_type, 'LEV DC (2-Wheeler / Ather)');
  });
});
