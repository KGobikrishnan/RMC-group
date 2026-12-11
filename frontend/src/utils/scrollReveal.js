import { useEffect } from 'react';

const SELECTOR = '.app-shell main .rounded-2xl, .app-shell main .rounded-3xl, .app-shell main [data-reveal]';

/**
 * Automatically reveals cards and sections smoothly as the user scrolls on any route.
 */
export function useScrollReveal(triggerKey) {
  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('rmc-revealed');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -24px 0px' }
    );

    const registerElements = () => {
      const nodes = document.querySelectorAll(SELECTOR);
      const vh = window.innerHeight || 800;
      nodes.forEach((el, idx) => {
        if (el.classList.contains('rmc-reveal-bound')) return;
        el.classList.add('rmc-reveal-bound');

        const rect = el.getBoundingClientRect();
        if (prefersReduced || rect.top < vh * 0.95) {
          el.classList.add('rmc-revealed');
          return;
        }

        el.classList.add('rmc-reveal');
        el.style.transitionDelay = `${Math.min((idx % 4) * 55, 165)}ms`;
        observer.observe(el);
      });
    };

    const rafId = window.requestAnimationFrame(registerElements);
    const mainEl = document.querySelector('.app-shell main');
    const mutObserver = mainEl
      ? new MutationObserver(() => registerElements())
      : null;

    if (mainEl && mutObserver) {
      mutObserver.observe(mainEl, { childList: true, subtree: true });
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      mutObserver?.disconnect();
    };
  }, [triggerKey]);
}
