import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Zap, Mail, Lock, Eye, EyeOff, ArrowRight, ShieldCheck, Building2, User, Sparkles, Sun, Moon, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from 'next-themes';

const CPO_PREBUILT_LOGINS = [
  { id: 'tatapower', name: 'Tata Power EZ Charge', email: 'tatapower@cpo.ev', icon: '⚡', color: 'from-blue-600 to-indigo-600' },
  { id: 'bpcl', name: 'BPCL (Bharat Petroleum)', email: 'bpcl@cpo.ev', icon: '⛽', color: 'from-amber-600 to-yellow-600' },
  { id: 'iocl', name: 'IOCL (Indian Oil)', email: 'iocl@cpo.ev', icon: '⛽', color: 'from-orange-600 to-red-600' },
  { id: 'jiobp', name: 'Jio-bp pulse', email: 'jiobp@cpo.ev', icon: '⚡', color: 'from-blue-500 to-cyan-500' },
  { id: 'hpcl', name: 'HPCL (Hindustan Petroleum)', email: 'hpcl@cpo.ev', icon: '⛽', color: 'from-blue-700 to-red-700' },
  { id: 'ather', name: 'Ather Grid (2-Wheeler)', email: 'ather@cpo.ev', icon: '🛵', color: 'from-emerald-600 to-teal-600' },
  { id: 'kazam', name: 'Kazam EV', email: 'kazam@cpo.ev', icon: '⚡', color: 'from-violet-600 to-purple-600' },
  { id: 'zeon', name: 'Zeon Charging', email: 'zeon@cpo.ev', icon: '⚡', color: 'from-emerald-700 to-green-600' },
  { id: 'fortum', name: 'Fortum Charge & Drive', email: 'fortum@cpo.ev', icon: '⚡', color: 'from-sky-600 to-blue-700' },
  { id: 'kseb', name: 'KSEB Kerala', email: 'kseb@cpo.ev', icon: '⚡', color: 'from-yellow-600 to-amber-700' },
  { id: 'bescom', name: 'BESCOM Bengaluru', email: 'bescom@cpo.ev', icon: '⚡', color: 'from-indigo-600 to-blue-600' },
  { id: 'demo', name: 'Universal Demo Owner', email: 'owner@evcharge.in', icon: '🏢', color: 'from-slate-600 to-slate-800' }
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, setTheme } = useTheme();

  const [loginMode, setLoginMode] = useState<'driver' | 'station_owner'>('driver');
  const [selectedCpoId, setSelectedCpoId] = useState<string>('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const selectCpoAccount = (cpo: typeof CPO_PREBUILT_LOGINS[0]) => {
    setSelectedCpoId(cpo.id);
    setIdentifier(cpo.email);
    setPassword(''); // Strictly never auto-fill company password
    setErrorMessage(null);
  };

  const switchMode = (mode: 'driver' | 'station_owner') => {
    setLoginMode(mode);
    setErrorMessage(null);
    setIdentifier('');
    setPassword(''); // Strictly clear password
    setSelectedCpoId('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanId = identifier.trim();
    if (!cleanId) {
      setErrorMessage('Please enter your registered email or mobile number.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    try {
      setIsSubmitting(true);
      const { error, user: loggedUser } = await login(cleanId, password);
      if (error) {
        setErrorMessage(error.message);
        toast.error(error.message);
        return;
      }

      if (loggedUser?.role === 'station_owner') {
        toast.success(`Welcome ${loggedUser.cpo || 'Station Owner'}! Accessing Station Owner Portal.`);
        navigate('/station-owner', { replace: true });
        return;
      }

      toast.success('Welcome back! Successfully logged in.');
      navigate(from, { replace: true });
    } catch (err: any) {
      const msg = err.message || 'An unexpected error occurred during login.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col justify-between relative overflow-hidden">
      {/* Background Decorative Ambient Gradients */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header */}
      <header className="border-b border-border/40 bg-card/60 backdrop-blur-md sticky top-0 z-20">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between max-w-6xl">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg ev-gradient flex items-center justify-center shadow-xs">
              <Zap className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-display font-bold text-base text-foreground tracking-tight">EV Charge</span>
          </Link>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button asChild variant="outline" size="sm" className="h-8 text-xs font-semibold">
              <Link to="/signup">Register New User</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Login Form Area */}
      <main className="flex-1 flex items-center justify-center p-4 my-6">
        <div className="w-full max-w-lg space-y-4">
          <Card className="ev-surface border-border shadow-xl relative overflow-hidden">
            {/* Top Glowing Color Accent Strip */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-emerald-500 to-primary" />

            <CardHeader className="space-y-1.5 pb-3 text-center">
              <div className="mx-auto h-12 w-12 rounded-2xl ev-gradient flex items-center justify-center shadow-md mb-2">
                <Zap className="h-6 w-6 text-white" />
              </div>
              <CardTitle className="text-2xl font-display font-bold tracking-tight text-foreground">
                Sign In to EV Charge
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Select your account type to access the driver dashboard or station owner operations portal.
              </CardDescription>

              {/* Account Type Selector Toggle */}
              <div className="grid grid-cols-2 p-1 bg-muted/60 rounded-xl gap-1 mt-3">
                <button
                  type="button"
                  onClick={() => switchMode('driver')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    loginMode === 'driver'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <User className="h-3.5 w-3.5 text-primary" />
                  <span>EV Driver</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('station_owner')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    loginMode === 'station_owner'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Station Owner (CPO)</span>
                </button>
              </div>
            </CardHeader>

            <CardContent>
              {/* Driver Demo Helper (Email fill only - strictly no password auto-fill) */}
              {loginMode === 'driver' && (
                <div className="mb-4 p-2.5 rounded-xl bg-primary/5 border border-primary/20 flex items-center justify-between gap-2 text-xs">
                  <div className="text-[11px] text-muted-foreground">
                    Demo driver account: <strong className="text-foreground">driver@evcharge.in</strong>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIdentifier('driver@evcharge.in');
                      setPassword('');
                      setErrorMessage(null);
                    }}
                    className="h-6 text-[10px] px-2 font-semibold text-primary border-primary/30 hover:bg-primary/10"
                  >
                    Select Email
                  </Button>
                </div>
              )}

              {/* Station Owner CPO Selector Banner */}
              {loginMode === 'station_owner' && (
                <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5" />
                      Select Company / CPO:
                    </span>
                    <Badge variant="outline" className="text-[10px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                      Company Account Portal
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-1">
                    {CPO_PREBUILT_LOGINS.map((cpo) => {
                      const isSelected = selectedCpoId === cpo.id;
                      return (
                        <button
                          key={cpo.id}
                          type="button"
                          onClick={() => selectCpoAccount(cpo)}
                          className={`text-left p-1.5 rounded-lg border text-[11px] font-medium transition-all flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-emerald-500 text-white border-emerald-600 shadow-xs'
                              : 'bg-background/80 hover:bg-background border-border/60 text-foreground'
                          }`}
                        >
                          <span className="text-xs">{cpo.icon}</span>
                          <span className="truncate">{cpo.name}</span>
                        </button>
                      );
                    })}
                  </div>
                  {identifier ? (
                    <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 pt-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                      <span>Company Email: <strong className="text-foreground">{identifier}</strong> • Enter your confidential password to access your stations.</span>
                    </p>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">
                      Click your charging company above to populate its registered email, then enter your assigned company password.
                    </p>
                  )}
                </div>
              )}

              {errorMessage && (
                <div className="p-3 mb-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium">
                  {errorMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Email or Mobile Number Input */}
                <div className="space-y-1.5">
                  <Label htmlFor="identifier" className="text-xs font-semibold text-foreground">
                    {loginMode === 'station_owner' ? 'CPO Station Owner Email' : 'Email Address or Mobile Number'}
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="identifier"
                      type="text"
                      placeholder={loginMode === 'station_owner' ? 'tatapower@cpo.ev' : 'driver@evcharge.in or 9876543210'}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="pl-9 text-xs h-9 bg-background/80"
                      autoComplete="username"
                      required
                    />
                  </div>
                </div>

                {/* Password Input with Visibility Toggle */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-xs font-semibold text-foreground">
                      Password
                    </Label>
                    <Link
                      to="/forgot-password"
                      className="text-xs font-medium text-primary hover:underline hover:text-primary/90 transition-colors"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your account password"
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
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Remember Me Checkbox */}
                <div className="flex items-center space-x-2 pt-1">
                  <Checkbox
                    id="rememberMe"
                    checked={rememberMe}
                    onCheckedChange={(checked) => setRememberMe(!!checked)}
                  />
                  <label
                    htmlFor="rememberMe"
                    className="text-xs text-muted-foreground font-medium cursor-pointer select-none"
                  >
                    Keep me signed in on this device
                  </label>
                </div>

                {/* Submit Button */}
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full ev-gradient font-bold text-xs h-9 shadow-md gap-2 mt-2"
                >
                  {isSubmitting ? (
                    <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  ) : (
                    <>
                      <span>{loginMode === 'station_owner' ? 'Sign In as Station Owner' : 'Sign In'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </Button>
              </form>

              {/* Bottom Switch to Sign Up */}
              <div className="mt-5 pt-4 border-t border-border/60 text-center text-xs text-muted-foreground space-y-2">
                <div>
                  New EV Driver?{' '}
                  <Link
                    to="/signup"
                    className="font-bold text-primary hover:underline transition-colors"
                  >
                    Create User Account
                  </Link>
                </div>
                <div className="text-[11px]">
                  System Administrator?{' '}
                  <Link
                    to="/admin-panel"
                    className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline transition-colors"
                  >
                    Master Admin Sign In ➔
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Trust & Security Badge */}
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            <span>256-bit Encrypted Session • Enterprise EV CPO Integration</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 py-3 text-center text-xs text-muted-foreground bg-card/40 backdrop-blur-xs">
        <p>© 2026 EV Charge Management System. All rights reserved.</p>
      </footer>
    </div>
  );
}
