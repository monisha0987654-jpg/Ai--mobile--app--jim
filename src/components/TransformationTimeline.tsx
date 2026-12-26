import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Dumbbell,
  HeartPulse,
  Scale,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type {
  NutritionLog,
  Profile,
  ProgressEntry,
  RecoveryCheckin,
  WorkoutLog,
} from '@/types/database';
import {
  evaluateExerciseMastery,
  type ExerciseMasteryRecord,
} from '@/lib/exercise-mastery';
import type { TransformationDnaProfile } from '@/lib/transformation-dna';
import type {
  FormAnalysisRecord,
  PersonalRecord,
  WearableMetric,
} from '@/lib/storage';
import {
  AnimatedNumber,
  GPUProgressBar,
} from '@/components/MotionPrimitives';
import { DepthRing3D } from '@/components/Phoenix3D';

interface TransformationTimelineProps {
  profile: Profile;
  dna: TransformationDnaProfile;
  workoutLogs: WorkoutLog[];
  personalRecords: PersonalRecord[];
  progressEntries: ProgressEntry[];
  recoveryHistory: RecoveryCheckin[];
  wearableMetrics?: WearableMetric[];
  nutritionLogsByDate?: Record<string, NutritionLog>;
  exerciseMastery?: Record<string, ExerciseMasteryRecord>;
  formSessions?: FormAnalysisRecord[];
}

type TimelineCategory =
  | 'all'
  | 'workouts'
  | 'prs'
  | 'metrics'
  | 'wearables'
  | 'recovery'
  | 'mastery';

interface TimelineEventItem {
  id: string;
  category: Exclude<TimelineCategory, 'all'>;
  timestampMs: number;
  dateLabel: string;
  title: string;
  detail: string;
  accent: 'emerald' | 'champagne' | 'slate';
}

const FILTER_TABS: { key: TimelineCategory; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'workouts', label: 'Workouts' },
  { key: 'prs', label: 'Strength PRs' },
  { key: 'metrics', label: 'Metrics' },
  { key: 'wearables', label: 'Wearables' },
  { key: 'recovery', label: 'Recovery' },
  { key: 'mastery', label: 'Mastery' },
];

function formatTimelineDate(isoOrDate: string): { ms: number; label: string } {
  const normalized = isoOrDate.includes('T') ? isoOrDate : `${isoOrDate}T10:00:00Z`;
  const parsed = new Date(normalized);
  const ms = Number.isFinite(parsed.getTime()) ? parsed.getTime() : 0;
  const label = ms > 0
    ? parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : isoOrDate;
  return { ms, label };
}

