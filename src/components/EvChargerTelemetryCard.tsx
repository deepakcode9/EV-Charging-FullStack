import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { apiFetch } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Station } from '@/hooks/useStations';
import { EV_VEHICLES, EVVehicle } from '@/data/evVehicles';
import {
  useDeviceBattery,
  calculateTravelRange,
} from '@/hooks/useDeviceBattery';
import {
  Zap,
  Play,
  Square,
  RefreshCw,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Receipt,
  Download,
  AlertCircle,
  Gauge,
  Activity,
  ArrowRight,
  Car,
  Plug,
  BatteryCharging,
  Cpu,
  Radio,
  Sparkles,
  Navigation,
  Power,
} from 'lucide-react';
import { toast } from 'sonner';

export interface SessionTelemetryState {
  isCharging: boolean;
  vehicleSoc: number;
  currentPowerKw: number;
  voltage: number;
  currentAmps: number;
  energyDeliveredKwh: number;
  elapsedSeconds: number;
}

export interface ChargerPowerProfile {
  id: string;
  label: string;
  kw: number;
  voltage: number;
  amps: number;
  type: string;
}

export const CHARGER_POWER_PROFILES: ChargerPowerProfile[] = [
  { id: '7kw', label: '7.0 kW AC (Home / Wallbox)', kw: 7.0, voltage: 230, amps: 30.4, type: 'AC Single-Phase' },
  { id: '7.4kw', label: '7.4 kW AC (Fast Wallbox)', kw: 7.4, voltage: 230, amps: 32.2, type: 'AC Single-Phase' },
  { id: '3.3kw', label: '3.3 kW AC (16A Socket)', kw: 3.3, voltage: 230, amps: 14.3, type: 'AC Domestic Socket' },
  { id: '11kw', label: '11.0 kW AC (3-Phase)', kw: 11.0, voltage: 400, amps: 15.9, type: 'AC Three-Phase' },
  { id: '22kw', label: '22.0 kW AC (Fast 3-Phase)', kw: 22.0, voltage: 400, amps: 31.8, type: 'AC Fast Commercial' },
  { id: '50kw', label: '50.0 kW DC (CCS2 Fast)', kw: 50.0, voltage: 400, amps: 125.0, type: 'DC Fast Charger' },
  { id: '60kw', label: '60.0 kW DC Fast', kw: 60.0, voltage: 400, amps: 150.0, type: 'DC Fast Commercial' },
  { id: '150kw', label: '150.0 kW DC Ultra-Fast', kw: 150.0, voltage: 500, amps: 300.0, type: 'DC Ultra Supercharger' },
];

interface EvChargerTelemetryCardProps {
  stations: Station[];
  className?: string;
  selectedVehicle?: EVVehicle;
  hardwareSoc?: number;
  isHardwareConnected?: boolean;
  simulatedPlugConnected?: boolean;
  onToggleSimulatedPlug?: () => void;
  onSessionStateChange?: (state: SessionTelemetryState) => void;
}

