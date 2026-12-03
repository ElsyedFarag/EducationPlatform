import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthContext";
import { apiUrl, refreshSession, tokenStore } from "@/services/http";

/// What each server "topic" means on screen: the React Query keys to refresh.
const TOPIC_KEYS: Record<string, string[]> = {
  notifications: ["notifications"],
  chat: ["chat"],
  payments: ["payments", "payment-summary", "payment-report", "student-payments", "student-payment-targets"],
  assignments: ["assignments", "assignment", "submission", "student-assignments", "student-assignment"],
  quizzes: ["quizzes", "quiz", "quiz-attempts", "student-quizzes", "student-quiz"],
  courses: ["courses", "course", "course-students", "student-courses", "student-course", "student-lesson", "lesson", "parent-child"],
  classes: ["live-classes", "live-class", "student-classes", "student-attendance", "attendance-report", "parent-child", "parent-children"],
  groups: ["groups", "group"],
  registrations: ["registrations"],
  students: ["students", "student", "parent-children"],
  parents: ["parents"],
  dashboard: ["dashboard"],
  site: ["site-profile", "settings"],
};

type Toast = { id: number; title: string; link?: string };
type Ctx = { connected: boolean };
const RealtimeContext = createContext<Ctx>({ connected: false });

/** True while the live connection is up. */
export const useRealtimeConnected = () => useContext(RealtimeContext).connected;

/** Polling interval that switches itself off while the live connection is working (a safety net when it isn't). */
export const useFallbackInterval = (ms: number): number | false => (useRealtimeConnected() ? false : ms);

const tokenExpired = (jwt: string | null) => {
  if (!jwt) return true;
  try {
    const exp = JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp as number;
    return exp * 1000 - Date.now() < 30_000;
  } catch {
    return true;
  }
};

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [connected, setConnected] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const navRef = useRef(navigate);
  navRef.current = navigate;
  const roleRef = useRef<string | undefined>(undefined);
  roleRef.current = user?.roles[0];
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;

    const pending = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Several topics often arrive together; refresh once after a short pause.
    const flush = () => {
      const keys = new Set<string>();
      pending.forEach((t) => (TOPIC_KEYS[t] ?? []).forEach((k) => keys.add(k)));
      pending.clear();
      if (keys.size) void qc.invalidateQueries({ predicate: (q) => keys.has(String(q.queryKey[0])) });
    };

    const chatPath = () => {
      const r = roleRef.current;
      return r === "Teacher" ? "/admin/chat" : r === "Parent" ? "/parent/chat" : "/student/chat";
    };

    const conn = new HubConnectionBuilder()
      .withUrl(apiUrl("/hubs/app"), {
        // The access token lives 15 minutes: renew it before (re)connecting if it is about to expire.
        accessTokenFactory: async () => {
          if (tokenExpired(tokenStore.access)) await refreshSession();
          return tokenStore.access ?? "";
        },
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 20000, 30000])
      .configureLogging(LogLevel.Warning)
      .build();

    conn.on("invalidate", (topics: string[], toast: { title: string; linkPath?: string | null } | null) => {
      topics.forEach((t) => pending.add(t));
      clearTimeout(timer);
      timer = setTimeout(flush, 150);

      if (toast && !(topics.includes("chat") && window.location.pathname.endsWith("/chat"))) {
        const link = toast.linkPath ?? (topics.includes("chat") ? chatPath() : undefined);
        const id = Date.now() + Math.random();
        setToasts((t) => [...t.slice(-2), { id, title: toast.title, link }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
      }
    });

    conn.onreconnecting(() => setConnected(false));
    conn.onreconnected(() => {
      setConnected(true);
      void qc.invalidateQueries(); // anything may have changed while we were away
    });
    conn.onclose(() => setConnected(false));

    let stopped = false;
    const start = async () => {
      try {
        await conn.start();
        if (!stopped) setConnected(true);
      } catch {
        // Could not connect (offline / proxy without WebSockets): screens keep their fallback polling, retry later.
        if (!stopped && conn.state === HubConnectionState.Disconnected) setTimeout(() => void start(), 15_000);
      }
    };
    void start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      setConnected(false);
      void conn.stop();
    };
  }, [userId, qc]);

  return (
    <RealtimeContext.Provider value={{ connected }}>
      {children}
      <div className="pointer-events-none fixed bottom-20 start-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 md:bottom-4" aria-live="polite">
        {toasts.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setToasts((x) => x.filter((y) => y.id !== t.id));
              if (t.link) navRef.current(t.link);
            }}
            className="pop-in pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-start text-sm shadow-[0_12px_32px_rgb(15_23_42/0.18)]"
          >
            <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" />
              </svg>
            </span>
            <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">{t.title}</span>
          </button>
        ))}
      </div>
    </RealtimeContext.Provider>
  );
}
