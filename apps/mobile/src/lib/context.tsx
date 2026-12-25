import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Api } from './api';

const ApiContext = createContext<{ api: Api; userId: string | null | undefined; emailDomain: string } | null>(null);

export function ApiProvider({ api, children, onUserChange, emailDomain = '' }: {
  api: Api;
  /** The college domain that may join events, if one is set. */
  emailDomain?: string;
  children: ReactNode;
  /** Called before a different person (or nobody) is shown anything. */
  onUserChange?: () => void;
}) {
  // undefined means "still checking the saved session".
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const current = useRef<string | null | undefined>(undefined);
  const changed = useRef(onUserChange);
  changed.current = onUserChange;
  useEffect(() => {
    let live = true;
    const apply = (id: string | null) => {
      if (!live) return;
      if (current.current && current.current !== id) changed.current?.();
      current.current = id;
      setUserId(id);
    };
    const off = api.onAuthChange(apply);
    api.userId().then(apply, () => apply(null));
    return () => {
      live = false;
      off();
    };
  }, [api]);
  return <ApiContext.Provider value={{ api, userId, emailDomain }}>{children}</ApiContext.Provider>;
}

function useContextValue() {
  const value = useContext(ApiContext);
  if (!value) throw new Error('ApiProvider is missing');
  return value;
}
export const useApi = () => useContextValue().api;
export const useUserId = () => useContextValue().userId;
export const useEmailDomain = () => useContextValue().emailDomain;
