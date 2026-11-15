/**
 * Seed India-Wide EV Stations into Database
 * Fetches verified public charging stations across India from the Bureau of Energy Efficiency API
 * and saves them into server/data/db.json.
 * 
 * Run with: npm run seed:india
 */

const path = require('node:path');
const { loadDb, saveDb } = require('../server/db.cjs');
const { fetchIndiaStationsDirectory, fetchIndiaStates } = require('../server/india-ev-api.cjs');

async function seedIndiaStations() {
  console.log('🇮🇳 Starting India-wide EV Charging Station Database Seeding...');
  console.log('📡 Source: Bureau of Energy Efficiency (BEE), Ministry of Power, Govt of India\n');

  const db = loadDb();
  db.stations = db.stations || [];
  const existingIds = new Set(db.stations.map((s) => s.id));
  const initialCount = db.stations.length;

  console.log(`Current stations in database: ${initialCount}`);

  // Target high-density Indian EV states
  const priorityStates = [
    { code: 'DL', name: 'Delhi NCR', target: 40 },
    { code: 'KA', name: 'Karnataka (Bengaluru)', target: 40 },
    { code: 'MH', name: 'Maharashtra (Mumbai & Pune)', target: 40 },
    { code: 'TN', name: 'Tamil Nadu (Chennai)', target: 30 },
    { code: 'GJ', name: 'Gujarat (Ahmedabad & Surat)', target: 30 },
    { code: 'TS', name: 'Telangana (Hyderabad)', target: 30 },
    { code: 'RJ', name: 'Rajasthan (Jaipur)', target: 20 },
    { code: 'UP', name: 'Uttar Pradesh (Noida & Lucknow)', target: 30 },
    { code: 'KL', name: 'Kerala (Kochi & Trivandrum)', target: 20 },
    { code: 'WB', name: 'West Bengal (Kolkata)', target: 20 }
  ];

  let totalNew = 0;

  for (const st of priorityStates) {
    try {
      process.stdout.write(`Fetching stations for ${st.name} (${st.code})... `);
      const res = await fetchIndiaStationsDirectory({
        state: st.code,
        limit: st.target
      });

      if (res.success && Array.isArray(res.data)) {
        let addedInState = 0;
        for (const station of res.data) {
          if (!existingIds.has(station.id)) {
            db.stations.push(station);
            existingIds.add(station.id);
            addedInState++;
            totalNew++;
          }
        }
        console.log(`✅ Added ${addedInState} stations`);
      } else {
        console.log(`⚠️ Skipped (${res.error || 'No data'})`);
      }
    } catch (err) {
      console.log(`❌ Error: ${err.message}`);
    }
  }

  if (totalNew > 0) {
    saveDb(db);
    console.log(`\n🎉 Seeding Complete!`);
    console.log(`Added ${totalNew} new verified Indian stations.`);
    console.log(`Total stations in database now: ${db.stations.length}`);
  } else {
    console.log(`\nDatabase is already up to date with ${db.stations.length} stations.`);
  }
}

if (require.main === module) {
  seedIndiaStations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Fatal seeding error:', err);
      process.exit(1);
    });
}

module.exports = { seedIndiaStations };
