import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sparkles,
  Info,
  Clock,
  MapPin,
  Zap,
  CheckCircle2,
  DollarSign,
  TrendingUp,
  Cpu,
  HelpCircle,
  X
} from 'lucide-react';
import { Station } from '@/hooks/useStations';
import { RecommendationResult } from '@/lib/ai-recommendation';

export interface AiScoreExplainerProps {
  score?: number;
  station?: Station;
  recommendation?: RecommendationResult;
}

export function AiScoreInfoButton({
  score,
  station,
  recommendation,
  className = '',
}: AiScoreExplainerProps & { className?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setOpen(true);
        }}
        className={`inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:text-primary/80 hover:underline transition-colors ${className}`}
        title="Click to see how AI calculated this score"
      >
        <Info className="h-3 w-3 shrink-0" />
        <span>How AI calculates this?</span>
      </button>

      <AiScoreExplainerModal
        open={open}
        onOpenChange={setOpen}
        score={score}
        station={station}
        recommendation={recommendation}
      />
    </>
  );
}

export default function AiScoreExplainerModal({
  open,
  onOpenChange,
  score = 88,
  station,
  recommendation,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & AiScoreExplainerProps) {
  const currentScore = recommendation?.stationScore ?? score;

  const weights = [
    {
      factor: 'Predicted Queue & Wait Time',
      weight: '35%',
      icon: Clock,
      color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
      description:
        'Uses our scikit-learn Ridge Regression model trained on 5,000 EV charging sessions. Analyzes current station occupancy, arrival velocity, and charging completion rates to predict wait times before you arrive.',
      stationVal: recommendation ? `${recommendation.predictedWaitingTime} min estimated wait` : 'Dynamic ML prediction',
    },
    {
      factor: 'Driver Proximity & Live Distance',
      weight: '25%',
      icon: MapPin,
      color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
      description:
        'Evaluates exact Haversine driving distance and real-time transit ETA from your GPS coordinates. Closer stations receive higher precedence to minimize battery drain.',
      stationVal: recommendation ? `${recommendation.distance} km away from you` : 'Real-time GPS proximity',
    },
    {
      factor: 'Charging Speed & Power Rating',
      weight: '20%',
      icon: Zap,
      color: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
      description:
        'Fast DC & Ultra chargers (60kW-150kW+) recharge EVs in 20-30 minutes and are awarded top scores over standard 7.4kW AC chargers.',
      stationVal: station ? `${station.charging_speed.toUpperCase()} Speed Rating` : 'Ultra/Fast DC Power',
    },
    {
      factor: 'Available Slot Capacity',
      weight: '15%',
      icon: CheckCircle2,
      color: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
      description:
        'Ratio of currently vacant charging plugs. Stations with more available slots ensure zero queue risk.',
      stationVal: station ? `${station.available_slots} of ${station.total_slots} plugs open` : 'Real-time bay capacity',
    },
    {
      factor: 'Electricity Cost per Unit',
      weight: '5%',
      icon: DollarSign,
      color: 'text-emerald-600 bg-emerald-600/10 border-emerald-600/20',
      description:
        'Assesses tariffs per kWh benchmarked against regional utility rates (₹8 - ₹16/unit).',
      stationVal: station ? `₹${station.price_per_unit} / kWh` : 'Cost efficiency factor',
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden rounded-2xl border-border bg-card max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary/15 via-accent/10 to-primary/5 p-6 pb-4 border-b border-border/60">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center gap-1.5">
              <Cpu className="h-3 w-3" /> Machine Learning Explainability
            </span>
            <Badge variant="outline" className="font-mono text-xs">
              Model: Ridge-Reg-v2
            </Badge>
          </div>

          <div className="flex items-center justify-between gap-4 mt-2">
            <div>
              <DialogTitle className="text-xl font-display font-bold">
                How AI Calculates the Score
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Multi-objective ranking based on 5 real-time parameters
              </DialogDescription>
            </div>

            {/* Score Pill */}
            <div className="shrink-0 text-center px-4 py-2 rounded-xl bg-card border border-primary/30 shadow-md">
              <div className="text-2xl font-display font-black text-primary leading-none">
                {currentScore}
              </div>
              <div className="text-[10px] font-bold text-muted-foreground uppercase mt-0.5">
                Composite Score
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Station Context Banner if provided */}
          {station && (
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-foreground">{station.name}</div>
                <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                  <MapPin className="h-3 w-3" /> {station.location}
                </div>
              </div>
              <Badge variant="secondary" className="text-xs font-mono">
                {station.available_slots} / {station.total_slots} Free
              </Badge>
            </div>
          )}

          {/* Model Formula Explanation */}
          <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-2">
            <div className="text-xs font-bold text-primary flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> Mathematical Formulation
            </div>
            <p className="text-xs text-foreground/80 font-mono bg-card/80 p-2 rounded border border-border/60 leading-relaxed">
              AI Score = (0.35 × WaitScore) + (0.25 × DistanceScore) + (0.20 × SpeedScore) + (0.15 × SlotRatio) + (0.05 × CostScore)
            </p>
            <p className="text-[11px] text-muted-foreground leading-normal">
              Scores range from <strong>0 to 99</strong>. A higher score guarantees minimal queue time, high charging speed, and maximum availability.
            </p>
          </div>

          {/* 5 Factors Breakdown List */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Weightage & Evaluation Factors:
            </div>

            {weights.map((w, idx) => {
              const WIcon = w.icon;
              return (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-border/70 bg-card hover:bg-muted/30 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className={`h-7 w-7 rounded-lg border flex items-center justify-center shrink-0 ${w.color}`}>
                        <WIcon className="h-3.5 w-3.5" />
                      </div>
                      <span className="text-xs font-bold text-foreground">{w.factor}</span>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs font-semibold text-primary">
                      {w.weight}
                    </Badge>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed pl-9">
                    {w.description}
                  </p>

                  <div className="pl-9 text-[11px] font-medium text-foreground/80 flex items-center gap-1.5 pt-0.5">
                    <span className="text-muted-foreground">Current Metric:</span>
                    <span className="font-semibold text-primary">{w.stationVal}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-muted/30 border-t border-border flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            Trained on 5,000 EV charging cycles
          </span>
          <Button size="sm" onClick={() => onOpenChange(false)} className="h-8 text-xs ev-gradient font-semibold">
            Understood
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
