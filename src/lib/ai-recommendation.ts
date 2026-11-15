import trainedWeights from './trained_model_weights.json';

// AI-based station recommendation engine powered by trained ML models
export interface StationData {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  total_slots: number;
  available_slots: number;
  charging_speed: string;
  current_load: number;
  price_per_unit: number;
  waiting_time: number;
  standards?: string[];
  vehicle_classes?: string[];
  operator?: string;
  max_power_kw?: number;
}

export function isStationCarCompatible(station: StationData): boolean {
  if (!station) return false;
  const op = (station.operator || '').toLowerCase();
  const name = (station.name || '').toLowerCase();
  const stds = (Array.isArray(station.standards) ? station.standards : []).map(x => String(x || '').toLowerCase());

  // Ather Grid stations are dedicated 2-wheeler scooter chargers (cannot charge 4-wheeler cars)
  if (op.includes('ather') || name.includes('ather')) return false;

  const hasCarPlug = stds.some(x =>
    x.includes('ccs') ||
    x.includes('type-ii') ||
    x.includes('type 2') ||
    x.includes('bharat dc') ||
    x.includes('chademo') ||
    (station.max_power_kw && station.max_power_kw >= 22)
  );

  const isOnlyLev = stds.length > 0 && stds.every(x => x.includes('lev') || x.includes('is-17017')) && !hasCarPlug;
  if (isOnlyLev) return false;

  if (Array.isArray(station.vehicle_classes) && station.vehicle_classes.length > 0 && !station.vehicle_classes.includes('car')) {
    return false;
  }

  return true;
}

export interface RecommendationResult {
  stationId: string;
  predictedWaitingTime: number;
  stationScore: number;
  distance: number;
  predictedChargeDuration?: number;
}

