import React, { useEffect, useId, useMemo, useState } from 'react';
import * as d3 from 'd3';
import { CheckCircle2, Droplets } from 'lucide-react';
import type { NutritionLog } from '@/types/database';
import { formatVolume, type UnitSystem } from '@/lib/nutrition-data';
import { getLocalDateKey } from '@/lib/storage';
import { useMotionPreferences } from '@/lib/motion';
import { DepthCard } from '@/components/Phoenix3D';
import { AnimatedNumber, TactileButton } from '@/components/MotionPrimitives';

interface WaterIntakeChartProps {
  waterConsumedMl: number;
  waterTargetMl: number;
  unitSystem: UnitSystem;
  nutritionLogsByDate?: Record<string, NutritionLog>;
  onAddWater: (deltaMl: number) => void;
}

type ChartMode = 'today' | 'week';

interface ChartDatum {
  key: string;
  label: string;
  consumedMl: number;
  targetMl: number;
  isToday?: boolean;
}

const CHART_WIDTH = 640;
const CHART_HEIGHT = 216;
const MARGIN = { top: 22, right: 20, bottom: 32, left: 52 };

export const WaterIntakeChart: React.FC<WaterIntakeChartProps> = ({
  waterConsumedMl,
  waterTargetMl,
  unitSystem,
  nutritionLogsByDate,
  onAddWater,
}) => {
  const { canAnimate } = useMotionPreferences();
  const gradId = useId();
  const areaGradId = useId();
  const [mode, setMode] = useState<ChartMode>('today');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [barsEntered, setBarsEntered] = useState<boolean>(() => !canAnimate);

  useEffect(() => {
    if (!canAnimate) {
      setBarsEntered(true);
      return;
    }
    setBarsEntered(false);
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setBarsEntered(true));
    });
    return () => {
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [mode, canAnimate]);

  const safeTarget = Math.max(500, waterTargetMl);
  const safeConsumed = Math.max(0, waterConsumedMl);
  const pct = Math.round((safeConsumed / safeTarget) * 100);
  const clampedPct = Math.min(100, pct);
  const remainingMl = Math.max(0, safeTarget - safeConsumed);
  const goalMet = safeConsumed >= safeTarget;

  // Build D3 dataset for Today's pacing checkpoints vs. cumulative goal
  const todayCheckpoints: ChartDatum[] = useMemo(() => {
    const shares = [
      { key: 'wake', label: 'Wake', pct: 0.16 },
      { key: 'mid-am', label: 'Mid-AM', pct: 0.34 },
      { key: 'lunch', label: 'Lunch', pct: 0.54 },
      { key: 'train', label: 'Pre-Train', pct: 0.74 },
      { key: 'evening', label: 'Evening', pct: 0.90 },
      { key: 'goal', label: 'Night', pct: 1.0 },
    ];
    return shares.map(step => {
      const checkpointTarget = Math.round(safeTarget * step.pct);
      const checkpointConsumed = Math.min(safeConsumed, checkpointTarget);
      return {
        key: step.key,
        label: step.label,
        consumedMl: checkpointConsumed,
        targetMl: checkpointTarget,
      };
    });
  }, [safeConsumed, safeTarget]);

  // Build D3 dataset for last 7 calendar days using real stored NutritionLog entries
  const weeklySeries: ChartDatum[] = useMemo(() => {
    const days: ChartDatum[] = [];
    const today = new Date();
    const todayKey = getLocalDateKey(today);
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const key = getLocalDateKey(d);
      const log = nutritionLogsByDate?.[key];
      const isToday = key === todayKey;
      days.push({
        key,
        label: isToday
          ? 'Today'
          : d.toLocaleDateString(undefined, { weekday: 'short' }),
        consumedMl: isToday ? safeConsumed : (log?.water_consumed_ml ?? 0),
        targetMl: log?.water_target_ml ?? safeTarget,
        isToday,
      });
    }
    return days;
  }, [nutritionLogsByDate, safeConsumed, safeTarget]);

  const activeData = mode === 'today' ? todayCheckpoints : weeklySeries;

  const chartGeometry = useMemo(() => {
    const innerW = CHART_WIDTH - MARGIN.left - MARGIN.right;
    const innerH = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;

    const maxConsumed = d3.max(activeData, d => d.consumedMl) ?? 0;
    const yMax = Math.max(safeTarget * 1.15, maxConsumed * 1.12, 1000);

    const xScale = d3
      .scaleBand<string>()
      .domain(activeData.map(d => d.key))
      .range([0, innerW])
      .padding(0.32);

    const yScale = d3.scaleLinear().domain([0, yMax]).nice().range([innerH, 0]);

    const goalLineGenerator = d3
      .line<ChartDatum>()
      .x(d => (xScale(d.key) ?? 0) + xScale.bandwidth() / 2)
      .y(d => yScale(d.targetMl))
      .curve(d3.curveMonotoneX);

    const consumedAreaGenerator = d3
      .area<ChartDatum>()
      .x(d => (xScale(d.key) ?? 0) + xScale.bandwidth() / 2)
      .y0(innerH)
      .y1(d => yScale(d.consumedMl))
      .curve(d3.curveMonotoneX);

    const consumedLineGenerator = d3
      .line<ChartDatum>()
      .x(d => (xScale(d.key) ?? 0) + xScale.bandwidth() / 2)
      .y(d => yScale(d.consumedMl))
      .curve(d3.curveMonotoneX);

    const yTicks = yScale.ticks(4);
    const goalY = yScale(safeTarget);

    return {
      innerW,
      innerH,
      xScale,
      yScale,
      yTicks,
      goalY,
      goalLinePath: goalLineGenerator(activeData) ?? '',
      consumedAreaPath: consumedAreaGenerator(activeData) ?? '',
      consumedLinePath: consumedLineGenerator(activeData) ?? '',
    };
  }, [activeData, safeTarget]);

  const hoveredDatum = hoveredIdx !== null ? activeData[hoveredIdx] ?? null : null;

  const formatAxisMl = (val: number) => {
    if (unitSystem === 'imperial') {
      return `${Math.round(val / 29.5735)}oz`;
    }
    return val >= 1000 ? `${(val / 1000).toFixed(1)}L` : `${Math.round(val)}`;
  };

  return (
    <DepthCard
      as="section"
      intensity={3.2}
      lightSweep={goalMet}
      style={{ '--stagger': 3 } as React.CSSProperties}
      aria-label="Water intake progress visualization"
      className="motion-card-enter rounded-2xl p-5 backdrop-blur-xl sm:p-6"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA]">
            <Droplets className="h-3.5 w-3.5" />
            <span>Hydration Analytics · Intake vs. Recommended Goal</span>
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-lg font-bold text-[#FAF8F5]">
              Water Intake Progress Chart
            </h3>
            <span className="font-mono-tabular text-xs font-semibold text-[#9CA3AF]">
              <AnimatedNumber
                value={safeConsumed}
                durationMs={420}
                format={v => formatVolume(v, unitSystem)}
              />{' '}
              / {formatVolume(safeTarget, unitSystem)}
            </span>
            {goalMet ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#34D399]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Goal Reached (<AnimatedNumber value={pct} durationMs={400} format={v => `${v}%`} />)
              </span>
            ) : (
              <span className="font-mono-tabular text-xs text-[#60A5FA]">
                <AnimatedNumber
                  value={remainingMl}
                  durationMs={420}
                  format={v => formatVolume(v, unitSystem)}
                />{' '}
                remaining · <AnimatedNumber value={clampedPct} durationMs={400} format={v => `${v}%`} />
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-white/10 bg-[#09090B]/75 p-1">
            <TactileButton
              glow={mode === 'today' ? 'subtle' : 'none'}
              onClick={() => {
                setMode('today');
                setHoveredIdx(null);
              }}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                mode === 'today'
                  ? 'bg-[#60A5FA]/25 text-[#93C5FD]'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Today Pace
            </TactileButton>
            <TactileButton
              glow={mode === 'week' ? 'subtle' : 'none'}
              onClick={() => {
                setMode('week');
                setHoveredIdx(null);
              }}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                mode === 'week'
                  ? 'bg-[#60A5FA]/25 text-[#93C5FD]'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              7-Day History
            </TactileButton>
          </div>
        </div>
      </div>

      {/* D3 Responsive SVG Visualization */}
      <div className="relative mt-4 w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#09090B]/70 p-3 sm:p-4">
        <svg
          key={mode}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="motion-screen-enter h-auto w-full overflow-visible"
          role="img"
          aria-label={`Water intake progress chart showing ${formatVolume(safeConsumed, unitSystem)} consumed out of ${formatVolume(safeTarget, unitSystem)} daily goal`}
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={goalMet ? '#34D399' : '#60A5FA'} stopOpacity="0.95" />
              <stop offset="100%" stopColor={goalMet ? '#059669' : '#2563EB'} stopOpacity="0.35" />
            </linearGradient>
            <linearGradient id={areaGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            {/* Y-axis gridlines & tabular labels */}
            {chartGeometry.yTicks.map(tickVal => {
              const yPos = chartGeometry.yScale(tickVal);
              return (
                <g key={tickVal} transform={`translate(0,${yPos})`}>
                  <line
                    x1={0}
                    x2={chartGeometry.innerW}
                    stroke="rgba(255,255,255,0.06)"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={-10}
                    dy="0.32em"
                    textAnchor="end"
                    fill="#6B7280"
                    fontSize={10}
                    style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatAxisMl(tickVal)}
                  </text>
                </g>
              );
            })}

            {/* Today cumulative area fill */}
            {mode === 'today' && chartGeometry.consumedAreaPath && (
              <path d={chartGeometry.consumedAreaPath} fill={`url(#${areaGradId})`} />
            )}

            {/* Bars rendered with D3 band & linear scales */}
            {activeData.map((d, idx) => {
              const x = chartGeometry.xScale(d.key) ?? 0;
              const barW = chartGeometry.xScale.bandwidth();
              const barY = chartGeometry.yScale(d.consumedMl);
              const barH = Math.max(0, chartGeometry.innerH - barY);
              const targetY = chartGeometry.yScale(d.targetMl);
              const targetH = Math.max(0, chartGeometry.innerH - targetY);
              const isHovered = hoveredIdx === idx;
              const metSlotGoal = d.consumedMl >= d.targetMl && d.consumedMl > 0;

              return (
                <g
                  key={d.key}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => setHoveredIdx(prev => (prev === idx ? null : idx))}
                >
                  {/* Goal target capacity track */}
                  <rect
                    x={x}
                    y={targetY}
                    width={barW}
                    height={targetH}
                    rx={6}
                    fill="rgba(255,255,255,0.04)"
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth={1}
                  />

                  {/* Consumed water volume bar (GPU scaleY for smooth Chromium/Android transitions) */}
                  <rect
                    x={x}
                    y={0}
                    width={barW}
                    height={chartGeometry.innerH}
                    rx={4}
                    fill={
                      metSlotGoal
                        ? '#34D399'
                        : isHovered
                        ? '#93C5FD'
                        : `url(#${gradId})`
                    }
                    opacity={barH > 0 ? (hoveredIdx !== null && !isHovered ? 0.6 : 1) : 0}
                    style={{
                      transform: `scaleY(${
                        barsEntered
                          ? Math.max(0, Math.min(1, barH / Math.max(1, chartGeometry.innerH)))
                          : 0
                      })`,
                      transformOrigin: `0px ${chartGeometry.innerH}px`,
                      transitionDelay: `${idx * 45}ms`,
                    }}
                    className="transition-[transform,opacity] duration-600 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  />

                  {/* X-axis label */}
                  <text
                    x={x + barW / 2}
                    y={chartGeometry.innerH + 18}
                    textAnchor="middle"
                    fill={d.isToday || isHovered ? '#FAF8F5' : '#9CA3AF'}
                    fontSize={11}
                    fontWeight={d.isToday || isHovered ? 700 : 500}
                  >
                    {d.label}
                  </text>
                </g>
              );
            })}

            {/* Today cumulative intake line */}
            {mode === 'today' && chartGeometry.consumedLinePath && (
              <path
                d={chartGeometry.consumedLinePath}
                fill="none"
                stroke="#93C5FD"
                strokeWidth={2}
                className="pointer-events-none"
              />
            )}

            {/* Recommended Goal Reference Line */}
            {mode === 'today' && chartGeometry.goalLinePath ? (
              <path
                d={chartGeometry.goalLinePath}
                fill="none"
                stroke="#D6B98C"
                strokeWidth={1.75}
                strokeDasharray="5 4"
                className="pointer-events-none"
              />
            ) : (
              <line
                x1={0}
                x2={chartGeometry.innerW}
                y1={chartGeometry.goalY}
                y2={chartGeometry.goalY}
                stroke="#D6B98C"
                strokeWidth={1.75}
                strokeDasharray="5 4"
                className="pointer-events-none"
              />
            )}

            {/* Goal tag anchored cleanly at top-right */}
            <text
              x={chartGeometry.innerW}
              y={Math.max(10, chartGeometry.goalY - 6)}
              textAnchor="end"
              fill="#D6B98C"
              fontSize={10}
              fontWeight={600}
              style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}
            >
              Goal {formatVolume(safeTarget, unitSystem)}
            </text>
          </g>
        </svg>

        {/* Legend + Live Hover/Tap Readout + Quick Adjust */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#60A5FA]" />
              <span>Consumed</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#D6B98C]" />
              <span>Recommended Goal</span>
            </span>
            {hoveredDatum && (
              <span className="font-mono-tabular font-semibold text-[#FAF8F5]">
                {hoveredDatum.label}: {formatVolume(hoveredDatum.consumedMl, unitSystem)} /{' '}
                {formatVolume(hoveredDatum.targetMl, unitSystem)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <TactileButton
              glow="subtle"
              onClick={() => onAddWater(250)}
              className="min-h-[36px] rounded-lg border border-[#60A5FA]/35 bg-[#60A5FA]/15 px-3 font-mono-tabular text-xs font-semibold text-[#93C5FD] whitespace-nowrap hover:bg-[#60A5FA]/25"
            >
              +250 ml
            </TactileButton>
            <TactileButton
              glow="subtle"
              onClick={() => onAddWater(500)}
              className="min-h-[36px] rounded-lg border border-white/10 bg-white/[0.04] px-3 font-mono-tabular text-xs font-semibold text-[#FAF8F5] whitespace-nowrap hover:border-[#60A5FA]/50"
            >
              +500 ml
            </TactileButton>
          </div>
        </div>
      </div>
    </DepthCard>
  );
};
