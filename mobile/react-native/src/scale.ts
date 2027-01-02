import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';

/**
 * Shortest window side (dp) → interface scale. 390 dp is the reference.
 * Keep in step with `frontend/src/screenScale.ts`.
 */
const SCALE_STEPS: ReadonlyArray<readonly [side: number, scale: number]> = [
  [280, 0.8],
  [320, 0.88],
  [390, 1],
  [430, 1.04],
  [600, 1.15],
  [768, 1.25],
  [1024, 1.4],
];

export function scaleForScreen(shortestSide: number): number {
  let [previousSide, previousScale] = SCALE_STEPS[0];
  if (shortestSide <= previousSide) return previousScale;
  for (const [side, scale] of SCALE_STEPS) {
    if (shortestSide <= side) {
      const progress = (shortestSide - previousSide) / (side - previousSide);
      return previousScale + progress * (scale - previousScale);
    }
    previousSide = side;
    previousScale = scale;
  }
  return previousScale;
}

/** Builds a styles hook whose sizes follow the screen: `s(16)`. */
export function makeScaledStyles<T extends StyleSheet.NamedStyles<T>>(
  build: (s: (size: number) => number) => T & StyleSheet.NamedStyles<T>,
): () => T {
  return function useScaledStyles() {
    const { width, height } = useWindowDimensions();
    const scale = scaleForScreen(Math.min(width, height));
    return useMemo(
      () =>
        StyleSheet.create<T>(
          build((size) => Math.round(size * scale * 10) / 10),
        ),
      [scale],
    );
  };
}
