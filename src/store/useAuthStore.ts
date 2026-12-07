import { create } from 'zustand';
import { User } from '@/src/types';
import { authService } from '@/src/modules/auth/authService';
import { AuthSession, DemoAccountSummary } from '@/src/modules/auth/types';

/**
 * Lifecycle status of the client authentication store.
 */
export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';

/**
 * Reactive authentication store state and actions.
 */
export interface AuthState {
  readonly status: AuthStatus;
  readonly user: User | null;
  readonly session: AuthSession | null;
  readonly demoAccounts: readonly DemoAccountSummary[];
  readonly errorMessage: string | null;
  initialize: () => void;
  loginAsDemoUser: (userId: string) => boolean;
  loginWithEmail: (email: string) => boolean;
  logout: () => void;
  refreshDemoAccounts: () => void;
  clearError: () => void;
}

/**
 * Global Zustand authentication store backed by AuthService.
 */
export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'initializing',
  user: null,
  session: null,
  demoAccounts: [],
  errorMessage: null,

  initialize: () => {
    const accounts = authService.listDemoAccounts();
    const restored = authService.restoreSession();

    if (restored.ok && restored.user && restored.session) {
      set({
        status: 'authenticated',
        user: restored.user,
        session: restored.session,
        demoAccounts: accounts,
        errorMessage: null,
      });
      return;
    }

    set({
      status: 'unauthenticated',
      user: null,
      session: null,
      demoAccounts: accounts,
      errorMessage: restored.errorMessage ?? null,
    });
  },

  loginAsDemoUser: (userId: string) => {
    const result = authService.loginAsDemoUser(userId);
    const accounts = authService.listDemoAccounts();

    if (result.ok && result.user && result.session) {
      set({
        status: 'authenticated',
        user: result.user,
        session: result.session,
        demoAccounts: accounts,
        errorMessage: null,
      });
      return true;
    }

    set({
      status: 'unauthenticated',
      user: null,
      session: null,
      demoAccounts: accounts,
      errorMessage: result.errorMessage ?? 'Unable to sign in.',
    });
    return false;
  },

  loginWithEmail: (email: string) => {
    const result = authService.loginWithEmail(email);
    const accounts = authService.listDemoAccounts();

    if (result.ok && result.user && result.session) {
      set({
        status: 'authenticated',
        user: result.user,
        session: result.session,
        demoAccounts: accounts,
        errorMessage: null,
      });
      return true;
    }

    set({
      status: 'unauthenticated',
      user: null,
      session: null,
      demoAccounts: accounts,
      errorMessage: result.errorMessage ?? 'Unable to sign in.',
    });
    return false;
  },

  logout: () => {
    const currentUser = get().user;
    authService.logout(currentUser);
    set({
      status: 'unauthenticated',
      user: null,
      session: null,
      demoAccounts: authService.listDemoAccounts(),
      errorMessage: null,
    });
  },

  refreshDemoAccounts: () => {
    set({
      demoAccounts: authService.listDemoAccounts(),
    });
  },

  clearError: () => {
    set({ errorMessage: null });
  },
}));
