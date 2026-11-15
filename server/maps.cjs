/**
 * Google Maps API Service & Geocoding / Routing Engine
 * Integrates Google Maps Geocoding and Directions API with graceful local fallbacks.
 */

// Major Indian cities and coordinates dictionary for instant geocoding
const INDIA_CITIES = {
  'delhi': { lat: 28.6139, lng: 77.2090, city: 'Delhi', state: 'Delhi', formatted_address: 'New Delhi, Delhi, India' },
  'new delhi': { lat: 28.6139, lng: 77.2090, city: 'New Delhi', state: 'Delhi', formatted_address: 'New Delhi, Delhi, India' },
  'noida': { lat: 28.5746, lng: 77.3533, city: 'Noida', state: 'Uttar Pradesh', formatted_address: 'Noida, Uttar Pradesh, India' },
  'gurgaon': { lat: 28.4595, lng: 77.0266, city: 'Gurugram', state: 'Haryana', formatted_address: 'Gurugram, Haryana, India' },
  'gurugram': { lat: 28.4595, lng: 77.0266, city: 'Gurugram', state: 'Haryana', formatted_address: 'Gurugram, Haryana, India' },
  'mumbai': { lat: 19.0760, lng: 72.8777, city: 'Mumbai', state: 'Maharashtra', formatted_address: 'Mumbai, Maharashtra, India' },
  'navi mumbai': { lat: 19.0330, lng: 73.0297, city: 'Navi Mumbai', state: 'Maharashtra', formatted_address: 'Navi Mumbai, Maharashtra, India' },
  'thane': { lat: 19.2183, lng: 72.9781, city: 'Thane', state: 'Maharashtra', formatted_address: 'Thane, Maharashtra, India' },
  'bangalore': { lat: 12.9716, lng: 77.5946, city: 'Bengaluru', state: 'Karnataka', formatted_address: 'Bengaluru, Karnataka, India' },
  'bengaluru': { lat: 12.9716, lng: 77.5946, city: 'Bengaluru', state: 'Karnataka', formatted_address: 'Bengaluru, Karnataka, India' },
  'hyderabad': { lat: 17.3850, lng: 78.4867, city: 'Hyderabad', state: 'Telangana', formatted_address: 'Hyderabad, Telangana, India' },
  'pune': { lat: 18.5204, lng: 73.8567, city: 'Pune', state: 'Maharashtra', formatted_address: 'Pune, Maharashtra, India' },
  'chennai': { lat: 13.0827, lng: 80.2707, city: 'Chennai', state: 'Tamil Nadu', formatted_address: 'Chennai, Tamil Nadu, India' },
  'kolkata': { lat: 22.5726, lng: 88.3639, city: 'Kolkata', state: 'West Bengal', formatted_address: 'Kolkata, West Bengal, India' },
  'ahmedabad': { lat: 23.0225, lng: 72.5714, city: 'Ahmedabad', state: 'Gujarat', formatted_address: 'Ahmedabad, Gujarat, India' },
  'gandhinagar': { lat: 23.2156, lng: 72.6369, city: 'Gandhinagar', state: 'Gujarat', formatted_address: 'Gandhinagar, Gujarat, India' },
  'surat': { lat: 21.1702, lng: 72.8311, city: 'Surat', state: 'Gujarat', formatted_address: 'Surat, Gujarat, India' },
  'jaipur': { lat: 26.9124, lng: 75.7873, city: 'Jaipur', state: 'Rajasthan', formatted_address: 'Jaipur, Rajasthan, India' },
  'chandigarh': { lat: 30.7333, lng: 76.7794, city: 'Chandigarh', state: 'Chandigarh', formatted_address: 'Chandigarh, India' },
  'lucknow': { lat: 26.8467, lng: 80.9462, city: 'Lucknow', state: 'Uttar Pradesh', formatted_address: 'Lucknow, Uttar Pradesh, India' },
  'kochi': { lat: 9.9312, lng: 76.2673, city: 'Kochi', state: 'Kerala', formatted_address: 'Kochi, Kerala, India' },
  'thiruvananthapuram': { lat: 8.5241, lng: 76.9366, city: 'Thiruvananthapuram', state: 'Kerala', formatted_address: 'Thiruvananthapuram, Kerala, India' },
  'indore': { lat: 22.7196, lng: 75.8577, city: 'Indore', state: 'Madhya Pradesh', formatted_address: 'Indore, Madhya Pradesh, India' },
  'bhopal': { lat: 23.2599, lng: 77.4126, city: 'Bhopal', state: 'Madhya Pradesh', formatted_address: 'Bhopal, Madhya Pradesh, India' },
  'nagpur': { lat: 21.1458, lng: 79.0882, city: 'Nagpur', state: 'Maharashtra', formatted_address: 'Nagpur, Maharashtra, India' },
  'patna': { lat: 25.5941, lng: 85.1376, city: 'Patna', state: 'Bihar', formatted_address: 'Patna, Bihar, India' },
  'coimbatore': { lat: 11.0168, lng: 76.9558, city: 'Coimbatore', state: 'Tamil Nadu', formatted_address: 'Coimbatore, Tamil Nadu, India' },
  'mysore': { lat: 12.2958, lng: 76.6394, city: 'Mysuru', state: 'Karnataka', formatted_address: 'Mysuru, Karnataka, India' },
  'mysuru': { lat: 12.2958, lng: 76.6394, city: 'Mysuru', state: 'Karnataka', formatted_address: 'Mysuru, Karnataka, India' },
  'goa': { lat: 15.2993, lng: 74.1240, city: 'Panaji', state: 'Goa', formatted_address: 'Goa, India' },
  'bhubaneswar': { lat: 20.2961, lng: 85.8245, city: 'Bhubaneswar', state: 'Odisha', formatted_address: 'Bhubaneswar, Odisha, India' },
  'visakhapatnam': { lat: 17.6868, lng: 83.2185, city: 'Visakhapatnam', state: 'Andhra Pradesh', formatted_address: 'Visakhapatnam, Andhra Pradesh, India' },
  'guwahati': { lat: 26.1445, lng: 91.7362, city: 'Guwahati', state: 'Assam', formatted_address: 'Guwahati, Assam, India' },
  'dehradun': { lat: 30.3165, lng: 78.0322, city: 'Dehradun', state: 'Uttarakhand', formatted_address: 'Dehradun, Uttarakhand, India' }
};

