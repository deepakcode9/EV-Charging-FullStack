import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Zap, MapPin, Clock, Shield, ChevronRight, Sun, Moon, Sparkles, Navigation, Gauge, BatteryCharging } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from 'next-themes';
import { useStations } from '@/hooks/useStations';

export default function HomePage() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const { data: stations } = useStations();

  const features = [
    {
      icon: MapPin,
      title: 'Real-time Station Network',
      desc: '100+ verified charging hubs across Delhi NCR, Mumbai, Bengaluru, Hyderabad, and major highways with live bay occupancy.'
    },
    {
      icon: Clock,
      title: 'Predictive Wait Times',
      desc: 'Smart load analytics predict queue duration, live charging speed (up to 240kW DC), and optimal arrival times.'
    },
    {
      icon: Shield,
      title: 'Guaranteed Slot Booking',
      desc: 'Reserve a specific charging bay in advance with digital GST tax receipts and hassle-free wallet payments.'
    },
  ];

  const highlights = [
    { label: 'Verified Stations', value: stations?.length ? `${stations.length.toLocaleString()}+` : '100+' },
    { label: 'Max Fast Charging', value: '240 kW' },
    { label: 'Wait Time Accuracy', value: '94%' },
    { label: 'Live Bay Telemetry', value: 'OCPP 2.0.1' },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Navbar */}
      <nav className="border-b border-border/40 bg-card/80 backdrop-blur-md sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between h-14 px-4 max-w-6xl">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg ev-gradient flex items-center justify-center shadow-sm">
              <Zap className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-lg font-bold tracking-tight">EV Charge</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button asChild variant="ghost" size="sm" className="h-8 text-xs font-medium">
              <Link to="/login">Sign In</Link>
            </Button>
            <Button asChild size="sm" className="ev-gradient text-xs font-semibold h-8 px-3.5 shadow-sm">
              <Link to="/dashboard">Go to Dashboard <ChevronRight className="ml-1 h-3.5 w-3.5" /></Link>
            </Button>
          </div>
        </div>
      </nav>

      {/* Sleek, Balanced Hero Section */}
      <section className="container mx-auto px-4 py-10 md:py-14 text-center max-w-4xl">
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          {/* Top Pill Badge */}
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary mb-4 shadow-xs">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI-Driven Charging Management & Live Transit Hub</span>
          </div>

          {/* Heading */}
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight mb-3 leading-tight">
            Smart EV Charging <span className="ev-gradient-text">Made Simple</span>
          </h1>

          {/* Subtitle */}
          <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto mb-6 leading-relaxed">
            Locate high-speed EV chargers near you, check live slot availability in real time, 
            predict wait times, and reserve your charging bay seamlessly.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 mb-8">
            <Button size="default" asChild className="ev-gradient text-xs sm:text-sm font-semibold h-10 px-6 shadow-sm">
              <Link to="/dashboard">
                Find Charging Stations <ChevronRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
            <Button size="default" variant="outline" asChild className="text-xs sm:text-sm font-medium h-10 px-5 border-border/60 hover:bg-muted/50">
              <Link to="/trip-planner">
                <Navigation className="mr-1.5 h-3.5 w-3.5 text-primary" /> Trip Planner
              </Link>
            </Button>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto pt-2">
            {highlights.map((h) => (
              <div key={h.label} className="rounded-xl bg-card/60 border border-border/40 p-3 shadow-xs">
                <div className="text-lg sm:text-xl font-bold text-foreground">{h.value}</div>
                <div className="text-[11px] text-muted-foreground font-medium">{h.label}</div>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* Feature Pillars */}
      <section className="container mx-auto px-4 pb-16 max-w-5xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: i * 0.1 }}
              className="rounded-xl border border-border/40 bg-card/70 p-5 shadow-xs hover:border-primary/30 transition-all"
            >
              <div className="h-10 w-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center mb-3.5">
                <f.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="text-base font-semibold mb-1.5 text-foreground">{f.title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/40 py-6 bg-card/40">
        <div className="container mx-auto px-4 text-center text-xs text-muted-foreground max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 EV Charge Management System. Built for next-generation mobility.</span>
          <div className="flex items-center gap-4 text-xs font-medium">
            <Link to="/stations" className="hover:text-primary transition-colors">Stations</Link>
            <Link to="/trip-planner" className="hover:text-primary transition-colors">Trip Planner</Link>
            <Link to="/savings-calculator" className="hover:text-primary transition-colors">Savings</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
