import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Trophy } from 'lucide-react';
import { useMotionPreferences } from '@/lib/motion';

interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  decimals?: number;
  format?: (val: number) => string;
  className?: string;
}

/**
 * GPU-friendly rAF number tween for calories, protein, recovery readiness, and hydration metrics.
 * Immediately snaps when prefers-reduced-motion is active or screen is hidden.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  durationMs = 680,
  decimals = 0,
  format,
  className = '',
}) => {
  const { canAnimate } = useMotionPreferences();
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = useState<number>(() =>
    canAnimate && durationMs > 0 && safeTarget > 0 ? 0 : safeTarget,
  );
  const [pulseTick, setPulseTick] = useState(0);
  const currentRef = useRef<number>(
    canAnimate && durationMs > 0 && safeTarget > 0 ? 0 : safeTarget,
  );
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!canAnimate || durationMs <= 0) {
      currentRef.current = safeTarget;
      setDisplayValue(safeTarget);
      mountedRef.current = true;
      return;
    }

    const from = currentRef.current;
    if (Math.abs(safeTarget - from) < 0.01) {
      currentRef.current = safeTarget;
      setDisplayValue(safeTarget);
      mountedRef.current = true;
      return;
    }

    if (mountedRef.current) {
      setPulseTick(t => t + 1);
    }
    mountedRef.current = true;

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (safeTarget - from) * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = safeTarget;
        setDisplayValue(safeTarget);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [safeTarget, durationMs, canAnimate]);

  const rounded =
    decimals > 0
      ? Number(displayValue.toFixed(decimals))
      : Math.round(displayValue);

  const rendered = format ? format(rounded) : String(rounded);

  return (
    <span
      key={pulseTick > 0 ? `pop-${pulseTick}` : 'steady'}
      className={`font-mono-tabular ${pulseTick > 0 && canAnimate ? 'motion-number-pop' : ''} ${className}`}
    >
      {rendered}
    </span>
  );
};

interface GPUProgressBarProps {
  pct: number;
  barClassName?: string;
  trackClassName?: string;
  heightClass?: string;
}

/**
 * Compositor-friendly horizontal progress bar using transform: translate3d(...)
 * Animates smoothly via rAF from 0 -> target on mount and current -> target on live updates,
 * with a non-distorting leading emerald edge, re-triggerable sheen glint, and completion bloom.
 */
