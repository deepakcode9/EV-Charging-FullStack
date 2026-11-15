import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import DashboardLayout from '@/components/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Building2,
  Zap,
  PlusCircle,
  Trash2,
  CalendarCheck,
  MapPin,
  Clock,
  IndianRupee,
  Search,
  Filter,
  Navigation,
  CheckCircle2,
  AlertCircle,
  Car,
  Bike,
  RefreshCw,
  Phone,
  Mail,
  User,
  ShieldCheck,
  Power,
  Flame,
  ArrowRight
} from 'lucide-react';
import { toast } from 'sonner';

interface StationCharger {
  id: string;
  type: string;
  standard: string;
  power_kw: number;
  status: string;
  count: number;
}

interface StationItem {
  id: string;
  name: string;
  location: string;
  address?: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
  latitude: number;
  longitude: number;
  total_slots: number;
  available_slots: number;
  charging_speed?: string;
  price_per_unit: number;
  is_active: boolean;
  cpo?: string;
  operator?: string;
  vehicle_classes?: string[];
  standards?: string[];
  chargers?: StationCharger[];
  amenities?: string[];
  created_at?: string;
}

interface BookingRecord {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  user_phone?: string;
  station_id: string;
  station_name?: string;
  station_location?: string;
  station_city?: string;
  station_cpo?: string;
  booking_time: string;
  charging_duration: number;
  bay_number?: number;
  plug_type?: string;
  vehicle_type?: 'car' | 'two_wheeler';
  vehicle_model?: string;
  total_cost?: number;
  price_per_unit?: number;
  status: 'confirmed' | 'in-progress' | 'completed' | 'cancelled';
  created_at?: string;
}

const COMMON_AMENITIES = [
  'Restroom',
  'Cafe / Coffee',
  '24/7 Security Guard',
  'High-Speed WiFi',
  'Waiting Lounge',
  'CCTV Surveillance',
  'Covered Shed',
  'EV Tyre Air Pump'
];

