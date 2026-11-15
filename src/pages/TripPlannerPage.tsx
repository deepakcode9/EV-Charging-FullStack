import { useState, useMemo } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { EV_VEHICLES, EVVehicle } from '@/data/evVehicles';
import { useStations } from '@/hooks/useStations';
import { useUserLocation } from '@/hooks/useUserLocation';
import { Link } from 'react-router-dom';
import {
  Navigation,
  BatteryCharging,
  Zap,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Clock,
  ArrowRight,
  TrendingDown,
  Gauge,
  ThermometerSnowflake,
  Fuel,
  Sparkles,
  Compass,
} from 'lucide-react';

const POPULAR_ROUTES = [
  { label: 'Delhi ➔ Jaipur (NH 48)', distance: 275, origin: 'New Delhi', dest: 'Jaipur', duration: 270 },
  { label: 'Mumbai ➔ Pune (Expressway)', distance: 150, origin: 'Mumbai', dest: 'Pune', duration: 150 },
  { label: 'Bengaluru ➔ Mysuru (Expressway)', distance: 145, origin: 'Bengaluru', dest: 'Mysuru', duration: 135 },
  { label: 'Chennai ➔ Bengaluru', distance: 345, origin: 'Chennai', dest: 'Bengaluru', duration: 360 },
  { label: 'Delhi ➔ Chandigarh (NH 44)', distance: 245, origin: 'New Delhi', dest: 'Chandigarh', duration: 240 },
  { label: 'Hyderabad ➔ Vijayawada', distance: 275, origin: 'Hyderabad', dest: 'Vijayawada', duration: 280 },
  { label: 'Ahmedabad ➔ Surat', distance: 265, origin: 'Ahmedabad', dest: 'Surat', duration: 260 },
  { label: 'Pune ➔ Goa', distance: 440, origin: 'Pune', dest: 'Goa', duration: 510 },
];