export const TransformationTimeline: React.FC<TransformationTimelineProps> = ({
  profile,
  dna,
  workoutLogs,
  personalRecords,
  progressEntries,
  recoveryHistory,
  wearableMetrics = [],
  nutritionLogsByDate = {},
  exerciseMastery = {},
  formSessions = [],
}) => {
  const [filter, setFilter] = useState<TimelineCategory>('all');

  const events = useMemo<TimelineEventItem[]>(() => {
    const list: TimelineEventItem[] = [];

    for (const log of workoutLogs) {
      const { ms, label } = formatTimelineDate(log.completed_at);
      list.push({
        id: `w_${log.id}`,
        category: 'workouts',
        timestampMs: ms,
        dateLabel: label,
        title: log.workout_name ?? 'Training Session',
        detail: `${log.duration_min ?? 30} min · ${log.completion_pct ?? 100}% completed${
          log.difficulty_feedback ? ` · Feel: ${log.difficulty_feedback.replace('_', ' ')}` : ''
        }`,
        accent: 'emerald',
      });
    }

    for (const pr of personalRecords) {
      const { ms, label } = formatTimelineDate(pr.achievedAt);
      list.push({
        id: `pr_${pr.id}`,
        category: 'prs',
        timestampMs: ms,
        dateLabel: label,
        title: `${pr.exerciseName} Strength PR`,
        detail: `${pr.weightKg} kg × ${pr.reps} reps · Est. 1RM ${pr.estimated1RmKg} kg`,
        accent: 'champagne',
      });
    }

    for (const entry of progressEntries) {
      const { ms, label } = formatTimelineDate(entry.created_at || entry.entry_date);
      const extras = [
        entry.body_fat_pct !== null ? `${entry.body_fat_pct}% body fat` : null,
        entry.waist_cm !== null ? `${entry.waist_cm} cm waist` : null,
      ]
        .filter(Boolean)
        .join(' · ');
      list.push({
        id: `m_${entry.id}`,
        category: 'metrics',
        timestampMs: ms,
        dateLabel: label,
        title: `Body Measurement: ${entry.weight_kg} kg`,
        detail: extras || entry.notes || 'Logged progress measurement',
        accent: 'slate',
      });
    }

    for (const rec of recoveryHistory) {
      const { ms, label } = formatTimelineDate(rec.created_at || rec.checkin_date);
      list.push({
        id: `rec_${rec.id}`,
        category: 'recovery',
        timestampMs: ms,
        dateLabel: label,
        title: `Readiness Check-In (${rec.recovery_score}%)`,
        detail: `Energy ${rec.energy}/5 · Sleep ${rec.sleep_quality}/5 · Soreness ${rec.soreness}/5 · Stress ${rec.stress}/5`,
        accent: 'emerald',
      });
    }

    for (const m of wearableMetrics) {
      const { ms, label } = formatTimelineDate(m.syncedAt || m.metricDate);
      const parts = [
        m.restingHrBpm !== null ? `Resting HR ${m.restingHrBpm} bpm` : null,
        m.stepsCount !== null ? `${m.stepsCount.toLocaleString()} steps` : null,
      ].filter(Boolean);
      if (parts.length === 0) continue;
      list.push({
        id: `wear_${m.metricDate}_${m.sourceType}`,
        category: 'wearables',
        timestampMs: ms,
        dateLabel: label,
        title: `Wearable Sync (${m.deviceName || m.sourceType.replace(/_/g, ' ')})`,
        detail: parts.join(' · '),
        accent: 'emerald',
      });
    }

    for (const rec of Object.values(exerciseMastery)) {
      const evalItem = evaluateExerciseMastery(
        rec.exerciseName,
        exerciseMastery,
        workoutLogs,
        personalRecords,
        formSessions,
      );
      if (evalItem.tier < 1) continue;
      const { ms, label } = formatTimelineDate(rec.updatedAt);
      list.push({
        id: `mas_${rec.exerciseKey}`,
        category: 'mastery',
        timestampMs: ms,
        dateLabel: label,
        title: `${evalItem.exerciseName} · ${evalItem.tierLabel}`,
        detail: `${evalItem.progressPct}% mastery · ${evalItem.sessionsTrained} session${
          evalItem.sessionsTrained === 1 ? '' : 's'
        } trained${evalItem.hasPrLogged ? ' · PR verified' : ''}`,
        accent: 'champagne',
      });
    }

    for (const fs of formSessions) {
      const { ms, label } = formatTimelineDate(fs.createdAt);
      list.push({
        id: `fs_${fs.id}`,
        category: 'mastery',
        timestampMs: ms,
        dateLabel: label,
        title: `Form Guardian Scan · ${fs.exerciseName}`,
        detail: `Posture score ${fs.postureScore}% · ${fs.repCount} reps · ${fs.readinessStatus}`,
        accent: 'slate',
      });
    }

    for (const [dateKey, log] of Object.entries(nutritionLogsByDate)) {
      const completedMeals = log?.meals?.filter(m => m.completed) ?? [];
      if (completedMeals.length === 0) continue;
      const proteinTotal = Math.round(
        completedMeals.reduce((sum, m) => sum + (m.protein_g || 0), 0),
      );
      const { ms, label } = formatTimelineDate(dateKey);
      list.push({
        id: `nut_${dateKey}`,
        category: 'metrics',
        timestampMs: ms,
        dateLabel: label,
        title: `Fuel Log · ${completedMeals.length} meal${completedMeals.length === 1 ? '' : 's'}`,
        detail: `${proteinTotal}g protein logged against ${log.protein_target_g}g target`,
        accent: 'slate',
      });
    }

    return list.sort((a, b) => b.timestampMs - a.timestampMs);
  }, [
    workoutLogs,
    personalRecords,
    progressEntries,
    recoveryHistory,
    wearableMetrics,
    exerciseMastery,
    formSessions,
    nutritionLogsByDate,
  ]);

  const filteredEvents = useMemo(
    () => (filter === 'all' ? events : events.filter(e => e.category === filter)).slice(0, 24),
    [events, filter],
  );

  const renderCategoryIcon = (cat: TimelineEventItem['category']) => {
    switch (cat) {
      case 'workouts':
        return <Dumbbell className="h-4 w-4 text-[#34D399]" />;
      case 'prs':
        return <Trophy className="h-4 w-4 text-[#D6B98C]" />;
      case 'wearables':
        return <HeartPulse className="h-4 w-4 text-[#34D399]" />;
      case 'recovery':
        return <Activity className="h-4 w-4 text-[#34D399]" />;
      case 'mastery':
        return <Award className="h-4 w-4 text-[#D6B98C]" />;
      default:
        return <Scale className="h-4 w-4 text-[#94A3B8]" />;
    }
  };

  return (
    <section
      aria-label="Transformation Intelligence Profile and Timeline"
      className="phoenix-surface space-y-6 rounded-3xl p-6"
    >
      {/* Transformation DNA Profile Strip */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 lg:flex-row lg:items-center">
        <div>
          <p className="text-xs font-semibold text-[#D6B98C]">
            Transformation DNA · {profile.goal.replace('_', ' ')} · {profile.fitness_level}
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-[#FAF8F5]">
            Adaptive Intelligence Profile &amp; Transformation Timeline
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Synthesizes your training cadence, wearable RHR, muscle recovery timing, exercise mastery, and macro adherence.
          </p>
        </div>

        <div className="font-mono-tabular grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-[#34D399]/25 bg-[#07080B]/85 px-3 py-2.5">
            <DepthRing3D
              pct={dna.compositeScore}
              size={44}
              strokeWidth={4}
              accent="emerald"
              valueText={String(dna.compositeScore)}
            />
            <div className="min-w-0">
              <div className="font-sans text-[11px] text-[#94A3B8]">DNA Score</div>
              <div className="text-base font-extrabold text-[#34D399]">
                <AnimatedNumber value={dna.compositeScore} />%
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#07080B]/80 px-3.5 py-2.5">
            <div className="font-sans text-[11px] text-[#94A3B8]">Active Phase</div>
            <div className="mt-1 truncate font-sans text-xs font-bold text-[#EAD7B7]">
              {dna.adaptivePhase}
            </div>
          </div>
          <div className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[#07080B]/80 px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-[11px] text-[#94A3B8]">7d Consistency</span>
              <span className="text-sm font-extrabold text-[#FAF8F5]">
                <AnimatedNumber value={dna.trainingConsistencyPct7d} />%
              </span>
            </div>
            <GPUProgressBar pct={dna.trainingConsistencyPct7d} heightClass="h-1" />
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#07080B]/80 px-3.5 py-2.5">
            <div className="font-sans text-[11px] text-[#94A3B8]">Mastered</div>
            <div className="mt-0.5 text-lg font-extrabold text-[#D6B98C]">
              <AnimatedNumber value={dna.masteredExercisesCount} />/{dna.totalLibraryExercises}
            </div>
          </div>
        </div>
      </div>

      {/* Muscle Readiness + Schedule Rebalance Strip */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-white/[0.08] bg-[#07080B]/70 p-4 lg:col-span-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#FAF8F5]">{dna.scheduleRebalance.strategyTitle}</span>
            <span className="font-mono-tabular text-[#D6B98C]">
              {dna.scheduleRebalance.completedDaysLast7d}/{dna.scheduleRebalance.targetDaysPerWeek}d
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
            {dna.scheduleRebalance.strategyNote}
          </p>
          {dna.wearableSignal.hasSyncedHr && (
            <p className="mt-2 font-mono-tabular text-[11px] text-[#34D399]">
              Wearable: {dna.wearableSignal.latestRestingHrBpm} bpm ({dna.wearableSignal.statusLabel})
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#07080B]/70 p-4 lg:col-span-7">
          <div className="mb-2.5 flex items-center justify-between text-xs">
            <span className="font-bold text-[#FAF8F5]">Muscle Group Readiness</span>
            <span className="text-[11px] text-[#94A3B8]">48h structural recovery window</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {dna.muscleReadiness.map((item, idx) => (
              <div
                key={item.muscleGroup}
                style={{ '--stagger': Math.min(idx, 5) } as React.CSSProperties}
                className={`motion-card-enter rounded-xl border px-3 py-2 text-xs ${
                  item.status === 'ready'
                    ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#A7F3D0]'
                    : item.status === 'recovering_48h'
                    ? 'border-[#D6B98C]/35 bg-[#D6B98C]/10 text-[#EAD7B7]'
                    : 'border-[#F87171]/35 bg-[#F87171]/10 text-[#FCA5A5]'
                }`}
              >
                <div className="font-semibold text-[#FAF8F5]">{item.muscleGroup}</div>
                <div className="font-mono-tabular mt-0.5 text-[11px]">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Timeline Filter Controls */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#FAF8F5]">
            Chronological Transformation Events ({filteredEvents.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map(tab => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`motion-btn-tactile min-h-[34px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition ${
                  filter === tab.key
                    ? 'bg-[#D6B98C] text-[#07080B] shadow-[0_0_16px_-4px_rgba(214,185,140,0.5)]'
                    : 'border border-white/10 bg-[#07080B] text-[#94A3B8] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredEvents.length > 0 ? (
          <div key={filter} className="motion-screen-enter relative pl-6">
            {/* Connected Vertical Studio Milestone Rail */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-4 left-[11px] top-4 w-[2px] rounded-full bg-gradient-to-b from-[#34D399]/65 via-[#D6B98C]/40 to-white/10"
            />
            <div className="space-y-2.5">
              {filteredEvents.map((item, idx) => {
                const nodeColor =
                  item.accent === 'emerald'
                    ? 'border-[#34D399] bg-[#10B981] motion-milestone-halo'
                    : item.accent === 'champagne'
                    ? 'border-[#EAD7B7] bg-[#D6B98C]'
                    : 'border-white/30 bg-[#1E293B]';
                return (
                  <div
                    key={item.id}
                    style={{ '--stagger': Math.min(idx, 7) } as React.CSSProperties}
                    className="motion-card-enter relative flex items-start justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#07080B]/75 px-4 py-3.5 text-xs transition hover:border-[#34D399]/35"
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[20px] top-4.5 h-3 w-3 rounded-full border-2 ${nodeColor}`}
                    />
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0D0F14]">
                        {renderCategoryIcon(item.category)}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#FAF8F5]">{item.title}</div>
                        <div className="mt-0.5 text-[#94A3B8]">{item.detail}</div>
                      </div>
                    </div>
                    <span className="font-mono-tabular shrink-0 text-[11px] text-[#64748B]">
                      {item.dateLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="motion-card-enter rounded-2xl border border-white/[0.08] bg-[#07080B]/60 p-6 text-center text-xs text-[#94A3B8]">
            <Sparkles className="mx-auto mb-2 h-5 w-5 text-[#D6B98C]" />
            <p className="font-semibold text-[#FAF8F5]">No events recorded in this category yet</p>
            <p className="mt-1">
              Complete workouts, sync Health Connect wearables, log PRs, or inspect 3D exercise demos to build your verified Transformation Timeline.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
