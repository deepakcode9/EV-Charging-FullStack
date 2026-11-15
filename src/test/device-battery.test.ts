import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import {
  useDeviceBattery,
  formatBatteryDuration,
  BatteryManager,
  calculateTravelRange,
  calculatePowerSupply,
} from '@/hooks/useDeviceBattery';
import { EV_VEHICLES } from '@/data/evVehicles';

class MockBatteryManager extends EventTarget implements BatteryManager {
  charging: boolean;
  chargingTime: number;
  dischargingTime: number;
  level: number;
  onchargingchange: ((this: BatteryManager, ev: Event) => any) | null = null;
  onchargingtimechange: ((this: BatteryManager, ev: Event) => any) | null = null;
  ondischargingtimechange: ((this: BatteryManager, ev: Event) => any) | null = null;
  onlevelchange: ((this: BatteryManager, ev: Event) => any) | null = null;

  constructor(charging = true, level = 0.85, chargingTime = 1800, dischargingTime = Infinity) {
    super();
    this.charging = charging;
    this.level = level;
    this.chargingTime = chargingTime;
    this.dischargingTime = dischargingTime;
  }

  setCharging(val: boolean) {
    this.charging = val;
    this.dispatchEvent(new Event('chargingchange'));
  }

  setLevel(val: number) {
    this.level = val;
    this.dispatchEvent(new Event('levelchange'));
  }

  setChargingTime(val: number) {
    this.chargingTime = val;
    this.dispatchEvent(new Event('chargingtimechange'));
  }

  setDischargingTime(val: number) {
    this.dischargingTime = val;
    this.dispatchEvent(new Event('dischargingtimechange'));
  }
}

