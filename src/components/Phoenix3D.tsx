import React, { useEffect, useId, useRef, useState } from 'react';
import { useMotionPreferences } from '@/lib/motion';
import { AnimatedNumber } from '@/components/MotionPrimitives';

interface DepthCardProps {
  children: React.ReactNode;
  className?: string;
  as?: 'div' | 'article' | 'section';
  intensity?: number;
  emeraldEdge?: boolean;
  lightSweep?: boolean;
  style?: React.CSSProperties;
}

/**
 * Lightweight CSS 3D stage card:
 * Supports directional cursor tilt on desktop AND tactile press tilt,
 * emerald edge lighting, and subtle diagonal light-sweep on Android touchscreens.
 */
export const DepthCard: React.FC<DepthCardProps> = ({
  children,
  className = '',
  as: Tag = 'div',
  intensity = 6.2,
  emeraldEdge = true,
  lightSweep = true,
  style,
}) => {
  const { canAnimate } = useMotionPreferences();
  const ref = useRef<HTMLDivElement | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const [transform, setTransform] = useState<string>('');
  const [touchActive, setTouchActive] = useState<boolean>(false);
  const [coords, setCoords] = useState<{ mx: string; my: string }>({ mx: '50%', my: '25%' });

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const updateTiltFromClientXY = (clientX: number, clientY: number, scale = 1) => {
    if (!canAnimate || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const rotateY = (px - 0.5) * intensity * 2;
    const rotateX = (0.5 - py) * intensity * 2;
    setTransform(
      `perspective(880px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale(${scale})`,
    );
    setCoords({
      mx: `${(px * 100).toFixed(1)}%`,
      my: `${(py * 100).toFixed(1)}%`,
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!canAnimate || typeof window === 'undefined') return;
    if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    updateTiltFromClientXY(e.clientX, e.clientY, 1.008);
  };

  const handleMouseLeave = () => {
    setTransform('');
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    setTouchActive(true);
    if (canAnimate) {
      updateTiltFromClientXY(e.clientX, e.clientY, 0.978);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (!touchActive || !canAnimate) return;
    updateTiltFromClientXY(e.clientX, e.clientY, 0.985);
  };

  const handlePointerRelease = () => {
    if (!touchActive && !transform) return;
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setTouchActive(false);
      setTransform('');
    }, 320);
  };

  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement>}
      data-touch-active={touchActive ? 'true' : undefined}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerRelease}
      onPointerCancel={handlePointerRelease}
      onPointerLeave={handlePointerRelease}
      style={
        {
          ...style,
          touchAction: 'pan-y',
          transform: canAnimate && transform ? transform : undefined,
          '--mx': coords.mx,
          '--my': coords.my,
        } as React.CSSProperties
      }
      className={`phoenix-surface phoenix-tilt-card ${
        emeraldEdge ? 'phoenix-card-interactive' : ''
      } relative overflow-hidden ${className}`}
    >
      {lightSweep && canAnimate && (
        <span
          aria-hidden="true"
          className="phoenix-card-sweep pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 bg-gradient-to-r from-transparent via-[#34D399]/28 to-transparent"
        >
          <span className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-gradient-to-b from-transparent via-[#A7F3D0]/55 to-transparent" />
        </span>
      )}
      {children}
    </Tag>
  );
};

interface DepthRing3DProps {
  pct: number;
  size?: number;
  strokeWidth?: number;
  valueText?: string;
  label?: string;
  accent?: 'champagne' | 'emerald' | 'silver' | 'magenta' | 'violet';
  className?: string;
}

/**
 * Volumetric 3D-inspired SVG ring gauge with metallic inner bevel,
 * animated gradient arc, and subtle ambient halo.
 */
