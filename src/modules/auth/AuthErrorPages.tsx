import { Link, useNavigate } from 'react-router-dom';
import { Lock, ShieldOff } from 'lucide-react';
import { ROLE_HOME_ROUTE } from '@/src/app/config/appConfig';
import { Button } from '@/src/components/ui/Button';
import { useAuthStore } from '@/src/store/useAuthStore';
import { UserRole } from '@/src/types';
import { formatRoleLabel } from '@/src/utils/format';

/**
 * Props for the 403 Forbidden screen.
 */
export interface ForbiddenPageProps {
  readonly requiredRoles?: readonly UserRole[];
}

/**
 * 401 Unauthorized screen shown when an unauthenticated visitor hits a restricted endpoint.
 */
export function UnauthorizedPage() {
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <section className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="mt-5 text-xs font-mono font-medium text-slate-500 tabular-nums">
          401 · Unauthorized
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 text-balance">
          Sign in required
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Your current browser session is not authenticated. Sign in with a
          demonstration Student, Teacher, or Administrator account to continue.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            to="/login"
            className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            Go to Sign In
          </Link>
        </div>
      </section>
    </main>
  );
}

/**
 * 403 Forbidden screen shown when an authenticated user lacks permission for a route or resource.
 */
export function ForbiddenPage({ requiredRoles }: ForbiddenPageProps) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  const homeRoute = user ? ROLE_HOME_ROUTE[user.role] : '/login';

  function handleSwitchAccount() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <section className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-700 border border-red-200">
          <ShieldOff className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="mt-5 text-xs font-mono font-medium text-red-700 tabular-nums">
          403 · Access Forbidden
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 text-balance">
          You do not have permission to view this workspace
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {user
            ? `Your active session is signed in as ${user.displayName} (${formatRoleLabel(user.role)}).`
            : 'Your active role does not permit access to this route.'}
          {requiredRoles && requiredRoles.length > 0 && (
            <>
              {' '}
              This area requires{' '}
              {requiredRoles.map((role) => formatRoleLabel(role)).join(' or ')}{' '}
              authorization.
            </>
          )}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            onClick={() => navigate(homeRoute, { replace: true })}
          >
            Return to My Workspace
          </Button>
          <Button variant="outline" onClick={handleSwitchAccount}>
            Switch Demo Account
          </Button>
        </div>
      </section>
    </main>
  );
}
