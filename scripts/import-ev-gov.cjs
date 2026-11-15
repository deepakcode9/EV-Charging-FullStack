const fs = require('fs');
const path = require('path');
const { loadDb, saveDb, invalidateDbCache } = require('../server/db.cjs');

// 1. RFC-4180 High-Performance CSV Parser
function parseCSV(content) {
  if (content.charCodeAt(0) === 0xFEFF) content = content.slice(1);
  const rows = [];
  let currentRow = [];
  let currentField = '';
  let insideQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const nextChar = content[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentField += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentField);
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentField);
      if (currentRow.length > 1 || (currentRow.length === 1 && currentRow[0] !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }
  if (currentField || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.length > 1 || (currentRow.length === 1 && currentRow[0] !== '')) {
      rows.push(currentRow);
    }
  }
  return rows;
}

// 2. Normalization helpers
function normalizeState(rawState) {
  if (!rawState) return 'Other';
  const s = rawState.trim().replace(/\s+/g, ' ');
  const upper = s.toUpperCase();

  if (upper.includes('ANDAMAN')) return 'Andaman & Nicobar Islands';
  if (upper.includes('ANDHRA')) return 'Andhra Pradesh';
  if (upper.includes('ARUNACHAL')) return 'Arunachal Pradesh';
  if (upper.includes('ASSAM')) return 'Assam';
  if (upper.includes('BIHAR')) return 'Bihar';
  if (upper.includes('CHANDIGARH')) return 'Chandigarh';
  if (upper.includes('CHHATTISGARH')) return 'Chhattisgarh';
  if (upper.includes('DELHI')) return 'Delhi';
  if (upper.includes('GOA')) return 'Goa';
  if (upper.includes('GUJARAT')) return 'Gujarat';
  if (upper.includes('HARYANA')) return 'Haryana';
  if (upper.includes('HIMACHAL')) return 'Himachal Pradesh';
  if (upper.includes('JAMMU')) return 'Jammu & Kashmir';
  if (upper.includes('JHARKHAND')) return 'Jharkhand';
  if (upper.includes('KARNATAKA')) return 'Karnataka';
  if (upper.includes('KERALA')) return 'Kerala';
  if (upper.includes('LADAKH')) return 'Ladakh';
  if (upper.includes('LAKSHADWEEP')) return 'Lakshadweep';
  if (upper.includes('MADHYA')) return 'Madhya Pradesh';
  if (upper.includes('MAHARASHTRA')) return 'Maharashtra';
  if (upper.includes('MANIPUR')) return 'Manipur';
  if (upper.includes('MEGHALAYA')) return 'Meghalaya';
  if (upper.includes('MIZORAM')) return 'Mizoram';
  if (upper.includes('NAGALAND')) return 'Nagaland';
  if (upper.includes('ODISHA') || upper.includes('ORISSA')) return 'Odisha';
  if (upper.includes('PUDUCHERRY') || upper.includes('PONDICHERRY')) return 'Puducherry';
  if (upper.includes('PUNJAB')) return 'Punjab';
  if (upper.includes('RAJASTHAN')) return 'Rajasthan';
  if (upper.includes('SIKKIM')) return 'Sikkim';
  if (upper.includes('TAMIL')) return 'Tamil Nadu';
  if (upper.includes('TELANGANA')) return 'Telangana';
  if (upper.includes('TRIPURA')) return 'Tripura';
  if (upper.includes('UT OF D&NH') || upper.includes('DAMAN') || upper.includes('DIU')) return 'Dadra & Nagar Haveli and Daman & Diu';
  if (upper.includes('UTTAR PRADESH') || upper.includes('UTTARPRADESH')) return 'Uttar Pradesh';
  if (upper.includes('UTTRAKHAND') || upper.includes('UTTARAKHAND')) return 'Uttarakhand';
  if (upper.includes('WEST BENGAL') || upper.includes('BENGAL')) return 'West Bengal';

  // Capitalize words
  return s.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

function normalizeOperator(rawOp) {
  if (!rawOp) return 'Independent EV Operator';
  const clean = rawOp.trim().replace(/\r?\n/g, ' ').replace(/\s+/g, ' ');
  const upper = clean.toUpperCase();

  if (upper.includes('TATA')) return 'Tata Power EZ Charge';
  if (upper.includes('RELIANCE') || upper.includes('JIO')) return 'Jio-bp pulse';
  if (upper.includes('IOCL') || upper.includes('INDIAN OIL')) return 'IOCL';
  if (upper.includes('BPCL') || upper.includes('BHARAT PETROLEUM')) return 'BPCL';
  if (upper.includes('HPCL') || upper.includes('HINDUSTAN PETROLEUM')) return 'HPCL';
  if (upper.includes('ATHER')) return 'Ather Grid';
  if (upper.includes('OLA')) return 'Ola Hypercharger';
  if (upper.includes('KAZAM')) return 'Kazam';
  if (upper.includes('ZEON')) return 'Zeon Charging';
  if (upper.includes('TESCO') || upper.includes('CHARGE ZONE') || upper.includes('CHARGEZONE')) return 'ChargeZone';
  if (upper.includes('BESCOM')) return 'BESCOM';
  if (upper.includes('KSEB')) return 'KSEB';
  if (upper.includes('MSEDCL')) return 'MSEDCL';
  if (upper.includes('NTPC')) return 'NTPC';
  if (upper.includes('EESL')) return 'EESL';
  if (upper.includes('FORTUM')) return 'Fortum Charge & Drive';
  if (upper.includes('BLUSMART')) return 'BluSmart';
  if (upper.includes('MAGENTA')) return 'Magenta ChargeGrid';
  if (upper.includes('HERO') || upper.includes('VIDA')) return 'Vida (Hero MotoCorp)';
  if (upper.includes('ELECTRIVA')) return 'Electriva';
  if (upper.includes('UPPCL')) return 'UPPCL';
  if (upper.includes('BSES')) return 'BSES EV';
  if (upper.includes('BMTC')) return 'BMTC';

  return clean;
}

function normalizeConnectorType(rawType) {
  if (!rawType) return 'Type-II AC';
  const clean = rawType.trim().replace(/\r?\n/g, ' ').replace(/\s+/g, ' ');
  const upper = clean.toUpperCase();

  if (upper.includes('CCS')) return 'CCS-II';
  if (upper.includes('TYPE-II') || upper.includes('TYPE 2') || upper.includes('TYPE-2')) return 'Type-II AC';
  if (upper.includes('BHARAT DC') || upper.includes('DC-001')) return 'Bharat DC-001';
  if (upper.includes('BHARAT AC') || upper.includes('AC-001')) return 'Bharat AC-001';
  if (upper.includes('CHADEMO')) return 'CHAdeMO';
  if (upper.includes('LEV DC') || upper.includes('17017-2-7') || upper.includes('17017-2-6')) return 'LEV DC (IS-17017)';
  if (upper.includes('LEV AC')) return 'LEV AC';

  return clean;
}

function cleanLocationText(loc) {
  if (!loc) return '';
  return loc
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^["'\s]+|["'\s]+$/g, '')
    .trim();
}

function formatStationName(operator, location, city, district, maxKw) {
  // Extract a readable short title from the location
  let cleanLoc = location.split(',')[0].trim();
  if (cleanLoc.length > 40) {
    cleanLoc = cleanLoc.substring(0, 37) + '...';
  }
  const locality = city || district || cleanLoc || 'EV Hub';
  return `${operator} - ${locality} (${maxKw}kW)`;
}

// 3. Execution
async function runImport() {
  console.log('===============================================================');
  console.log('🇮🇳 IMPORTING VERIFIED INDIAN GOVERNMENT EV CHARGING STATIONS');
  console.log('===============================================================\n');

  const csvPath = path.join(__dirname, '..', 'server', 'data', 'EV_gov.csv');
  if (!fs.existsSync(csvPath)) {
    throw new Error('CSV file not found at: ' + csvPath);
  }

  console.log('📖 Reading CSV:', csvPath);
  const content = fs.readFileSync(csvPath, 'utf8');
  console.log('⚙️ Parsing RFC-4180 CSV rows...');
  const rows = parseCSV(content);
  console.log(`✅ Parsed ${rows.length - 1} records from CSV.`);

  // Group stations by physical location (CPO + Lat.toFixed(5) + Lng.toFixed(5))
  // Lat/Lng to 5 decimal places is accurate to ~1 meter
  const stationGroups = new Map();
  let skippedInvalid = 0;
  let totalConnectorsCount = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length < 8) {
      skippedInvalid++;
      continue;
    }

    const rawCpo = row[0];
    const rawGovtPrivate = row[1];
    const rawState = row[2];
    const rawDistrict = row[3];
    const rawCity = row[4];
    const rawLocation = row[5];
    const lat = parseFloat(row[6]);
    const lng = parseFloat(row[7]);
    const rawConnectorType = row[8];
    const chargerRating = parseFloat(row[9]) || 0;
    const connectorRating = parseFloat(row[10]) || 0;
    const numConnectors = parseInt(row[11], 10) || 1;

    // Filter invalid coordinates (lat: 6 to 38, lng: 68 to 98 covers all Indian territory)
    // Also skip where lat === lng (data entry error)
    if (
      isNaN(lat) ||
      isNaN(lng) ||
      lat === lng ||
      lat < 6.0 ||
      lat > 38.5 ||
      lng < 68.0 ||
      lng > 98.5
    ) {
      skippedInvalid++;
      continue;
    }

    totalConnectorsCount += numConnectors;

    const op = normalizeOperator(rawCpo);
    const state = normalizeState(rawState);
    const district = cleanLocationText(rawDistrict);
    const city = cleanLocationText(rawCity);
    const location = cleanLocationText(rawLocation);
    const connectorType = normalizeConnectorType(rawConnectorType);
    const powerKw = Math.max(chargerRating, connectorRating, 3.3);

    const groupKey = `${op}__${lat.toFixed(5)}__${lng.toFixed(5)}`;

    if (!stationGroups.has(groupKey)) {
      stationGroups.set(groupKey, {
        operator: op,
        ownership: (rawGovtPrivate || '').toLowerCase().includes('govt') ? 'Government' : 'Private',
        state,
        district,
        city,
        location,
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
        chargers: [],
        totalConnectors: 0,
        maxKw: 0
      });
    }

    const group = stationGroups.get(groupKey);
    group.totalConnectors += numConnectors;
    if (powerKw > group.maxKw) group.maxKw = powerKw;

    // Prefer richer location text if previously was short
    if (location.length > group.location.length) {
      group.location = location;
    }
    if (city && !group.city) group.city = city;
    if (district && !group.district) group.district = district;

    group.chargers.push({
      type: connectorType,
      power_kw: powerKw,
      connectors: numConnectors
    });
  }

  console.log(`🔍 Valid physical stations: ${stationGroups.size}`);
  console.log(`🔌 Total connectors covered: ${totalConnectorsCount}`);
  console.log(`⚠️ Skipped invalid coordinate rows: ${skippedInvalid}`);

  // Build application Station objects
  const stations = [];
  let stationIndex = 1;
  const stateCounts = new Map();
  const operatorCounts = new Map();

  for (const group of stationGroups.values()) {
    const stationId = `st-gov-${stationIndex++}`;
    const maxKw = Math.round(group.maxKw) || 22;

    // Slots & Occupancy
    const totalSlots = Math.max(2, group.totalConnectors);
    const availableSlots = Math.max(1, Math.min(totalSlots, Math.floor(totalSlots * 0.65)));
    const currentLoad = Math.min(100, Math.round(((totalSlots - availableSlots) / totalSlots) * 100));

    // Charging Speed
    let chargingSpeed = 'fast';
    if (maxKw >= 100) chargingSpeed = 'ultra';
    else if (maxKw >= 50) chargingSpeed = 'superfast';
    else if (maxKw >= 22) chargingSpeed = 'fast';
    else chargingSpeed = 'standard';

    // Pricing & Wait Time
    const pricePerUnit = maxKw >= 100 ? 18 : maxKw >= 50 ? 15 : maxKw >= 22 ? 14 : 12;
    const waitingTime = currentLoad > 80 ? 12 : currentLoad > 50 ? 6 : 2;

    // Standards array
    const standards = Array.from(new Set(group.chargers.map(c => c.type)));

    // Vehicle compatibility
    const vehicleClasses = ['car'];
    if (standards.some(s => s.includes('LEV') || s.includes('AC-001'))) {
      vehicleClasses.push('two_wheeler', 'three_wheeler');
    }
    if (maxKw >= 60) {
      vehicleClasses.push('bus');
    }

    // Address formatting
    const addrParts = [group.location, group.city, group.district, group.state].filter(Boolean);
    const fullAddress = addrParts.join(', ');
    const displayName = formatStationName(group.operator, group.location, group.city, group.district, maxKw);

    stations.push({
      id: stationId,
      name: displayName,
      location: fullAddress,
      latitude: group.latitude,
      longitude: group.longitude,
      total_slots: totalSlots,
      available_slots: availableSlots,
      charging_speed: chargingSpeed,
      current_load: currentLoad,
      price_per_unit: pricePerUnit,
      waiting_time: waitingTime,
      is_active: true,
      operator: group.operator,
      ownership: group.ownership,
      state: group.state,
      state_code: group.state.substring(0, 3).toUpperCase(),
      district: group.district,
      city: group.city,
      address: group.location || fullAddress,
      max_power_kw: maxKw,
      standards,
      vehicle_classes: vehicleClasses,
      total_chargers: group.chargers.length,
      total_connectors: group.totalConnectors,
      chargers: group.chargers,
      source: 'GOVT_INDIA_EV',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    stateCounts.set(group.state, (stateCounts.get(group.state) || 0) + 1);
    operatorCounts.set(group.operator, (operatorCounts.get(group.operator) || 0) + 1);
  }

  console.log(`\n📦 Successfully constructed ${stations.length} Station models.`);

  // 4. Update Database
  const db = loadDb();
  db.stations = stations;
  if (!db.places_sync_state) db.places_sync_state = {};
  db.places_sync_state.status = 'idle';
  db.places_sync_state.auto_sync_enabled = false;
  db.places_sync_state.last_sync_timestamp = new Date().toISOString();
  db.places_sync_state.total_discovered_all_time = stations.length;

  console.log('💾 Writing stations to server/data/db.json...');
  saveDb(db);
  invalidateDbCache();

  // 5. Update Bundles for fast offline/fallback access
  console.log('💾 Writing public/data/stations-bundle.json...');
  fs.writeFileSync(
    path.join(__dirname, '..', 'public', 'data', 'stations-bundle.json'),
    JSON.stringify(stations),
    'utf8'
  );

  const distPath = path.join(__dirname, '..', 'dist', 'data', 'stations-bundle.json');
  if (fs.existsSync(path.dirname(distPath))) {
    fs.mkdirSync(path.dirname(distPath), { recursive: true });
    fs.writeFileSync(distPath, JSON.stringify(stations), 'utf8');
    console.log('💾 Updated dist/data/stations-bundle.json');
  }

  // 6. Summary Statistics
  console.log('\n📊 IMPORT SUMMARY:');
  console.log(`- Total Charging Stations: ${stations.length}`);
  console.log(`- Total Connectors / Slots: ${totalConnectorsCount}`);
  console.log(`- States & UTs Covered: ${stateCounts.size}`);
  console.log(`- Top States:`);
  Array.from(stateCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .forEach(([state, count]) => {
      console.log(`  • ${state}: ${count} stations`);
    });

  console.log(`- Top Charge Point Operators (CPOs):`);
  Array.from(operatorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .forEach(([op, count]) => {
      console.log(`  • ${op}: ${count} stations`);
    });

  console.log('\n🚀 Import completed successfully! All stations are now live on the map and backend.');
}

runImport().catch(err => {
  console.error('❌ Import failed:', err);
  process.exit(1);
});
