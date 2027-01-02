/**
 * Progressive Web App bootstrap for LabSphere.
 *
 * The service worker only caches the public app shell (see `public/sw.js`);
 * API responses and authenticated payloads are always fetched from the network.
 */

interface ServiceWorkerContainer {
  register(scriptURL: string): Promise<unknown>;
}

export interface ServiceWorkerNavigator {
  serviceWorker?: ServiceWorkerContainer;
}

/** Registers `/sw.js` when the browser supports service workers. */
export function registerServiceWorker(
  nav: ServiceWorkerNavigator | undefined = typeof navigator === 'undefined'
    ? undefined
    : (navigator as unknown as ServiceWorkerNavigator),
): boolean {
  const container = nav?.serviceWorker;
  if (!container || typeof container.register !== 'function') return false;
  void container.register('/sw.js').catch(() => undefined);
  return true;
}

/**
 * Registers the offline shell in production builds only. Development and
 * tests keep the live Vite server without an intervening cache.
 */
export function initPwa(
  prod: boolean = import.meta.env.PROD,
  onReady?: (callback: () => void) => void,
): void {
  if (!prod) return;
  const ready =
    onReady ??
    ((callback: () => void) => {
      if (document.readyState === 'complete') callback();
      else window.addEventListener('load', callback, { once: true });
    });
  ready(() => {
    registerServiceWorker();
  });
}
