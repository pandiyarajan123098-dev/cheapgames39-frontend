import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WishlistProvider } from './context/WishlistContext';
import { CartProvider } from './context/CartContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import ErrorBoundary from './components/ErrorBoundary';
import OfflineIndicator from './components/OfflineIndicator';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from './components/ProtectedRoute';
import { StoreLoader } from './components/StoreLoader';
import './App.css';

import Home from './pages/Home';
const Games = lazy(() => import('./pages/Games'));
const GameDetails = lazy(() => import('./pages/GameDetails'));
const Cart = lazy(() => import('./pages/Cart'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Success = lazy(() => import('./pages/Success'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const Offers = lazy(() => import('./pages/Offers'));
const Contact = lazy(() => import('./pages/Contact'));
const Feedback = lazy(() => import('./pages/Feedback'));
const Admin = lazy(() => import('./pages/Admin'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Terms = lazy(() => import('./pages/Terms'));
const FAQ = lazy(() => import('./pages/FAQ'));
const OrderStatus = lazy(() => import('./pages/OrderStatus'));
const Giveaway = lazy(() => import('./pages/Giveaway'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const NotFound = lazy(() => import('./pages/NotFound'));

function PageFallback() {
  return <StoreLoader label="Loading Store" />;
}

function AnalyticsTracker() {
  const location = useLocation();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      import('react-ga4')
        .then(({ default: ReactGA }) => {
          ReactGA.send({ hitType: 'pageview', page: location.pathname });
        })
        .catch(() => {});
    }, 300);
    return () => window.clearTimeout(timer);
  }, [location]);
  return null;
}

// P7: AdminRoute uses ProtectedRoute to handle auth loading state properly
function AdminRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" />;
  const isAdmin = user?.email?.toLowerCase() === 'pandiyarajan007123@gmail.com' || user?.user_metadata?.role === 'admin';
  return isAdmin
    ? <Admin />
    : <Navigate to="/" />;
}

function MainLayout({ children }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  // Auth pages supply their own AuthLayout — suppress the storefront chrome
  const isAuthRoute = [
    '/login',
    '/signup',
    '/forgot-password',
    '/reset-password',
  ].includes(location.pathname);
  const hideSiteChrome = isAdminRoute || isAuthRoute;
  return (
    <div className="App min-h-screen bg-white text-[#111111]">
      {!hideSiteChrome && <Header />}
      {children}
      {!hideSiteChrome && <Footer />}
    </div>
  );
}

/**
 * SafeRoute — wraps each route in its own inline ErrorBoundary.
 * When a single page crashes, only that page content is replaced
 * with a compact recovery card. Header and Footer stay visible.
 */
function SafeRoute({ label, children }) {
  return (
    <ErrorBoundary label={label}>
      {children}
    </ErrorBoundary>
  );
}

function App() {
  return (
    // Outer boundary uses fullPage=true — only fires if the LAYOUT itself crashes
    <ErrorBoundary fullPage>
      <BrowserRouter>
        <ScrollToTop />
        <AnalyticsTracker />
        <AuthProvider>
          <WishlistProvider>
            <CartProvider>
              <MainLayout>
                <OfflineIndicator />
                <Suspense fallback={<PageFallback />}>
                  <Routes>
                  <Route path="/" element={<SafeRoute label="Unable to load home"><Home /></SafeRoute>} />
                  <Route path="/games" element={<SafeRoute label="Unable to load games"><Games /></SafeRoute>} />
                  <Route path="/games/:id" element={<SafeRoute label="Unable to load game"><GameDetails /></SafeRoute>} />
                  <Route path="/game/:id" element={<SafeRoute label="Unable to load game"><GameDetails /></SafeRoute>} />
                  <Route path="/cart" element={<SafeRoute label="Unable to load cart"><Cart /></SafeRoute>} />
                  <Route path="/checkout" element={<SafeRoute label="Unable to load checkout"><Checkout /></SafeRoute>} />
                  <Route
                    path="/success"
                    element={
                      <ProtectedRoute>
                        <SafeRoute label="Unable to load order confirmation"><Success /></SafeRoute>
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/login" element={<SafeRoute label="Unable to load login"><Login /></SafeRoute>} />
                  <Route path="/signup" element={<SafeRoute label="Unable to load signup"><Signup /></SafeRoute>} />
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <SafeRoute label="Unable to load dashboard"><Dashboard /></SafeRoute>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/order-status"
                    element={
                      <ProtectedRoute>
                        <SafeRoute label="Unable to load order status"><OrderStatus /></SafeRoute>
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/wishlist" element={<SafeRoute label="Unable to load wishlist"><Wishlist /></SafeRoute>} />
                  <Route path="/offers" element={<SafeRoute label="Unable to load offers"><Offers /></SafeRoute>} />
                  <Route path="/contact" element={<SafeRoute label="Unable to load contact"><Contact /></SafeRoute>} />
                  <Route path="/feedback" element={<SafeRoute label="Unable to load feedback"><Feedback /></SafeRoute>} />
                  <Route path="/admin" element={<SafeRoute label="Unable to load admin"><AdminRoute /></SafeRoute>} />
                  <Route path="/privacy" element={<SafeRoute label="Unable to load page"><Privacy /></SafeRoute>} />
                  <Route path="/terms" element={<SafeRoute label="Unable to load page"><Terms /></SafeRoute>} />
                  <Route path="/faq" element={<SafeRoute label="Unable to load FAQ"><FAQ /></SafeRoute>} />
                  <Route path="/giveaway" element={<SafeRoute label="Unable to load giveaway"><Giveaway /></SafeRoute>} />
                  <Route path="/forgot-password" element={<SafeRoute label="Unable to load page"><ForgotPassword /></SafeRoute>} />
                  <Route path="/reset-password" element={<SafeRoute label="Unable to load page"><ResetPassword /></SafeRoute>} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </MainLayout>
            </CartProvider>
          </WishlistProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
