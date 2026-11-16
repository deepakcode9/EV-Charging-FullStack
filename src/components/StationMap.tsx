import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  Circle,
  useMap,
  ZoomControl,
} from 'react-leaflet';
import L from 'leaflet';
import {
  useJsApiLoader,
  GoogleMap,
  MarkerF,
  InfoWindowF,
  DirectionsRenderer,
  TrafficLayer,
} from '@react-google-maps/api';
import { Station } from '@/hooks/useStations';
import { useIsMobile } from '@/hooks/use-mobile';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Navigation,
  Compass,
  Zap,
  ExternalLink,
  Maximize2,
  Minimize2,
  Clock,
  Car,
  X,
  Search,
  Sparkles,
  MapPin,
  Route,
  Layers,
  Info,
  Lock,
  Unlock,
} from 'lucide-react';

const DEG2RAD = 0.017453292519943295;
export function haversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  if (lat1 === lat2 && lon1 === lon2) return 0;
  const R = 6371; // km
  const dLat = (lat2 - lat1) * DEG2RAD;
  const dLon = (lon2 - lon1) * DEG2RAD;
  const sinDLat = Math.sin(dLat * 0.5);
  const sinDLon = Math.sin(dLon * 0.5);
  const a =
    sinDLat * sinDLat +
    Math.cos(lat1 * DEG2RAD) *
      Math.cos(lat2 * DEG2RAD) *
      sinDLon * sinDLon;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface StationMapProps {
  stations: Station[];
  center?: [number, number];
  userLocation?: { latitude: number; longitude: number } | null;
  onStationClick?: (id: string) => void;
  showUserLocation?: boolean;
  selectedStationId?: string;
}

// Controller component to smoothly fly/pan Leaflet coordinates
function MapController({
  center,
  zoom,
  target,
  bounds,
}: {
  center: [number, number];
  zoom?: number;
  target?: { center: [number, number]; zoom?: number } | null;
  bounds?: [[number, number], [number, number]] | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (target) {
      map.flyTo(target.center, target.zoom ?? 14, { duration: 1.2 });
    } else if (bounds) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13, duration: 1.0 });
    } else if (center) {
      map.setView(center, zoom ?? map.getZoom());
    }
  }, [center, target, zoom, bounds, map]);

  return null;
}

// Custom Leaflet Pin Icons with clear slot numbers and status
function createStationIcon(availableSlots: number, isSelected: boolean) {
  const isAvailable = availableSlots > 0;
  const bgColor = isSelected ? '#3b82f6' : isAvailable ? '#10b981' : '#ef4444';
  const size = isSelected ? 46 : 38;
  const pulseStyle = isSelected
    ? 'transform: scale(1.12); filter: drop-shadow(0 0 12px rgba(59, 130, 246, 0.8));'
    : 'filter: drop-shadow(0 3px 6px rgba(0,0,0,0.35));';

  const svg = `
    <div style="position: relative; width: ${size}px; height: ${size + 12}px; display: flex; flex-direction: column; align-items: center; cursor: pointer; transition: all 0.2s ease; ${pulseStyle}">
      <div style="width: ${size}px; height: ${size}px; border-radius: 50%; background: ${bgColor}; border: 3px solid #ffffff; display: flex; flex-direction: column; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(0,0,0,0.4);">
        <span style="color: #ffffff; font-family: system-ui, sans-serif; font-weight: 800; font-size: ${isSelected ? '15px' : '13px'}; line-height: 1;">${availableSlots}</span>
        <span style="color: rgba(255,255,255,0.85); font-family: system-ui, sans-serif; font-weight: 600; font-size: 8px; text-transform: uppercase;">SLOTS</span>
      </div>
      <div style="width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent; border-top: 10px solid ${bgColor}; margin-top: -1px;"></div>
    </div>
  `;

  return L.divIcon({
    html: svg,
    className: 'custom-station-pin',
    iconSize: [size, size + 12],
    iconAnchor: [size / 2, size + 12],
    popupAnchor: [0, -(size + 12)],
  });
}

