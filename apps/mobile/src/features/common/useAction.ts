import { useCallback, useRef, useState } from 'react';
import { errorMessage } from '@aura/shared';
import { OfflineError, type Result } from '../../lib/api';

/** Runs one server action at a time (repeated taps are ignored) and keeps a readable error. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const run = useCallback(async <T extends object>(action: () => Promise<Result<T>>): Promise<Result<T> | null> => {
    if (running.current) return null;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (!result.ok) setError(errorMessage(result.error));
      return result;
    } catch (e) {
      setError(errorMessage(e instanceof OfflineError ? 'offline' : undefined));
      return null;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return { busy, error, setError, run };
}
