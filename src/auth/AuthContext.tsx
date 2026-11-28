/** Один аккаунт Star Typing на десктопе, в вебе и в телефоне. */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import {
  ApiError,
  clearToken,
  currentPilot,
  getToken,
  login as apiLogin,
  register as apiRegister,
  setToken,
} from '../api/client';
import type { AuthResponse, Pilot } from '../api/client';

type AuthValue = {
  pilot: Pilot | null;
  ready: boolean;
  signIn: (callsign: string, pin: string) => Promise<void>;
  signUp: (callsign: string, pin: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [pilot, setPilot] = useState<Pilot | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        const me = await currentPilot();
        if (!alive) return;
        if (me) setPilot(me);
        else await clearToken();
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) await clearToken();
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      pilot,
      ready,
      signIn: async (callsign, pin) => {
        const auth: AuthResponse = await apiLogin(callsign, pin);
        await setToken(auth.token);
        setPilot(auth);
      },
      signUp: async (callsign, pin) => {
        const auth: AuthResponse = await apiRegister(callsign, pin);
        await setToken(auth.token);
        setPilot(auth);
      },
      signOut: async () => {
        await clearToken();
        setPilot(null);
      },
    }),
    [pilot, ready],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
