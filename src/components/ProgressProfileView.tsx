import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type {
  DietaryPreference,
  FitnessLevel,
  Goal,
  Profile,
  ProgressEntry,
  RecoveryCheckin,
  TrainingLocation,
  WorkoutLog,
} from '@/types/database';
import { computeRecoveryScore } from '@/lib/workout-utils';
import progressAthleteImg from '@/assets/images/phoenix_progress_studio_1795371733369.jpg';
import { MediaFrame } from '@/components/MediaFrame';
import { DepthRing3D } from '@/components/Phoenix3D';

interface ProgressProfileViewProps {
  profile: Profile;
  workoutLogs: WorkoutLog[];
  recoveryHistory: RecoveryCheckin[];
  progressEntries: ProgressEntry[];
  isProUnlocked: boolean;
  onToggleTestMode: () => void;
  onOpenPaywall: (reason: string) => void;
  onOpenOnboarding: () => void;
  onSaveProfile: (next: Profile) => void;
  onAddProgress: (entry: {
    weight_kg: number;
    body_fat_pct: number | null;
    waist_cm: number | null;
    notes: string;
  }) => void;
  onResetDemo: () => void;
}

const EQUIPMENT_OPTIONS = [
  { key: 'bodyweight', label: 'Bodyweight' },
  { key: 'dumbbells', label: 'Dumbbells' },
  { key: 'barbell', label: 'Barbell' },
  { key: 'bench', label: 'Bench' },
  { key: 'pullup_bar', label: 'Pull-Up Bar' },
  { key: 'kettlebell', label: 'Kettlebell' },
];

const EXCLUSION_OPTIONS = ['dairy-free', 'gluten-free', 'nut-free'];

