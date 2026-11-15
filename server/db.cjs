const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

let initialStations = [];
try {
  const fallbackPath = path.join(__dirname, '..', 'src', 'data', 'fallbackStations.ts');
  if (fs.existsSync(fallbackPath)) {
    const content = fs.readFileSync(fallbackPath, 'utf8');
    const jsonMatch = content.match(/export const fallbackStations: Station\[\] = (\[[\s\S]*?\]);/);
    if (jsonMatch) {
      const fn = new Function(`return ${jsonMatch[1]}`);
      initialStations = fn();
    }
  }
} catch (e) {
  console.log('Notice: fallbackStations could not be dynamically parsed:', e.message);
}

// High-Performance In-Memory DB Cache with Mtime Validation
let memoryDbCache = null;
let lastDbTarget = null;
let lastDbMtime = 0;

function invalidateDbCache() {
  memoryDbCache = null;
  lastDbTarget = null;
  lastDbMtime = 0;
}

function loadDb(dbFile) {
  const target = dbFile || path.join(__dirname, 'data', 'db.json');
  if (!fs.existsSync(path.dirname(target))) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
  }

  // Fast In-Memory Cache Check: If file has not changed on disk, return cached object immediately
  if (memoryDbCache && lastDbTarget === target && fs.existsSync(target)) {
    try {
      const stats = fs.statSync(target);
      if (stats.mtimeMs <= lastDbMtime) {
        return memoryDbCache;
      }
    } catch {
      // Fall through to disk read if stat fails
    }
  }

  if (!fs.existsSync(target)) {
    const defaultDb = {
      stations: [],
      users: [],
      bookings: [],
      emails: [],
      sessions: [],
      wallets: [],
      wallet_transactions: [],
      reviews: [],
      incidents: [],
      ocpp_logs: [],
      grid_metrics: {
        transformer_capacity_kw: 250,
        grid_frequency_hz: 50.0,
        power_factor: 0.98,
        safety_headroom_percent: 15,
        peak_hours: false,
        updated_at: new Date().toISOString()
      },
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
    saveDb(defaultDb, target);
    return defaultDb;
  }

  try {
    const raw = fs.readFileSync(target, 'utf8');
    const parsed = JSON.parse(raw);
    let dirty = false;

    if (!Array.isArray(parsed.stations)) {
      parsed.stations = [];
      dirty = true;
    }
    if (!Array.isArray(parsed.users)) { parsed.users = []; dirty = true; }
    if (process.env.NODE_ENV !== 'test') {
      if (!parsed.users.some(u => (u.email || '').toLowerCase() === 'operator@evcharge.in')) {
        parsed.users.push({
          id: 'usr-central-operator',
          email: 'operator@evcharge.in',
          full_name: 'Central CSMS Operator',
          role: 'admin',
          phone: '+91 98765 43210',
          created_at: new Date().toISOString(),
          email_verified_at: new Date().toISOString()
        });
        dirty = true;
      }
    }
    if (!Array.isArray(parsed.bookings)) { parsed.bookings = []; dirty = true; }
    if (!Array.isArray(parsed.emails)) { parsed.emails = []; dirty = true; }
    if (!Array.isArray(parsed.sessions)) { parsed.sessions = []; dirty = true; }
    if (!Array.isArray(parsed.wallets)) { parsed.wallets = []; dirty = true; }
    if (!Array.isArray(parsed.wallet_transactions)) { parsed.wallet_transactions = []; dirty = true; }
    if (!Array.isArray(parsed.reviews)) { parsed.reviews = []; dirty = true; }
    if (!Array.isArray(parsed.incidents)) { parsed.incidents = []; dirty = true; }
    if (!Array.isArray(parsed.ocpp_logs)) { parsed.ocpp_logs = []; dirty = true; }
    if (!parsed.grid_metrics) {
      parsed.grid_metrics = {
        transformer_capacity_kw: 250,
        grid_frequency_hz: 50.0,
        power_factor: 0.98,
        safety_headroom_percent: 15,
        peak_hours: false,
        updated_at: new Date().toISOString()
      };
      dirty = true;
    }
    if (!parsed.places_sync_state) {
      parsed.places_sync_state = {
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
      };
      dirty = true;
    }

    if (dirty) {
      saveDb(parsed, target);
    } else {
      memoryDbCache = parsed;
      lastDbTarget = target;
      try {
        lastDbMtime = fs.statSync(target).mtimeMs;
      } catch {
        lastDbMtime = Date.now();
      }
    }
    return parsed;
  } catch (err) {
    if (fs.existsSync(target)) {
      try {
        const raw = fs.readFileSync(target, 'utf8');
        const parsed = JSON.parse(raw);
        memoryDbCache = parsed;
        lastDbTarget = target;
        lastDbMtime = fs.statSync(target).mtimeMs;
        return parsed;
      } catch {}
    }
    throw new Error(`Stored database could not be read: ${err.message}`);
  }
}

function saveDb(data, dbFile) {
  const target = dbFile || path.join(__dirname, 'data', 'db.json');
  if (!fs.existsSync(path.dirname(target))) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
  }

  // Update in-memory reference immediately for instant 0ms reads
  memoryDbCache = data;
  lastDbTarget = target;
  lastDbMtime = Date.now();

  const serialized = JSON.stringify(data);
  try {
    const tempPath = target + '.' + crypto.randomUUID() + '.tmp';
    fs.writeFileSync(tempPath, serialized, 'utf8');
    fs.renameSync(tempPath, target);
    try {
      lastDbMtime = fs.statSync(target).mtimeMs;
    } catch {
      // keep current timestamp
    }
  } catch {
    fs.writeFileSync(target, serialized, 'utf8');
    try {
      lastDbMtime = fs.statSync(target).mtimeMs;
    } catch {
      // keep current timestamp
    }
  }
}

module.exports = {
  loadDb,
  saveDb,
  invalidateDbCache,
  initialStations
};
