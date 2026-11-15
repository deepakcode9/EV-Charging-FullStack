import { useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useUserBookings, useCancelBooking } from '@/hooks/useBookings';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CalendarCheck, Clock, MapPin, X, List, CalendarDays } from 'lucide-react';
import BookingStats from '@/components/BookingStats';
import ScheduleView from '@/components/ScheduleView';
import { toast } from 'sonner';
import { format } from 'date-fns';

export default function BookingsPage() {
  const { data: bookings, isLoading } = useUserBookings();
  const cancelBooking = useCancelBooking();

  const handleCancel = async (id: string) => {
    try {
      await cancelBooking.mutateAsync(id);
      toast.success('Booking cancelled. A cancellation email has been sent.');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">My Bookings</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">View and manage your charging bookings & slot reservations</p>
        </div>

        <BookingStats />

        <Tabs defaultValue="schedule">
          <TabsList className="bg-muted/50 p-1 border border-border/30 rounded-lg">
            <TabsTrigger value="schedule" className="gap-1.5 text-xs font-medium">
              <CalendarDays className="h-3.5 w-3.5" /> Schedule
            </TabsTrigger>
            <TabsTrigger value="all" className="gap-1.5 text-xs font-medium">
              <List className="h-3.5 w-3.5" /> All Bookings
            </TabsTrigger>
          </TabsList>

          <TabsContent value="schedule" className="mt-4">
            {isLoading ? (
              <div className="space-y-4">{[1, 2, 3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
            ) : (
              <ScheduleView bookings={bookings || []} />
            )}
          </TabsContent>

          <TabsContent value="all" className="mt-4">
            {isLoading ? (
              <div className="space-y-4">{[1, 2, 3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
            ) : !bookings?.length ? (
              <Card className="ev-surface border border-border/40 rounded-xl shadow-xs"><CardContent className="p-12 text-center text-muted-foreground text-xs">No bookings yet. Browse stations to book a charging slot.</CardContent></Card>
            ) : (
              <div className="space-y-2.5">
                {bookings.map(b => (
                  <Card key={b.id} className="ev-surface border border-border/40 rounded-xl shadow-xs hover:border-primary/30 transition-colors">
                    <CardContent className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <CalendarCheck className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-bold text-sm text-foreground">{b.stations?.name ?? 'Station'}</h3>
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <MapPin className="h-3 w-3 text-primary" /> {b.stations?.location ?? ''}
                          </p>
                          <div className="flex gap-3 mt-1 text-[11px] text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" /> {format(new Date(b.booking_time), 'MMM d, yyyy h:mm a')}
                            </span>
                            <span>•</span>
                            <span>{b.charging_duration} min</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={b.status === 'confirmed' ? 'default' : b.status === 'cancelled' ? 'destructive' : 'secondary'}
                          className={`text-xs ${b.status === 'confirmed' ? 'ev-gradient border-0 shadow-xs' : ''}`}>
                          {b.status}
                        </Badge>
                        {b.status === 'confirmed' && (
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleCancel(b.id)}>
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
