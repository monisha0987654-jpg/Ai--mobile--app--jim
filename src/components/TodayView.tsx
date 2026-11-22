import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  MessageSquare,
  Play,
  SlidersHorizontal,
  Video,
} from 'lucide-react';
import type {
  CoachMemory,
  NutritionLog,
  Profile,
  RecoveryCheckin,
  Workout,
  WorkoutLog,
} from '@/types/database';
import {
  computeRecoveryScore,
  formatDuration,
  generateWhyReasons,
  getAdaptiveDifficulty,
  getGreeting,
  getRecoveryLabel,
  parseRestSeconds,
} from '@/lib/workout-utils';
import { getReadinessRecommendation } from '@/lib/body-battery';
import { generateAriaRecommendation } from '@/lib/aria-coach';
import { BREATHING_BY_CATEGORY, getExerciseGuide } from '@/lib/exercise-library';
import { completedMacros } from '@/lib/nutrition-data';
import phoenixAthletesImg from '@/assets/images/phoenix_home_athletes_1795371732947.jpg';
import phoenixWorkoutStageImg from '@/assets/images/phoenix_workout_stage_1795371734309.jpg';
import nutritionSpotlightImg from '@/assets/images/home_nutrition_spotlight_1795368704519.jpg';
import phoenixAriaImg from '@/assets/images/phoenix_coach_aria_1795371734061.jpg';
import phoenixProgressStudioImg from '@/assets/images/phoenix_progress_studio_1795371733369.jpg';
import { MediaFrame } from '@/components/MediaFrame';
import { DepthCard, DepthRing3D } from '@/components/Phoenix3D';
import { WorkoutPlayerModal } from '@/components/WorkoutPlayerModal';
import { ExerciseDemoPlayer } from '@/components/ExerciseDemoPlayer';
import type { ExerciseVideoAdminRecord } from '@/lib/exercise-database';

