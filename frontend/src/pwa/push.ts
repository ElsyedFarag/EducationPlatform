import { api } from "@/services/http";

export type PushState = "unsupported" | "unavailable" | "denied" | "off" | "on";

const urlBase64ToBytes = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Push needs a service worker (production build over HTTPS); on iPhone it also needs the app added to the home screen. */
export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function registration(): Promise<ServiceWorkerRegistration> {
  return (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.ready);
}

export async function getPushState(): Promise<PushState> {
  if (!pushSupported()) return "unsupported";
  try {
    const { publicKey } = await api<{ publicKey: string | null }>("/api/push/config");
    if (!publicKey) return "unavailable"; // the server has no push keys yet
    if (Notification.permission === "denied") return "denied";
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    return sub && Notification.permission === "granted" ? "on" : "off";
  } catch {
    return "unavailable";
  }
}

/** Must be called from a click: the browser asks for permission and remembers the answer. */
export async function enablePush(): Promise<PushState> {
  const { publicKey } = await api<{ publicKey: string | null }>("/api/push/config");
  if (!publicKey) return "unavailable";
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : "off";

  const reg = await registration();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToBytes(publicKey) as BufferSource }));
  const json = sub.toJSON();
  await api("/api/push/subscribe", {
    method: "POST",
    body: { endpoint: sub.endpoint, keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" } },
  });
  return "on";
}

/** Stops pushes on this device (server and browser). Safe to call when nothing is subscribed. */
export async function disablePush(): Promise<void> {
  if (!pushSupported()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await api("/api/push/unsubscribe", { method: "POST", body: { endpoint: sub.endpoint } }).catch(() => undefined);
    await sub.unsubscribe();
  } catch {
    /* nothing more to do */
  }
}
