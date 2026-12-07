import { User, UserRole } from '@/src/types';

/**
 * Persisted demonstration session contract.
 * Note: This represents a client-side hackathon demo session, not a cryptographic auth token.
 */
export interface AuthSession {
  readonly sessionId: string;
  readonly userId: string;
  readonly role: UserRole;
  readonly issuedAt: string;
  readonly expiresAt: string;
}

/**
 * Public summary of a seeded demo user displayed in the demo login selector.
 */
export interface DemoAccountSummary {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly role: UserRole;
  readonly subtitle: string;
  readonly isActive: boolean;
}

/**
 * Result returned by authentication operations.
 */
export interface AuthOperationResult {
  readonly ok: boolean;
  readonly user: User | null;
  readonly session: AuthSession | null;
  readonly errorMessage?: string;
}