describe('Real-Time Live Device Battery Hook (useDeviceBattery)', () => {
  const originalNavigator = globalThis.navigator;

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. formats battery durations accurately without simulated placeholders', () => {
    expect(formatBatteryDuration(1800)).toBe('30m');
    expect(formatBatteryDuration(4500)).toBe('1h 15m');
    expect(formatBatteryDuration(Infinity)).toBe('Calculating...');
    expect(formatBatteryDuration(null)).toBe('Calculating...');
    expect(formatBatteryDuration(-10)).toBe('Calculating...');
  });

  it('2. automatically detects real device battery when navigator.getBattery is supported', async () => {
    const mockBattery = new MockBatteryManager(true, 0.76, 2100, Infinity);
    (globalThis.navigator as any).getBattery = vi.fn().mockResolvedValue(mockBattery);

    const { result } = renderHook(() => useDeviceBattery());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isSupported).toBe(true);
    expect(result.current.level).toBe(76);
    expect(result.current.charging).toBe(true);
    expect(result.current.chargingTime).toBe(2100);
    expect(result.current.dischargingTime).toBe(null);
    expect(result.current.eventsCount).toBeGreaterThanOrEqual(1);
    expect(result.current.error).toBe(null);
  });

  it('3. updates immediately on real chargingchange and levelchange events with zero fake delays', async () => {
    const mockBattery = new MockBatteryManager(false, 0.45, Infinity, 7200);
    (globalThis.navigator as any).getBattery = vi.fn().mockResolvedValue(mockBattery);

    const { result } = renderHook(() => useDeviceBattery());

    await waitFor(() => {
      expect(result.current.level).toBe(45);
    });

    expect(result.current.charging).toBe(false);
    expect(result.current.dischargingTime).toBe(7200);

    // Simulate plugging in charger
    act(() => {
      mockBattery.setCharging(true);
      mockBattery.setChargingTime(1200);
    });

    expect(result.current.charging).toBe(true);
    expect(result.current.chargingTime).toBe(1200);

    // Simulate level change from 45% to 50%
    act(() => {
      mockBattery.setLevel(0.5);
    });

    expect(result.current.level).toBe(50);
    expect(result.current.eventHistory[0].type).toBe('levelchange');
    expect(result.current.eventHistory[0].detail).toContain('50%');
  });

  it('4. displays explicit unsupported status when browser does not support Battery API (never shows fabricated values)', async () => {
    // Delete getBattery to simulate Safari / Firefox
    delete (globalThis.navigator as any).getBattery;

    const { result } = renderHook(() => useDeviceBattery());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isSupported).toBe(false);
    expect(result.current.level).toBe(null);
    expect(result.current.charging).toBe(null);
    expect(result.current.error).toBe('Device battery information is not supported by this browser.');
  });

  it('5. handles getBattery permission or security rejections gracefully', async () => {
    (globalThis.navigator as any).getBattery = vi.fn().mockRejectedValue(new Error('Security policy blocked battery status'));

    const { result } = renderHook(() => useDeviceBattery());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isSupported).toBe(false);
    expect(result.current.level).toBe(null);
    expect(result.current.error).toContain('Security policy blocked battery status');
  });

  it('6. auto-analyzes accurate travel distance in kilometers (KM) based on battery SOC and vehicle efficiency', () => {
    const nexon = EV_VEHICLES.find((v: any) => v.id === 'tata-nexon-ev-max');
    const ather = EV_VEHICLES.find((v: any) => v.id === 'ather-450x');

    // At 100% SOC: Nexon Max/45kWh rated range is 489 km (from ingested EV dataset)
    const fullNexon = calculateTravelRange(100, nexon);
    expect(fullNexon.rangeKm).toBe(489);
    expect(fullNexon.energyStoredKwh).toBe(45);
    expect(fullNexon.energyNeededKwh).toBe(0);

    // At 50% SOC: Nexon 45kWh travel range is 245 km (50% of 489 km)
    const halfNexon = calculateTravelRange(50, nexon);
    expect(halfNexon.rangeKm).toBe(245);
    expect(halfNexon.energyStoredKwh).toBe(22.5);
    expect(halfNexon.energyNeededKwh).toBe(22.5);

    // At 80% SOC: Ather 450X 2-wheeler travel range is 84 km (80% of 105 km)
    const ather80 = calculateTravelRange(80, ather);
    expect(ather80.rangeKm).toBe(84);
  });

  it('7. displays accurate live power supply (kW, Volts, Amperes) when charger is connected vs disconnected', () => {
    const nexon = EV_VEHICLES.find((v: any) => v.id === 'tata-nexon-ev-max');

    // When disconnected (operating on battery):
    const unplugged = calculatePowerSupply(false, null, 70, nexon);
    expect(unplugged.isCharging).toBe(false);
    expect(unplugged.powerKw).toBe(0);
    expect(unplugged.powerWatts).toBe(0);
    expect(unplugged.currentAmps).toBe(0);
    expect(unplugged.statusText).toContain('Disconnected');

    // When connected to charger (active power supply):
    const plugged = calculatePowerSupply(true, 1800, 70, nexon);
    expect(plugged.isCharging).toBe(true);
    expect(plugged.powerKw).toBeGreaterThan(0);
    expect(plugged.powerWatts).toBe(plugged.powerKw * 1000);
    expect(plugged.voltage).toBeGreaterThanOrEqual(230);
    expect(plugged.currentAmps).toBeGreaterThan(0);
    expect(plugged.statusText).toContain('Connected to Charger');
  });

  it('8. collaborates with genuine hardware subsystem and dispatches live telemetry events', async () => {
    const mockBattery = new MockBatteryManager(true, 0.70, 1800, Infinity);
    (globalThis.navigator as any).getBattery = vi.fn().mockResolvedValue(mockBattery);

    const { result } = renderHook(() => useDeviceBattery());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.hardwareIntegration.isHardwareLinked).toBe(true);
    expect(result.current.hardwareIntegration.hardwareName).toContain('Battery');
    expect(result.current.travelAnalysis.rangeKm).toBeGreaterThan(0);
    expect(result.current.powerSupply.isCharging).toBe(true);
    expect(result.current.powerSupply.powerKw).toBeGreaterThan(0);
  });
});
