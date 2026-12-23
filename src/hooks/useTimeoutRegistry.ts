import { useCallback, useEffect, useRef } from 'react';

/**
 * Tracks window timeouts created by a component and automatically clears them
 * on unmount or manual reset, preventing stale state updates and race conditions.
 */
export function useTimeoutRegistry() {
  const idsRef = useRef<Set<number>>(new Set());

  const schedule = useCallback((fn: () => void, delayMs: number): number => {
    const id = window.setTimeout(() => {
      idsRef.current.delete(id);
      fn();
    }, delayMs);
    idsRef.current.add(id);
    return id;
  }, []);

  const clearAll = useCallback(() => {
    idsRef.current.forEach((id) => window.clearTimeout(id));
    idsRef.current.clear();
  }, []);

  useEffect(() => clearAll, [clearAll]);

  return { schedule, clearAll };
}
