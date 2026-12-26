import React, { useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Scale, TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import type { ProgressEntry } from '@/types/database';
import type { PersonalRecord } from '@/lib/storage';

interface ProgressChartsSectionProps {
  progressEntries: ProgressEntry[];
  personalRecords: PersonalRecord[];
  fallbackWeightKg?: number | null;
}

type WeightWindow = '7d' | '30d' | 'all';

interface WeightChartPoint {
  pointKey: string;
  date: string;
  shortDate: string;
  weightKg: number;
  bodyFatPct: number | null;
  waistCm: number | null;
  notes: string;
  deltaFromBaseline: number;
}

interface PrChartPoint {
  pointKey: string;
  shortDate: string;
  fullDate: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  estimated1RmKg: number;
  deltaFromStart: number;
}

interface CustomTooltipPayloadItem<T> {
  payload?: T;
}

interface CustomTooltipProps<T> {
  active?: boolean;
  payload?: CustomTooltipPayloadItem<T>[];
}

const WeightTooltipCard: React.FC<CustomTooltipProps<WeightChartPoint>> = ({
  active,
  payload,
}) => {
  const pt = payload?.[0]?.payload;
  if (!active || !pt) return null;

  return (
    <div className="rounded-xl border border-[#D6B98C]/35 bg-[#07080B]/95 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md">
      <div className="font-mono-tabular text-[11px] font-semibold text-[#D6B98C]">{pt.date}</div>
      <div className="font-mono-tabular mt-1 text-base font-extrabold text-[#FAF8F5]">
        {pt.weightKg} kg
      </div>
      <div
        className={`font-mono-tabular text-[11px] font-semibold ${
          pt.deltaFromBaseline < 0
            ? 'text-[#34D399]'
            : pt.deltaFromBaseline > 0
            ? 'text-[#EAD7B7]'
            : 'text-[#94A3B8]'
        }`}
      >
        {pt.deltaFromBaseline === 0
          ? 'Baseline entry'
          : `${pt.deltaFromBaseline > 0 ? '+' : ''}${pt.deltaFromBaseline} kg vs start`}
      </div>
      {(pt.bodyFatPct !== null || pt.waistCm !== null) && (
        <div className="font-mono-tabular mt-1 text-[11px] text-[#CBD5E1]">
          {pt.bodyFatPct !== null ? `${pt.bodyFatPct}% BF` : ''}
          {pt.bodyFatPct !== null && pt.waistCm !== null ? ' · ' : ''}
          {pt.waistCm !== null ? `${pt.waistCm} cm waist` : ''}
        </div>
      )}
      {pt.notes && <div className="mt-1 max-w-[200px] truncate text-[11px] text-[#94A3B8]">{pt.notes}</div>}
    </div>
  );
};

const PrTooltipCard: React.FC<CustomTooltipProps<PrChartPoint>> = ({ active, payload }) => {
  const pt = payload?.[0]?.payload;
  if (!active || !pt) return null;

  return (
    <div className="rounded-xl border border-[#34D399]/35 bg-[#07080B]/95 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md">
      <div className="flex items-center justify-between gap-3">
        <span className="font-bold text-[#FAF8F5]">{pt.exerciseName}</span>
        <span className="font-mono-tabular text-[11px] text-[#94A3B8]">{pt.fullDate}</span>
      </div>
      <div className="font-mono-tabular mt-1.5 flex items-baseline gap-2">
        <span className="text-sm font-extrabold text-[#34D399]">
          {pt.estimated1RmKg} kg est. 1RM
        </span>
      </div>
      <div className="font-mono-tabular mt-0.5 text-[11px] text-[#EAD7B7]">
        Lift: {pt.weightKg} kg × {pt.reps} {pt.reps === 1 ? 'rep' : 'reps'}
      </div>
      {pt.deltaFromStart !== 0 && (
        <div
          className={`font-mono-tabular mt-1 text-[11px] font-semibold ${
            pt.deltaFromStart > 0 ? 'text-[#34D399]' : 'text-[#FBBF24]'
          }`}
        >
          {pt.deltaFromStart > 0 ? '+' : ''}
          {pt.deltaFromStart} kg vs first point
        </div>
      )}
    </div>
  );
};

export const ProgressChartsSection: React.FC<ProgressChartsSectionProps> = ({
  progressEntries,
  personalRecords,
  fallbackWeightKg = null,
}) => {
  const uid = useId().replace(/:/g, '');
  const weightGradId = `recharts-weight-${uid}`;
  const prGradId = `recharts-pr-${uid}`;

  const [weightWindow, setWeightWindow] = useState<WeightWindow>('all');
  const [selectedExercise, setSelectedExercise] = useState<string>('ALL');

  const sortedWeightEntries = useMemo(() => {
    return [...progressEntries]
      .filter(p => typeof p.weight_kg === 'number' && Number.isFinite(p.weight_kg))
      .sort((a, b) => {
        const dateCmp = a.entry_date.localeCompare(b.entry_date);
        if (dateCmp !== 0) return dateCmp;
        return (a.created_at || '').localeCompare(b.created_at || '');
      });
  }, [progressEntries]);

  const weightChartData = useMemo<WeightChartPoint[]>(() => {
    if (sortedWeightEntries.length === 0) return [];
    const now = Date.now();
    const filtered = sortedWeightEntries.filter(entry => {
      if (weightWindow === 'all') return true;
      const ms = new Date(`${entry.entry_date}T00:00:00`).getTime();
      if (Number.isNaN(ms)) return true;
      const daysAgo = (now - ms) / 86400000;
      return weightWindow === '7d' ? daysAgo <= 7.5 : daysAgo <= 30.5;
    });

    const source = filtered.length > 0 ? filtered : sortedWeightEntries;
    const base = source[0].weight_kg as number;
    return source.map((entry, idx) => ({
      pointKey: `${entry.entry_date}-${idx}`,
      date: entry.entry_date,
      shortDate: entry.entry_date.slice(5),
      weightKg: Number((entry.weight_kg as number).toFixed(1)),
      bodyFatPct: typeof entry.body_fat_pct === 'number' ? entry.body_fat_pct : null,
      waistCm: typeof entry.waist_cm === 'number' ? entry.waist_cm : null,
      notes: entry.notes || '',
      deltaFromBaseline: Number(((entry.weight_kg as number) - base).toFixed(1)),
    }));
  }, [sortedWeightEntries, weightWindow]);

  const weightStats = useMemo(() => {
    if (weightChartData.length === 0) {
      return {
        baseline: fallbackWeightKg ?? null,
        latest: fallbackWeightKg ?? null,
        netDelta: 0,
      };
    }
    const baseline = weightChartData[0].weightKg;
    const latest = weightChartData[weightChartData.length - 1].weightKg;
    return {
      baseline,
      latest,
      netDelta: Number((latest - baseline).toFixed(1)),
    };
  }, [weightChartData, fallbackWeightKg]);

  const exerciseOptions = useMemo(() => {
    const names = Array.from(new Set(personalRecords.map(pr => pr.exerciseName.trim()).filter(Boolean)));
    return names.sort((a, b) => a.localeCompare(b));
  }, [personalRecords]);

  const effectiveExercise =
    selectedExercise === 'ALL' || exerciseOptions.includes(selectedExercise)
      ? selectedExercise
      : 'ALL';

  const prChartData = useMemo<PrChartPoint[]>(() => {
    const filtered =
      effectiveExercise === 'ALL'
        ? personalRecords
        : personalRecords.filter(pr => pr.exerciseName.trim() === effectiveExercise);

    const chronological = [...filtered].sort((a, b) =>
      (a.achievedAt || '').localeCompare(b.achievedAt || ''),
    );
    if (chronological.length === 0) return [];

    const first1Rm = chronological[0].estimated1RmKg;
    return chronological.map((pr, idx) => {
      const isoDate = (pr.achievedAt || '').slice(0, 10) || `PR-${idx + 1}`;
      return {
        pointKey: `${isoDate}-${idx}`,
        shortDate: isoDate.length >= 10 ? isoDate.slice(5) : isoDate,
        fullDate: isoDate,
        exerciseName: pr.exerciseName,
        weightKg: Number(pr.weightKg.toFixed(1)),
        reps: pr.reps,
        estimated1RmKg: Number(pr.estimated1RmKg.toFixed(1)),
        deltaFromStart: Number((pr.estimated1RmKg - first1Rm).toFixed(1)),
      };
    });
  }, [personalRecords, effectiveExercise]);

  const prStats = useMemo(() => {
    if (prChartData.length === 0) {
      return { best1Rm: null, gainDelta: 0, topLift: null };
    }
    const first = prChartData[0];
    const last = prChartData[prChartData.length - 1];
    const peak = prChartData.reduce((best, cur) =>
      cur.estimated1RmKg > best.estimated1RmKg ? cur : best,
    );
    return {
      best1Rm: peak.estimated1RmKg,
      gainDelta: Number((last.estimated1RmKg - first.estimated1RmKg).toFixed(1)),
      topLift: peak.exerciseName,
    };
  }, [prChartData]);

  return (
    <section
      aria-label="Weight trends and personal record charts"
      className="grid gap-6 lg:grid-cols-2"
    >
      {/* Weight Trends Over Time (Recharts AreaChart) */}
      <div className="phoenix-surface rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#D6B98C]">
              <Scale className="h-3.5 w-3.5" />
              <span>Body Weight Analytics</span>
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">Weight Trends Over Time</h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {weightChartData.length} logged weigh-in{weightChartData.length === 1 ? '' : 's'}
              {weightStats.latest !== null ? ` · Latest ${weightStats.latest} kg` : ''}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex rounded-lg border border-white/10 bg-[#07080B] p-0.5">
              {(
                [
                  { id: '7d', label: '7D' },
                  { id: '30d', label: '30D' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setWeightWindow(tab.id)}
                  className={`min-h-[28px] rounded-md px-2.5 text-[11px] font-bold transition ${
                    weightWindow === tab.id
                      ? 'bg-[#D6B98C] text-[#07080B]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {weightChartData.length > 0 && (
              <span
                className={`font-mono-tabular inline-flex items-center gap-1 text-xs font-semibold ${
                  weightStats.netDelta < 0
                    ? 'text-[#34D399]'
                    : weightStats.netDelta > 0
                    ? 'text-[#EAD7B7]'
                    : 'text-[#94A3B8]'
                }`}
              >
                {weightStats.netDelta <= 0 ? (
                  <TrendingDown className="h-3.5 w-3.5" />
                ) : (
                  <TrendingUp className="h-3.5 w-3.5" />
                )}
                <span>
                  {weightStats.netDelta === 0
                    ? '0.0 kg baseline'
                    : `${weightStats.netDelta > 0 ? '+' : ''}${weightStats.netDelta} kg net`}
                </span>
              </span>
            )}
          </div>
        </div>

        {weightChartData.length > 0 ? (
          <div className="mt-5 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weightChartData} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id={weightGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D6B98C" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#D6B98C" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="shortDate"
                  stroke="#64748B"
                  tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  tickLine={false}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                />
                <YAxis
                  domain={['dataMin - 1.5', 'dataMax + 1.5']}
                  stroke="#64748B"
                  tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={v => `${v}kg`}
                  width={54}
                />
                <Tooltip content={<WeightTooltipCard />} />
                {weightStats.baseline !== null && weightChartData.length > 1 && (
                  <ReferenceLine
                    y={weightStats.baseline}
                    stroke="rgba(214, 185, 140, 0.35)"
                    strokeDasharray="4 4"
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="weightKg"
                  name="Weight (kg)"
                  stroke="#D6B98C"
                  strokeWidth={2.5}
                  fill={`url(#${weightGradId})`}
                  dot={{ r: 4, fill: '#EAD7B7', stroke: '#07080B', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#FFFFFF', stroke: '#D6B98C', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="mt-6 flex h-56 items-center justify-center rounded-xl border border-white/[0.06] bg-[#07080B]/70 p-6 text-center text-xs text-[#94A3B8]">
            No weigh-in history recorded yet. Log your body weight below to render your trend curve.
          </div>
        )}
      </div>

      {/* Personal Record Improvements Over Time (Recharts ComposedChart) */}
      <div className="phoenix-surface rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
              <Trophy className="h-3.5 w-3.5" />
              <span>Strength Telemetry</span>
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">
              Personal Record Improvements
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {prChartData.length} strength milestone{prChartData.length === 1 ? '' : 's'}
              {prStats.best1Rm !== null ? ` · Peak ${prStats.best1Rm} kg est. 1RM (${prStats.topLift})` : ''}
            </p>
          </div>

          {prChartData.length > 0 && (
            <span className="font-mono-tabular inline-flex items-center gap-1 rounded-lg border border-[#34D399]/30 bg-[#34D399]/10 px-2.5 py-1 text-xs font-bold text-[#34D399]">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>
                {prStats.gainDelta > 0
                  ? `+${prStats.gainDelta} kg est. 1RM`
                  : `${prStats.best1Rm} kg peak`}
              </span>
            </span>
          )}
        </div>

        {/* Lift Filter Strip */}
        {exerciseOptions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedExercise('ALL')}
              className={`min-h-[30px] rounded-lg px-2.5 text-[11px] font-bold transition ${
                effectiveExercise === 'ALL'
                  ? 'bg-[#34D399] text-[#050608]'
                  : 'border border-white/10 bg-[#07080B] text-[#94A3B8] hover:text-white'
              }`}
            >
              All Lifts
            </button>
            {exerciseOptions.map(name => (
              <button
                key={name}
                type="button"
                onClick={() => setSelectedExercise(name)}
                className={`min-h-[30px] rounded-lg px-2.5 text-[11px] font-bold transition ${
                  effectiveExercise === name
                    ? 'bg-[#34D399] text-[#050608]'
                    : 'border border-white/10 bg-[#07080B] text-[#94A3B8] hover:text-white'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        )}

        {prChartData.length > 0 ? (
          <>
            <div className="mt-4 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={prChartData} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id={prGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#34D399" stopOpacity={0.34} />
                      <stop offset="95%" stopColor="#34D399" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="pointKey"
                    tickFormatter={val => {
                      const str = String(val);
                      return str.length >= 10 ? str.slice(5, 10) : str;
                    }}
                    stroke="#64748B"
                    tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  />
                  <YAxis
                    domain={['dataMin - 5', 'dataMax + 5']}
                    stroke="#64748B"
                    tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={v => `${v}kg`}
                    width={54}
                  />
                  <Tooltip content={<PrTooltipCard />} />
                  <Area
                    type="monotone"
                    dataKey="estimated1RmKg"
                    name="Estimated 1RM (kg)"
                    stroke="#34D399"
                    strokeWidth={2.5}
                    fill={`url(#${prGradId})`}
                    dot={{ r: 4.5, fill: '#34D399', stroke: '#07080B', strokeWidth: 2 }}
                    activeDot={{ r: 6.5, fill: '#FFFFFF', stroke: '#34D399', strokeWidth: 2 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="weightKg"
                    name="Logged Lift (kg)"
                    stroke="#D6B98C"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    dot={{ r: 3.5, fill: '#EAD7B7', stroke: '#07080B', strokeWidth: 1.5 }}
                    activeDot={{ r: 5.5, fill: '#EAD7B7', stroke: '#07080B', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
                <span>Estimated 1RM (kg)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-[#D6B98C]" />
                <span>Logged Working Weight (kg)</span>
              </span>
            </div>
          </>
        ) : (
          <div className="mt-6 flex h-56 items-center justify-center rounded-xl border border-white/[0.06] bg-[#07080B]/70 p-6 text-center text-xs text-[#94A3B8]">
            No personal records logged yet. Log a lift under Personal Records below to plot your 1RM trajectory.
          </div>
        )}
      </div>
    </section>
  );
};
