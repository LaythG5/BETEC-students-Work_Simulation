import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '@/src/app/config/appConfig';
import { AuthService } from '@/src/modules/auth/authService';
import { MemoryStorageAdapter } from '@/src/services/storage/StorageAdapter';
import { UserRole } from '@/src/types';

describe('AuthService session lifecycle and validation', () => {
  it('seeds demo users and allows signing in as a valid demo account', () => {
    const storage = new MemoryStorageAdapter();
    const service = new AuthService(storage);

    const result = service.loginAsDemoUser('usr-student-1');
    expect(result.ok).toBe(true);
    expect(result.user?.role).toBe(UserRole.Student);
    expect(result.session?.userId).toBe('usr-student-1');

    const restored = service.restoreSession();
    expect(restored.ok).toBe(true);
    expect(restored.user?.id).toBe('usr-student-1');
  });

  it('clears the active session on logout', () => {
    const storage = new MemoryStorageAdapter();
    const service = new AuthService(storage);

    const loginResult = service.loginWithEmail('elena.rostova@worksim.demo');
    expect(loginResult.ok).toBe(true);
    expect(storage.getItem(STORAGE_KEYS.AUTH_SESSION)).not.toBeNull();

    service.logout(loginResult.user);

    expect(storage.getItem(STORAGE_KEYS.AUTH_SESSION)).toBeNull();
    const restored = service.restoreSession();
    expect(restored.ok).toBe(false);
    expect(restored.user).toBeNull();
  });

  it('rejects malformed JSON in persisted session storage', () => {
    const storage = new MemoryStorageAdapter();
    const service = new AuthService(storage);
    service.ensureSeededData();

    storage.setItem(STORAGE_KEYS.AUTH_SESSION, '{invalid-json');
    const restored = service.restoreSession();

    expect(restored.ok).toBe(false);
    expect(restored.user).toBeNull();
    expect(storage.getItem(STORAGE_KEYS.AUTH_SESSION)).toBeNull();
  });

  it('rejects a tampered persisted session whose role does not match the user record', () => {
    const storage = new MemoryStorageAdapter();
    const service = new AuthService(storage);
    service.ensureSeededData();

    const now = new Date();
    const tamperedSession = {
      sessionId: 'sess-tampered',
      userId: 'usr-student-1',
      role: UserRole.Admin, // Escalated role mismatch
      issuedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 60_000).toISOString(),
    };
    storage.setItem(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(tamperedSession));

    const restored = service.restoreSession(now);
    expect(restored.ok).toBe(false);
    expect(restored.user).toBeNull();
    expect(storage.getItem(STORAGE_KEYS.AUTH_SESSION)).toBeNull();
  });

  it('rejects an expired persisted session', () => {
    const storage = new MemoryStorageAdapter();
    const service = new AuthService(storage);
    service.ensureSeededData();

    const pastIssued = new Date('2025-01-01T00:00:00.000Z');
    const pastExpired = new Date('2025-01-01T01:00:00.000Z');
    storage.setItem(
      STORAGE_KEYS.AUTH_SESSION,
      JSON.stringify({
        sessionId: 'sess-expired',
        userId: 'usr-student-1',
        role: UserRole.Student,
        issuedAt: pastIssued.toISOString(),
        expiresAt: pastExpired.toISOString(),
      }),
    );

    const restored = service.restoreSession(new Date('2026-10-01T00:00:00.000Z'));
    expect(restored.ok).toBe(false);
    expect(restored.user).toBeNull();
    expect(storage.getItem(STORAGE_KEYS.AUTH_SESSION)).toBeNull();
  });

  it('rejects persisted sessions belonging to deactivated users', () => {
    const storage = new MemoryStorageAdapter();
    const service = new AuthService(storage);
    service.ensureSeededData();

    const loginResult = service.loginAsDemoUser('usr-student-2');
    expect(loginResult.ok).toBe(true);

    const updatedUsers = service
      .getUsers()
      .map((u) => (u.id === 'usr-student-2' ? { ...u, isActive: false } : u));
    service.saveUsers(updatedUsers);

    const restored = service.restoreSession();
    expect(restored.ok).toBe(false);
    expect(restored.user).toBeNull();
    expect(storage.getItem(STORAGE_KEYS.AUTH_SESSION)).toBeNull();
  });
});
