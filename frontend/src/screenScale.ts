/**
 * Scales the whole interface on phones and tablets with the window size.
 *
 * The scale is the `--ui-zoom` CSS variable read by `scale.css`. CSS zoom does
 * not change `innerWidth`, so a measure can never depend on the scale it
 * produced. Two approaches must not come back: writing the scale in the
 * viewport tag, and reading `screen` or `outerWidth`. Brave falsifies those
 * sizes from the page width, which made the page flicker endlessly.
 */

/** Shortest window side (CSS px) → interface scale. 390 px is the reference. */
const SCALE_STEPS: ReadonlyArray<readonly [side: number, scale: number]> = [
  [280, 0.8],
  [320, 0.88],
  [390, 1],
  [430, 1.04],
  [600, 1.15],
  [768, 1.25],
  [1024, 1.4],
];

/** Interpolates between the steps and clamps outside of them. */
export function scaleForScreen(shortestSide: number): number {
  if (!Number.isFinite(shortestSide) || shortestSide <= 0) return 1;
  let [previousSide, previousScale] = SCALE_STEPS[0];
  if (shortestSide <= previousSide) return previousScale;
  for (const [side, scale] of SCALE_STEPS) {
    if (shortestSide <= side) {
      const progress = (shortestSide - previousSide) / (side - previousSide);
      const value = previousScale + progress * (scale - previousScale);
      return Math.round(value * 1000) / 1000;
    }
    previousSide = side;
    previousScale = scale;
  }
  return previousScale;
}

/** Applies the scale now and when the window changes (rotation, foldables). */
export function initScreenScale(): () => void {
  const desktop = window.matchMedia('(hover: hover) and (pointer: fine)');
  let width = 0;
  let height = 0;

  function apply() {
    const root = document.documentElement;
    if (desktop.matches) {
      // Computers: the steps of scale.css apply.
      root.style.removeProperty('--ui-zoom');
      width = 0;
      return;
    }
    // The on-screen keyboard only reduces the height: keep the full height
    // seen at this width so that typing never changes the scale.
    height =
      window.innerWidth === width
        ? Math.max(height, window.innerHeight)
        : window.innerHeight;
    width = window.innerWidth;
    root.style.setProperty(
      '--ui-zoom',
      String(scaleForScreen(Math.min(width, height))),
    );
  }

  apply();
  window.addEventListener('resize', apply);
  return () => window.removeEventListener('resize', apply);
}