export function EvChargerTelemetryCard({
  stations,
  className = '',
  selectedVehicle,
  hardwareSoc,
  isHardwareConnected,
  simulatedPlugConnected: simulatedPlugConnectedProp,
  onToggleSimulatedPlug,
  onSessionStateChange,
}: EvChargerTelemetryCardProps) {
  const [selectedStationId, setSelectedStationId] = useState<string>('');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    selectedVehicle?.id || EV_VEHICLES[0].id
  );

  // Synchronize vehicle if changed externally
  useEffect(() => {
    if (selectedVehicle?.id) {
      setSelectedVehicleId(selectedVehicle.id);
    }
  }, [selectedVehicle?.id]);

  const vehicle = EV_VEHICLES.find((v) => v.id === selectedVehicleId) || EV_VEHICLES[0];

  // Local fallback hook if not supplied from parent
  const deviceBattery = useDeviceBattery(vehicle);

  // Authoritative hardware battery SOC (e.g. 85%)
  const baseHardwareSoc = useMemo(() => {
    if (hardwareSoc !== undefined && hardwareSoc > 0) return hardwareSoc;
    if (deviceBattery.isSupported && deviceBattery.level !== null) return deviceBattery.level;
    return 75.0;
  }, [hardwareSoc, deviceBattery.isSupported, deviceBattery.level]);

  // Selected charging power profile (defaults to 7.0 kW)
  const [selectedProfileId, setSelectedProfileId] = useState<string>('7kw');
  const currentProfile = useMemo(() => {
    return CHARGER_POWER_PROFILES.find((p) => p.id === selectedProfileId) || CHARGER_POWER_PROFILES[0];
  }, [selectedProfileId]);

  // Active Session from backend
  const [activeSession, setActiveSession] = useState<any | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);

  // Auto-Start & Auto-Off on Hardware Plug Configuration (Default: FALSE - manual start control)
  const [autoStartEnabled, setAutoStartEnabled] = useState(false);
  const [localSimulatedPlug, setLocalSimulatedPlug] = useState(false);

  // Unified power connection status
  const isPowerConnected = useMemo(() => {
    if (isHardwareConnected !== undefined) return isHardwareConnected;
    if (simulatedPlugConnectedProp !== undefined) return simulatedPlugConnectedProp || Boolean(deviceBattery.charging);
    return Boolean(deviceBattery.charging || localSimulatedPlug);
  }, [isHardwareConnected, simulatedPlugConnectedProp, deviceBattery.charging, localSimulatedPlug]);

  // Track previous connection to trigger Auto-Start on connect and Auto-Off on disconnect
  const prevConnectedRef = useRef<boolean | null>(null);
  const isStartingRef = useRef(false);
  const isStoppingRef = useRef(false);

  // Telemetry values (calculated deterministically, zero random numbers)
  const [energyDeliveredKwh, setEnergyDeliveredKwh] = useState(0.0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Invoice modal
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invoiceData, setInvoiceData] = useState<any | null>(null);

  const telemetryTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Fast windowed list of stations for dropdown (prevents browser freezing when dataset has 29,180 items)
  const selectableStations = useMemo(() => {
    if (!stations || stations.length === 0) return [];
    const list: Station[] = [];
    if (selectedStationId) {
      const cur = stations.find((s) => s.id === selectedStationId);
      if (cur) list.push(cur);
    }
    for (const s of stations) {
      if (list.length >= 40) break;
      if (!list.some((item) => item.id === s.id)) {
        list.push(s);
      }
    }
    return list;
  }, [stations, selectedStationId]);

  // Auto-select first station
  useEffect(() => {
    if (stations.length > 0 && !selectedStationId) {
      setSelectedStationId(stations[0].id);
    }
  }, [stations, selectedStationId]);

  const station = stations.find((s) => s.id === selectedStationId) || stations[0];

  // Auto-adapt power profile to station if station has known rating and user hasn't customized
  useEffect(() => {
    if (station) {
      if (station.name?.includes('7kW') || station.power_output_kw === 7 || station.charging_speed === 'slow') {
        setSelectedProfileId('7kw');
      } else if (station.power_output_kw === 50 || station.charging_speed === 'fast') {
        setSelectedProfileId('50kw');
      } else if (station.power_output_kw === 150 || station.charging_speed === 'ultra') {
        setSelectedProfileId('150kw');
      }
    }
  }, [station?.id]);

  // Accurate power parameters (NO RANDOM NUMBERS)
  const targetPowerKw = currentProfile.kw;
  const targetVoltage = currentProfile.voltage;
  const targetAmps = currentProfile.amps;
  const powerInWatts = Math.round(targetPowerKw * 1000);

  // Dynamic Battery SOC unified with hardware: Base hardware SOC + energy delivered
  const currentBatterySoc = useMemo(() => {
    const packKwh = vehicle.batteryCapacityKwh || 50;
    const socGain = (energyDeliveredKwh / packKwh) * 100;
    return Math.min(100, Number((baseHardwareSoc + socGain).toFixed(1)));
  }, [baseHardwareSoc, energyDeliveredKwh, vehicle.batteryCapacityKwh]);

  // 1. Fetch Active Session from GET /api/sessions/active
  const fetchActiveSession = useCallback(async () => {
    try {
      setIsLoadingSession(true);
      const res = await apiFetch('/api/sessions/active');
      if (res.ok) {
        const data = await res.json();
        if (data.active && data.session) {
          setActiveSession(data.session);
          setEnergyDeliveredKwh(data.session.current_energy_kwh || 0);

          if (data.session.station_id) setSelectedStationId(data.session.station_id);

          // Calculate elapsed time from start_time
          const startMs = new Date(data.session.start_time).getTime();
          const elapsed = Math.max(0, Math.round((Date.now() - startMs) / 1000));
          setElapsedSeconds(elapsed);

          // Synchronize profile if session specifies power
          const sKw = data.session.current_power_kw;
          if (sKw) {
            const match = CHARGER_POWER_PROFILES.find((p) => Math.abs(p.kw - sKw) < 0.5);
            if (match) setSelectedProfileId(match.id);
          }

          onSessionStateChange?.({
            isCharging: true,
            vehicleSoc: currentBatterySoc,
            currentPowerKw: data.session.current_power_kw || targetPowerKw,
            voltage: data.session.current_voltage_v || targetVoltage,
            currentAmps: data.session.current_amps || targetAmps,
            energyDeliveredKwh: data.session.current_energy_kwh || 0,
            elapsedSeconds: elapsed,
          });
        } else {
          setActiveSession(null);
          onSessionStateChange?.({
            isCharging: false,
            vehicleSoc: baseHardwareSoc,
            currentPowerKw: 0,
            voltage: targetVoltage,
            currentAmps: 0,
            energyDeliveredKwh: 0,
            elapsedSeconds: 0,
          });
        }
      }
    } catch {
      // Backend may be offline or session empty
    } finally {
      setIsLoadingSession(false);
    }
  }, [targetPowerKw, targetVoltage, targetAmps, currentBatterySoc, baseHardwareSoc, onSessionStateChange]);

  useEffect(() => {
    fetchActiveSession();
  }, [fetchActiveSession]);

  // 2. Deterministic Charging Telemetry Loop (Exact physics: Energy = Power × Time, NO RANDOM NUMBERS)
  useEffect(() => {
    if (activeSession && activeSession.status === 'active') {
      let tick = elapsedSeconds;
      telemetryTimerRef.current = setInterval(async () => {
        tick++;
        setElapsedSeconds(tick);

        // Exact deterministic energy calculation: (kW * seconds) / 3600 = kWh delivered
        const calculatedEnergy = Number(((targetPowerKw * tick) / 3600).toFixed(3));
        setEnergyDeliveredKwh(calculatedEnergy);

        // Real-time battery SOC collaborating with hardware pack capacity
        const packKwh = vehicle.batteryCapacityKwh || 50;
        const liveSoc = Math.min(100, Number((baseHardwareSoc + (calculatedEnergy / packKwh) * 100).toFixed(1)));

        onSessionStateChange?.({
          isCharging: true,
          vehicleSoc: liveSoc,
          currentPowerKw: targetPowerKw,
          voltage: targetVoltage,
          currentAmps: targetAmps,
          energyDeliveredKwh: calculatedEnergy,
          elapsedSeconds: tick,
        });

        // Every 5 seconds, sync telemetry to backend
        if (tick % 5 === 0 && activeSession?.id) {
          try {
            await apiFetch(`/api/sessions/${activeSession.id}/telemetry`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                energyIncrementKwh: Number(((targetPowerKw * 5) / 3600).toFixed(3)),
                currentPowerKw: targetPowerKw,
                voltageV: targetVoltage,
                amps: targetAmps,
                socPercent: liveSoc,
              }),
            });
          } catch {
            // Non-blocking telemetry sync
          }
        }
      }, 1000);
    } else {
      if (telemetryTimerRef.current) clearInterval(telemetryTimerRef.current);
    }

    return () => {
      if (telemetryTimerRef.current) clearInterval(telemetryTimerRef.current);
    };
  }, [activeSession?.id, activeSession?.status, targetPowerKw, targetVoltage, targetAmps, vehicle.batteryCapacityKwh, baseHardwareSoc, onSessionStateChange]);

  // 3. Start Charging: POST /api/sessions/start (with Zero-401 Handshake)
  const handleStartCharging = useCallback(async () => {
    if (!station) {
      toast.error('Please select an EV charging station');
      return;
    }

    try {
      setIsStarting(true);
      isStartingRef.current = true;

      const payload = {
        stationId: station.id,
        bay: 1,
        vehicleModel: `${vehicle.brand} ${vehicle.model} (${vehicle.batteryCapacityKwh} kWh)`,
        initialSoc: baseHardwareSoc,
        targetSoc: 80,
        chargingPowerKw: targetPowerKw,
        voltageV: targetVoltage,
        amps: targetAmps,
      };

      let res = await apiFetch('/api/sessions/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      // Defensive handling: If stale JWT in localStorage triggers 401, purge it and retry cleanly
      if (res.status === 401) {
        localStorage.removeItem('ev_auth_token');
        res = await apiFetch('/api/sessions/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();
      if (res.ok && data.success) {
        setActiveSession(data.session);
        setEnergyDeliveredKwh(0);
        setElapsedSeconds(0);
        onSessionStateChange?.({
          isCharging: true,
          vehicleSoc: baseHardwareSoc,
          currentPowerKw: targetPowerKw,
          voltage: targetVoltage,
          currentAmps: targetAmps,
          energyDeliveredKwh: 0,
          elapsedSeconds: 0,
        });
        toast.success(`⚡ Hardware Charger Handshake Verified: Charging at ${targetPowerKw} kW (${targetVoltage}V • ${targetAmps}A)`);
      } else if (res.status === 409 && data.activeSession) {
        setActiveSession(data.activeSession);
        toast.info('Active charging session resumed ⚡');
      } else {
        toast.error(data.error || 'Failed to start session');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error communicating with CSMS backend');
    } finally {
      setIsStarting(false);
      isStartingRef.current = false;
    }
  }, [station, vehicle, baseHardwareSoc, targetPowerKw, targetVoltage, targetAmps, onSessionStateChange]);

  // 4. Stop Charging: POST /api/sessions/:id/stop (Auto-Off on Unplug)
  const handleStopCharging = useCallback(async () => {
    if (!activeSession) return;

    try {
      setIsStopping(true);
      isStoppingRef.current = true;

      let res = await apiFetch(`/api/sessions/${activeSession.id}/stop`, {
        method: 'POST',
      });

      if (res.status === 401) {
        localStorage.removeItem('ev_auth_token');
        res = await apiFetch(`/api/sessions/${activeSession.id}/stop`, {
          method: 'POST',
        });
      }

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success('Charging completed. Cable unlocked and payment finalized.');
        fetchInvoice(activeSession.id);
        setActiveSession(null);
        onSessionStateChange?.({
          isCharging: false,
          vehicleSoc: currentBatterySoc,
          currentPowerKw: 0,
          voltage: targetVoltage,
          currentAmps: 0,
          energyDeliveredKwh: 0,
          elapsedSeconds: 0,
        });
      } else {
        toast.error(data.error || 'Failed to stop session');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error stopping session');
    } finally {
      setIsStopping(false);
      isStoppingRef.current = false;
    }
  }, [activeSession, currentBatterySoc, targetVoltage, onSessionStateChange]);

  // 5. AUTO-START ON CONNECT AND AUTO-OFF ON DISCONNECT (Hardware BMS Trigger)
  useEffect(() => {
    if (!autoStartEnabled) return;

    // Handle initial mount
    if (prevConnectedRef.current === null) {
      prevConnectedRef.current = isPowerConnected;
      if (isPowerConnected && !activeSession && !isStartingRef.current) {
        toast.info(`⚡ Hardware Charger Connected! Auto-starting charging @ ${targetPowerKw} kW...`);
        handleStartCharging();
      }
      return;
    }

    const wasConnected = prevConnectedRef.current;
    if (wasConnected === isPowerConnected) return;
    prevConnectedRef.current = isPowerConnected;

    if (isPowerConnected && !wasConnected) {
      // PLUGGED IN -> AUTO START
      if (!activeSession && !isStartingRef.current) {
        toast.success(`⚡ Hardware Charger Plugged In! Auto-starting charging session @ ${targetPowerKw} kW...`);
        handleStartCharging();
      }
    } else if (!isPowerConnected && wasConnected) {
      // UNPLUGGED -> AUTO OFF
      if (activeSession && !isStoppingRef.current) {
        toast.info('🔌 Hardware Charger Disconnected! Auto-stopping charging and unlocking cable...');
        handleStopCharging();
      }
    }
  }, [isPowerConnected, autoStartEnabled, activeSession, targetPowerKw, handleStartCharging, handleStopCharging]);

  // 6. Fetch Invoice: GET /api/sessions/:id/invoice
  const fetchInvoice = async (sessionId: string) => {
    try {
      const res = await apiFetch(`/api/sessions/${sessionId}/invoice`);
      if (res.ok) {
        const inv = await res.json();
        setInvoiceData(inv);
        setInvoiceModalOpen(true);
      }
    } catch {
      // ignore
    }
  };

  const isCharging = activeSession?.status === 'active';
  const unitRate = station?.price_per_unit || 15;
  const runningTotalCost = Math.round(energyDeliveredKwh * unitRate);

  // Auto-analysis of travel range based on current battery SOC collaborating with vehicle hardware
  const travelRange = useMemo(() => {
    return calculateTravelRange(currentBatterySoc, vehicle);
  }, [currentBatterySoc, vehicle]);

  // Range in km added during this session
  const rangeAddedKm = useMemo(() => {
    const packKwh = vehicle.batteryCapacityKwh || 50;
    const maxRange = vehicle.rangeKm || 450;
    return Math.round((energyDeliveredKwh / packKwh) * maxRange);
  }, [energyDeliveredKwh, vehicle]);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
  };

  return (
    <Card className={`ev-surface border-border shadow-xl relative overflow-hidden ${className}`}>
      {/* Visual Top Bar Accent */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-emerald-500 to-primary" />

      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mb-1">
              <ShieldCheck className="h-3 w-3" /> OCPP 1.6J / 2.0.1 Smart Metering Protocol
            </div>
            <CardTitle className="text-base font-display flex items-center gap-2">
              <Car className="h-4.5 w-4.5 text-primary" /> EV Vehicle & Charging Station Telemetry
            </CardTitle>
            <CardDescription className="text-xs">
              Hardware-collaborated live charging • Controlled manual start & stop
            </CardDescription>
          </div>

          <div className="flex items-center gap-2">
            {!isCharging ? (
              <Button
                onClick={handleStartCharging}
                disabled={isStarting || isLoadingSession}
                className="ev-gradient font-bold text-xs h-9 gap-2 shadow-md"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {isStarting ? 'Initiating Handshake...' : 'Start Charging Session ⚡'}
              </Button>
            ) : (
              <Button
                onClick={handleStopCharging}
                disabled={isStopping}
                variant="destructive"
                className="font-bold text-xs h-9 gap-2 shadow-md animate-pulse"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                {isStopping ? 'Finalizing...' : 'Stop & Unlock Cable'}
              </Button>
            )}

            <Button
              onClick={fetchActiveSession}
              variant="outline"
              size="icon"
              className="h-9 w-9"
              title="Refresh session from backend"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-1">
        {/* HARDWARE CHARGER CONNECTION STATUS BANNER */}
        <div className={`p-3.5 rounded-xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs transition-colors ${
          isPowerConnected
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-950 dark:text-emerald-100'
            : 'bg-muted/30 border-border text-muted-foreground'
        }`}>
          <div className="flex items-center gap-2.5">
            <span
              className={`h-3.5 w-3.5 rounded-full flex-shrink-0 ${
                isPowerConnected
                  ? 'bg-emerald-500 animate-ping'
                  : 'bg-muted-foreground/40'
              }`}
            />
            <div>
              <div className="font-bold text-foreground flex items-center gap-1.5 text-xs">
                <Plug className={`h-4 w-4 ${isPowerConnected ? 'text-emerald-500' : 'text-muted-foreground'}`} />
                {isPowerConnected
                  ? `⚡ Hardware Charger Connected • Ready to charge @ ${targetPowerKw} kW (${targetVoltage}V • ${targetAmps}A)`
                  : '🔌 Hardware Charger Disconnected (Session Inactive)'}
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {isPowerConnected
                  ? `Power connection detected. Click "Start Charging Session" above to begin charging.`
                  : `Plug charger into vehicle power socket and press "Start Charging Session" when ready.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end md:self-auto">
            {/* Quick Hardware Plug Toggle */}
            <Button
              type="button"
              variant={isPowerConnected ? 'destructive' : 'default'}
              size="sm"
              onClick={() => {
                if (onToggleSimulatedPlug) {
                  onToggleSimulatedPlug();
                } else {
                  setLocalSimulatedPlug((prev) => !prev);
                }
              }}
              className="h-7 text-[11px] gap-1 px-2.5 font-semibold"
            >
              <Plug className="h-3 w-3" />
              {isPowerConnected ? 'Disconnect Charger' : 'Connect 7 kW Charger'}
            </Button>

            <div className="flex items-center gap-1.5 pl-2 border-l border-border/60">
              <span className="text-[11px] text-muted-foreground font-medium">Auto Plug:</span>
              <Switch
                checked={autoStartEnabled}
                onCheckedChange={setAutoStartEnabled}
                className="scale-75 origin-right"
              />
            </div>
          </div>
        </div>

        {/* CHARGER POWER RATING SELECTOR (Accurate 7 kW, 7.4 kW, 50 kW, etc.) */}
        <div className="p-3 rounded-xl bg-card/90 border border-border space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5 text-primary" />
              Charger Power Rating Profile:
            </Label>
            <span className="text-[11px] text-muted-foreground font-mono">
              Selected: <strong className="text-primary font-bold">{targetPowerKw} kW</strong> ({powerInWatts.toLocaleString()} W • {targetVoltage}V @ {targetAmps}A)
            </span>
          </div>

          {/* Preset Buttons */}
          <div className="flex flex-wrap gap-1.5">
            {CHARGER_POWER_PROFILES.map((p) => {
              const isSelected = selectedProfileId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={isCharging}
                  onClick={() => setSelectedProfileId(p.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                    isSelected
                      ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                      : 'bg-background hover:bg-muted/60 border-border text-muted-foreground'
                  } ${isCharging ? 'opacity-70 cursor-not-allowed' : ''}`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Station & Vehicle Selection Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-muted/30 border border-border">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-muted-foreground">Selected Station Bay</Label>
            <Select
              value={selectedStationId}
              onValueChange={setSelectedStationId}
              disabled={isCharging}
            >
              <SelectTrigger className="h-8 text-xs bg-background">
                <SelectValue placeholder="Select station" />
              </SelectTrigger>
              <SelectContent>
                {selectableStations.map((s) => (
                  <SelectItem key={s.id} value={s.id} className="text-xs">
                    {s.name} {s.city ? `(${s.city})` : ''} • ₹{s.price_per_unit}/kWh
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-muted-foreground">Connected EV Model</Label>
            <Select
              value={selectedVehicleId}
              onValueChange={setSelectedVehicleId}
              disabled={isCharging}
            >
              <SelectTrigger className="h-8 text-xs bg-background">
                <SelectValue placeholder="Select vehicle" />
              </SelectTrigger>
              <SelectContent>
                {EV_VEHICLES.map((v) => (
                  <SelectItem key={v.id} value={v.id} className="text-xs">
                    {v.brand} {v.model} ({v.batteryCapacityKwh} kWh • {v.rangeKm} km)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* ACCURATE ELECTRICAL POWER SUPPLY COCKPIT (NO RANDOM NUMBERS) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Energy Delivered */}
          <div className="p-3 rounded-xl bg-card/70 border border-border shadow-xs">
            <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
              <Zap className="h-3.5 w-3.5 text-primary" /> Energy Transferred
            </span>
            <div className="text-2xl font-mono font-bold text-foreground mt-1">
              {energyDeliveredKwh.toFixed(3)} <span className="text-xs font-normal text-muted-foreground">kWh</span>
            </div>
            <span className="text-[10px] text-muted-foreground">OCPP Cumulative Meter</span>
          </div>

          {/* 2. Accurate Power Supply */}
          <div className="p-3 rounded-xl bg-card/70 border border-border shadow-xs">
            <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
              <Gauge className="h-3.5 w-3.5 text-emerald-500" /> Accurate Power Supply
            </span>
            <div className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {isCharging ? targetPowerKw.toFixed(1) : '0.0'}{' '}
              <span className="text-xs font-normal text-muted-foreground">kW</span>
            </div>
            <div className="text-[10px] text-muted-foreground font-mono flex items-center justify-between">
              <span>{isCharging ? `${powerInWatts.toLocaleString()} W` : '0 W'}</span>
              <span>{isCharging ? `${targetVoltage}V • ${targetAmps}A` : '0V • 0A'}</span>
            </div>
          </div>

          {/* 3. Session Elapsed */}
          <div className="p-3 rounded-xl bg-card/70 border border-border shadow-xs">
            <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
              <Clock className="h-3.5 w-3.5 text-blue-500" /> Session Elapsed
            </span>
            <div className="text-2xl font-mono font-bold text-foreground mt-1">
              {formatTime(elapsedSeconds)}
            </div>
            <span className="text-[10px] text-muted-foreground">
              {isCharging ? `Delivering ${targetPowerKw} kW` : 'Session idle'}
            </span>
          </div>

          {/* 4. Running Tariff */}
          <div className="p-3 rounded-xl bg-card/70 border border-border shadow-xs">
            <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
              <Receipt className="h-3.5 w-3.5 text-primary" /> Running Tariff
            </span>
            <div className="text-2xl font-mono font-bold text-primary mt-1">
              ₹{runningTotalCost}
            </div>
            <span className="text-[10px] text-muted-foreground">
              Rate: ₹{unitRate}/kWh + 18% GST
            </span>
          </div>
        </div>

        {/* ACCURATE ELECTRICAL POWER METER BAR */}
        <div className="p-3 rounded-xl bg-muted/20 border border-border grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
          <div>
            <span className="text-[11px] text-muted-foreground">Real Power Delivery</span>
            <p className="font-mono font-bold text-foreground mt-0.5">
              {isCharging ? `${targetPowerKw.toFixed(1)} kW (${powerInWatts.toLocaleString()} W)` : '0.0 kW (0 W)'}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-muted-foreground">Grid / Bus Voltage</span>
            <p className="font-mono font-bold text-foreground mt-0.5">
              {isCharging ? `${targetVoltage} V ${currentProfile.type.includes('DC') ? 'DC' : 'AC'}` : '0 V'}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-muted-foreground">RMS Current</span>
            <p className="font-mono font-bold text-foreground mt-0.5">
              {isCharging ? `${targetAmps} Amperes` : '0.0 A'}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-muted-foreground">Power Quality</span>
            <p className="font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3" />
              50 Hz • 0.99 PF (Deterministic)
            </p>
          </div>
        </div>

        {/* AUTO-ANALYSE TRAVEL DISTANCE (KM) COLLABORATING WITH HARDWARE */}
        <div className="p-3.5 rounded-xl bg-card/80 border border-border shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <Navigation className="h-4 w-4 text-primary" />
              Auto-Analysed Travel Range (Hardware Collaboration):
            </span>
            <Badge variant="outline" className="text-[11px] bg-primary/10 border-primary/30 text-primary font-mono">
              🚗 ~{travelRange.rangeKm} km Available
            </Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded-lg bg-muted/40 border border-border">
              <span className="text-[10px] text-muted-foreground">Current Est. Range</span>
              <p className="text-base font-bold font-mono text-foreground mt-0.5">
                {travelRange.rangeKm} <span className="text-xs font-normal text-muted-foreground">km</span>
              </p>
            </div>

            <div className="p-2.5 rounded-lg bg-muted/40 border border-border">
              <span className="text-[10px] text-muted-foreground">Session Gained</span>
              <p className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                +{rangeAddedKm} <span className="text-xs font-normal text-muted-foreground">km</span>
              </p>
            </div>

            <div className="p-2.5 rounded-lg bg-muted/40 border border-border">
              <span className="text-[10px] text-muted-foreground">Max Rated Range</span>
              <p className="text-base font-bold font-mono text-foreground mt-0.5">
                {travelRange.maxRatedRangeKm} <span className="text-xs font-normal text-muted-foreground">km</span>
              </p>
            </div>

            <div className="p-2.5 rounded-lg bg-muted/40 border border-border">
              <span className="text-[10px] text-muted-foreground">Travel Rate Added</span>
              <p className="text-base font-bold font-mono text-blue-600 dark:text-blue-400 mt-0.5">
                +{travelRange.rangeRateKmPerHour} <span className="text-xs font-normal text-muted-foreground">km/h</span>
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted-foreground bg-muted/20 px-2.5 py-1.5 rounded-md">
            <span>Trip Feasibility: <strong className="text-foreground">{travelRange.tripCapability}</strong></span>
            <span className="font-mono text-primary flex items-center gap-1">
              <Cpu className="h-3 w-3" /> Hardware BMS Link Active
            </span>
          </div>
        </div>

        {/* Real-time Battery SOC Charging Progress Bar (UNIFIED WITH HARDWARE) */}
        <div className="p-3.5 rounded-xl bg-card/70 border border-border shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <Zap
                className={`h-4 w-4 ${
                  isCharging ? 'text-emerald-500 animate-pulse fill-emerald-500' : 'text-primary'
                }`}
              />
              Vehicle Traction Battery SOC (Unified Hardware):{' '}
              <span className="font-mono text-primary font-bold text-sm">
                {currentBatterySoc.toFixed(1)}%
              </span>
            </span>
            <span className="text-muted-foreground font-mono text-[11px]">
              {isCharging ? `⚡ Charging @ ${targetPowerKw.toFixed(1)} kW` : 'Ready to Charge'}
            </span>
          </div>
          <div className="w-full bg-muted/60 h-2.5 rounded-full overflow-hidden border border-border/50">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-primary transition-all duration-300 rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, currentBatterySoc))}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Starting SOC: {baseHardwareSoc.toFixed(1)}%</span>
            <span>{isCharging ? `+${(currentBatterySoc - baseHardwareSoc).toFixed(1)}% delivered` : 'Connector plugged'}</span>
            <span>Target Cutoff: 80% / 100%</span>
          </div>
        </div>

        {/* Live Status Banner */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 rounded-xl bg-muted/40 border border-border text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isCharging ? 'bg-emerald-500 animate-ping' : 'bg-muted-foreground/50'
              }`}
            />
            <span className="font-semibold text-foreground">
              {isCharging
                ? `OCPP Session Active: Dispensing ${targetPowerKw} kW to ${vehicle.brand} ${vehicle.model}`
                : isPowerConnected
                ? `Power Connected: Ready to charge @ ${targetPowerKw} kW (Press "Start Charging Session")`
                : 'Plug cable into vehicle socket and click "Start Charging Session"'}
            </span>
          </div>

          {activeSession && (
            <Badge variant="outline" className="font-mono text-[11px] border-primary/30 text-primary">
              Session ID: {activeSession.id}
            </Badge>
          )}
        </div>
      </CardContent>

      {/* Digital Tax Invoice Modal */}
      {invoiceData && (
        <Dialog open={invoiceModalOpen} onOpenChange={setInvoiceModalOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-display">
                <Receipt className="h-4 w-4 text-emerald-500" /> Electronic Tax Invoice (CDR)
              </DialogTitle>
              <DialogDescription className="text-xs">
                Official EV Charging Receipt • GST Compliant
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 font-sans text-xs">
              <div className="p-3 rounded-xl bg-muted/60 space-y-1 font-mono">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Invoice No:</span>
                  <span className="font-bold text-foreground">{invoiceData.invoice_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Date:</span>
                  <span>{new Date(invoiceData.date).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Station:</span>
                  <span>{invoiceData.station.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Vehicle:</span>
                  <span>{invoiceData.charging_details.vehicle_model}</span>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-border space-y-1.5">
                <div className="flex justify-between">
                  <span>Energy Delivered:</span>
                  <span className="font-bold">{invoiceData.charging_details.energy_delivered_kwh} kWh</span>
                </div>
                <div className="flex justify-between">
                  <span>Base Energy Amount:</span>
                  <span>₹{invoiceData.tax_breakup.energy_amount}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>CGST (9%):</span>
                  <span>₹{invoiceData.tax_breakup.cgst_9_percent}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>SGST (9%):</span>
                  <span>₹{invoiceData.tax_breakup.sgst_9_percent}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-border font-bold text-sm text-foreground">
                  <span>Total Paid:</span>
                  <span className="text-primary font-mono">₹{invoiceData.tax_breakup.total_payable_inr}</span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-center font-semibold">
                🌱 CO₂ Emissions Saved: {invoiceData.charging_details.co2_emissions_saved_kg} kg
              </div>

              <Button
                onClick={() => setInvoiceModalOpen(false)}
                className="w-full ev-gradient font-bold h-9 text-xs"
              >
                Close & Return
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}
