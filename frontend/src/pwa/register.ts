/** Registers the service worker in production builds only (in dev it would cache stale modules). */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* installing the app is optional; the site works without it */
    });
  });
}
