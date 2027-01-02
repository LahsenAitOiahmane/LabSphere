import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initScreenScale, scaleForScreen } from './screenScale';

let desktop = false;

function resize(width: number, height: number) {
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
  window.dispatchEvent(new Event('resize'));
}

function zoom() {
  return document.documentElement.style.getPropertyValue('--ui-zoom');
}

describe('screen scale', () => {
  beforeEach(() => {
    desktop = false;
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return desktop;
      },
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.removeAttribute('style');
  });

  it('is smaller on small phones, neutral on an iPhone, larger on tablets', () => {
    expect(scaleForScreen(280)).toBe(0.8);
    expect(scaleForScreen(320)).toBe(0.88);
    expect(scaleForScreen(360)).toBeCloseTo(0.949, 3);
    expect(scaleForScreen(390)).toBe(1);
    expect(scaleForScreen(600)).toBe(1.15);
    expect(scaleForScreen(768)).toBe(1.25);
  });

  it('never decreases as the screen grows and stays bounded', () => {
    let previous = 0;
    for (let side = 200; side <= 1600; side += 10) {
      const scale = scaleForScreen(side);
      expect(scale).toBeGreaterThanOrEqual(previous);
      previous = scale;
    }
    expect(scaleForScreen(200)).toBe(0.8);
    expect(scaleForScreen(1600)).toBe(1.4);
    expect(scaleForScreen(0)).toBe(1);
    expect(scaleForScreen(Number.NaN)).toBe(1);
  });

  it('follows rotation and foldables, then stops', () => {
    resize(768, 1024);
    const stop = initScreenScale();
    expect(zoom()).toBe('1.25');
    resize(1024, 768);
    expect(zoom()).toBe('1.25');
    resize(390, 844);
    expect(zoom()).toBe('1');
    stop();
    resize(320, 568);
    expect(zoom()).toBe('1');
  });

  it('does not change while the on-screen keyboard is open', () => {
    resize(768, 1024);
    const stop = initScreenScale();
    resize(768, 420);
    expect(zoom()).toBe('1.25');
    resize(768, 1024);
    expect(zoom()).toBe('1.25');
    stop();
  });

  it('ignores the screen sizes falsified by Brave', () => {
    resize(375, 667);
    vi.stubGlobal('screen', { width: 1280, height: 800 });
    vi.stubGlobal('outerWidth', 1280);
    const stop = initScreenScale();
    expect(Number(zoom())).toBeLessThan(1);
    stop();
  });

  it('leaves computers to the style sheet', () => {
    resize(768, 1024);
    const stop = initScreenScale();
    desktop = true;
    resize(1366, 768);
    expect(zoom()).toBe('');
    stop();
  });
});
