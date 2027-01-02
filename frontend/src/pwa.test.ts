import { describe, expect, it, vi } from 'vitest';
import { initPwa, registerServiceWorker } from './pwa';

describe('PWA bootstrap', () => {
  it('registers the offline shell when service workers are supported', async () => {
    const register = vi.fn().mockResolvedValue(undefined);
    expect(registerServiceWorker({ serviceWorker: { register } })).toBe(true);
    expect(register).toHaveBeenCalledWith('/sw.js');
    await Promise.resolve();
  });

  it('stays silent when unsupported or registration rejects', async () => {
    expect(registerServiceWorker(undefined)).toBe(false);
    expect(registerServiceWorker({})).toBe(false);
    const register = vi.fn().mockRejectedValue(new Error('denied'));
    expect(registerServiceWorker({ serviceWorker: { register } })).toBe(true);
    await Promise.resolve();
  });

  it('does nothing outside production builds', () => {
    const ready = vi.fn();
    initPwa(false, ready);
    expect(ready).not.toHaveBeenCalled();
  });

  it('registers the worker once the application is ready in production', () => {
    const callbacks: Array<() => void> = [];
    initPwa(true, (callback) => callbacks.push(callback));
    expect(callbacks).toHaveLength(1);
    expect(() => callbacks[0]()).not.toThrow();
  });
});
