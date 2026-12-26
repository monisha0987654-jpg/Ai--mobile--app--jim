import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Droplets,
  Footprints,
  MessageSquare,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Video,
  Wind,
} from 'lucide-react';
import type { StoredPhysiqueBlueprint } from '@/types/physique';
import type {
  CoachMemory,
  NutritionLog,
  Profile,
  RecoveryCheckin,
  Workout,
  WorkoutLog,
} from '@/types/database';
import type {
  ContinuousValidationReport,
  SafetyScreeningEvaluation,
  SafetyScreeningProfile,
} from '@/types/safety';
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
import luxuryHeroClubImg from '@/assets/images/beyond_portal_home_1795865037649.jpg';
import luxuryGymStudioImg from '@/assets/images/beyond_sculpture_workout_1795865038908.jpg';
import luxuryNutritionSpreadImg from '@/assets/images/beyond_culinary_nutrition_1795865039038.jpg';
import phoenixAriaImg from '@/assets/images/phoenix_coach_aria_1795371734061.jpg';
import phoenixProgressStudioImg from '@/assets/images/beyond_milestones_progress_1795865041221.jpg';
import { MediaFrame } from '@/components/MediaFrame';
import { DepthCard, DepthRing3D } from '@/components/Phoenix3D';
import {
  AchievementCelebration,
  AnimatedCollapse,
  AnimatedNumber,
  GPUProgressBar,
  HeroFloatingSculpture,
  LiquidHydrationBar,
  TactileButton,
  type UnlockedAchievement,
} from '@/components/MotionPrimitives';
import { WorkoutPlayerModal } from '@/components/WorkoutPlayerModal';
import { ExerciseDemoPlayer } from '@/components/ExerciseDemoPlayer';
import { ExerciseAlignmentCues } from '@/components/ExerciseAlignmentCues';
import type { ExerciseVideoAdminRecord } from '@/lib/exercise-database';
import {
  evaluateExerciseMastery,
  type ExerciseMasteryRecord,
  type ExerciseStudySignal,
} from '@/lib/exercise-mastery';
import {
  getExerciseSelectionRationale,
  type TransformationDnaProfile,
} from '@/lib/transformation-dna';
import {
  DEFAULT_DAILY_HABITS,
  type DailyHabitsRecord,
  type FormAnalysisRecord,
  type PersonalRecord,
} from '@/lib/storage';