export const GPUProgressBar: React.FC<GPUProgressBarProps> = ({
  pct,
  barClassName = 'bg-gradient-to-r from-[#059669] via-[#10B981] to-[#6EE7B7]',
  trackClassName = 'bg-white/[0.08]',
  heightClass = 'h-1.5',
}) => {
  const { canAnimate } = useMotionPreferences();
  const clamped = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  const [renderedPct, setRenderedPct] = useState<number>(() => (canAnimate ? 0 : clamped));
  const [sweepKey, setSweepKey] = useState<number>(0);
  const currentRef = useRef<number>(canAnimate ? 0 : clamped);
  const prevTargetRef = useRef<number>(canAnimate ? 0 : clamped);
  const mountedOnceRef = useRef(false);

  useEffect(() => {
    if (!canAnimate) {
      currentRef.current = clamped;
      prevTargetRef.current = clamped;
      setRenderedPct(clamped);
      mountedOnceRef.current = true;
      return;
    }

    const from = currentRef.current;
    if (clamped > prevTargetRef.current + 0.4) {
      setSweepKey(k => k + 1);
    }
    prevTargetRef.current = clamped;

    const isInitial = !mountedOnceRef.current;
    mountedOnceRef.current = true;

    if (Math.abs(clamped - from) < 0.05) {
      currentRef.current = clamped;
      setRenderedPct(clamped);
      return;
    }

    let rafId = 0;
    const delayMs = isInitial ? 110 : 0;
    const durationMs = 700;

    const startAnim = () => {
      const startTime = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        const next = from + (clamped - from) * eased;
        currentRef.current = next;
        setRenderedPct(next);
        if (t < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          currentRef.current = clamped;
          setRenderedPct(clamped);
        }
      };
      rafId = requestAnimationFrame(step);
    };

    const timerId = delayMs > 0 ? window.setTimeout(startAnim, delayMs) : null;
    if (delayMs === 0) startAnim();

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [clamped, canAnimate]);

  const isComplete = renderedPct >= 99.5;
  const visible = renderedPct > 0.25;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-full transition-shadow duration-500 ${trackClassName} ${heightClass} ${
        isComplete ? 'motion-bar-complete ring-1 ring-[#34D399]/50' : ''
      }`}
    >
      <div
        className={`relative h-full w-full overflow-hidden rounded-full ${barClassName}`}
        style={{
          transform: `translate3d(${renderedPct - 100}%, 0, 0)`,
          opacity: visible ? 1 : 0,
        }}
      >
        {canAnimate && sweepKey > 0 && visible && (
          <div
            key={sweepKey}
            aria-hidden="true"
            className="motion-bar-glint pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent"
          />
        )}
        {visible && renderedPct < 100 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 bottom-0 w-1.5 rounded-full bg-[#A7F3D0] shadow-[0_0_10px_#34D399]"
          />
        )}
      </div>
    </div>
  );
};

interface LiquidHydrationBarProps {
  pct: number;
  goalMet: boolean;
  heightClass?: string;
  className?: string;
}

/**
 * Liquid-inspired obsidian & emerald hydration chamber bar.
 * Animates fill level smoothly via rAF + GPU transform (`translate3d`) from 0 -> target on load
 * and current -> target on live updates, with a visible emerald wave, sweep glint & completion glow.
 */
export const LiquidHydrationBar: React.FC<LiquidHydrationBarProps> = ({
  pct,
  goalMet,
  heightClass = 'h-3.5',
  className = '',
}) => {
  const { canAnimate } = useMotionPreferences();
  const clipId = useId();
  const clamped = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  const [renderedPct, setRenderedPct] = useState<number>(() => (canAnimate ? 0 : clamped));
  const [sweepKey, setSweepKey] = useState<number>(0);
  const currentRef = useRef<number>(canAnimate ? 0 : clamped);
  const prevTargetRef = useRef<number>(canAnimate ? 0 : clamped);
  const mountedOnceRef = useRef(false);

  useEffect(() => {
    if (!canAnimate) {
      currentRef.current = clamped;
      prevTargetRef.current = clamped;
      setRenderedPct(clamped);
      mountedOnceRef.current = true;
      return;
    }

    const from = currentRef.current;
    if (clamped > prevTargetRef.current + 0.4) {
      setSweepKey(k => k + 1);
    }
    prevTargetRef.current = clamped;

    const isInitial = !mountedOnceRef.current;
    mountedOnceRef.current = true;

    if (Math.abs(clamped - from) < 0.05) {
      currentRef.current = clamped;
      setRenderedPct(clamped);
      return;
    }

    let rafId = 0;
    const delayMs = isInitial ? 120 : 0;
    const durationMs = 740;

    const startAnim = () => {
      const startTime = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        const next = from + (clamped - from) * eased;
        currentRef.current = next;
        setRenderedPct(next);
        if (t < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          currentRef.current = clamped;
          setRenderedPct(clamped);
        }
      };
      rafId = requestAnimationFrame(step);
    };

    const timerId = delayMs > 0 ? window.setTimeout(startAnim, delayMs) : null;
    if (delayMs === 0) startAnim();

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [clamped, canAnimate]);

  const visible = renderedPct > 0.25;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-full border bg-[#07090D] shadow-inner transition-all duration-500 ${
        goalMet
          ? 'motion-bar-complete border-[#34D399]/75 shadow-[0_0_20px_rgba(16,185,129,0.52)]'
          : 'border-white/[0.14]'
      } ${heightClass} ${className}`}
      aria-hidden="true"
    >
      {/* Liquid column translated smoothly from left using GPU transform */}
      <div
        className="relative h-full w-full origin-left overflow-hidden rounded-full"
        style={{
          transform: `translate3d(${renderedPct - 100}%, 0, 0)`,
          opacity: visible ? 1 : 0,
        }}
      >
        <div
          className={`h-full w-full transition-colors duration-500 ${
            goalMet
              ? 'bg-gradient-to-r from-[#059669] via-[#10B981] to-[#6EE7B7]'
              : 'bg-gradient-to-r from-[#0F766E] via-[#10B981] to-[#34D399]'
          }`}
        />

        {canAnimate && sweepKey > 0 && visible && (
          <div
            key={sweepKey}
            aria-hidden="true"
            className="motion-bar-glint pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent"
          />
        )}

        {/* Visible seamless dual-cycle liquid meniscus wave */}
        <svg
          viewBox="0 0 240 20"
          preserveAspectRatio="none"
          className="motion-liquid-wave pointer-events-none absolute inset-0 h-full w-[200%]"
        >
          <defs>
            <clipPath id={clipId}>
              <rect x="0" y="0" width="240" height="20" />
            </clipPath>
          </defs>
          <g clipPath={`url(#${clipId})`}>
            <path
              d="M0 9 Q 30 2, 60 9 T 120 9 T 180 9 T 240 9 L 240 20 L 0 20 Z"
              fill="rgba(167, 243, 208, 0.58)"
            />
            <path
              d="M0 11 Q 30 16, 60 11 T 120 11 T 180 11 T 240 11 L 240 20 L 0 20 Z"
              fill="rgba(255, 255, 255, 0.30)"
            />
          </g>
        </svg>

        {/* Luminous leading meniscus edge */}
        <div className="absolute right-0 top-0 bottom-0 w-1.5 bg-[#A7F3D0]/95 shadow-[0_0_12px_#34D399]" />
      </div>
      {/* Specular titanium glass highlight */}
      <div className="pointer-events-none absolute inset-x-2 top-[1px] h-[1px] rounded-full bg-white/25" />
    </div>
  );
};

