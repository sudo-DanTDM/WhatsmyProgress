import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useMotionPreference } from './components/MotionToggle';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ExternalAppPage } from './pages/ExternalAppPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { ParentPortal } from './pages/ParentPortal';
import { SchoolMgmtPortal } from './pages/SchoolMgmtPortal';
import { TeacherPortal } from './pages/TeacherPortal';
import { UltraAdminPanel } from './pages/UltraAdminPanel';

export function App() {
  const motion = useMotionPreference();

  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage motion={motion} />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/external-attendance" element={<ExternalAppPage />} />

            <Route
              path="/ultra-admin"
              element={
                <ProtectedRoute allowedRoles={['ULTRA_ADMIN']}>
                  <UltraAdminPanel />
                </ProtectedRoute>
              }
            />
            <Route
              path="/school-admin"
              element={
                <ProtectedRoute allowedRoles={['SCHOOL_ADMIN']}>
                  <SchoolMgmtPortal />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherPortal />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portal"
              element={
                <ProtectedRoute allowedRoles={['PARENT']}>
                  <ParentPortal />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
