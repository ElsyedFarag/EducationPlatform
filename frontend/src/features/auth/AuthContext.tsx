import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, refreshSession, tokenStore } from "@/services/http";
import { disablePush, enablePush, pushSupported } from "@/pwa/push";

export type AuthUser = { id: string; email: string; roles: string[] };

type AuthResponse = {
  accessToken: string;
  accessTokenExpiresAt: string;
  roles: string[];
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore the session on page load through the httpOnly refresh cookie.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (tokenStore.hasSession && (await refreshSession())) {
          const me = await api<AuthUser>("/api/auth/me");
          if (!cancelled) setUser(me);
        }
      } catch {
        /* stay anonymous */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    const onForcedLogout = () => setUser(null);
    window.addEventListener("auth:logout", onForcedLogout);
    return () => {
      cancelled = true;
      window.removeEventListener("auth:logout", onForcedLogout);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    });
    tokenStore.setAccess(res.accessToken);
    const me = await api<AuthUser>("/api/auth/me");
    setUser(me);
    // Permission was already given on this device: attach it to the person who just signed in (no prompt appears).
    if (pushSupported() && Notification.permission === "granted") void enablePush().catch(() => undefined);
    return me;
  }, []);

  const logout = useCallback(async () => {
    await disablePush(); // a shared phone must not keep showing the previous person's notifications
    try {
      await api("/api/auth/logout", { method: "POST", auth: false });
    } catch {
      /* the local session is cleared either way */
    }
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