interface TodayViewProps {
  profile: Profile;
  todaysWorkout: Workout | null;
  allWorkouts: Workout[];
  latestRecovery: RecoveryCheckin | null;
  recentLogs: WorkoutLog[];
  nutritionLog: NutritionLog;
  habits?: DailyHabitsRecord;
  stepsTarget?: number;
  memories: CoachMemory[];
  videoAdminRecords?: Record<string, ExerciseVideoAdminRecord>;
  physiqueBlueprint?: StoredPhysiqueBlueprint | null;
  safetyScreening?: SafetyScreeningProfile;
  safetyEvaluation?: SafetyScreeningEvaluation;
  todaysValidation?: ContinuousValidationReport | null;
  transformationDna?: TransformationDnaProfile;
  exerciseMastery?: Record<string, ExerciseMasteryRecord>;
  personalRecords?: PersonalRecord[];
  formSessions?: FormAnalysisRecord[];
  onExerciseStudySignal?: (exerciseName: string, signal: ExerciseStudySignal) => void;
  onOpenSafetyScreening?: () => void;
  onLogWorkout: (
    workout: Workout,
    completedExercises: string[],
    feedback: string,
    notes: string,
  ) => void;
  onUpdateHabits?: (next: DailyHabitsRecord) => void;
  onAddWater?: (deltaMl: number) => void;
  onOpenOnboarding: () => void;
  onOpenRecovery: () => void;
  onJumpToWorkouts: () => void;
  onJumpToFuel: () => void;
  onJumpToCoach: () => void;
  onJumpToLab: () => void;
  onJumpToProgress: () => void;
  onJumpToArchitect?: () => void;
  onJumpToCelebrity?: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  profile,
  todaysWorkout,
  latestRecovery,
  recentLogs,
  nutritionLog,
  habits = DEFAULT_DAILY_HABITS,
  stepsTarget: customStepsTarget = 8000,
  memories,
  videoAdminRecords = {},
  physiqueBlueprint = null,
  safetyScreening,
  safetyEvaluation,
  todaysValidation = null,
  transformationDna,
  exerciseMastery = {},
  personalRecords = [],
  formSessions = [],
  onExerciseStudySignal,
  onOpenSafetyScreening,
  onLogWorkout,
  onUpdateHabits,
  onAddWater,
  onOpenOnboarding,
  onOpenRecovery,
  onJumpToWorkouts,
  onJumpToFuel,
  onJumpToCoach,
  onJumpToLab,
  onJumpToProgress,
  onJumpToArchitect,
  onJumpToCelebrity,
}) => {
  const [showWhy, setShowWhy] = useState(false);
  const [showChecklist, setShowChecklist] = useState(false);
  const [activeWorkout, setActiveWorkout] = useState<Workout | null>(null);
  const [expandedGuideIdx, setExpandedGuideIdx] = useState<number | null>(0);
  const [checkedExercises, setCheckedExercises] = useState<Record<string, boolean>>({});
  const [localWaterOffset, setLocalWaterOffset] = useState(0);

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
    safetyEvaluation ?? null,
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

  const waterConsumedMl = Math.max(0, nutritionLog.water_consumed_ml + (onAddWater ? 0 : localWaterOffset));
  const waterTargetMl = Math.max(500, nutritionLog.water_target_ml);
  const hydrationPct = Math.min(100, Math.round((waterConsumedMl / waterTargetMl) * 100));
  const hydrationMet = waterConsumedMl >= waterTargetMl;
  const caloriePct = Math.min(
    100,
    Math.round((consumed.calories / Math.max(1, nutritionLog.calories_target)) * 100),
  );
  const proteinPct = Math.min(
    100,
    Math.round((consumed.protein_g / Math.max(1, nutritionLog.protein_target_g)) * 100),
  );
  const stepsTarget = Math.max(4000, customStepsTarget);
  const stepsPct = Math.min(100, Math.round((habits.stepsCount / stepsTarget) * 100));
  const stepsMet = habits.stepsCount >= stepsTarget;
  const habitsCompletedCount =
    (hydrationMet ? 1 : 0) +
    (habits.meditationDone ? 1 : 0) +
    (habits.mobilityDone ? 1 : 0) +
    (stepsMet ? 1 : 0);

  // Track genuine milestone transitions (false -> true) without re-triggering on render or tab switch
  const todayDateKey = nutritionLog.log_date || new Date().toISOString().slice(0, 10);
  const weeklyTargetMet = weeklyConsistencyPct >= 100;
  const [activeAchievement, setActiveAchievement] = useState<UnlockedAchievement | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);
  const celebratedKeysRef = useRef<Set<string> | null>(null);
  const prevMilestonesRef = useRef<{
    dateKey: string;
    hydrationMet: boolean;
    meditationDone: boolean;
    mobilityDone: boolean;
    stepsMet: boolean;
    allHabitsMet: boolean;
    weeklyTargetMet: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (celebrationTimerRef.current !== null) {
        window.clearTimeout(celebrationTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const storageKey = `transform_ai_home_celebrated_${todayDateKey}`;
    if (!celebratedKeysRef.current) {
      const seeded = new Set<string>();
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach(item => {
              if (typeof item === 'string') seeded.add(item);
            });
          }
        }
      } catch {
        // Ignore storage errors
      }
      celebratedKeysRef.current = seeded;
    }

    const currentState = {
      dateKey: todayDateKey,
      hydrationMet,
      meditationDone: habits.meditationDone,
      mobilityDone: habits.mobilityDone,
      stepsMet,
      allHabitsMet: habitsCompletedCount === 4,
      weeklyTargetMet,
    };

    const prev = prevMilestonesRef.current;
    if (!prev || prev.dateKey !== todayDateKey) {
      // Seed baseline without firing celebrations on initial mount or date rollover
      prevMilestonesRef.current = currentState;
      return;
    }

    const candidates: Array<{ key: string; unlocked: boolean; title: string; subtitle: string }> = [
      {
        key: 'all_habits',
        unlocked: !prev.allHabitsMet && currentState.allHabitsMet,
        title: 'Daily Rituals Complete',
        subtitle: '4 / 4 daily habits locked in today',
      },
      {
        key: 'weekly_target',
        unlocked: !prev.weeklyTargetMet && currentState.weeklyTargetMet,
        title: 'Weekly Training Target Hit',
        subtitle: `${weeklySummary.targetDays}-day weekly consistency reached`,
      },
      {
        key: 'hydration',
        unlocked: !prev.hydrationMet && currentState.hydrationMet,
        title: 'Hydration Goal Reached',
        subtitle: `${waterTargetMl.toLocaleString()} ml daily fluid target complete`,
      },
      {
        key: 'steps',
        unlocked: !prev.stepsMet && currentState.stepsMet,
        title: 'Movement Goal Hit',
        subtitle: `${stepsTarget.toLocaleString()} daily steps achieved`,
      },
      {
        key: 'meditation',
        unlocked: !prev.meditationDone && currentState.meditationDone,
        title: 'Meditation Logged',
        subtitle: `${habits.meditationMinutes} min nervous-system reset complete`,
      },
      {
        key: 'mobility',
        unlocked: !prev.mobilityDone && currentState.mobilityDone,
        title: 'Mobility Flow Logged',
        subtitle: 'Joint readiness & recovery prep complete',
      },
    ];

    prevMilestonesRef.current = currentState;

    const triggerNext = candidates.find(
      c => c.unlocked && !celebratedKeysRef.current?.has(c.key),
    );

    if (triggerNext) {
      celebratedKeysRef.current?.add(triggerNext.key);
      try {
        window.sessionStorage.setItem(
          storageKey,
          JSON.stringify(Array.from(celebratedKeysRef.current ?? [])),
        );
      } catch {
        // Ignore storage errors
      }
      setActiveAchievement({
        id: `${todayDateKey}-${triggerNext.key}-${Date.now()}`,
        title: triggerNext.title,
        subtitle: triggerNext.subtitle,
      });
      if (celebrationTimerRef.current !== null) {
        window.clearTimeout(celebrationTimerRef.current);
      }
      celebrationTimerRef.current = window.setTimeout(() => {
        setActiveAchievement(null);
      }, 3400);
    }
  }, [
    todayDateKey,
    hydrationMet,
    habits.meditationDone,
    habits.meditationMinutes,
    habits.mobilityDone,
    stepsMet,
    habitsCompletedCount,
    weeklyTargetMet,
    weeklySummary.targetDays,
    waterTargetMl,
    stepsTarget,
  ]);

  const handleHydrationStep = (deltaMl: number) => {
    if (onAddWater) {
      onAddWater(deltaMl);
    } else {
      setLocalWaterOffset(prev => Math.max(-nutritionLog.water_consumed_ml, prev + deltaMl));
    }
  };

  const handleToggleMeditation = () => {
    onUpdateHabits?.({
      ...habits,
      meditationDone: !habits.meditationDone,
    });
  };

  const handleCycleMeditationMinutes = (e: React.MouseEvent) => {
    e.stopPropagation();
    const durations = [5, 10, 15, 20];
    const currentIdx = durations.indexOf(habits.meditationMinutes);
    const nextMin = durations[(currentIdx + 1) % durations.length];
    onUpdateHabits?.({
      ...habits,
      meditationMinutes: nextMin,
    });
  };

  const handleToggleMobility = () => {
    onUpdateHabits?.({
      ...habits,
      mobilityDone: !habits.mobilityDone,
    });
  };

  const handleIncrementSteps = (delta: number) => {
    onUpdateHabits?.({
      ...habits,
      stepsCount: Math.max(0, Math.min(25000, habits.stepsCount + delta)),
    });
  };

  const pillars = [
    {
      index: '01',
      label: 'Intelligent Training',
      title: todaysWorkout?.name ?? 'Precision Strength Session',
      detail: `${todaysWorkout?.exercises.length ?? 6} movements · ${adaptiveDifficulty} intensity · ${
        todaysWorkout ? formatDuration(todaysWorkout.duration_min) : '40 min'
      }`,
      image: luxuryGymStudioImg,
      alt: 'Private luxury strength studio with calibrated plates and Olympic barbell',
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
      image: luxuryNutritionSpreadImg,
      alt: 'High-protein grilled salmon, paneer, and avocado culinary spread on dark obsidian slate',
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
    <div className="home-cinematic-stage space-y-10">
      {/* Subtle Onboarding Calibration Strip when not completed */}
      {!profile.onboarding_completed && (
        <section className="luxury-surface animate-enter flex flex-col items-start justify-between gap-4 rounded-2xl border-[#D6B98C]/30 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-[#D6B98C]">Profile Calibration</p>
            <h2 className="mt-0.5 text-lg font-bold text-[#F8FAFC]">
              Tailor Your Goal, Indian/Daily Diet &amp; Studio Setup
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Calibrate Weight Loss / Muscle Gain, Vegetarian / Eggetarian / Non-Veg, and Home vs Gym equipment.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#D6B98C] to-[#B89768] px-5 py-2 text-xs font-bold text-[#07080B] whitespace-nowrap shadow-lg shadow-black/40"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Complete Setup</span>
          </button>
        </section>
      )}

      {/* 1. LUXURY ATHLETIC CLUB HERO */}
      <section className="luxury-aura-hero luxury-surface phoenix-card-interactive motion-hero-entrance relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[430px] w-full sm:min-h-[490px]">
          <MediaFrame
            src={luxuryHeroClubImg}
            alt="Beyond The Body monumental obsidian transformation portal emitting emerald light with floating chrome sculptures and athletic silhouette"
            className="absolute inset-0 h-full w-full"
            imgClassName="object-cover object-[58%_42%] motion-hero-media-reveal"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#07080B]/94 via-[#07080B]/70 to-[#07080B]/12"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#07080B] via-transparent to-[#07080B]/30"
          />
          {/* Visible GPU-compositor diagonal emerald portal sweep */}
          <div
            aria-hidden="true"
            className="motion-hero-emerald-beam pointer-events-none absolute inset-y-0 left-0 z-[2] w-1/2 bg-gradient-to-r from-transparent via-[#10B981]/24 to-transparent"
          >
            <div className="absolute inset-y-0 left-1/2 w-12 -translate-x-1/2 bg-gradient-to-r from-transparent via-[#6EE7B7]/35 to-transparent" />
          </div>
          <div
            aria-hidden="true"
            className="motion-emerald-breathe pointer-events-none absolute -bottom-24 -right-16 z-[2] h-72 w-72 rounded-full border border-[#34D399]/55 shadow-[0_0_64px_-8px_rgba(16,185,129,0.62)]"
          />
          {/* Interactive drifting 3D metallic & emerald telemetry sculpture */}
          <HeroFloatingSculpture className="absolute right-3 top-[68px] z-[15] h-28 w-28 sm:top-auto sm:right-8 sm:bottom-10 sm:h-44 sm:w-44 lg:right-12 lg:bottom-12 lg:h-52 lg:w-52" />
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 500"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
            fill="none"
          >
            <path
              d="M 420 460 C 660 320, 840 420, 1220 140"
              stroke="rgba(203, 213, 225, 0.24)"
              strokeWidth="1.4"
            />
            <path
              d="M 480 480 C 710 350, 890 435, 1240 175"
              stroke="rgba(52, 211, 153, 0.18)"
              strokeWidth="1"
            />
          </svg>

          <div className="relative z-10 flex h-full min-h-[430px] flex-col justify-between p-6 sm:min-h-[490px] sm:p-10">
            <div className="motion-hero-kicker flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold tracking-wide text-[#D6B98C]">
                {getGreeting()}, {firstName} · Private Performance Club
              </p>
              <TactileButton
                glow="subtle"
                onClick={onOpenOnboarding}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0D0F14]/85 px-3.5 py-1.5 text-xs font-semibold text-[#CBD5E1] whitespace-nowrap hover:border-[#D6B98C]/50 hover:text-white"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#D6B98C]" />
                <span className="capitalize">{profile.goal.replace('_', ' ')} · {profile.training_location}</span>
              </TactileButton>
            </div>

            <div className="max-w-2xl space-y-5 pr-24 sm:pr-0">
              <h1 className="motion-hero-title luxury-metallic-text text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                Precision Physique.
                <br />
                Intelligent Strength.
              </h1>

              <p className="motion-hero-subtitle max-w-xl text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                Train, nourish, and track biomechanical adaptation inside an obsidian-grade AI performance studio engineered for lasting strength.
              </p>

              <div className="motion-hero-cta flex flex-wrap items-center gap-3 pt-1">
                <TactileButton
                  glow="emerald"
                  onClick={() => {
                    if (todaysWorkout) {
                      setActiveWorkout(todaysWorkout);
                    } else {
                      onJumpToWorkouts();
                    }
                  }}
                  className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-6 py-3 text-xs font-extrabold tracking-wide text-[#07080B] whitespace-nowrap hover:brightness-110"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>START YOUR TRANSFORMATION</span>
                </TactileButton>

                <TactileButton
                  glow="subtle"
                  onClick={onJumpToCoach}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/15 bg-[#11131A]/90 px-5 py-3 text-sm font-semibold text-[#F8FAFC] whitespace-nowrap hover:border-[#D6B98C]/50"
                >
                  <MessageSquare className="h-4 w-4 text-[#D6B98C]" />
                  <span>Meet Your AI Coach</span>
                </TactileButton>

                <TactileButton
                  glow="subtle"
                  onClick={onJumpToLab}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/12 bg-[#0B0D12]/80 px-5 py-3 text-sm font-semibold text-[#CBD5E1] whitespace-nowrap hover:border-[#34D399]/50 hover:text-white"
                >
                  <Cpu className="h-4 w-4 text-[#34D399]" />
                  <span>Intelligence Lab</span>
                </TactileButton>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Clean 4-Metric Biometric Overview Strip */}
      <section className="luxury-surface phoenix-card-interactive motion-card-enter grid grid-cols-2 divide-y divide-white/[0.07] overflow-hidden rounded-2xl sm:grid-cols-4 sm:divide-x sm:divide-y-0" style={{ '--stagger': 1 } as React.CSSProperties}>
        <TactileButton
          onClick={onOpenRecovery}
          className="flex flex-col justify-between p-5 text-left hover:bg-white/[0.025]"
        >
          <span className="text-xs font-medium text-[#94A3B8]">Recovery Readiness</span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-tabular text-2xl font-bold text-[#F8FAFC]">
              {recoveryScore !== null ? (
                <AnimatedNumber value={recoveryScore} format={v => `${v}%`} />
              ) : (
                '--'
              )}
            </span>
            <span
              className="text-xs font-semibold"
              style={{ color: recoveryMeta?.color ?? '#D6B98C' }}
            >
              {recoveryMeta?.label ?? 'Check in'}
            </span>
          </div>
          <div className="mt-3 w-full">
            <GPUProgressBar
              pct={recoveryScore ?? 0}
              heightClass="h-1"
              barClassName="bg-[#D6B98C]"
            />
          </div>
        </TactileButton>

        <TactileButton
          onClick={onJumpToFuel}
          className="flex flex-col justify-between p-5 text-left hover:bg-white/[0.025]"
        >
          <span className="text-xs font-medium text-[#94A3B8]">Daily Fuel Logged</span>
          <div className="mt-2 flex items-baseline gap-1.5">
            <AnimatedNumber
              value={Math.round(consumed.calories)}
              className="text-2xl font-bold text-[#F8FAFC]"
            />
            <span className="font-mono-tabular text-xs text-[#64748B]">
              / {nutritionLog.calories_target} kcal
            </span>
          </div>
          <div className="mt-3 w-full">
            <GPUProgressBar
              pct={caloriePct}
              heightClass="h-1"
              barClassName="bg-gradient-to-r from-[#CBD5E1] to-[#34D399]"
            />
          </div>
        </TactileButton>

        <TactileButton
          onClick={onJumpToFuel}
          className="flex flex-col justify-between p-5 text-left hover:bg-white/[0.025]"
        >
          <span className="text-xs font-medium text-[#94A3B8]">Protein Intake</span>
          <div className="mt-2 flex items-baseline gap-1.5">
            <AnimatedNumber
              value={Math.round(consumed.protein_g)}
              format={v => `${v}g`}
              className="text-2xl font-bold text-[#34D399]"
            />
            <span className="font-mono-tabular text-xs text-[#64748B]">
              / {nutritionLog.protein_target_g}g
            </span>
          </div>
          <div className="mt-3 w-full">
            <GPUProgressBar
              pct={proteinPct}
              heightClass="h-1"
              barClassName="bg-gradient-to-r from-[#059669] to-[#6EE7B7]"
            />
          </div>
        </TactileButton>

        <TactileButton
          onClick={onJumpToProgress}
          className="flex items-center justify-between gap-2 p-5 text-left hover:bg-white/[0.025]"
        >
          <div>
            <span className="text-xs font-medium text-[#94A3B8]">Weekly Momentum</span>
            <div className="mt-2 flex items-baseline gap-1.5">
              <AnimatedNumber
                value={weeklySummary.sessions}
                className="text-2xl font-bold text-[#D6B98C]"
              />
              <span className="font-mono-tabular text-xs text-[#64748B]">
                sessions ·{' '}
                <AnimatedNumber value={weeklySummary.totalMinutes} format={v => `${v}m`} />
              </span>
            </div>
          </div>
          <DepthRing3D pct={weeklyConsistencyPct} accent="emerald" size={58} strokeWidth={5.5} valueText={`${weeklyConsistencyPct}%`} />
        </TactileButton>
      </section>

      {/* Clinical Safety & Continuous Validation Strip */}
      {(safetyEvaluation || todaysValidation || onOpenSafetyScreening) && (
        <section className="luxury-surface flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] p-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                safetyEvaluation?.blocksUnrestrictedTraining
                  ? 'border-[#F87171]/40 bg-[#F87171]/15 text-[#F87171]'
                  : safetyEvaluation?.tier === 'modified_joint_safe' || todaysValidation?.remediationsApplied.length
                  ? 'border-[#D6B98C]/40 bg-[#D6B98C]/15 text-[#D6B98C]'
                  : 'border-[#34D399]/35 bg-[#34D399]/12 text-[#34D399]'
              }`}
            >
              {safetyEvaluation?.blocksUnrestrictedTraining ? (
                <ShieldAlert className="h-4 w-4" />
              ) : safetyEvaluation?.tier === 'modified_joint_safe' || todaysValidation?.remediationsApplied.length ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 text-xs">
              <div className="font-bold text-[#F8FAFC]">
                {safetyEvaluation?.blocksUnrestrictedTraining
                  ? 'Clinical Clearance Required · Gentle Breath & Mobility Only'
                  : safetyEvaluation?.tier === 'modified_joint_safe'
                  ? 'Modified Joint-Safe Protocol Active'
                  : 'Safety & Exercise-Science Validation Passed'}
                {todaysValidation ? ` · ${todaysValidation.goalSpecLabel}` : ''}
              </div>
              <p className="mt-0.5 text-[#94A3B8]">
                {safetyEvaluation?.blocksUnrestrictedTraining
                  ? safetyEvaluation.referralSummary
                  : todaysValidation?.remediationsApplied.length
                  ? todaysValidation.remediationsApplied[0]
                  : safetyScreening?.completedAt
                  ? `PAR-Q+ verified (${new Date(safetyScreening.completedAt).toLocaleDateString()}). Recovery, impact & volume bounds validated.`
                  : 'Complete your PAR-Q+ clinical screening and allergy profile to personalize guardrails.'}
              </p>
            </div>
          </div>
          {onOpenSafetyScreening && (
            <button
              type="button"
              onClick={onOpenSafetyScreening}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#0D0F14] px-3.5 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#D6B98C]/50"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#D6B98C]" />
              <span>{safetyScreening?.completedAt ? 'Review PAR-Q+' : 'Complete PAR-Q+'}</span>
            </button>
          )}
        </section>
      )}

      {/* 2.5 DAILY HABITS — Interactive Glassmorphic Habit Deck */}
      <section aria-label="Daily Habits" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#D6B98C]">Daily Rituals</p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#F8FAFC]">Habits</h2>
          </div>
          <p className="font-mono-tabular text-xs text-[#94A3B8]">
            <AnimatedNumber value={habitsCompletedCount} durationMs={480} /> / 4 completed today · Tap Hydration or Steps to increment
          </p>
        </div>

        <div className="phoenix-perspective grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Hydration Goal (Click-to-Increment +250 ml with Liquid Gauge Animation) */}
          <DepthCard
            style={{ '--stagger': 0 } as React.CSSProperties}
            className={`motion-card-enter flex flex-col justify-between rounded-2xl p-5 backdrop-blur-xl ${
              hydrationMet ? '!border-[#34D399]/60 shadow-[0_0_28px_-10px_rgba(16,185,129,0.5)]' : ''
            }`}
          >
            <TactileButton
              glow="subtle"
              onClick={() => handleHydrationStep(250)}
              className="group w-full text-left"
              aria-label={`Increment Hydration Goal by 250 ml. Current ${waterConsumedMl} of ${waterTargetMl} ml`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors duration-300 ${
                    hydrationMet
                      ? 'border-[#34D399]/45 bg-[#10B981]/15 text-[#34D399]'
                      : 'border-[#CBD5E1]/25 bg-[#CBD5E1]/10 text-[#CBD5E1]'
                  }`}
                >
                  <Droplets className="h-5 w-5" />
                </span>
                <span className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 font-mono-tabular text-[11px] font-semibold text-[#CBD5E1] transition group-hover:border-[#34D399]/45 group-hover:text-[#34D399]">
                  <Plus className="h-3 w-3" />
                  <span>250 ml</span>
                </span>
              </div>

              <div className="mt-4">
                <h3 className="text-base font-bold text-[#F8FAFC]">Hydration Goal</h3>
                <p className="font-mono-tabular mt-1 text-xs text-[#94A3B8]">
                  <AnimatedNumber
                    value={waterConsumedMl}
                    durationMs={640}
                    format={v => `${v} ml`}
                    className={hydrationMet ? 'font-bold text-[#34D399]' : 'font-semibold text-[#F8FAFC]'}
                  />{' '}
                  / {waterTargetMl} ml
                </p>
              </div>

              <LiquidHydrationBar
                pct={hydrationPct}
                goalMet={hydrationMet}
                heightClass="mt-3.5 h-3.5"
              />
            </TactileButton>

            <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.07] pt-3 text-xs">
              <span className={`font-mono-tabular font-semibold ${hydrationMet ? 'text-[#34D399]' : 'text-[#CBD5E1]'}`}>
                {hydrationMet ? (
                  'Goal Reached'
                ) : (
                  <AnimatedNumber value={hydrationPct} durationMs={600} format={v => `${v}%`} />
                )}
              </span>
              <div className="flex items-center gap-1.5">
                {waterConsumedMl > 0 && (
                  <TactileButton
                    onClick={() => handleHydrationStep(-250)}
                    className="min-h-[32px] rounded-lg border border-white/10 bg-white/[0.04] px-2.5 font-mono-tabular text-[11px] font-semibold text-[#94A3B8] hover:text-white"
                  >
                    -250
                  </TactileButton>
                )}
                <TactileButton
                  onClick={onJumpToFuel}
                  className="min-h-[32px] rounded-lg px-2 text-[11px] font-semibold text-[#CBD5E1] hover:text-[#34D399]"
                >
                  Chart →
                </TactileButton>
              </div>
            </div>
          </DepthCard>

          {/* Meditation Habit */}
          <DepthCard
            style={{ '--stagger': 1 } as React.CSSProperties}
            className={`motion-card-enter flex flex-col justify-between rounded-2xl p-5 backdrop-blur-xl ${
              habits.meditationDone ? '!border-[#D6B98C]/50' : ''
            }`}
          >
            <TactileButton
              glow="subtle"
              onClick={handleToggleMeditation}
              className="group w-full text-left"
              aria-pressed={habits.meditationDone}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D6B98C]/30 bg-[#D6B98C]/12 text-[#D6B98C]">
                  <Sparkles className="h-5 w-5" />
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    habits.meditationDone ? 'text-[#34D399]' : 'text-[#94A3B8]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{habits.meditationDone ? 'Completed' : 'Tap to Log'}</span>
                </span>
              </div>

              <div className="mt-4">
                <h3 className="text-base font-bold text-[#F8FAFC]">Meditation</h3>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  <span className="font-mono-tabular font-semibold text-[#F8FAFC]">
                    <AnimatedNumber value={habits.meditationMinutes} durationMs={260} format={v => `${v} min`} />
                  </span>{' '}
                  · Box breathing &amp; focus reset
                </p>
              </div>

              <div className="mt-3.5">
                <GPUProgressBar
                  pct={habits.meditationDone ? 100 : 0}
                  heightClass="h-1.5"
                  trackClassName="bg-white/[0.08]"
                  barClassName="bg-[#D6B98C]"
                />
              </div>
            </TactileButton>

            <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.07] pt-3 text-xs">
              <span className="text-[#94A3B8]">
                {habits.meditationDone ? 'Mindful streak active' : 'Calm recovery'}
              </span>
              <TactileButton
                onClick={handleCycleMeditationMinutes}
                className="min-h-[32px] rounded-lg border border-white/10 bg-white/[0.04] px-2.5 font-mono-tabular text-[11px] font-semibold text-[#CBD5E1] hover:border-[#D6B98C]/50 hover:text-white"
              >
                {habits.meditationMinutes}m target
              </TactileButton>
            </div>
          </DepthCard>

          {/* Daily Mobility Habit */}
          <DepthCard
            style={{ '--stagger': 2 } as React.CSSProperties}
            className={`motion-card-enter flex flex-col justify-between rounded-2xl p-5 backdrop-blur-xl ${
              habits.mobilityDone ? '!border-[#34D399]/55' : ''
            }`}
          >
            <TactileButton
              glow="subtle"
              onClick={handleToggleMobility}
              className="group w-full text-left"
              aria-pressed={habits.mobilityDone}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#34D399]/30 bg-[#10B981]/12 text-[#34D399]">
                  <Wind className="h-5 w-5" />
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    habits.mobilityDone ? 'text-[#34D399]' : 'text-[#94A3B8]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{habits.mobilityDone ? 'Completed' : 'Tap to Log'}</span>
                </span>
              </div>

              <div className="mt-4">
                <h3 className="text-base font-bold text-[#F8FAFC]">Mobility Flow</h3>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  <span className="font-mono-tabular font-semibold text-[#F8FAFC]">10 min</span> ·
                  Hips, thoracic &amp; shoulder prep
                </p>
              </div>

              <div className="mt-3.5">
                <GPUProgressBar
                  pct={habits.mobilityDone ? 100 : 0}
                  heightClass="h-1.5"
                  trackClassName="bg-white/[0.08]"
                  barClassName="bg-[#34D399]"
                />
              </div>
            </TactileButton>

            <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.07] pt-3 text-xs">
              <span className="text-[#94A3B8]">
                {habits.mobilityDone ? 'Joint readiness primed' : 'Pre- or post-lift'}
              </span>
              <TactileButton
                onClick={onJumpToWorkouts}
                className="min-h-[32px] rounded-lg px-2 text-[11px] font-semibold text-[#CBD5E1] hover:text-[#34D399]"
              >
                Routines →
              </TactileButton>
            </div>
          </DepthCard>

          {/* Daily Steps Habit (Click-to-Increment +1,000) */}
          <DepthCard
            style={{ '--stagger': 3 } as React.CSSProperties}
            className={`motion-card-enter flex flex-col justify-between rounded-2xl p-5 backdrop-blur-xl ${
              stepsMet ? '!border-[#34D399]/55' : ''
            }`}
          >
            <TactileButton
              glow="subtle"
              onClick={() => handleIncrementSteps(1000)}
              className="group w-full text-left"
              aria-label={`Increment Daily Steps by 1,000. Current ${habits.stepsCount} of ${stepsTarget}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#34D399]/30 bg-[#10B981]/12 text-[#34D399]">
                  <Footprints className="h-5 w-5" />
                </span>
                <span className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#34D399]/30 bg-[#10B981]/12 px-2.5 font-mono-tabular text-[11px] font-semibold text-[#34D399] transition group-hover:bg-[#10B981]/22">
                  <Plus className="h-3 w-3" />
                  <span>1,000</span>
                </span>
              </div>

              <div className="mt-4">
                <h3 className="text-base font-bold text-[#F8FAFC]">Movement Goal</h3>
                <p className="font-mono-tabular mt-1 text-xs text-[#94A3B8]">
                  <AnimatedNumber
                    value={habits.stepsCount}
                    durationMs={620}
                    format={v => v.toLocaleString()}
                    className={stepsMet ? 'font-bold text-[#34D399]' : 'font-semibold text-[#F8FAFC]'}
                  />{' '}
                  / {stepsTarget.toLocaleString()} steps
                </p>
              </div>

              <div className="mt-3.5">
                <GPUProgressBar
                  pct={stepsPct}
                  heightClass="h-2"
                  trackClassName="bg-white/[0.08]"
                  barClassName={
                    stepsMet
                      ? 'bg-gradient-to-r from-[#059669] via-[#34D399] to-[#A7F3D0]'
                      : 'bg-gradient-to-r from-[#059669] via-[#10B981] to-[#6EE7B7]'
                  }
                />
              </div>
            </TactileButton>

            <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.07] pt-3 text-xs">
              <span className="font-mono-tabular font-semibold text-[#34D399]">
                {stepsMet ? (
                  'Target Hit'
                ) : (
                  <AnimatedNumber value={stepsPct} durationMs={580} format={v => `${v}%`} />
                )}
              </span>
              {habits.stepsCount > 0 && (
                <TactileButton
                  onClick={() => handleIncrementSteps(-1000)}
                  className="min-h-[32px] rounded-lg border border-white/10 bg-white/[0.04] px-2.5 font-mono-tabular text-[11px] font-semibold text-[#94A3B8] hover:text-white"
                >
                  -1,000
                </TactileButton>
              )}
            </div>
          </DepthCard>
        </div>
      </section>

      {/* Contextual AI Physique Architect Engine Strip */}
      {onJumpToArchitect && (
        <DepthCard
          as="section"
          intensity={3.6}
          style={{ '--stagger': 2 } as React.CSSProperties}
          className="motion-card-enter flex flex-col items-start justify-between gap-4 rounded-3xl border border-[#D6B98C]/25 bg-gradient-to-r from-[#D6B98C]/10 via-[#0D0F14] to-[#10B981]/8 p-5 sm:flex-row sm:items-center"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#D6B98C]">
              <Target className="h-4 w-4" />
              <span>AI Physique Architect · 3D Biomechanical Split Engine</span>
            </div>
            <h2 className="text-base font-extrabold text-[#F8FAFC] sm:text-lg">
              {physiqueBlueprint
                ? `${physiqueBlueprint.config.desiredPhysique.replace(/_/g, ' ')} Blueprint · ${physiqueBlueprint.config.trainingDaysPerWeek}-Day ${physiqueBlueprint.config.trainingLocation === 'home' ? 'Home' : 'Gym'} Split`
                : 'Map Your Goal Physique, Injuries & Equipment on the 3D Muscle Engine'}
            </h2>
            <p className="text-xs text-[#CBD5E1]">
              {physiqueBlueprint
                ? `${physiqueBlueprint.config.trainingDaysPerWeek} sessions/wk targeting ${physiqueBlueprint.config.targetBodyAreas.join(', ')} — synced to nutrition, recovery & Aria Coach.`
                : 'Interactive 3D anatomical muscle map, joint-safe biomechanics selection, adaptive volume scaling, and connected nutrition targets.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onJumpToCelebrity && (
              <TactileButton
                glow="subtle"
                onClick={onJumpToCelebrity}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border border-white/15 bg-[#07080B] px-4 text-xs font-semibold text-[#F8FAFC] whitespace-nowrap hover:border-[#D6B98C]/50 hover:text-[#D6B98C]"
              >
                <BookOpen className="h-4 w-4 text-[#D6B98C]" />
                <span>Celebrity Library</span>
              </TactileButton>
            )}
            <TactileButton
              glow="emerald"
              onClick={onJumpToArchitect}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-4 text-xs font-bold text-[#07080B] whitespace-nowrap hover:brightness-110"
            >
              <Target className="h-4 w-4" />
              <span>{physiqueBlueprint ? 'Open Blueprint' : 'Launch Architect'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </TactileButton>
          </div>
        </DepthCard>
      )}

      {/* 3. FOUR LARGE VISUAL STORYTELLING PILLARS */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#D6B98C]">Four Core Pillars</p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#F8FAFC]">
              Every Discipline, Calibrated
            </h2>
          </div>
          <p className="text-xs text-[#94A3B8]">
            Tap any pillar to launch live workouts, fuel tracking, Aria chat, or the 10-module AI Lab
          </p>
        </div>

        <div className="phoenix-perspective grid gap-5 md:grid-cols-2">
          {pillars.map((pillar, idx) => (
            <DepthCard
              key={pillar.index}
              style={{ '--stagger': idx } as React.CSSProperties}
              className="motion-card-enter group overflow-hidden rounded-3xl"
            >
              <TactileButton
                onClick={pillar.onClick}
                className="relative block h-64 w-full text-left sm:h-72"
              >
                <MediaFrame
                  src={pillar.image}
                  alt={pillar.alt}
                  className="h-full w-full"
                  imgClassName="object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                  scrim
                />
                <div className="absolute inset-0 z-10 flex flex-col justify-between p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-bold text-[#D6B98C]">
                      {pillar.index} · {pillar.label}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#CBD5E1] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-white" />
                  </div>

                  <div>
                    <h3 className="text-xl font-extrabold text-[#F8FAFC] sm:text-2xl">
                      {pillar.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                      {pillar.detail}
                    </p>
                    <p className="mt-3 text-xs font-semibold text-[#34D399]">{pillar.cta} →</p>
                  </div>
                </div>
              </TactileButton>
            </DepthCard>
          ))}
        </div>
      </section>

      {/* 4. Focused Today's Session & Aria Readiness Accordion (Preserves 100% Daily Actions cleanly) */}
      {todaysWorkout && (
        <section
          style={{ '--stagger': 3 } as React.CSSProperties}
          className="luxury-surface phoenix-card-interactive motion-card-enter rounded-3xl p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#D6B98C]">
                Today’s Active Session · {todaysWorkout.type} ·{' '}
                <AnimatedNumber value={sessionCompletionPct} durationMs={260} format={v => `${v}%`} /> checked
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#F8FAFC]">{todaysWorkout.name}</h2>
              {readiness && (
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Readiness: <span className="font-semibold text-[#F8FAFC]">{readiness.title}</span> — {readiness.detail}
                </p>
              )}
              {todaysWorkout.is_recovery_adapted && todaysWorkout.recovery_adaptation_note && (
                <div className="mt-2.5 rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-3.5 py-2.5 text-xs text-[#A7F3D0]">
                  <span className="font-bold text-[#34D399]">Low-Readiness Auto-Adaptation: </span>
                  <span>{todaysWorkout.recovery_adaptation_note}</span>
                </div>
              )}
              {transformationDna &&
                (transformationDna.scheduleRebalance.hasMissedGap ||
                  transformationDna.wearableSignal.hrPenaltyApplied > 0) && (
                  <p className="mt-1 text-xs text-[#EAD7B7]">
                    {transformationDna.scheduleRebalance.strategyTitle}:{' '}
                    {transformationDna.wearableSignal.hrPenaltyApplied > 0
                      ? transformationDna.wearableSignal.statusLabel
                      : transformationDna.scheduleRebalance.strategyNote}
                  </p>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <TactileButton
                glow="subtle"
                onClick={() => setShowChecklist(v => !v)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0D0F14] px-4 py-2 text-xs font-semibold text-[#F8FAFC] whitespace-nowrap hover:border-[#D6B98C]/50"
              >
                <span>{showChecklist ? 'Hide Checklist' : `Checklist (${todaysWorkout.exercises.length})`}</span>
                {showChecklist ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </TactileButton>
              <TactileButton
                glow="emerald"
                onClick={() => setActiveWorkout(todaysWorkout)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 py-2 text-xs font-bold text-[#07080B] whitespace-nowrap hover:brightness-110"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Launch Player</span>
              </TactileButton>
            </div>
          </div>

          <div className="mt-4">
            <GPUProgressBar
              pct={sessionCompletionPct}
              heightClass="h-1.5"
              barClassName="bg-gradient-to-r from-[#059669] via-[#10B981] to-[#6EE7B7]"
            />
          </div>

          <div className="mt-4 border-t border-white/[0.08] pt-3">
            <TactileButton
              onClick={() => setShowWhy(prev => !prev)}
              aria-expanded={showWhy}
              className="flex min-h-[38px] items-center gap-2 rounded-lg px-1 text-xs font-semibold text-[#CBD5E1] hover:text-[#D6B98C]"
            >
              <span>Why Aria recommended this session</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-300 ${
                  showWhy ? 'rotate-180 text-[#34D399]' : ''
                }`}
              />
            </TactileButton>
            <AnimatedCollapse open={showWhy}>
              <ul className="mt-2 grid gap-1.5 text-xs text-[#9CA3AF] sm:grid-cols-2">
                {whyReasons.map((reason, i) => (
                  <li key={i}>• {reason}</li>
                ))}
              </ul>
            </AnimatedCollapse>
          </div>

          <AnimatedCollapse open={showChecklist} unmountAfterClose>
            <div className="phoenix-surface mt-5 divide-y divide-white/[0.08] rounded-2xl">
              {todaysWorkout.exercises.map((ex, idx) => {
                const guide = getExerciseGuide(ex.name);
                const isExpanded = expandedGuideIdx === idx;
                const done = Boolean(checkedExercises[ex.name]);
                return (
                  <div
                    key={`${ex.name}-${idx}`}
                    style={{ '--stagger': Math.min(idx, 5) } as React.CSSProperties}
                    className="motion-card-enter p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular text-xs font-bold text-[#D6B98C]">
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
                        <TactileButton
                          glow={done ? 'emerald' : 'subtle'}
                          onClick={() => toggleExerciseChecked(ex.name)}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition ${
                            done
                              ? 'border-[#34D399]/60 bg-[#34D399]/15 text-[#34D399]'
                              : 'border-white/10 bg-[#0D0F14] text-[#FAF8F5] hover:border-[#34D399]/50'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{done ? 'Done' : 'Complete'}</span>
                        </TactileButton>
                        <TactileButton
                          glow="subtle"
                          onClick={() => setExpandedGuideIdx(isExpanded ? null : idx)}
                          aria-expanded={isExpanded}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition ${
                            isExpanded
                              ? 'border-[#34D399]/45 bg-[#10B981]/10 text-[#6EE7B7]'
                              : 'border-white/10 text-[#FAF8F5] hover:border-[#D6B98C]/60'
                          }`}
                        >
                          <Video className="h-3.5 w-3.5 text-[#D6B98C]" />
                          <span>{isExpanded ? 'Hide Demo' : 'Form Demo'}</span>
                        </TactileButton>
                      </div>
                    </div>

                    <ExerciseAlignmentCues
                      exerciseName={ex.name}
                      category={ex.category}
                      variant="compact"
                    />

                    <AnimatedCollapse open={isExpanded} unmountAfterClose>
                      <div className="mt-3 space-y-3 border-t border-white/[0.06] pt-3 text-xs">
                        <p className="text-[#EAD7B7]">
                          <span className="font-semibold">Why selected: </span>
                          {getExerciseSelectionRationale(
                            ex,
                            profile,
                            transformationDna ?? null,
                            safetyScreening,
                          )}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <p>
                            <span className="font-semibold text-[#FAF8F5]">Form Cue: </span>
                            <span className="text-[#D1D5DB]">
                              {guide.breathingTechnique ||
                                BREATHING_BY_CATEGORY[ex.category ?? 'upper_body'] ||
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
                          restLabel={ex.rest}
                          compact
                          mastery={evaluateExerciseMastery(
                            ex.name,
                            exerciseMastery,
                            recentLogs,
                            personalRecords,
                            formSessions,
                          )}
                          onStudySignal={onExerciseStudySignal}
                        />
                      </div>
                    </AnimatedCollapse>
                  </div>
                );
              })}
            </div>
          </AnimatedCollapse>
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
      <AchievementCelebration achievement={activeAchievement} />
    </div>
  );
};
