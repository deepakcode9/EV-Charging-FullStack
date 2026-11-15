import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { fallbackStations } from '@/data/fallbackStations';

export interface Station {
  id: string;
  name: string;
  location: string;
  latitude: number;
  longitude: number;
  total_slots: number;
  available_slots: number;
  charging_speed: string;
  current_load: number;
  price_per_unit: number;
  waiting_time: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Rich Bureau of Energy Efficiency (BEE) metadata
  operator?: string;
  ownership?: string;
  state?: string;
  state_code?: string;
  district?: string;
  city?: string;
  address?: string;
  max_power_kw?: number;
  power_output_kw?: number;
  standards?: string[];
  currents?: string[];
  vehicle_classes?: string[];
  total_chargers?: number;
  total_connectors?: number;
  chargers?: Array<{
    type: string;
    power_kw: number;
    connectors: number;
  }>;
  source?: string;
}

export interface IndiaStateMeta {
  name: string;
  code: string;
  iso?: string;
  type?: string;
  stations: number;
  chargers?: number;
  dc_stations?: number;
  car_fast_dc_stations?: number;
}

export interface IndiaOperatorMeta {
  name: string;
  stations: number;
  chargers?: number;
}

async function json<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await apiFetch(path, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Request failed');
  return body;
}

export function useStations(filters?: {
  state?: string;
  city?: string;
  operator?: string;
  vehicle?: string;
  speed?: string;
  available?: boolean;
  search?: string;
}) {
  const params = new URLSearchParams();
  if (filters?.state) params.set('state', filters.state);
  if (filters?.city) params.set('city', filters.city);
  if (filters?.operator) params.set('operator', filters.operator);
  if (filters?.vehicle) params.set('vehicle', filters.vehicle);
  if (filters?.speed) params.set('speed', filters.speed);
  if (filters?.available) params.set('available', 'true');
  if (filters?.search) params.set('search', filters.search);

  const queryStr = params.toString() ? `?${params.toString()}` : '';

  return useQuery({
    queryKey: ['stations', filters],
    queryFn: async () => {
      try {
        return await json<Station[]>(`/api/stations${queryStr}`);
      } catch (err) {
        console.warn('API stations fetch failed, loading bundled stations fallback:', err);
        try {
          const res = await fetch('/data/stations-bundle.json');
          if (res.ok) {
            const data = await res.json();
            return data as Station[];
          }
        } catch {
          // ignore
        }
        return fallbackStations as Station[];
      }
    },
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: (previousData) => previousData,
  });
}

export function useStation(id: string) {
  return useQuery({
    queryKey: ['stations', id],
    queryFn: () => json<Station>(`/api/stations/${encodeURIComponent(id)}`),
    enabled: !!id,
  });
}

export function useIndiaStates() {
  return useQuery({
    queryKey: ['india-states'],
    queryFn: () => json<{ success: boolean; count: number; data: IndiaStateMeta[] }>('/api/india/states'),
    staleTime: 1000 * 60 * 30, // 30 minutes cache
  });
}

export function useIndiaOperators() {
  return useQuery({
    queryKey: ['india-operators'],
    queryFn: () => json<{ success: boolean; count: number; data: IndiaOperatorMeta[] }>('/api/india/operators'),
    staleTime: 1000 * 60 * 30,
  });
}

export function useSyncIndiaStations() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body?: { state?: string; regions?: string[]; limit?: number }) =>
      json<{ success: boolean; message: string; importedCount: number; totalInDatabase: number }>('/api/stations/sync-india', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stations'] });
    },
  });
}

export function useCreateStation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Omit<Station, 'id' | 'created_at' | 'updated_at'>) =>
      json<Station>('/api/stations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['stations'] }),
  });
}

export function useUpdateStation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<Station> & { id: string }) =>
      json<Station>(`/api/stations/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['stations'] }),
  });
}

export function useDeleteStation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => json(`/api/stations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['stations'] }),
  });
}

export const useToggleStationStatus = useUpdateStation;