interface AnimatedCollapseProps {
  open: boolean;
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  unmountAfterClose?: boolean;
}

/**
 * Smooth open/close expandable section using CSS grid-row interpolation + opacity/translate3d.
 * Respects reduced-motion settings and can optionally unmount heavy children after closing completes.
 */
export const AnimatedCollapse: React.FC<AnimatedCollapseProps> = ({
  open,
  children,
  className = '',
  innerClassName = '',
  unmountAfterClose = false,
}) => {
  const { canAnimate } = useMotionPreferences();
  const [shouldRender, setShouldRender] = useState<boolean>(open);
  const [visualOpen, setVisualOpen] = useState<boolean>(open);

  useEffect(() => {
    if (open) {
      setShouldRender(true);
      if (!canAnimate) {
        setVisualOpen(true);
        return;
      }
      const raf = requestAnimationFrame(() => {
        setVisualOpen(true);
      });
      return () => cancelAnimationFrame(raf);
    }

    setVisualOpen(false);
    if (!unmountAfterClose) return;
    if (!canAnimate) {
      setShouldRender(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, 330);
    return () => window.clearTimeout(timer);
  }, [open, canAnimate, unmountAfterClose]);

  if (unmountAfterClose && !shouldRender && !open) {
    return null;
  }

  return (
    <div
      data-open={visualOpen ? 'true' : 'false'}
      aria-hidden={!open}
      className={`motion-collapse ${open ? '' : 'pointer-events-none'} ${className}`}
    >
      <div className={`motion-collapse-inner ${innerClassName}`}>{children}</div>
    </div>
  );
};

interface TactileRipple {
  id: number;
  x: number;
  y: number;
  size: number;
}

interface TactileButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  glow?: 'emerald' | 'subtle' | 'none';
  rippleColorClass?: string;
}

/**
 * Tactile action button with spring press, optional emerald illumination,
 * and a compositor-only radial tap ripple from exact touch/click coordinates.
 */