export default function TripPlannerPage() {
  const { data: stations = [] } = useStations();
  const { latitude: userLat, longitude: userLng } = useUserLocation();

  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(EV_VEHICLES[0].id);
  const [startSoc, setStartSoc] = useState<number>(85); // 85% starting battery
  const [distanceKm, setDistanceKm] = useState<number>(275);
  const [acEnabled, setAcEnabled] = useState<boolean>(true);
  const [highwaySpeed, setHighwaySpeed] = useState<boolean>(true);
  const [heavyTraffic, setHeavyTraffic] = useState<boolean>(false);

  // Custom User Location & Destination Routing State
  const [selectedRoutePreset, setSelectedRoutePreset] = useState<string>('Delhi ➔ Jaipur (NH 48)');
  const [originCity, setOriginCity] = useState<string>('New Delhi');
  const [destCity, setDestCity] = useState<string>('Jaipur');
  const [routeSummary, setRouteSummary] = useState<string>('via NH 48');
  const [drivingDurationMins, setDrivingDurationMins] = useState<number>(270);
  const [isRouting, setIsRouting] = useState<boolean>(false);

  const handleUseCurrentLocation = () => {
    if (userLat && userLng) {
      setOriginCity(`Live GPS (${userLat.toFixed(3)}°N, ${userLng.toFixed(3)}°E)`);
      setSelectedRoutePreset('');
    } else {
      setOriginCity('My Location');
      setSelectedRoutePreset('');
    }
  };

  const handleRoutePresetChange = async (presetLabel: string) => {
    setSelectedRoutePreset(presetLabel);
    const found = POPULAR_ROUTES.find(r => r.label === presetLabel);
    if (found) {
      setOriginCity(found.origin);
      setDestCity(found.dest);
      setDistanceKm(found.distance);
      setDrivingDurationMins(found.duration);
      setRouteSummary(presetLabel);
      fetchLiveGoogleRoute(found.origin, found.dest);
    }
  };

  const fetchLiveGoogleRoute = async (origin: string, dest: string) => {
    const origClean = origin.trim();
    const destClean = dest.trim();
    if (!origClean || !destClean) return;

    setIsRouting(true);
    try {
      let origLat: number | null = null;
      let origLng: number | null = null;

      if (origClean.includes('Live GPS') || origClean.toLowerCase().includes('my location') || origClean.toLowerCase().includes('current location')) {
        origLat = userLat;
        origLng = userLng;
      } else {
        const origGeo = await fetch(`/api/maps/geocode?address=${encodeURIComponent(origClean)}`).then(r => r.json());
        if (origGeo.lat && origGeo.lng) {
          origLat = origGeo.lat;
          origLng = origGeo.lng;
        }
      }

      const destGeo = await fetch(`/api/maps/geocode?address=${encodeURIComponent(destClean)}`).then(r => r.json());
      const destLat = destGeo.lat;
      const destLng = destGeo.lng;

      if (origLat && destLat) {
        const routeRes = await fetch(
          `/api/maps/directions?originLat=${origLat}&originLng=${origLng}&destLat=${destLat}&destLng=${destLng}`
        );
        if (routeRes.ok) {
          const routeData = await routeRes.json();
          if (routeData.distance_km) {
            setDistanceKm(Math.round(routeData.distance_km));
            setDrivingDurationMins(routeData.duration_minutes);
            if (routeData.summary) setRouteSummary(routeData.summary);
          }
        }
      }
    } catch {
      // fallback
    } finally {
      setIsRouting(false);
    }
  };

  const vehicle: EVVehicle = useMemo(() => {
    return EV_VEHICLES.find((v) => v.id === selectedVehicleId) || EV_VEHICLES[0];
  }, [selectedVehicleId]);

  // Dynamic Energy & SoC Calculations
  const tripMetrics = useMemo(() => {
    let efficiencyModifier = 1.0;
    if (acEnabled) efficiencyModifier += 0.12; // +12% energy for AC
    if (highwaySpeed) efficiencyModifier += 0.15; // +15% aerodynamic drag
    if (heavyTraffic) efficiencyModifier += 0.08; // +8% stop-and-go losses

    const effectiveEfficiency = vehicle.efficiencyKwhPer100Km * efficiencyModifier;
    const energyRequiredKwh = (distanceKm * effectiveEfficiency) / 100;
    const initialBatteryKwh = (startSoc / 100) * vehicle.batteryCapacityKwh;
    const remainingBatteryKwh = initialBatteryKwh - energyRequiredKwh;
    const arrivalSocPercent = Math.round((remainingBatteryKwh / vehicle.batteryCapacityKwh) * 100);
    const rangePerKwh = 100 / effectiveEfficiency;
    const remainingRangeKm = Math.max(0, Math.round(remainingBatteryKwh * rangePerKwh));
    const rangeDeficitKm = arrivalSocPercent < 0 ? Math.abs(Math.round(remainingBatteryKwh * rangePerKwh)) : 0;

    // Cost calculations: EV vs Petrol car doing same distance
    const avgStationTariff = 14; // ₹14/kWh average
    const evCost = Math.round(energyRequiredKwh * avgStationTariff);
    const petrolLitres = distanceKm / 14; // 14 km/l mileage
    const petrolCost = Math.round(petrolLitres * 102); // ₹102/litre
    const savings = Math.max(0, petrolCost - evCost);

    // Charge time required if low (e.g. charge to 80%)
    const targetKwh = vehicle.batteryCapacityKwh * 0.8;
    const kwhToCharge = Math.max(0, targetKwh - Math.max(0, remainingBatteryKwh));
    const chargeTimeMinutes = Math.round((kwhToCharge / Math.min(vehicle.maxDcChargeKw, 60)) * 60) + 5;

    return {
      effectiveEfficiency,
      energyRequiredKwh: Number(energyRequiredKwh.toFixed(1)),
      arrivalSocPercent,
      remainingRangeKm,
      rangeDeficitKm,
      evCost,
      petrolCost,
      savings,
      kwhToCharge: Number(kwhToCharge.toFixed(1)),
      chargeTimeMinutes,
    };
  }, [vehicle, startSoc, distanceKm, acEnabled, highwaySpeed, heavyTraffic]);

  // Suggested stops (Available stations matching route origin/destination)
  const suggestedStations = useMemo(() => {
    const destClean = destCity.toLowerCase().replace(/current location|live gps|\(.*\)/gi, '').trim();
    const origClean = originCity.toLowerCase().replace(/current location|live gps|\(.*\)/gi, '').trim();
    const matched = stations.filter(
      (s) =>
        s.is_active &&
        s.available_slots > 0 &&
        ((destClean && s.city && s.city.toLowerCase().includes(destClean)) ||
          (destClean && s.state && s.state.toLowerCase().includes(destClean)) ||
          (destClean && s.location && s.location.toLowerCase().includes(destClean)) ||
          (origClean && s.city && s.city.toLowerCase().includes(origClean)) ||
          (origClean && s.state && s.state.toLowerCase().includes(origClean)) ||
          (origClean && s.location && s.location.toLowerCase().includes(origClean)))
    );
    if (matched.length > 0) return matched.slice(0, 4);
    return stations.filter((s) => s.is_active && s.available_slots > 0).slice(0, 4);
  }, [stations, destCity, originCity]);

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary mb-1.5">
              <Sparkles className="h-3.5 w-3.5" /> AI Trip Simulator & Range Predictor
            </div>
            <h1 className="text-3xl font-display font-bold text-foreground">Smart EV Route Planner</h1>
            <p className="text-sm text-muted-foreground">
              Simulate battery consumption, arrival state of charge, and plan charging stops like ABRP.
            </p>
          </div>
        </div>

        {/* Top Split Layout: Trip Controls (Left) vs Real-Time Telemetry (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls Column (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <Card className="ev-surface border-border/40 shadow-xs rounded-xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                  <Gauge className="h-4 w-4 text-primary" /> Vehicle & Trip Inputs
                </CardTitle>
                <CardDescription className="text-xs">Configure your car model and starting parameters</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Choose Origin to Destination */}
                <div className="space-y-3 pb-3 border-b border-border/25">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
                      <Navigation className="h-3.5 w-3.5 text-primary" /> Route Origin & Destination
                    </Label>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originCity)}&destination=${encodeURIComponent(destCity)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-blue-500 hover:underline flex items-center gap-0.5"
                      title="Open complete route in Google Maps navigation"
                    >
                      <span>Google Maps</span> ↗
                    </a>
                  </div>

                  {/* Starting Location (Origin) */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-[11px] text-muted-foreground">Starting Location (Origin):</Label>
                      <button
                        type="button"
                        onClick={handleUseCurrentLocation}
                        className="text-[10px] text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-semibold"
                      >
                        <Compass className="h-3 w-3" /> Use My Live GPS
                      </button>
                    </div>
                    <div className="relative">
                      <MapPin className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-primary pointer-events-none" />
                      <Input
                        value={originCity}
                        onChange={(e) => {
                          setOriginCity(e.target.value);
                          setSelectedRoutePreset('');
                        }}
                        placeholder="e.g. Noida, Delhi NCR, Mumbai, My Location..."
                        className="h-9 pl-8 text-xs border-border/40"
                      />
                    </div>
                  </div>

                  {/* Trip Destination */}
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Trip Destination:</Label>
                    <div className="relative">
                      <Navigation className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-emerald-500 pointer-events-none" />
                      <Input
                        value={destCity}
                        onChange={(e) => {
                          setDestCity(e.target.value);
                          setSelectedRoutePreset('');
                        }}
                        placeholder="e.g. Agra, Jaipur, Chandigarh, Pune, Goa..."
                        className="h-9 pl-8 text-xs border-border/40"
                      />
                    </div>
                  </div>

                  {/* Calculate Route Button */}
                  <Button
                    type="button"
                    onClick={() => fetchLiveGoogleRoute(originCity, destCity)}
                    disabled={isRouting || !originCity.trim() || !destCity.trim()}
                    className="w-full h-8 text-xs font-semibold ev-gradient shadow-xs gap-1.5"
                  >
                    {isRouting ? (
                      <>
                        <div className="h-3 w-3 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                        <span>Calculating Highway Route...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="h-3.5 w-3.5" />
                        <span>Plan Route & Calculate EV Range</span>
                      </>
                    )}
                  </Button>

                  {/* Quick Popular Corridors */}
                  <div className="pt-2 border-t border-border/20 space-y-1.5">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                      Or Choose Popular Corridor:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {POPULAR_ROUTES.map((r) => {
                        const isSelected = selectedRoutePreset === r.label;
                        return (
                          <button
                            key={r.label}
                            type="button"
                            onClick={() => handleRoutePresetChange(r.label)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-all border ${
                              isSelected
                                ? 'bg-primary text-primary-foreground border-primary shadow-xs font-semibold'
                                : 'bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground border-border/40'
                            }`}
                          >
                            {r.origin} ➔ {r.dest} ({r.distance} km)
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground px-2 py-1.5 bg-muted/20 rounded-lg border border-border/30">
                    <span className="truncate max-w-[120px]">From: <strong className="text-foreground">{originCity}</strong></span>
                    <span className="truncate max-w-[120px]">To: <strong className="text-foreground">{destCity}</strong></span>
                    <span>Drive: <strong className="text-foreground">~{Math.round(drivingDurationMins / 60)}h {drivingDurationMins % 60}m</strong></span>
                  </div>
                </div>

                {/* Vehicle Selection */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Select EV Model</Label>
                  <Select value={selectedVehicleId} onValueChange={setSelectedVehicleId}>
                    <SelectTrigger className="h-9 text-xs border-border/40">
                      <SelectValue placeholder="Choose vehicle" />
                    </SelectTrigger>
                    <SelectContent>
                      {EV_VEHICLES.map((v) => (
                        <SelectItem key={v.id} value={v.id} className="text-xs">
                          {v.brand} {v.model} ({v.batteryCapacityKwh} kWh • {v.realRangeKm} km)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1 pt-1">
                    <span>Battery: <strong>{vehicle.batteryCapacityKwh} kWh</strong></span>
                    <span>Max DC: <strong>{vehicle.maxDcChargeKw} kW</strong></span>
                    <span>Plug: <strong>{vehicle.connectorType}</strong></span>
                  </div>
                </div>

                {/* Starting Battery SoC */}
                <div className="space-y-2 pt-2 border-t border-border/25">
                  <div className="flex justify-between items-center text-xs">
                    <Label className="font-semibold flex items-center gap-1.5">
                      <BatteryCharging className="h-3.5 w-3.5 text-primary" /> Starting Battery (SoC)
                    </Label>
                    <span className="font-mono font-bold text-sm text-primary">{startSoc}%</span>
                  </div>
                  <Slider
                    value={[startSoc]}
                    onValueChange={(val) => setStartSoc(val[0])}
                    min={15}
                    max={100}
                    step={1}
                    className="py-1"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>15% (Reserve)</span>
                    <span>50%</span>
                    <span>80% (Fast Charge Limit)</span>
                    <span>100%</span>
                  </div>
                </div>

                {/* Trip Distance */}
                <div className="space-y-2 pt-2 border-t border-border/25">
                  <div className="flex justify-between items-center text-xs">
                    <Label className="font-semibold flex items-center gap-1.5">
                      <Navigation className="h-3.5 w-3.5 text-primary" /> Trip Distance
                    </Label>
                    <span className="font-mono font-bold text-sm text-foreground">{distanceKm} km</span>
                  </div>
                  <Slider
                    value={[distanceKm]}
                    onValueChange={(val) => setDistanceKm(val[0])}
                    min={10}
                    max={500}
                    step={5}
                    className="py-1"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>10 km (City)</span>
                    <span>150 km (Intercity)</span>
                    <span>300 km (Expressway)</span>
                    <span>500 km</span>
                  </div>
                </div>

                {/* Weather & Driving Real-World Modifiers */}
                <div className="pt-2 border-t border-border/25 space-y-2.5">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                    Real-World Driving Factors
                  </Label>

                  <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40">
                    <div className="flex items-center gap-2">
                      <ThermometerSnowflake className="h-4 w-4 text-sky-500" />
                      <div>
                        <div className="text-xs font-medium">Climate Control (AC)</div>
                        <div className="text-[10px] text-muted-foreground">+12% energy use</div>
                      </div>
                    </div>
                    <Switch checked={acEnabled} onCheckedChange={setAcEnabled} />
                  </div>

                  <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40">
                    <div className="flex items-center gap-2">
                      <Gauge className="h-4 w-4 text-amber-500" />
                      <div>
                        <div className="text-xs font-medium">Highway Cruising (100 km/h)</div>
                        <div className="text-[10px] text-muted-foreground">+15% aero drag</div>
                      </div>
                    </div>
                    <Switch checked={highwaySpeed} onCheckedChange={setHighwaySpeed} />
                  </div>

                  <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-purple-500" />
                      <div>
                        <div className="text-xs font-medium">Heavy Traffic / Gradient</div>
                        <div className="text-[10px] text-muted-foreground">+8% friction</div>
                      </div>
                    </div>
                    <Switch checked={heavyTraffic} onCheckedChange={setHeavyTraffic} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Results & Simulation Output (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Arrival SoC Hero Status Card */}
            <Card
              className={`border shadow-lg transition-all ${
                tripMetrics.arrivalSocPercent >= 20
                  ? 'border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 via-background to-background'
                  : tripMetrics.arrivalSocPercent >= 5
                  ? 'border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-background to-background'
                  : 'border-red-500/50 bg-gradient-to-br from-red-500/15 via-background to-background'
              }`}
            >
              <CardContent className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      {tripMetrics.arrivalSocPercent >= 20 ? (
                        <Badge className="bg-emerald-500 text-white hover:bg-emerald-600 gap-1 text-xs">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Destination Reachable
                        </Badge>
                      ) : tripMetrics.arrivalSocPercent >= 5 ? (
                        <Badge variant="outline" className="border-amber-500 text-amber-600 dark:text-amber-400 gap-1 text-xs">
                          <AlertTriangle className="h-3.5 w-3.5" /> Low Battery Warning
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="gap-1 text-xs animate-pulse">
                          <AlertTriangle className="h-3.5 w-3.5" /> Charging Stop Required!
                        </Badge>
                      )}
                    </div>

                    <h2 className="text-2xl font-display font-bold mt-2">
                      {tripMetrics.arrivalSocPercent >= 20
                        ? 'Safe to Drive Direct'
                        : tripMetrics.arrivalSocPercent >= 5
                        ? 'Top-Up Stop Advised'
                        : `Deficit: ${tripMetrics.rangeDeficitKm} km short of goal`}
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {tripMetrics.arrivalSocPercent >= 20
                        ? `You will reach your destination with approximately ${tripMetrics.arrivalSocPercent}% battery remaining.`
                        : `Your battery will drop below safe reserves before reaching ${distanceKm} km. Plan a stop below.`}
                    </p>
                  </div>

                  {/* Big Circular Arrival Gauge */}
                  <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-card border border-border/40 shadow-xs min-w-[140px]">
                    <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                      Arrival SoC
                    </div>
                    <div
                      className={`text-4xl font-extrabold tracking-tight ${
                        tripMetrics.arrivalSocPercent >= 20
                          ? 'text-emerald-500'
                          : tripMetrics.arrivalSocPercent >= 5
                          ? 'text-amber-500'
                          : 'text-red-500'
                      }`}
                    >
                      {tripMetrics.arrivalSocPercent > 0 ? `${tripMetrics.arrivalSocPercent}%` : '0%'}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {tripMetrics.remainingRangeKm} km left
                    </div>
                  </div>
                </div>

                {/* Battery Progression Bar */}
                <div className="mt-6 space-y-2">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1 text-foreground">
                      <span>Start:</span>
                      <span className="font-mono text-primary">{startSoc}%</span>
                    </span>
                    <span className="text-muted-foreground">
                      Energy Needed: <strong className="text-foreground">{tripMetrics.energyRequiredKwh} kWh</strong>
                    </span>
                    <span className="flex items-center gap-1 text-foreground">
                      <span>Finish:</span>
                      <span
                        className={`font-mono ${
                          tripMetrics.arrivalSocPercent >= 20 ? 'text-emerald-500' : 'text-red-500'
                        }`}
                      >
                        {tripMetrics.arrivalSocPercent}%
                      </span>
                    </span>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="h-2.5 w-full rounded-full bg-muted/60 overflow-hidden flex">
                    <div
                      className="h-full bg-primary transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(0, tripMetrics.arrivalSocPercent))}%` }}
                    />
                    <div
                      className="h-full bg-red-400/40 dark:bg-red-500/30 transition-all duration-500"
                      style={{ width: `${Math.min(100, startSoc - Math.max(0, tripMetrics.arrivalSocPercent))}%` }}
                    />
                  </div>
                </div>

                {/* 3-Column Metrics summary */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 mt-5 pt-4 border-t border-border/30 text-center">
                  <div className="p-2.5 rounded-xl bg-muted/40">
                    <div className="text-[10px] text-muted-foreground font-medium">Estimated EV Cost</div>
                    <div className="text-lg font-bold text-foreground">₹{tripMetrics.evCost}</div>
                    <div className="text-[10px] text-muted-foreground">@ ₹14/unit</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-muted/40">
                    <div className="text-[10px] text-muted-foreground font-medium">Petrol Car Cost</div>
                    <div className="text-lg font-bold text-muted-foreground line-through">
                      ₹{tripMetrics.petrolCost}
                    </div>
                    <div className="text-[10px] text-muted-foreground">14 km/L mileage</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase">
                      Money Saved
                    </div>
                    <div className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                      ₹{tripMetrics.savings}
                    </div>
                    <div className="text-[10px] text-emerald-600/80">⚡ 70% cheaper</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recommended En-Route Charging Hubs */}
            <Card className="ev-surface border-border/40 shadow-xs rounded-xl">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                      <Zap className="h-4 w-4 text-primary" /> Recommended Charging Stops
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Optimal waypoints with available fast chargers
                    </CardDescription>
                  </div>
                  {tripMetrics.chargeTimeMinutes > 0 && (
                    <Badge variant="secondary" className="gap-1 text-xs">
                      <Clock className="h-3 w-3" /> ~{tripMetrics.chargeTimeMinutes} mins to 80%
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {suggestedStations.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">No active stations available</p>
                ) : (
                  suggestedStations.map((st, idx) => (
                    <div
                      key={st.id}
                      className="p-3 rounded-xl border border-border/40 bg-card hover:border-primary/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                    >
                      <div className="flex items-start gap-3">
                        <div className="h-8 w-8 rounded-lg ev-gradient flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-xs">
                          #{idx + 1}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-xs sm:text-sm text-foreground">{st.name}</span>
                            <Badge className="text-[10px] bg-emerald-500 hover:bg-emerald-600">
                              {st.available_slots} / {st.total_slots} Free
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <MapPin className="h-3 w-3" /> {st.location}
                          </p>
                          <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-1">
                            <span>⚡ Fast DC 60kW</span>
                            <span>•</span>
                            <span className="font-semibold text-foreground">₹{st.price_per_unit}/kWh</span>
                            <span>•</span>
                            <span className="text-primary font-medium">Wait: ~{st.waiting_time} min</span>
                          </div>
                        </div>
                      </div>

                      <Button asChild size="sm" className="ev-gradient text-xs font-semibold shrink-0 h-8">
                        <Link to={`/book/${st.id}`}>
                          Book This Stop <ArrowRight className="ml-1 h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
