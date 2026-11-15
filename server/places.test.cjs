const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const {
  normalizeDiscoveredStation,
  deduplicateAndMergeStations,
  discoverEvStationsNear,
  PlacesSyncManager,
  DEFAULT_DISCOVERY_REGIONS
} = require('./places.cjs');
const { createBackend } = require('./server.cjs');

describe('Google Places EV Charging Discovery & Deduplication Engine', () => {
  let tmpDbFile;
  let server;
  let baseUrl;
  let backendApp;

  beforeEach(async () => {
    tmpDbFile = path.join(__dirname, 'data', `test-places-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.json`);
    const initialDb = {
      stations: [
        {
          id: 'gp-initial-01',
          google_place_id: 'ChIJPlaceIdConnaughtPlace001',
          name: 'Tata Power EZ Charge - Connaught Place',
          location: 'Connaught Place, New Delhi',
          address: 'Block B, Connaught Place, New Delhi, Delhi 110001',
          latitude: 28.6315,
          longitude: 77.2167,
          total_slots: 6,
          available_slots: 3,
          charging_speed: 'ultra',
          current_load: 50,
          price_per_unit: 16,
          waiting_time: 4,
          is_active: true,
          charger_types: ['CCS-2 (DC)', 'Type 2 AC'],
          power: '120 kW',
          max_power_kw: 120,
          operator: 'Tata Power EZ Charge',
          source: 'google_places',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ],
      users: [],
      bookings: [],
      places_sync_state: {
        status: 'idle',
        last_sync_timestamp: null,
        next_sync_timestamp: null,
        auto_sync_enabled: true,
        interval_minutes: 30,
        total_discovered_all_time: 0,
        total_new_added_all_time: 0,
        total_duplicates_prevented_all_time: 0,
        last_sync_summary: null,
        sync_history: []
      }
    };
    fs.mkdirSync(path.dirname(tmpDbFile), { recursive: true });
    fs.writeFileSync(tmpDbFile, JSON.stringify(initialDb, null, 2), 'utf8');

    backendApp = createBackend({
      dbFile: tmpDbFile,
      env: { ...process.env, NODE_ENV: 'test', PORT: 0 }
    });

    await new Promise(resolve => {
      server = backendApp.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    if (backendApp?.locals?.close) {
      backendApp.locals.close();
    }
    if (server) {
      await new Promise(resolve => server.close(resolve));
    }
    if (tmpDbFile && fs.existsSync(tmpDbFile)) {
      try { fs.unlinkSync(tmpDbFile); } catch {}
    }
  });

  test('normalizeDiscoveredStation formats Google Places EV data with connectors, power, and availability', () => {
    const rawGooglePlace = {
      id: 'places/ChIJN1t_tDeuEmsRUsoyG83frY4',
      displayName: { text: 'Jio-bp pulse Fast Charging Station' },
      formattedAddress: 'Sector 62, Noida, Uttar Pradesh 201309, India',
      location: { latitude: 28.6280, longitude: 77.3649 },
      businessStatus: 'OPERATIONAL',
      currentOpeningHours: { openNow: true },
      evChargeOptions: {
        connectorCount: 8,
        connectorAggregation: [
          {
            type: 'EV_CONNECTOR_TYPE_CCS_COMBO_2',
            maxChargeRateKw: 150.0,
            count: 6,
            availableCount: 4,
            outOfServiceCount: 0
          },
          {
            type: 'EV_CONNECTOR_TYPE_TYPE_2',
            maxChargeRateKw: 22.0,
            count: 2,
            availableCount: 2,
            outOfServiceCount: 0
          }
        ]
      }
    };

    const station = normalizeDiscoveredStation(rawGooglePlace);

    assert.ok(station, 'Station should be non-null');
    assert.strictEqual(station.google_place_id, 'ChIJN1t_tDeuEmsRUsoyG83frY4');
    assert.strictEqual(station.name, 'Jio-bp pulse Fast Charging Station');
    assert.strictEqual(station.address, 'Sector 62, Noida, Uttar Pradesh 201309, India');
    assert.strictEqual(station.latitude, 28.628);
    assert.strictEqual(station.longitude, 77.3649);
    assert.deepStrictEqual(station.charger_types, ['CCS-2', 'Type 2 AC']);
    assert.strictEqual(station.power, '150 kW');
    assert.strictEqual(station.max_power_kw, 150);
    assert.strictEqual(station.charging_speed, 'ultra');
    assert.strictEqual(station.total_slots, 8);
    assert.strictEqual(station.available_slots, 6);
    assert.strictEqual(station.is_active, true);
    assert.strictEqual(station.availability.is_operational, true);
    assert.strictEqual(station.availability.status, 'available');
    assert.strictEqual(station.operator, 'Jio-bp pulse');
    assert.strictEqual(station.source, 'google_places');
  });

  test('deduplicateAndMergeStations prevents duplicate insertion when matching by Google Place ID', () => {
    const existing = [
      {
        id: 'gp-ChIJPlaceIdConnaughtPlace001',
        google_place_id: 'ChIJPlaceIdConnaughtPlace001',
        name: 'Tata Power EZ Charge - Connaught Place',
        address: 'Block B, Connaught Place, New Delhi',
        latitude: 28.6315,
        longitude: 77.2167,
        total_slots: 6,
        available_slots: 2,
        charging_speed: 'ultra',
        current_load: 66,
        charger_types: ['CCS-2'],
        power: '120 kW',
        max_power_kw: 120
      }
    ];

    const duplicateCandidate = {
      id: 'gp-new-temp-id',
      google_place_id: 'ChIJPlaceIdConnaughtPlace001',
      name: 'Tata Power EZ Charge - CP Hub (Updated)',
      address: 'Block B, Connaught Place, New Delhi, Delhi',
      latitude: 28.6315,
      longitude: 77.2167,
      total_slots: 6,
      available_slots: 4, // Fresh availability update
      current_load: 33,
      charger_types: ['CCS-2 (DC)', 'Type 2 AC'],
      power: '120 kW',
      max_power_kw: 120
    };

    const res = deduplicateAndMergeStations(existing, [duplicateCandidate]);

    assert.strictEqual(res.newAddedCount, 0, 'No new station should be added');
    assert.strictEqual(res.duplicatesPrevented, 1, 'Duplicate must be identified and prevented');
    assert.strictEqual(res.updatedCount, 1, 'Existing station should be updated');
    assert.strictEqual(res.totalCount, 1, 'Total stations count must remain 1');

    const updatedStation = res.merged[0];
    assert.strictEqual(updatedStation.available_slots, 4, 'Availability should update from fresher telemetry');
    assert.strictEqual(updatedStation.current_load, 33, 'Load should update from fresher telemetry');
  });

  test('deduplicateAndMergeStations detects geospatial proximity duplicates within 35m with name similarity', () => {
    const existing = [
      {
        id: 'st-bkc-01',
        google_place_id: 'bkc-place-001',
        name: 'Statiq HyperCharge - BKC Complex',
        address: 'Bandra Kurla Complex, Mumbai',
        latitude: 19.06880,
        longitude: 72.86970,
        total_slots: 8,
        available_slots: 2
      }
    ];

    // Same location within 10 meters, slight variation in name and format
    const nearbyDuplicate = {
      id: 'gp-diff-id-999',
      google_place_id: 'bkc-different-place-id',
      name: 'Statiq BKC Hub',
      address: 'Bandra Kurla Complex, Bandra East, Mumbai',
      latitude: 19.06885, // ~6 meters away
      longitude: 72.86972,
      total_slots: 8,
      available_slots: 5
    };

    const res = deduplicateAndMergeStations(existing, [nearbyDuplicate]);

    assert.strictEqual(res.newAddedCount, 0, 'Proximity duplicate should not create a new station');
    assert.strictEqual(res.duplicatesPrevented, 1, 'Geospatial duplicate must be merged');
    assert.strictEqual(res.totalCount, 1);
    assert.strictEqual(res.merged[0].available_slots, 5);
  });

  test('deduplicateAndMergeStations appends completely distinct new stations', () => {
    const existing = [
      {
        id: 'st-01',
        google_place_id: 'p1',
        name: 'Tata Power - Delhi',
        latitude: 28.6315,
        longitude: 77.2167
      }
    ];

    const brandNewStation = {
      id: 'gp-bengaluru-01',
      google_place_id: 'p2-bengaluru',
      name: 'ChargeZone - Indiranagar Hub',
      address: '100 Feet Road, Indiranagar, Bengaluru',
      latitude: 12.9784,
      longitude: 77.6408,
      total_slots: 6,
      available_slots: 4,
      charging_speed: 'ultra',
      power: '120 kW',
      max_power_kw: 120
    };

    const res = deduplicateAndMergeStations(existing, [brandNewStation]);

    assert.strictEqual(res.newAddedCount, 1, 'Distinct station must be added');
    assert.strictEqual(res.duplicatesPrevented, 0);
    assert.strictEqual(res.totalCount, 2);
  });

  test('discoverEvStationsNear programmatically retrieves EV stations with fallback resilience', async () => {
    const result = await discoverEvStationsNear({
      lat: 28.6315,
      lng: 77.2167,
      radiusMeters: 10000,
      regionName: 'Central Delhi'
    });

    assert.strictEqual(result.success, true);
    assert.ok(result.count > 0, 'Should discover at least 1 station');
    assert.ok(Array.isArray(result.stations));

    const first = result.stations[0];
    assert.ok(first.name, 'Station must have a name');
    assert.ok(Number.isFinite(first.latitude));
    assert.ok(Number.isFinite(first.longitude));
    assert.ok(first.total_slots >= 2);
    assert.ok(Array.isArray(first.charger_types));
    assert.ok(first.power);
    assert.ok(first.availability);
  });

  test('GET /api/places/config returns discovery service configuration', async () => {
    const res = await fetch(`${baseUrl}/api/places/config`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.ok('google_maps_configured' in json);
    assert.strictEqual(json.default_regions_count, DEFAULT_DISCOVERY_REGIONS.length);
    assert.ok(json.sync_manager_status);
  });

  test('GET /api/places/sync-status returns automated periodic sync manager telemetry', async () => {
    const res = await fetch(`${baseUrl}/api/places/sync-status`);
    assert.strictEqual(res.status, 200);

    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.state);
    assert.ok('auto_sync_enabled' in json.state);
    assert.ok('interval_minutes' in json.state);
  });

  test('POST /api/places/discover executes on-demand discovery and auto-stores deduplicated stations', async () => {
    const res = await fetch(`${baseUrl}/api/places/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lat: 12.9784,
        lng: 77.6408,
        radiusMeters: 10000,
        query: 'Bengaluru Tech Corridor',
        auto_store: true
      })
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();

    assert.strictEqual(json.success, true);
    assert.ok(json.discovered_count > 0);
    assert.ok(Array.isArray(json.stations));
    assert.ok(json.new_stations_added > 0);

    // Verify persisted into DB
    const dbRes = await fetch(`${baseUrl}/api/stations`);
    const stations = await dbRes.json();
    assert.ok(stations.length > 1, 'Stations in DB should have increased');
  });

  test('POST /api/places/sync triggers on-demand background sync pass and updates sync state', async () => {
    const res = await fetch(`${baseUrl}/api/places/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        regions: [
          { name: 'Noida Test Hub', lat: 28.5678, lng: 77.3210, city: 'Noida' }
        ],
        radiusMeters: 5000
      })
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();

    assert.strictEqual(json.success, true);
    assert.ok(json.summary);
    assert.strictEqual(json.summary.regions_synced, 1);
    assert.ok(json.summary.total_stations_in_db >= 1);
  });

  test('POST /api/places/sync-config updates interval and auto-sync status', async () => {
    const res = await fetch(`${baseUrl}/api/places/sync-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        intervalMinutes: 15,
        autoSyncEnabled: false
      })
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();

    assert.strictEqual(json.success, true);
    assert.strictEqual(json.config.interval_minutes, 15);
    assert.strictEqual(json.config.auto_sync_enabled, false);
  });
});