export const TactileButton: React.FC<TactileButtonProps> = ({
  glow = 'none',
  rippleColorClass = 'bg-white/30',
  className = '',
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  children,
  type = 'button',
  ...rest
}) => {
  const { canAnimate } = useMotionPreferences();
  const [ripples, setRipples] = useState<TactileRipple[]>([]);
  const [isPressed, setIsPressed] = useState(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(id => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      onPointerDown?.(e);
      if (rest.disabled) return;
      if (canAnimate) {
        setIsPressed(true);
      }
      if (!canAnimate) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const hasCoords = e.clientX !== 0 || e.clientY !== 0;
      const x = hasCoords ? e.clientX - rect.left : rect.width / 2;
      const y = hasCoords ? e.clientY - rect.top : rect.height / 2;
      const size = Math.max(rect.width, rect.height, 44);
      const id = Date.now() + Math.random();
      setRipples(prev => [...prev.slice(-2), { id, x, y, size }]);
      const timerId = window.setTimeout(() => {
        setRipples(prev => prev.filter(r => r.id !== id));
      }, 520);
      timersRef.current.push(timerId);
    },
    [canAnimate, onPointerDown, rest.disabled],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      onPointerUp?.(e);
      const t = window.setTimeout(() => setIsPressed(false), 90);
      timersRef.current.push(t);
    },
    [onPointerUp],
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      onPointerCancel?.(e);
      setIsPressed(false);
    },
    [onPointerCancel],
  );

  const glowClass =
    glow === 'emerald'
      ? 'motion-btn-emerald-glow'
      : glow === 'subtle'
      ? 'hover:shadow-[0_0_24px_-10px_rgba(52,211,153,0.42)] active:shadow-[0_0_20px_-6px_rgba(52,211,153,0.5)] data-[pressed=true]:shadow-[0_0_20px_-6px_rgba(52,211,153,0.5)]'
      : '';

  return (
    <button
      type={type}
      data-pressed={isPressed ? 'true' : undefined}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerLeave={() => setIsPressed(false)}
      className={`motion-btn-tactile ${glowClass} ${className}`}
      {...rest}
    >
      {children}
      {ripples.map(r => (
        <span
          key={r.id}
          aria-hidden="true"
          className={`motion-tap-ripple ${rippleColorClass}`}
          style={{
            left: r.x,
            top: r.y,
            width: r.size,
            height: r.size,
          }}
        />
      ))}
    </button>
  );
};

interface HeroFloatingSculptureProps {
  className?: string;
}

/**
 * Floating 3D metallic titanium & emerald performance sculpture
 * anchored inside the Home Hero card across mobile and desktop viewports.
 * Features continuous floating orbital depth, specular prism reflections,
 * emerald rim lighting, and interactive touch/pointer 3D tilt response.
 */