export const ProgressProfileView: React.FC<ProgressProfileViewProps> = ({
  profile,
  workoutLogs,
  recoveryHistory,
  progressEntries,
  isProUnlocked,
  onToggleTestMode,
  onOpenPaywall,
  onOpenOnboarding,
  onSaveProfile,
  onAddProgress,
  onResetDemo,
}) => {
  const [draft, setDraft] = useState<Profile>(profile);
  const [profileSaved, setProfileSaved] = useState(false);
  const [chartScope, setChartScope] = useState<'weekly' | 'monthly'>('weekly');

  const [weightInput, setWeightInput] = useState(String(profile.weight_kg ?? 76));
  const [bfInput, setBfInput] = useState('');
  const [waistInput, setWaistInput] = useState('');
  const [progressNote, setProgressNote] = useState('');

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({ ...draft, onboarding_completed: true, updated_at: new Date().toISOString() });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 3000);
  };

  const toggleEquipment = (eq: string) => {
    const current = draft.available_equipment ?? [];
    const next = current.includes(eq) ? current.filter(i => i !== eq) : [...current, eq];
    setDraft({ ...draft, available_equipment: next });
  };

  const toggleExclusion = (pref: string) => {
    const current = draft.food_preferences ?? [];
    const next = current.includes(pref) ? current.filter(i => i !== pref) : [...current, pref];
    setDraft({ ...draft, food_preferences: next });
  };

  const handleProgressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(weightInput);
    if (!Number.isFinite(w) || w <= 20) return;
    const bf = bfInput.trim() ? Number(bfInput) : null;
    const waist = waistInput.trim() ? Number(waistInput) : null;
    onAddProgress({
      weight_kg: w,
      body_fat_pct: bf && Number.isFinite(bf) ? bf : null,
      waist_cm: waist && Number.isFinite(waist) ? waist : null,
      notes: progressNote.trim(),
    });
    setBfInput('');
    setWaistInput('');
    setProgressNote('');
  };

  const weightPoints = useMemo(
    () =>
      progressEntries
        .filter(p => typeof p.weight_kg === 'number' && p.weight_kg !== null)
        .map(p => ({ date: p.entry_date, value: p.weight_kg as number })),
    [progressEntries],
  );

  const recoveryPoints = useMemo(
    () =>
      [...recoveryHistory]
        .slice(0, 7)
        .reverse()
        .map(r => ({
          date: r.checkin_date,
          value: r.recovery_score || computeRecoveryScore(r),
        })),
    [recoveryHistory],
  );

  const {
    weeklyActiveDays,
    totalCaloriesBurned,
    totalMinutesTrained,
    weeklyBars,
    monthlyBars,
  } = useMemo(() => {
    const today = new Date();
    const dayMap: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`;
      dayMap[key] = 0;
    }

    const weekBuckets = [0, 0, 0, 0]; // [3w ago, 2w ago, 1w ago, this week]
    let caloriesSum = 0;
    let minutesSum = 0;

    for (const log of workoutLogs) {
      const mins = log.duration_min ?? 30;
      const burned = Math.round(mins * 7.2);
      caloriesSum += burned;
      minutesSum += mins;
      const dateKey = log.completed_at.slice(0, 10);
      if (dateKey in dayMap) {
        dayMap[dateKey] += burned;
      }
      const diffDays = Math.floor((today.getTime() - new Date(log.completed_at).getTime()) / 86400000);
      if (diffDays >= 0 && diffDays < 28) {
        const weekIdx = 3 - Math.min(3, Math.floor(diffDays / 7));
        weekBuckets[weekIdx] += burned;
      }
    }

    const wBars = Object.entries(dayMap).map(([date, kcal]) => ({
      label: date.slice(5),
      kcal,
    }));
    const mBars = weekBuckets.map((kcal, i) => ({
      label: i === 3 ? 'This Wk' : `Wk -${3 - i}`,
      kcal,
    }));
    const activeDays = wBars.filter(b => b.kcal > 0).length;

    return {
      weeklyActiveDays: activeDays,
      totalCaloriesBurned: caloriesSum,
      totalMinutesTrained: minutesSum,
      weeklyBars: wBars,
      monthlyBars: mBars,
    };
  }, [workoutLogs]);

  const activeBars = chartScope === 'weekly' ? weeklyBars : monthlyBars;
  const maxBarKcal = Math.max(250, ...activeBars.map(b => b.kcal));

  const targetDays = Math.max(1, profile.training_days_per_week || 4);
  const goalCompletionPct = Math.min(100, Math.round((weeklyActiveDays / targetDays) * 100));

  const latestWeight = weightPoints[weightPoints.length - 1]?.value ?? profile.weight_kg;
  const firstWeight = weightPoints[0]?.value ?? latestWeight;
  const weightDelta =
    latestWeight !== null && firstWeight !== null
      ? Math.round((latestWeight - firstWeight) * 10) / 10
      : 0;

  const weightChart = useMemo(() => {
    if (weightPoints.length === 0) return null;
    const min = Math.min(...weightPoints.map(p => p.value)) - 1;
    const max = Math.max(...weightPoints.map(p => p.value)) + 1;
    const span = Math.max(1, max - min);
    const width = 440;
    const height = 140;
    const coords = weightPoints.map((pt, idx) => {
      const x =
        weightPoints.length === 1
          ? width / 2
          : 20 + (idx / (weightPoints.length - 1)) * (width - 40);
      const y = height - 20 - ((pt.value - min) / span) * (height - 40);
      return { ...pt, x, y };
    });
    const polyline = coords.map(c => `${c.x},${c.y}`).join(' ');
    return { coords, polyline, width, height };
  }, [weightPoints]);

  const earnedMilestones = useMemo(() => {
    const list: { title: string; detail: string }[] = [];
    if (workoutLogs.length >= 1) {
      list.push({
        title: 'First Session Logged',
        detail: `${workoutLogs.length} session${workoutLogs.length === 1 ? '' : 's'} recorded in training history`,
      });
    }
    if (totalMinutesTrained >= 60) {
      list.push({
        title: '60+ Training Minutes',
        detail: `${totalMinutesTrained} cumulative minutes completed`,
      });
    }
    if (progressEntries.length >= 2) {
      list.push({
        title: 'Body Metric Tracking Active',
        detail: `${progressEntries.length} measurements logged`,
      });
    }
    if (recoveryHistory.length >= 1) {
      list.push({
        title: 'Readiness Calibrated',
        detail: `${recoveryHistory.length} recovery check-in${recoveryHistory.length === 1 ? '' : 's'}`,
      });
    }
    return list;
  }, [workoutLogs.length, totalMinutesTrained, progressEntries.length, recoveryHistory.length]);

  return (
    <div className="space-y-8">
      {/* Editorial Analytics Hero */}
      <section className="phoenix-aura-hero phoenix-surface relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[250px] w-full sm:min-h-[280px]">
          <MediaFrame
            src={progressAthleteImg}
            alt="Athlete sprinting inside obsidian illuminated architectural training studio"
            className="absolute inset-0 h-full w-full"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#09090B] via-[#09090B]/85 to-[#09090B]/35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-transparent to-transparent"
          />

          <div className="relative z-10 flex min-h-[250px] flex-col justify-end gap-4 p-6 sm:min-h-[280px] sm:flex-row sm:items-end sm:justify-between sm:p-8">
            <div>
              <p className="text-xs font-semibold text-[#F43F8E]">
                Visual Fitness Journey · Measured Performance
              </p>
              <h1 className="phoenix-metallic-text mt-1 text-3xl font-extrabold sm:text-4xl">
                Progress &amp; Analytics Studio
              </h1>
              <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[#D1D5DB] sm:text-sm">
                Every chart and milestone below reflects your actual logged sessions, weigh-ins, and check-ins.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-[#121318]/90 px-4 py-2 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap backdrop-blur-md hover:border-[#E11D74]/50"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#F43F8E]" />
                <span>Onboarding Wizard</span>
              </button>
              <button
                type="button"
                onClick={onResetDemo}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-[#121318]/90 px-4 py-2 text-xs font-semibold text-[#D1D5DB] whitespace-nowrap backdrop-blur-md hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Data</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Tabular KPI Strip with 3D Depth Rings */}
      <section className="phoenix-surface grid grid-cols-2 divide-y divide-white/[0.08] overflow-hidden rounded-2xl sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="flex items-center justify-between gap-2 p-5">
          <div>
            <div className="text-xs text-[#9CA3AF]">Weekly Consistency</div>
            <div className="font-mono-tabular mt-2 flex items-baseline gap-1.5 text-2xl font-bold text-[#F43F8E]">
              <span>{weeklyActiveDays}</span>
              <span className="text-xs font-normal text-[#9CA3AF]">/ {targetDays} days</span>
            </div>
            <div className="font-mono-tabular mt-1 text-xs text-[#6B7280]">
              {totalMinutesTrained} min total
            </div>
          </div>
          <DepthRing3D pct={goalCompletionPct} size={52} strokeWidth={5} valueText={`${goalCompletionPct}%`} />
        </div>

        <div className="p-5">
          <div className="text-xs text-[#9CA3AF]">Calories Burned</div>
          <div className="font-mono-tabular mt-2 flex items-baseline gap-1 text-2xl font-bold text-[#FAF8F5]">
            <Flame className="h-5 w-5 self-center text-[#F43F8E]" />
            <span>{totalCaloriesBurned}</span>
            <span className="text-xs font-normal text-[#9CA3AF]">kcal</span>
          </div>
          <div className="mt-1 text-xs text-[#6B7280]">{workoutLogs.length} logged workouts</div>
        </div>

        <div className="p-5">
          <div className="text-xs text-[#9CA3AF]">Current Weight</div>
          <div className="font-mono-tabular mt-2 text-2xl font-bold text-[#FAF8F5]">
            {latestWeight ?? '--'} kg
          </div>
          <div className="font-mono-tabular mt-1 text-xs text-[#F43F8E]">
            {weightPoints.length === 0
              ? 'Not yet logged'
              : weightDelta === 0
              ? 'Baseline'
              : `${weightDelta > 0 ? '+' : ''}${weightDelta} kg net`}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 p-5">
          <div>
            <div className="text-xs text-[#9CA3AF]">Goal Completion</div>
            <div className="font-mono-tabular mt-2 text-2xl font-bold text-[#34D399]">
              {goalCompletionPct}%
            </div>
            <div className="mt-1 text-xs capitalize text-[#6B7280]">
              {profile.goal.replace('_', ' ')} focus
            </div>
          </div>
          <DepthRing3D
            pct={goalCompletionPct}
            size={52}
            strokeWidth={5}
            accent="emerald"
            valueText={`${weeklyActiveDays}d`}
          />
        </div>
      </section>

      {/* Progress Charts Row */}
      <section className="grid gap-6 lg:grid-cols-3">
        {/* Weight Trend */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#121318] p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#FAF8F5]">Weight Trends (kg)</h2>
              <p className="text-xs text-[#9CA3AF]">
                {weightPoints.length} logged entr{weightPoints.length === 1 ? 'y' : 'ies'}
              </p>
            </div>
            <span className="font-mono-tabular text-xs font-semibold text-[#F43F8E]">
              {latestWeight ?? '--'} kg
            </span>
          </div>

          {weightChart ? (
            <div className="mt-4">
              <svg
                viewBox={`0 0 ${weightChart.width} ${weightChart.height}`}
                className="h-40 w-full overflow-visible"
                role="img"
                aria-label="Weight trend chart"
              >
                <line
                  x1={20}
                  y1={weightChart.height - 20}
                  x2={weightChart.width - 20}
                  y2={weightChart.height - 20}
                  stroke="rgba(255,255,255,0.08)"
                />
                {weightChart.coords.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#E11D74"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={weightChart.polyline}
                  />
                )}
                {weightChart.coords.map((pt, idx) => (
                  <g key={idx}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="4.5"
                      fill="#F43F8E"
                      stroke="#09090B"
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      y={pt.y - 10}
                      textAnchor="middle"
                      fill="#FAF8F5"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {pt.value}
                    </text>
                    <text
                      x={pt.x}
                      y={weightChart.height - 4}
                      textAnchor="middle"
                      fill="#6B7280"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {pt.date.slice(5)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-white/[0.06] bg-[#0E0F13] p-6 text-center text-xs text-[#9CA3AF]">
              Unavailable yet — log a weight measurement below to plot your trend.
            </div>
          )}
        </div>

        {/* Weekly / Monthly Activity Burn */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#121318] p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#FAF8F5]">
                {chartScope === 'weekly' ? 'Weekly Performance' : 'Monthly Performance'}
              </h2>
              <p className="text-xs text-[#9CA3AF]">Training expenditure (kcal)</p>
            </div>
            <div className="flex rounded-lg border border-white/10 bg-[#0E0F13] p-0.5">
              {(['weekly', 'monthly'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setChartScope(mode)}
                  className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-semibold capitalize transition ${
                    chartScope === mode
                      ? 'bg-[#E11D74] text-white'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex h-36 items-end gap-2 border-b border-white/[0.08] pb-2">
            {activeBars.map((bar, idx) => {
              const pct = bar.kcal > 0 ? Math.max(14, Math.round((bar.kcal / maxBarKcal) * 100)) : 6;
              return (
                <div key={idx} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="font-mono-tabular text-[10px] font-semibold text-[#FAF8F5]">
                    {bar.kcal > 0 ? bar.kcal : ''}
                  </span>
                  <div className="flex w-full max-w-[30px] flex-1 items-end rounded-t-lg bg-white/[0.04]">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-500 ${
                        bar.kcal > 0
                          ? 'bg-gradient-to-t from-[#E11D74] to-[#A855F7]'
                          : 'bg-white/[0.08]'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[9px] text-[#6B7280]">{bar.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recovery Readiness History (Pro Gated) */}
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121318] p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#FAF8F5]">Readiness Analytics</h2>
              <p className="text-xs text-[#9CA3AF]">
                Last {recoveryPoints.length} check-in{recoveryPoints.length === 1 ? '' : 's'}
              </p>
            </div>
            <span className="font-mono-tabular text-xs font-semibold text-[#F43F8E]">
              0–100 scale
            </span>
          </div>

          {!isProUnlocked ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-[#E11D74]/30 bg-[#0E0F13] p-5 text-center">
              <Lock className="h-5 w-5 text-[#F43F8E]" />
              <p className="mt-2 text-xs font-semibold text-[#FAF8F5]">
                Pro Analytics Locked
              </p>
              <p className="mt-1 text-[11px] text-[#9CA3AF]">
                Unlock Pro or toggle Test Mode below to view readiness &amp; body composition trends.
              </p>
              <button
                type="button"
                onClick={() => onOpenPaywall('Unlock complete progress & readiness analytics with Pro.')}
                className="mt-3 min-h-[38px] rounded-lg bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-4 text-xs font-semibold text-white"
              >
                Unlock Pro Analytics
              </button>
            </div>
          ) : recoveryPoints.length > 0 ? (
            <div className="mt-6 flex h-36 items-end gap-3 border-b border-white/[0.08] pb-2">
              {recoveryPoints.map((pt, idx) => (
                <div key={idx} className="flex flex-1 flex-col items-center gap-2">
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#FAF8F5]">
                    {pt.value}%
                  </span>
                  <div className="flex w-full max-w-[36px] flex-1 items-end rounded-t-lg bg-white/[0.04]">
                    <div
                      className="w-full rounded-t-lg bg-gradient-to-t from-[#E11D74] to-[#A855F7] transition-all duration-500"
                      style={{ height: `${Math.max(12, pt.value)}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[10px] text-[#6B7280]">
                    {pt.date.slice(5)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-white/[0.06] bg-[#0E0F13] p-6 text-center text-xs text-[#9CA3AF]">
              Unavailable yet — log a check-in from Home to track readiness history.
            </div>
          )}
        </div>
      </section>

      {/* Personal Milestones & Training History */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.08] bg-[#121318] p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#F43F8E]">Personal Milestones</p>
              <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">Earned Achievements</h2>
            </div>
            <Award className="h-5 w-5 text-[#F43F8E]" />
          </div>

          {earnedMilestones.length > 0 ? (
            <div className="mt-4 divide-y divide-white/[0.06]">
              {earnedMilestones.map(m => (
                <div key={m.title} className="flex items-start gap-3 py-3 text-xs">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F43F8E]" />
                  <div>
                    <div className="font-semibold text-[#FAF8F5]">{m.title}</div>
                    <div className="mt-0.5 text-[#9CA3AF]">{m.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-xs text-[#9CA3AF]">
              No milestones unlocked yet — log a workout session or weigh-in to record your first milestone.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#121318] p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#F43F8E]">Training History</p>
              <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">Recent Sessions</h2>
            </div>
            <span className="font-mono-tabular text-xs text-[#9CA3AF]">
              {workoutLogs.length} total
            </span>
          </div>

          {workoutLogs.length > 0 ? (
            <div className="mt-4 divide-y divide-white/[0.06]">
              {workoutLogs.slice(0, 5).map(log => (
                <div key={log.id} className="flex items-center justify-between py-3 text-xs">
                  <div className="min-w-0 pr-3">
                    <div className="truncate font-semibold text-[#FAF8F5]">
                      {log.workout_name ?? 'Workout Session'}
                    </div>
                    <div className="font-mono-tabular mt-0.5 text-[#6B7280]">
                      {new Date(log.completed_at).toLocaleDateString()} · {log.duration_min ?? 30}m ·{' '}
                      {log.completion_pct ?? 100}%
                    </div>
                  </div>
                  <span className="shrink-0 font-semibold capitalize text-[#F43F8E]">
                    {log.difficulty_feedback?.replace('_', ' ') ?? 'Done'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-xs text-[#9CA3AF]">
              No workout history logged yet. Complete a workout to populate this timeline.
            </p>
          )}
        </div>
      </section>

      {/* Subscription & Test Mode Settings Card */}
      <section className="rounded-3xl border border-[#E11D74]/25 bg-gradient-to-br from-[#1C1018] via-[#121318] to-[#0E0F13] p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F43F8E]">
              <Crown className="h-4 w-4" />
              <span>
                {profile.is_pro
                  ? 'TRANSFORM AI PRO · Active (monthly_pro_299)'
                  : profile.pro_test_mode
                  ? 'PRO TEST MODE ACTIVE · Emulator Unlock'
                  : 'FREE TIER · 1 Workout / 2 Meals / 3 AI Messages daily'}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-[#FAF8F5]">
              Subscription &amp; Pro Feature Controls
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-[#9CA3AF]">
              Toggle Test Mode to test unlimited Gemini AI Coach chat, full weekly custom workouts, unlimited meal logs, and Pro analytics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(profile.pro_test_mode)}
              onClick={onToggleTestMode}
              className={`flex min-h-[48px] items-center gap-3 rounded-xl border px-4 py-2 text-left transition ${
                profile.pro_test_mode
                  ? 'border-[#E11D74] bg-[#E11D74]/15 text-white'
                  : 'border-white/15 bg-[#0E0F13] text-[#D1D5DB]'
              }`}
            >
              <div
                className={`relative h-5 w-9 rounded-full transition-colors ${
                  profile.pro_test_mode ? 'bg-[#E11D74]' : 'bg-white/20'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                    profile.pro_test_mode ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </div>
              <div>
                <div className="text-xs font-bold">Simulate Pro Unlock (Test Mode)</div>
                <div className="text-[10px] text-[#9CA3AF]">
                  {profile.pro_test_mode ? 'All Pro features unlocked' : 'Free Tier limits enforced'}
                </div>
              </div>
            </button>

            {!profile.is_pro && (
              <button
                type="button"
                onClick={() =>
                  onOpenPaywall('Start your Pro membership for ₹299/month (SKU: monthly_pro_299).')
                }
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/25"
              >
                <Sparkles className="h-4 w-4" />
                <span>Start Pro – ₹299/month</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Body Metrics Logger & Athlete Profile Settings */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#121318] p-6">
          <div>
            <p className="text-xs font-semibold text-[#F43F8E]">Body Metrics</p>
            <h2 className="mt-1 text-xl font-bold text-[#FAF8F5]">Log Weight &amp; Measurements</h2>
          </div>

          <form onSubmit={handleProgressSubmit} className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-[#9CA3AF]">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={weightInput}
                  onChange={e => setWeightInput(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 font-mono-tabular text-sm text-[#FAF8F5] outline-none focus:border-[#E11D74]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9CA3AF]">Body Fat %</label>
                <input
                  type="number"
                  step="0.1"
                  value={bfInput}
                  onChange={e => setBfInput(e.target.value)}
                  placeholder="Optional"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 font-mono-tabular text-sm text-[#FAF8F5] outline-none focus:border-[#E11D74]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9CA3AF]">Waist (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  value={waistInput}
                  onChange={e => setWaistInput(e.target.value)}
                  placeholder="Optional"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 font-mono-tabular text-sm text-[#FAF8F5] outline-none focus:border-[#E11D74]"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={progressNote}
                onChange={e => setProgressNote(e.target.value)}
                placeholder="Note (e.g. morning weigh-in)"
                className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#0E0F13] px-3 text-sm text-[#FAF8F5] outline-none focus:border-[#E11D74]"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 text-sm font-semibold text-white whitespace-nowrap"
              >
                Log Entry
              </button>
            </div>
          </form>

          <div className="divide-y divide-white/[0.06] border-t border-white/[0.08] pt-3">
            {[...progressEntries].reverse().map(entry => (
              <div key={entry.id} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <div className="font-mono-tabular font-semibold text-[#FAF8F5]">
                    {entry.weight_kg} kg
                    {entry.body_fat_pct ? ` · ${entry.body_fat_pct}% BF` : ''}
                    {entry.waist_cm ? ` · ${entry.waist_cm} cm waist` : ''}
                  </div>
                  {entry.notes && <div className="mt-0.5 text-[#9CA3AF]">{entry.notes}</div>}
                </div>
                <span className="font-mono-tabular text-[#6B7280]">{entry.entry_date}</span>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleProfileSubmit}
          className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#121318] p-6"
        >
          <div>
            <p className="text-xs font-semibold text-[#F43F8E]">Athlete Calibration</p>
            <h2 className="mt-1 text-xl font-bold text-[#FAF8F5]">Profile &amp; Preferences</h2>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <label className="mb-1 block text-xs text-[#9CA3AF]">Name</label>
              <input
                type="text"
                value={draft.name ?? ''}
                onChange={e => setDraft({ ...draft, name: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 text-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9CA3AF]">Primary Goal</label>
              <select
                value={draft.goal}
                onChange={e => setDraft({ ...draft, goal: e.target.value as Goal })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 text-[#FAF8F5]"
              >
                <option value="fat_loss">Weight Loss</option>
                <option value="muscle_gain">Muscle Gain</option>
                <option value="general_fitness">General Fitness</option>
                <option value="strength">Strength</option>
                <option value="body_recomposition">Body Recomposition</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9CA3AF]">Age</label>
              <input
                type="number"
                value={draft.age ?? 28}
                onChange={e => setDraft({ ...draft, age: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 font-mono-tabular text-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9CA3AF]">Height (cm)</label>
              <input
                type="number"
                value={draft.height_cm ?? 176}
                onChange={e => setDraft({ ...draft, height_cm: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 font-mono-tabular text-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9CA3AF]">Weight (kg)</label>
              <input
                type="number"
                value={draft.weight_kg ?? 76}
                onChange={e => setDraft({ ...draft, weight_kg: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 font-mono-tabular text-[#FAF8F5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9CA3AF]">Location</label>
              <select
                value={draft.training_location}
                onChange={e =>
                  setDraft({ ...draft, training_location: e.target.value as TrainingLocation })
                }
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 text-[#FAF8F5]"
              >
                <option value="gym">Gym</option>
                <option value="home">Home</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9CA3AF]">Dietary Preference</label>
              <select
                value={draft.dietary_preference}
                onChange={e =>
                  setDraft({ ...draft, dietary_preference: e.target.value as DietaryPreference })
                }
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 text-[#FAF8F5]"
              >
                <option value="vegetarian">Vegetarian</option>
                <option value="non_vegetarian">Non-Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="high_protein">High Protein</option>
                <option value="balanced">Balanced</option>
                <option value="vegan">Vegan</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9CA3AF]">Fitness Level</label>
              <select
                value={draft.fitness_level}
                onChange={e => setDraft({ ...draft, fitness_level: e.target.value as FitnessLevel })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 text-[#FAF8F5]"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#9CA3AF]">Available Equipment</label>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT_OPTIONS.map(eq => {
                const active = (draft.available_equipment ?? []).includes(eq.key);
                return (
                  <button
                    key={eq.key}
                    type="button"
                    onClick={() => toggleEquipment(eq.key)}
                    className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[#E11D74] bg-[#E11D74]/15 text-[#F43F8E]'
                        : 'border-white/10 bg-[#0E0F13] text-[#9CA3AF]'
                    }`}
                  >
                    {eq.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#9CA3AF]">Food Exclusions</label>
            <div className="flex flex-wrap gap-2">
              {EXCLUSION_OPTIONS.map(ex => {
                const active = (draft.food_preferences ?? []).includes(ex);
                return (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => toggleExclusion(ex)}
                    className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold capitalize transition ${
                      active
                        ? 'border-[#E11D74]/60 bg-[#E11D74]/15 text-[#F43F8E]'
                        : 'border-white/10 bg-[#0E0F13] text-[#9CA3AF]'
                    }`}
                  >
                    {ex}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {profileSaved ? (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                <CheckCircle2 className="h-4 w-4" /> Profile &amp; targets updated
              </span>
            ) : (
              <span className="text-xs text-[#9CA3AF]">
                Recalculates workouts, AI advice, and Indian/daily meals.
              </span>
            )}
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-6 py-2 text-sm font-semibold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/20"
            >
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
