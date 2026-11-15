-- Create booking_notifications table to track all email notifications
CREATE TABLE IF NOT EXISTS public.booking_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  notification_type TEXT NOT NULL CHECK (notification_type IN ('confirmed', 'cancelled', 'reminder')),
  email_subject TEXT NOT NULL,
  email_body TEXT NOT NULL,
  sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.booking_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notifications" ON public.booking_notifications
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.bookings b WHERE b.id = booking_notifications.booking_id AND b.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all notifications" ON public.booking_notifications
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "System can insert notifications" ON public.booking_notifications
  FOR INSERT WITH CHECK (true);

-- Add user_email column to bookings for easier querying
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS user_email TEXT;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS user_name TEXT;

-- Create booking_schedules view for schedule management
CREATE OR REPLACE VIEW public.booking_schedules AS
SELECT 
  b.id,
  b.user_id,
  b.user_email,
  b.user_name,
  b.station_id,
  s.name as station_name,
  s.location as station_location,
  b.booking_time,
  b.booking_time + (b.charging_duration || ' minutes')::interval as end_time,
  b.charging_duration,
  b.status,
  b.created_at,
  s.charging_speed,
  s.price_per_unit
FROM public.bookings b
JOIN public.stations s ON b.station_id = s.id;
