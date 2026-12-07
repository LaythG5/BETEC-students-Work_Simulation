import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Briefcase, GraduationCap, ShieldCheck } from 'lucide-react';
import { ROLE_HOME_ROUTE, TRACK_CATALOG } from '@/src/app/config/appConfig';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationTrack, UserRole } from '@/src/types';
import { formatRoleLabel } from '@/src/utils/format';

interface LocationState {
  readonly from?: string;
}

function roleIcon(role: UserRole) {
  switch (role) {
    case UserRole.Student:
      return <GraduationCap className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />;
    case UserRole.Teacher:
      return <Briefcase className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />;
    case UserRole.Admin:
      return <ShieldCheck className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />;
  }
}

/**
 * Demonstration login view with email sign-in and one-click seeded role access.
 */
export function LoginPage() {
  const [emailInput, setEmailInput] = useState('');
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const demoAccounts = useAuthStore((state) => state.demoAccounts);
  const errorMessage = useAuthStore((state) => state.errorMessage);
  const loginWithEmail = useAuthStore((state) => state.loginWithEmail);
  const loginAsDemoUser = useAuthStore((state) => state.loginAsDemoUser);
  const clearError = useAuthStore((state) => state.clearError);

  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;

  useEffect(() => {
    if (status === 'authenticated' && user) {
      const target = ROLE_HOME_ROUTE[user.role];
      navigate(target, { replace: true });
    }
  }, [status, user, navigate, state]);

  function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    loginWithEmail(emailInput);
  }

  function handleDemoLogin(userId: string) {
    loginAsDemoUser(userId);
  }

  const orderedRoles: readonly UserRole[] = [
    UserRole.Student,
    UserRole.Teacher,
    UserRole.Admin,
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto h-16 px-6 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            WORKSIM
          </span>
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
            Demonstration Environment
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-6 lg:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Narrative Column */}
        <section className="lg:col-span-6 flex flex-col justify-start space-y-6">
          <div>
            <p className="text-xs font-medium text-blue-700">
              Workplace Simulation & Competency Platform
            </p>
            <h1 className="mt-2.5 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
              From Classroom Skills to Workplace Readiness
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-600 max-w-xl">
              Step into a simulated enterprise environment, complete realistic
              deliverables, collaborate with fictional colleagues, and build
              verified workplace competency evidence.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  {TRACK_CATALOG[SimulationTrack.IT].title}
                </h2>
                <span className="text-xs text-slate-500">
                  {TRACK_CATALOG[SimulationTrack.IT].fictionalCompany}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-slate-600">
                {TRACK_CATALOG[SimulationTrack.IT].summary}
              </p>
            </div>
            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  {TRACK_CATALOG[SimulationTrack.Business].title}
                </h2>
                <span className="text-xs text-slate-500">
                  {TRACK_CATALOG[SimulationTrack.Business].fictionalCompany}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-slate-600">
                {TRACK_CATALOG[SimulationTrack.Business].summary}
              </p>
            </div>
          </div>

          <Alert tone="warning" title="Hackathon Demo Authentication Notice">
            Accounts below use fictional seeded data stored in browser
            LocalStorage without passwords. This demonstration layer is not a
            production authentication backend.
          </Alert>
        </section>

        {/* Right Authentication Column */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Sign in to WORKSIM
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Enter a demonstration email address or choose a seeded role account
              below.
            </p>

            {errorMessage && (
              <div className="mt-4">
                <Alert tone="error" title="Sign-in failed">
                  {errorMessage}
                </Alert>
              </div>
            )}

            <form onSubmit={handleEmailSubmit} className="mt-6 space-y-3" noValidate>
              <div>
                <label
                  htmlFor="demo-email-input"
                  className="block text-sm font-medium text-slate-700"
                >
                  Demonstration Email
                </label>
                <div className="mt-1.5 flex flex-col sm:flex-row gap-3">
                  <input
                    id="demo-email-input"
                    type="email"
                    value={emailInput}
                    onChange={(event) => {
                      setEmailInput(event.target.value);
                      if (errorMessage) clearError();
                    }}
                    placeholder="maya.lin@worksim.demo"
                    autoComplete="username"
                    className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <Button type="submit" variant="primary">
                    <span>Sign In</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </form>

            <div className="mt-8 pt-6 border-t border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Quick Demo Access by Role
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Each seeded account enforces strict role and cohort permissions.
              </p>

              <div className="mt-4 space-y-5">
                {orderedRoles.map((role) => {
                  const roleAccounts = demoAccounts.filter(
                    (account) => account.role === role,
                  );
                  if (roleAccounts.length === 0) return null;

                  return (
                    <div key={role}>
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-2">
                        {roleIcon(role)}
                        <span>{formatRoleLabel(role)} Accounts</span>
                      </div>
                      <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                        {roleAccounts.map((account) => (
                          <div
                            key={account.id}
                            className="flex items-center justify-between gap-4 px-4 py-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {account.displayName}
                                {!account.isActive && (
                                  <span className="ml-2 text-xs font-normal text-red-700">
                                    (Deactivated)
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                <span className="font-mono">{account.email}</span>
                                <span aria-hidden="true"> · </span>
                                <span>{account.subtitle}</span>
                              </p>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={!account.isActive}
                              onClick={() => handleDemoLogin(account.id)}
                              aria-label={`Sign in as ${account.displayName}`}
                            >
                              Sign in
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>WORKSIM Platform Foundation</span>
          <span>Fictional demonstration cohorts · LocalStorage persistence</span>
        </div>
      </footer>
    </div>
  );
}