export function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const l1 = Number(lat1) || 0;
  const o1 = Number(lon1) || 0;
  const l2 = Number(lat2) || 0;
  const o2 = Number(lon2) || 0;
  const R = 6371; // Earth radius in km
  const dLat = ((l2 - l1) * Math.PI) / 180;
  const dLon = ((o2 - o1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((l1 * Math.PI) / 180) * Math.cos((l2 * Math.PI) / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getChargerKw(speed?: string): number {
  if (!speed) return 22;
  const s = String(speed).toLowerCase();
  switch (s) {
    case 'ultra': return 240;
    case 'superfast': return 120;
    case 'fast': return 50;
    default: return 22; // standard
  }
}

function isCurrentPeakHour(): number {
  const hour = new Date().getHours();
  return ((hour >= 8 && hour <= 11) || (hour >= 17 && hour <= 21)) ? 1 : 0;
}

/**
 * Predict queue waiting time using trained Multivariate Ridge Regression Model with Interaction Terms
 */
export function predictWaitingTime(
  station: StationData,
  userLat: number,
  userLng: number,
  precomputedIsPeak?: number,
  precomputedDist?: number
): number {
  if (!station) return 0;
  const model = trainedWeights.wait_time_model;
  const totalSlots = Math.max(1, Number(station.total_slots) || 1);
  const availableSlots = Math.max(0, Number(station.available_slots) || 0);
  const occupancyRate = (totalSlots - availableSlots) / totalSlots;
  const currentLoad = Number(station.current_load) || 0;
  const isPeak = precomputedIsPeak !== undefined ? precomputedIsPeak : isCurrentPeakHour();
  const kw = getChargerKw(station.charging_speed);

  // Features matching trained model:
  // [occupancy_rate, current_load_pct, is_peak_hour, available_slots, total_slots, charger_speed_kw, interaction]
  const sample = [
    occupancyRate,
    currentLoad,
    isPeak,
    availableSlots,
    totalSlots,
    kw,
    occupancyRate * currentLoad
  ];

  let rawWait = model.bias;
  for (let j = 0; j < sample.length; j++) {
    const norm = (sample[j] - model.means[j]) / model.stds[j];
    rawWait += model.weights[j] * norm;
  }

  // Include travel time based on distance (city avg ~2.2 min / km)
  const dist = precomputedDist !== undefined
    ? precomputedDist
    : haversineDistance(userLat, userLng, Number(station.latitude) || 0, Number(station.longitude) || 0);
  const travelTime = dist * 2.2;

  // Queue waiting penalty when 0 slots available
  const queueBuffer = availableSlots === 0 ? 15 : (availableSlots === 1 ? 5 : 0);

  const finalWait = Math.round(Math.max(0, rawWait + travelTime + queueBuffer));
  return finalWait;
}

/**
 * Predict charging duration in minutes using trained Battery & Charger curve regression
 */
export function predictChargingDuration(
  chargerSpeed?: string,
  currentSoc = 20,
  targetSoc = 80,
  batteryCapacityKwh = 45
): number {
  const model = trainedWeights.charge_duration_model;
  const kw = getChargerKw(chargerSpeed);
  const deltaKwh = ((targetSoc - currentSoc) / 100) * batteryCapacityKwh;
  const ambientTempC = 30; // standard ambient temperature

  // [delta_kwh, charger_speed_kw, ambient_temp_c, current_soc_pct, target_soc_pct, interaction]
  const sample = [
    deltaKwh,
    kw,
    ambientTempC,
    currentSoc,
    targetSoc,
    deltaKwh / Math.max(10, kw)
  ];

  let durationMin = model.bias;
  for (let j = 0; j < sample.length; j++) {
    const norm = (sample[j] - model.means[j]) / model.stds[j];
    durationMin += model.weights[j] * norm;
  }

  return Math.round(Math.max(15, durationMin));
}

/**
 * Calculate multi-objective composite station recommendation score using trained ML model
 */
export function scoreStation(
  station: StationData,
  userLat: number,
  userLng: number,
  userVehicleType: 'car' | 'two_wheeler' | 'all' = 'car',
  precomputedDist?: number,
  precomputedWaitTime?: number
): number {
  if (!station) return 0;
  // If the driver is driving a 4-wheeler car, 2-wheeler only stations cannot charge cars
  if (userVehicleType === 'car' && !isStationCarCompatible(station)) {
    return 0;
  }

  const model = trainedWeights.recommendation_score_model;
  const dist = precomputedDist !== undefined
    ? precomputedDist
    : haversineDistance(userLat, userLng, Number(station.latitude) || 0, Number(station.longitude) || 0);
  const waitTime = precomputedWaitTime !== undefined
    ? precomputedWaitTime
    : predictWaitingTime(station, userLat, userLng, undefined, dist);
  const availRatio = (Number(station.available_slots) || 0) / Math.max(1, Number(station.total_slots) || 1);
  const kw = getChargerKw(station.charging_speed);
  const price = Number(station.price_per_unit) || 15;

  // [distance_km, wait_time_min, availability_ratio, charger_speed_kw, price_per_unit]
  const sample = [
    dist,
    waitTime,
    availRatio,
    kw,
    price
  ];

  let score = model.bias;
  for (let j = 0; j < sample.length; j++) {
    const norm = (sample[j] - model.means[j]) / model.stds[j];
    score += model.weights[j] * norm;
  }

  // Fast DC compatibility bonus for 4-wheelers
  const speedStr = (station.charging_speed || '').toLowerCase();
  if (userVehicleType === 'car' && (speedStr === 'ultra' || speedStr === 'superfast' || (station.max_power_kw && station.max_power_kw >= 50))) {
    score += 5;
  }

  // Bound score between 5 and 99
  return Math.round(Math.min(99, Math.max(5, score)));
}

/**
 * Get sorted recommendations for all stations (optimized for high-scale 2,000+ station directories)
 */
export function getRecommendations(
  stations: StationData[],
  userLat: number,
  userLng: number,
  userVehicleType: 'car' | 'two_wheeler' | 'all' = 'car'
): RecommendationResult[] {
  if (!stations || !Array.isArray(stations) || stations.length === 0) return [];

  const isPeak = isCurrentPeakHour();
  const isCar = userVehicleType === 'car';
  const len = stations.length;
  const results: RecommendationResult[] = new Array(len);
  let count = 0;

  for (let i = 0; i < len; i++) {
    const s = stations[i];
    if (!s) continue;

    const dist = Math.round(haversineDistance(userLat, userLng, Number(s.latitude) || 0, Number(s.longitude) || 0) * 10) / 10;
    const carOk = isStationCarCompatible(s);

    // Incompatible 2-wheeler stations are given score 0 so they NEVER appear as AI Recommended for 4-wheelers
    if (isCar && !carOk) {
      results[count++] = {
        stationId: s.id,
        predictedWaitingTime: 99,
        stationScore: 0,
        distance: dist,
        predictedChargeDuration: 0
      };
      continue;
    }

    // Fast path for faraway stations to keep main UI thread running at 60 FPS
    if (dist > 250) {
      const baseScore = (s.available_slots || 0) > 0 ? 60 : 35;
      const kwBonus = getChargerKw(s.charging_speed) >= 50 ? 10 : 0;
      results[count++] = {
        stationId: s.id,
        predictedWaitingTime: s.waiting_time || ((s.available_slots || 0) === 0 ? 15 : 3),
        stationScore: Math.max(10, Math.min(85, baseScore + kwBonus - Math.round(dist / 50))),
        distance: dist,
        predictedChargeDuration: 35
      };
      continue;
    }

    const waitTime = predictWaitingTime(s, userLat, userLng, isPeak, dist);
    const score = scoreStation(s, userLat, userLng, userVehicleType, dist, waitTime);

    results[count++] = {
      stationId: s.id,
      predictedWaitingTime: waitTime,
      stationScore: score,
      distance: dist,
      predictedChargeDuration: predictChargingDuration(s.charging_speed)
    };
  }

  if (count < len) results.length = count;
  return results.sort((a, b) => b.stationScore - a.stationScore);
}

export const ML_MODEL_METADATA = trainedWeights.metadata;
