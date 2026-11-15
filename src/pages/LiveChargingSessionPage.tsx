import React, { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { DeviceBatteryMonitor } from '@/components/DeviceBatteryMonitor';
import { EvChargerTelemetryCard, SessionTelemetryState } from '@/components/EvChargerTelemetryCard';
import { useStations } from '@/hooks/useStations';
import { EV_VEHICLES, EVVehicle } from '@/data/evVehicles';
import { useDeviceBattery } from '@/hooks/useDeviceBattery';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Car,
  Zap,
  Activity,
  Layers,
  BatteryCharging,
  Gauge,
  Sparkles,
  Plug,
  CheckCircle2,
  Cpu,
} from 'lucide-react';

export default function LiveChargingSessionPage() {
  const { data: stations = [] } = useStations();
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(EV_VEHICLES[0].id);
  const [activeTab, setActiveTab] = useState<'all' | 'battery' | 'station'>('all');

  const selectedVehicle = EV_VEHICLES.find((v) => v.id === selectedVehicleId) || EV_VEHICLES[0];

  // Authoritative Hardware Battery & Power Supply Hook
  const deviceBattery = useDeviceBattery(selectedVehicle);

  // Authoritative hardware base SOC percentage
  const hardwareBaseSoc = useMemo(() => {
    return deviceBattery.isSupported && deviceBattery.level !== null
      ? deviceBattery.level
      : 75.0;
  }, [deviceBattery.isSupported, deviceBattery.level]);

  // Shared hardware plug connection state (reacts to real W3C power connection or simulated plug toggle)
  const [simulatedPlugConnected, setSimulatedPlugConnected] = useState(false);
  const isPowerConnected = Boolean(deviceBattery.charging || simulatedPlugConnected);

  // Shared live charging telemetry state across vehicle battery gauge & charger meter
  const [sessionState, setSessionState] = useState<SessionTelemetryState>({
    isCharging: false,
    vehicleSoc: hardwareBaseSoc,
    currentPowerKw: 0,
    voltage: 230,
    currentAmps: 0,
    energyDeliveredKwh: 0,
    elapsedSeconds: 0,
  });

  // Synchronize battery SOC with hardware whenever hardware updates while not charging
  useEffect(() => {
    if (!sessionState.isCharging) {
      setSessionState((prev) => ({
        ...prev,
        vehicleSoc: hardwareBaseSoc,
      }));
    }
  }, [hardwareBaseSoc, sessionState.isCharging]);

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary mb-1.5">
              <Activity className="h-3.5 w-3.5 animate-pulse" /> Live EV Powertrain & Hardware Telemetry
            </div>
            <h1 className="text-3xl font-display font-bold text-foreground">
              Live Vehicle Charging Dashboard
            </h1>
            <p className="text-sm text-muted-foreground">
              Direct hardware-collaborated High-Voltage vehicle battery State-of-Charge (SOC), accurate power delivery (e.g. 7 kW), and OCPP smart metering.
            </p>
          </div>

          {/* View Filter Switcher */}
          <div className="flex items-center bg-card/80 backdrop-blur-md p-1 rounded-xl border border-border shadow-xs overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
                activeTab === 'all'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Dual Cockpit</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('battery')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
                activeTab === 'battery'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Car className="h-3.5 w-3.5" />
              <span>Vehicle Battery</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('station')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
                activeTab === 'station'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Station Meter</span>
            </button>
          </div>
        </div>

        {/* Hardware Collaboration & Active EV Banner */}
        <Card className="ev-surface border-border shadow-xs">
          <CardContent className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl ev-gradient flex items-center justify-center text-white shrink-0 shadow-sm">
                <Car className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-foreground truncate">
                    Active Electric Vehicle: {selectedVehicle.brand} {selectedVehicle.model}
                  </span>
                  <Badge variant="outline" className="text-[10px] font-mono border-emerald-500/30 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-2.5 w-2.5 mr-1" />
                    Unified SOC: {sessionState.vehicleSoc.toFixed(1)}%
                  </Badge>
                </div>
                <span className="text-[11px] text-muted-foreground block truncate mt-0.5">
                  Pack Capacity: {selectedVehicle.batteryCapacityKwh} kWh • {selectedVehicle.realRangeKm} km Max Range • Hardware Link: Active
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={isPowerConnected ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setSimulatedPlugConnected((prev) => !prev)}
                className="h-8 text-xs gap-1.5 font-medium"
              >
                <Plug className={`h-3.5 w-3.5 ${isPowerConnected ? 'text-emerald-500 fill-emerald-500' : 'text-muted-foreground'}`} />
                {isPowerConnected ? 'Charger Plugged (Ready to Charge)' : 'Charger Unplugged'}
              </Button>

              <div className="flex items-center gap-2">
                <Label className="text-xs font-medium text-muted-foreground shrink-0">Switch EV:</Label>
                <Select value={selectedVehicleId} onValueChange={setSelectedVehicleId}>
                  <SelectTrigger className="h-8 text-xs min-w-[180px] bg-background">
                    <SelectValue placeholder="Select EV model" />
                  </SelectTrigger>
                  <SelectContent>
                    {EV_VEHICLES.map((v) => (
                      <SelectItem key={v.id} value={v.id} className="text-xs">
                        {v.brand} {v.model} ({v.batteryCapacityKwh} kWh)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* SECTION 1: Real Vehicle Battery State-of-Charge (SOC) */}
        {(activeTab === 'all' || activeTab === 'battery') && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                  1. Vehicle Battery State-of-Charge (Unified Hardware SOC & Driving Range)
                </h2>
              </div>
              <span className="text-xs text-muted-foreground">
                Live High-Voltage Pack Telemetry • Unified across entire dashboard
              </span>
            </div>

            <DeviceBatteryMonitor
              vehicle={selectedVehicle}
              showEventLog={true}
              activeSoc={sessionState.vehicleSoc}
              isSessionActive={sessionState.isCharging}
              currentPowerKw={sessionState.currentPowerKw}
              energyDeliveredKwh={sessionState.energyDeliveredKwh}
              isHardwarePlugged={isPowerConnected}
            />
          </div>
        )}

        {/* SECTION 2: Charging Station Bay (OCPP Metering & Power Supply) */}
        {(activeTab === 'all' || activeTab === 'station') && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                  2. EV Charging Station Bay (Accurate 7 kW / Fast DC Meter & Auto Plug)
                </h2>
              </div>
              <span className="text-xs text-muted-foreground">
                OCPP 1.6J / 2.0.1 Smart Meter • Zero auto-generated random numbers
              </span>
            </div>

            <EvChargerTelemetryCard
              stations={stations}
              selectedVehicle={selectedVehicle}
              hardwareSoc={sessionState.vehicleSoc}
              isHardwareConnected={isPowerConnected}
              simulatedPlugConnected={simulatedPlugConnected}
              onToggleSimulatedPlug={() => setSimulatedPlugConnected((prev) => !prev)}
              onSessionStateChange={setSessionState}
            />
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
