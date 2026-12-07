import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { hasRole } from '@/src/modules/auth/authorization';
import { ForbiddenPage } from '@/src/modules/auth/AuthErrorPages';
import { useAuthStore } from '@/src/store/useAuthStore';
import { UserRole } from '@/src/types';

/**
 * Props for role-protected route wrapper.
 */
export interface ProtectedRouteProps {
  readonly allowedRoles: readonly UserRole[];
  readonly children: ReactNode;
  readonly redirectUnauthenticatedTo?: '/login' | '/unauthorized';
}

/**
 * Route guard verifying active authentication and explicit role authorization.
 * Unauthenticated users are redirected to login (or unauthorized), and role mismatches
 * render the 403 Forbidden view without mounting protected child components.
 */
export function ProtectedRoute({
  allowedRoles,
  children,
  redirectUnauthenticatedTo = '/login',
}: ProtectedRouteProps) {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (status === 'initializing') {
    return (
      <div
        role="status"
        className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-sm text-slate-600"
      >
        Verifying workspace session...
      </div>
    );
  }

  if (status !== 'authenticated' || !user) {
    return (
      <Navigate
        to={redirectUnauthenticatedTo}
        state={{ from: location.pathname }}
        replace
      />
    );
  }

  if (!hasRole(user, allowedRoles)) {
    return <ForbiddenPage requiredRoles={allowedRoles} />;
  }

  return <>{children}</>;
}
