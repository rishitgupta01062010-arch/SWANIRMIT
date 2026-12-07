/**
 * Safe asset refresh for the web build.
 *
 * Clears only disposable, regenerable application assets — HTTP caches and any
 * service-worker registration. It never touches AsyncStorage, so the saved
 * profile, kitchen inventory and check history are preserved.
 */
export type RefreshOutcome = 'reloaded' | 'unavailable';

export async function refreshAppAssets(): Promise<RefreshOutcome> {
  if (typeof window === 'undefined') return 'unavailable';

  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  } catch {
    // A cache API failure must not block the reload.
  }

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    }
  } catch {
    // No service worker, or the browser refused: reload anyway.
  }

  window.location.reload();
  return 'reloaded';
}
