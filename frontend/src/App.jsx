import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'

import Landing            from './pages/Landing'
import Login              from './pages/Login'
import Signup             from './pages/Signup'
import OAuthCallback      from './pages/OAuthCallback'
import Onboarding         from './pages/Onboarding'
import Dashboard          from './pages/Dashboard'
import OpportunityDetail  from './pages/OpportunityDetail'
import OpportunitiesFeed  from './pages/OpportunitiesFeed'
import Settings           from './pages/Settings'
import Profile            from './pages/Profile'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster
          position="bottom-right"
          toastOptions={{
            duration: 4000,
            style: { fontFamily: 'Inter, sans-serif', fontSize: '14px' },
          }}
        />
        <Routes>
          <Route path="/"              element={<Landing />} />
          <Route path="/login"         element={<Login />} />
          <Route path="/signup"        element={<Signup />} />
          <Route path="/auth/callback" element={<OAuthCallback />} />

          <Route path="/onboarding" element={
            <ProtectedRoute><Onboarding /></ProtectedRoute>
          } />
          <Route path="/dashboard" element={
            <ProtectedRoute><Dashboard /></ProtectedRoute>
          } />
          <Route path="/opportunity/:id" element={
            <ProtectedRoute><OpportunityDetail /></ProtectedRoute>
          } />
          <Route path="/opportunities" element={
            <ProtectedRoute><OpportunitiesFeed /></ProtectedRoute>
          } />
          <Route path="/profile" element={
            <ProtectedRoute><Profile /></ProtectedRoute>
          } />
          <Route path="/settings" element={
            <ProtectedRoute><Settings /></ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
