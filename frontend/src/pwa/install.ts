import { useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export type InstallPlatform = "android" | "ios" | "other";

let deferred: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Call once at startup: the browser fires `beforeinstallprompt` early, often before any component has mounted. */
export function captureInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // keep the event so OUR prompt decides when to show it
    deferred = e as InstallEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    emit();
  });
}

export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export function detectPlatform(): InstallPlatform {
  const ua = navigator.userAgent;
  // iPadOS 13+ reports itself as a Mac with a touch screen.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/android/i.test(ua)) return "android";
  return "other";
}

export const isMobileScreen = () => window.matchMedia("(max-width: 767px)").matches;

const DISMISS_KEY = "nibras-install-dismissed";
const QUIET_DAYS = 14;

/** True while the person said "not now" less than two weeks ago. Storage can be unavailable (private mode), so it never throws. */
export function recentlyDismissed(now = Date.now()): boolean {
  try {
    const t = Number(localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(t) && t > 0 && now - t < QUIET_DAYS * 24 * 3600 * 1000;
  } catch {
    return false;
  }
}

export function rememberDismissal(now = Date.now()) {
  try {
    localStorage.setItem(DISMISS_KEY, String(now));
  } catch {
    /* ignore */
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function usePwaInstall() {
  const hasEvent = useSyncExternalStore(subscribe, () => deferred !== null);
  const isInstalled = useSyncExternalStore(subscribe, () => installed);
  const platform = detectPlatform();

  /** Shows the browser's own install dialog (Chrome / Edge / Samsung Internet on Android). Resolves true when accepted. */
  const install = async (): Promise<boolean> => {
    if (!deferred) return false;
    const evt = deferred;
    deferred = null; // an install event can be used only once
    emit();
    await evt.prompt();
    return (await evt.userChoice).outcome === "accepted";
  };

  return {
    platform,
    /** The browser can show a one-tap install dialog. */
    canPrompt: hasEvent,
    /** iOS has no dialog: people have to use Share → Add to Home Screen, so we show the steps. */
    needsManualSteps: platform === "ios" && !hasEvent,
    isInstalled: isInstalled || isStandalone(),
    install,
  };
}