export default function StationOwnerPortal() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // State
  const [stations, setStations] = useState<StationItem[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [serverCities, setServerCities] = useState<string[]>([]);
  const [loadingStations, setLoadingStations] = useState(true);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [activeTab, setActiveTab] = useState<'stations' | 'add-station' | 'bookings'>('stations');

  // Filters for Station List
  const [stationSearch, setStationSearch] = useState('');
  const [stationCityFilter, setStationCityFilter] = useState('all');
  const [stationPage, setStationPage] = useState(1);
  const stationPageSize = 24;

  // Filters for Bookings
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingCityFilter, setBookingCityFilter] = useState('all');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');
  const [bookingPage, setBookingPage] = useState(1);
  const bookingPageSize = 15;

  // Delete Station Confirmation Dialog
  const [stationToDelete, setStationToDelete] = useState<StationItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Add Station Form State
  const [formName, setFormName] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formCity, setFormCity] = useState('');
  const [formDistrict, setFormDistrict] = useState('');
  const [formState, setFormState] = useState('');
  const [formPincode, setFormPincode] = useState('');
  const [formLat, setFormLat] = useState('28.6139');
  const [formLng, setFormLng] = useState('77.2090');
  const [formTotalSlots, setFormTotalSlots] = useState('4');
  const [formPricePerUnit, setFormPricePerUnit] = useState('18.5');
  const [formSpeed, setFormSpeed] = useState('Ultra Fast');
  const [formVehicleCars, setFormVehicleCars] = useState(true);
  const [formVehicle2W, setFormVehicle2W] = useState(false);
  const [formPrimaryPlug, setFormPrimaryPlug] = useState('CCS-2');
  const [formPrimaryPower, setFormPrimaryPower] = useState('60');
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([
    'Restroom',
    'High-Speed WiFi',
    '24/7 Security Guard'
  ]);
  const [isSubmittingStation, setIsSubmittingStation] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);

  const effectiveCpo = user?.cpo || 'Tata Power EZ Charge';

  // 1. Fetch Stations Managed by this CPO
  const fetchOwnerStations = async () => {
    try {
      setLoadingStations(true);
      const res = await apiFetch('/api/owner/stations');
      if (res.ok) {
        const data = await res.json();
        setStations(data.stations || []);
        if (Array.isArray(data.cities)) {
          setServerCities(data.cities);
        }
      } else {
        // Fallback: fetch from /api/stations?cpo=...
        const fbRes = await apiFetch(`/api/stations?cpo=${encodeURIComponent(effectiveCpo)}`);
        if (fbRes.ok) {
          const list = await fbRes.json();
          setStations(list || []);
        }
      }
    } catch (err: any) {
      toast.error('Failed to load company stations: ' + err.message);
    } finally {
      setLoadingStations(false);
    }
  };

  // 2. Fetch Area Bookings for this CPO's stations
  const fetchAreaBookings = async () => {
    try {
      setLoadingBookings(true);
      const res = await apiFetch('/api/bookings');
      if (res.ok) {
        const data = await res.json();
        setBookings(data || []);
      }
    } catch (err: any) {
      toast.error('Failed to load area bookings: ' + err.message);
    } finally {
      setLoadingBookings(false);
    }
  };

  useEffect(() => {
    fetchOwnerStations();
    fetchAreaBookings();
  }, [user]);

  // Reset pagination on filter changes
  useEffect(() => {
    setStationPage(1);
  }, [stationSearch, stationCityFilter]);

  useEffect(() => {
    setBookingPage(1);
  }, [bookingSearch, bookingCityFilter, bookingStatusFilter]);

  // Handle GPS Auto-Detect
  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormLat(pos.coords.latitude.toFixed(6));
        setFormLng(pos.coords.longitude.toFixed(6));
        toast.success(`Detected GPS Location: ${pos.coords.latitude.toFixed(4)}°N, ${pos.coords.longitude.toFixed(4)}°E`);
        setDetectingGps(false);
      },
      (err) => {
        toast.error('Could not detect GPS location: ' + err.message);
        setDetectingGps(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Handle Add Station Submit
  const handleCreateStation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast.error('Please enter a station name.');
      return;
    }
    if (!formAddress.trim()) {
      toast.error('Please enter station location address.');
      return;
    }

    const lat = parseFloat(formLat);
    const lng = parseFloat(formLng);
    if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      toast.error('Please enter valid Latitude (-90 to 90) and Longitude (-180 to 180).');
      return;
    }

    const totalSlots = parseInt(formTotalSlots, 10) || 2;
    const price = parseFloat(formPricePerUnit) || 18;
    const powerKw = parseFloat(formPrimaryPower) || 60;

    const vehicleClasses: string[] = [];
    if (formVehicleCars) vehicleClasses.push('car');
    if (formVehicle2W) vehicleClasses.push('two_wheeler');
    if (vehicleClasses.length === 0) vehicleClasses.push('car');

    const chargerObj: StationCharger = {
      id: `ch-1-${Date.now().toString(36)}`,
      type: formPrimaryPlug,
      standard: formPrimaryPlug,
      power_kw: powerKw,
      status: 'available',
      count: totalSlots
    };

    const payload = {
      name: formName.trim(),
      location: `${formAddress.trim()}, ${formCity.trim() || 'NCR'}`,
      address: formAddress.trim(),
      city: formCity.trim() || 'NCR',
      district: formDistrict.trim() || formCity.trim(),
      state: formState.trim() || 'India',
      pincode: formPincode.trim(),
      latitude: lat,
      longitude: lng,
      total_slots: totalSlots,
      available_slots: totalSlots,
      charging_speed: formSpeed,
      price_per_unit: price,
      cpo: effectiveCpo,
      operator: effectiveCpo,
      vehicle_classes: vehicleClasses,
      standards: [formPrimaryPlug],
      chargers: [chargerObj],
      amenities: selectedAmenities,
      is_active: true
    };

    try {
      setIsSubmittingStation(true);
      const res = await apiFetch('/api/stations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to create station');
      }

      toast.success(`Station "${formName}" successfully published to the live network!`);

      // Prepend to stations state
      setStations((prev) => [data.station, ...prev]);

      // Reset form
      setFormName('');
      setFormAddress('');
      setFormCity('');
      setFormDistrict('');
      setFormState('');
      setFormPincode('');

      // Switch back to stations tab
      setActiveTab('stations');
    } catch (err: any) {
      toast.error(err.message || 'Error creating station');
    } finally {
      setIsSubmittingStation(false);
    }
  };

  // Handle Delete Station
  const confirmDeleteStation = async () => {
    if (!stationToDelete) return;
    try {
      setIsDeleting(true);
      const res = await apiFetch(`/api/stations/${stationToDelete.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to delete station');
      }

      toast.success(`Station "${stationToDelete.name}" has been deleted from your network.`);
      setStations((prev) => prev.filter((s) => s.id !== stationToDelete.id));
      setStationToDelete(null);
    } catch (err: any) {
      toast.error(err.message || 'Could not delete station');
    } finally {
      setIsDeleting(false);
    }
  };

  // Handle Booking Status Update
  const updateBookingStatus = async (bookingId: string, status: 'in-progress' | 'completed' | 'cancelled') => {
    try {
      const res = await apiFetch(`/api/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Booking status updated to ${status}`);
        setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? { ...b, status } : b))
        );
      } else {
        toast.error(data.error || 'Failed to update booking status');
      }
    } catch (err: any) {
      toast.error('Network error updating booking');
    }
  };

  // Unique Cities in Station Inventory
  const stationCities = useMemo(() => {
    if (serverCities.length > 0) return serverCities;
    const set = new Set<string>();
    stations.forEach((s) => {
      const c = (s.city || '').trim();
      if (c) set.add(c);
    });
    return Array.from(set).sort();
  }, [stations, serverCities]);

  // Unique Cities in Bookings
  const bookingCities = useMemo(() => {
    const set = new Set<string>();
    bookings.forEach((b) => {
      const c = (b.station_city || '').trim();
      if (c) set.add(c);
    });
    return Array.from(set).sort();
  }, [bookings]);

  // Filtered Stations
  const filteredStations = useMemo(() => {
    const q = stationSearch.trim().toLowerCase();
    const city = stationCityFilter.toLowerCase();
    return stations.filter((s) => {
      const matchesSearch =
        !q ||
        (s.name || '').toLowerCase().includes(q) ||
        (s.location || '').toLowerCase().includes(q) ||
        (s.id && s.id.toLowerCase().includes(q));

      const matchesCity =
        city === 'all' ||
        (s.city || '').toLowerCase() === city;

      return matchesSearch && matchesCity;
    });
  }, [stations, stationSearch, stationCityFilter]);

  // Paginated Stations
  const totalStationPages = Math.max(1, Math.ceil(filteredStations.length / stationPageSize));
  const paginatedStations = useMemo(() => {
    const start = (stationPage - 1) * stationPageSize;
    return filteredStations.slice(start, start + stationPageSize);
  }, [filteredStations, stationPage, stationPageSize]);

  // Filtered Bookings
  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      const matchesSearch =
        !bookingSearch ||
        (b.user_name || '').toLowerCase().includes(bookingSearch.toLowerCase()) ||
        (b.station_name || '').toLowerCase().includes(bookingSearch.toLowerCase()) ||
        (b.id || '').toLowerCase().includes(bookingSearch.toLowerCase()) ||
        (b.plug_type || '').toLowerCase().includes(bookingSearch.toLowerCase());

      const matchesCity =
        bookingCityFilter === 'all' ||
        (b.station_city || '').toLowerCase().includes(bookingCityFilter.toLowerCase());

      const matchesStatus =
        bookingStatusFilter === 'all' || b.status === bookingStatusFilter;

      return matchesSearch && matchesCity && matchesStatus;
    });
  }, [bookings, bookingSearch, bookingCityFilter, bookingStatusFilter]);

  // Paginated Bookings
  const totalBookingPages = Math.max(1, Math.ceil(filteredBookings.length / bookingPageSize));
  const paginatedBookings = useMemo(() => {
    const start = (bookingPage - 1) * bookingPageSize;
    return filteredBookings.slice(start, start + bookingPageSize);
  }, [filteredBookings, bookingPage, bookingPageSize]);

  // Summary Metrics
  const totalSlotsCount = useMemo(() => stations.reduce((acc, s) => acc + (s.total_slots || 0), 0), [stations]);
  const availableSlotsCount = useMemo(() => stations.reduce((acc, s) => acc + (s.available_slots || 0), 0), [stations]);
  const activeBookingsCount = useMemo(() => bookings.filter((b) => b.status === 'confirmed' || b.status === 'in-progress').length, [bookings]);
  const totalRevenue = useMemo(() => bookings.reduce((acc, b) => acc + (b.total_cost || 0), 0), [bookings]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header with CPO Branding */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl bg-gradient-to-r from-emerald-600/15 via-primary/10 to-transparent border border-emerald-500/25 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-8 w-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-bold shadow-xs">
                <Building2 className="h-4 w-4" />
              </span>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                {effectiveCpo}
                <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                  CPO Operations Portal
                </Badge>
              </h1>
            </div>
            <p className="text-xs text-muted-foreground">
              Manage your EV charging stations, publish new charging hubs, remove decommissioned sites, and track live driver bookings across your network.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                fetchOwnerStations();
                fetchAreaBookings();
                toast.success('Refreshed station inventory and area bookings.');
              }}
              className="text-xs h-8 gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </Button>
            <Button
              size="sm"
              onClick={() => setActiveTab('add-station')}
              className="ev-gradient text-xs h-8 font-bold gap-1.5 shadow-sm"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Add Station</span>
            </Button>
          </div>
        </div>

        {/* 4 Network KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <Card className="border-border/60 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Total Stations</p>
                <p className="text-2xl font-bold text-foreground mt-0.5">{stations.length}</p>
                <p className="text-[11px] text-emerald-600 font-medium mt-0.5">Active Network</p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <MapPin className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Available Charging Bays</p>
                <p className="text-2xl font-bold text-foreground mt-0.5">{availableSlotsCount} / {totalSlotsCount}</p>
                <p className="text-[11px] text-amber-500 font-medium mt-0.5">Ready for Drivers</p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                <Zap className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Active Bookings</p>
                <p className="text-2xl font-bold text-foreground mt-0.5">{activeBookingsCount}</p>
                <p className="text-[11px] text-blue-500 font-medium mt-0.5">In Network Area</p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                <CalendarCheck className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Estimated Revenue</p>
                <p className="text-2xl font-bold text-foreground mt-0.5">₹{totalRevenue.toLocaleString()}</p>
                <p className="text-[11px] text-emerald-600 font-medium mt-0.5">Total Reservations</p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <IndianRupee className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Tabs: Stations / Add Station / Bookings in Area */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="space-y-4">
          <TabsList className="grid grid-cols-3 max-w-md bg-muted/60 p-1">
            <TabsTrigger value="stations" className="text-xs font-semibold gap-1.5">
              <Building2 className="h-3.5 w-3.5" />
              <span>Stations ({stations.length})</span>
            </TabsTrigger>
            <TabsTrigger value="add-station" className="text-xs font-semibold gap-1.5">
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Add Station</span>
            </TabsTrigger>
            <TabsTrigger value="bookings" className="text-xs font-semibold gap-1.5">
              <CalendarCheck className="h-3.5 w-3.5" />
              <span>Area Bookings ({bookings.length})</span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: STATIONS LIST & MANAGEMENT */}
          <TabsContent value="stations" className="space-y-4">
            {/* Search & Filter Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border/60">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search station name, location, ID..."
                  value={stationSearch}
                  onChange={(e) => setStationSearch(e.target.value)}
                  className="pl-9 h-9 text-xs"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs text-muted-foreground font-medium hidden sm:inline">Filter Area:</span>
                <select
                  value={stationCityFilter}
                  onChange={(e) => setStationCityFilter(e.target.value)}
                  className="h-9 px-3 text-xs bg-background border border-border/80 rounded-lg text-foreground font-medium"
                >
                  <option value="all">All Cities & Areas ({stations.length})</option>
                  {stationCities.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <Button
                  size="sm"
                  onClick={() => setActiveTab('add-station')}
                  className="ev-gradient text-xs h-9 font-semibold gap-1 ml-auto"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>New Station</span>
                </Button>
              </div>
            </div>

            {/* Stations Grid */}
            {loadingStations ? (
              <div className="p-12 text-center text-muted-foreground space-y-2">
                <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto" />
                <p className="text-xs">Loading station network...</p>
              </div>
            ) : filteredStations.length === 0 ? (
              <div className="p-12 text-center bg-card rounded-2xl border border-border/60 space-y-3">
                <Building2 className="h-10 w-10 text-muted-foreground mx-auto opacity-50" />
                <h3 className="text-sm font-bold text-foreground">No stations found matching filters</h3>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  {stations.length === 0
                    ? `No stations currently registered for ${effectiveCpo}. Add your first station to make it live across India.`
                    : 'Try clearing your search query or city filter.'}
                </p>
                <Button
                  size="sm"
                  onClick={() => setActiveTab('add-station')}
                  className="ev-gradient text-xs font-bold gap-1 mt-2"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>Add Station Now</span>
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {paginatedStations.map((st) => {
                  const isCar = (st.vehicle_classes || []).includes('car');
                  const is2W = (st.vehicle_classes || []).includes('two_wheeler');
                  const primaryCharger = st.chargers?.[0];
                  const powerKw = primaryCharger?.power_kw || 60;
                  const plugType = primaryCharger?.standard || primaryCharger?.type || st.standards?.[0] || 'CCS-2';

                  return (
                    <Card key={st.id} className="border-border/70 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between">
                      <CardHeader className="p-4 pb-2 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <CardTitle className="text-sm font-bold text-foreground line-clamp-1">
                              {st.name}
                            </CardTitle>
                            <CardDescription className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5 line-clamp-1">
                              <MapPin className="h-3 w-3 text-primary flex-shrink-0" />
                              <span>{st.location || st.city || 'India'}</span>
                            </CardDescription>
                          </div>
                          <Badge
                            variant={st.is_active ? 'default' : 'secondary'}
                            className={`text-[10px] px-1.5 py-0.5 uppercase ${
                              st.is_active ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30' : 'bg-muted text-muted-foreground'
                            }`}
                          >
                            {st.is_active ? 'Online' : 'Inactive'}
                          </Badge>
                        </div>
                      </CardHeader>

                      <CardContent className="p-4 pt-2 space-y-3 text-xs">
                        {/* Vehicle Suitability Pills */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isCar && (
                            <span className="inline-flex items-center gap-1 text-[11px] bg-primary/10 text-primary px-2 py-0.5 rounded-md font-medium">
                              <Car className="h-3 w-3" />
                              <span>4-Wheeler Car</span>
                            </span>
                          )}
                          {is2W && (
                            <span className="inline-flex items-center gap-1 text-[11px] bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-md font-medium">
                              <Bike className="h-3 w-3" />
                              <span>2-Wheeler</span>
                            </span>
                          )}
                        </div>

                        {/* Specs Strip */}
                        <div className="grid grid-cols-2 gap-2 p-2 rounded-lg bg-muted/40 text-[11px]">
                          <div>
                            <span className="text-muted-foreground block">Power & Plug:</span>
                            <strong className="text-foreground">{plugType} ({powerKw}kW)</strong>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">Available Slots:</span>
                            <strong className="text-emerald-600">{st.available_slots} / {st.total_slots} Bays</strong>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">Tariff Rate:</span>
                            <strong className="text-foreground">₹{st.price_per_unit || 18} / kWh</strong>
                          </div>
                          <div>
                            <span className="text-muted-foreground block">Speed Rating:</span>
                            <strong className="text-primary">{st.charging_speed || 'Ultra Fast'}</strong>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center justify-between pt-1 border-t border-border/50">
                          <span className="text-[10px] text-muted-foreground font-mono truncate max-w-[140px]">
                            ID: {st.id}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => navigate(`/book/${st.id}`)}
                              className="h-7 text-xs px-2 text-primary hover:bg-primary/10"
                            >
                              View Public
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setStationToDelete(st)}
                              className="h-7 text-xs px-2 text-destructive hover:bg-destructive/10 border-destructive/30"
                              title="Delete station from network"
                            >
                              <Trash2 className="h-3.5 w-3.5 mr-1" />
                              <span>Delete</span>
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {/* Stations Pagination Control */}
              {totalStationPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-xl bg-card border border-border/60 text-xs">
                  <span className="text-muted-foreground">
                    Showing <strong>{((stationPage - 1) * stationPageSize) + 1}</strong>–<strong>{Math.min(stationPage * stationPageSize, filteredStations.length)}</strong> of <strong>{filteredStations.length}</strong> stations
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={stationPage <= 1}
                      onClick={() => {
                        setStationPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="h-8 text-xs px-2.5"
                    >
                      Previous
                    </Button>
                    <span className="px-2 font-semibold text-foreground">
                      Page {stationPage} of {totalStationPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={stationPage >= totalStationPages}
                      onClick={() => {
                        setStationPage((p) => Math.min(totalStationPages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="h-8 text-xs px-2.5"
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* TAB 2: ADD NEW STATION FORM */}
          <TabsContent value="add-station">
            <Card className="border-border shadow-md max-w-3xl mx-auto">
              <CardHeader className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg ev-gradient flex items-center justify-center text-white">
                    <PlusCircle className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-lg font-bold">Add New Charging Station</CardTitle>
                    <CardDescription className="text-xs">
                      Publish a new station under <strong>{effectiveCpo}</strong> to the nationwide EV charging network.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                <form onSubmit={handleCreateStation} className="space-y-4 text-xs">
                  {/* Basic Information */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b pb-1">
                      1. Station Details & Ownership
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="formName" className="text-xs font-semibold">Station Name *</Label>
                        <Input
                          id="formName"
                          placeholder="e.g. Tata Power Super Hub - Cyber City"
                          value={formName}
                          onChange={(e) => setFormName(e.target.value)}
                          className="h-8 text-xs"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="formCpo" className="text-xs font-semibold">CPO / Operator</Label>
                        <Input
                          id="formCpo"
                          value={effectiveCpo}
                          disabled
                          className="h-8 text-xs bg-muted font-bold text-foreground"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Location Information */}
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between border-b pb-1">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        2. Location & Geographic Coordinates
                      </h4>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleDetectGps}
                        disabled={detectingGps}
                        className="h-7 text-[11px] gap-1 text-primary border-primary/30"
                      >
                        <Navigation className={`h-3 w-3 ${detectingGps ? 'animate-spin' : ''}`} />
                        <span>{detectingGps ? 'Detecting GPS...' : '📍 Use Current GPS'}</span>
                      </Button>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="formAddress" className="text-xs font-semibold">Address / Landmark *</Label>
                      <Input
                        id="formAddress"
                        placeholder="e.g. Ground Floor, DLF Tower B, Phase 2"
                        value={formAddress}
                        onChange={(e) => setFormAddress(e.target.value)}
                        className="h-8 text-xs"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="space-y-1">
                        <Label htmlFor="formCity" className="text-xs font-semibold">City</Label>
                        <Input
                          id="formCity"
                          placeholder="e.g. Gurugram"
                          value={formCity}
                          onChange={(e) => setFormCity(e.target.value)}
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="formDistrict" className="text-xs font-semibold">District</Label>
                        <Input
                          id="formDistrict"
                          placeholder="e.g. Gurugram"
                          value={formDistrict}
                          onChange={(e) => setFormDistrict(e.target.value)}
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="formState" className="text-xs font-semibold">State</Label>
                        <Input
                          id="formState"
                          placeholder="e.g. Haryana"
                          value={formState}
                          onChange={(e) => setFormState(e.target.value)}
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="formPincode" className="text-xs font-semibold">Pincode</Label>
                        <Input
                          id="formPincode"
                          placeholder="e.g. 122002"
                          value={formPincode}
                          onChange={(e) => setFormPincode(e.target.value)}
                          className="h-8 text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label htmlFor="formLat" className="text-xs font-semibold">Latitude (°N) *</Label>
                        <Input
                          id="formLat"
                          value={formLat}
                          onChange={(e) => setFormLat(e.target.value)}
                          className="h-8 text-xs font-mono"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="formLng" className="text-xs font-semibold">Longitude (°E) *</Label>
                        <Input
                          id="formLng"
                          value={formLng}
                          onChange={(e) => setFormLng(e.target.value)}
                          className="h-8 text-xs font-mono"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Charging Infrastructure & Vehicle Suitability */}
                  <div className="space-y-3 pt-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b pb-1">
                      3. Charger Hardware & Vehicle Support
                    </h4>

                    {/* Vehicle Compatibility Checkboxes */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Vehicle Compatibility *</Label>
                      <div className="flex items-center gap-4">
                        <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                          <input
                            type="checkbox"
                            checked={formVehicleCars}
                            onChange={(e) => setFormVehicleCars(e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>🚗 4-Wheeler (Cars & SUVs)</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                          <input
                            type="checkbox"
                            checked={formVehicle2W}
                            onChange={(e) => setFormVehicle2W(e.target.checked)}
                            className="rounded border-border text-primary"
                          />
                          <span>🛵 2-Wheeler (Bikes & Scooters)</span>
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="space-y-1">
                        <Label htmlFor="formTotalSlots" className="text-xs font-semibold">Total Bays / Slots</Label>
                        <Input
                          id="formTotalSlots"
                          type="number"
                          min="1"
                          max="32"
                          value={formTotalSlots}
                          onChange={(e) => setFormTotalSlots(e.target.value)}
                          className="h-8 text-xs font-bold"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="formPrice" className="text-xs font-semibold">Tariff (₹ / kWh)</Label>
                        <Input
                          id="formPrice"
                          type="number"
                          step="0.5"
                          min="0"
                          value={formPricePerUnit}
                          onChange={(e) => setFormPricePerUnit(e.target.value)}
                          className="h-8 text-xs font-bold text-emerald-600"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="formPlug" className="text-xs font-semibold">Connector Standard</Label>
                        <select
                          id="formPlug"
                          value={formPrimaryPlug}
                          onChange={(e) => setFormPrimaryPlug(e.target.value)}
                          className="w-full h-8 px-2 text-xs bg-background border border-border rounded-md text-foreground font-medium"
                        >
                          <option value="CCS-2">CCS-2 (DC Fast - Cars)</option>
                          <option value="Type-2 AC">Type-2 AC (Destination)</option>
                          <option value="Bharat DC-001">Bharat DC-001 (Commercial)</option>
                          <option value="LEV DC">LEV DC (2-Wheeler / Ather)</option>
                          <option value="16A Wallbox">16A AC Socket (3.3kW)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="formPower" className="text-xs font-semibold">Power Rating (kW)</Label>
                        <select
                          id="formPower"
                          value={formPrimaryPower}
                          onChange={(e) => setFormPrimaryPower(e.target.value)}
                          className="w-full h-8 px-2 text-xs bg-background border border-border rounded-md text-foreground font-medium"
                        >
                          <option value="7.4">7.4 kW (AC Slow)</option>
                          <option value="11">11 kW (AC Mid)</option>
                          <option value="22">22 kW (AC Fast)</option>
                          <option value="30">30 kW (DC Fast)</option>
                          <option value="50">50 kW (DC Rapid)</option>
                          <option value="60">60 kW (DC Fast Super)</option>
                          <option value="120">120 kW (DC Ultra Fast)</option>
                          <option value="150">150 kW (High-Power Hub)</option>
                          <option value="240">240 kW (Hypercharger)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Amenities */}
                  <div className="space-y-2 pt-2">
                    <Label className="text-xs font-semibold">Station Amenities</Label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {COMMON_AMENITIES.map((amenity) => {
                        const isChecked = selectedAmenities.includes(amenity);
                        return (
                          <label
                            key={amenity}
                            className={`flex items-center gap-1.5 p-1.5 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-primary/10 border-primary/30 text-primary font-medium'
                                : 'bg-muted/30 border-border/60 text-muted-foreground'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedAmenities((prev) => [...prev, amenity]);
                                } else {
                                  setSelectedAmenities((prev) => prev.filter((a) => a !== amenity));
                                }
                              }}
                              className="rounded border-border text-primary"
                            />
                            <span className="truncate">{amenity}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-4 border-t flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveTab('stations')}
                      className="h-9 text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={isSubmittingStation}
                      className="ev-gradient h-9 text-xs font-bold gap-2 shadow-sm"
                    >
                      {isSubmittingStation ? (
                        <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Publish Station to Network</span>
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 3: AREA BOOKINGS & ACTIVITY */}
          <TabsContent value="bookings" className="space-y-4">
            {/* Search and Filters */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border/60">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search driver name, booking ID, plug..."
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  className="pl-9 h-9 text-xs"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
                <span className="text-xs text-muted-foreground font-medium hidden sm:inline">Area:</span>
                <select
                  value={bookingCityFilter}
                  onChange={(e) => setBookingCityFilter(e.target.value)}
                  className="h-9 px-3 text-xs bg-background border border-border/80 rounded-lg text-foreground font-medium"
                >
                  <option value="all">All Network Areas ({bookings.length})</option>
                  {bookingCities.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>

                <select
                  value={bookingStatusFilter}
                  onChange={(e) => setBookingStatusFilter(e.target.value)}
                  className="h-9 px-3 text-xs bg-background border border-border/80 rounded-lg text-foreground font-medium"
                >
                  <option value="all">All Statuses</option>
                  <option value="confirmed">Upcoming / Confirmed</option>
                  <option value="in-progress">In-Progress</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            {/* Bookings List */}
            {loadingBookings ? (
              <div className="p-12 text-center text-muted-foreground space-y-2">
                <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto" />
                <p className="text-xs">Loading area bookings...</p>
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="p-12 text-center bg-card rounded-2xl border border-border/60 space-y-2">
                <CalendarCheck className="h-10 w-10 text-muted-foreground mx-auto opacity-50" />
                <h3 className="text-sm font-bold text-foreground">No bookings found for selected criteria</h3>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Drivers reserving charging slots at your company stations will appear here in real time.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-3">
                  {paginatedBookings.map((b) => {
                  const isUpcoming = b.status === 'confirmed';
                  const isInProgress = b.status === 'in-progress';
                  const isCompleted = b.status === 'completed';

                  const bookingDate = new Date(b.booking_time);
                  const dateStr = isNaN(bookingDate.getTime())
                    ? b.booking_time
                    : bookingDate.toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true
                      });

                  return (
                    <Card key={b.id} className="border-border/60 shadow-xs hover:border-primary/40 transition-colors">
                      <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        {/* Driver & Station Info */}
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-foreground flex items-center gap-1.5">
                              <User className="h-3.5 w-3.5 text-primary" />
                              {b.user_name || 'EV Driver'}
                            </span>
                            <Badge
                              variant="outline"
                              className={`text-[10px] uppercase font-bold px-2 py-0.5 ${
                                isUpcoming
                                  ? 'bg-blue-500/10 text-blue-600 border-blue-500/30'
                                  : isInProgress
                                  ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/40 animate-pulse'
                                  : isCompleted
                                  ? 'bg-muted text-muted-foreground'
                                  : 'bg-destructive/10 text-destructive border-destructive/30'
                              }`}
                            >
                              {b.status}
                            </Badge>
                            {b.vehicle_type === 'car' ? (
                              <span className="text-[11px] bg-primary/10 text-primary px-1.5 py-0.2 rounded flex items-center gap-1">
                                <Car className="h-3 w-3" /> 4-Wheeler {b.vehicle_model ? `(${b.vehicle_model})` : ''}
                              </span>
                            ) : (
                              <span className="text-[11px] bg-amber-500/10 text-amber-600 dark:text-amber-400 px-1.5 py-0.2 rounded flex items-center gap-1">
                                <Bike className="h-3 w-3" /> 2-Wheeler {b.vehicle_model ? `(${b.vehicle_model})` : ''}
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-muted-foreground space-y-0.5">
                            <p className="flex items-center gap-1 text-foreground font-medium">
                              <Building2 className="h-3.5 w-3.5 text-emerald-500" />
                              {b.station_name || 'Charging Station'} • <span className="text-muted-foreground">{b.station_location || b.station_city}</span>
                            </p>
                            <p className="flex items-center gap-3 text-[11px]">
                              <span>🔌 Bay {b.bay_number || 1}: <strong>{b.plug_type || 'CCS-2 DC Fast'}</strong></span>
                              <span>⏱️ Duration: <strong>{b.charging_duration || 45} mins</strong></span>
                              {b.user_phone && (
                                <span className="flex items-center gap-1">
                                  <Phone className="h-2.5 w-2.5" /> {b.user_phone}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        {/* Timing, Price & Status Controls */}
                        <div className="flex md:flex-col items-center md:items-end justify-between gap-2 border-t md:border-t-0 pt-2 md:pt-0">
                          <div className="text-right">
                            <span className="text-[11px] text-muted-foreground block">Scheduled Time</span>
                            <span className="text-xs font-bold text-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3 text-primary" />
                              {dateStr}
                            </span>
                          </div>

                          <div className="text-right">
                            <span className="text-sm font-bold text-emerald-600">
                              ₹{b.total_cost || 0}
                            </span>
                          </div>

                          {/* Quick Status Toggles for Station Owner */}
                          <div className="flex items-center gap-1">
                            {isUpcoming && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => updateBookingStatus(b.id, 'in-progress')}
                                className="h-6 text-[10px] px-2 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10"
                              >
                                Start Charging
                              </Button>
                            )}
                            {isInProgress && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => updateBookingStatus(b.id, 'completed')}
                                className="h-6 text-[10px] px-2 text-blue-600 border-blue-500/30 hover:bg-blue-500/10"
                              >
                                Mark Done
                              </Button>
                            )}
                            {isUpcoming && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => updateBookingStatus(b.id, 'cancelled')}
                                className="h-6 text-[10px] px-2 text-destructive hover:bg-destructive/10"
                              >
                                Cancel
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

                {/* Bookings Pagination Control */}
                {totalBookingPages > 1 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-xl bg-card border border-border/60 text-xs">
                    <span className="text-muted-foreground">
                      Showing <strong>{((bookingPage - 1) * bookingPageSize) + 1}</strong>–<strong>{Math.min(bookingPage * bookingPageSize, filteredBookings.length)}</strong> of <strong>{filteredBookings.length}</strong> bookings
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={bookingPage <= 1}
                        onClick={() => {
                          setBookingPage((p) => Math.max(1, p - 1));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="h-8 text-xs px-2.5"
                      >
                        Previous
                      </Button>
                      <span className="px-2 font-semibold text-foreground">
                        Page {bookingPage} of {totalBookingPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={bookingPage >= totalBookingPages}
                        onClick={() => {
                          setBookingPage((p) => Math.min(totalBookingPages, p + 1));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="h-8 text-xs px-2.5"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Delete Station Confirmation Dialog */}
        <Dialog open={!!stationToDelete} onOpenChange={(open) => !open && setStationToDelete(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive text-base">
                <AlertCircle className="h-5 w-5" />
                <span>Confirm Station Deletion</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground pt-1">
                Are you sure you want to permanently delete <strong>{stationToDelete?.name}</strong>?
                This will remove the station and its charging bays from the public EV map and driver search index.
              </DialogDescription>
            </DialogHeader>

            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs space-y-1">
              <p className="font-semibold text-destructive">Station Details:</p>
              <p className="text-muted-foreground">{stationToDelete?.location || stationToDelete?.city}</p>
              <p className="text-muted-foreground">Bays: {stationToDelete?.total_slots} • Tariff: ₹{stationToDelete?.price_per_unit}/kWh</p>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStationToDelete(null)}
                disabled={isDeleting}
                className="text-xs"
              >
                Keep Station
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={confirmDeleteStation}
                disabled={isDeleting}
                className="text-xs font-bold gap-1.5"
              >
                {isDeleting ? (
                  <div className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Station</span>
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
