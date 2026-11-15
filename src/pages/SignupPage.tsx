import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Zap, User, Mail, Phone, Lock, Eye, EyeOff, ArrowRight, ShieldCheck, Car, Sun, Moon } from 'lucide-react';
import { EV_VEHICLES } from '@/data/evVehicles';
import { toast } from 'sonner';
import { useTheme } from 'next-themes';

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [vehicleDetails, setVehicleDetails] = useState(
    `${EV_VEHICLES[0].brand} ${EV_VEHICLES[0].model} (${EV_VEHICLES[0].batteryCapacityKwh} kWh)`
  );
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Simple password strength calculation
  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, label: 'None', color: 'bg-muted' };
    let score = 0;
    if (pass.length >= 6) score++;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass) && /[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;

    if (score <= 1) return { score: 25, label: 'Weak', color: 'bg-destructive' };
    if (score === 2) return { score: 50, label: 'Fair', color: 'bg-amber-500' };
    if (score === 3) return { score: 75, label: 'Good', color: 'bg-blue-500' };
    return { score: 100, label: 'Strong', color: 'bg-emerald-500' };
  };

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    const cleanDigits = phone.replace(/\D/g, '');
    if (cleanDigits.length < 10) {
      setErrorMessage('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!password || password.length < 6) {
      setErrorMessage('Password must be at least 6 characters in length.');
      return;
    }
    if (!agreeTerms) {
      setErrorMessage('Please accept the EV Charge Terms of Service to continue.');
      return;
    }

    try {
      setIsSubmitting(true);
      const { error } = await signup({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        vehicle_details: vehicleDetails,
      });

      if (error) {
        setErrorMessage(error.message);
        toast.error(error.message);
        return;
      }

      toast.success('Account created successfully! Welcome to EV Charge.');
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      const msg = err.message || 'An error occurred during account creation.';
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
              <Link to="/login">Sign In</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Signup Form Area */}
      <main className="flex-1 flex items-center justify-center p-4 my-6">
        <div className="w-full max-w-md space-y-4">
          <Card className="ev-surface border-border shadow-xl relative overflow-hidden">
            {/* Top Glowing Color Accent Strip */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-primary to-emerald-500" />

            <CardHeader className="space-y-1.5 pb-3 text-center">
              <div className="mx-auto h-12 w-12 rounded-2xl ev-gradient flex items-center justify-center shadow-md mb-2">
                <Zap className="h-6 w-6 text-white" />
              </div>
              <CardTitle className="text-2xl font-display font-bold tracking-tight text-foreground">
                Create EV Driver Account
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Join India's verified high-speed charging network with live bay telemetry.
              </CardDescription>
            </CardHeader>

            <CardContent>
              {errorMessage && (
                <div className="p-3 mb-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium">
                  {errorMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {/* 1. Full Name */}
                <div className="space-y-1">
                  <Label htmlFor="fullName" className="text-xs font-semibold text-foreground">
                    Full Name
                  </Label>
                  <div className="relative">
                    <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="fullName"
                      type="text"
                      placeholder="e.g. Rahul Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="pl-9 text-xs h-9 bg-background/80"
                      autoComplete="name"
                      required
                    />
                  </div>
                </div>

                {/* 2. Email Address */}
                <div className="space-y-1">
                  <Label htmlFor="email" className="text-xs font-semibold text-foreground">
                    Email Address
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="rahul.sharma@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9 text-xs h-9 bg-background/80"
                      autoComplete="email"
                      required
                    />
                  </div>
                </div>

                {/* 3. Mobile Number */}
                <div className="space-y-1">
                  <Label htmlFor="phone" className="text-xs font-semibold text-foreground">
                    Mobile Number
                  </Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="phone"
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="pl-9 text-xs h-9 bg-background/80"
                      autoComplete="tel"
                      required
                    />
                  </div>
                </div>

                {/* 4. EV Vehicle Model */}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-foreground flex items-center gap-1">
                    <Car className="h-3.5 w-3.5 text-primary" /> Primary Electric Vehicle
                  </Label>
                  <Select value={vehicleDetails} onValueChange={setVehicleDetails}>
                    <SelectTrigger className="text-xs h-9 bg-background/80">
                      <SelectValue placeholder="Select your EV model" />
                    </SelectTrigger>
                    <SelectContent>
                      {EV_VEHICLES.map((v) => (
                        <SelectItem key={v.id} value={`${v.brand} ${v.model} (${v.batteryCapacityKwh} kWh)`} className="text-xs">
                          {v.brand} {v.model} • {v.batteryCapacityKwh} kWh ({v.connectorType})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* 5. Password with Visibility Toggle & Strength Indicator */}
                <div className="space-y-1">
                  <Label htmlFor="password" className="text-xs font-semibold text-foreground">
                    Create Password
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Minimum 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-9 pr-10 text-xs h-9 bg-background/80"
                      autoComplete="new-password"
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

                  {/* Password Strength Indicator */}
                  {password.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span>Password Strength:</span>
                        <span className="font-semibold text-foreground">{strength.label}</span>
                      </div>
                      <div className="h-1.5 w-full bg-muted/60 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 rounded-full ${strength.color}`}
                          style={{ width: `${strength.score}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Terms of Service Checkbox */}
                <div className="flex items-start space-x-2 pt-1">
                  <Checkbox
                    id="agreeTerms"
                    checked={agreeTerms}
                    onCheckedChange={(checked) => setAgreeTerms(!!checked)}
                    className="mt-0.5"
                  />
                  <label
                    htmlFor="agreeTerms"
                    className="text-[11px] text-muted-foreground leading-snug cursor-pointer select-none"
                  >
                    I agree to the <span className="text-primary font-medium">Terms of Service</span> and acknowledge the Privacy Policy.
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
                      <span>Complete User Registration</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </Button>
              </form>

              {/* Station Owner & Admin Notice */}
              <div className="mt-4 p-2.5 rounded-lg bg-muted/40 border border-border/50 text-[11px] text-muted-foreground text-center">
                <span>Are you a <strong>Station Owner (CPO)</strong> or <strong>Administrator</strong>?</span>
                <p className="mt-0.5">Please sign in with your pre-assigned company credentials on the <Link to="/login" className="text-primary font-semibold hover:underline">Sign In page</Link>.</p>
              </div>

              {/* Bottom Switch to Login */}
              <div className="mt-4 pt-3 border-t border-border/60 text-center text-xs text-muted-foreground">
                Already registered?{' '}
                <Link
                  to="/login"
                  className="font-bold text-primary hover:underline transition-colors"
                >
                  Sign In to Your Account
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Trust & Security Badge */}
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            <span>Encrypted Password Hashes • GDPR & IT Act Compliant</span>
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
