import { useCallback, useEffect, useMemo } from 'react';
import { keepPreviousData, QueryClient, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { MESSAGE_PAGE } from './api';
import { ROOM_REFRESH_MS } from '@aura/shared';
import { useApi, useUserId } from './context';

export const newQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        networkMode: 'always',
        refetchOnReconnect: true,
        retry: (count) => count < 2,
        retryDelay: (n) => Math.min(1000 * 2 ** n, 8_000),
      },
    },
  });

export function useMe() {
  const api = useApi();
  const userId = useUserId();
  return useQuery({ queryKey: ['me', userId], queryFn: () => api.me(), enabled: !!userId });
}

export function useSession() {
  const api = useApi();
  return useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      const session = await api.mySession();
      if (!session?.server_now) return session;
      return { ...session, clock_offset: Date.parse(session.server_now) - Date.now() };
    },
    refetchInterval: 30_000,
  });
}

/** Asks only while the screen that shows it is in front, and at once when that screen comes back. */
export function useRoom(eventId: string | undefined, inFront = true) {
  const api = useApi();
  return useQuery({
    queryKey: ['room', eventId],
    queryFn: () => api.roomMembers(eventId!),
    enabled: !!eventId && inFront,
    staleTime: 0, // who is here must be right on every return
    refetchInterval: ROOM_REFRESH_MS,
  });
}

export function useInbox() {
  const api = useApi();
  return useQuery({ queryKey: ['inbox'], queryFn: () => api.inboxCompliments(), refetchInterval: 30_000 });
}
export function useMatches() {
  const api = useApi();
  return useQuery({ queryKey: ['matches'], queryFn: () => api.matches(), refetchInterval: 30_000 });
}
export function useSent() {
  const api = useApi();
  return useQuery({ queryKey: ['sent'], queryFn: () => api.sentCompliments() });
}

/** Signed links for the photos on screen. Links last 5 minutes, so refresh a little earlier. */
const NO_URLS: Record<string, string> = {};
export function useMediaUrls(paths: (string | null | undefined)[], inFront = true) {
  const api = useApi();
  const wanted = [...new Set(paths.filter((p): p is string => !!p))].sort();
  const query = useQuery({
    queryKey: ['media', wanted],
    queryFn: () => api.mediaUrls(wanted),
    enabled: wanted.length > 0 && inFront,
    staleTime: 4 * 60_000,
    refetchInterval: 4 * 60_000,
    placeholderData: keepPreviousData,
  });
  return query.data ?? NO_URLS;
}

export function useRefresh() {
  const client = useQueryClient();
  // Stable, because effects depend on it: a new function each render would run them every render.
  return useCallback(
    (...keys: string[]) => Promise.all(keys.map((k) => client.invalidateQueries({ queryKey: [k] }))),
    [client],
  );
}

/** Refetch inbox and chats whenever the server signals this person. */
export function useUserSignals() {
  const api = useApi();
  const userId = useUserId();
  const client = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    return api.subscribe(`user:${userId}`, () => {
      for (const key of ['inbox', 'matches', 'sent', 'me', 'messages']) void client.invalidateQueries({ queryKey: [key] });
    });
  }, [api, userId, client]);
}

/** Newest page first from the server; `data` is one list, oldest first. */
export function useMessages(matchId: string, inFront = true) {
  const api = useApi();
  const query = useInfiniteQuery({
    queryKey: ['messages', matchId],
    queryFn: ({ pageParam }) => api.messages(matchId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => (page.length === MESSAGE_PAGE ? page[0]!.created_at : undefined),
    enabled: inFront,
    refetchInterval: 15_000,
  });
  const pages = query.data?.pages;
  const messages = useMemo(() => (pages ? [...pages].reverse().flat() : undefined), [pages]);
  return { ...query, messages };
}

/**
 * Set from the moment Join is tapped until the server has really answered. While it is set nobody knows whether
 * this person is visible, so no screen may say that they are not.
 */
const JOINING = ['joining'];
export type Joining = { failedAt: number | null };
export const setJoining = (client: QueryClient, value: Joining | null) => client.setQueryData<Joining | null>(JOINING, value);
export const useJoining = () => useQuery<Joining | null>({ queryKey: JOINING, queryFn: () => null, enabled: false, initialData: null, staleTime: Infinity }).data;