export const HeroFloatingSculpture: React.FC<HeroFloatingSculptureProps> = ({
  className = '',
}) => {
  const { canAnimate } = useMotionPreferences();
  const rootRef = useRef<HTMLButtonElement | null>(null);
  const [pulseCount, setPulseCount] = useState(0);
  const [boosted, setBoosted] = useState(false);
  const [pointerActive, setPointerActive] = useState(false);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; sx: number; sy: number }>({
    rx: 8,
    ry: -10,
    sx: 35,
    sy: 25,
  });
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const updateTiltFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (!canAnimate || !rootRef.current) return;
      const rect = rootRef.current.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      setTilt({
        ry: (px - 0.5) * 32,
        rx: (0.5 - py) * 28,
        sx: Math.round(px * 100),
        sy: Math.round(py * 100),
      });
    },
    [canAnimate],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canAnimate) return;
    setPointerActive(true);
    updateTiltFromPointer(e.clientX, e.clientY);
    setPulseCount(c => c + 1);
    setBoosted(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setBoosted(false), 620);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canAnimate) return;
    if (pointerActive || e.pointerType === 'mouse') {
      updateTiltFromPointer(e.clientX, e.clientY);
    }
  };

  const handlePointerRelease = () => {
    setPointerActive(false);
    setTilt({ rx: 8, ry: -10, sx: 35, sy: 25 });
  };

  const hasPositionClass = /(?:^|\s)(?:absolute|fixed|sticky|relative)(?:\s|$)/.test(className);
  const interactiveTransform = canAnimate
    ? `perspective(740px) rotateX(${tilt.rx.toFixed(1)}deg) rotateY(${tilt.ry.toFixed(1)}deg) scale(${
        boosted ? 1.12 : pointerActive ? 1.06 : 1
      })`
    : undefined;

  return (
    <button
      ref={rootRef}
      type="button"
      aria-label="Interact with 3D performance sculpture"
      data-interacted={boosted || pointerActive ? 'true' : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerRelease}
      onPointerCancel={handlePointerRelease}
      onPointerLeave={handlePointerRelease}
      className={`pointer-events-auto cursor-pointer touch-pan-y select-none rounded-full bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/70 ${
        hasPositionClass ? '' : 'relative'
      } ${className}`}
    >
      <div
        data-testid="hero-sculpture-tilt"
        className="relative h-full w-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{
          transform: interactiveTransform,
          transformStyle: 'preserve-3d',
        }}
      >
        <div className="motion-float-sculpture relative h-full w-full" style={{ transformStyle: 'preserve-3d' }}>
          {/* Ambient volumetric emerald glow core */}
          <div
            className={`motion-emerald-breathe absolute -inset-1 rounded-full blur-xl transition-opacity duration-300 ${
              boosted || pointerActive
                ? 'bg-[radial-gradient(circle,rgba(52,211,153,0.72)_0%,rgba(16,185,129,0.34)_48%,transparent_76%)] opacity-100'
                : 'bg-[radial-gradient(circle,rgba(16,185,129,0.5)_0%,rgba(52,211,153,0.22)_48%,transparent_76%)]'
            }`}
          />

          {/* Tap impulse emerald flare */}
          {pulseCount > 0 && canAnimate && (
            <span
              key={pulseCount}
              aria-hidden="true"
              className="motion-sculpture-flare pointer-events-none absolute inset-1 rounded-full border-2 border-[#6EE7B7]/90 shadow-[0_0_28px_rgba(52,211,153,0.8)]"
            />
          )}

          {/* Outer chrome bevel orbital ring */}
          <div
            className="motion-orbit-slow absolute inset-0 rounded-full border border-[#E2E8F0]/50 shadow-[0_0_30px_-6px_rgba(52,211,153,0.52),inset_0_1px_0_rgba(255,255,255,0.45)]"
            style={{
              animationDuration: '14s',
              transform: 'rotateX(22deg)',
              transformStyle: 'preserve-3d',
            }}
          >
            <span className="absolute -top-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#6EE7B7] shadow-[0_0_16px_#34D399]" />
            <span className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#D6B98C] shadow-[0_0_10px_#D6B98C]" />
          </div>

          {/* Counter-rotating emerald chamfer ring */}
          <div
            className="motion-orbit-reverse absolute inset-2.5 sm:inset-4 rounded-full border border-dashed border-[#34D399]/75 shadow-[inset_0_0_16px_rgba(16,185,129,0.25)]"
            style={{ animationDuration: '19s' }}
          />

          {/* Brushed obsidian & titanium prism core with dynamic specular sheen */}
          <div
            className={`absolute inset-4 sm:inset-9 flex items-center justify-center overflow-hidden rounded-[22px] border bg-gradient-to-br from-[#1C212D]/95 via-[#0C0E14]/95 to-[#06070A] backdrop-blur-md transition-all duration-300 ${
              boosted || pointerActive
                ? 'border-[#6EE7B7]/90 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_0_36px_rgba(16,185,129,0.75)]'
                : 'border-[#34D399]/50 shadow-[inset_0_1px_1px_rgba(255,255,255,0.26),0_22px_40px_-14px_rgba(0,0,0,0.92),0_0_24px_-6px_rgba(16,185,129,0.42)]'
            }`}
            style={{ transform: 'translateZ(14px)' }}
          >
            {/* Dynamic specular highlight tracking pointer/touch */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-200"
              style={{
                background: `radial-gradient(circle at ${tilt.sx}% ${tilt.sy}%, rgba(167,243,208,0.34), rgba(255,255,255,0.08) 38%, transparent 70%)`,
              }}
            />
            <div className="relative flex h-9 w-9 sm:h-12 sm:w-12 items-center justify-center rounded-xl border border-[#34D399]/65 bg-[#10B981]/22 shadow-[inset_0_0_14px_rgba(52,211,153,0.35)]">
              <div className="h-4 w-4 sm:h-5 sm:w-5 rotate-45 rounded-[4px] border border-[#A7F3D0] bg-gradient-to-tr from-[#059669] via-[#10B981] to-[#D1FAE5] shadow-[0_0_24px_rgba(52,211,153,0.95)]" />
            </div>
          </div>
        </div>
      </div>
    </button>
  );
};

export interface UnlockedAchievement {
  id: string;
  title: string;
  subtitle: string;
}

