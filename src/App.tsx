import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "next-themes";

// Route-Level Code Splitting for Ultra-Fast Initial Page Paint
const HomePage = lazy(() => import("./pages/HomePage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignupPage = lazy(() => import("./pages/SignupPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const AdminPanelPage = lazy(() => import("./pages/AdminPanelPage"));
const UserDashboard = lazy(() => import("./pages/UserDashboard"));
const StationsPage = lazy(() => import("./pages/StationsPage"));
const StationDetailsPage = lazy(() => import("./pages/StationDetailsPage"));
const BookingPage = lazy(() => import("./pages/BookingPage"));
const BookingsPage = lazy(() => import("./pages/BookingsPage"));
const BookingConfirmationPage = lazy(() => import("./pages/BookingConfirmationPage"));
const TripPlannerPage = lazy(() => import("./pages/TripPlannerPage"));
const LiveChargingSessionPage = lazy(() => import("./pages/LiveChargingSessionPage"));
const SavingsCalculatorPage = lazy(() => import("./pages/SavingsCalculatorPage"));
const StationOwnerPortal = lazy(() => import("./pages/StationOwnerPortal"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminAnalytics = lazy(() => import("./pages/AdminAnalytics"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const NotFound = lazy(() => import("./pages/NotFound"));
import { ProtectedRoute, AdminRoute, StationOwnerRoute } from "@/components/ProtectedRoute";
import { ErrorBoundary } from "@/components/ErrorBoundary";

const PageFallback = () => (
  <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
    <div className="relative flex items-center justify-center">
      <div className="h-12 w-12 rounded-2xl ev-gradient flex items-center justify-center shadow-md animate-pulse">
        <div className="h-6 w-6 rounded-full border-2 border-white/30 border-t-white animate-spin" />
      </div>
    </div>
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light">
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <ErrorBoundary>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/home" element={<HomePage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignupPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/auth" element={<Navigate to="/login" replace />} />
                  <Route path="/admin-panel" element={<AdminPanelPage />} />
                  <Route path="/dashboard" element={<ProtectedRoute><UserDashboard /></ProtectedRoute>} />
                  <Route path="/stations" element={<ProtectedRoute><StationsPage /></ProtectedRoute>} />
                  <Route path="/stations/:id" element={<ProtectedRoute><StationDetailsPage /></ProtectedRoute>} />
                  <Route path="/trip-planner" element={<ProtectedRoute><TripPlannerPage /></ProtectedRoute>} />
                  <Route path="/live-session" element={<ProtectedRoute><LiveChargingSessionPage /></ProtectedRoute>} />
                  <Route path="/savings-calculator" element={<ProtectedRoute><SavingsCalculatorPage /></ProtectedRoute>} />
                  <Route path="/book/:stationId" element={<ProtectedRoute><BookingPage /></ProtectedRoute>} />
                  <Route path="/bookings" element={<ProtectedRoute><BookingsPage /></ProtectedRoute>} />
                  <Route path="/booking-confirmation" element={<ProtectedRoute><BookingConfirmationPage /></ProtectedRoute>} />
                  <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                  <Route path="/station-owner" element={<StationOwnerRoute><StationOwnerPortal /></StationOwnerRoute>} />
                  <Route path="/owner-portal" element={<Navigate to="/station-owner" replace />} />
                  <Route path="/cpo-dashboard" element={<Navigate to="/station-owner" replace />} />
                  <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
                  <Route path="/admin/analytics" element={<AdminRoute><AdminAnalytics /></AdminRoute>} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
