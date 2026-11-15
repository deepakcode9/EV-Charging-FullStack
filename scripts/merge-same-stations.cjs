const fs = require('fs');
const path = require('path');
const { loadDb, saveDb, invalidateDbCache } = require('../server/db.cjs');

function mergeStationsByNameAndCoords() {
  console.log('======================================================================');
  console.log('⚡ MERGING STATIONS WITH SAME NAME, LATITUDE, AND LONGITUDE INTO ONE');
  console.log('======================================================================\n');

  const db = loadDb();
  const rawStations = db.stations || [];
  console.log(`📊 Current total stations in database: ${rawStations.length}`);

  let totalInputSlots = 0;
  for (const s of rawStations) {
    totalInputSlots += (s.total_slots || 1);
  }
  console.log(`🔌 Current total slots across all stations: ${totalInputSlots}`);

  // Group stations by Name + Lat (5 decimals ~1m) + Lng (5 decimals)
  const groups = new Map();

  for (const s of rawStations) {
    const latStr = Number(s.latitude).toFixed(5);
    const lngStr = Number(s.longitude).toFixed(5);
    
    // Normalize name by removing power tag (e.g. '(7kW)' or '(60kW)') and non-alphanumeric chars
    const baseName = (s.operator || '') + ' ' + (s.name || '').replace(/\(\d+kW\)/i, '').trim();
    const normName = baseName.toLowerCase().replace(/[^a-z0-9]/g, '');

    const key = `${normName}__${latStr}__${lngStr}`;

    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(s);
  }

  console.log(`🔍 Found ${groups.size} distinct physical station locations.`);

  let multiRowMergedCount = 0;
  const mergedStations = [];
  let index = 1;

  for (const list of groups.values()) {
    if (list.length > 1) {
      multiRowMergedCount++;
    }

    // Sort so the station with highest power or richest address is base
    list.sort((a, b) => {
      const pA = Number(a.max_power_kw || 0);
      const pB = Number(b.max_power_kw || 0);
      if (pB !== pA) return pB - pA;
      return (b.location || '').length - (a.location || '').length;
    });

    const primary = list[0];

    // Combine slots and connectors
    let combinedTotalSlots = 0;
    let combinedConnectors = 0;
    const combinedStandards = new Set();
    const combinedChargers = [];
    let maxKw = 0;

    for (const item of list) {
      const slots = item.total_slots || 1;
      const connectors = item.total_connectors || slots;
      combinedTotalSlots += slots;
      combinedConnectors += connectors;

      if (Array.isArray(item.standards)) {
        item.standards.forEach(std => combinedStandards.add(std));
      }

      if (Array.isArray(item.chargers) && item.chargers.length > 0) {
        item.chargers.forEach(ch => {
          combinedChargers.push(ch);
          if (ch.power_kw > maxKw) maxKw = ch.power_kw;
        });
      } else {
        const itemPower = Number(item.max_power_kw) || 7;
        if (itemPower > maxKw) maxKw = itemPower;
        combinedChargers.push({
          type: item.standards?.[0] || 'Type-II AC',
          power_kw: itemPower,
          connectors: slots
        });
      }

      if (Number(item.max_power_kw) > maxKw) {
        maxKw = Number(item.max_power_kw);
      }
    }

    maxKw = Math.round(maxKw) || 22;

    // Realistic available slots (~70% available for booking)
    const availableSlots = Math.max(1, Math.min(combinedTotalSlots, Math.floor(combinedTotalSlots * 0.70)));
    const currentLoad = Math.min(100, Math.round(((combinedTotalSlots - availableSlots) / combinedTotalSlots) * 100));

    // Charging speed classification
    let chargingSpeed = 'fast';
    if (maxKw >= 100) chargingSpeed = 'ultra';
    else if (maxKw >= 50) chargingSpeed = 'superfast';
    else if (maxKw >= 22) chargingSpeed = 'fast';
    else chargingSpeed = 'standard';

    // Pricing & Wait Time
    const pricePerUnit = maxKw >= 100 ? 18 : maxKw >= 50 ? 15 : maxKw >= 22 ? 14 : 12;
    const waitingTime = currentLoad > 80 ? 12 : currentLoad > 50 ? 6 : 2;

    // Standards array
    const standardsList = Array.from(combinedStandards);
    if (standardsList.length === 0) standardsList.push('Type-II AC');

    // Updated name displaying highest combined power
    const baseDisplayName = primary.name.replace(/\(\d+kW\)/i, '').trim();
    const updatedName = `${baseDisplayName} (${maxKw}kW)`;

    mergedStations.push({
      id: `st-ev-${index++}`,
      name: updatedName,
      location: primary.location,
      latitude: primary.latitude,
      longitude: primary.longitude,
      total_slots: combinedTotalSlots,
      available_slots: availableSlots,
      charging_speed: chargingSpeed,
      current_load: currentLoad,
      price_per_unit: pricePerUnit,
      waiting_time: waitingTime,
      is_active: true,
      operator: primary.operator,
      ownership: primary.ownership || 'Government',
      state: primary.state,
      state_code: primary.state_code || primary.state?.substring(0, 3).toUpperCase(),
      district: primary.district,
      city: primary.city,
      address: primary.address || primary.location,
      max_power_kw: maxKw,
      standards: standardsList,
      vehicle_classes: maxKw >= 60 ? ['car', 'bus'] : ['car', 'two_wheeler'],
      total_chargers: combinedChargers.length,
      total_connectors: combinedConnectors,
      chargers: combinedChargers,
      source: primary.source || 'GOVT_INDIA_EV',
      created_at: primary.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
  }

  let totalOutputSlots = 0;
  for (const s of mergedStations) {
    totalOutputSlots += s.total_slots;
  }

  console.log(`\n✅ MERGE RESULTS:`);
  console.log(`• Previous duplicate entries: ${rawStations.length}`);
  console.log(`• Combined physical stations: ${mergedStations.length}`);
  console.log(`• Locations with combined slots (2+ entries merged): ${multiRowMergedCount}`);
  console.log(`• Total slots preserved: ${totalOutputSlots} (100% of ${totalInputSlots} slots preserved)`);

  // Write to db.json
  db.stations = mergedStations;
  if (!db.places_sync_state) db.places_sync_state = {};
  db.places_sync_state.total_discovered_all_time = mergedStations.length;
  saveDb(db);
  invalidateDbCache();

  // Write to client bundle
  const bundlePath = path.join(__dirname, '..', 'public', 'data', 'stations-bundle.json');
  fs.writeFileSync(bundlePath, JSON.stringify(mergedStations), 'utf8');

  const distPath = path.join(__dirname, '..', 'dist', 'data', 'stations-bundle.json');
  if (fs.existsSync(path.dirname(distPath))) {
    fs.mkdirSync(path.dirname(distPath), { recursive: true });
    fs.writeFileSync(distPath, JSON.stringify(mergedStations), 'utf8');
  }

  // Update fallback stations slice
  const fallbackPath = path.join(__dirname, '..', 'src', 'data', 'fallbackStations.ts');
  const sampleSlice = mergedStations.slice(0, 50);
  const fallbackContent = `import { Station } from '@/hooks/useStations';\n\nexport const fallbackStations: Station[] = ${JSON.stringify(sampleSlice, null, 2)};\n`;
  fs.writeFileSync(fallbackPath, fallbackContent, 'utf8');

  console.log('💾 Successfully saved merged stations to db.json, stations-bundle.json, and fallbackStations.ts');
}

mergeStationsByNameAndCoords();