const CONFETTI_SHARDS: Array<{
  cx: string;
  cy: string;
  cr: string;
  color: string;
  delay: string;
  w: string;
  h: string;
}> = [
  { cx: '-128px', cy: '-72px', cr: '240deg', color: '#34D399', delay: '0ms', w: '9px', h: '5px' },
  { cx: '-104px', cy: '-98px', cr: '-210deg', color: '#D6B98C', delay: '25ms', w: '7px', h: '7px' },
  { cx: '-74px', cy: '-114px', cr: '295deg', color: '#6EE7B7', delay: '45ms', w: '8px', h: '4px' },
  { cx: '-46px', cy: '-122px', cr: '-260deg', color: '#F8FAFC', delay: '15ms', w: '6px', h: '8px' },
  { cx: '-16px', cy: '-126px', cr: '225deg', color: '#A7F3D0', delay: '35ms', w: '8px', h: '5px' },
  { cx: '14px', cy: '-124px', cr: '-240deg', color: '#34D399', delay: '20ms', w: '9px', h: '5px' },
  { cx: '46px', cy: '-118px', cr: '275deg', color: '#EAD7B7', delay: '50ms', w: '7px', h: '7px' },
  { cx: '78px', cy: '-108px', cr: '-290deg', color: '#6EE7B7', delay: '30ms', w: '8px', h: '4px' },
  { cx: '108px', cy: '-90px', cr: '230deg', color: '#D6B98C', delay: '55ms', w: '7px', h: '6px' },
  { cx: '132px', cy: '-66px', cr: '-205deg', color: '#A7F3D0', delay: '40ms', w: '8px', h: '5px' },
  { cx: '-116px', cy: '-38px', cr: '175deg', color: '#10B981', delay: '70ms', w: '6px', h: '6px' },
  { cx: '-82px', cy: '-60px', cr: '-195deg', color: '#F3E5CE', delay: '60ms', w: '8px', h: '4px' },
  { cx: '-34px', cy: '-84px', cr: '315deg', color: '#34D399', delay: '85ms', w: '7px', h: '5px' },
  { cx: '28px', cy: '-88px', cr: '-310deg', color: '#F8FAFC', delay: '75ms', w: '6px', h: '7px' },
  { cx: '84px', cy: '-56px', cr: '215deg', color: '#10B981', delay: '65ms', w: '7px', h: '5px' },
  { cx: '122px', cy: '-36px', cr: '-170deg', color: '#EAD7B7', delay: '80ms', w: '8px', h: '4px' },
  { cx: '-56px', cy: '-42px', cr: '260deg', color: '#D6B98C', delay: '95ms', w: '6px', h: '6px' },
  { cx: '58px', cy: '-42px', cr: '-250deg', color: '#6EE7B7', delay: '90ms', w: '6px', h: '6px' },
];

interface AchievementCelebrationProps {
  achievement: UnlockedAchievement | null;
}

/**
 * High-impact studio achievement unlock celebration with glowing trophy & compositor confetti burst.
 * Triggered strictly on genuine achievement state transitions.
 */