export const DepthRing3D: React.FC<DepthRing3DProps> = ({
  pct,
  size = 96,
  strokeWidth = 7.5,
  valueText,
  label,
  accent = 'emerald',
  className = '',
}) => {
  const { canAnimate } = useMotionPreferences();
  const gradId = useId();
  const clamped = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  const [renderedPct, setRenderedPct] = useState<number>(() => (canAnimate ? 0 : clamped));
  const currentRef = useRef<number>(canAnimate ? 0 : clamped);
  const mountedOnceRef = useRef(false);

  useEffect(() => {
    if (!canAnimate) {
      currentRef.current = clamped;
      setRenderedPct(clamped);
      mountedOnceRef.current = true;
      return;
    }

    const from = currentRef.current;
    const isInitial = !mountedOnceRef.current;
    mountedOnceRef.current = true;

    if (Math.abs(clamped - from) < 0.05) {
      currentRef.current = clamped;
      setRenderedPct(clamped);
      return;
    }

    let rafId = 0;
    const delayMs = isInitial ? 120 : 0;
    const durationMs = 820;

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

  const center = size / 2;
  const radius = center - strokeWidth - 4;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - renderedPct / 100);
  const goalComplete = renderedPct >= 99.5;
  const angleRad = (renderedPct / 100) * Math.PI * 2;
  const tipX = center + radius * Math.cos(angleRad);
  const tipY = center + radius * Math.sin(angleRad);

  const stops =
    accent === 'champagne'
      ? { start: '#A3865A', mid: '#D6B98C', end: '#F3E5CE', tip: '#FFF7E6' }
      : accent === 'silver' || accent === 'violet'
      ? { start: '#64748B', mid: '#CBD5E1', end: '#F8FAFC', tip: '#FFFFFF' }
      : accent === 'magenta'
      ? { start: '#B89768', mid: '#D6B98C', end: '#34D399', tip: '#A7F3D0' }
      : { start: '#059669', mid: '#10B981', end: '#6EE7B7', tip: '#D1FAE5' };

  const numericPctDisplay = valueText === undefined || valueText === `${Math.round(clamped)}%`;

  return (
    <div
      data-testid="depth-ring-3d"
      data-ring-pct={renderedPct.toFixed(1)}
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        aria-hidden="true"
        className={`motion-emerald-breathe pointer-events-none absolute inset-1 rounded-full transition-all duration-500 ${
          goalComplete ? 'blur-lg opacity-100' : renderedPct > 0.5 ? 'blur-md opacity-90' : 'blur-md opacity-40'
        }`}
        style={{
          background: `radial-gradient(circle, ${stops.mid}${goalComplete ? '88' : renderedPct > 0.5 ? '52' : '22'} 0%, transparent 72%)`,
        }}
      />
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={stops.start} />
            <stop offset="55%" stopColor={stops.mid} />
            <stop offset="100%" stopColor={stops.end} />
          </linearGradient>
        </defs>
        {/* Outer subtle metallic track bevel */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={strokeWidth}
        />
        {/* Inner silver depth hairline */}
        <circle
          cx={center}
          cy={center}
          r={Math.max(4, radius - strokeWidth * 0.72)}
          fill="none"
          stroke="rgba(192,198,212,0.14)"
          strokeWidth="1"
        />
        {/* Soft completion outer emerald bloom ring */}
        {goalComplete && (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={stops.end}
            strokeOpacity={0.32}
            strokeWidth={strokeWidth + 3.5}
          />
        )}
        {/* Volumetric gradient arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
        {/* Luminous leading arc tip marker */}
        {renderedPct > 1.5 && renderedPct < 99.5 && (
          <circle
            cx={tipX}
            cy={tipY}
            r={Math.max(2.2, strokeWidth * 0.48)}
            fill={stops.tip}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono-tabular text-sm font-bold leading-none text-[#FAF8F5]">
          {numericPctDisplay ? (
            <AnimatedNumber value={Math.round(clamped)} durationMs={760} format={v => `${v}%`} />
          ) : (
            valueText
          )}
        </span>
        {label && (
          <span className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
            {label}
          </span>
        )}
      </div>
    </div>
  );
};
