import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';

export interface Rating {
  id: string;
  user_id: string;
  station_id: string;
  rating: number;
  review: string | null;
  created_at: string;
}

export function useStationRatings(stationId: string) {
  return useQuery({
    queryKey: ['ratings', stationId],
    queryFn: async () => {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('station_ratings')
          .select('*')
          .eq('station_id', stationId)
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data as Rating[];
      }
      try {
        const res = await apiFetch(`/api/stations/${encodeURIComponent(stationId)}/reviews`);
        if (!res.ok) return [];
        const json = await res.json();
        return (json.reviews || []).map((r: any) => ({
          id: r.id || String(Math.random()),
          user_id: r.user_id || 'anonymous',
          station_id: stationId,
          rating: Number(r.rating) || 5,
          review: r.comment || r.review || null,
          created_at: r.created_at || new Date().toISOString()
        })) as Rating[];
      } catch {
        return [];
      }
    },
    enabled: !!stationId,
  });
}

export function useUserRating(stationId: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['ratings', stationId, user?.id],
    queryFn: async () => {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('station_ratings')
          .select('*')
          .eq('station_id', stationId)
          .eq('user_id', user!.id)
          .maybeSingle();
        if (error) throw error;
        return data as Rating | null;
      }
      try {
        const res = await apiFetch(`/api/stations/${encodeURIComponent(stationId)}/reviews`);
        if (!res.ok) return null;
        const json = await res.json();
        const found = (json.reviews || []).find((r: any) => r.user_id === user?.id || r.user_email === user?.email);
        if (!found) return null;
        return {
          id: found.id || 'usr-rating',
          user_id: user!.id,
          station_id: stationId,
          rating: Number(found.rating) || 5,
          review: found.comment || found.review || null,
          created_at: found.created_at || new Date().toISOString()
        } as Rating;
      } catch {
        return null;
      }
    },
    enabled: !!stationId && !!user,
  });
}

export function useSubmitRating() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { user_id: string; station_id: string; rating: number; review?: string }) => {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('station_ratings')
          .upsert(input, { onConflict: 'user_id,station_id' })
          .select()
          .single();
        if (error) throw error;
        return data;
      }
      const res = await apiFetch(`/api/stations/${encodeURIComponent(input.station_id)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: input.rating, comment: input.review })
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Failed to submit review');
      }
      return await res.json();
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['ratings', vars.station_id] });
    },
  });
}
