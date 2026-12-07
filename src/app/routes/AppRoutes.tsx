import { Navigate, Route, Routes } from 'react-router-dom';
import { ROLE_HOME_ROUTE } from '@/src/app/config/appConfig';
import { AdminDashboardPage } from '@/src/modules/admin/AdminDashboardPage';
import { ForbiddenPage, UnauthorizedPage } from '@/src/modules/auth/AuthErrorPages';
import { LoginPage } from '@/src/modules/auth/LoginPage';
import { ProtectedRoute } from '@/src/modules/auth/ProtectedRoute';
import { StudentDashboardPage } from '@/src/modules/students/StudentDashboardPage';
import { SimulationWorkspacePage } from '@/src/modules/simulations/workspace/SimulationWorkspacePage';
import { TeacherDashboardPage } from '@/src/modules/teachers/TeacherDashboardPage';
import { useAuthStore } from '@/src/store/useAuthStore';
import { UserRole } from '@/src/types';

function RootRedirect() {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);

  if (status === 'initializing') {
    return (
      <div
        role="status"
        className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-sm text-slate-600"
      >
        Loading WORKSIM...
      </div>
    );
  }

  if (status === 'authenticated' && user) {
    return <Navigate to={ROLE_HOME_ROUTE[user.role]} replace />;
  }

  return <Navigate to="/login" replace />;
}

/**
 * Top-level WORKSIM route table with explicit role-based route protection.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />
      <Route path="/forbidden" element={<ForbiddenPage />} />

      <Route
        path="/student/workspace/:sessionId"
        element={
          <ProtectedRoute allowedRoles={[UserRole.Student]}>
            <SimulationWorkspacePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/student/*"
        element={
          <ProtectedRoute allowedRoles={[UserRole.Student]}>
            <StudentDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/teacher/*"
        element={
          <ProtectedRoute allowedRoles={[UserRole.Teacher]}>
            <TeacherDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/*"
        element={
          <ProtectedRoute allowedRoles={[UserRole.Admin]}>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