interface TodayViewProps {
  profile: Profile;
  todaysWorkout: Workout | null;
  allWorkouts: Workout[];
  latestRecovery: RecoveryCheckin | null;
  recentLogs: WorkoutLog[];
  nutritionLog: NutritionLog;
  memories: CoachMemory[];
  videoAdminRecords?: Record<string, ExerciseVideoAdminRecord>;
  onLogWorkout: (
    workout: Workout,
    completedExercises: string[],
    feedback: string,
    notes: string,
  ) => void;
  onOpenOnboarding: () => void;
  onOpenRecovery: () => void;
  onJumpToWorkouts: () => void;
  onJumpToFuel: () => void;
  onJumpToCoach: () => void;
  onJumpToLab: () => void;
  onJumpToProgress: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  profile,
  todaysWorkout,
  latestRecovery,
  recentLogs,
  nutritionLog,
  memories,
  videoAdminRecords = {},
  onLogWorkout,
  onOpenOnboarding,
  onOpenRecovery,
  onJumpToWorkouts,
  onJumpToFuel,
  onJumpToCoach,
  onJumpToLab,
  onJumpToProgress,
}) => {
  const [showWhy, setShowWhy] = useState(false);
  const [showChecklist, setShowChecklist] = useState(false);
  const [activeWorkout, setActiveWorkout] = useState<Workout | null>(null);
  const [expandedGuideIdx, setExpandedGuideIdx] = useState<number | null>(0);
  const [checkedExercises, setCheckedExercises] = useState<Record<string, boolean>>({});

  const recoveryScore = latestRecovery
    ? latestRecovery.recovery_score || computeRecoveryScore(latestRecovery)
    : null;
  const recoveryMeta = recoveryScore !== null ? getRecoveryLabel(recoveryScore) : null;
  const lastFeedback = recentLogs.find(l => l.difficulty_feedback)?.difficulty_feedback ?? null;
  const readiness = getReadinessRecommendation(recoveryScore, lastFeedback);
  const ariaSummary = generateAriaRecommendation(
    profile,
    latestRecovery,
    recentLogs,
    todaysWorkout?.name ?? null,
    memories,
  );
  const whyReasons = generateWhyReasons(profile, latestRecovery, todaysWorkout, recentLogs);
  const adaptiveDifficulty = todaysWorkout
    ? getAdaptiveDifficulty(recentLogs, todaysWorkout.difficulty)
    : 'intermediate';

  const consumed = completedMacros(nutritionLog.meals);
  const firstName = profile.name?.split(' ')[0] ?? 'Athlete';
  const totalExercises = todaysWorkout?.exercises.length ?? 0;
  const checkedCount = todaysWorkout
    ? todaysWorkout.exercises.filter(ex => checkedExercises[ex.name]).length
    : 0;
  const sessionCompletionPct =
    totalExercises > 0 ? Math.round((checkedCount / totalExercises) * 100) : 0;

  const weeklySummary = useMemo(() => {
    const cutoff = Date.now() - 7 * 86400000;
    const weekLogs = recentLogs.filter(l => new Date(l.completed_at).getTime() >= cutoff);
    const totalMinutes = weekLogs.reduce((acc, l) => acc + (l.duration_min ?? 30), 0);
    const uniqueDays = new Set(weekLogs.map(l => l.completed_at.slice(0, 10))).size;
    return {
      sessions: weekLogs.length,
      totalMinutes,
      uniqueDays,
      targetDays: profile.training_days_per_week || 4,
    };
  }, [recentLogs, profile.training_days_per_week]);

  const weeklyConsistencyPct = Math.min(
    100,
    Math.round((weeklySummary.uniqueDays / Math.max(1, weeklySummary.targetDays)) * 100),
  );

  const toggleExerciseChecked = (name: string) => {
    setCheckedExercises(prev => ({ ...prev, [name]: !prev[name] }));
  };

  const pillars = [
    {
      index: '01',
      label: 'Intelligent Training',
      title: todaysWorkout?.name ?? 'Precision Strength Session',
      detail: `${todaysWorkout?.exercises.length ?? 6} movements · ${adaptiveDifficulty} intensity · ${
        todaysWorkout ? formatDuration(todaysWorkout.duration_min) : '40 min'
      }`,
      image: phoenixWorkoutStageImg,
      alt: 'Athlete barbell training stage in obsidian gym',
      cta: 'Open Training Studio',
      onClick: onJumpToWorkouts,
    },
    {
      index: '02',
      label: 'Smart Nutrition',
      title: 'Macro & Culinary Intelligence',
      detail: `${Math.round(consumed.calories)} / ${nutritionLog.calories_target} kcal · ${Math.round(
        consumed.protein_g,
      )}g protein logged`,
      image: nutritionSpotlightImg,
      alt: 'High-protein grilled chicken and nutrient-dense bowl',
      cta: 'Explore Fuel Diary',
      onClick: onJumpToFuel,
    },
    {
      index: '03',
      label: 'Personal AI Coaching',
      title: 'Aria · Beyond Fitness Brief',
      detail: ariaSummary.slice(0, 96) + (ariaSummary.length > 96 ? '…' : ''),
      image: phoenixAriaImg,
      alt: 'Coach Aria personal AI fitness advisor',
      cta: 'Converse with Aria',
      onClick: onJumpToCoach,
    },
    {
      index: '04',
      label: 'Real Progress & 3D Lab',
      title: '3D Twin, Vision & Timelines',
      detail: `${weeklySummary.sessions} sessions (${weeklySummary.totalMinutes}m) · Launch 10 AI Intelligence Lab modules`,
      image: phoenixProgressStudioImg,
      alt: 'Athlete sprinting inside illuminated obsidian sprint studio',
      cta: 'Enter Intelligence Lab',
      onClick: onJumpToLab,
    },
  ];

  return (
    <div className="space-y-10">
      {/* Subtle Onboarding Calibration Strip when not completed */}
      {!profile.onboarding_completed && (
        <section className="phoenix-surface animate-enter flex flex-col items-start justify-between gap-4 rounded-2xl border-[#E11D74]/30 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-[#F43F8E]">Profile Calibration</p>
            <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">
              Tailor Your Goal, Indian/Daily Diet &amp; Studio Setup
            </h2>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Calibrate Weight Loss / Muscle Gain, Vegetarian / Eggetarian / Non-Veg, and Home vs Gym equipment.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/25"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Complete Setup</span>
          </button>
        </section>
      )}

      {/* 1. PROJECT PHOENIX EDITORIAL HERO */}
      <section className="phoenix-aura-hero phoenix-surface relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[420px] w-full sm:min-h-[470px]">
          <MediaFrame
            src={phoenixAthletesImg}
            alt="Male and female athletes training inside luxury obsidian and silver architectural gym studio"
            className="absolute inset-0 h-full w-full"
            imgClassName="object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#09090B] via-[#09090B]/80 to-[#09090B]/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-transparent to-transparent"
          />

          <div className="relative z-10 flex h-full min-h-[420px] flex-col justify-between p-6 sm:min-h-[470px] sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold tracking-wider text-[#F43F8E]">
                {getGreeting()}, {firstName} · AI GYM COACH — BEYOND FITNESS
              </p>
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0E0F13]/80 px-3.5 py-1.5 text-xs font-semibold text-[#C0C6D4] whitespace-nowrap transition hover:border-[#F43F8E]/50 hover:text-white"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#F43F8E]" />
                <span>{profile.goal.replace('_', ' ')} · {profile.training_location}</span>
              </button>
            </div>

            <div className="max-w-2xl space-y-4">
              <h1 className="phoenix-metallic-text text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
                YOUR BODY.
                <br />
                YOUR GOALS.
                <br />
                YOUR INTELLIGENCE.
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-[#D1D5DB] sm:text-base">
                Experience a smarter way to train, nourish and transform with your personal AI fitness companion.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (todaysWorkout) {
                      setActiveWorkout(todaysWorkout);
                    } else {
                      onJumpToWorkouts();
                    }
                  }}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-6 py-3 text-sm font-semibold text-white whitespace-nowrap shadow-xl shadow-[#E11D74]/30 transition hover:brightness-110 active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Start Your Journey</span>
                </button>

                <button
                  type="button"
                  onClick={onJumpToCoach}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/15 bg-[#121318]/90 px-5 py-3 text-sm font-semibold text-[#FAF8F5] whitespace-nowrap transition hover:border-[#F43F8E]/60"
                >
                  <MessageSquare className="h-4 w-4 text-[#F43F8E]" />
                  <span>Meet Your AI Coach</span>
                </button>

                <button
                  type="button"
                  onClick={onJumpToLab}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#A855F7]/40 bg-[#A855F7]/15 px-5 py-3 text-sm font-semibold text-[#FAF8F5] whitespace-nowrap transition hover:border-[#A855F7] hover:bg-[#A855F7]/25"
                >
                  <Cpu className="h-4 w-4 text-[#C0C6D4]" />
                  <span>Explore Intelligence Lab</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Clean 4-Metric Biometric Overview Strip */}
      <section className="phoenix-surface grid grid-cols-2 divide-y divide-white/[0.08] overflow-hidden rounded-2xl sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <button
          type="button"
          onClick={onOpenRecovery}
          className="flex flex-col justify-between p-5 text-left transition hover:bg-white/[0.03]"
        >
          <span className="text-xs font-medium text-[#9CA3AF]">Recovery Readiness</span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-tabular text-2xl font-bold text-[#FAF8F5]">
              {recoveryScore !== null ? `${recoveryScore}%` : '--'}
            </span>
            <span
              className="text-xs font-semibold"
              style={{ color: recoveryMeta?.color ?? '#F43F8E' }}
            >
              {recoveryMeta?.label ?? 'Check in'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onJumpToFuel}
          className="flex flex-col justify-between p-5 text-left transition hover:bg-white/[0.03]"
        >
          <span className="text-xs font-medium text-[#9CA3AF]">Daily Fuel Logged</span>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono-tabular text-2xl font-bold text-[#FAF8F5]">
              {Math.round(consumed.calories)}
            </span>
            <span className="font-mono-tabular text-xs text-[#6B7280]">
              / {nutritionLog.calories_target} kcal
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onJumpToFuel}
          className="flex flex-col justify-between p-5 text-left transition hover:bg-white/[0.03]"
        >
          <span className="text-xs font-medium text-[#9CA3AF]">Protein Intake</span>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono-tabular text-2xl font-bold text-[#34D399]">
              {Math.round(consumed.protein_g)}g
            </span>
            <span className="font-mono-tabular text-xs text-[#6B7280]">
              / {nutritionLog.protein_target_g}g
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onJumpToProgress}
          className="flex items-center justify-between gap-2 p-5 text-left transition hover:bg-white/[0.03]"
        >
          <div>
            <span className="text-xs font-medium text-[#9CA3AF]">Weekly Streak</span>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono-tabular text-2xl font-bold text-[#F43F8E]">
                {weeklySummary.sessions}
              </span>
              <span className="font-mono-tabular text-xs text-[#6B7280]">
                sessions · {weeklySummary.totalMinutes}m
              </span>
            </div>
          </div>
          <DepthRing3D pct={weeklyConsistencyPct} size={52} strokeWidth={5} valueText={`${weeklyConsistencyPct}%`} />
        </button>
      </section>

      {/* 3. FOUR LARGE VISUAL STORYTELLING PILLARS */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#F43F8E]">Four Core Pillars</p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#FAF8F5]">
              Every Discipline, Calibrated
            </h2>
          </div>
          <p className="text-xs text-[#9CA3AF]">
            Tap any pillar to launch live workouts, fuel tracking, Aria chat, or the 10-module AI Lab
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {pillars.map(pillar => (
            <DepthCard key={pillar.index} className="group overflow-hidden rounded-3xl">
              <button
                type="button"
                onClick={pillar.onClick}
                className="relative block h-64 w-full text-left sm:h-72"
              >
                <MediaFrame
                  src={pillar.image}
                  alt={pillar.alt}
                  className="h-full w-full"
                  imgClassName="object-cover object-center transition duration-500 group-hover:scale-[1.04]"
                  scrim
                />
                <div className="absolute inset-0 z-10 flex flex-col justify-between p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-bold text-[#F43F8E]">
                      {pillar.index} · {pillar.label}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#C0C6D4] transition group-hover:translate-x-1 group-hover:text-white" />
                  </div>

                  <div>
                    <h3 className="text-xl font-extrabold text-[#FAF8F5] sm:text-2xl">
                      {pillar.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#D1D5DB]">
                      {pillar.detail}
                    </p>
                    <p className="mt-3 text-xs font-semibold text-[#F43F8E]">{pillar.cta} →</p>
                  </div>
                </div>
              </button>
            </DepthCard>
          ))}
        </div>
      </section>

      {/* 4. Focused Today's Session & Aria Readiness Accordion (Preserves 100% Daily Actions cleanly) */}
      {todaysWorkout && (
        <section className="phoenix-surface rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#F43F8E]">
                Today’s Active Session · {todaysWorkout.type} · {sessionCompletionPct}% checked
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#FAF8F5]">{todaysWorkout.name}</h2>
              {readiness && (
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  Readiness: <span className="font-semibold text-[#FAF8F5]">{readiness.title}</span> — {readiness.detail}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowChecklist(v => !v)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0E0F13] px-4 py-2 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap hover:border-[#F43F8E]/50"
              >
                <span>{showChecklist ? 'Hide Checklist' : `Checklist (${todaysWorkout.exercises.length})`}</span>
                {showChecklist ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setActiveWorkout(todaysWorkout)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/20"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Launch Player</span>
              </button>
            </div>
          </div>

          <div className="mt-4 border-t border-white/[0.08] pt-3">
            <button
              type="button"
              onClick={() => setShowWhy(prev => !prev)}
              className="flex min-h-[38px] items-center gap-2 text-xs font-semibold text-[#C0C6D4] hover:text-[#F43F8E]"
            >
              <span>Why Aria recommended this session</span>
              {showWhy ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {showWhy && (
              <ul className="mt-2 grid gap-1.5 text-xs text-[#9CA3AF] sm:grid-cols-2">
                {whyReasons.map((reason, i) => (
                  <li key={i}>• {reason}</li>
                ))}
              </ul>
            )}
          </div>

          {showChecklist && (
            <div className="mt-5 divide-y divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#0E0F13]">
              {todaysWorkout.exercises.map((ex, idx) => {
                const guide = getExerciseGuide(ex.name);
                const isExpanded = expandedGuideIdx === idx;
                const done = Boolean(checkedExercises[ex.name]);
                return (
                  <div key={`${ex.name}-${idx}`} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular text-xs font-bold text-[#F43F8E]">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <h3
                            className={`truncate text-sm font-semibold ${
                              done ? 'text-[#34D399] line-through' : 'text-[#FAF8F5]'
                            }`}
                          >
                            {ex.name}
                          </h3>
                        </div>
                        <p className="font-mono-tabular mt-1 pl-7 text-xs text-[#9CA3AF]">
                          {ex.sets} sets × {ex.reps} · Rest {parseRestSeconds(ex.rest)}s
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleExerciseChecked(ex.name)}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition ${
                            done
                              ? 'border-[#34D399]/60 bg-[#34D399]/15 text-[#34D399]'
                              : 'border-white/10 bg-[#121318] text-[#FAF8F5] hover:border-[#E11D74]/50'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{done ? 'Done' : 'Complete'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedGuideIdx(isExpanded ? null : idx)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 px-3 text-xs font-medium text-[#FAF8F5] whitespace-nowrap hover:border-[#F43F8E]/60"
                        >
                          <Video className="h-3.5 w-3.5 text-[#F43F8E]" />
                          <span>{isExpanded ? 'Hide Demo' : 'Form Demo'}</span>
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 space-y-3 border-t border-white/[0.06] pt-3 text-xs">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <p>
                            <span className="font-semibold text-[#FAF8F5]">Breathing: </span>
                            <span className="text-[#D1D5DB]">
                              {BREATHING_BY_CATEGORY[ex.category ?? 'upper_body'] ??
                                'Breathe steadily throughout reps.'}
                            </span>
                          </p>
                          <p>
                            <span className="font-semibold text-[#F87171]">Avoid: </span>
                            <span className="text-[#9CA3AF]">{guide.mistakes.join(' · ')}</span>
                          </p>
                        </div>
                        <ExerciseDemoPlayer
                          exerciseName={ex.name}
                          adminRecord={videoAdminRecords[ex.name]}
                          setsLabel={`${ex.sets} sets`}
                          repsLabel={ex.reps}
                          compact
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeWorkout && (
        <WorkoutPlayerModal
          workout={activeWorkout}
          videoAdminRecords={videoAdminRecords}
          onClose={() => setActiveWorkout(null)}
          onComplete={(workout, completedExercises, feedback, notes) => {
            onLogWorkout(workout, completedExercises, feedback, notes);
            setActiveWorkout(null);
          }}
        />
      )}
    </div>
  );
};
