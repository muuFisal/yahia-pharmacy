/**
 * Web Storage access that never throws. Storage can be blocked (some privacy modes, sandboxed iframes: even reading
 * `window.localStorage` raises a SecurityError), full (QuotaExceededError on write) or missing (non-browser).
 * Every failure degrades to "nothing stored": reads return null, writes and removals are skipped.
 */
export type StorageKind = 'local' | 'session';

function resolveStorage(kind: StorageKind): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/** The stored value, or null when missing or when storage is unavailable. */
export function storageGet(key: string, kind: StorageKind = 'local'): string | null {
  try {
    return resolveStorage(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Stores the value; false when storage is unavailable or full (the caller keeps its in-memory state). */
export function storageSet(key: string, value: string, kind: StorageKind = 'local'): boolean {
  try {
    const storage = resolveStorage(kind);
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function storageRemove(key: string, kind: StorageKind = 'local'): void {
  try {
    resolveStorage(kind)?.removeItem(key);
  } catch {
    // Nothing to remove.
  }
}

/** Every key currently stored (an empty list when storage is unavailable). */
export function storageKeys(kind: StorageKind = 'local'): string[] {
  try {
    const storage = resolveStorage(kind);
    if (!storage) return [];
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key !== null) keys.push(key);
    }
    return keys;
  } catch {
    return [];
  }
}
