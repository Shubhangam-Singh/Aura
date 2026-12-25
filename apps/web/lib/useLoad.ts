'use client';
import { useCallback, useEffect, useState } from 'react';

/** Load, with loading and error states, and a way to reload. */
export function useLoad<T>(load: () => Promise<T>, key = '') {
  // Kept with the key it was loaded for: an answer about one person is never shown under another.
  const [kept, setKept] = useState<{ key: string; data: T } | null>(null);
  const [failed, setFailed] = useState({ key, text: '' });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    load().then(
      (d) => { if (live) { setKept({ key, data: d }); setFailed({ key, text: '' }); } },
      (e: Error) => live && setFailed({ key, text: e.message }),
    );
    return () => { live = false; };
    // `load` is recreated on every render; `key` says when it really changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const loaded = kept?.key === key;
  return { data: loaded ? kept.data : null, error: failed.key === key ? failed.text : '', loaded, reload };
}

export function useEvery(ms: number, run: () => void) {
  useEffect(() => {
    const t = setInterval(run, ms);
    return () => clearInterval(t);
  }, [ms, run]);
}