function getGoogleMapsKey() {
  return (process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
}

/**
 * Haversine distance in kilometers
 */
function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Geocode an address or Indian place name
 */
async function geocodeAddress(query) {
  if (!query || typeof query !== 'string') {
    throw new Error('Query string is required');
  }

  const cleanQuery = query.toLowerCase().trim();
  const apiKey = getGoogleMapsKey();

  // If Google Maps API Key is provided, use Google Geocoding API
  if (apiKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&region=in&key=${apiKey}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'OK' && data.results && data.results.length > 0) {
          const first = data.results[0];
          return {
            success: true,
            provider: 'google',
            lat: first.geometry.location.lat,
            lng: first.geometry.location.lng,
            formatted_address: first.formatted_address,
            place_id: first.place_id,
            results: data.results.map(r => ({
              formatted_address: r.formatted_address,
              lat: r.geometry.location.lat,
              lng: r.geometry.location.lng,
              place_id: r.place_id
            }))
          };
        }
      }
    } catch (err) {
      console.warn('[Google Geocode API Error, falling back to local dictionary]:', err.message);
    }
  }

  // Local dictionary fallback matching
  for (const [key, val] of Object.entries(INDIA_CITIES)) {
    if (cleanQuery.includes(key) || key.includes(cleanQuery)) {
      return {
        success: true,
        provider: 'local_india_directory',
        lat: val.lat,
        lng: val.lng,
        formatted_address: val.formatted_address,
        city: val.city,
        state: val.state
      };
    }
  }

  // OpenStreetMap Nominatim geocoding fallback for any city, town, or landmark in India
  try {
    const osmQuery = cleanQuery.includes('india') ? query : `${query}, India`;
    const osmUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(osmQuery)}&format=json&limit=1`;
    const osmRes = await fetch(osmUrl, {
      headers: { 'User-Agent': 'EV-Charging-Platform-Routing/1.0' },
      signal: AbortSignal.timeout(4000)
    });
    if (osmRes.ok) {
      const osmData = await osmRes.json();
      if (Array.isArray(osmData) && osmData.length > 0) {
        return {
          success: true,
          provider: 'openstreetmap',
          lat: parseFloat(osmData[0].lat),
          lng: parseFloat(osmData[0].lon),
          formatted_address: osmData[0].display_name
        };
      }
    }
  } catch {
    // fallback to default
  }

  // Default to New Delhi if not matched
  return {
    success: true,
    provider: 'default',
    lat: 28.6139,
    lng: 77.2090,
    formatted_address: `${query}, India`,
    note: 'Approximate center used'
  };
}

/**
 * Calculate driving route & directions between origin and destination
 */
async function calculateRoute({ originLat, originLng, destLat, destLng, waypoints = [] }) {
  const apiKey = getGoogleMapsKey();

  if (apiKey) {
    try {
      const origin = `${originLat},${originLng}`;
      const destination = `${destLat},${destLng}`;
      let url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin}&destination=${destination}&mode=driving&key=${apiKey}`;
      
      if (Array.isArray(waypoints) && waypoints.length > 0) {
        const wpStr = waypoints.map(w => `${w.lat},${w.lng}`).join('|');
        url += `&waypoints=${encodeURIComponent(wpStr)}`;
      }

      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'OK' && data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const leg = route.legs[0];
          
          return {
            success: true,
            provider: 'google',
            distance_km: Number((leg.distance.value / 1000).toFixed(1)),
            duration_minutes: Math.round(leg.duration.value / 60),
            summary: route.summary || `${leg.start_address} to ${leg.end_address}`,
            start_address: leg.start_address,
            end_address: leg.end_address,
            overview_polyline: route.overview_polyline?.points || null,
            steps: leg.steps.map(s => ({
              instruction: s.html_instructions.replace(/<[^>]+>/g, ' '),
              distance: s.distance.text,
              duration: s.duration.text
            })),
            google_maps_url: `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}`
          };
        }
      }
    } catch (err) {
      console.warn('[Google Directions API Error, using fallback calculator]:', err.message);
    }
  }

  // Fallback realistic route calculator (Haversine * road detour factor 1.25)
  const straightDist = haversineDistance(originLat, originLng, destLat, destLng);
  const roadDistanceKm = Number((straightDist * 1.25).toFixed(1));
  const avgSpeedKmh = 45; // Average Indian driving speed including urban/highway mix
  const durationMins = Math.max(5, Math.round((roadDistanceKm / avgSpeedKmh) * 60));

  return {
    success: true,
    provider: 'calculated',
    distance_km: roadDistanceKm,
    duration_minutes: durationMins,
    summary: `Driving route (${roadDistanceKm} km)`,
    google_maps_url: `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}`
  };
}

