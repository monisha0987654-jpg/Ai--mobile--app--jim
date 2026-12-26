import { useEffect, useState } from 'react';

/**
 * Tracks whether the page is visible and whether the user prefers reduced motion.
 * Allows JS and CSS animations to pause automatically when the app/screen is hidden
 * (saving battery and GPU cycles on Android mobile) and respect OS reduced-motion settings.
 */
export function useMotionPreferences(): {
  isVisible: boolean;
  prefersReducedMotion: boolean;
  canAnimate: boolean;
} {
  const [isVisible, setIsVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden',
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      setIsVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);
    window.addEventListener('pageshow', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
      window.removeEventListener('pageshow', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setPrefersReducedMotion(mq.matches);
    handleChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  return {
    isVisible,
    prefersReducedMotion,
    canAnimate: isVisible && !prefersReducedMotion,
  };
}

/**
 * Syncs global CSS `.motion-paused` class on <html> when document is hidden
 * so pure-CSS ambient/liquid animations pause automatically in background tabs/apps.
 */
export function useDocumentMotionPauseSync(): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => {
      const hidden = document.visibilityState === 'hidden';
      document.documentElement.classList.toggle('motion-paused', hidden);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('focus', sync);
      window.removeEventListener('pageshow', sync);
      document.documentElement.classList.remove('motion-paused');
    };
  }, []);
}
