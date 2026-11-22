import React, { useId, useRef, useState } from 'react';

interface DepthCardProps {
  children: React.ReactNode;
  className?: string;
  as?: 'div' | 'article' | 'section';
  intensity?: number;
}

/**
 * Lightweight CSS 3D stage card:
 * Adds subtle perspective tilt and directional magenta-violet cursor sheen
 * strictly on desktop fine-pointer devices, staying crisp & zero-cost on touch mobile.
 */
export const DepthCard: React.FC<DepthCardProps> = ({
  children,
  className = '',
  as: Tag = 'div',
  intensity = 3.2,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState<string>('');
  const [coords, setCoords] = useState<{ mx: string; my: string }>({ mx: '50%', my: '25%' });

  const canTilt = () => {
    if (typeof window === 'undefined') return false;
    const fine = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return Boolean(fine && !reduced);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!canTilt() || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * intensity * 2;
    const rotateX = (0.5 - py) * intensity * 2;
    setTransform(
      `perspective(1200px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(2px)`,
    );
    setCoords({
      mx: `${(px * 100).toFixed(1)}%`,
      my: `${(py * 100).toFixed(1)}%`,
    });
  };

  const handleMouseLeave = () => {
    setTransform('');
  };

  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement>}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={
        {
          transform: transform || undefined,
          '--mx': coords.mx,
          '--my': coords.my,
        } as React.CSSProperties
      }
      className={`phoenix-surface phoenix-tilt-card relative overflow-hidden ${className}`}
    >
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
  accent?: 'magenta' | 'emerald' | 'violet';
  className?: string;
}

/**
 * Volumetric 3D-inspired SVG ring gauge with metallic inner bevel,
 * directional gradient arc, and subtle ambient halo.
 */
export const DepthRing3D: React.FC<DepthRing3DProps> = ({
  pct,
  size = 96,
  strokeWidth = 7.5,
  valueText,
  label,
  accent = 'magenta',
  className = '',
}) => {
  const gradId = useId();
  const clamped = Math.max(0, Math.min(100, pct));
  const center = size / 2;
  const radius = center - strokeWidth - 4;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);

  const stops =
    accent === 'emerald'
      ? { start: '#10B981', mid: '#34D399', end: '#6EE7B7' }
      : accent === 'violet'
      ? { start: '#7C3AED', mid: '#A855F7', end: '#F43F8E' }
      : { start: '#BE185D', mid: '#E11D74', end: '#A855F7' };

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 rounded-full opacity-35 blur-md"
        style={{
          background: `radial-gradient(circle, ${stops.mid}55 0%, transparent 72%)`,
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
          stroke="rgba(255,255,255,0.07)"
          strokeWidth={strokeWidth}
        />
        {/* Inner silver depth hairline */}
        <circle
          cx={center}
          cy={center}
          r={Math.max(4, radius - strokeWidth * 0.72)}
          fill="none"
          stroke="rgba(192,198,212,0.12)"
          strokeWidth="1"
        />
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
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono-tabular text-sm font-bold leading-none text-[#FAF8F5]">
          {valueText ?? `${Math.round(clamped)}%`}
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
