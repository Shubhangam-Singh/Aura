'use client';
import { useCallback, useEffect, useState } from 'react';

/** Load, with loading and error states, and a way to reload. */
export function useLoad<T>(load: () => Promise<T>, key = '') {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    load().then(
      (d) => { if (live) { setData(d); setError(''); setLoaded(true); } },
      (e: Error) => live && setError(e.message),
    );
    return () => { live = false; };
    // `load` is recreated on every render; `key` says when it really changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loaded, reload };
}

export function useEvery(ms: number, run: () => void) {
  useEffect(() => {
    const t = setInterval(run, ms);
    return () => clearInterval(t);
  }, [ms, run]);
}
