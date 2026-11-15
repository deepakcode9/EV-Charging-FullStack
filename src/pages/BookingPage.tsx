import { useState, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import StationMap, { haversineDistance } from '@/components/StationMap';
import { useStation } from '@/hooks/useStations';
import { useCreateBooking } from '@/hooks/useBookings';
import { useUserLocation } from '@/hooks/useUserLocation';
import { useAuth } from '@/contexts/AuthContext';
import { scoreStation } from '@/lib/ai-recommendation';
import type { StationData } from '@/lib/ai-recommendation';
import { AiScoreInfoButton } from '@/components/AiScoreExplainerModal';
import { getStationFeatureMeta } from '@/lib/stationFeatures';
import AestheticLoader from '@/components/AestheticLoader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  ArrowLeft,
  CalendarCheck,
  Zap,
  DollarSign,
  Clock,
  MapPin,
  Navigation,
  Compass,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Car,
  Bike,
  Info,
  Check
} from 'lucide-react';
import { toast } from 'sonner';

export default function BookingPage() {
  const { stationId } = useParams<{ stationId: string }>();
  const [searchParams] = useSearchParams();
  const initialBay = parseInt(searchParams.get('bay') || '1', 10);

  const { data: station, isLoading } = useStation(stationId!);
  const createBooking = useCreateBooking();
  const { user } = useAuth();
  const navigate = useNavigate();

  // User live location
  const { latitude: userLat, longitude: userLng } = useUserLocation();

  // Form states
  const todayStr = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(todayStr);
  const [time, setTime] = useState(() => {
    const d = new Date(Date.now() + 15 * 60000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [duration, setDuration] = useState('60');
  const [selectedBay, setSelectedBay] = useState<number>(initialBay);
  const [vehicleType, setVehicleType] = useState<'car' | 'two_wheeler'>('car');

  // Guest driver checkout info when not logged in
  const [guestName, setGuestName] = useState('');
  const [guestContact, setGuestContact] = useState('');

  // Dynamic ETA & Distance calculation
  const distanceKm = useMemo(() => {
    if (!station) return 5.0;
    return haversineDistance(userLat, userLng, station.latitude, station.longitude);
  }, [userLat, userLng, station]);

  const etaMinutes = useMemo(() => {
    return Math.max(5, Math.round(distanceKm * 2.2));
  }, [distanceKm]);

  const arrivalTime = useMemo(() => {
    const d = new Date(Date.now() + etaMinutes * 60000);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, [etaMinutes]);

  const aiScore = useMemo(() => {
    if (!station) return 85;
    return scoreStation(station as unknown as StationData, userLat, userLng);
  }, [station, userLat, userLng]);

  // Pricing & Energy Estimates
  const kwSpeed = station?.charging_speed === 'ultra' ? 120 : station?.charging_speed === 'superfast' ? 60 : 30;
  const estimatedKwh = Math.round((kwSpeed * (parseInt(duration, 10) / 60)) * 0.75);
  const estCost = Math.round((station?.price_per_unit ?? 14) * estimatedKwh);

  // Authentic station connectors and vehicle compatibility
  const featureMeta = useMemo(() => {
    if (!station) return null;
    return getStationFeatureMeta(station);
  }, [station]);

  // Generate hardware bays based on actual station chargers & connectors
  const bays = useMemo(() => {
    if (!station || !featureMeta) return [];
    const connectors = featureMeta.connectors.length > 0
      ? featureMeta.connectors
      : [`CCS-2 DC Fast (${station.max_power_kw || 60}kW)`];

    return Array.from({ length: Math.max(1, station.total_slots) }, (_, i) => {
      const isAvail = i < station.available_slots;
      const plug = connectors[i % connectors.length];
      const isPlugCarCompatible = plug.includes('CCS') || plug.includes('Type-2') || plug.includes('Type 2') || plug.includes('Bharat DC') || plug.includes('CHAdeMO');
      const isPlug2WCompatible = plug.includes('LEV') || plug.includes('Bharat AC') || plug.includes('16A') || plug.includes('Type-2');

      return {
        bayNumber: i + 1,
        isAvailable: isAvail,
        plugType: plug,
        power: `${station.max_power_kw || 60} kW`,
        isCarCompatible: isPlugCarCompatible,
        isTwoWheelerOnly: !isPlugCarCompatible && isPlug2WCompatible,
      };
    });
  }, [station, featureMeta]);

  if (isLoading) {
    return (
      <DashboardLayout>
        <AestheticLoader message="Opening Slot Reservation Hub..." subMessage="Fetching high-resolution satellite map & live bay occupancy" />
      </DashboardLayout>
    );
  }

  if (!station) {
    return (
      <DashboardLayout>
        <div className="p-8 text-center space-y-4">
          <p className="text-muted-foreground">Station not found.</p>
          <Button variant="outline" onClick={() => navigate('/dashboard')}>Back to Dashboard</Button>
        </div>
      </DashboardLayout>
    );
  }

  const setQuickTime = (minutesFromNow: number) => {
    // Graceful future timestamp: at least 2 minutes ahead so clock skew never rejects the booking
    const effectiveMins = Math.max(2, minutesFromNow);
    const target = new Date(Date.now() + effectiveMins * 60000);
    setDate(target.toISOString().split('T')[0]);
    setTime(`${String(target.getHours()).padStart(2, '0')}:${String(target.getMinutes()).padStart(2, '0')}`);
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !time) {
      toast.error('Please select booking date and time');
      return;
    }

    const scheduledDate = new Date(`${date}T${time}:00`);
    const validTimestamp = Number.isFinite(scheduledDate.getTime())
      ? scheduledDate.toISOString()
      : new Date(Date.now() + 2 * 60000).toISOString();

    const selectedBayObj = bays.find(b => b.bayNumber === selectedBay) || bays[0];

    // Contact info resolution (logged-in user or guest)
    const resolvedName = user?.full_name || guestName.trim() || 'EV Driver';
    const resolvedEmail = user?.email || (guestContact.includes('@') ? guestContact.trim() : 'driver@evconnect.in');
    const resolvedUserId = user?.id || `driver-guest-${Date.now().toString(36)}`;

    try {
      const result: any = await createBooking.mutateAsync({
        user_id: resolvedUserId,
        user_name: resolvedName,
        user_email: resolvedEmail,
        station_id: station.id,
        booking_time: validTimestamp,
        charging_duration: parseInt(duration, 10),
        bay_number: selectedBay,
        plug_type: selectedBayObj?.plugType || 'CCS-2 DC Fast',
        vehicle_type: vehicleType
      });

      toast.success('Charging slot confirmed! Reservation details dispatched.');
      navigate('/booking-confirmation', {
        state: { booking: result, station, previewUrl: result?.previewUrl }
      });
    } catch (err: any) {
      toast.error(err.message || 'Booking failed. Please select another slot or time.');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Top Header Navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border/60 pb-4">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => navigate(-1)} className="h-9 gap-1.5 rounded-full">
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
                  {station.name}
                </h1>
                <Badge variant="outline" className="capitalize text-xs font-semibold">
                  {station.charging_speed} Speed
                </Badge>
                {featureMeta && (
                  <Badge variant="secondary" className={`text-xs font-semibold ${
                    featureMeta.isCarFastCharge
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                      : featureMeta.isTwoWheelerOnly
                      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20'
                      : 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20'
                  }`}>
                    {featureMeta.vehicleBadgeText}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5">
                <MapPin className="h-3.5 w-3.5 text-primary" /> {station.location}
              </p>
            </div>
          </div>

          {/* AI Score Badge with Explainability Info Button */}
          <div className="flex items-center gap-3 self-end sm:self-auto bg-card border border-border/80 p-2 px-3.5 rounded-2xl shadow-sm">
            <div className="text-right">
              <div className="flex items-center gap-1.5">
                <span className="text-2xl font-display font-black text-primary leading-none">{aiScore}</span>
                <span className="text-xs text-muted-foreground font-medium">/99</span>
              </div>
              <AiScoreInfoButton score={aiScore} station={station} className="mt-0.5" />
            </div>
          </div>
        </div>

        {/* 2-Column Responsive Layout */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Map, ETA Navigation & Universal Plug Compatibility Guide (7 Cols) */}
          <div className="lg:col-span-7 space-y-4">
            {/* ETA & Transit Dashboard Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-primary/10 to-transparent border border-emerald-500/25 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                  </span>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Live Transit ETA:
                    </span>
                    <div className="text-2xl font-display font-black text-foreground">
                      {etaMinutes} Mins <span className="text-sm font-normal text-muted-foreground">({distanceKm.toFixed(1)} km)</span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xs text-muted-foreground">Arrive by Approx:</div>
                  <div className="text-base font-mono font-bold text-foreground">{arrivalTime}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between pt-2 border-t border-border/50 gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Navigation className="h-3.5 w-3.5 text-primary" />
                  <span>Traffic: <strong className="text-emerald-600 dark:text-emerald-400">Smooth Route Available</strong></span>
                </div>

                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${station.latitude},${station.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline font-semibold"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open Google Navigation App ↗
                </a>
              </div>
            </div>

            {/* Interactive Route Map */}
            <div className="rounded-2xl overflow-hidden border border-border shadow-md">
              <div className="p-2.5 bg-muted/40 border-b border-border/60 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 text-primary" />
                  Station Location (Google Map)
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Click pins or toggle satellite view
                </span>
              </div>

              <StationMap
                stations={[station]}
                center={[station.latitude, station.longitude]}
                userLocation={{ latitude: userLat, longitude: userLng }}
                selectedStationId={station.id}
              />
            </div>

            {/* Universal EV Plug Compatibility Guide (2-Wheelers & 4-Wheelers) */}
            <Card className="ev-surface border-border/80 shadow-sm">
              <CardHeader className="pb-3 border-b border-border/40">
                <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                  <Zap className="h-4 w-4 text-primary" />
                  Universal Plug Guide: 2-Wheeler & 4-Wheeler Compatibility
                </CardTitle>
                <CardDescription className="text-xs">
                  Understanding Indian EV plug standards ensures you reserve a bay compatible with your vehicle.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-3.5 space-y-3 text-xs">
                {/* 4-Wheelers Category */}
                <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-foreground">
                    <Car className="h-4 w-4 text-emerald-500" />
                    <span>4-Wheeler (Electric Cars & SUVs) Compatible Plugs</span>
                  </div>
                  <div className="space-y-1 text-muted-foreground pl-5 text-[11px]">
                    <p>
                      <strong className="text-foreground">⚡ CCS-2 (Combined Charging System Type 2 / DC Fast):</strong> Universal Indian standard for rapid DC fast charging (30kW – 350kW). Compatible with <span className="text-foreground font-semibold">100% of Indian EV cars</span> (Tata Nexon EV, Punch EV, Curvv, MG ZS EV, Windsor, Mahindra XUV400, BE 6e, Hyundai Ioniq 5, BYD Atto 3, Kia EV6, etc.).
                    </p>
                    <p>
                      <strong className="text-foreground">🔌 Type-2 AC (IEC 62196-2 / Mennekes):</strong> Standard destination AC charging (7.4kW – 22kW) for all 4-wheeler EVs during multi-hour parking.
                    </p>
                    <p>
                      <strong className="text-foreground">⚡ Bharat DC-001 (GB/T 15kW):</strong> 200V DC fast plug for commercial fleet cars (Tata Tigor EV Fleet, Mahindra e-Verito).
                    </p>
                  </div>
                </div>

                {/* 2-Wheelers Category */}
                <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-foreground">
                    <Bike className="h-4 w-4 text-blue-500" />
                    <span>2-Wheeler (Electric Scooters & Bikes) Compatible Plugs</span>
                  </div>
                  <div className="space-y-1 text-muted-foreground pl-5 text-[11px]">
                    <p>
                      <strong className="text-foreground">⚡ LEV DC Fast (IS-17017-2-6 / Ather Fast Grid):</strong> Standard DC fast plug designed specifically for electric 2-wheelers (<span className="text-foreground font-semibold">Ather 450X, Rizta, Vida V1</span>). <span className="text-destructive font-medium">Cannot plug into 4-wheeler cars.</span>
                    </p>
                    <p>
                      <strong className="text-foreground">🔌 Bharat AC-001 (16A 3-Pin Industrial Socket):</strong> Universally charges <span className="text-foreground font-semibold">ALL 2-wheelers in India</span> (Ola S1 Pro, Ather, TVS iQube, Bajaj Chetak, Revolt, Ultraviolette) using their portable power adapter.
                    </p>
                    <p>
                      <strong className="text-foreground">🔌 16A Domestic Home Socket:</strong> Standard 230V AC socket for home or overnight portable charging cables.
                    </p>
                  </div>
                </div>

                {/* Dual-Compatible Category */}
                <div className="p-2.5 rounded-lg bg-primary/5 border border-primary/20 text-[11px] text-primary flex items-start gap-2">
                  <Info className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Dual Compatibility:</strong> Type-2 AC natively charges all electric cars and supports high-performance electric motorcycles (Ultraviolette F77, BMW CE 04). Bharat AC-001 / 16A sockets charge all 2-wheelers and can provide emergency slow trickle charging to cars.
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* RIGHT COLUMN: Slot Booking Panel (5 Cols) */}
          <div className="lg:col-span-5 space-y-5">
            <Card className="ev-surface border-border/80 shadow-lg">
              <CardHeader className="pb-3 border-b border-border/50">
                <CardTitle className="text-lg font-display flex items-center gap-2">
                  <CalendarCheck className="h-5 w-5 text-primary" />
                  Reserve Charging Slot
                </CardTitle>
                <CardDescription className="text-xs">
                  {station.available_slots} of {station.total_slots} bays vacant right now
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-4 space-y-4">
                {/* Vehicle Type Selection Toggle */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-foreground">Select Your Vehicle Type</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setVehicleType('car')}
                      className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                        vehicleType === 'car'
                          ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary'
                          : 'border-border/70 bg-card hover:bg-muted/40 text-muted-foreground'
                      }`}
                    >
                      <Car className="h-4 w-4" />
                      <span>4-Wheeler (Car / SUV)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setVehicleType('two_wheeler')}
                      className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                        vehicleType === 'two_wheeler'
                          ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary'
                          : 'border-border/70 bg-card hover:bg-muted/40 text-muted-foreground'
                      }`}
                    >
                      <Bike className="h-4 w-4" />
                      <span>2-Wheeler (Scooter / Bike)</span>
                    </button>
                  </div>
                </div>

                {/* Compatibility Warning / Guidance Banner */}
                {featureMeta && (
                  <div>
                    {vehicleType === 'car' && featureMeta.isTwoWheelerOnly ? (
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                        <div>
                          <span className="font-bold">⚠️ Incompatibility Notice for Cars: </span>
                          This station is equipped with LEV 2-wheeler sockets only. 4-wheeler electric cars (Tata Nexon, Punch, MG ZS, BYD, etc.) require a CCS-2 DC Fast or Type-2 AC plug and cannot charge here.
                        </div>
                      </div>
                    ) : vehicleType === 'car' && featureMeta.isCarFastCharge ? (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-500" />
                        <div>
                          <span className="font-bold">⚡ 4-Wheeler Car Ready (DC Fast): </span>
                          Equipped with genuine {featureMeta.connectors.join(', ')}. Rapid charging compatible with all electric cars & SUVs.
                        </div>
                      </div>
                    ) : vehicleType === 'two_wheeler' ? (
                      <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-800 dark:text-blue-300 text-xs flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-blue-500" />
                        <div>
                          <span className="font-bold">🛵 2-Wheeler Ready: </span>
                          Compatible with LEV sockets and standard portable charging adapters for all Indian electric 2-wheelers.
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-muted/60 border border-border text-muted-foreground text-xs flex items-start gap-2">
                        <Info className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                        <div>
                          <span className="font-bold">Installed Plugs: </span>
                          {featureMeta.connectors.join(', ')} ({station.max_power_kw || 22} kW max output).
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Visual Charging Bay Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-foreground">Select Charging Bay</Label>
                    <span className="text-[11px] text-muted-foreground font-mono">
                      Bay #{selectedBay} Selected
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {bays.map(b => (
                      <button
                        key={b.bayNumber}
                        type="button"
                        disabled={!b.isAvailable}
                        onClick={() => setSelectedBay(b.bayNumber)}
                        className={`p-2.5 rounded-xl border text-left transition-all relative ${
                          selectedBay === b.bayNumber
                            ? 'border-primary bg-primary/10 shadow-sm ring-1 ring-primary'
                            : b.isAvailable
                            ? 'border-border/80 bg-card hover:bg-muted/40'
                            : 'border-border/30 bg-muted/20 opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-foreground">Bay {b.bayNumber}</span>
                          <span
                            className={`h-2 w-2 rounded-full ${
                              b.isAvailable ? 'bg-emerald-500' : 'bg-destructive'
                            }`}
                          />
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate mt-1">
                          {b.plugType}
                        </div>
                        <div className="text-[10px] font-semibold text-primary">
                          {b.power}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Time Slots Shortcuts */}
                <div className="space-y-2 pt-1">
                  <Label className="text-xs font-semibold text-foreground">Quick Time Selection</Label>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setQuickTime(2)}
                      className="h-7 text-xs rounded-full px-2.5"
                    >
                      Now (Immediate)
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setQuickTime(30)}
                      className="h-7 text-xs rounded-full px-2.5"
                    >
                      +30 Mins
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setQuickTime(60)}
                      className="h-7 text-xs rounded-full px-2.5"
                    >
                      +1 Hour
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setQuickTime(120)}
                      className="h-7 text-xs rounded-full px-2.5"
                    >
                      +2 Hours
                    </Button>
                  </div>
                </div>

                {/* Booking Form */}
                <form onSubmit={handleBook} className="space-y-4 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="date" className="text-xs font-semibold">Date</Label>
                      <Input
                        id="date"
                        type="date"
                        value={date}
                        min={todayStr}
                        onChange={e => setDate(e.target.value)}
                        className="h-9 text-xs"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="time" className="text-xs font-semibold">Start Time</Label>
                      <Input
                        id="time"
                        type="time"
                        value={time}
                        onChange={e => setTime(e.target.value)}
                        className="h-9 text-xs font-mono"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Charging Duration</Label>
                    <Select value={duration} onValueChange={setDuration}>
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue placeholder="Select duration" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="30">30 Minutes (Quick Top-up ~25 kWh)</SelectItem>
                        <SelectItem value="60">60 Minutes (Standard Charge ~50 kWh)</SelectItem>
                        <SelectItem value="90">90 Minutes (Deep Charge ~75 kWh)</SelectItem>
                        <SelectItem value="120">120 Minutes (Full Battery Replenish)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Driver Identification (Logged-in profile or Instant Guest checkout) */}
                  {user ? (
                    <div className="p-2.5 rounded-xl bg-primary/5 border border-primary/20 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 text-foreground">
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        <span>
                          Driver: <strong>{user.full_name || user.email}</strong>
                        </span>
                      </div>
                      <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/30">
                        Verified
                      </Badge>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-muted/40 border border-border/80 space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-semibold text-foreground">Driver Information (Guest Checkout)</Label>
                        <Link to="/login" className="text-[11px] text-primary hover:underline">
                          Or Sign In ➔
                        </Link>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <Input
                          placeholder="Your Name (e.g. Rahul)"
                          value={guestName}
                          onChange={e => setGuestName(e.target.value)}
                          className="h-8 text-xs"
                          required
                        />
                        <Input
                          placeholder="Mobile or Email"
                          value={guestContact}
                          onChange={e => setGuestContact(e.target.value)}
                          className="h-8 text-xs"
                          required
                        />
                      </div>
                    </div>
                  )}

                  {/* Cost & Summary Breakdown */}
                  <div className="p-3.5 rounded-xl bg-muted/50 border border-border/80 space-y-2 text-xs">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Rate Tariff:</span>
                      <span className="font-semibold text-foreground">₹{station.price_per_unit} / kWh</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Estimated Energy:</span>
                      <span className="font-semibold text-foreground">~{estimatedKwh} kWh</span>
                    </div>
                    <div className="flex justify-between items-center pt-2 border-t border-border/60 text-sm">
                      <span className="font-bold text-foreground">Estimated Total:</span>
                      <span className="text-xl font-display font-black text-primary">₹{estCost}</span>
                    </div>
                  </div>

                  {/* Confirm Booking Button */}
                  <Button
                    type="submit"
                    size="lg"
                    className="w-full ev-gradient ev-glow font-bold text-sm h-11"
                    disabled={createBooking.isPending}
                  >
                    {createBooking.isPending ? (
                      <span className="flex items-center gap-2">
                        <Zap className="h-4 w-4 animate-spin" /> Reserving Charging Slot...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4" /> Confirm & Book Charging Slot
                      </span>
                    )}
                  </Button>
                </form>

                <p className="text-[11px] text-center text-muted-foreground">
                  ⚡ Confirmation email and digital reservation ticket are generated upon booking.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
