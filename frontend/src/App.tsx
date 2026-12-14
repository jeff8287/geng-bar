import React, { Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { EventProvider } from './contexts/EventContext'
import { FavoritesProvider } from './contexts/FavoritesContext'
import { ThemeProvider } from './contexts/ThemeContext'
import ErrorBoundary from './components/ErrorBoundary'
import OrderReadyNotice from './components/orders/OrderReadyNotice'
import LoginPage from './pages/LoginPage'
import MenuPage from './pages/MenuPage'
import CocktailDetailPage from './pages/CocktailDetailPage'
import OrdersPage from './pages/OrdersPage'
import PreferencesPage from './pages/PreferencesPage'

const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard'))
const AdminInventory = React.lazy(() => import('./pages/AdminInventory'))
const AdminCocktails = React.lazy(() => import('./pages/AdminCocktails'))
const AdminEvents = React.lazy(() => import('./pages/AdminEvents'))
const AdminEventPreferences = React.lazy(() => import('./pages/AdminEventPreferences'))
const AdminEventReviews = React.lazy(() => import('./pages/AdminEventReviews'))
const AdminEventSummary = React.lazy(() => import('./pages/AdminEventSummary'))
const AdminOrders = React.lazy(() => import('./pages/AdminOrders'))

function LoadingSpinner() {
  return (
    <div className="min-h-screen bg-bar-bg flex items-center justify-center">
      <div className="text-bar-gold text-4xl animate-pulse">🍸</div>
    </div>
  )
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth()
  // Also check localStorage directly so a page refresh doesn't evict the user
  // before the context re-hydrates from localStorage on mount.
  const hasStoredUser = !!localStorage.getItem('user')
  if (!isAuthenticated && !hasStoredUser) return <Navigate to="/" replace />
  return <>{children}</>
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isAdmin } = useAuth()
  if (!isAuthenticated) return <Navigate to="/" replace />
  if (!isAdmin) return <Navigate to="/menu" replace />
  return <>{children}</>
}

function RedirectIfAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth()
  const hasStoredUser = !!localStorage.getItem('user')
  if (isAuthenticated || hasStoredUser) return <Navigate to="/menu" replace />
  return <>{children}</>
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RedirectIfAuth><LoginPage /></RedirectIfAuth>} />
      <Route
        path="/menu"
        element={
          <RequireAuth>
            <MenuPage />
          </RequireAuth>
        }
      />
      <Route
        path="/menu/:id"
        element={
          <RequireAuth>
            <CocktailDetailPage />
          </RequireAuth>
        }
      />
      <Route
        path="/orders"
        element={
          <RequireAuth>
            <OrdersPage />
          </RequireAuth>
        }
      />
      <Route
        path="/preferences"
        element={
          <RequireAuth>
            <PreferencesPage />
          </RequireAuth>
        }
      />
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <Suspense fallback={<LoadingSpinner />}>
              <AdminDashboard />
            </Suspense>
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/inventory"
        element={
          <RequireAdmin>
            <Suspense fallback={<LoadingSpinner />}>
              <AdminInventory />
            </Suspense>
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/cocktails"
        element={
          <RequireAdmin>
            <Suspense fallback={<LoadingSpinner />}>
              <AdminCocktails />
            </Suspense>
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/events"
        element={
          <RequireAdmin>
            <Suspense fallback={<LoadingSpinner />}>
              <AdminEvents />
            </Suspense>
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/events/:eventId/preferences"
        element={
          <RequireAdmin>
            <Suspense fallback={<LoadingSpinner />}>
              <AdminEventPreferences />
            </Suspense>
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/events/:eventId/reviews"
        element={
          <RequireAdmin>
            <Suspense fallback={<LoadingSpinner />}>
              <AdminEventReviews />
            </Suspense>
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/events/:eventId/summary"
        element={
          <RequireAdmin>
            <Suspense fallback={<LoadingSpinner />}>
              <AdminEventSummary />
            </Suspense>
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/orders"
        element={
          <RequireAdmin>
            <Suspense fallback={<LoadingSpinner />}>
              <AdminOrders />
            </Suspense>
          </RequireAdmin>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
      <AuthProvider>
        <EventProvider>
        <FavoritesProvider>
        <Suspense fallback={<LoadingSpinner />}>
        <AppRoutes />
        </Suspense>
        <OrderReadyNotice />
        <Toaster
          position="bottom-center"
          toastOptions={{
            style: {
              background: '#1a1a2e',
              color: '#fff',
              border: '1px solid #2a2a4a',
              fontSize: '14px',
            },
            error: {
              iconTheme: { primary: '#ef4444', secondary: '#fff' },
            },
            success: {
              iconTheme: { primary: '#10b981', secondary: '#fff' },
            },
          }}
        />
      </FavoritesProvider>
      </EventProvider>
      </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}
