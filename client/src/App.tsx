import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionContext, useMotionPreference } from './components/MotionToggle';
import { ProtectedRoute, SessionLoading } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LandingPage } from './pages/LandingPage';
import type { UserRole } from './types/contract';

const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const ApplyPage = lazy(() => import('./pages/ApplyPage').then((m) => ({ default: m.ApplyPage })));
const TrackPage = lazy(() => import('./pages/ApplyPage').then((m) => ({ default: m.TrackPage })));
const ExternalAppPage = lazy(() => import('./pages/ExternalAppPage').then((m) => ({ default: m.ExternalAppPage })));
const UltraAdminPanel = lazy(() => import('./pages/UltraAdminPanel').then((m) => ({ default: m.UltraAdminPanel })));
const SchoolMgmtPortal = lazy(() => import('./pages/SchoolMgmtPortal').then((m) => ({ default: m.SchoolMgmtPortal })));
const TeacherPortal = lazy(() => import('./pages/TeacherPortal').then((m) => ({ default: m.TeacherPortal })));
const ParentPortal = lazy(() => import('./pages/ParentPortal').then((m) => ({ default: m.ParentPortal })));

const only = (role: UserRole, page: ReactNode) => <ProtectedRoute allowedRoles={[role]}>{page}</ProtectedRoute>;

export function App() {
  const motion = useMotionPreference();

  return (
    <MotionContext.Provider value={motion}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<SessionLoading message="Loading…" />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/apply" element={<ApplyPage />} />
                <Route path="/apply/track" element={<TrackPage />} />
                <Route path="/external-attendance" element={<ExternalAppPage />} />
                <Route path="/ultra-admin" element={only('ULTRA_ADMIN', <UltraAdminPanel />)} />
                <Route path="/school-admin" element={only('SCHOOL_ADMIN', <SchoolMgmtPortal />)} />
                <Route path="/teacher" element={only('TEACHER', <TeacherPortal />)} />
                <Route path="/portal" element={only('PARENT', <ParentPortal />)} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </MotionContext.Provider>
  );
}

export default App;