export const AchievementCelebration: React.FC<AchievementCelebrationProps> = ({
  achievement,
}) => {
  const { canAnimate } = useMotionPreferences();
  if (!achievement) return null;

  return (
    <div
      key={achievement.id}
      role="status"
      aria-live="polite"
      data-testid="home-achievement-celebration"
      className="pointer-events-none fixed bottom-24 left-1/2 z-50 w-[min(92vw,372px)] -translate-x-1/2 lg:bottom-10"
    >
      <div className="motion-trophy-toast phoenix-surface relative flex items-center gap-3.5 overflow-visible rounded-2xl border border-[#34D399]/80 bg-[#0A0D13]/96 px-4 py-4 shadow-[0_22px_60px_-10px_rgba(16,185,129,0.72),inset_0_1px_0_rgba(167,243,208,0.35)] backdrop-blur-xl">
        {/* Studio metallic sheen sweep */}
        {canAnimate && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <div className="motion-trophy-sheen absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#6EE7B7]/25 to-transparent" />
          </div>
        )}

        {/* Confetti burst shards anchored above the trophy */}
        {canAnimate && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-10 top-6 h-0 w-0 overflow-visible"
          >
            {CONFETTI_SHARDS.map((shard, idx) => (
              <span
                key={idx}
                className="motion-confetti-shard absolute rounded-[2px] shadow-[0_0_8px_rgba(52,211,153,0.45)]"
                style={
                  {
                    width: shard.w,
                    height: shard.h,
                    backgroundColor: shard.color,
                    animationDelay: shard.delay,
                    '--cx': shard.cx,
                    '--cy': shard.cy,
                    '--cr': shard.cr,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#6EE7B7]/70 bg-gradient-to-br from-[#34D399]/35 via-[#10B981]/20 to-[#D6B98C]/20 text-[#6EE7B7] shadow-[0_0_28px_rgba(16,185,129,0.65)]">
          <Trophy className="motion-trophy-emblem h-6 w-6 drop-shadow-[0_0_10px_rgba(110,231,183,0.85)]" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-[#6EE7B7]">
            Milestone Unlocked
          </p>
          <p className="truncate text-sm font-extrabold text-[#F8FAFC]">
            {achievement.title}
          </p>
          <p className="truncate text-xs text-[#E2E8F0]">{achievement.subtitle}</p>
        </div>
      </div>
    </div>
  );
};

interface CircularCountdownRingProps {
  progressPct: number;
  size?: number;
  strokeWidth?: number;
  accent?: 'emerald' | 'champagne';
  className?: string;
  children?: React.ReactNode;
}

/**
 * Crisp SVG circular countdown / activation ring with emerald or champagne stroke.
 */
export const CircularCountdownRing: React.FC<CircularCountdownRingProps> = ({
  progressPct,
  size = 56,
  strokeWidth = 4,
  accent = 'emerald',
  className = '',
  children,
}) => {
  const { canAnimate } = useMotionPreferences();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number.isFinite(progressPct) ? progressPct : 0));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;
  const strokeColor = accent === 'emerald' ? '#34D399' : '#D6B98C';
  const glowColor = accent === 'emerald' ? 'rgba(52, 211, 153, 0.55)' : 'rgba(214, 185, 140, 0.45)';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{
            transition: canAnimate ? 'stroke-dashoffset 240ms cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
            filter: `drop-shadow(0 0 6px ${glowColor})`,
          }}
        />
      </svg>
      {children && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {children}
        </div>
      )}
    </div>
  );
};

export type CoachVisualState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface CoachStateVisualizerProps {
  state: CoachVisualState;
  compact?: boolean;
  className?: string;
}

const COACH_BAR_HEIGHTS: Record<CoachVisualState, number[]> = {
  idle: [0.32, 0.55, 0.42, 0.6, 0.35],
  listening: [0.5, 0.95, 0.72, 1, 0.58],
  thinking: [0.45, 0.75, 0.98, 0.75, 0.45],
  speaking: [0.62, 1, 0.78, 0.94, 0.65],
};

/**
 * Context-aware studio equalizer & state aura for Aria AI Coach.
 * Adapts rhythm, height, and emerald/champagne lighting to real voice/thinking/idle state.
 */
export const CoachStateVisualizer: React.FC<CoachStateVisualizerProps> = ({
  state,
  compact = false,
  className = '',
}) => {
  const { canAnimate } = useMotionPreferences();
  const heights = COACH_BAR_HEIGHTS[state];
  const isActive = state !== 'idle';

  const barColor =
    state === 'thinking'
      ? 'bg-gradient-to-t from-[#D6B98C] to-[#F3E5CE]'
      : state === 'listening'
      ? 'bg-gradient-to-t from-[#059669] via-[#34D399] to-[#A7F3D0]'
      : state === 'speaking'
      ? 'bg-gradient-to-t from-[#10B981] to-[#6EE7B7]'
      : 'bg-[#34D399]/65';

  return (
    <div
      data-coach-state={state}
      aria-label={`Coach state: ${state}`}
      className={`inline-flex items-end gap-1 ${compact ? 'h-4' : 'h-5'} ${className}`}
    >
      {heights.map((h, idx) => (
        <span
          key={idx}
          className={`w-1 rounded-full transition-colors duration-200 ${barColor} ${
            canAnimate && isActive ? 'motion-coach-bar' : ''
          }`}
          style={{
            height: `${Math.round(h * 100)}%`,
            animationDelay: canAnimate && isActive ? `${idx * 110}ms` : undefined,
            animationDuration:
              state === 'listening' ? '680ms' : state === 'thinking' ? '920ms' : '780ms',
          }}
        />
      ))}
    </div>
  );
};

interface StageTransitionVeilProps {
  transitionKey: string | number;
  className?: string;
}

/**
 * Non-blocking GPU crossfade shimmer used when switching trainer gender, 3D rig, or active stage.
 */
export const StageTransitionVeil: React.FC<StageTransitionVeilProps> = ({
  transitionKey,
  className = '',
}) => {
  const { canAnimate } = useMotionPreferences();
  if (!canAnimate) return null;

  return (
    <div
      key={transitionKey}
      aria-hidden="true"
      className={`motion-trainer-veil pointer-events-none absolute inset-0 z-10 overflow-hidden ${className}`}
    >
      <div className="h-full w-full bg-gradient-to-r from-[#07080B]/70 via-[#10B981]/18 to-[#07080B]/40" />
    </div>
  );
};
