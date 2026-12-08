import { gsap } from 'gsap';

export const DUR = {
  tap: 0.09,
  ui: 0.16,
  move: 0.24,
  view: 0.42,
} as const;

export const EASE = {
  settle: 'power3.out',
  exit: 'power2.in',
  snap: 'back.out(1.6)',
} as const;

gsap.defaults({ duration: DUR.move, ease: EASE.settle, overwrite: 'auto' });

const reduceQuery =
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

export function reducedMotion(): boolean {
  return reduceQuery?.matches ?? false;
}

export function slideTo(el: Element | null, vars: gsap.TweenVars, animate = true) {
  if (!el) return;
  if (!animate || reducedMotion()) {
    gsap.set(el, vars);
    return;
  }
  gsap.to(el, { ...vars, duration: DUR.move, ease: EASE.settle });
}

export function liftCopy(ghost: HTMLElement, onDone: () => void) {
  if (reducedMotion()) {
    onDone();
    return;
  }
  gsap
    .timeline({ onComplete: onDone })
    .fromTo(ghost, { x: 0, y: 0, rotation: 0, opacity: 1 }, { x: 4, y: -3, rotation: -0.6, duration: DUR.tap, ease: EASE.settle })
    .to(ghost, { x: 22, y: -14, rotation: -2, opacity: 0, duration: DUR.view, ease: EASE.settle });
}

export function dropIn(el: Element | null) {
  if (!el || reducedMotion()) return;
  gsap.fromTo(el, { y: -10, opacity: 0 }, { y: 0, opacity: 1, duration: DUR.move, ease: EASE.settle, clearProps: 'transform,opacity' });
}

export { gsap };
