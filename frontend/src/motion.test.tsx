import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AnimatedNumber,
  Magnetic,
  Reveal,
  SpotlightCard,
  prefersReducedMotion,
  scrollToTop,
  useSmoothScroll,
} from './motion';

function setReducedMotion(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockReturnValue({
      matches,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

beforeEach(() => setReducedMotion(true));

describe('motion primitives', () => {
  it('detects the reduced-motion preference', () => {
    expect(prefersReducedMotion()).toBe(true);
    setReducedMotion(false);
    expect(prefersReducedMotion()).toBe(false);
  });

  it('renders final counters immediately when motion is reduced', () => {
    render(<AnimatedNumber value={1234.5} digits={1} suffix=" %" />);
    expect(screen.getByText(/1\s?234,5 %/)).toBeInTheDocument();
  });

  it('reveals content without animation and supports semantic tags', () => {
    render(
      <Reveal as="article" className="custom">
        <p>Preuve</p>
      </Reveal>,
    );
    expect(screen.getByText('Preuve').closest('article')).toHaveClass(
      'reveal',
      'custom',
    );
  });

  it('moves the spotlight with the pointer', () => {
    render(
      <SpotlightCard className="card">
        <span>Contenu</span>
      </SpotlightCard>,
    );
    const card = screen.getByText('Contenu').parentElement!;
    fireEvent.pointerMove(card, { clientX: 42, clientY: 24 });
    expect(card.style.getPropertyValue('--spot-x')).toBe('42px');
    expect(card.style.getPropertyValue('--spot-y')).toBe('24px');
  });

  it('renders magnetic content without transform under reduced motion', () => {
    render(
      <Magnetic className="magnet">
        <button type="button">Ouvrir</button>
      </Magnetic>,
    );
    expect(screen.getByRole('button', { name: 'Ouvrir' })).toBeInTheDocument();
  });

  it('keeps native scrolling when smooth scroll is disabled', () => {
    function Harness() {
      useSmoothScroll(false);
      return <p>Écran</p>;
    }
    render(<Harness />);
    expect(screen.getByText('Écran')).toBeInTheDocument();
  });

  it('scrolls to the top with the expected behavior', () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    scrollToTop();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    setReducedMotion(false);
    scrollToTop();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
    vi.unstubAllGlobals();
  });
});
