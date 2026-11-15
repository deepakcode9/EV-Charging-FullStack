import { useState, useMemo, useEffect, useDeferredValue } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import StationCard from '@/components/StationCard';
import StationMap from '@/components/StationMap';
import OnlineMapFetchModal from '@/components/OnlineMapFetchModal';
import { DeviceBatteryWidget } from '@/components/DeviceBatteryWidget';
import { UserTutorialGuide, UserTutorialButton } from '@/components/UserTutorial';
import { useStations } from '@/hooks/useStations';
import { useUserBookings } from '@/hooks/useBookings';
import { useUserLocation } from '@/hooks/useUserLocation';
import { getRecommendations } from '@/lib/ai-recommendation';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Slider } from '@/components/ui/slider';
import {
  Search,
  MapPin,
  CalendarCheck,
  CalendarDays,
  Zap,
  Clock,
  ArrowRight,
  Compass,
  Globe,
} from 'lucide-react';
import { format } from 'date-fns';
import type { StationData } from '@/lib/ai-recommendation';

export default function UserDashboard() {
  const { data: stations, isLoading } = useStations();
  const { data: bookings } = useUserBookings();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [speedFilter, setSpeedFilter] = useState('all');
  const [slotsFilter, setSlotsFilter] = useState('all');
  const [vehicleFilter, setVehicleFilter] = useState<'car' | 'two_wheeler' | 'all'>('car');
  const [sortBy, setSortBy] = useState('score');
  const [radius, setRadius] = useState(50);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [fetchModalOpen, setFetchModalOpen] = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem('has_seen_ev_tutorial');
    if (!seen) {
      setTutorialOpen(true);
    }
  }, []);

  // Live user location with watchPosition
  const { latitude: userLat, longitude: userLng, loading: locationLoading, error: locationError } = useUserLocation();

  const recommendations = useMemo(() => {
    if (!stations?.length) return [];
    return getRecommendations(stations as unknown as StationData[], userLat, userLng, vehicleFilter);
  }, [stations, userLat, userLng, vehicleFilter]);

  const recMap = useMemo(() => {
    const m = new Map<string, (typeof recommendations)[0]>();
    recommendations.forEach(r => m.set(r.stationId, r));
    return m;
  }, [recommendations]);

  const filteredStations = useMemo(() => {
    if (!stations) return [];
    let result = stations.filter(st => st.is_active !== false);

    // Vehicle compatibility filter (Defaults to 4-Wheeler Car)
    if (vehicleFilter === 'car') {
      result = result.filter(st => {
        const op = (st.operator || '').toLowerCase();
        const name = (st.name || '').toLowerCase();
        // Ather Grid stations only charge 2-wheelers
        if (op.includes('ather') || name.includes('ather')) return false;
        if (Array.isArray(st.vehicle_classes) && st.vehicle_classes.length > 0 && !st.vehicle_classes.includes('car')) return false;
        return true;
      });
    } else if (vehicleFilter === 'two_wheeler') {
      result = result.filter(st => {
        if (Array.isArray(st.vehicle_classes) && st.vehicle_classes.length > 0 && !st.vehicle_classes.includes('two_wheeler')) return false;
        return true;
      });
    }

    if (deferredSearch) {
      const s = deferredSearch.toLowerCase();
      result = result.filter(st => (st.name || '').toLowerCase().includes(s) || (st.location || '').toLowerCase().includes(s));
    }
    if (speedFilter !== 'all') {
      result = result.filter(st => (st.charging_speed || '').toLowerCase() === speedFilter.toLowerCase());
    }
    if (slotsFilter === 'available') {
      result = result.filter(st => (st.available_slots || 0) > 0);
    }
    // Radius filter
    if (radius < 50) {
      result = result.filter(st => {
        const rec = recMap.get(st.id);
        return rec ? rec.distance <= radius : true;
      });
    }
    if (sortBy === 'score') {
      result.sort((a, b) => (recMap.get(b.id)?.stationScore ?? 0) - (recMap.get(a.id)?.stationScore ?? 0));
    } else if (sortBy === 'distance') {
      result.sort((a, b) => (recMap.get(a.id)?.distance ?? 999) - (recMap.get(b.id)?.distance ?? 999));
    } else if (sortBy === 'price') {
      result.sort((a, b) => (a.price_per_unit || 0) - (b.price_per_unit || 0));
    }
    return result;
  }, [stations, deferredSearch, speedFilter, slotsFilter, sortBy, recMap, radius, vehicleFilter]);

  // Total bookings count
  const totalBookings = bookings?.length ?? 0;

  // Real upcoming bookings: ONLY bookings whose scheduled slot end time is strictly in the future!
  const upcomingBookings = useMemo(() => {
    if (!bookings?.length) return [];
    const nowMs = Date.now();
    return bookings
      .filter((b) => {
        // Exclude cancelled or completed bookings
        if (b.status === 'cancelled' || b.status === 'completed') return false;
        const startMs = new Date(b.booking_time).getTime();
        const durationMin = Number(b.charging_duration || 60);
        const endMs = startMs + durationMin * 60 * 1000;
        // Strictly must be in the future (or active right now within its duration window)
        return Number.isFinite(endMs) && endMs > nowMs;
      })
      .sort((a, b) => new Date(a.booking_time).getTime() - new Date(b.booking_time).getTime());
  }, [bookings]);

  // Active bookings count is strictly the count of upcoming/active bookings
  const activeBookingsCount = upcomingBookings.length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Find and book your nearest EV charging station in real time</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFetchModalOpen(true)}
              className="h-8 text-xs gap-1.5 border-primary/30 text-primary hover:bg-primary/10 font-semibold"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Fetch from Maps</span>
            </Button>
            <UserTutorialButton onClick={() => setTutorialOpen(prev => !prev)} active={tutorialOpen} />
          </div>
        </div>

        {/* Location Status Indicator */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-card/60 border border-border/40 text-sm shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${locationError ? 'bg-amber-400' : 'bg-emerald-400'} opacity-75`}></span>
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${locationError ? 'bg-amber-500' : 'bg-emerald-500'}`}></span>
            </span>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-xs sm:text-sm">
                {locationLoading
                  ? 'Detecting live GPS location...'
                  : locationError
                  ? `Default Location (Delhi) • ${locationError}`
                  : `Live GPS Location: ${userLat.toFixed(4)}°N, ${userLng.toFixed(4)}°E`}
              </span>
              {!locationLoading && !locationError && (
                <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">
                  Active Tracking
                </span>
              )}
            </div>
          </div>
          <span className="text-xs text-muted-foreground hidden md:inline">
            Nearest stations and optimal routes updating in real-time
          </span>
        </div>

        {/* Connected Vehicle Battery Status Banner */}
        <DeviceBatteryWidget />

        {/* Dashboard Metrics (Total Bookings & Active/Upcoming Bookings - No Top Score) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {[
            {
              label: 'Total Stations',
              value: stations?.length ?? 0,
              icon: MapPin,
              color: 'text-primary',
              subtitle: 'Active charging network',
              onClick: () => navigate('/stations'),
            },
            {
              label: 'Available Slots',
              value: stations?.reduce((s, st) => s + (st.available_slots || 0), 0) ?? 0,
              icon: Zap,
              color: 'text-amber-500',
              subtitle: 'Ready to charge now',
              onClick: () => setSlotsFilter('available'),
            },
            {
              label: 'Total Bookings',
              value: totalBookings,
              icon: CalendarDays,
              color: 'text-blue-500',
              subtitle: 'All reservation history',
              onClick: () => navigate('/bookings'),
            },
            {
              label: 'Active Bookings',
              value: activeBookingsCount,
              icon: CalendarCheck,
              color: 'text-emerald-500',
              subtitle: `${upcomingBookings.length} upcoming slot${upcomingBookings.length !== 1 ? 's' : ''}`,
              onClick: () => navigate('/bookings'),
            },
          ].map((s) => (
            <Card
              key={s.label}
              onClick={s.onClick}
              className="ev-surface border border-border/40 shadow-xs rounded-xl min-w-0 cursor-pointer hover:border-primary/50 transition-all hover:shadow-sm"
            >
              <CardContent className="p-3 sm:p-3.5 flex items-center gap-2.5 sm:gap-3 min-w-0">
                <s.icon className={`h-6 w-6 sm:h-7 sm:w-7 shrink-0 ${s.color}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-xl sm:text-2xl font-bold text-foreground truncate">{s.value}</div>
                  <div className="text-[11px] sm:text-xs text-muted-foreground truncate">{s.label}</div>
                  {s.subtitle && (
                    <div className="text-[10px] text-primary/80 truncate mt-0.5">{s.subtitle}</div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Active & Upcoming Bookings Section */}
        {upcomingBookings.length > 0 ? (
          <Card className="ev-surface border border-emerald-500/30 bg-emerald-500/5 shadow-xs rounded-xl overflow-hidden">
            <CardHeader className="p-3.5 pb-2 border-b border-emerald-500/10 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarCheck className="h-4 w-4 text-emerald-500" />
                <CardTitle className="text-sm font-bold text-foreground">
                  Active & Upcoming Bookings ({upcomingBookings.length})
                </CardTitle>
                <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                  Ready for Charging
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/bookings')}
                className="h-7 text-xs text-primary hover:text-primary gap-1 px-2 font-medium"
              >
                Manage All <ArrowRight className="h-3 w-3" />
              </Button>
            </CardHeader>
            <CardContent className="p-3.5 pt-3 space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {upcomingBookings.slice(0, 3).map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-lg bg-card/85 border border-border flex flex-col justify-between gap-2 shadow-2xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1.5">
                        <h4 className="font-bold text-xs text-foreground truncate">
                          {b.stations?.name || b.station_name || 'EV Charging Station'}
                        </h4>
                        <Badge className="text-[10px] ev-gradient border-0 font-medium shrink-0">
                          Upcoming
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5 truncate">
                        <MapPin className="h-3 w-3 text-primary shrink-0" />
                        {b.stations?.location || b.station_location || 'Location details in booking'}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3 text-blue-500" />
                        {(() => {
                          try {
                            const d = new Date(b.booking_time);
                            return isNaN(d.getTime()) ? 'Scheduled Slot' : format(d, 'EEE, MMM d • h:mm a');
                          } catch {
                            return 'Scheduled Slot';
                          }
                        })()}
                      </span>
                      <span className="text-muted-foreground">{b.charging_duration} min</span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate('/live-session')}
                        className="h-6 text-[10px] px-2 ev-gradient text-white border-0 shadow-2xs"
                      >
                        Start Plug ⚡
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              {upcomingBookings.length > 3 && (
                <div className="pt-1 text-center">
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => navigate('/bookings')}
                    className="h-auto p-0 text-xs text-muted-foreground hover:text-primary"
                  >
                    + {upcomingBookings.length - 3} more upcoming bookings. View all in My Bookings ➔
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="p-3.5 rounded-xl border border-border/50 bg-card/40 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground">
              <CalendarCheck className="h-4 w-4 text-primary shrink-0" />
              <span>No active upcoming bookings. All past bookings are completed.</span>
            </div>
            {totalBookings > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/bookings')}
                className="h-7 text-xs font-medium"
              >
                View Booking History ({totalBookings})
              </Button>
            )}
          </div>
        )}

        {/* Interactive Feature Guide (Positioned inline above the map - Zero Overlap!) */}
        {tutorialOpen && (
          <UserTutorialGuide
            onClose={() => {
              setTutorialOpen(false);
              localStorage.setItem('has_seen_ev_tutorial', 'true');
            }}
          />
        )}

        {/* Map */}
        {stations && stations.length > 0 && (
          <StationMap
            stations={filteredStations}
            userLocation={{ latitude: userLat, longitude: userLng }}
          />
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="relative w-full sm:flex-1 sm:min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search stations..." className="pl-9 h-9 text-xs" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={speedFilter} onValueChange={setSpeedFilter}>
            <SelectTrigger className="flex-1 min-w-[120px] sm:flex-initial sm:w-[130px] h-9 text-xs"><SelectValue placeholder="Speed" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Speeds</SelectItem>
              <SelectItem value="standard">Standard</SelectItem>
              <SelectItem value="fast">Fast</SelectItem>
              <SelectItem value="superfast">Superfast</SelectItem>
              <SelectItem value="ultra">Ultra</SelectItem>
            </SelectContent>
          </Select>
          <Select value={slotsFilter} onValueChange={setSlotsFilter}>
            <SelectTrigger className="flex-1 min-w-[120px] sm:flex-initial sm:w-[140px] h-9 text-xs"><SelectValue placeholder="Slots" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stations</SelectItem>
              <SelectItem value="available">Available Only</SelectItem>
            </SelectContent>
          </Select>
          <Select value={vehicleFilter} onValueChange={(v: any) => setVehicleFilter(v)}>
            <SelectTrigger className="flex-1 min-w-[140px] sm:flex-initial sm:w-[160px] h-9 text-xs font-semibold text-primary"><SelectValue placeholder="Vehicle" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="car">🚗 4-Wheeler (Car/SUV)</SelectItem>
              <SelectItem value="two_wheeler">🛵 2-Wheeler (Scooter)</SelectItem>
              <SelectItem value="all">⚡ All Compatible</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="flex-1 min-w-[120px] sm:flex-initial sm:w-[130px] h-9 text-xs"><SelectValue placeholder="Sort" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="score">Best Score</SelectItem>
              <SelectItem value="distance">Nearest</SelectItem>
              <SelectItem value="price">Cheapest</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto min-w-[160px] py-1 px-2.5 rounded-lg bg-card/60 border border-border/40 sm:border-0 sm:bg-transparent">
            <span className="text-xs text-muted-foreground whitespace-nowrap">Within {radius}km</span>
            <Slider value={[radius]} onValueChange={v => setRadius(v[0])} min={5} max={50} step={5} className="w-24" />
          </div>
        </div>

        {/* Stations Grid */}
        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-64 rounded-xl" />)}
          </div>
        ) : filteredStations.length === 0 ? (
          <Card className="ev-surface"><CardContent className="p-12 text-center text-muted-foreground">No stations found. {stations?.length === 0 && 'Ask an admin to add stations.'}</CardContent></Card>
        ) : (
          <>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStations.slice(0, 18).map((station, idx) => (
                <StationCard
                  key={station.id}
                  station={station}
                  recommendation={recMap.get(station.id)}
                  isTop={idx === 0 && sortBy === 'score'}
                />
              ))}
            </div>

            {filteredStations.length > 18 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl border border-primary/20 bg-primary/5 text-xs">
                <span className="text-muted-foreground font-medium">
                  Showing top 18 nearest/recommended of <strong className="text-foreground">{filteredStations.length}</strong> stations.
                </span>
                <Button
                  onClick={() => navigate('/stations')}
                  className="ev-gradient text-xs font-semibold h-8 px-4 shadow-sm"
                >
                  View All {filteredStations.length} Stations in Directory ➔
                </Button>
              </div>
            )}
          </>
        )}
        {/* Online Map Fetcher Modal */}
        <OnlineMapFetchModal open={fetchModalOpen} onOpenChange={setFetchModalOpen} />
      </div>
    </DashboardLayout>
  );
}
