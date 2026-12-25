import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo } from 'react';
import { StartScreen } from '../components/layout/StartScreen.jsx';
import { api, setSessionEndHandler } from '../services/api.js';
import { AuthContext } from './auth.js';

const ME = ['me'];

/** Holds the logged-in user, loaded once from GET /auth/me. */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ME,
    queryFn: () =>
      api('/auth/me').catch((err) => {
        if (err.status === 401) return { user: null };
        throw err;
      }),
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnReconnect: false,
  });
  const user = data?.user ?? null;

  // Another person may use this device next, so cached orders never outlive the session.
  const setUser = useCallback(
    (next) => {
      if (next?.id !== queryClient.getQueryData(ME)?.user?.id) {
        queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== ME[0] });
      }
      queryClient.setQueryData(ME, { user: next });
    },
    [queryClient],
  );
  useEffect(() => setSessionEndHandler(() => setUser(null)), [setUser]);

  const value = useMemo(() => {
    const send = async (path, body) => {
      const result = await api(path, { method: 'POST', body });
      setUser(result.user);
      return result.user;
    };
    return {
      user,
      login: (body) => send('/auth/login', body),
      register: (body) => send('/auth/register', body),
      changePassword: (body) => send('/auth/password', body),
      logout: async () => {
        await api('/auth/logout', { method: 'POST' });
        setUser(null);
      },
    };
  }, [user, setUser]);

  if (isPending || (error && !data)) return <StartScreen error={error} onRetry={refetch} />;
  return <AuthContext value={value}>{children}</AuthContext>;
}
