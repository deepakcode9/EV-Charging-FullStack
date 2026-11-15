export interface StationAmenity {
  id: string;
  label: string;
  icon: string;
}

export interface StationFeatureMeta {
  connectors: string[];
  amenities: StationAmenity[];
  powerRatingKw: number;
  isCarCompatible: boolean;
  isCarFastCharge: boolean;
  isTwoWheelerOnly: boolean;
  vehicleBadgeText: string;
}

const featureCache = new Map<string, StationFeatureMeta>();

export function getStationFeatureMeta(station: {
  id?: string;
  name: string;
  location: string;
  charging_speed?: string;
  standards?: string[];
  chargers?: Array<{ type: string; power_kw: number; connectors?: number }>;
  max_power_kw?: number;
  operator?: string;
  vehicle_classes?: string[];
}): StationFeatureMeta {
  const cacheKey = station.id || `${station.name}#${station.location}#${station.charging_speed}#${station.max_power_kw}`;
  const hit = featureCache.get(cacheKey);
  if (hit) return hit;

  const speed = (station.charging_speed || '').toLowerCase();
  const name = (station.name || '').toLowerCase();
  const loc = (station.location || '').toLowerCase();
  const operator = (station.operator || '').toLowerCase();
  const maxKw = Math.round(station.max_power_kw || 0);

  // 1. Determine Connectors from authentic database chargers & standards
  const connectorSet = new Set<string>();

  if (Array.isArray(station.chargers) && station.chargers.length > 0) {
    for (const ch of station.chargers) {
      const p = Math.round(ch.power_kw) || maxKw;
      const t = (ch.type || '').toUpperCase();
      if (t.includes('CCS')) {
        connectorSet.add(`CCS-2 DC Fast (${p || 60}kW)`);
      } else if (t.includes('TYPE-II') || t.includes('TYPE 2') || t.includes('TYPE II')) {
        connectorSet.add(`Type-2 AC (${p || 7.4}kW)`);
      } else if (t.includes('BHARAT DC')) {
        connectorSet.add(`Bharat DC-001 (${p || 15}kW)`);
      } else if (t.includes('BHARAT AC')) {
        connectorSet.add(`Bharat AC-001 (3.3kW)`);
      } else if (t.includes('CHADEMO')) {
        connectorSet.add(`CHAdeMO (${p || 50}kW)`);
      } else if (t.includes('LEV DC') || t.includes('IS-17017')) {
        connectorSet.add(`LEV DC (2-Wheeler / Ather)`);
      } else if (t.includes('LEV AC')) {
        connectorSet.add(`16A AC Socket (3.3kW)`);
      } else {
        connectorSet.add(`${ch.type} (${p}kW)`);
      }
    }
  } else if (Array.isArray(station.standards) && station.standards.length > 0) {
    for (const rawStd of station.standards) {
      const std = (rawStd || '').toUpperCase();
      if (std.includes('CCS')) {
        connectorSet.add(`CCS-2 DC Fast (${maxKw || 60}kW)`);
      } else if (std.includes('TYPE-II') || std.includes('TYPE 2') || std.includes('TYPE II')) {
        connectorSet.add(`Type-2 AC (${maxKw || 7.4}kW)`);
      } else if (std.includes('BHARAT DC')) {
        connectorSet.add(`Bharat DC-001 (${maxKw || 15}kW)`);
      } else if (std.includes('BHARAT AC')) {
        connectorSet.add(`Bharat AC-001 (3.3kW)`);
      } else if (std.includes('CHADEMO')) {
        connectorSet.add(`CHAdeMO (${maxKw || 50}kW)`);
      } else if (std.includes('LEV DC') || std.includes('IS-17017')) {
        connectorSet.add(`LEV DC (2-Wheeler / Ather)`);
      } else if (std.includes('LEV AC')) {
        connectorSet.add(`16A AC Socket (3.3kW)`);
      } else {
        connectorSet.add(rawStd);
      }
    }
  }

  // Fallback only if no chargers or standards are recorded
  if (connectorSet.size === 0) {
    if (operator.includes('ather')) {
      connectorSet.add(`LEV DC (2-Wheeler / Ather)`);
    } else if (speed === 'ultra' || maxKw >= 100) {
      connectorSet.add(`CCS-2 DC Fast (${maxKw || 120}kW)`);
      connectorSet.add(`Type-2 AC (22kW)`);
    } else if (speed === 'superfast' || maxKw >= 50) {
      connectorSet.add(`CCS-2 DC Fast (${maxKw || 60}kW)`);
    } else if (speed === 'fast' || maxKw >= 22) {
      connectorSet.add(`CCS-2 DC Fast (${maxKw || 30}kW)`);
      connectorSet.add(`Type-2 AC (7.4kW)`);
    } else if (maxKw >= 7) {
      connectorSet.add(`Type-2 AC (${maxKw || 7.4}kW)`);
    } else {
      connectorSet.add(`16A AC Socket (3.3kW)`);
    }
  }

  const connectors = Array.from(connectorSet);

  // 2. Determine Vehicle Compatibility (Cars vs. 2-Wheelers)
  const hasCcsFast = connectors.some(c => c.includes('CCS') || c.includes('CHAdeMO') || c.includes('Bharat DC'));
  const hasType2 = connectors.some(c => c.includes('Type-2') || c.includes('Type 2'));
  const isAther = operator.includes('ather') || name.includes('ather');
  const isAllLev = connectors.every(c => c.includes('LEV') || c.includes('16A AC Socket') || c.includes('2-Wheeler'));

  const isTwoWheelerOnly = isAther || (isAllLev && !hasCcsFast && !hasType2 && !connectors.some(c => c.includes('Type-2')));
  const isCarFastCharge = hasCcsFast && !isTwoWheelerOnly;
  const isCarCompatible = (hasCcsFast || hasType2) && !isTwoWheelerOnly;

  let vehicleBadgeText = '⚡ DC Fast (Cars & SUVs)';
  if (isTwoWheelerOnly) {
    vehicleBadgeText = '🛵 2-Wheeler Only (No Car Fast Charge)';
  } else if (isCarFastCharge) {
    vehicleBadgeText = '⚡ DC Fast (Cars & SUVs)';
  } else if (isCarCompatible) {
    vehicleBadgeText = '🚗 AC Destination (Cars)';
  } else {
    vehicleBadgeText = '🔌 16A Slow Socket (Emergency Only)';
  }

  // 3. Power rating
  const powerRatingKw = maxKw > 0 ? maxKw : isCarFastCharge ? 60 : isCarCompatible ? 7.4 : 3.3;

  // 4. Nearby Amenities
  const amenities: StationAmenity[] = [{ id: 'restroom', label: 'Restroom', icon: '🚻' }];

  if (
    name.includes('mall') ||
    loc.includes('mall') ||
    name.includes('dlf') ||
    name.includes('gip') ||
    name.includes('centre') ||
    name.includes('city')
  ) {
    amenities.push(
      { id: 'cafe', label: 'Café & Food', icon: '☕' },
      { id: 'wifi', label: 'Free Wi-Fi', icon: '📶' },
      { id: 'shopping', label: 'Shopping', icon: '🛍️' },
      { id: 'security', label: '24/7 Security', icon: '🛡️' }
    );
  } else if (name.includes('hospital') || loc.includes('hospital') || name.includes('fortis')) {
    amenities.push(
      { id: '247', label: '24/7 Open', icon: '🕒' },
      { id: 'security', label: 'Guarded', icon: '🛡️' },
      { id: 'pharmacy', label: 'Pharmacy', icon: '💊' }
    );
  } else if (name.includes('metro') || loc.includes('metro')) {
    amenities.push(
      { id: 'transit', label: 'Metro Connect', icon: '🚇' },
      { id: 'wifi', label: 'Wi-Fi Zone', icon: '📶' },
      { id: 'security', label: 'CCTV Monitored', icon: '📹' }
    );
  } else {
    amenities.push(
      { id: 'cafe', label: 'Tea & Snacks', icon: '☕' },
      { id: 'security', label: 'CCTV Monitored', icon: '📹' },
      { id: 'parking', label: 'Covered Bay', icon: '🅿️' }
    );
  }

  const meta: StationFeatureMeta = {
    connectors,
    amenities,
    powerRatingKw,
    isCarCompatible,
    isCarFastCharge,
    isTwoWheelerOnly,
    vehicleBadgeText
  };

  if (featureCache.size < 50000) {
    featureCache.set(cacheKey, meta);
  }
  return meta;
}
