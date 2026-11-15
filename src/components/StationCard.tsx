import React, { memo } from 'react';
import { Station } from '@/hooks/useStations';
import { RecommendationResult } from '@/lib/ai-recommendation';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MapPin, Zap, Clock, DollarSign, Star, Navigation, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AiScoreInfoButton } from '@/components/AiScoreExplainerModal';
import { getStationFeatureMeta } from '@/lib/stationFeatures';

interface Props {
  station: Station;
  recommendation?: RecommendationResult;
  isTop?: boolean;
}

function StationCard({ station, recommendation, isTop }: Props) {
  const occupancy = Math.round((1 - station.available_slots / station.total_slots) * 100);
  const dist = recommendation?.distance ?? 4.8;
  const etaMinutes = Math.max(5, Math.round(dist * 2.2));
  const meta = getStationFeatureMeta(station);

  return (
    <Card className={`ev-surface hover:border-primary/40 transition-all relative border border-border/40 shadow-xs rounded-xl ${isTop ? 'ring-2 ring-primary/40' : ''}`}>
      {isTop && !meta.isTwoWheelerOnly && (recommendation?.stationScore ?? 0) > 0 && (
        <div className="absolute -top-3 left-4 z-10">
          <Badge className="ev-gradient border-0 gap-1 text-[11px] shadow-sm font-semibold">
            <Star className="h-3 w-3" /> AI Recommended
          </Badge>
        </div>
      )}
      <CardContent className="p-3.5 sm:p-4 pt-4 sm:pt-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <Link to={`/book/${station.id}`} className="hover:text-primary transition-colors">
              <h3 className="font-bold text-base leading-snug text-foreground">{station.name}</h3>
            </Link>
            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
              <MapPin className="h-3.5 w-3.5 text-primary shrink-0" /> {station.location}
            </p>
            <div className="flex flex-wrap items-center gap-1 mt-1">
              {station.operator && (
                <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold">
                  <span>⚡ {station.operator}</span>
                  {station.max_power_kw && <span>• {station.max_power_kw} kW</span>}
                  {station.city && <span>• {station.city}</span>}
                </div>
              )}
              <div className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                meta.isTwoWheelerOnly
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25'
                  : meta.isCarFastCharge
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25'
                  : 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/25'
              }`}>
                <span>{meta.vehicleBadgeText}</span>
              </div>
            </div>
          </div>
          {recommendation && (
            <div className="text-right flex flex-col items-end shrink-0">
              <div className="text-2xl font-extrabold text-primary leading-tight">{recommendation.stationScore}</div>
              <div className="text-[10px] text-muted-foreground font-medium">AI Score</div>
              <AiScoreInfoButton
                score={recommendation.stationScore}
                station={station}
                recommendation={recommendation}
                className="mt-0.5"
              />
            </div>
          )}
        </div>

        {/* Live Transit ETA Banner */}
        <div className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-medium">
          <div className="flex items-center gap-1.5">
            <Navigation className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Transit: <strong>~{etaMinutes} Mins Drive</strong></span>
          </div>
          <span className="font-mono text-[11px] text-muted-foreground">{dist.toFixed(1)} km away</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>{station.available_slots}/{station.total_slots} slots open</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-accent shrink-0" />
            <span>{recommendation?.predictedWaitingTime ?? station.waiting_time} min wait</span>
          </div>
          <div className="flex items-center gap-1.5">
            <DollarSign className="h-3.5 w-3.5 text-chart-3 shrink-0" />
            <span>₹{station.price_per_unit}/unit</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge variant="outline" className="text-[10px] capitalize px-1.5 py-0 border-border/40 font-medium">{station.charging_speed}</Badge>
          </div>
        </div>

        {/* Occupancy bar */}
        <div>
          <div className="flex justify-between text-[11px] text-muted-foreground mb-1">
            <span>Occupancy</span>
            <span className="font-mono font-medium">{occupancy}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted/70 overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${occupancy}%`,
                background: occupancy > 80 ? 'hsl(var(--destructive))' : occupancy > 50 ? 'hsl(var(--chart-3))' : 'hsl(var(--primary))'
              }}
            />
          </div>
        </div>

        {/* Plug Types & Station Amenities */}
        <div className="space-y-1.5 pt-1.5 border-t border-border/25 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-muted-foreground font-medium text-[10px]">Plugs:</span>
            {meta.connectors.map((c) => (
              <span
                key={c}
                className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-[10px] font-semibold border border-primary/20"
              >
                🔌 {c}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-muted-foreground font-medium text-[10px]">Amenities:</span>
            {meta.amenities.slice(0, 3).map((a) => (
              <span
                key={a.id}
                className="px-1.5 py-0.5 rounded bg-muted/50 text-muted-foreground text-[10px] border border-border/30"
              >
                {a.icon} {a.label}
              </span>
            ))}
          </div>
        </div>

        {/* Quick Slot Bay Selection Chips */}
        <div className="space-y-1.5 pt-1 border-t border-border/25">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="font-semibold text-foreground">Select Bay:</span>
            <span className="text-[10px] text-primary font-medium">1-Click Reserve</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: Math.min(4, station.total_slots) }).map((_, i) => {
              const isAvail = i < station.available_slots;
              return (
                <Link
                  key={i}
                  to={`/book/${station.id}?bay=${i + 1}`}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-all border ${
                    isAvail
                      ? 'bg-primary/10 text-primary border-primary/25 hover:bg-primary/20'
                      : 'bg-muted/30 text-muted-foreground/60 border-border/30 opacity-60'
                  }`}
                >
                  Bay {i + 1} {isAvail ? '⚡ Open' : '🔒 In Use'}
                </Link>
              );
            })}
            {station.total_slots > 4 && (
              <Link
                to={`/book/${station.id}`}
                className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-muted/50 text-muted-foreground hover:text-foreground border border-border/30"
              >
                +{station.total_slots - 4} more
              </Link>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 pt-1">
          <Button asChild variant="outline" size="sm" className="flex-1 text-xs h-8 px-2 border-border/40">
            <Link to={`/stations/${station.id}`}>Details</Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="h-8 px-2.5 text-xs border-border/40 hover:bg-muted shrink-0" title="Open Google Maps Route">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${station.latitude},${station.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Navigation className="h-3 w-3 text-blue-500" />
            </a>
          </Button>
          <Button asChild size="sm" className="flex-1 ev-gradient text-xs font-semibold h-8 px-2 shadow-xs">
            <Link to={`/book/${station.id}`}>
              Book <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default memo(StationCard);
