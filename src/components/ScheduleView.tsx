import { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CalendarCheck, Clock, MapPin, User } from 'lucide-react';
import { format, isToday, isTomorrow, isThisWeek } from 'date-fns';
import type { Booking } from '@/hooks/useBookings';

interface ScheduleViewProps {
  bookings: Booking[];
  showUser?: boolean;
}

export default function ScheduleView({ bookings, showUser = false }: ScheduleViewProps) {
  const grouped = useMemo(() => {
    const groups: Record<string, Booking[]> = {};
    const now = new Date();

    const upcoming = bookings
      .filter(b => b.status === 'confirmed' && new Date(b.booking_time) >= now)
      .sort((a, b) => new Date(a.booking_time).getTime() - new Date(b.booking_time).getTime());

    upcoming.forEach(b => {
      const date = new Date(b.booking_time);
      let label: string;
      if (isToday(date)) label = '📅 Today';
      else if (isTomorrow(date)) label = '📅 Tomorrow';
      else if (isThisWeek(date)) label = `📅 ${format(date, 'EEEE')}`;
      else label = `📅 ${format(date, 'MMM d, yyyy')}`;

      if (!groups[label]) groups[label] = [];
      groups[label].push(b);
    });

    return groups;
  }, [bookings]);

  if (Object.keys(grouped).length === 0) {
    return (
      <Card className="ev-surface">
        <CardContent className="p-8 text-center text-muted-foreground">
          <CalendarCheck className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p>No upcoming schedules</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {Object.entries(grouped).map(([label, items]) => (
        <div key={label}>
          <h3 className="text-sm font-semibold text-muted-foreground mb-2">{label}</h3>
          <div className="space-y-2">
            {items.map(b => (
              <Card key={b.id} className="ev-surface hover:border-primary/20 transition-colors">
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Clock className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="font-semibold">{b.stations?.name || 'Station'}</div>
                        <div className="text-sm text-muted-foreground flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> {b.stations?.location || ''}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {format(new Date(b.booking_time), 'h:mm a')} • {b.charging_duration} min
                        </div>
                        {showUser && b.user_name && (
                          <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <User className="h-3 w-3" /> {b.user_name} ({b.user_email})
                          </div>
                        )}
                      </div>
                    </div>
                    <Badge className="ev-gradient border-0">Confirmed</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
