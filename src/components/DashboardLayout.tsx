import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useRealtimeStations } from '@/hooks/useRealtimeStations';
import { useAuth } from '@/contexts/AuthContext';
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar
} from '@/components/ui/sidebar';
import { NavLink } from '@/components/NavLink';
import { Zap, LayoutDashboard, MapPin, CalendarCheck, Settings, Shield, BarChart3, User, Sun, Moon, Navigation, BatteryCharging, Leaf, LogIn, LogOut, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useTheme } from 'next-themes';

const userLinks = [
  { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboard },
  { title: 'Stations', url: '/stations', icon: MapPin },
  { title: 'Trip Planner', url: '/trip-planner', icon: Navigation },
  { title: 'Live Charging', url: '/live-session', icon: BatteryCharging },
  { title: 'Savings Calculator', url: '/savings-calculator', icon: Leaf },
  { title: 'My Bookings', url: '/bookings', icon: CalendarCheck },
  { title: 'Profile', url: '/profile', icon: User },
];

const adminLinks = [
  { title: 'Admin Panel', url: '/admin', icon: Shield },
  { title: 'Analytics', url: '/admin/analytics', icon: BarChart3 },
];

function AppSidebarContent() {
  const { state } = useSidebar();
  const collapsed = state === 'collapsed';
  const { theme, setTheme } = useTheme();
  const { user, isAdmin } = useAuth();
  const isOwner = isAdmin || user?.role === 'station_owner';

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarContent>
        <div className="p-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg ev-gradient flex items-center justify-center flex-shrink-0">
              <Zap className="h-4 w-4 text-primary-foreground" />
            </div>
            {!collapsed && <span className="font-display font-bold text-sidebar-foreground">EV Charge</span>}
          </Link>
        </div>

        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {userLinks.map(item => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink to={item.url} end className="hover:bg-sidebar-accent" activeClassName="bg-sidebar-accent text-sidebar-primary font-medium">
                      <item.icon className="mr-2 h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {isOwner && (
          <SidebarGroup>
            <SidebarGroupLabel>CPO Operations</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink to="/station-owner" end className="hover:bg-sidebar-accent" activeClassName="bg-sidebar-accent text-sidebar-primary font-medium">
                      <Building2 className="mr-2 h-4 w-4 text-emerald-500" />
                      {!collapsed && <span>Station Owner Portal</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {isAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel>Admin & Telemetry</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink to="/admin-panel" end className="hover:bg-sidebar-accent" activeClassName="bg-sidebar-accent text-sidebar-primary font-medium">
                      <Shield className="mr-2 h-4 w-4 text-emerald-500" />
                      {!collapsed && <span>Master Admin Panel</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                {adminLinks.map(item => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink to={item.url} end className="hover:bg-sidebar-accent" activeClassName="bg-sidebar-accent text-sidebar-primary font-medium">
                        <item.icon className="mr-2 h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <a
                      href="http://localhost:5000/"
                      target="_blank"
                      rel="noreferrer"
                      className="hover:bg-sidebar-accent flex items-center text-emerald-600 dark:text-emerald-400 font-semibold"
                    >
                      <Zap className="mr-2 h-4 w-4 text-emerald-500" />
                      {!collapsed && <span>Backend Cockpit ↗</span>}
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        <div className="mt-auto p-4 space-y-1">
          <Button variant="ghost" size="sm" className="w-full justify-start text-sidebar-foreground" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
            {!collapsed && (theme === 'dark' ? 'Light Mode' : 'Dark Mode')}
          </Button>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}

function MobileBottomNav() {
  const location = useLocation();
  const currentPath = location.pathname;

  const mobileNavItems = [
    { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboard },
    { title: 'Stations', url: '/stations', icon: MapPin },
    { title: 'Live Charge', url: '/live-session', icon: BatteryCharging },
    { title: 'Trip Plan', url: '/trip-planner', icon: Navigation },
    { title: 'Bookings', url: '/bookings', icon: CalendarCheck },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-md border-t border-border/60 py-1 px-1 flex justify-around items-center shadow-lg">
      {mobileNavItems.map((item) => {
        const isActive =
          currentPath === item.url ||
          (item.url !== '/dashboard' && currentPath.startsWith(item.url));
        return (
          <Link
            key={item.title}
            to={item.url}
            className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] py-1 px-1.5 rounded-lg transition-colors text-center ${
              isActive
                ? 'text-primary font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <item.icon
              className={`h-5 w-5 mb-0.5 ${
                isActive ? 'text-primary scale-110' : ''
              } transition-transform`}
            />
            <span className="text-[10px] leading-tight tracking-tight">
              {item.title}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  useRealtimeStations();
  const { user, signOut, isAdmin } = useAuth();

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebarContent />
        <div className="flex-1 flex flex-col min-w-0 max-w-full">
          <header className="h-14 flex items-center justify-between border-b border-border/40 px-3 sm:px-4 bg-card/80 backdrop-blur-sm sticky top-0 z-30">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-9 w-9 shrink-0" />
              <Link
                to="/dashboard"
                className="md:hidden flex items-center gap-1.5 font-display font-bold text-sm tracking-tight"
              >
                <div className="h-6 w-6 rounded ev-gradient flex items-center justify-center shrink-0">
                  <Zap className="h-3.5 w-3.5 text-primary-foreground" />
                </div>
                <span>EV Charge</span>
              </Link>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="http://localhost:5000/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 text-xs font-medium rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-all shrink-0"
                title="Open Built-in Backend Control System (Port 5000)"
              >
                <Zap className="h-3.5 w-3.5 fill-emerald-500/20" />
                <span className="hidden xs:inline">Backend</span>
                <span>CSMS</span>
                <span className="text-[10px] opacity-75 font-mono">5000 ↗</span>
              </a>

              {user?.role === 'station_owner' && (
                <Link
                  to="/station-owner"
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition-all"
                  title="Open Station Owner Operations Portal"
                >
                  <Building2 className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="truncate max-w-[120px]">{user.cpo || 'CPO Portal'}</span>
                </Link>
              )}

              {user ? (
                <div className="flex items-center gap-1.5">
                  <Link
                    to="/profile"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 hover:bg-muted text-xs font-medium text-foreground transition-colors max-w-[150px] truncate"
                    title={user.email}
                  >
                    <User className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="truncate">{user.full_name || user.email}</span>
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={signOut}
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                    title="Sign Out"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <Button asChild variant="ghost" size="sm" className="h-8 text-xs">
                    <Link to="/login">Sign In</Link>
                  </Button>
                  <Button asChild size="sm" className="ev-gradient text-xs font-semibold h-8 px-2.5">
                    <Link to="/signup">Sign Up</Link>
                  </Button>
                </div>
              )}
            </div>
          </header>
          <main className="flex-1 p-3 sm:p-4 md:p-6 pb-20 md:pb-6 min-w-0 max-w-full overflow-x-hidden">
            {children}
          </main>
          <MobileBottomNav />
        </div>
      </div>
    </SidebarProvider>
  );
}
