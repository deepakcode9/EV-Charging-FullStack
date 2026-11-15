import { useState, useMemo } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EV_VEHICLES } from '@/data/evVehicles';
import {
  Leaf,
  Fuel,
  Zap,
  TrendingDown,
  TreePine,
  DollarSign,
  Award,
  Sparkles,
  ArrowUpRight,
  ShieldCheck,
  Car,
} from 'lucide-react';

export default function SavingsCalculatorPage() {
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(EV_VEHICLES[0].id);
  const [dailyKm, setDailyKm] = useState<number>(45); // 45 km daily commute
  const [fuelType, setFuelType] = useState<'petrol' | 'diesel'>('petrol');
  const [petrolPrice, setPetrolPrice] = useState<number>(102); // ₹102/L
  const [iceMileage, setIceMileage] = useState<number>(14); // 14 km/L
  const [evTariff, setEvTariff] = useState<number>(14); // ₹14/kWh

  const selectedVehicle = useMemo(() => {
    return EV_VEHICLES.find((v) => v.id === selectedVehicleId) || EV_VEHICLES[0];
  }, [selectedVehicleId]);

  const monthlyKm = dailyKm * 30;
  const annualKm = dailyKm * 365;

  const calculations = useMemo(() => {
    // ICE Fuel cost
    const monthlyFuelLitres = monthlyKm / iceMileage;
    const monthlyIceCost = Math.round(monthlyFuelLitres * petrolPrice);
    const annualIceCost = Math.round((annualKm / iceMileage) * petrolPrice);

    // EV Electricity cost from calibrated vehicle efficiency
    const evKwhPer100Km = selectedVehicle.efficiencyKwhPer100Km || 13.0;
    const monthlyKwh = (monthlyKm * evKwhPer100Km) / 100;
    const monthlyEvCost = Math.round(monthlyKwh * evTariff);
    const annualEvCost = Math.round(((annualKm * evKwhPer100Km) / 100) * evTariff);

    // Savings
    const monthlySavings = Math.max(0, monthlyIceCost - monthlyEvCost);
    const annualSavings = Math.max(0, annualIceCost - annualEvCost);
    const fiveYearSavings = annualSavings * 5;

    // Environmental metrics
    // Petrol car emits approx 143g CO2 per km; EV with Indian grid emits ~70g net or 0 if solar
    const co2SavedKgPerYear = Math.round((annualKm * 0.143) - (annualKm * 0.055));
    const treesEquivalent = Math.round(co2SavedKgPerYear / 21); // 1 mature tree absorbs ~21kg CO2/yr
    const fuelLitresSavedPerYear = Math.round(annualKm / iceMileage);

    return {
      monthlyIceCost,
      monthlyEvCost,
      monthlySavings,
      annualIceCost,
      annualEvCost,
      annualSavings,
      fiveYearSavings,
      co2SavedKgPerYear,
      treesEquivalent,
      fuelLitresSavedPerYear,
      savingsPercent: Math.round((monthlySavings / monthlyIceCost) * 100),
    };
  }, [monthlyKm, annualKm, iceMileage, petrolPrice, evTariff]);

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-1.5">
              <Leaf className="h-3.5 w-3.5" /> Eco-Impact & Financial ROI
            </div>
            <h1 className="text-3xl font-display font-bold text-foreground">Fuel Savings & Carbon Offset</h1>
            <p className="text-sm text-muted-foreground">
              Calculate your exact financial savings and environmental CO2 emissions avoided by driving an EV.
            </p>
          </div>
        </div>

        {/* Hero Annual Savings Banner */}
        <Card className="border border-emerald-500/30 bg-gradient-to-r from-emerald-500/15 via-primary/10 to-transparent shadow-xl overflow-hidden">
          <CardContent className="p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2">
                <Badge className="bg-emerald-500 text-white hover:bg-emerald-600 text-xs gap-1 font-bold">
                  <Sparkles className="h-3 w-3" /> Save {calculations.savingsPercent}% on Running Costs
                </Badge>
                <div className="text-4xl sm:text-5xl font-display font-black text-foreground">
                  ₹{calculations.annualSavings.toLocaleString('en-IN')}{' '}
                  <span className="text-xl font-normal text-muted-foreground">/ Year</span>
                </div>
                <p className="text-xs text-muted-foreground max-w-md">
                  By commuting {dailyKm} km/day in an EV instead of a {fuelType} car, you save over{' '}
                  <strong className="text-foreground">₹{calculations.fiveYearSavings.toLocaleString('en-IN')}</strong> every 5 years!
                </p>
              </div>

              {/* Environmental Trophy Badges */}
              <div className="grid grid-cols-2 gap-3 shrink-0">
                <div className="p-3.5 rounded-2xl bg-card border border-border text-center shadow-sm">
                  <div className="flex items-center justify-center gap-1 text-emerald-500 mb-1">
                    <TreePine className="h-5 w-5" />
                  </div>
                  <div className="text-2xl font-display font-bold text-foreground">
                    {calculations.treesEquivalent}
                  </div>
                  <div className="text-[11px] text-muted-foreground">Trees Planted Eq.</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-card border border-border text-center shadow-sm">
                  <div className="flex items-center justify-center gap-1 text-primary mb-1">
                    <Leaf className="h-5 w-5" />
                  </div>
                  <div className="text-2xl font-display font-bold text-foreground">
                    {calculations.co2SavedKgPerYear} <span className="text-xs font-normal">kg</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground">CO₂ Offset / Year</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Input Sliders & Comparative Breakdown Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls Column (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <Card className="ev-surface border-border shadow-md">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-display flex items-center gap-2">
                  <Fuel className="h-4 w-4 text-primary" /> Commute & Cost Parameters
                </CardTitle>
                <CardDescription>Adjust your daily driving habits and fuel prices</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* EV Vehicle Selection */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <Label className="font-semibold flex items-center gap-1">
                      <Car className="h-3.5 w-3.5 text-primary" /> Select Your EV Model
                    </Label>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {selectedVehicle.batteryCapacityKwh} kWh • {selectedVehicle.realRangeKm} km
                    </span>
                  </div>
                  <Select value={selectedVehicleId} onValueChange={setSelectedVehicleId}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Select EV model" />
                    </SelectTrigger>
                    <SelectContent>
                      {EV_VEHICLES.map((v) => (
                        <SelectItem key={v.id} value={v.id} className="text-xs">
                          {v.brand} {v.model} ({v.batteryCapacityKwh} kWh • {v.realRangeKm} km)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex justify-between text-[10px] text-muted-foreground px-0.5">
                    <span>Efficiency: <strong>{selectedVehicle.efficiencyKwhPer100Km} kWh/100km</strong></span>
                    <span>Max DC: <strong>{selectedVehicle.maxDcChargeKw} kW</strong></span>
                  </div>
                </div>

                {/* Daily Distance Slider */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <Label className="font-semibold">Daily Driving Distance</Label>
                    <span className="font-mono font-bold text-sm text-primary">{dailyKm} km / day</span>
                  </div>
                  <Slider
                    value={[dailyKm]}
                    onValueChange={(val) => setDailyKm(val[0])}
                    min={10}
                    max={200}
                    step={5}
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>10 km</span>
                    <span>Monthly: ~{monthlyKm} km</span>
                    <span>200 km</span>
                  </div>
                </div>

                {/* Comparison Fuel Type */}
                <div className="space-y-1.5 pt-2 border-t border-border">
                  <Label className="text-xs font-semibold">Comparing Against</Label>
                  <Select value={fuelType} onValueChange={(v) => setFuelType(v as 'petrol' | 'diesel')}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Fuel Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="petrol">Petrol (₹102 / Litre)</SelectItem>
                      <SelectItem value="diesel">Diesel (₹90 / Litre)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Fuel Mileage Slider */}
                <div className="space-y-2 pt-2 border-t border-border">
                  <div className="flex justify-between items-center text-xs">
                    <Label className="font-semibold">ICE Fuel Mileage (km/L)</Label>
                    <span className="font-mono font-bold text-sm text-foreground">{iceMileage} km/L</span>
                  </div>
                  <Slider
                    value={[iceMileage]}
                    onValueChange={(val) => setIceMileage(val[0])}
                    min={8}
                    max={25}
                    step={1}
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>8 (SUV)</span>
                    <span>14 (Avg Sedan)</span>
                    <span>25 (Hybrid)</span>
                  </div>
                </div>

                {/* EV Charging Tariff */}
                <div className="space-y-2 pt-2 border-t border-border">
                  <div className="flex justify-between items-center text-xs">
                    <Label className="font-semibold">EV Charging Cost (₹/kWh)</Label>
                    <span className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400">
                      ₹{evTariff} / unit
                    </span>
                  </div>
                  <Slider
                    value={[evTariff]}
                    onValueChange={(val) => setEvTariff(val[0])}
                    min={7}
                    max={25}
                    step={1}
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>₹7 (Home Solar)</span>
                    <span>₹14 (Public Fast DC)</span>
                    <span>₹25 (Peak Tariff)</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Breakdown Column (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Monthly Cost Comparison Visual Card */}
            <Card className="ev-surface border-border shadow-md">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-display flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-primary" /> Monthly Cost Comparison
                </CardTitle>
                <CardDescription>Estimated expenditure for {monthlyKm} km monthly travel</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Petrol / Diesel Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <Fuel className="h-3.5 w-3.5 text-red-500" /> {fuelType.toUpperCase()} CAR
                    </span>
                    <span className="font-mono font-bold text-sm text-red-500">
                      ₹{calculations.monthlyIceCost.toLocaleString('en-IN')} / mo
                    </span>
                  </div>
                  <div className="h-4 rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-red-500/80 rounded-full w-full" />
                  </div>
                </div>

                {/* EV Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <Zap className="h-3.5 w-3.5 text-primary" /> ELECTRIC VEHICLE (EV)
                    </span>
                    <span className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400">
                      ₹{calculations.monthlyEvCost.toLocaleString('en-IN')} / mo
                    </span>
                  </div>
                  <div className="h-4 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(
                          10,
                          Math.min(100, (calculations.monthlyEvCost / calculations.monthlyIceCost) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Net Monthly Pocket Savings */}
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-emerald-800 dark:text-emerald-300 font-semibold uppercase tracking-wider">
                      Net Monthly In-Pocket Savings
                    </div>
                    <div className="text-3xl font-display font-black text-emerald-600 dark:text-emerald-400">
                      ₹{calculations.monthlySavings.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <Badge className="bg-emerald-500 text-white text-xs font-bold px-3 py-1">
                    Save ₹{(calculations.monthlySavings / 30).toFixed(0)} / Day
                  </Badge>
                </div>

                {/* Multi-Year Cumulative Projections */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 text-center text-xs">
                  <div className="p-3 rounded-xl bg-muted/40 border border-border">
                    <div className="text-[10px] text-muted-foreground">In 1 Year</div>
                    <div className="text-base font-display font-bold text-foreground">
                      ₹{calculations.annualSavings.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-muted/40 border border-border">
                    <div className="text-[10px] text-muted-foreground">In 3 Years</div>
                    <div className="text-base font-display font-bold text-foreground">
                      ₹{(calculations.annualSavings * 3).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-primary/10 border border-primary/20">
                    <div className="text-[10px] text-primary font-bold">In 5 Years</div>
                    <div className="text-base font-display font-black text-primary">
                      ₹{calculations.fiveYearSavings.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Ecological Impact Card */}
            <Card className="ev-surface border-border shadow-md">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Leaf className="h-4 w-4 text-emerald-500" /> Clean Air & Environmental Contribution
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center text-xs py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Crude Petrol Saved</span>
                  <span className="font-mono font-bold text-foreground">
                    {calculations.fuelLitresSavedPerYear} Litres / Year
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs py-1 border-b border-border/50">
                  <span className="text-muted-foreground">CO₂ Tailpipe Emissions Prevented</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {calculations.co2SavedKgPerYear} kg CO₂ / Year
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs py-1">
                  <span className="text-muted-foreground">Green Milestone</span>
                  <span className="text-xs font-semibold text-primary flex items-center gap-1">
                    <Award className="h-3.5 w-3.5" /> Eco-Warrior Champion Level 3
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
