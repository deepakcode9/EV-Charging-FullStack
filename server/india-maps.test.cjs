const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { createBackend } = require('./server.cjs');

describe('India EV Directory & Google Maps Services', () => {
  let server;
  let baseUrl;
  let testDbFile;

  test('setup test server', async () => {
    testDbFile = path.join(__dirname, 'data', `test-india-${Date.now()}.json`);
    const defaultData = {
      stations: [
        {
          id: 'test-st-1',
          name: 'Tata Power Hub - Indiranagar',
          location: 'Bengaluru, Karnataka',
          latitude: 12.9784,
          longitude: 77.6408,
          total_slots: 6,
          available_slots: 4,
          charging_speed: 'ultra',
          current_load: 33,
          price_per_unit: 16,
          waiting_time: 2,
          is_active: true,
          operator: 'Tata Power',
          state: 'Karnataka',
          state_code: 'KA',
          city: 'Bengaluru',
          vehicle_classes: ['car', 'two_three_wheeler'],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: 'test-st-2',
          name: 'Jio-bp pulse - Connaught Place',
          location: 'New Delhi, Delhi',
          latitude: 28.6315,
          longitude: 77.2167,
          total_slots: 4,
          available_slots: 2,
          charging_speed: 'superfast',
          current_load: 50,
          price_per_unit: 15,
          waiting_time: 5,
          is_active: true,
          operator: 'Jio-bp',
          state: 'Delhi',
          state_code: 'DL',
          city: 'Delhi',
          vehicle_classes: ['car'],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ],
      users: [],
      bookings: []
    };
    fs.mkdirSync(path.dirname(testDbFile), { recursive: true });
    fs.writeFileSync(testDbFile, JSON.stringify(defaultData));

    const app = createBackend({
      env: {
        NODE_ENV: 'test',
        FRONTEND_URL: 'http://localhost:8081',
        JWT_SECRET: 'test-jwt-secret-12345678901234567890',
        OTP_SECRET: 'test-otp-secret-12345678901234567890'
      },
      dbFile: testDbFile
    });

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  test('1. Maps configuration and Geocoding proxy', async () => {
    // Config endpoint
    const resConfig = await fetch(`${baseUrl}/api/maps/config`);
    assert.equal(resConfig.status, 200);
    const configData = await resConfig.json();
    assert.equal(typeof configData.google_maps_configured, 'boolean');

    // Geocoding endpoint
    const resGeo = await fetch(`${baseUrl}/api/maps/geocode?address=Bengaluru`);
    assert.equal(resGeo.status, 200);
    const geoData = await resGeo.json();
    assert.equal(geoData.success, true);
    assert.ok(Math.abs(geoData.lat - 12.9716) < 0.1);
    assert.ok(Math.abs(geoData.lng - 77.5946) < 0.1);
  });

  test('2. Driving directions and route calculation', async () => {
    const resRoute = await fetch(
      `${baseUrl}/api/maps/directions?originLat=28.6139&originLng=77.2090&destLat=28.5746&destLng=77.3533`
    );
    assert.equal(resRoute.status, 200);
    const routeData = await resRoute.json();
    assert.equal(routeData.success, true);
    assert.ok(routeData.distance_km > 5);
    assert.ok(routeData.duration_minutes > 0);
    assert.ok(routeData.google_maps_url.includes('google.com/maps/dir'));
  });

  test('3. India-wide station filtering by state, city, and operator', async () => {
    // Filter by state
    const resState = await fetch(`${baseUrl}/api/stations?state=KA`);
    assert.equal(resState.status, 200);
    const stationsKa = await resState.json();
    assert.equal(stationsKa.length, 1);
    assert.equal(stationsKa[0].state_code, 'KA');

    // Filter by operator
    const resOp = await fetch(`${baseUrl}/api/stations?operator=Jio-bp`);
    assert.equal(resOp.status, 200);
    const stationsJio = await resOp.json();
    assert.equal(stationsJio.length, 1);
    assert.equal(stationsJio[0].operator, 'Jio-bp');

    // Filter by vehicle class
    const resVeh = await fetch(`${baseUrl}/api/stations?vehicle=two_three_wheeler`);
    assert.equal(resVeh.status, 200);
    const stations2W = await resVeh.json();
    assert.equal(stations2W.length, 1);
    assert.equal(stations2W[0].id, 'test-st-1');
  });

  test('teardown test server', async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (testDbFile && fs.existsSync(testDbFile)) {
      try { fs.unlinkSync(testDbFile); } catch {}
    }
  });
});
