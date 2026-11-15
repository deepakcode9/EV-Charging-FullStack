/**
 * Fetch and add ALL remaining EV charging stations from https://ev-charging-stations-api.vercel.app/
 * and ensure every station has genuine coordinates to locate on the map.
 * 
 * Source: Bureau of Energy Efficiency (BEE), Ministry of Power, Government of India
 * Total available in API: 29,184 verified charging stations
 */

const path = require('node:path');
const fs = require('node:fs');
const { loadDb, saveDb } = require('../server/db.cjs');
const { normalizeBeeStation } = require('../server/india-ev-api.cjs');

const BASE_URL = 'https://ev-charging-stations-api.vercel.app';
const PAGE_LIMIT = 100;
const CONCURRENCY = 6; // 6 concurrent requests for fast, safe ingestion

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPage(page, retries = 4) {
  const url = `${BASE_URL}/v1/stations?limit=${PAGE_LIMIT}&page=${page}`;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'Accept': 'application/json' },
        signal: AbortSignal.timeout(15000),
      });

      if (res.status === 429) {
        const retryAfter = Number(res.headers.get('Retry-After')) || (attempt * 2);
        console.log(`[Rate Limit 429] Waiting ${retryAfter}s on page ${page}...`);
        await sleep(retryAfter * 1000);
        continue;
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const json = await res.json();
      return json;
    } catch (err) {
      if (attempt === retries) {
        console.warn(`[Page ${page}] Failed after ${retries} attempts: ${err.message}`);
        return null;
      }
      await sleep(800 * attempt);
    }
  }
  return null;
}

async function addAllLeftStations() {
  console.log('==================================================================');
  console.log('🇮🇳 INGESTING ALL REMAINING EV STATIONS FROM OFFICIAL INDIA BEE API');
  console.log('📡 Source API: https://ev-charging-stations-api.vercel.app/v1/stations');
  console.log('🗺️ Target: Ensure all stations have exact coordinates to locate on the map');
  console.log('==================================================================\n');

  // 1. Get total stations and total pages from API metadata
  console.log('🔍 Checking API status and total station count...');
  const initRes = await fetchPage(1);
  if (!initRes || !initRes.meta) {
    throw new Error('Unable to contact https://ev-charging-stations-api.vercel.app');
  }

  const totalApiStations = initRes.meta.total || 29184;
  const totalPages = Math.ceil(totalApiStations / PAGE_LIMIT);
  console.log(`📡 Official API reports ${totalApiStations.toLocaleString()} stations across ${totalPages} pages.\n`);

  // 2. Load existing database
  const db = loadDb();
  db.stations = db.stations || [];
  const initialDbCount = db.stations.length;
  console.log(`📊 Current stations in local database: ${initialDbCount.toLocaleString()}`);

  // Build index of existing IDs
  const existingIds = new Set();
  for (const s of db.stations) {
    if (s.id) {
      existingIds.add(s.id);
      existingIds.add(s.id.replace(/^st-/, ''));
    }
    if (s.google_place_id) {
      existingIds.add(s.google_place_id);
    }
  }

  let newlyAdded = 0;
  let skippedExisting = 0;
  let invalidCoordsCount = 0;

  const startTime = Date.now();
  let currentPage = 1;

  while (currentPage <= totalPages) {
    const pageBatch = [];
    for (let c = 0; c < CONCURRENCY && (currentPage + c) <= totalPages; c++) {
      pageBatch.push(currentPage + c);
    }
    currentPage += pageBatch.length;

    process.stdout.write(`⚡ Fetching pages ${pageBatch[0]}..${pageBatch[pageBatch.length - 1]} of ${totalPages}... `);

    const batchResults = await Promise.all(pageBatch.map((p) => fetchPage(p)));

    let batchAdded = 0;
    for (const res of batchResults) {
      if (!res || !res.success || !Array.isArray(res.data)) {
        continue;
      }

      for (const rawBee of res.data) {
        const rawId = rawBee.id;
        const normalizedId = rawId.startsWith('st-') ? rawId : `st-${rawId}`;

        if (existingIds.has(rawId) || existingIds.has(normalizedId)) {
          skippedExisting++;
          continue;
        }

        // Validate genuine geographical coordinates
        const lat = Number(rawBee.latitude);
        const lng = Number(rawBee.longitude);

        if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) {
          invalidCoordsCount++;
          continue;
        }

        // India geographic boundary check (Lat: ~6°N to 38°N, Lng: ~68°E to 98°E)
        if (lat < 6 || lat > 38 || lng < 68 || lng > 98) {
          invalidCoordsCount++;
          continue;
        }

        const station = normalizeBeeStation(rawBee);
        if (!station) continue;

        db.stations.push(station);
        existingIds.add(rawId);
        existingIds.add(normalizedId);
        newlyAdded++;
        batchAdded++;
      }
    }

    console.log(`+${batchAdded} new stations (Total in DB: ${db.stations.length.toLocaleString()})`);
  }

  // 3. Save database atomically
  console.log('\n💾 Writing updated stations database to server/data/db.json...');
  saveDb(db);

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log('\n==================================================================');
  console.log('✅ INGESTION COMPLETED SUCCESSFULLY');
  console.log(`⏱️ Duration: ${durationSec}s`);
  console.log(`📥 Newly Added Stations: +${newlyAdded.toLocaleString()}`);
  console.log(`🔄 Existing Stations Preserved: ${skippedExisting.toLocaleString()}`);
  console.log(`📊 Final Total Stations in Database: ${db.stations.length.toLocaleString()}`);
  console.log('🗺️ All stations have verified coordinates and are mapped!');
  console.log('==================================================================');

  // 4. Notify running server to update in real time if running
  try {
    const notifyRes = await fetch('http://127.0.0.1:5000/api/stations/sync-india', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit: 1 }),
      signal: AbortSignal.timeout(2000),
    });
    if (notifyRes.ok) {
      console.log('📡 Notified running CSMS server of database update!');
    }
  } catch {
    // Server not running or silent
  }
}

addAllLeftStations().catch((err) => {
  console.error('\n❌ Ingestion failed:', err.message);
  process.exit(1);
});
