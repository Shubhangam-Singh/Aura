import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Api } from './api';

const ApiContext = createContext<{ api: Api; userId: string | null | undefined } | null>(null);

export function ApiProvider({ api, children }: { api: Api; children: ReactNode }) {
  // undefined means "still checking the saved session".
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    const off = api.onAuthChange((id) => live && setUserId(id));
    api.userId().then(
      (id) => live && setUserId(id),
      () => live && setUserId(null),
    );
    return () => {
      live = false;
      off();
    };
  }, [api]);
  return <ApiContext.Provider value={{ api, userId }}>{children}</ApiContext.Provider>;
}

function useContextValue() {
  const value = useContext(ApiContext);
  if (!value) throw new Error('ApiProvider is missing');
  return value;
}
export const useApi = () => useContextValue().api;
export const useUserId = () => useContextValue().userId;