function createUserIcon() {
  const svg = `
    <div style="position: relative; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center;">
      <div style="position: absolute; width: 34px; height: 34px; border-radius: 50%; background: rgba(37, 99, 235, 0.35); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
      <div style="position: relative; width: 20px; height: 20px; border-radius: 50%; background: #2563eb; border: 3px solid #ffffff; box-shadow: 0 2px 8px rgba(0,0,0,0.5);"></div>
      <div style="position: absolute; width: 6px; height: 6px; border-radius: 50%; background: #ffffff;"></div>
    </div>
  `;
  return L.divIcon({
    html: svg,
    className: 'custom-user-pin',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

// In-memory Leaflet Icon Cache: Eliminates hundreds of DOM/L.divIcon instantiations per frame
const stationIconCache = new Map<string, L.DivIcon>();
function getCachedStationIcon(availableSlots: number, isSelected: boolean): L.DivIcon {
  const key = `${availableSlots}_${isSelected}`;
  let icon = stationIconCache.get(key);
  if (!icon) {
    icon = createStationIcon(availableSlots, isSelected);
    stationIconCache.set(key, icon);
  }
  return icon;
}

let userIconCache: L.DivIcon | null = null;
function getCachedUserIcon(): L.DivIcon {
  if (!userIconCache) {
    userIconCache = createUserIcon();
  }
  return userIconCache;
}

export interface IndiaHub {
  name: string;
  lat: number;
  lng: number;
  zoom: number;
  stateCode?: string;
}

// Quick City & Regional Hub Coordinates across India
const INDIA_HUBS: IndiaHub[] = [
  { name: '🇮🇳 All India', lat: 22.5937, lng: 78.9629, zoom: 5 },
  { name: 'Delhi NCR', lat: 28.6139, lng: 77.209, zoom: 11, stateCode: 'Delhi' },
  { name: 'Gujarat', lat: 22.5092, lng: 72.1701, zoom: 8, stateCode: 'Gujarat' },
  { name: 'Andhra Pradesh', lat: 15.8161, lng: 80.3486, zoom: 8, stateCode: 'Andhra Pradesh' },
  { name: 'Haryana', lat: 28.8, lng: 76.8, zoom: 9, stateCode: 'Haryana' },
  { name: 'Bengaluru & KA', lat: 13.0, lng: 77.6, zoom: 10, stateCode: 'Karnataka' },
  { name: 'Bihar & JH', lat: 25.0, lng: 85.5, zoom: 8, stateCode: 'Bihar' },
  { name: 'Assam & NE', lat: 26.4928, lng: 92.6312, zoom: 8, stateCode: 'Assam' },
  { name: 'Goa', lat: 15.4323, lng: 73.9054, zoom: 10, stateCode: 'Goa' },
  { name: 'Mumbai & Pune', lat: 18.8, lng: 73.1, zoom: 10, stateCode: 'Maharashtra' },
  { name: 'Himachal & J&K', lat: 31.8, lng: 76.5, zoom: 8, stateCode: 'Himachal Pradesh' },
  { name: 'Jaipur & RJ', lat: 26.9124, lng: 75.7873, zoom: 9, stateCode: 'Rajasthan' },
  { name: 'Kolkata & WB', lat: 22.5726, lng: 88.3639, zoom: 10, stateCode: 'West Bengal' },
  { name: 'Hyderabad & TS', lat: 17.385, lng: 78.4867, zoom: 10, stateCode: 'Telangana' },
  { name: 'Chennai & TN', lat: 13.0827, lng: 80.2707, zoom: 10, stateCode: 'Tamil Nadu' },
];

const GOOGLE_LIBRARIES: ('places' | 'geometry')[] = ['places', 'geometry'];

export function StationMap({
  stations,
  center,
  userLocation,
  onStationClick,
  showUserLocation = true,
  selectedStationId,
}: StationMapProps) {
  const googleApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const hasValidGoogleKey = googleApiKey.length > 10;

  const { isLoaded: isGoogleLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: googleApiKey,
    libraries: GOOGLE_LIBRARIES,
  });

  const isMobile = useIsMobile();
  const [isTouchActive, setIsTouchActive] = useState(false);
  const [mapEngine, setMapEngine] = useState<'google' | 'leaflet'>('leaflet');
  const [mapLayer, setMapLayer] = useState<'streets' | 'satellite' | 'traffic'>('streets');
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedStation, setSelectedStation] = useState<Station | null>(null);
  const [activeHub, setActiveHub] = useState<string>('🇮🇳 All India');
  const [flyTarget, setFlyTarget] = useState<{ center: [number, number]; zoom?: number } | null>(null);
  const [flyBounds, setFlyBounds] = useState<[[number, number], [number, number]] | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // Driving route states
  const [routeInfo, setRouteInfo] = useState<{
    distance_km: number;
    duration_minutes: number;
    summary?: string;
  } | null>(null);
  const [googleDirections, setGoogleDirections] = useState<google.maps.DirectionsResult | null>(null);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);

  const defaultLat = userLocation?.latitude ?? 28.6139;
  const defaultLng = userLocation?.longitude ?? 77.209;
  const initialCenter: [number, number] = center || [defaultLat, defaultLng];
  const lastUserCoordRef = useRef<string>('');

  // Automatically zoom & fly to user's live GPS location when acquired or updated
  useEffect(() => {
    if (center || selectedStationId) return;
    if (userLocation && typeof userLocation.latitude === 'number' && typeof userLocation.longitude === 'number') {
      const coordKey = `${userLocation.latitude.toFixed(4)},${userLocation.longitude.toFixed(4)}`;
      if (lastUserCoordRef.current !== coordKey) {
        lastUserCoordRef.current = coordKey;
        setActiveHub('Near Me');
        setFlyBounds(null);
        setFlyTarget({
          center: [userLocation.latitude, userLocation.longitude],
          zoom: 14,
        });
      }
    }
  }, [userLocation?.latitude, userLocation?.longitude, center, selectedStationId]);

  // Auto-select station from props
  useEffect(() => {
    if (selectedStationId && stations.length > 0) {
      const found = stations.find((s) => s.id === selectedStationId);
      if (found) {
        setSelectedStation(found);
        setFlyTarget({
          center: [found.latitude, found.longitude],
          zoom: 15,
        });
      }
    }
  }, [selectedStationId, stations]);

  // Auto-fit bounds only when no user location is provided or explicitly browsing all stations
  useEffect(() => {
    if (center || selectedStationId || userLocation) return;
    if (!stations || stations.length === 0) return;
    if (stations.length < 5000 && stations.length > 1) {
      const lats = stations.map((s) => s.latitude).filter((l) => typeof l === 'number' && !isNaN(l) && l > 0);
      const lngs = stations.map((s) => s.longitude).filter((l) => typeof l === 'number' && !isNaN(l) && l > 0);
      if (lats.length > 0 && lngs.length > 0) {
        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        const minLng = Math.min(...lngs);
        const maxLng = Math.max(...lngs);
        if (maxLat - minLat > 0.005 || maxLng - minLng > 0.005) {
          setFlyBounds([[minLat, minLng], [maxLat, maxLng]]);
          setFlyTarget(null);
        }
      }
    } else if (stations.length >= 5000) {
      setFlyBounds(null);
    }
  }, [stations, center, selectedStationId, userLocation]);

  // Switch to Google map engine if valid key is available
  useEffect(() => {
    if (hasValidGoogleKey && isGoogleLoaded) {
      setMapEngine('google');
    }
  }, [hasValidGoogleKey, isGoogleLoaded]);

  // Filter stations based on availability and search query
  const filteredStations = useMemo(() => {
    let result = stations;
    if (onlyAvailable) {
      result = result.filter((s) => s.available_slots > 0);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (s) =>
          (s.name || '').toLowerCase().includes(q) ||
          (s.location || '').toLowerCase().includes(q) ||
          (s.operator && (s.operator || '').toLowerCase().includes(q)) ||
          (s.city && (s.city || '').toLowerCase().includes(q)) ||
          (s.state && (s.state || '').toLowerCase().includes(q))
      );
    }
    return result;
  }, [stations, onlyAvailable, searchQuery]);

  // High-performance nationwide & regional balanced marker selection
  const mapMarkers = useMemo(() => {
    if (!filteredStations || filteredStations.length === 0) return [];

    // If small subset (<= 350 stations, e.g. state or filtered search), render ALL of them!
    if (filteredStations.length <= 350) {
      return filteredStations;
    }

    // If a specific regional hub is active (not All India)
    const currentHub = INDIA_HUBS.find((h) => h.name === activeHub);
    if (currentHub && currentHub.name !== '🇮🇳 All India') {
      const hubSorted = [...filteredStations].sort((a, b) => {
        const aMatchesState = currentHub.stateCode && (a.state || '').toLowerCase() === currentHub.stateCode.toLowerCase();
        const bMatchesState = currentHub.stateCode && (b.state || '').toLowerCase() === currentHub.stateCode.toLowerCase();
        if (aMatchesState && !bMatchesState) return -1;
        if (!aMatchesState && bMatchesState) return 1;

        const distA = haversineDistance(currentHub.lat, currentHub.lng, a.latitude, a.longitude);
        const distB = haversineDistance(currentHub.lat, currentHub.lng, b.latitude, b.longitude);
        return distA - distB;
      });
      return hubSorted.slice(0, 300);
    }

    // Nationwide / All-India balanced geographical sampling across all 24+ states
    const stateBuckets = new Map<string, Station[]>();
    for (const st of filteredStations) {
      const key = st.state || st.state_code || 'Other';
      if (!stateBuckets.has(key)) stateBuckets.set(key, []);
      stateBuckets.get(key)!.push(st);
    }

    const selected: Station[] = [];
    const selectedIds = new Set<string>();

    // 1. If user location is known, include top 20 closest to user
    if (userLocation) {
      const nearUser = [...filteredStations]
        .sort((a, b) => {
          const distA = haversineDistance(userLocation.latitude, userLocation.longitude, a.latitude, a.longitude);
          const distB = haversineDistance(userLocation.latitude, userLocation.longitude, b.latitude, b.longitude);
          return distA - distB;
        })
        .slice(0, 20);
      for (const st of nearUser) {
        if (!selectedIds.has(st.id)) {
          selected.push(st);
          selectedIds.add(st.id);
        }
      }
    }

    // 2. Nationwide Quota: take up to 12 stations per state across India
    for (const [, stationsInState] of stateBuckets.entries()) {
      const quota = Math.min(12, stationsInState.length);
      for (let i = 0; i < quota; i++) {
        const st = stationsInState[i];
        if (!selectedIds.has(st.id)) {
          selected.push(st);
          selectedIds.add(st.id);
        }
      }
    }

    // 3. Fill up to 300 with high-availability fast chargers
    if (selected.length < 300) {
      for (const st of filteredStations) {
        if (!selectedIds.has(st.id)) {
          selected.push(st);
          selectedIds.add(st.id);
          if (selected.length >= 300) break;
        }
      }
    }

    return selected;
  }, [filteredStations, activeHub, userLocation]);

  // Bottom carousel windowing: render up to 40 active stations corresponding to the visible markers
  const carouselStations = useMemo(() => {
    if (userLocation) {
      return [...mapMarkers]
        .sort((a, b) => {
          const distA = haversineDistance(userLocation.latitude, userLocation.longitude, a.latitude, a.longitude);
          const distB = haversineDistance(userLocation.latitude, userLocation.longitude, b.latitude, b.longitude);
          return distA - distB;
        })
        .slice(0, 40);
    }
    return mapMarkers.slice(0, 40);
  }, [mapMarkers, userLocation]);

  // Tile layers for Leaflet (Google Map Road, Satellite, and Traffic)
  const getTileUrl = () => {
    switch (mapLayer) {
      case 'satellite':
        return 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}'; // Google Hybrid (Satellite + Labels)
      case 'traffic':
        return 'https://mt1.google.com/vt/lyrs=m,traffic&x={x}&y={y}&z={z}'; // Google Traffic
      case 'streets':
      default:
        return 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}'; // Google Streets
    }
  };

  // Calculate route between user location and station
  const calculateRouteToStation = useCallback(
    async (st: Station) => {
      if (!userLocation) return;
      setIsCalculatingRoute(true);

      // Try Google Directions Service if Google Maps JS API is loaded
      if (
        typeof window !== 'undefined' &&
        window.google &&
        window.google.maps &&
        window.google.maps.DirectionsService
      ) {
        try {
          const directionsService = new window.google.maps.DirectionsService();
          directionsService.route(
            {
              origin: { lat: userLocation.latitude, lng: userLocation.longitude },
              destination: { lat: st.latitude, lng: st.longitude },
              travelMode: window.google.maps.TravelMode.DRIVING,
            },
            (result, status) => {
              setIsCalculatingRoute(false);
              if (status === window.google.maps.DirectionsStatus.OK && result) {
                setGoogleDirections(result);
                const leg = result.routes[0]?.legs[0];
                if (leg) {
                  setRouteInfo({
                    distance_km: Number((leg.distance?.value || 0) / 1000).toFixed(1) as any,
                    duration_minutes: Math.round((leg.duration?.value || 0) / 60),
                    summary: result.routes[0]?.summary,
                  });
                }
              } else {
                fallbackLocalRoute(st);
              }
            }
          );
          return;
        } catch {
          // fallback below
        }
      }

      // Backend route proxy fallback
      try {
        const res = await fetch(
          `/api/maps/directions?originLat=${userLocation.latitude}&originLng=${userLocation.longitude}&destLat=${st.latitude}&destLng=${st.longitude}`
        );
        if (res.ok) {
          const data = await res.json();
          setRouteInfo({
            distance_km: data.distance_km,
            duration_minutes: data.duration_minutes,
            summary: data.summary,
          });
        } else {
          fallbackLocalRoute(st);
        }
      } catch {
        fallbackLocalRoute(st);
      } finally {
        setIsCalculatingRoute(false);
      }
    },
    [userLocation]
  );

  const fallbackLocalRoute = (st: Station) => {
    if (!userLocation) return;
    const straightDist = haversineDistance(
      userLocation.latitude,
      userLocation.longitude,
      st.latitude,
      st.longitude
    );
    const roadDist = Number((straightDist * 1.25).toFixed(1));
    const drivingMins = Math.max(4, Math.round((roadDist / 42) * 60));
    setRouteInfo({
      distance_km: roadDist,
      duration_minutes: drivingMins,
      summary: `Estimated via Indian Road Network`,
    });
  };

  const handleStationMarkerClick = (st: Station) => {
    setSelectedStation(st);
    setFlyBounds(null);
    setFlyTarget({
      center: [st.latitude, st.longitude],
      zoom: 15,
    });
    calculateRouteToStation(st);
    onStationClick?.(st.id);
  };

  const handleSelectFromList = (st: Station) => {
    setSelectedStation(st);
    setFlyBounds(null);
    setFlyTarget({
      center: [st.latitude, st.longitude],
      zoom: 15,
    });
    calculateRouteToStation(st);
    onStationClick?.(st.id);
  };

  const recenterToUser = () => {
    if (userLocation) {
      setActiveHub('Near Me');
      setSelectedStation(null);
      setFlyBounds(null);
      setFlyTarget({
        center: [userLocation.latitude, userLocation.longitude],
        zoom: 14,
      });
    }
  };

  const handleHubClick = (hub: IndiaHub) => {
    setActiveHub(hub.name);
    setSearchQuery('');
    setSelectedStation(null);
    setFlyBounds(null);
    setFlyTarget({
      center: [hub.lat, hub.lng],
      zoom: hub.zoom,
    });
  };

  const handleFindNearest = () => {
    const available = stations.filter((s) => s.available_slots > 0);
    if (!available.length) return;

    if (userLocation) {
      const sorted = [...available].sort((a, b) => {
        const distA = haversineDistance(
          userLocation.latitude,
          userLocation.longitude,
          a.latitude,
          a.longitude
        );
        const distB = haversineDistance(
          userLocation.latitude,
          userLocation.longitude,
          b.latitude,
          b.longitude
        );
        return distA - distB;
      });
      handleSelectFromList(sorted[0]);
    } else {
      handleSelectFromList(available[0]);
    }
  };

  const distToSelected =
    userLocation && selectedStation
      ? haversineDistance(
          userLocation.latitude,
          userLocation.longitude,
          selectedStation.latitude,
          selectedStation.longitude
        )
      : null;

  const drivingMinutes = routeInfo
    ? routeInfo.duration_minutes
    : distToSelected
    ? Math.round(distToSelected * 2.2)
    : null;

  return (
    <div
      className={`isolate relative z-0 rounded-2xl overflow-hidden border border-border shadow-xl transition-all duration-300 flex flex-col w-full max-w-full min-w-0 ${
        isExpanded
          ? 'fixed inset-2 sm:inset-3 z-[9000] h-[calc(100vh-1rem)] sm:h-[calc(100vh-1.5rem)]'
          : 'h-[320px] sm:h-[460px] md:h-[600px]'
      }`}
    >
      {/* Top Floating Control Stack (Single Vertical Flexbox Container to Prevent Any Element Collisions) */}
      <div className="absolute top-2 sm:top-3 left-2 sm:left-3 right-2 sm:right-3 z-[1000] flex flex-col gap-1.5 pointer-events-none">
        {/* Row 1: Search, Filter, and Controls */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 w-full">
          {/* Left Side: Search & Quick Filters */}
          <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto flex-1 min-w-0">
            {/* In-Map Quick Search */}
            <div className="relative flex-1 xs:flex-initial min-w-0 xs:min-w-[150px] sm:min-w-[240px] max-w-[280px]">
              <Search className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search station, city..."
                className="h-8 sm:h-9 pl-7 sm:pl-8 pr-7 text-xs bg-background/95 backdrop-blur-md border-border shadow-md rounded-full focus-visible:ring-primary truncate"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Available Slots Toggle */}
            <button
              type="button"
              onClick={() => setOnlyAvailable(!onlyAvailable)}
              className={`h-8 sm:h-9 px-2 sm:px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md backdrop-blur-md border shrink-0 ${
                onlyAvailable
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20'
                  : 'bg-background/95 text-muted-foreground hover:text-foreground border-border'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  onlyAvailable ? 'bg-white' : 'bg-emerald-500'
                }`}
              />
              <span className="hidden xs:inline">Available ({stations.filter((s) => s.available_slots > 0).length})</span>
              <span className="xs:hidden">Free</span>
            </button>

            {/* Quick Nearest Button */}
            {userLocation && (
              <button
                type="button"
                onClick={handleFindNearest}
                className="hidden sm:flex h-8 sm:h-9 px-2.5 sm:px-3 rounded-full text-xs font-semibold items-center gap-1.5 transition-all shadow-md backdrop-blur-md border bg-background/95 hover:bg-primary/10 text-primary border-primary/30 shrink-0"
                title="Quickly find closest available charger"
              >
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span>Nearest Free</span>
              </button>
            )}

            {/* Engine Indicator / Toggle */}
            {hasValidGoogleKey && isGoogleLoaded && (
              <button
                type="button"
                onClick={() =>
                  setMapEngine(mapEngine === 'google' ? 'leaflet' : 'google')
                }
                className="hidden xs:flex h-8 sm:h-9 px-2.5 rounded-full text-[11px] font-semibold items-center gap-1 shadow-md backdrop-blur-md border bg-background/95 text-foreground hover:bg-muted shrink-0"
                title="Toggle between Google Maps JS SDK and Leaflet Raster"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>{mapEngine === 'google' ? '3D' : 'Tiles'}</span>
              </button>
            )}

            {/* Station Counter Badge */}
            <div className="hidden lg:flex items-center gap-1.5 h-9 px-3 rounded-full text-xs font-semibold bg-background/95 backdrop-blur-md border border-border shadow-md text-foreground shrink-0">
              <Zap className="h-3.5 w-3.5 text-primary" />
              <span>{mapMarkers.length} pins showing</span>
              <span className="text-[10px] text-muted-foreground font-normal">
                ({filteredStations.length} matching • {stations.length} total)
              </span>
            </div>
          </div>

          {/* Right Side: Map Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto shrink-0">
            {/* Mobile Touch Lock/Unlock Pill */}
            {isMobile && !isExpanded && (
              <button
                type="button"
                onClick={() => setIsTouchActive(!isTouchActive)}
                className={`h-8 px-2 sm:px-2.5 rounded-full text-[10px] font-bold flex items-center gap-1 shadow-md backdrop-blur-md border transition-all ${
                  isTouchActive
                    ? 'bg-amber-500 text-white border-amber-600 shadow-amber-500/30'
                    : 'bg-background/95 text-foreground hover:bg-muted border-border'
                }`}
                title={isTouchActive ? 'Tap to lock map scroll' : 'Tap to interact with map'}
              >
                {isTouchActive ? (
                  <>
                    <Unlock className="h-3 w-3" />
                    <span>Pan Active</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3 text-muted-foreground" />
                    <span>Pan Locked</span>
                  </>
                )}
              </button>
            )}

            {/* Layer Switcher (Desktop) */}
            <div className="hidden md:flex items-center bg-background/95 backdrop-blur-md rounded-full border border-border shadow-md p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMapLayer('streets')}
                className={`px-2.5 py-1 rounded-full font-medium transition-colors ${
                  mapLayer === 'streets'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Map
              </button>
              <button
                type="button"
                onClick={() => setMapLayer('satellite')}
                className={`px-2.5 py-1 rounded-full font-medium transition-colors ${
                  mapLayer === 'satellite'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Satellite
              </button>
              <button
                type="button"
                onClick={() => setMapLayer('traffic')}
                className={`px-2.5 py-1 rounded-full font-medium transition-colors ${
                  mapLayer === 'traffic'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Traffic
              </button>
            </div>

            {/* My Location Recenter */}
            {userLocation && (
              <Button
                size="sm"
                variant="secondary"
                className="h-8 w-8 sm:h-9 sm:w-auto sm:px-3 p-0 rounded-full bg-background/95 backdrop-blur-md border border-border shadow-md text-xs font-medium gap-1.5 hover:bg-background shrink-0"
                onClick={recenterToUser}
                title="Recenter to my live GPS location"
              >
                <Compass className="h-4 w-4 text-primary animate-spin-slow" />
                <span className="hidden sm:inline">GPS</span>
              </Button>
            )}

            {/* Fullscreen Toggle */}
            <Button
              size="icon"
              variant="secondary"
              className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-background/95 backdrop-blur-md border border-border shadow-md hover:bg-background shrink-0"
              onClick={() => setIsExpanded(!isExpanded)}
              title={isExpanded ? 'Minimize map' : 'Expand full screen'}
            >
              {isExpanded ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        {/* Row 2: Quick City & Regional Hub Jump Bar */}
        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto pointer-events-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider bg-background/90 backdrop-blur-md px-2.5 py-1 rounded-full border border-border shadow-xs shrink-0 flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-primary" /> India Hubs:
          </span>
          {userLocation && (
            <button
              type="button"
              onClick={recenterToUser}
              className={`px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-semibold border shadow-xs shrink-0 transition-all flex items-center gap-1.5 ${
                activeHub === 'Near Me'
                  ? 'bg-primary text-primary-foreground border-primary shadow-primary/20 shadow-md font-bold'
                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
              }`}
            >
              <Compass className="h-3.5 w-3.5 animate-spin-slow text-emerald-500" />
              <span>📍 My Location</span>
            </button>
          )}
          {INDIA_HUBS.map((hub) => {
            const isActive = activeHub === hub.name;
            return (
              <button
                key={hub.name}
                type="button"
                onClick={() => handleHubClick(hub)}
                className={`px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-semibold border shadow-xs shrink-0 transition-all ${
                  isActive
                    ? 'bg-primary text-primary-foreground border-primary shadow-primary/20 shadow-md font-bold'
                    : 'bg-background/90 backdrop-blur-md hover:bg-primary/10 hover:text-primary hover:border-primary/40 text-foreground border-border'
                }`}
              >
                {hub.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Interactive Map Canvas */}
      <div className="relative flex-1 w-full h-full min-h-[260px]">
        {/* ENGINE 1: Native Google Maps JS SDK (when API key is loaded and engine selected) */}
        {hasValidGoogleKey && isGoogleLoaded && mapEngine === 'google' ? (
          <GoogleMap
            mapContainerStyle={{ width: '100%', height: '100%' }}
            center={{
              lat: flyTarget ? flyTarget.center[0] : initialCenter[0],
              lng: flyTarget ? flyTarget.center[1] : initialCenter[1],
            }}
            zoom={flyTarget?.zoom ?? (center ? 14 : userLocation ? 14 : 11)}
            options={{
              disableDefaultUI: true,
              zoomControl: true,
              gestureHandling: isMobile && !isExpanded && !isTouchActive ? 'none' : 'greedy',
              mapTypeId:
                mapLayer === 'satellite'
                  ? 'hybrid'
                  : mapLayer === 'traffic'
                  ? 'roadmap'
                  : 'roadmap',
            }}
          >
            {mapLayer === 'traffic' && <TrafficLayer />}

            {/* User Location Marker */}
            {showUserLocation && userLocation && (
              <MarkerF
                position={{
                  lat: userLocation.latitude,
                  lng: userLocation.longitude,
                }}
                title="Your Location"
              />
            )}

            {/* Google Driving Directions Polyline */}
            {googleDirections && (
              <DirectionsRenderer
                directions={googleDirections}
                options={{
                  suppressMarkers: false,
                  polylineOptions: {
                    strokeColor: '#2563eb',
                    strokeWeight: 5,
                    strokeOpacity: 0.85,
                  },
                }}
              />
            )}

            {/* EV Station Markers */}
            {mapMarkers.map((st) => (
              <MarkerF
                key={st.id}
                position={{ lat: st.latitude, lng: st.longitude }}
                onClick={() => handleStationMarkerClick(st)}
                label={{
                  text: String(st.available_slots),
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: 'bold',
                }}
                icon={{
                  path: window.google.maps.SymbolPath.CIRCLE,
                  scale: selectedStation?.id === st.id ? 14 : 11,
                  fillColor:
                    selectedStation?.id === st.id
                      ? '#3b82f6'
                      : st.available_slots > 0
                      ? '#10b981'
                      : '#ef4444',
                  fillOpacity: 1,
                  strokeColor: '#ffffff',
                  strokeWeight: 2,
                }}
              />
            ))}

            {/* Info Window */}
            {selectedStation && (
              <InfoWindowF
                position={{
                  lat: selectedStation.latitude,
                  lng: selectedStation.longitude,
                }}
                onCloseClick={() => setSelectedStation(null)}
              >
                <div className="p-1 max-w-[240px] text-zinc-900 font-sans">
                  <div className="font-bold text-xs">{selectedStation.name}</div>
                  <div className="text-[11px] text-zinc-600 mt-0.5 truncate">
                    {selectedStation.location}
                  </div>
                  <div className="flex items-center justify-between text-xs mt-2 pt-1 border-t">
                    <span className="font-semibold text-emerald-600">
                      {selectedStation.available_slots}/{selectedStation.total_slots} Slots
                    </span>
                    <span className="font-bold">₹{selectedStation.price_per_unit}/kWh</span>
                  </div>
                  <a
                    href={`/book/${selectedStation.id}`}
                    className="block text-center mt-2 px-2 py-1 rounded bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                  >
                    ⚡ Book Slot
                  </a>
                </div>
              </InfoWindowF>
            )}
          </GoogleMap>
        ) : (
          /* ENGINE 2: Leaflet with Official Google Maps Raster Tiles Engine */
          <MapContainer
            center={initialCenter}
            zoom={center ? 14 : userLocation ? 14 : 6}
            zoomControl={false}
            scrollWheelZoom={!isMobile || isExpanded}
            dragging={!isMobile || isExpanded || isTouchActive}
            style={{ width: '100%', height: '100%' }}
            attributionControl={false}
          >
            <ZoomControl position="bottomright" />
            <MapController center={initialCenter} target={flyTarget} bounds={flyBounds} />

            <TileLayer
              key={mapLayer}
              url={getTileUrl()}
              maxZoom={20}
              subdomains={['mt0', 'mt1', 'mt2', 'mt3']}
            />

            {/* Live User Location Pin & Radar Circle */}
            {showUserLocation && userLocation && (
              <>
                <Marker
                  position={[userLocation.latitude, userLocation.longitude]}
                  icon={getCachedUserIcon()}
                >
                  <Popup className="custom-leaflet-popup">
                    <div className="p-1 text-center font-sans">
                      <div className="font-bold text-xs text-primary flex items-center justify-center gap-1">
                        <Car className="h-3.5 w-3.5" /> Your Current Location
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        Live GPS tracking active
                      </div>
                    </div>
                  </Popup>
                </Marker>
                <Circle
                  center={[userLocation.latitude, userLocation.longitude]}
                  radius={800}
                  pathOptions={{
                    color: '#3b82f6',
                    fillColor: '#3b82f6',
                    fillOpacity: 0.08,
                    weight: 1.5,
                    dashArray: '4, 4',
                  }}
                />
              </>
            )}

            {/* Driving Route Polyline between user and selected station */}
            {userLocation && selectedStation && (
              <Polyline
                positions={[
                  [userLocation.latitude, userLocation.longitude],
                  [selectedStation.latitude, selectedStation.longitude],
                ]}
                pathOptions={{
                  color: '#2563eb',
                  weight: 5,
                  opacity: 0.9,
                  dashArray: '2, 8',
                }}
              />
            )}

            {/* Stations Markers */}
            {mapMarkers.map((st) => {
              const isSelected = selectedStation?.id === st.id;
              return (
                <Marker
                  key={st.id}
                  position={[st.latitude, st.longitude]}
                  icon={getCachedStationIcon(st.available_slots, isSelected)}
                  eventHandlers={{
                    click: () => handleStationMarkerClick(st),
                  }}
                >
                  <Popup className="custom-station-popup">
                    <div className="p-2 min-w-[220px] font-sans">
                      <div className="font-bold text-sm text-foreground leading-tight">
                        {st.name}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {st.location}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-border">
                        <Badge
                          variant={st.available_slots > 0 ? 'default' : 'destructive'}
                          className="text-[10px] px-1.5 py-0"
                        >
                          {st.available_slots} / {st.total_slots} slots
                        </Badge>
                        <span className="text-xs font-semibold text-primary">
                          ₹{st.price_per_unit}/unit
                        </span>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Button asChild size="sm" className="w-full h-7 text-xs ev-gradient">
                          <Link to={`/book/${st.id}`}>⚡ Book Slot</Link>
                        </Button>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        )}

        {/* Floating Bottom Card: Detailed Selected Station Hub */}
        {selectedStation && (
          <div className="absolute bottom-14 sm:bottom-6 left-2 right-2 sm:left-4 sm:right-auto sm:w-[420px] max-h-[70vh] overflow-y-auto z-[1000] bg-background/95 backdrop-blur-xl border border-primary/20 shadow-2xl rounded-2xl p-3.5 sm:p-4 animate-in slide-in-from-bottom-4 duration-300">
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display font-bold text-sm sm:text-base leading-tight text-foreground truncate max-w-[240px]">
                    {selectedStation.name}
                  </span>
                  <Badge
                    variant={selectedStation.available_slots > 0 ? 'default' : 'destructive'}
                    className="text-[10px] uppercase font-bold tracking-wider shrink-0"
                  >
                    {selectedStation.available_slots > 0
                      ? `${selectedStation.available_slots} Free`
                      : 'Full'}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1 min-w-0">
                  <MapPin className="h-3 w-3 shrink-0 text-muted-foreground" />
                  <span className="truncate">{selectedStation.location}</span>
                </p>
                {selectedStation.operator && (
                  <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[10px] font-semibold max-w-full truncate">
                    <span>⚡ Operator: {selectedStation.operator}</span>
                    {selectedStation.max_power_kw && (
                      <span>• {selectedStation.max_power_kw} kW</span>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedStation(null);
                  setGoogleDirections(null);
                  setRouteInfo(null);
                }}
                className="h-8 w-8 rounded-full bg-muted/80 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center shrink-0 transition-colors shadow-xs"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Quick Metrics Grid */}
            <div className="grid grid-cols-3 gap-2 my-3 p-2.5 rounded-xl bg-muted/60 text-xs">
              <div className="text-center">
                <div className="text-muted-foreground text-[10px]">Distance</div>
                <div className="font-bold font-mono text-sm text-foreground">
                  {routeInfo?.distance_km
                    ? `${routeInfo.distance_km} km`
                    : distToSelected !== null
                    ? `${distToSelected.toFixed(1)} km`
                    : '—'}
                </div>
              </div>
              <div className="text-center border-l border-border">
                <div className="text-muted-foreground text-[10px]">Google Drive Time</div>
                <div className="font-bold font-mono text-sm text-primary">
                  {isCalculatingRoute ? (
                    <span className="text-[10px] animate-pulse">Calculating...</span>
                  ) : drivingMinutes !== null ? (
                    `~${drivingMinutes} min`
                  ) : (
                    '—'
                  )}
                </div>
              </div>
              <div className="text-center border-l border-border">
                <div className="text-muted-foreground text-[10px]">Tariff</div>
                <div className="font-bold text-sm text-foreground">
                  ₹{selectedStation.price_per_unit}/kWh
                </div>
              </div>
            </div>

            {/* Route Summary */}
            {routeInfo?.summary && (
              <div className="text-[11px] text-muted-foreground mb-2 flex items-center gap-1 px-1">
                <Route className="h-3 w-3 text-primary shrink-0" />
                <span className="truncate">{routeInfo.summary}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center gap-2 mt-1">
              <Button asChild className="flex-1 ev-gradient ev-glow font-semibold h-9 text-xs">
                <Link to={`/book/${selectedStation.id}`}>
                  <Zap className="mr-1.5 h-3.5 w-3.5" /> Book Charging Slot
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 px-3 text-xs gap-1.5 border-border hover:bg-muted shrink-0"
              >
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selectedStation.latitude},${selectedStation.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open driving navigation in Google Maps app"
                >
                  <Navigation className="h-3.5 w-3.5 text-blue-500" />
                  <span className="hidden xs:inline">Google Maps</span>
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedStation(null);
                  setGoogleDirections(null);
                  setRouteInfo(null);
                }}
                className="sm:hidden h-9 px-2 text-xs text-muted-foreground hover:text-foreground shrink-0"
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Horizontal Station Pill Carousel */}
      <div className="relative z-20 bg-background/95 backdrop-blur-md border-t border-border px-3 py-2.5 w-full max-w-full min-w-0 overflow-hidden">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground mb-1.5">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-primary" />
            <span>Select Station (Top {carouselStations.length} of {filteredStations.length})</span>
          </span>
          <span className="text-[11px] font-normal text-muted-foreground hidden sm:inline">
            Tap to view route & book • {stations.length} India stations
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 w-full max-w-full min-w-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {carouselStations.map((st) => {
            const isSelected = selectedStation?.id === st.id;
            const dist = userLocation
              ? haversineDistance(
                  userLocation.latitude,
                  userLocation.longitude,
                  st.latitude,
                  st.longitude
                )
              : null;

            return (
              <button
                key={st.id}
                type="button"
                onClick={() => handleSelectFromList(st)}
                className={`shrink-0 flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-left border transition-all text-xs ${
                  isSelected
                    ? 'bg-primary/10 border-primary shadow-sm text-foreground ring-1 ring-primary'
                    : 'bg-muted/40 hover:bg-muted/80 border-border text-foreground'
                }`}
              >
                <div
                  className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                    st.available_slots > 0
                      ? 'bg-emerald-500 animate-pulse'
                      : 'bg-rose-500'
                  }`}
                />
                <div className="max-w-[140px] truncate">
                  <div className="font-bold truncate leading-tight">{st.name}</div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    {st.location}
                  </div>
                </div>
                <div className="shrink-0 flex flex-col items-end pl-1 border-l border-border/60">
                  <span
                    className={`font-semibold font-mono text-[11px] ${
                      st.available_slots > 0 ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {st.available_slots} / {st.total_slots}
                  </span>
                  {dist !== null && (
                    <span className="text-[9px] text-muted-foreground font-mono">
                      {dist.toFixed(1)} km
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default StationMap;
