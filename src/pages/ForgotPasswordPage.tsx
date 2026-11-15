import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Zap, Mail, Lock, Eye, EyeOff, KeyRound, ArrowRight, ArrowLeft, CheckCircle2, ShieldCheck, Sun, Moon } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from 'next-themes';

export default function ForgotPasswordPage() {
  const { forgotPassword, resetPassword } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  const [step, setStep] = useState<'request' | 'reset' | 'success'>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Step 1: Request Password Reset Token
  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    try {
      setIsSubmitting(true);
      const { error, resetToken } = await forgotPassword(cleanEmail);
      if (error) {
        setErrorMessage(error.message);
        toast.error(error.message);
        return;
      }

      toast.success('Password reset instructions processed.');
      if (resetToken) {
        setToken(resetToken);
      }
      setStep('reset');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to process request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 2: Confirm New Password
  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!token.trim()) {
      setErrorMessage('Please provide the verification token.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setErrorMessage('New password must be at least 6 characters in length.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter.');
      return;
    }

    try {
      setIsSubmitting(true);
      const { error } = await resetPassword(token.trim(), newPassword);
      if (error) {
        setErrorMessage(error.message);
        toast.error(error.message);
        return;
      }

      toast.success('Password reset successfully!');
      setStep('success');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to reset password.');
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
            <Button asChild variant="outline" size="sm" className="h-8 text-xs font-medium">
              <Link to="/login">Sign In</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Area */}
      <main className="flex-1 flex items-center justify-center p-4 my-6">
        <div className="w-full max-w-md space-y-4">
          <Card className="ev-surface border-border shadow-xl relative overflow-hidden">
            {/* Top Glowing Color Accent Strip */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-emerald-500 to-primary" />

            {step === 'request' && (
              <>
                <CardHeader className="space-y-1.5 pb-4 text-center">
                  <div className="mx-auto h-12 w-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xs mb-2">
                    <KeyRound className="h-6 w-6" />
                  </div>
                  <CardTitle className="text-2xl font-display font-bold tracking-tight text-foreground">
                    Forgot Password?
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    Enter your registered email address and we will dispatch password recovery instructions.
                  </CardDescription>
                </CardHeader>

                <CardContent>
                  {errorMessage && (
                    <div className="p-3 mb-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium">
                      {errorMessage}
                    </div>
                  )}

                  <form onSubmit={handleRequestReset} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="email" className="text-xs font-semibold text-foreground">
                        Account Email Address
                      </Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="email"
                          type="email"
                          placeholder="driver@evcharge.in"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="pl-9 text-xs h-9 bg-background/80"
                          autoComplete="email"
                          required
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full ev-gradient font-bold text-xs h-9 shadow-md gap-2"
                    >
                      {isSubmitting ? (
                        <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      ) : (
                        <>
                          <span>Continue to Reset</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </Button>
                  </form>

                  <div className="mt-5 pt-4 border-t border-border/60 text-center text-xs">
                    <Link
                      to="/login"
                      className="inline-flex items-center gap-1 font-semibold text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <ArrowLeft className="h-3 w-3" /> Back to Log In
                    </Link>
                  </div>
                </CardContent>
              </>
            )}

            {step === 'reset' && (
              <>
                <CardHeader className="space-y-1.5 pb-4 text-center">
                  <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shadow-xs mb-2">
                    <Lock className="h-6 w-6" />
                  </div>
                  <CardTitle className="text-2xl font-display font-bold tracking-tight text-foreground">
                    Reset Your Password
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    Verification token generated. Please choose a new secure password.
                  </CardDescription>
                </CardHeader>

                <CardContent>
                  {errorMessage && (
                    <div className="p-3 mb-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium">
                      {errorMessage}
                    </div>
                  )}

                  <form onSubmit={handleConfirmReset} className="space-y-3.5">
                    <div className="space-y-1">
                      <Label htmlFor="token" className="text-xs font-semibold text-foreground">
                        Verification / Reset Token
                      </Label>
                      <Input
                        id="token"
                        type="text"
                        placeholder="Paste verification token"
                        value={token}
                        onChange={(e) => setToken(e.target.value)}
                        className="text-xs h-9 font-mono bg-background/80"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="newPassword" className="text-xs font-semibold text-foreground">
                        New Password
                      </Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="newPassword"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Minimum 6 characters"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="pl-9 pr-10 text-xs h-9 bg-background/80"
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

                    <div className="space-y-1">
                      <Label htmlFor="confirmPassword" className="text-xs font-semibold text-foreground">
                        Confirm New Password
                      </Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="confirmPassword"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Re-enter new password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="pl-9 text-xs h-9 bg-background/80"
                          required
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full ev-gradient font-bold text-xs h-9 shadow-md gap-2 mt-2"
                    >
                      {isSubmitting ? (
                        <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      ) : (
                        <span>Update Password & Sign In</span>
                      )}
                    </Button>
                  </form>

                  <div className="mt-4 pt-3 border-t border-border/60 text-center text-xs">
                    <button
                      type="button"
                      onClick={() => setStep('request')}
                      className="text-muted-foreground hover:text-foreground text-xs"
                    >
                      Need a new token? Request again
                    </button>
                  </div>
                </CardContent>
              </>
            )}

            {step === 'success' && (
              <CardContent className="pt-8 pb-6 text-center space-y-4">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shadow-sm">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-foreground">Password Reset Complete!</h3>
                  <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                    Your password has been securely updated and encrypted in our database.
                  </p>
                </div>
                <Button
                  onClick={() => navigate('/dashboard')}
                  className="w-full ev-gradient font-bold text-xs h-9 shadow-md"
                >
                  Proceed to Dashboard
                </Button>
              </CardContent>
            )}
          </Card>

          {/* Security note */}
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            <span>Cryptographic Token Expiration • Zero Plaintext Storage</span>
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
