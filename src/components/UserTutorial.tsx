import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  MapPin,
  Zap,
  Clock,
  Mail,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  HelpCircle,
  Layers,
  Sparkles,
  X
} from 'lucide-react';

export interface TutorialStep {
  title: string;
  badge: string;
  icon: React.ElementType;
  color: string;
  description: string;
  highlights: string[];
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: 'Live GPS Tracking & Proximity',
    badge: 'Step 1 of 5 • Geolocation',
    icon: MapPin,
    color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
    description:
      'The application automatically detects your live GPS coordinates using real-time browser location. It dynamically recalculates exact driving distances to 50+ real EV stations across India.',
    highlights: [
      'Pulsing green live location indicator on top of the dashboard',
      'Instant distance calculation in kilometers (e.g., 2.1 km away)',
      'Continuous watchPosition keeps routes updated as you drive',
    ],
  },
  {
    title: 'Expanded Google Maps & Satellite 3D',
    badge: 'Step 2 of 5 • Maps & Routing',
    icon: Layers,
    color: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
    description:
      'Explore an enlarged interactive map with one-click toggles between Google Maps standard, Satellite 3D imagery, and Live Traffic overlays.',
    highlights: [
      'Color-coded pins: Green (available slots) and Red (fully occupied)',
      'Click any pin to view station details, drive time, and pricing',
      'Draws direct driving route polyline and links to Google Maps navigation app',
    ],
  },
  {
    title: 'AI Recommendation & Wait Time Prediction',
    badge: 'Step 3 of 5 • Machine Learning',
    icon: Sparkles,
    color: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
    description:
      'Powered by our multivariate Ridge Regression model trained on 5,000 EV charging records, the system scores and ranks the best stations in real-time.',
    highlights: [
      'Predicted queue wait time in minutes before you even arrive',
      'Composite AI Score (up to 99) factoring load, speed, and distance',
      'Sub-millisecond inference running directly in your browser',
    ],
  },
  {
    title: 'Slot Booking & Free Email Verification',
    badge: 'Step 4 of 5 • Booking & Emails',
    icon: Mail,
    color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
    description:
      'Reserve your charging slot in advance. Our dedicated local backend instantly validates slot availability, decrements capacity, and dispatches a confirmation email.',
    highlights: [
      'Select customized dates, start times, and charging durations',
      'Automatic email notification with full booking summary & QR ID',
      'Includes in-app Live Inbox to view delivered emails and OTP codes',
    ],
  },
  {
    title: 'Schedules & Station Owner Dashboard',
    badge: 'Step 5 of 5 • Timetable & Admin',
    icon: ShieldCheck,
    color: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/20',
    description:
      'Drivers can view their charging slots organized neatly into Today, Tomorrow, and Upcoming schedules. Station owners have dedicated admin controls.',
    highlights: [
      'Schedule timeline to avoid conflicting charging times',
      'One-click slot cancellation with automatic email notification',
      'Station owners can toggle station active status and manage live slots',
    ],
  },
];

/**
 * Inline Interactive Tutorial Guide Banner
 * Sits naturally in the page flow directly ABOVE the map.
 * Guaranteed ZERO overlap with map tiles, pins, or controls!
 */
export function UserTutorialGuide({
  onClose,
}: {
  onClose?: () => void;
}) {
  const [currentStep, setCurrentStep] = useState(0);

  const step = TUTORIAL_STEPS[currentStep];
  const Icon = step.icon;

  const handleNext = () => {
    if (currentStep < TUTORIAL_STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      localStorage.setItem('has_seen_ev_tutorial', 'true');
      onClose?.();
      setCurrentStep(0);
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleDismiss = () => {
    localStorage.setItem('has_seen_ev_tutorial', 'true');
    onClose?.();
  };

  return (
    <div className="rounded-2xl border border-primary/25 bg-gradient-to-br from-card via-card to-primary/5 shadow-md overflow-hidden transition-all duration-300">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 pb-3 border-b border-border/60 bg-muted/30">
        <div className="flex items-center gap-3">
          <div className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${step.color}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                {step.badge}
              </span>
              <span className="text-xs text-muted-foreground hidden md:inline">
                • Interactive Feature Guide
              </span>
            </div>
            <h3 className="text-base font-display font-bold mt-0.5 text-foreground">
              {step.title}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto">
          {/* Step dots */}
          <div className="flex items-center gap-1.5 mr-2">
            {TUTORIAL_STEPS.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrentStep(i)}
                aria-label={`Go to step ${i + 1}`}
                className={`h-2 rounded-full transition-all duration-300 ${
                  i === currentStep ? 'w-6 bg-primary' : 'w-2 bg-muted-foreground/30 hover:bg-muted-foreground/60'
                }`}
              />
            ))}
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleDismiss}
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
            title="Close Tutorial"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Guide Content */}
      <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-7 space-y-2">
          <p className="text-sm text-foreground/90 leading-relaxed">
            {step.description}
          </p>
          <div className="text-xs text-muted-foreground">
            Explore the live map and station cards below to see this feature in action!
          </div>
        </div>

        <div className="md:col-span-5 bg-background/60 rounded-xl p-3 border border-border/60 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Key Highlights
          </div>
          <div className="space-y-1.5">
            {step.highlights.map((h, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                <span className="text-foreground/80">{h}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="px-4 py-2.5 bg-muted/20 border-t border-border/50 flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDismiss}
          className="text-xs text-muted-foreground hover:text-foreground h-8"
        >
          Dismiss Guide
        </Button>

        <div className="flex items-center gap-2">
          {currentStep > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrev}
              className="h-8 text-xs gap-1 border-border"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Back
            </Button>
          )}

          <Button
            size="sm"
            onClick={handleNext}
            className="h-8 text-xs ev-gradient gap-1 font-semibold"
          >
            {currentStep === TUTORIAL_STEPS.length - 1 ? (
              <>Got it, Explore System!</>
            ) : (
              <>Next Step <ChevronRight className="h-3.5 w-3.5" /></>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function UserTutorialButton({
  onClick,
  active,
}: {
  onClick?: () => void;
  active?: boolean;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      className={`h-8 gap-1.5 text-xs font-semibold rounded-full transition-colors ${
        active
          ? 'bg-primary text-primary-foreground border-primary hover:bg-primary/90'
          : 'border-primary/30 text-primary hover:bg-primary/10'
      }`}
    >
      <HelpCircle className="h-3.5 w-3.5" />
      <span>{active ? 'Hide Guide' : 'Quick Tutorial'}</span>
    </Button>
  );
}

// Default export kept for compatibility
export default function UserTutorial({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!open) return null;
  return (
    <div className="mb-4">
      <UserTutorialGuide onClose={() => onOpenChange(false)} />
    </div>
  );
}
