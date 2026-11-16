import { useState, useMemo, useEffect, useDeferredValue } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import StationCard from '@/components/StationCard';
import StationMap from '@/components/StationMap';
import OnlineMapFetchModal from '@/components/OnlineMapFetchModal';
import { UserTutorialGuide, UserTutorialButton } from '@/components/UserTutorial';
import { useStations } from '@/hooks/useStations';
import { useUserLocation } from '@/hooks/useUserLocation';
import { getRecommendations } from '@/lib/ai-recommendation';
import { getStationFeatureMeta } from '@/lib/stationFeatures';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Search,
  Filter,
  ArrowUpDown,
  X,
  Zap,
  Sparkles,
  SlidersHorizontal,
  Coffee,
  Wifi,
  Navigation,
  Globe,
} from 'lucide-react';
import type { StationData } from '@/lib/ai-recommendation';

export default function StationsPage() {
  const { data: stations, isLoading } = useStations();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [filterType, setFilterType] = useState<string>('all');
  const [selectedState, setSelectedState] = useState<string>('all');
  const [selectedOperator, setSelectedOperator] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('recommended');
  const [showTutorial, setShowTutorial] = useState(false);
  const [openFetchModal, setOpenFetchModal] = useState(false);

  // Live user location with watchPosition
  const { latitude: userLat, longitude: userLng } = useUserLocation();

  const statesList = useMemo(() => {
    if (!stations) return [];
    const set = new Set<string>();
    stations.forEach(s => {
      if (s.state) set.add(s.state);
      else if (s.state_code) set.add(s.state_code);
    });
    return Array.from(set).filter(Boolean).sort();
  }, [stations]);

  const operatorsList = useMemo(() => {
    if (!stations) return [];
    const set = new Set<string>();
    stations.forEach(s => {
      if (s.operator) set.add(s.operator);
    });
    return Array.from(set).filter(Boolean).sort();
  }, [stations]);

  const recommendations = useMemo(() => {
    if (!stations?.length) return [];
    return getRecommendations(stations as unknown as StationData[], userLat, userLng);
  }, [stations, userLat, userLng]);

  const recMap = useMemo(() => {
    const m = new Map<string, (typeof recommendations)[0]>();
    recommendations.forEach(r => m.set(r.stationId, r));
    return m;
  }, [recommendations]);

  const filtered = useMemo(() => {
    if (!stations) return [];
    let result = stations.filter(st => st.is_active !== false);

    // Search filter
    if (deferredSearch.trim()) {
      const s = deferredSearch.toLowerCase();
      result = result.filter(
        st =>
          st.name.toLowerCase().includes(s) ||
          st.location.toLowerCase().includes(s) ||
          (st.operator && st.operator.toLowerCase().includes(s)) ||
          (st.city && st.city.toLowerCase().includes(s)) ||
          (st.state && st.state.toLowerCase().includes(s))
      );
    }

    // State filter
    if (selectedState !== 'all') {
      const st = selectedState.toLowerCase();
      result = result.filter(
        s =>
          (s.state_code || '').toLowerCase() === st ||
          (s.state || '').toLowerCase() === st ||
          (s.location || '').toLowerCase().includes(st)
      );
    }

    // Operator filter
    if (selectedOperator !== 'all') {
      const op = selectedOperator.toLowerCase();
      result = result.filter(
        s =>
          (s.operator || '').toLowerCase() === op ||
          s.name.toLowerCase().includes(op)
      );
    }

    // Category / Attribute Filter
    if (filterType === 'available') {
      result = result.filter(st => st.available_slots > 0);
    } else if (filterType === 'car') {
      result = result.filter(st => {
        const op = (st.operator || '').toLowerCase();
        const name = (st.name || '').toLowerCase();
        if (op.includes('ather') || name.includes('ather')) return false;
        return Array.isArray(st.vehicle_classes) ? st.vehicle_classes.includes('car') : true;
      });
    } else if (filterType === '2w') {
      result = result.filter(st =>
        Array.isArray(st.vehicle_classes)
          ? (st.vehicle_classes.includes('two_wheeler') || st.vehicle_classes.includes('two_three_wheeler'))
          : true
      );
    } else if (filterType === 'ultra') {
      result = result.filter(st => {
        const sp = (st.charging_speed || '').toLowerCase();
        return sp === 'ultra' || sp.includes('120') || sp.includes('150') || (st.max_power_kw && st.max_power_kw >= 100);
      });
    } else if (filterType === 'fast') {
      result = result.filter(st => {
        const sp = (st.charging_speed || '').toLowerCase();
        return sp === 'ultra' || sp === 'superfast' || sp === 'fast' || (st.max_power_kw && st.max_power_kw >= 30);
      });
    } else if (filterType === 'ccs2') {
      result = result.filter(st => {
        if (Array.isArray(st.standards) && st.standards.includes('CCS2')) return true;
        const meta = getStationFeatureMeta(st);
        return meta.connectors.some(c => c.includes('CCS-2'));
      });
    } else if (filterType === 'type2') {
      result = result.filter(st => {
        if (Array.isArray(st.standards) && (st.standards.includes('TYPE2_AC') || st.standards.includes('Type-II AC') || st.standards.includes('Type II'))) return true;
        const meta = getStationFeatureMeta(st);
        return meta.connectors.some(c => c.includes('Type-2') || c.includes('Type 2') || c.includes('Type-II'));
      });
    } else if (filterType === 'cafe') {
      result = result.filter(st => {
        const meta = getStationFeatureMeta(st);
        return meta.amenities.some(a => a.id === 'cafe');
      });
    } else if (filterType === 'wifi') {
      result = result.filter(st => {
        const meta = getStationFeatureMeta(st);
        return meta.amenities.some(a => a.id === 'wifi');
      });
    }

    // Sorting
    return [...result].sort((a, b) => {
      const recA = recMap.get(a.id);
      const recB = recMap.get(b.id);

      if (sortBy === 'distance') {
        return (recA?.distance ?? 99) - (recB?.distance ?? 99);
      }
      if (sortBy === 'price') {
        return a.price_per_unit - b.price_per_unit;
      }
      if (sortBy === 'wait') {
        return (recA?.predictedWaitingTime ?? a.waiting_time) - (recB?.predictedWaitingTime ?? b.waiting_time);
      }
      // Default: AI Recommendation Score
      return (recB?.stationScore ?? 0) - (recA?.stationScore ?? 0);
    });
  }, [stations, deferredSearch, filterType, selectedState, selectedOperator, sortBy, recMap]);

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 24;

  useEffect(() => {
    setCurrentPage(1);
  }, [search, filterType, selectedState, selectedOperator, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginatedStations = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(start, start + ITEMS_PER_PAGE);
  }, [filtered, currentPage]);

  const activeFiltersCount = (filterType !== 'all' ? 1 : 0) + (search ? 1 : 0);

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary mb-1.5">
              <Sparkles className="h-3.5 w-3.5" /> High-Availability Fast Charger Network
            </div>
            <h1 className="text-3xl font-display font-bold">EV Charging Stations</h1>
            <p className="text-muted-foreground text-sm">
              Live occupancy, connector compatibility, and predictive wait-time analytics.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <UserTutorialButton onClick={() => setShowTutorial(prev => !prev)} active={showTutorial} />
          </div>
        </div>

        {/* Interactive Feature Guide Banner */}
        {showTutorial && (
          <UserTutorialGuide onClose={() => setShowTutorial(false)} />
        )}

        {/* Interactive Map Visualizer */}
        {stations && stations.length > 0 && (
          <StationMap
            stations={filtered}
            userLocation={{ latitude: userLat, longitude: userLng }}
          />
        )}

        {/* Search, Filter Bar, and Sort Controls */}
        <div className="space-y-3 bg-card/60 p-3.5 rounded-xl border border-border/40 shadow-xs">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search stations, locality, mall or city..."
                className="pl-9 pr-8 h-9 text-xs border-border/40"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Filter controls row */}
            <div className="flex flex-wrap items-center gap-2">
              {/* State Filter Dropdown */}
              {statesList.length > 0 && (
                <div className="flex-1 sm:flex-initial">
                  <Select value={selectedState} onValueChange={setSelectedState}>
                    <SelectTrigger className="h-9 text-xs w-full sm:w-[135px] border-border/40">
                      <SelectValue placeholder="All States" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">🇮🇳 All India</SelectItem>
                      {statesList.map(st => (
                        <SelectItem key={st} value={st}>
                          {st}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Operator Filter Dropdown */}
              {operatorsList.length > 0 && (
                <div className="flex-1 sm:flex-initial">
                  <Select value={selectedOperator} onValueChange={setSelectedOperator}>
                    <SelectTrigger className="h-9 text-xs w-full sm:w-[135px] border-border/40">
                      <SelectValue placeholder="All Operators" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">⚡ All Operators</SelectItem>
                      {operatorsList.map(op => (
                        <SelectItem key={op} value={op}>
                          {op}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Fetch from Live Maps Button */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpenFetchModal(true)}
                className="h-9 text-xs gap-1.5 border-primary/30 text-primary hover:bg-primary/10 font-semibold shrink-0"
                title="Fetch & import real-time stations from BEE India EV Directory & Google Maps"
              >
                <Globe className="h-3.5 w-3.5 text-primary" />
                <span className="hidden xs:inline">Fetch from Maps</span>
                <span className="xs:hidden">Fetch</span>
              </Button>

              {/* Sort Dropdown */}
              <div className="flex-1 sm:flex-initial">
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="h-9 text-xs w-full sm:w-[160px] border-border/40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="recommended">⭐ AI Score (Best Match)</SelectItem>
                    <SelectItem value="distance">📍 Distance (Nearest)</SelectItem>
                    <SelectItem value="price">💰 Price (Lowest First)</SelectItem>
                    <SelectItem value="wait">⏱️ Wait Time (Shortest)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Filter Chips Scroll Row */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-0.5 no-scrollbar text-xs">
            <span className="text-muted-foreground text-xs font-semibold mr-1 flex items-center gap-1 shrink-0">
              <Filter className="h-3 w-3 text-primary" /> Filters:
            </span>

            <button
              type="button"
              onClick={() => {
                setFilterType('all');
                setSelectedState('all');
                setSelectedOperator('all');
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all shrink-0 ${
                filterType === 'all' && selectedState === 'all' && selectedOperator === 'all'
                  ? 'bg-primary text-primary-foreground border-transparent shadow-xs font-semibold'
                  : 'bg-muted/40 hover:bg-muted text-muted-foreground border-border/30'
              }`}
            >
              All ({stations?.length || 0})
            </button>

            <button
              type="button"
              onClick={() => setFilterType('available')}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all shrink-0 flex items-center gap-1 ${
                filterType === 'available'
                  ? 'bg-emerald-600 text-white border-transparent shadow-xs font-semibold'
                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
              }`}
            >
              ⚡ Available Now
            </button>

            <button
              type="button"
              onClick={() => setFilterType(filterType === 'car' ? 'all' : 'car')}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all shrink-0 ${
                filterType === 'car'
                  ? 'bg-primary text-primary-foreground border-transparent shadow-xs font-semibold'
                  : 'bg-muted/40 hover:bg-muted text-muted-foreground border-border/30'
              }`}
            >
              🚗 4-Wheelers (Cars)
            </button>

            <button
              type="button"
              onClick={() => setFilterType(filterType === '2w' ? 'all' : '2w')}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all shrink-0 ${
                filterType === '2w'
                  ? 'bg-primary text-primary-foreground border-transparent shadow-xs font-semibold'
                  : 'bg-muted/40 hover:bg-muted text-muted-foreground border-border/30'
              }`}
            >
              🛵 2/3-Wheelers
            </button>

            <button
              type="button"
              onClick={() => setFilterType('ccs2')}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all shrink-0 ${
                filterType === 'ccs2'
                  ? 'bg-primary text-primary-foreground border-transparent shadow-xs font-semibold'
                  : 'bg-muted/40 hover:bg-muted text-muted-foreground border-border/30'
              }`}
            >
              🔌 CCS-2 Plugs
            </button>

            <button
              type="button"
              onClick={() => setFilterType('type2')}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all shrink-0 ${
                filterType === 'type2'
                  ? 'bg-primary text-primary-foreground border-transparent shadow-xs font-semibold'
                  : 'bg-muted/40 hover:bg-muted text-muted-foreground border-border/30'
              }`}
            >
              🔌 Type 2 AC
            </button>

            <button
              type="button"
              onClick={() => setFilterType('ultra')}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all shrink-0 ${
                filterType === 'ultra'
                  ? 'bg-amber-600 text-white border-transparent shadow-xs font-semibold'
                  : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 border-amber-500/20'
              }`}
            >
              🚀 Ultra-Fast (100kW+)
            </button>

            <button
              type="button"
              onClick={() => setFilterType('cafe')}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all shrink-0 ${
                filterType === 'cafe'
                  ? 'bg-primary text-primary-foreground border-transparent shadow-xs font-semibold'
                  : 'bg-muted/40 hover:bg-muted text-muted-foreground border-border/30'
              }`}
            >
              ☕ With Café
            </button>

            <button
              type="button"
              onClick={() => setFilterType('wifi')}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all shrink-0 ${
                filterType === 'wifi'
                  ? 'bg-primary text-primary-foreground border-transparent shadow-xs font-semibold'
                  : 'bg-muted/40 hover:bg-muted text-muted-foreground border-border/30'
              }`}
            >
              📶 Free Wi-Fi
            </button>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilterType('all');
                  setSearch('');
                }}
                className="px-2.5 py-0.5 rounded-full text-[11px] text-destructive hover:bg-destructive/10 border border-destructive/20 shrink-0 ml-auto flex items-center gap-1 font-semibold"
              >
                <X className="h-3 w-3" /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Online Map Fetcher Modal */}
        <OnlineMapFetchModal open={openFetchModal} onOpenChange={setOpenFetchModal} />

        {/* Results Counter Banner */}
        <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
          <span>
            Showing <strong className="text-foreground">{filtered.length}</strong> of{' '}
            <strong>{stations?.length || 0}</strong> verified charging hubs
          </span>
          {filterType !== 'all' && (
            <Badge variant="outline" className="text-[10px] text-primary border-primary/30 capitalize">
              Filter: {filterType}
            </Badge>
          )}
        </div>

        {/* Stations Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 w-full min-w-0">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-64 rounded-xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card/40 space-y-3">
            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
              <Search className="h-6 w-6" />
            </div>
            <h3 className="font-bold text-base">No stations match your filters</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Try relaxing your plug type or amenity filters, or search for a different landmark.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFilterType('all');
                setSearch('');
              }}
              className="text-xs"
            >
              Reset All Filters
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 w-full min-w-0">
              {paginatedStations.map((station, idx) => (
                <StationCard
                  key={station.id}
                  station={station}
                  recommendation={recMap.get(station.id)}
                  isTop={idx === 0 && sortBy === 'recommended' && currentPage === 1}
                />
              ))}
            </div>

            {/* Pagination Controls */}
            {filtered.length > ITEMS_PER_PAGE && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-border/40 text-xs">
                <span className="text-muted-foreground font-medium">
                  Showing <strong className="text-foreground">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</strong> –{' '}
                  <strong className="text-foreground">{Math.min(currentPage * ITEMS_PER_PAGE, filtered.length)}</strong> of{' '}
                  <strong className="text-foreground">{filtered.length}</strong> stations
                </span>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage === 1}
                    onClick={() => {
                      setCurrentPage(p => Math.max(1, p - 1));
                      window.scrollTo({ top: 400, behavior: 'smooth' });
                    }}
                    className="h-8 text-xs px-3 border-border/40"
                  >
                    Previous
                  </Button>

                  <span className="px-3 py-1 rounded-md bg-muted/60 font-semibold text-foreground">
                    Page {currentPage} of {totalPages}
                  </span>

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages}
                    onClick={() => {
                      setCurrentPage(p => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 400, behavior: 'smooth' });
                    }}
                    className="h-8 text-xs px-3 border-border/40"
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
