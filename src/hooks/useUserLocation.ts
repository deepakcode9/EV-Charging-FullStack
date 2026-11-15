import { useState, useEffect } from 'react';

export interface UserLocation {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  loading: boolean;
  error: string | null;
}

export function useUserLocation(): UserLocation {
  const [location, setLocation] = useState<UserLocation>({
    latitude: 28.6139, // Default: Delhi
    longitude: 77.2090,
    accuracy: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocation(prev => ({ ...prev, loading: false, error: 'Geolocation not supported' }));
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const newLat = position.coords.latitude;
        const newLng = position.coords.longitude;
        setLocation(prev => {
          // If already loaded and user has moved less than ~25 meters, maintain reference to prevent re-render cascades
          if (
            !prev.loading &&
            Math.abs(newLat - prev.latitude) < 0.00025 &&
            Math.abs(newLng - prev.longitude) < 0.00025
          ) {
            return prev;
          }
          return {
            latitude: newLat,
            longitude: newLng,
            accuracy: position.coords.accuracy,
            loading: false,
            error: null,
          };
        });
      },
      (error) => {
        setLocation(prev => ({
          ...prev,
          loading: false,
          error: error.message,
        }));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  return location;
}
