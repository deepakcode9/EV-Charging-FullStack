import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Shield,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  User,
  Users,
  Zap,
  MapPin,
  Car,
  Activity,
  Layers,
  Search,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  LogOut,
  RefreshCw,
  ExternalLink,
  Sun,
  Moon,
  BarChart3,
  Sliders,
} from 'lucide-react';
import { EV_VEHICLES } from '@/data/evVehicles';
import { toast } from 'sonner';
import { useTheme } from 'next-themes';

interface AdminUserRecord {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  status: string;
  vehicle_details?: string;
  created_at?: string;
  last_login_at?: string | null;
}

interface AdminSystemStats {
  total_users: number;
  total_stations: number;
  total_bookings: number;
  active_charging_sessions: number;
  total_energy_kwh: number;
  sync_status: string;
  last_sync: string | null;
}

export default function AdminPanelPage() {
  const { admin, isAdmin, adminLogin, adminLogout } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  // Login form state
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Admin Data state
  const [stats, setStats] = useState<AdminSystemStats | null>(null);
  const [usersList, setUsersList] = useState<AdminUserRecord[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState('overview');

  // Load Admin Data when authenticated
  const fetchAdminData = async () => {
    try {
      setIsLoadingData(true);
      const [statsRes, usersRes] = await Promise.all([
        apiFetch('/api/admin/stats'),
        apiFetch('/api/admin/users'),
      ]);

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData.stats);
      }
      if (usersRes.ok) {
        const usersData = await usersRes.json();
        setUsersList(usersData.users || []);
      }
    } catch {
      // Backend may be offline
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      fetchAdminData();
    }
  }, [isAdmin]);

  // Handle Admin Login
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (!adminId.trim() || !password) {
      setLoginError('Please enter both Admin ID and Master Password.');
      return;
    }

    try {
      setIsLoggingIn(true);
      const { error } = await adminLogin(adminId.trim(), password);
      if (error) {
        setLoginError(error.message);
        toast.error(error.message);
        return;
      }

      toast.success('Master Administrator Authenticated. Complete access granted.');
      setPassword('');
      fetchAdminData();
    } catch (err: any) {
      setLoginError(err.message || 'Authentication failed.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Handle User Role Change
  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      const res = await apiFetch(`/api/admin/users/${userId}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`User role updated to ${newRole}`);
        setUsersList((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
        );
      } else {
        toast.error(data.error || 'Failed to update role');
      }
    } catch {
      toast.error('Network error updating user role');
    }
  };

  // Handle User Deletion
  const handleDeleteUser = async (userId: string, userName: string) => {
    if (!window.confirm(`Are you sure you want to delete user "${userName}"?`)) {
      return;
    }

    try {
      const res = await apiFetch(`/api/admin/users/${userId}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success('User deleted successfully');
        setUsersList((prev) => prev.filter((u) => u.id !== userId));
      } else {
        toast.error(data.error || 'Failed to delete user');
      }
    } catch {
      toast.error('Network error deleting user');
    }
  };

  // Filtered users
  const filteredUsers = useMemo(() => {
    return usersList.filter((u) => {
      const matchesSearch =
        !userSearch.trim() ||
        u.full_name?.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.email?.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.phone?.includes(userSearch);
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [usersList, userSearch, roleFilter]);

  // ─────────────────────────────────────────────────────────────
  // VIEW 1: PRIVATE ADMIN AUTHENTICATION TERMINAL (UNAUTHENTICATED)
  // ─────────────────────────────────────────────────────────────
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex flex-col justify-between relative overflow-hidden">
        {/* Subtle security mesh gradient */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

        <header className="border-b border-border/40 bg-card/60 backdrop-blur-md px-4 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-zinc-900 border border-zinc-700 flex items-center justify-center text-white shadow-xs">
              <Shield className="h-4 w-4 text-emerald-400" />
            </div>
            <span className="font-display font-bold text-sm tracking-tight text-foreground">
              EV Charge Internal Network
            </span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-sm space-y-4">
            <Card className="ev-surface border-border shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-600 via-amber-500 to-emerald-600" />

              <CardHeader className="text-center pb-3 pt-6">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-zinc-900/90 border border-zinc-700 flex items-center justify-center text-emerald-400 shadow-md mb-2">
                  <Lock className="h-6 w-6" />
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-destructive/10 border border-destructive/30 text-[10px] font-semibold text-destructive mx-auto mb-1">
                  <ShieldCheck className="h-3 w-3" /> RESTRICTED ADMINISTRATIVE ACCESS
                </div>
                <CardTitle className="text-xl font-display font-bold text-foreground">
                  Master Admin Console
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Enter predefined Administrator ID and Master Password to unlock website management tools.
                </CardDescription>
              </CardHeader>

              <CardContent>
                {loginError && (
                  <div className="p-3 mb-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <form onSubmit={handleAdminLogin} className="space-y-3.5">
                  <div className="space-y-1">
                    <Label htmlFor="adminId" className="text-xs font-semibold text-foreground">
                      Admin ID
                    </Label>
                    <div className="relative">
                      <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="adminId"
                        type="text"
                        placeholder="Configured Admin ID"
                        value={adminId}
                        onChange={(e) => setAdminId(e.target.value)}
                        className="pl-9 text-xs h-9 font-mono bg-background/80"
                        autoComplete="username"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="adminPassword" className="text-xs font-semibold text-foreground">
                      Master Password
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="adminPassword"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Master administrative password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="pl-9 pr-10 text-xs h-9 bg-background/80"
                        autoComplete="current-password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoggingIn}
                    className="w-full bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-emerald-600 dark:hover:bg-emerald-700 font-bold text-xs h-9 shadow-md mt-2"
                  >
                    {isLoggingIn ? (
                      <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    ) : (
                      'Authenticate Administrator'
                    )}
                  </Button>
                </form>

                <div className="mt-4 pt-3 border-t border-border/60 text-center text-[11px] text-muted-foreground">
                  <span>Protected by Role-Based Authorization & Session Lockout</span>
                </div>
              </CardContent>
            </Card>

            <div className="text-center">
              <Link to="/" className="text-xs text-muted-foreground hover:text-foreground">
                ← Return to Public Website
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // VIEW 2: FULL MASTER ADMIN MANAGEMENT SUITE (AUTHENTICATED)
  // ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Admin Top Command Header */}
      <header className="border-b border-border/60 bg-card/80 backdrop-blur-md sticky top-0 z-30 px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-zinc-900 dark:bg-emerald-600 flex items-center justify-center text-white shadow-xs">
            <Shield className="h-4 w-4 text-emerald-400 dark:text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-sm text-foreground">
                EV Charge Master Control Center
              </span>
              <Badge variant="outline" className="border-emerald-500/40 text-emerald-600 dark:text-emerald-400 text-[10px] py-0 px-2">
                Root Admin: {admin?.adminId || 'admin'}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchAdminData}
            disabled={isLoadingData}
            className="h-8 text-xs gap-1.5"
            title="Refresh All Metrics"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>

          <Button asChild variant="outline" size="sm" className="h-8 text-xs gap-1.5">
            <Link to="/dashboard">
              <span>View User App</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </Button>

          <Button
            variant="destructive"
            size="sm"
            onClick={adminLogout}
            className="h-8 text-xs gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout</span>
          </Button>
        </div>
      </header>

      {/* Main Admin Workspace Area */}
      <main className="flex-1 p-4 md:p-6 max-w-7xl mx-auto w-full space-y-6">
        {/* Navigation Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
          <div className="flex items-center justify-between overflow-x-auto pb-1 no-scrollbar">
            <TabsList className="bg-card border border-border p-1">
              <TabsTrigger value="overview" className="text-xs gap-1.5">
                <BarChart3 className="h-3.5 w-3.5" /> Overview & Web
              </TabsTrigger>
              <TabsTrigger value="users" className="text-xs gap-1.5">
                <Users className="h-3.5 w-3.5" /> User Management ({usersList.length})
              </TabsTrigger>
              <TabsTrigger value="stations" className="text-xs gap-1.5">
                <MapPin className="h-3.5 w-3.5" /> Charging Stations
              </TabsTrigger>
              <TabsTrigger value="vehicles" className="text-xs gap-1.5">
                <Car className="h-3.5 w-3.5" /> EV Vehicle DB
              </TabsTrigger>
              <TabsTrigger value="telemetry" className="text-xs gap-1.5">
                <Activity className="h-3.5 w-3.5" /> Live Charging Records
              </TabsTrigger>
            </TabsList>
          </div>

          {/* TAB 1: OVERVIEW & WEBSITE MANAGEMENT */}
          <TabsContent value="overview" className="space-y-5">
            {/* KPI Cards Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card className="ev-surface border-border shadow-xs">
                <CardContent className="p-4 space-y-1">
                  <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                    <Users className="h-3.5 w-3.5 text-primary" /> Total Registered Users
                  </span>
                  <div className="text-2xl font-mono font-bold text-foreground">
                    {stats?.total_users ?? usersList.length}
                  </div>
                  <span className="text-[10px] text-muted-foreground">Authenticated Driver Accounts</span>
                </CardContent>
              </Card>

              <Card className="ev-surface border-border shadow-xs">
                <CardContent className="p-4 space-y-1">
                  <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                    <MapPin className="h-3.5 w-3.5 text-emerald-500" /> Active Charging Hubs
                  </span>
                  <div className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {stats?.total_stations?.toLocaleString() ?? '29,180'}
                  </div>
                  <span className="text-[10px] text-muted-foreground">All-India Verified Network</span>
                </CardContent>
              </Card>

              <Card className="ev-surface border-border shadow-xs">
                <CardContent className="p-4 space-y-1">
                  <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                    <Activity className="h-3.5 w-3.5 text-blue-500" /> Live Charging Sessions
                  </span>
                  <div className="text-2xl font-mono font-bold text-blue-600 dark:text-blue-400">
                    {stats?.active_charging_sessions ?? 0}
                  </div>
                  <span className="text-[10px] text-muted-foreground">Active OCPP Meter Connections</span>
                </CardContent>
              </Card>

              <Card className="ev-surface border-border shadow-xs">
                <CardContent className="p-4 space-y-1">
                  <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                    <Zap className="h-3.5 w-3.5 text-amber-500" /> Energy Dispensed
                  </span>
                  <div className="text-2xl font-mono font-bold text-foreground">
                    {stats?.total_energy_kwh ?? 0} <span className="text-xs font-normal text-muted-foreground">kWh</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">Zero Emission Clean Power</span>
                </CardContent>
              </Card>
            </div>

            {/* Quick Management Actions & Links */}
            <Card className="ev-surface border-border shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-display flex items-center gap-2">
                  <Sliders className="h-4.5 w-4.5 text-primary" /> Website & Infrastructure Management
                </CardTitle>
                <CardDescription className="text-xs">
                  Administrative shortcuts to deep telemetry cockpits, Swagger OpenAPI documentation, and analytics.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Link
                  to="/admin"
                  className="p-3.5 rounded-xl bg-card border border-border hover:border-primary/50 transition-all flex items-center justify-between group"
                >
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-foreground block group-hover:text-primary transition-colors">
                      Station Table & Slots
                    </span>
                    <span className="text-[11px] text-muted-foreground block">
                      Manage all 29,180 charging stations
                    </span>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </Link>

                <Link
                  to="/admin/analytics"
                  className="p-3.5 rounded-xl bg-card border border-border hover:border-primary/50 transition-all flex items-center justify-between group"
                >
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-foreground block group-hover:text-primary transition-colors">
                      Business Analytics
                    </span>
                    <span className="text-[11px] text-muted-foreground block">
                      Load trends, revenue, and utilization
                    </span>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </Link>

                <a
                  href="http://localhost:5000/api/docs"
                  target="_blank"
                  rel="noreferrer"
                  className="p-3.5 rounded-xl bg-card border border-border hover:border-primary/50 transition-all flex items-center justify-between group"
                >
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-foreground block group-hover:text-primary transition-colors">
                      Interactive OpenAPI Specs
                    </span>
                    <span className="text-[11px] text-muted-foreground block">
                      Inspect backend endpoints in Swagger
                    </span>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </a>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2: USER MANAGEMENT */}
          <TabsContent value="users" className="space-y-4">
            <Card className="ev-surface border-border shadow-xs">
              <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-display flex items-center gap-2">
                    <Users className="h-4.5 w-4.5 text-primary" /> Registered User Accounts
                  </CardTitle>
                  <CardDescription className="text-xs">
                    View, filter, manage roles, and administrate registered driver and operator accounts.
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Search name, email, phone..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="pl-8 text-xs h-8 w-44 sm:w-56 bg-background"
                    />
                  </div>

                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="h-8 text-xs rounded-md border border-input bg-background px-2 text-foreground"
                  >
                    <option value="all">All Roles</option>
                    <option value="user">User</option>
                    <option value="driver">Driver</option>
                    <option value="station_owner">Station Owner</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted/50 border-y border-border text-muted-foreground">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">User Details</th>
                        <th className="py-2.5 px-4 font-semibold">Mobile Number</th>
                        <th className="py-2.5 px-4 font-semibold">Role</th>
                        <th className="py-2.5 px-4 font-semibold">Status</th>
                        <th className="py-2.5 px-4 font-semibold">Vehicle</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center py-8 text-muted-foreground">
                            No matching user accounts found.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                            <td className="py-2.5 px-4">
                              <span className="font-bold text-foreground block">{u.full_name || 'Anonymous User'}</span>
                              <span className="text-[11px] text-muted-foreground block font-mono">{u.email}</span>
                            </td>
                            <td className="py-2.5 px-4 font-mono">{u.phone || '—'}</td>
                            <td className="py-2.5 px-4">
                              <select
                                value={u.role || 'user'}
                                onChange={(e) => handleRoleChange(u.id, e.target.value)}
                                className="h-7 text-xs rounded border border-border bg-background px-1.5 font-medium"
                              >
                                <option value="user">User</option>
                                <option value="driver">Driver</option>
                                <option value="station_owner">Station Owner</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-4">
                              <Badge
                                variant="outline"
                                className={`text-[10px] ${
                                  u.status === 'suspended'
                                    ? 'border-destructive/40 text-destructive'
                                    : 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {u.status || 'active'}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-4 text-muted-foreground truncate max-w-[180px]">
                              {u.vehicle_details || '—'}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteUser(u.id, u.full_name || u.email)}
                                className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                title="Delete user account"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 3: CHARGING STATION MANAGEMENT */}
          <TabsContent value="stations" className="space-y-4">
            <Card className="ev-surface border-border shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-display flex items-center gap-2">
                  <MapPin className="h-4.5 w-4.5 text-emerald-500" /> India Charging Network Management
                </CardTitle>
                <CardDescription className="text-xs">
                  Full control over 29,180 verified stations across Delhi NCR, Mumbai, Bengaluru, Hyderabad, and national corridors.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-card border border-border space-y-1">
                    <span className="text-xs text-muted-foreground block font-medium">Total Network Hubs</span>
                    <span className="text-xl font-bold font-mono text-foreground">29,180 Stations</span>
                    <span className="text-[10px] text-muted-foreground block">Verified with GPS coordinates</span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-card border border-border space-y-1">
                    <span className="text-xs text-muted-foreground block font-medium">Places Auto-Sync</span>
                    <span className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                      Active (Every 30m)
                    </span>
                    <span className="text-[10px] text-muted-foreground block">Zero duplicate ingestion</span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-card border border-border space-y-1">
                    <span className="text-xs text-muted-foreground block font-medium">OCPP Compatibility</span>
                    <span className="text-xl font-bold font-mono text-primary">v1.6J / v2.0.1</span>
                    <span className="text-[10px] text-muted-foreground block">Full handshake enabled</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button asChild className="ev-gradient font-bold text-xs h-9">
                    <Link to="/admin">Open Paginated Station Table →</Link>
                  </Button>
                  <Button asChild variant="outline" className="text-xs h-9">
                    <Link to="/stations">View Driver Station Explorer →</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 4: EV VEHICLE DATABASE */}
          <TabsContent value="vehicles" className="space-y-4">
            <Card className="ev-surface border-border shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-display flex items-center gap-2">
                  <Car className="h-4.5 w-4.5 text-primary" /> Supported EV Powertrain Models
                </CardTitle>
                <CardDescription className="text-xs">
                  High-Voltage traction pack parameters and driving range calibration models.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {EV_VEHICLES.map((v) => (
                    <div
                      key={v.id}
                      className="p-3 rounded-xl bg-card border border-border shadow-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-foreground">
                          {v.brand} {v.model}
                        </span>
                        <Badge variant="outline" className="text-[10px] font-mono border-primary/30 text-primary">
                          {v.connectorType}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground space-y-0.5">
                        <p>Battery Pack: {v.batteryCapacityKwh} kWh</p>
                        <p>Rated Range: {v.realRangeKm} km</p>
                        <p>Max DC Power: {v.maxDcChargeKw} kW</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 5: CHARGING RECORDS & TELEMETRY */}
          <TabsContent value="telemetry" className="space-y-4">
            <Card className="ev-surface border-border shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-display flex items-center gap-2">
                  <Activity className="h-4.5 w-4.5 text-emerald-500" /> Charging Records & Invoices
                </CardTitle>
                <CardDescription className="text-xs">
                  Audit trail of charging transactions, electrical energy delivered, and GST tax CDRs.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  All transactions are metered in compliance with Indian Bureau of Energy Efficiency (BEE) guidelines and authenticated via OCPP 2.0.1 smart metering.
                </p>
                <div className="flex gap-2">
                  <Button asChild className="ev-gradient font-bold text-xs h-9">
                    <Link to="/live-session">Open Live Vehicle Charging Telemetry Cockpit →</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Admin Footer */}
      <footer className="border-t border-border/40 py-3 px-4 text-center text-xs text-muted-foreground bg-card/40">
        <span>Master Administration Terminal • Logged in as: {admin?.adminId || 'admin'}</span>
      </footer>
    </div>
  );
}
