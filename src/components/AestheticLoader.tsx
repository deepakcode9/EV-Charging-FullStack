import React from 'react';
import { Zap } from 'lucide-react';

export interface AestheticLoaderProps {
  message?: string;
  subMessage?: string;
  fullScreen?: boolean;
}

export default function AestheticLoader({
  message = 'Loading EV Charge Network...',
  subMessage = 'Fetching live telemetry & real-time slot availability',
  fullScreen = false,
}: AestheticLoaderProps) {
  const content = (
    <div className="flex flex-col items-center justify-center p-8 text-center space-y-4">
      {/* Glowing Pulsing Energy Orb */}
      <div className="relative flex items-center justify-center">
        {/* Outer ambient wave */}
        <div className="absolute h-24 w-24 rounded-full bg-primary/20 blur-xl animate-pulse" />
        
        {/* Rotating dash ring */}
        <div className="h-16 w-16 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
        
        {/* Core glowing badge */}
        <div className="absolute h-11 w-11 rounded-xl ev-gradient flex items-center justify-center shadow-lg shadow-primary/30">
          <Zap className="h-6 w-6 text-primary-foreground animate-pulse" />
        </div>
      </div>

      {/* Aesthetic shimmer text */}
      <div className="space-y-1">
        <h3 className="font-display font-bold text-base bg-gradient-to-r from-foreground via-primary to-foreground bg-clip-text text-transparent animate-pulse">
          {message}
        </h3>
        <p className="text-xs text-muted-foreground font-medium">
          {subMessage}
        </p>
      </div>

      {/* Progress pill shimmer */}
      <div className="w-36 h-1 rounded-full bg-muted overflow-hidden relative">
        <div className="h-full bg-primary rounded-full animate-progress" />
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-md">
        {content}
      </div>
    );
  }

  return (
    <div className="w-full flex items-center justify-center py-12 rounded-2xl border border-border/50 bg-card/40 backdrop-blur-sm">
      {content}
    </div>
  );
}
