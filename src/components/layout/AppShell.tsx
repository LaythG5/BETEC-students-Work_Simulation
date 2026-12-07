import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  GraduationCap,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ROLE_HOME_ROUTE } from '@/src/app/config/appConfig';
import { Button } from '@/src/components/ui/Button';
import { useAuthStore } from '@/src/store/useAuthStore';
import { UserRole } from '@/src/types';
import { formatRoleLabel } from '@/src/utils/format';

interface NavItem {
  readonly label: string;
  readonly to: string;
  readonly allowedRoles: readonly UserRole[];
  readonly icon: ReactNode;
}

const NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Student Portal',
    to: '/student',
    allowedRoles: [UserRole.Student],
    icon: <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />,
  },
  {
    label: 'Instructor Portal',
    to: '/teacher',
    allowedRoles: [UserRole.Teacher],
    icon: <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />,
  },
  {
    label: 'Administration',
    to: '/admin',
    allowedRoles: [UserRole.Admin],
    icon: <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />,
  },
];

/**
 * Props for the authenticated workspace layout shell.
 */
export interface AppShellProps {
  readonly sectionTitle: string;
  readonly children: ReactNode;
}

/**
 * Authenticated application shell with role-scoped sidebar navigation,
 * contextual header breadcrumb, and explicit sign-out action.
 */
export function AppShell({ sectionTitle, children }: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  const visibleNavItems = user
    ? NAV_ITEMS.filter((item) => item.allowedRoles.includes(user.role))
    : [];

  const homeRoute = user ? ROLE_HOME_ROUTE[user.role] : '/login';

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Workspace navigation"
        className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 bg-white border-r border-slate-200"
      >
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <NavLink
            to={homeRoute}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            WORKSIM
          </NavLink>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {user && (
          <div className="p-4 border-t border-slate-200 space-y-0.5">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {user.displayName}
            </p>
            <p className="text-xs font-medium text-slate-600">
              {formatRoleLabel(user.role)}
            </p>
            <p className="text-xs font-mono text-slate-500 truncate">
              {user.email}
            </p>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-full bg-white border-r border-slate-200 flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-lg font-bold tracking-tight text-slate-900">
                WORKSIM
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 px-4 py-5 space-y-1">
              {visibleNavItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap ${
                      isActive
                        ? 'bg-blue-50 text-blue-800'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
            {user && (
              <div className="p-4 border-t border-slate-200">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {user.displayName}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 truncate">
                  {formatRoleLabel(user.role)} · {user.email}
                </p>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap shrink-0">
                WORKSIM
              </span>
              <span className="text-slate-400" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {sectionTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
