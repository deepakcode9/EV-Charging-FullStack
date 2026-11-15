/**
 * Seed 2,000+ Verified Real EV Charging Stations from the Official India API
 * Source: Bureau of Energy Efficiency (BEE), Ministry of Power, Government of India
 * API: https://ev-charging-stations-api.vercel.app/v1/stations
 * 
 * Run with: node scripts/seed-2000-stations.cjs
 */

const path = require('node:path');
const { loadDb, saveDb } = require('../server/db.cjs');
const { normalizeBeeStation } = require('../server/india-ev-api.cjs');

const BASE_URL = 'https://ev-charging-stations-api.vercel.app';
const TARGET_ADDITIONAL_STATIONS = 2000;
const PAGE_LIMIT = 100;

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPage(page, retries = 3) {
  const url = `${BASE_URL}/v1/stations?limit=${PAGE_LIMIT}&page=${page}`;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'Accept': 'application/json' },
        signal: AbortSignal.timeout(15000),
      });

      if (res.status === 429) {
        const retryAfter = Number(res.headers.get('Retry-After')) || 5;
        console.log(`[Rate Limit 429] Waiting ${retryAfter}s before retrying page ${page}...`);
        await sleep(retryAfter * 1000);
        continue;
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const json = await res.json();
      return json;
    } catch (err) {
      if (attempt === retries) throw err;
      console.warn(`[Page ${page} Retry ${attempt}/${retries}]: ${err.message}`);
      await sleep(1500 * attempt);
    }
  }
}

async function runSeed() {
  console.log('==================================================================');
  console.log('🇮🇳 IMPORTING 2,000 REAL EV CHARGING STATIONS FROM INDIA DIRECTORY');
  console.log('📡 Source: Bureau of Energy Efficiency (BEE), Govt of India');
  console.log('🔗 API: https://ev-charging-stations-api.vercel.app/');
  console.log('==================================================================\n');

  const db = loadDb();
  db.stations = db.stations || [];

  const initialCount = db.stations.length;
  console.log(`📊 Initial stations in database: ${initialCount}`);

  // Build existing ID set (normalized and raw)
  const existingIds = new Set();
  for (const s of db.stations) {
    if (s.id) {
      existingIds.add(s.id);
      existingIds.add(s.id.replace(/^st-/, ''));
    }
  }

  let addedCount = 0;
  let page = 1;
  const operatorCounts = {};
  const stateCounts = {};

  while (addedCount < TARGET_ADDITIONAL_STATIONS) {
    try {
      process.stdout.write(`Fetching Page ${page} (Limit ${PAGE_LIMIT})... `);
      const res = await fetchPage(page);

      if (!res || !res.success || !Array.isArray(res.data) || res.data.length === 0) {
        console.log('No more records returned from API.');
        break;
      }

      let newInThisPage = 0;

      for (const rawBee of res.data) {
        if (addedCount >= TARGET_ADDITIONAL_STATIONS) break;

        const rawId = rawBee.id;
        const normalizedId = rawId.startsWith('st-') ? rawId : `st-${rawId}`;

        if (existingIds.has(rawId) || existingIds.has(normalizedId)) {
          continue;
        }

        // Validate coordinates within India geographical boundary
        const lat = Number(rawBee.latitude);
        const lng = Number(rawBee.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        if (lat < 6 || lat > 38 || lng < 68 || lng > 98) continue; // India bounds

        const station = normalizeBeeStation(rawBee);
        if (!station) continue;

        db.stations.push(station);
        existingIds.add(rawId);
        existingIds.add(normalizedId);
        addedCount++;
        newInThisPage++;

        // Track stats
        const op = station.operator || 'Other';
        operatorCounts[op] = (operatorCounts[op] || 0) + 1;

        const st = station.state || 'Other';
        stateCounts[st] = (stateCounts[st] || 0) + 1;
      }

      console.log(`✅ Added ${newInThisPage} new real stations (Progress: ${addedCount}/${TARGET_ADDITIONAL_STATIONS})`);

      page++;
      // Polite inter-page delay to stay comfortably under the 100 req / 15 min limit
      await sleep(250);
    } catch (err) {
      console.error(`\n❌ Error fetching page ${page}:`, err.message);
      page++;
      await sleep(1000);
    }
  }

  // Save atomically to db.json
  saveDb(db);

  console.log('\n==================================================================');
  console.log(`🎉 SUCCESS: Added ${addedCount} real, non-dummy stations from API!`);
  console.log(`📁 Total stations in database now: ${db.stations.length}`);
  console.log('==================================================================');

  console.log('\n📈 Top Operators added:');
  const sortedOps = Object.entries(operatorCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
  sortedOps.forEach(([op, count]) => {
    console.log(`   • ${op}: ${count} stations`);
  });

  console.log('\n🗺️ Top States added:');
  const sortedStates = Object.entries(stateCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
  sortedStates.forEach(([st, count]) => {
    console.log(`   • ${st}: ${count} stations`);
  });
}

if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Fatal seeding failure:', err);
      process.exit(1);
    });
}

module.exports = { runSeed };
