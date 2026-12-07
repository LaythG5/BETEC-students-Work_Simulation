import type { z } from 'zod';

/**
 * Generic key-value storage abstraction allowing LocalStorage to be swapped
 * for a remote API or IndexedDB implementation without altering domain services.
 */
export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Browser LocalStorage implementation of StorageAdapter.
 * Handles unavailable or restricted storage environments gracefully.
 */
export class LocalStorageAdapter implements StorageAdapter {
  public getItem(key: string): string | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return null;
      }
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  public setItem(key: string, value: string): void {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(key, value);
  }

  public removeItem(key: string): void {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.removeItem(key);
  }
}

/**
 * Deterministic in-memory storage adapter intended for unit tests and SSR-safe checks.
 */
export class MemoryStorageAdapter implements StorageAdapter {
  private readonly store = new Map<string, string>();

  public getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  public removeItem(key: string): void {
    this.store.delete(key);
  }

  public clear(): void {
    this.store.clear();
  }
}

/**
 * Reads and validates a JSON-serialized value from a StorageAdapter using a Zod schema.
 * Returns null if the key is absent, malformed JSON, or fails runtime schema validation.
 */
export function readValidatedStorage<T>(
  adapter: StorageAdapter,
  key: string,
  schema: z.ZodType<T>,
): T | null {
  const raw = adapter.getItem(key);
  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    const result = schema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/**
 * Validates and serializes a value into a StorageAdapter using a Zod schema.
 */
export function writeValidatedStorage<T>(
  adapter: StorageAdapter,
  key: string,
  schema: z.ZodType<T>,
  value: T,
): void {
  const validated = schema.parse(value);
  adapter.setItem(key, JSON.stringify(validated));
}
