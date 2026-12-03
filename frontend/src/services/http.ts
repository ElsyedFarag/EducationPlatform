// Same origin everywhere: in development Vite proxies /api and /hubs to the API, in production nginx does.
// (A separate origin - http://localhost:5173 -> https://localhost:7144 - is "cross-site" for Chrome, which then
// refuses to send the SameSite=Lax refresh cookie, so every reload logged the user out.)
const BASE: string = import.meta.env.DEV ? "" : (import.meta.env.VITE_API_URL ?? "");
const SESSION_FLAG = "ep_session";

// The access token lives in memory only. The refresh token is an httpOnly cookie that
// JavaScript can't read; the flag below only tells us whether a refresh is worth trying,
// so anonymous visitors don't hit /refresh on every page load.
let access: string | null = null;

export const tokenStore = {
  get access() {
    return access;
  },
  get hasSession() {
    return localStorage.getItem(SESSION_FLAG) === "1";
  },
  setAccess(a: string) {
    access = a;
    localStorage.setItem(SESSION_FLAG, "1");
  },
  clear() {
    access = null;
    localStorage.removeItem(SESSION_FLAG);
  },
};

/** Absolute URL of an API path (for <img src>, which can't go through fetch). */
export const apiUrl = (path: string) => BASE + path;

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, code: string | undefined, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type Options = { method?: string; body?: unknown; auth?: boolean };

function send(path: string, { method = "GET", body, auth = true }: Options) {
  const headers: Record<string, string> = {};
  const isForm = body instanceof FormData; // multipart: the browser sets the Content-Type + boundary itself
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (auth && access) headers.Authorization = `Bearer ${access}`;
  return fetch(BASE + path, {
    method,
    headers,
    credentials: "include", // sends / receives the httpOnly refresh cookie
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  });
}

// Single-flight: refresh tokens rotate, so two parallel refreshes would look like token theft.
let inflight: Promise<boolean> | null = null;

export function refreshSession(): Promise<boolean> {
  if (!inflight) {
    inflight = (async () => {
      if (!tokenStore.hasSession) return false;
      // Only a definite "this session is invalid" (401/403) ends the session. A network blip, a 5xx or a 429
      // must not log the user out on reload: retry a few times, and keep the session flag if it still fails.
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await send("/api/auth/refresh", { method: "POST", auth: false });
          if (res.ok) {
            const data = await res.json();
            tokenStore.setAccess(data.accessToken);
            return true;
          }
          if (res.status === 401 || res.status === 403) {
            tokenStore.clear();
            window.dispatchEvent(new Event("auth:logout"));
            return false;
          }
        } catch {
          /* network problem: fall through and retry */
        }
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
      return false;
    })().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

async function toApiError(res: Response): Promise<ApiError> {
  let code: string | undefined;
  let message = "حدث خطأ غير متوقع";
  try {
    const p = await res.json();
    if (typeof p.title === "string") code = p.title;
    if (p.detail) message = p.detail;
    else if (p.errors) {
      const first = Object.values(p.errors).flat()[0];
      if (typeof first === "string") message = first;
    }
  } catch {
    /* body was not JSON */
  }
  if (res.status === 429) message = "محاولات كثيرة، انتظر قليلاً ثم حاول مجدداً";
  return new ApiError(res.status, code, message);
}

async function request(path: string, opts: Options): Promise<Response> {
  let res = await send(path, opts);
  if (res.status === 401 && opts.auth !== false && tokenStore.hasSession && (await refreshSession())) {
    res = await send(path, opts);
  }
  if (!res.ok) throw await toApiError(res);
  return res;
}

/** GET a list that the server pages: the total count comes in the X-Total-Count header. */
export async function apiPaged<T>(path: string): Promise<{ items: T[]; total: number }> {
  const res = await request(path, {});
  const items = (await res.json()) as T[];
  return { items, total: Number(res.headers.get("X-Total-Count") ?? items.length) };
}

export async function api<T = void>(path: string, opts: Options = {}): Promise<T> {
  const res = await request(path, opts);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// Authorized file download (the JWT lives in memory, so a plain <a href> can't be used).
export async function apiBlob(path: string): Promise<Blob> {
  let res = await send(path, {});
  if (res.status === 401 && tokenStore.hasSession && (await refreshSession())) res = await send(path, {});
  if (!res.ok) throw await toApiError(res);
  return res.blob();
}
