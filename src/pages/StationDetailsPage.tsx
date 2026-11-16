import { useParams, Link, useNavigate } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import StationMap from '@/components/StationMap';
import { useStation } from '@/hooks/useStations';
import { useUserLocation } from '@/hooks/useUserLocation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { MapPin, Zap, Clock, DollarSign, Activity, ArrowLeft } from 'lucide-react';
import { predictWaitingTime, scoreStation } from '@/lib/ai-recommendation';
import type { StationData } from '@/lib/ai-recommendation';
import StarRating from '@/components/StarRating';
import { AiScoreInfoButton } from '@/components/AiScoreExplainerModal';
import { getStationFeatureMeta } from '@/lib/stationFeatures';

export default function StationDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: station, isLoading } = useStation(id!);
  const navigate = useNavigate();

  // Live user location with watchPosition
  const { latitude: userLat, longitude: userLng } = useUserLocation();

  if (isLoading) {
    return <DashboardLayout><Skeleton className="h-96" /></DashboardLayout>;
  }

  if (!station) {
    return <DashboardLayout><p className="text-muted-foreground">Station not found.</p></DashboardLayout>;
  }

  const predicted = predictWaitingTime(station as unknown as StationData, userLat, userLng);
  const score = scoreStation(station as unknown as StationData, userLat, userLng);
  const occupancy = Math.round((1 - station.available_slots / station.total_slots) * 100);
  const estCost = (station.price_per_unit * 15).toFixed(0); // ~15 units per charge
  const meta = getStationFeatureMeta(station);

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>

        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold">{station.name}</h1>
            <p className="text-muted-foreground flex items-center gap-1"><MapPin className="h-4 w-4" /> {station.location}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-center flex flex-col items-center">
              <div className="text-3xl font-display font-bold text-primary">{score}</div>
              <div className="text-xs text-muted-foreground">AI Score</div>
              <AiScoreInfoButton score={score} station={station} className="mt-1" />
            </div>
            <Button asChild size="lg" className="ev-gradient ev-glow">
              <Link to={`/book/${station.id}`}>Book Now</Link>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="ev-surface">
            <CardHeader><CardTitle className="font-display">Station Info</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {[
                { icon: Zap, label: 'Available Slots', value: `${station.available_slots} / ${station.total_slots}` },
                { icon: Clock, label: 'Predicted Wait', value: `${predicted} min` },
                { icon: Activity, label: 'Current Load', value: `${station.current_load}%` },
                { icon: DollarSign, label: 'Price per Unit', value: `₹${station.price_per_unit}` },
                { icon: DollarSign, label: 'Est. Charge Cost', value: `₹${estCost}` },
              ].map(item => (
                <div key={item.label} className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <item.icon className="h-4 w-4" /> {item.label}
                  </div>
                  <span className="font-medium">{item.value}</span>
                </div>
              ))}
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Charging Speed</span>
                <Badge variant="outline" className="capitalize">{station.charging_speed}</Badge>
              </div>

              <div className="pt-2 border-t border-border/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground">Vehicle Suitability</span>
                  <Badge variant="outline" className={`text-[10px] font-semibold ${
                    meta.isTwoWheelerOnly
                      ? 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                      : meta.isCarFastCharge
                      ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'
                      : 'bg-blue-500/10 text-blue-600 border-blue-500/30'
                  }`}>
                    {meta.vehicleBadgeText}
                  </Badge>
                </div>

                <div className="space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground">Available Plugs</span>
                  <div className="flex flex-wrap gap-1.5">
                    {meta.connectors.map((c) => (
                      <span
                        key={c}
                        className="px-2 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold border border-primary/20"
                      >
                        🔌 {c}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Station Amenities */}
                {meta.amenities.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <span className="text-xs font-semibold text-muted-foreground">Station Amenities</span>
                    <div className="flex flex-wrap gap-1.5">
                      {meta.amenities.map((a) => (
                        <span
                          key={a.id}
                          className="px-2 py-0.5 rounded bg-muted/60 text-foreground text-xs font-medium border border-border/40 flex items-center gap-1.5"
                        >
                          <span>{a.icon}</span>
                          <span>{a.label}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Charging Bays Selection */}
                <div className="space-y-1.5 pt-2 border-t border-border/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">Select Charging Bay</span>
                    <span className="text-[11px] text-primary font-medium">1-Click Slot Reservation</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {Array.from({ length: Math.min(12, station.total_slots) }).map((_, i) => {
                      const isAvail = i < station.available_slots;
                      return (
                        <Link
                          key={i}
                          to={`/book/${station.id}?bay=${i + 1}`}
                          className={`p-2 rounded-lg text-xs font-semibold transition-all border flex items-center justify-between ${
                            isAvail
                              ? 'bg-primary/10 text-primary border-primary/30 hover:bg-primary/20 hover:scale-[1.02]'
                              : 'bg-muted/30 text-muted-foreground/60 border-border/30 opacity-60 pointer-events-none'
                          }`}
                        >
                          <span>Bay {i + 1}</span>
                          <span className="text-[10px]">{isAvail ? '⚡ Available' : '🔒 In Use'}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm text-muted-foreground mb-1">
                  <span>Occupancy</span><span>{occupancy}%</span>
                </div>
                <div className="h-3 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{
                    width: `${occupancy}%`,
                    background: occupancy > 80 ? 'hsl(var(--destructive))' : occupancy > 50 ? 'hsl(var(--chart-3))' : 'hsl(var(--primary))'
                  }} />
                </div>
              </div>
            </CardContent>
          </Card>

          <StationMap
            stations={[station]}
            center={[station.latitude, station.longitude]}
            userLocation={{ latitude: userLat, longitude: userLng }}
            selectedStationId={station.id}
          />
        </div>

        <StarRating stationId={station.id} />
      </div>
    </DashboardLayout>
  );
}