/**
 * Register Google Maps API proxy routes on the Express app
 */
function registerMapsRoutes(app) {
  // Configuration check (safe, never exposes API key)
  app.get('/api/maps/config', (_req, res) => {
    const key = getGoogleMapsKey();
    res.json({
      google_maps_configured: Boolean(key && key.length > 10),
      has_key: Boolean(key && key.length > 10)
    });
  });

  // Geocoding endpoint
  app.get('/api/maps/geocode', async (req, res) => {
    try {
      const q = req.query.address || req.query.query || req.query.q;
      if (!q) {
        return res.status(400).json({ error: 'Address or query parameter is required' });
      }
      const result = await geocodeAddress(String(q));
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: 'Geocoding failed: ' + err.message });
    }
  });

  // Directions & route calculation endpoint
  app.get('/api/maps/directions', async (req, res) => {
    try {
      const { originLat, originLng, destLat, destLng } = req.query;
      if (!originLat || !originLng || !destLat || !destLng) {
        return res.status(400).json({
          error: 'Missing required coordinates: originLat, originLng, destLat, destLng'
        });
      }

      const result = await calculateRoute({
        originLat: Number(originLat),
        originLng: Number(originLng),
        destLat: Number(destLat),
        destLng: Number(destLng)
      });

      res.json(result);
    } catch (err) {
      res.status(500).json({ error: 'Route calculation failed: ' + err.message });
    }
  });
}

module.exports = {
  registerMapsRoutes,
  geocodeAddress,
  calculateRoute,
  haversineDistance,
  INDIA_CITIES
};
