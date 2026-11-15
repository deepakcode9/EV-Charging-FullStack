import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {apiFetch} from '@/lib/api';
export interface Booking {
  id: string;
  user_id: string;
  station_id: string;
  booking_time: string;
  charging_duration: number;
  status: string;
  created_at: string;
  user_email?: string;
  user_name?: string;
  stations?: { name: string; location: string; price_per_unit: number };
  station_name?: string;
  station_location?: string;
  station_city?: string;
  station_cpo?: string;
}


async function json<T>(path:string,options?:RequestInit):Promise<T>{const response=await apiFetch(path,options);const body=await response.json();if(!response.ok)throw new Error(body.error||'Booking request failed');return body;}
export function useUserBookings(){const {user}=useAuth();return useQuery({queryKey:['bookings',user?.id],queryFn:()=>json<Booking[]>('/api/bookings'),enabled:!!user});}
export function useAllBookings(){const {user}=useAuth();return useQuery({queryKey:['bookings','all',user?.id],queryFn:()=>json<Booking[]>('/api/bookings'),enabled:!!user});}
export function useStationBookings(id:string){const {user}=useAuth();return useQuery({queryKey:['bookings','station',id,user?.id],queryFn:async()=>(await json<Booking[]>('/api/bookings')).filter(b=>b.station_id===id),enabled:!!id&&!!user});}
export interface CreateBookingInput {
  user_id?: string;
  user_name?: string;
  user_email?: string;
  station_id: string;
  booking_time: string;
  charging_duration: number;
  bay_number?: number;
  plug_type?: string;
  vehicle_type?: string;
}

export function useCreateBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (booking: CreateBookingInput) => {
      const result = await json<{ booking: Booking }>('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: booking.user_id,
          user_name: booking.user_name,
          user_email: booking.user_email,
          station_id: booking.station_id,
          booking_time: booking.booking_time,
          charging_duration: booking.charging_duration,
          bay_number: booking.bay_number,
          plug_type: booking.plug_type,
          vehicle_type: booking.vehicle_type
        })
      });
      return result.booking;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] });
      qc.invalidateQueries({ queryKey: ['stations'] });
    }
  });
}
export function useCancelBooking(){const qc=useQueryClient();return useMutation({mutationFn:(id:string)=>json('/api/bookings/'+encodeURIComponent(id)+'/cancel',{method:'POST'}),onSuccess:()=>{qc.invalidateQueries({queryKey:['bookings']});qc.invalidateQueries({queryKey:['stations']});}});}
