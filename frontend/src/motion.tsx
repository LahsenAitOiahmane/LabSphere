/* eslint-disable react-refresh/only-export-components -- motion primitives and hooks are colocated on purpose. */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { animate } from 'animejs';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { cx, formatNumber } from './ui';

gsap.registerPlugin(ScrollTrigger);

export function prefersReducedMotion() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function AnimatedNumber({
  value,
  digits = 0,
  suffix = '',
  className,
}: {
  value: number;
  digits?: number;
  suffix?: string;
  className?: string;
}) {
  const output = useRef<HTMLSpanElement>(null);
  const current = useRef(0);
  useEffect(() => {
    const element = output.current;
    if (!element) return;
    if (prefersReducedMotion()) {
      element.textContent = formatNumber(value, digits) + suffix;
      current.current = value;
      return;
    }
    const state = { value: current.current };
    const animation = animate(state, {
      value,
      duration: 1500,
      ease: 'outExpo',
      onUpdate: () => {
        element.textContent = formatNumber(state.value, digits) + suffix;
      },
      onComplete: () => {
        current.current = value;
      },
    });
    return () => {
      animation.pause();
    };
  }, [digits, suffix, value]);
  return (
    <span ref={output} className={className}>
      {formatNumber(value, digits) + suffix}
    </span>
  );
}

export function Reveal({
  children,
  className,
  delay = 0,
  y = 28,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  as?: 'div' | 'section' | 'article' | 'li';
}) {
  const element = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const target = element.current;
    if (!target || prefersReducedMotion()) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        target,
        { y, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.9,
          delay,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: target,
            start: 'top 88%',
            once: true,
          },
        },
      );
    }, target);
    return () => context.revert();
  }, [delay, y]);
  return (
    <Tag ref={element as never} className={cx('reveal', className)}>
      {children}
    </Tag>
  );
}

export function SpotlightCard({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const element = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={element}
      className={cx('spotlight-card', className)}
      style={style}
      onPointerMove={(event) => {
        const card = element.current;
        if (!card) return;
        const rect = card.getBoundingClientRect();
        // Pointer coordinates are on-screen pixels; the card may be zoomed.
        const ratio = rect.width > 0 ? card.offsetWidth / rect.width : 1;
        const spotX = (event.clientX - rect.left) * ratio;
        const spotY = (event.clientY - rect.top) * ratio;
        card.style.setProperty('--spot-x', `${spotX}px`);
        card.style.setProperty('--spot-y', `${spotY}px`);
      }}
    >
      {children}
    </div>
  );
}

export function Magnetic({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = element.current;
    if (!target || prefersReducedMotion()) return;
    const moveX = gsap.quickTo(target, 'x', {
      duration: 0.4,
      ease: 'power3.out',
    });
    const moveY = gsap.quickTo(target, 'y', {
      duration: 0.4,
      ease: 'power3.out',
    });
    function onMove(event: PointerEvent) {
      const rect = target!.getBoundingClientRect();
      moveX((event.clientX - rect.left - rect.width / 2) * 0.12);
      moveY((event.clientY - rect.top - rect.height / 2) * 0.16);
    }
    function onLeave() {
      moveX(0);
      moveY(0);
    }
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerleave', onLeave);
    return () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerleave', onLeave);
      gsap.killTweensOf(target);
      gsap.set(target, { clearProps: 'transform' });
    };
  }, []);
  return (
    <div ref={element} className={cx('magnetic', className)}>
      {children}
    </div>
  );
}

/**
 * Opt-in smooth scrolling for the editorial overview only. Operational screens
 * keep native scrolling so tables and drawers never fight the scroll hijacker.
 */
export function useSmoothScroll(enabled = true) {
  useEffect(() => {
    if (!enabled || prefersReducedMotion()) return;
    const lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
      wheelMultiplier: 0.9,
    });
    let frame = 0;
    function raf(time: number) {
      lenis.raf(time);
      frame = window.requestAnimationFrame(raf);
    }
    frame = window.requestAnimationFrame(raf);
    return () => {
      window.cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, [enabled]);
}

export function scrollToTop() {
  window.scrollTo({
    top: 0,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}
