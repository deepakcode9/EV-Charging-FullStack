import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '@/integrations/supabase/client';

export function useRealtimeStations() {
  const qc = useQueryClient();

  useEffect(() => {
    // 1. Connect to backend CSMS Server-Sent Events (SSE) Hub
    let sse: EventSource | null = null;
    try {
      sse = new EventSource('/api/events/stream');

      // Ultra-fast in-memory cache update for single station updates (e.g. bay occupied, slot booked)
      const handleStationUpdate = (e: MessageEvent) => {
        try {
          const parsed = JSON.parse(e.data);
          const updatedStation = parsed?.data;
          if (updatedStation && updatedStation.id) {
            qc.setQueriesData({ queryKey: ['stations'] }, (old: any) => {
              if (!Array.isArray(old)) return old;
              return old.map((st: any) => (st.id === updatedStation.id ? { ...st, ...updatedStation } : st));
            });
            qc.setQueryData(['stations', updatedStation.id], (old: any) => {
              return old ? { ...old, ...updatedStation } : updatedStation;
            });
            return;
          }
        } catch {
          // fallback to invalidation if unparseable
        }
        qc.invalidateQueries({ queryKey: ['stations'] });
      };

      // Full invalidation for bulk discovery or regional sync events
      const handleBulkSync = () => {
        qc.invalidateQueries({ queryKey: ['stations'] });
      };

      sse.addEventListener('station_update', handleStationUpdate);
      sse.addEventListener('stations_discovered', handleBulkSync);
      sse.addEventListener('places_sync_completed', handleBulkSync);
      sse.addEventListener('india_sync_complete', handleBulkSync);
      sse.onmessage = handleStationUpdate;

      sse.onerror = () => {
        // SSE auto-reconnects in modern browsers
      };
    } catch {
      // ignore
    }

    // 2. Supabase Postgres Realtime Fallback
    let channel: any = null;
    if (isSupabaseConfigured) {
      try {
        channel = supabase
          .channel('stations-realtime')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'stations' },
            () => {
              qc.invalidateQueries({ queryKey: ['stations'] });
            }
          )
          .subscribe();
      } catch {
        // ignore
      }
    }

    return () => {
      if (sse) {
        sse.close();
      }
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [qc]);
}
