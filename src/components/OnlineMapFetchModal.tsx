import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { useUserLocation } from '@/hooks/useUserLocation';
import { apiFetch } from '@/lib/api';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Globe, MapPin, Loader2, Sparkles, CheckCircle2 } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function OnlineMapFetchModal({ open, onOpenChange }: Props) {
  const { latitude: userLat, longitude: userLng } = useUserLocation();
  const queryClient = useQueryClient();

  const [selectedPreset, setSelectedPreset] = useState<string>('current');
  const [customQuery, setCustomQuery] = useState<string>('');
  const [radiusKm, setRadiusKm] = useState<number>(25);
  const [loading, setLoading] = useState<boolean>(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);

  const presets = [
    { id: 'current', label: '📍 My Live GPS Location', desc: `${userLat.toFixed(2)}°N, ${userLng.toFixed(2)}°E` },
    { id: 'delhi', label: '🏙️ Delhi NCR', desc: 'Central Delhi, Noida, Gurgaon' },
    { id: 'mumbai', label: '🏙️ Mumbai & Navi Mumbai', desc: 'BKC, Lower Parel, Powai, Thane' },
    { id: 'bengaluru', label: '🏙️ Bengaluru', desc: 'Whitefield, Koramangala, Indiranagar' },
    { id: 'hyderabad', label: '🏙️ Hyderabad', desc: 'Hitec City, Gachibowli, Madhapur' },
    { id: 'pune', label: '🏙️ Pune', desc: 'Hinjewadi, Viman Nagar, Baner' },
    { id: 'chennai', label: '🏙️ Chennai', desc: 'OMR Tidel, Velachery, Guindy' },
    { id: 'kolkata', label: '🏙️ Kolkata', desc: 'Salt Lake Sector V, New Town' },
    { id: 'ahmedabad', label: '🏙️ Ahmedabad & GIFT City', desc: 'SG Highway, Gandhinagar' },
    { id: 'jaipur', label: '🏙️ Jaipur', desc: 'Malviya Nagar, C-Scheme' },
    { id: 'highway', label: '🛣️ Expressways', desc: 'Yamuna, Mumbai-Pune, Blr-Mysore' },
  ];

  const handleFetch = async () => {
    setLoading(true);
    setResultMessage(null);

    try {
      let lat = userLat;
      let lng = userLng;
      let query = customQuery.trim();

      if (selectedPreset !== 'current' && !query) {
        query = selectedPreset;
      }

      const res = await apiFetch('/api/stations/fetch-online', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: selectedPreset === 'current' ? userLat : undefined,
          lng: selectedPreset === 'current' ? userLng : undefined,
          query: query || selectedPreset,
          radiusKm,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch online stations');
      }

      await queryClient.invalidateQueries({ queryKey: ['stations'] });
      setResultMessage(data.message || `Imported ${data.importedCount} verified stations from India EV Directory!`);
      toast.success(data.message || 'Stations successfully imported from India EV Directory & Maps!');
    } catch (err: any) {
      toast.error(err.message || 'Error fetching online map stations');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkSyncIndia = async () => {
    setLoading(true);
    setResultMessage(null);
    try {
      const res = await apiFetch('/api/stations/sync-india', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 40 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      await queryClient.invalidateQueries({ queryKey: ['stations'] });
      setResultMessage(data.message);
      toast.success(data.message);
    } catch (err: any) {
      toast.error(err.message || 'Sync failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-6 rounded-2xl border border-border/40 shadow-xl bg-card">
        <DialogHeader className="space-y-1.5 pb-2">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground">
                Fetch Charging Stations from Maps & India EV Directory
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Import real-world verified EV charging spots from Google Maps & BEE (Bureau of Energy Efficiency).
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Target Location Preset Picker */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-foreground">Select Target Area</Label>
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1 border border-border/30 rounded-xl bg-muted/20">
              {presets.map((p) => {
                const active = selectedPreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPreset(p.id);
                      setCustomQuery('');
                    }}
                    className={`p-2.5 rounded-lg text-left transition-all text-xs flex flex-col gap-0.5 border ${
                      active
                        ? 'bg-primary/10 border-primary/40 text-primary font-semibold shadow-xs'
                        : 'bg-card/70 border-border/30 hover:bg-muted/60 text-muted-foreground'
                    }`}
                  >
                    <span className="font-medium text-foreground">{p.label}</span>
                    <span className="text-[10px] opacity-75">{p.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Search Query Input */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-foreground">Or Enter Custom City / Landmark</Label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="e.g. Chandigarh, Lucknow, Goa, Kochi..."
                value={customQuery}
                onChange={(e) => {
                  setCustomQuery(e.target.value);
                  if (e.target.value) setSelectedPreset('custom');
                }}
                className="pl-9 h-9 text-xs rounded-lg border-border/40"
              />
            </div>
          </div>

          {/* Search Radius Slider */}
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between items-center text-xs">
              <span className="font-medium text-foreground">Search Radius</span>
              <span className="font-bold text-primary font-mono">{radiusKm} km</span>
            </div>
            <Slider
              value={[radiusKm]}
              onValueChange={(val) => setRadiusKm(val[0])}
              min={5}
              max={50}
              step={5}
              className="py-1"
            />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>5 km (Local)</span>
              <span>25 km (Metro Area)</span>
              <span>50 km (Regional)</span>
            </div>
          </div>

          {/* Result Alert if any */}
          {resultMessage && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{resultMessage}</span>
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border/30 justify-between items-center">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={loading}
            onClick={handleBulkSyncIndia}
            className="text-xs h-9 gap-1.5 border border-primary/20 bg-primary/10 hover:bg-primary/20 text-primary font-semibold w-full sm:w-auto"
            title="Fetch and store real verified stations from BEE API across all top Indian states"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            <span>Sync Top India States</span>
          </Button>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs h-9 border-border/40"
            >
              Close
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={loading}
              onClick={handleFetch}
              className="ev-gradient text-xs font-semibold h-9 px-4 gap-1.5 shadow-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Fetching...</span>
                </>
              ) : (
                <>
                  <Globe className="h-3.5 w-3.5" />
                  <span>Fetch for Area</span>
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
