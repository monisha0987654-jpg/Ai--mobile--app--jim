import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Box,
  CheckCircle2,
  Clock,
  Crown,
  Lock,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Video,
  X,
  Zap,
} from 'lucide-react';
import type {
  CoachMemory,
  FitnessLevel,
  Profile,
  RecoveryCheckin,
  Workout,
  WorkoutLog,
} from '@/types/database';
import type {
  SafetyScreeningEvaluation,
  SafetyScreeningProfile,
} from '@/types/safety';
import { validateAndRemediateWorkoutPlan } from '@/lib/validation-engine';
import {
  computeRecoveryScore,
  formatDuration,
  generateSmartWorkout,
  getLevelCalibrationMeta,
  pickRescueWorkout,
  scoreWorkoutForProfile,
  type SmartWorkoutFocus,
  type SmartWorkoutResult,
} from '@/lib/workout-utils';
import {
  ALL_LIBRARY_CATEGORIES,
  EXERCISE_DATABASE,
  findExerciseSpec,
  resolveExerciseVideo,
  type ExerciseSpec,
  type ExerciseVideoAdminRecord,
} from '@/lib/exercise-database';
import strengthAthleteImg from '@/assets/images/workout_strength_athlete_1795366133725.jpg';
import luxuryGymStudioImg from '@/assets/images/beyond_sculpture_workout_1795865038908.jpg';
import dumbbellStudioImg from '@/assets/images/workout_dumbbell_studio_1795368704047.jpg';
import cardioRunnerImg from '@/assets/images/workout_cardio_runner_1795368704093.jpg';
import recoveryStudioImg from '@/assets/images/recovery_mobility_studio_1795366132880.jpg';
import { MediaFrame } from '@/components/MediaFrame';
import { DepthCard, DepthRing3D } from '@/components/Phoenix3D';
import {
  AchievementCelebration,
  AnimatedCollapse,
  TactileButton,
  type UnlockedAchievement,
} from '@/components/MotionPrimitives';
import { WorkoutPlayerModal } from '@/components/WorkoutPlayerModal';
import { ExerciseDemoPlayer } from '@/components/ExerciseDemoPlayer';
import { ExerciseAlignmentCues } from '@/components/ExerciseAlignmentCues';
import { MedicalDisclaimerBanner } from '@/components/MedicalDisclaimerBanner';
import { useLiveVideoVerification } from '@/lib/video-verification';
import { useVoiceCoach, type VoiceCoachLanguage } from '@/lib/voice-coach';
import { VoiceCoachControl } from '@/components/VoiceCoachControl';
import {
  evaluateExerciseMastery,
  summarizeLibraryMastery,
  type ExerciseMasteryRecord,
  type ExerciseStudySignal,
} from '@/lib/exercise-mastery';
import {
  getExerciseSelectionRationale,
  type TransformationDnaProfile,
} from '@/lib/transformation-dna';
import type { FormAnalysisRecord, PersonalRecord } from '@/lib/storage';

interface WorkoutsViewProps {
  profile: Profile;
  workouts: Workout[];
  savedWorkoutPlans?: Workout[];
  todaysAdaptedWorkout?: Workout | null;
  workoutLogs: WorkoutLog[];
  latestRecovery?: RecoveryCheckin | null;
  memories?: CoachMemory[];
  isProUnlocked: boolean;
  videoAdminRecords?: Record<string, ExerciseVideoAdminRecord>;
  safetyScreening?: SafetyScreeningProfile;
  safetyEvaluation?: SafetyScreeningEvaluation;
  transformationDna?: TransformationDnaProfile;
  exerciseMastery?: Record<string, ExerciseMasteryRecord>;
  personalRecords?: PersonalRecord[];
  formSessions?: FormAnalysisRecord[];
  onExerciseStudySignal?: (exerciseName: string, signal: ExerciseStudySignal) => void;
  onOpenSafetyScreening?: () => void;
  onOpenLegalTrust?: () => void;
  onUpdateVideoAdminRecord?: (exerciseName: string, next: ExerciseVideoAdminRecord) => void;
  onChangeFitnessLevel?: (level: FitnessLevel) => void;
  onSaveWorkoutPlan?: (workout: Workout) => void;
  onDeleteWorkoutPlan?: (planId: string) => void;
  onOpenPaywall: (reason: string) => void;
  onJumpToArchitect?: () => void;
  onJumpToCelebrity?: () => void;
  onLogWorkout: (
    workout: Workout,
    completedExercises: string[],
    feedback: string,
    notes: string,
  ) => void;
}

type PlanCategory =
  | 'all'
  | 'strength'
  | 'cardio'
  | 'beginner'
  | 'advanced'
  | 'rescue';

const PLAN_CATEGORIES: { key: PlanCategory; label: string }[] = [
  { key: 'all', label: 'All Programs' },
  { key: 'strength', label: 'Strength & Weights' },
  { key: 'cardio', label: 'Cardio & HIIT' },
  { key: 'beginner', label: 'Beginner' },
  { key: 'advanced', label: 'Intermediate & Pro' },
  { key: 'rescue', label: 'Rescue Express' },
];

function getWorkoutCoverImage(workout: Workout): string {
  switch (workout.type) {
    case 'hiit':
    case 'conditioning':
      return cardioRunnerImg;
    case 'hypertrophy':
      return dumbbellStudioImg;
    case 'mobility':
      return recoveryStudioImg;
    default:
      return strengthAthleteImg;
  }
}

export const WorkoutsView: React.FC<WorkoutsViewProps> = ({
  profile,
  workouts,
  savedWorkoutPlans = [],
  todaysAdaptedWorkout = null,
  workoutLogs,
  latestRecovery = null,
  memories = [],
  isProUnlocked,
  videoAdminRecords = {},
  safetyScreening,
  safetyEvaluation,
  transformationDna,
  exerciseMastery = {},
  personalRecords = [],
  formSessions = [],
  onExerciseStudySignal,
  onOpenSafetyScreening,
  onOpenLegalTrust,
  onUpdateVideoAdminRecord,
  onChangeFitnessLevel,
  onSaveWorkoutPlan,
  onDeleteWorkoutPlan,
  onOpenPaywall,
  onJumpToArchitect,
  onJumpToCelebrity,
  onLogWorkout,
}) => {
  const { liveClipStatuses } = useLiveVideoVerification();
  const voiceCoach = useVoiceCoach();
  const [savedPlanNotice, setSavedPlanNotice] = useState(false);
  const [subTab, setSubTab] = useState<'plans' | 'library'>('plans');
  const [planFilter, setPlanFilter] = useState<PlanCategory>('all');
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [exerciseCat, setExerciseCat] = useState<string>('All');
  const [selectedExercise, setSelectedExercise] = useState<ExerciseSpec | null>(
    EXERCISE_DATABASE[0] ?? null,
  );
  const [detailWorkout, setDetailWorkout] = useState<Workout | null>(null);
  const [detailClosing, setDetailClosing] = useState(false);
  const closeDetailModal = () => {
    setDetailClosing(true);
    window.setTimeout(() => {
      setDetailWorkout(null);
      setDetailClosing(false);
    }, 185);
  };
  const [planDemoExercise, setPlanDemoExercise] = useState<{
    name: string;
    sets: number;
    reps: string;
    rest: string;
  } | null>(null);
  const [activeWorkout, setActiveWorkout] = useState<Workout | null>(null);
  const [achievementToast, setAchievementToast] = useState<UnlockedAchievement | null>(null);
  const [showRescue, setShowRescue] = useState(false);

  useEffect(() => {
    if (!achievementToast) return;
    const t = window.setTimeout(() => setAchievementToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [achievementToast]);
  const [rescueDuration, setRescueDuration] = useState(20);
  const [rescueNoEquip, setRescueNoEquip] = useState(true);
  const [rescueLowEnergy, setRescueLowEnergy] = useState(false);

  // Smart Workout Generator state
  const [showSmartGenerator, setShowSmartGenerator] = useState(false);
  const [genFocus, setGenFocus] = useState<SmartWorkoutFocus>(
    profile.goal === 'fat_loss'
      ? 'fat_loss'
      : profile.goal === 'muscle_gain'
      ? 'hypertrophy'
      : profile.goal === 'strength'
      ? 'strength'
      : 'full_body',
  );
  const [genLevel, setGenLevel] = useState<FitnessLevel>(
    (profile.fitness_level as FitnessLevel) || 'intermediate',
  );
  const [genDuration, setGenDuration] = useState<number>(profile.workout_duration_min || 40);
  const [genDaysPerWeek, setGenDaysPerWeek] = useState<number>(
    profile.training_days_per_week || 4,
  );
  const [genEquipment, setGenEquipment] = useState<string[]>(
    profile.available_equipment?.length ? profile.available_equipment : ['bodyweight'],
  );
  const [generatedResult, setGeneratedResult] = useState<SmartWorkoutResult | null>(null);

  const dislikedExercises = useMemo(
    () =>
      (memories.find(m => m.memory_key === 'disliked_exercises')?.memory_value as string[] | undefined) ??
      [],
    [memories],
  );

  const levelMeta = useMemo(
    () => getLevelCalibrationMeta(profile.fitness_level),
    [profile.fitness_level],
  );

  const libraryMastery = useMemo(
    () =>
      summarizeLibraryMastery(
        exerciseMastery,
        workoutLogs,
        personalRecords,
        formSessions,
      ),
    [exerciseMastery, workoutLogs, personalRecords, formSessions],
  );

  const toggleGenEquipment = (eq: string) => {
    setGenEquipment(prev =>
      prev.includes(eq) ? prev.filter(item => item !== eq) : [...prev, eq],
    );
  };

  const handleRunSmartGenerator = () => {
    const res = generateSmartWorkout(
      {
        focus: genFocus,
        level: genLevel,
        durationMin: genDuration,
        equipment: genEquipment.length > 0 ? genEquipment : ['bodyweight'],
        daysPerWeek: genDaysPerWeek,
      },
      profile,
      workoutLogs,
      latestRecovery,
      dislikedExercises,
      safetyScreening ?? null,
    );
    setGeneratedResult(res);
  };

  const validateWorkoutForUser = (w: Workout): Workout =>
    validateAndRemediateWorkoutPlan({
      workout: w,
      profile,
      recentLogs: workoutLogs,
      recovery: latestRecovery,
      safetyScreening: safetyScreening ?? null,
    }).workout;

  const rescueCandidate = showRescue
    ? pickRescueWorkout(
        workouts,
        rescueDuration,
        rescueNoEquip,
        rescueLowEnergy,
        profile,
        safetyScreening ?? null,
      )
    : null;

  const rankedWorkouts = useMemo(() => {
    return workouts
      .filter(w => {
        switch (planFilter) {
          case 'strength':
            return w.type === 'strength' || w.type === 'hypertrophy';
          case 'cardio':
            return w.type === 'hiit' || w.type === 'conditioning';
          case 'beginner':
            return w.difficulty === 'beginner';
          case 'advanced':
            return w.difficulty === 'intermediate' || w.difficulty === 'advanced';
          case 'rescue':
            return w.is_rescue;
          default:
            return true;
        }
      })
      .map(w => ({ workout: w, matchScore: scoreWorkoutForProfile(w, profile) }))
      .sort((a, b) => b.matchScore - a.matchScore);
  }, [workouts, planFilter, profile]);

  const filteredExercises = useMemo(() => {
    const term = exerciseSearch.trim().toLowerCase();
    return EXERCISE_DATABASE.filter(ex => {
      const catMatch =
        exerciseCat === 'All' ||
        ex.muscleTags.some(t => t.toLowerCase() === exerciseCat.toLowerCase()) ||
        ex.equipmentTags.some(t => t.toLowerCase() === exerciseCat.toLowerCase());
      const textMatch =
        !term ||
        ex.name.toLowerCase().includes(term) ||
        ex.primaryMuscles.join(' ').toLowerCase().includes(term) ||
        ex.requiredEquipment.toLowerCase().includes(term);
      return catMatch && textMatch;
    });
  }, [exerciseSearch, exerciseCat]);

  const handleOpenLibraryTab = () => {
    if (!isProUnlocked) {
      onOpenPaywall(
        `The full ${EXERCISE_DATABASE.length}-movement AI Exercise Video & 3D Library requires a server-verified Pro subscription.`,
      );
      return;
    }
    setSubTab('library');
  };

  return (
    <div className="space-y-8">
      {/* Studio Editorial Hero */}
      <section className="phoenix-aura-hero phoenix-surface relative overflow-hidden rounded-3xl">
        <div
          aria-hidden="true"
          className="animate-studio-sweep pointer-events-none absolute -top-20 left-1/3 h-48 w-1/2 rounded-full bg-gradient-to-r from-transparent via-[#10B981]/18 to-transparent blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-60 w-60 rounded-full border border-[#10B981]/25 shadow-[0_0_48px_-12px_rgba(16,185,129,0.32)]"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 900 320"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
          fill="none"
        >
          <path
            d="M -20 260 C 210 180, 380 280, 620 120"
            stroke="rgba(203, 213, 225, 0.20)"
            strokeWidth="1.2"
          />
          <path
            d="M 40 295 C 260 220, 420 290, 660 155"
            stroke="rgba(52, 211, 153, 0.16)"
            strokeWidth="0.9"
          />
        </svg>
        <div className="relative z-10 grid items-stretch md:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D6B98C]">
                Private Training Atelier · {workouts.length} Programs · {EXERCISE_DATABASE.length} Movements
              </p>
              <h1 className="phoenix-metallic-text mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Workouts &amp; Form Studio
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#9CA3AF]">
                Structured strength, weight training, cardio conditioning, and mobility programs with biomechanical 3D &amp; video demonstrations tailored for your {profile.goal.replace('_', ' ')} goal at {profile.training_location}.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSubTab('plans')}
                className={`min-h-[44px] rounded-xl px-5 py-2 text-sm font-bold whitespace-nowrap transition ${
                  subTab === 'plans'
                    ? 'bg-gradient-to-r from-[#34D399] to-[#10B981] text-[#07080B] shadow-lg shadow-[#10B981]/20'
                    : 'border border-white/10 bg-[#0D0F14] text-[#9CA3AF] hover:text-white'
                }`}
              >
                Training Programs
              </button>
              <button
                type="button"
                onClick={handleOpenLibraryTab}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-bold whitespace-nowrap transition ${
                  subTab === 'library'
                    ? 'bg-gradient-to-r from-[#34D399] to-[#10B981] text-[#07080B] shadow-lg shadow-[#10B981]/20'
                    : 'border border-white/10 bg-[#0D0F14] text-[#9CA3AF] hover:text-white'
                }`}
              >
                {!isProUnlocked && <Lock className="h-3.5 w-3.5 text-[#D6B98C]" />}
                <span>Exercise Library ({EXERCISE_DATABASE.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSmartGenerator(v => !v);
                  if (!generatedResult) handleRunSmartGenerator();
                }}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold whitespace-nowrap transition ${
                  showSmartGenerator
                    ? 'border-[#10B981] bg-[#10B981]/20 text-white'
                    : 'border-[#10B981]/40 bg-[#10B981]/10 text-[#34D399] hover:bg-[#10B981]/20'
                }`}
              >
                <Sparkles className="h-4 w-4" />
                <span>Smart Generator</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRescue(r => !r)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold whitespace-nowrap transition ${
                  showRescue
                    ? 'border-[#D6B98C] bg-[#D6B98C]/15 text-[#EAD7B7]'
                    : 'border-white/10 bg-[#0D0F14] text-[#D1D5DB] hover:border-[#D6B98C]/50'
                }`}
              >
                <Zap className="h-4 w-4 text-[#D6B98C]" />
                <span>Rescue Mode</span>
              </button>
              {onJumpToArchitect && (
                <button
                  type="button"
                  onClick={onJumpToArchitect}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#34D399]/35 bg-[#34D399]/10 px-4 py-2 text-sm font-semibold text-[#6EE7B7] whitespace-nowrap transition hover:bg-[#34D399]/20"
                >
                  <Target className="h-4 w-4 text-[#34D399]" />
                  <span>Physique Architect</span>
                </button>
              )}
              {onJumpToCelebrity && (
                <button
                  type="button"
                  onClick={onJumpToCelebrity}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#0D0F14] px-4 py-2 text-sm font-semibold text-[#FAF8F5] whitespace-nowrap transition hover:border-[#D6B98C]/50 hover:text-[#EAD7B7]"
                >
                  <BookOpen className="h-4 w-4 text-[#D6B98C]" />
                  <span>Celebrity Library</span>
                </button>
              )}
            </div>
          </div>

          <MediaFrame
            src={luxuryGymStudioImg}
            alt="Sculptural graphite and chrome athletic forms surrounded by emerald volumetric architectural lighting"
            className="h-56 md:col-span-5 md:h-full"
          />
        </div>
      </section>

      <MedicalDisclaimerBanner
        context="workout"
        compact
        onOpenSafetyScreening={onOpenSafetyScreening}
        onOpenLegalTrust={onOpenLegalTrust}
      />

      {/* Voice Coach Toggle & Regional Language Selector on Workout Screen */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121216] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <VoiceCoachControl
            enabled={voiceCoach.enabled}
            language={voiceCoach.language}
            isEnglishFallback={voiceCoach.isEnglishFallback}
            speechSupported={voiceCoach.speechSupported}
            onToggle={next => {
              voiceCoach.setEnabled(next);
              if (next) {
                const targetName =
                  subTab === 'library' && selectedExercise
                    ? selectedExercise.name
                    : rankedWorkouts[0]?.workout.exercises[0]?.name;
                voiceCoach.speakStart(targetName, true);
              }
            }}
            onChangeLanguage={(nextLang: VoiceCoachLanguage) => {
              voiceCoach.setLanguage(nextLang);
            }}
          />
          <span className="text-xs text-white/70">
            Audio cues: <strong className="text-white">Start · Inhale · Exhale · Hold · 3, 2, 1, Next</strong>
          </span>
        </div>

        {voiceCoach.enabled && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => voiceCoach.speakBreathing('inhale', true)}
              className="min-h-[30px] rounded-lg border border-white/10 bg-[#09090b] px-2.5 text-[11px] font-semibold text-white/85 hover:border-[#10B981]/50"
            >
              Inhale
            </button>
            <button
              type="button"
              onClick={() => voiceCoach.speakBreathing('exhale', true)}
              className="min-h-[30px] rounded-lg border border-white/10 bg-[#09090b] px-2.5 text-[11px] font-semibold text-white/85 hover:border-[#10B981]/50"
            >
              Exhale
            </button>
            <button
              type="button"
              onClick={() => voiceCoach.speakFullCountdown(undefined, true)}
              className="min-h-[30px] rounded-lg border border-[#10B981]/35 bg-[#10B981]/12 px-2.5 text-[11px] font-semibold text-[#34D399] hover:bg-[#10B981]/20"
            >
              3, 2, 1, Next
            </button>
          </div>
        )}
      </div>

      {todaysAdaptedWorkout?.is_recovery_adapted && latestRecovery && (
        <section className="phoenix-surface flex flex-col justify-between gap-3 rounded-2xl border-[#10B981]/35 bg-[#10B981]/10 p-4 sm:flex-row sm:items-center sm:px-5">
          <div className="space-y-1 text-xs">
            <div className="font-bold text-[#34D399]">
              Recovery Readiness Auto-Adaptation ({latestRecovery.recovery_score || computeRecoveryScore(latestRecovery)}%)
            </div>
            <p className="text-[#CBD5E1]">
              {todaysAdaptedWorkout.recovery_adaptation_note ||
                "Readiness is below 50%. Today's scheduled workout is adapted into a Low-Impact Mobility & Light Blood-Flow session to prevent injury and burnout."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveWorkout(todaysAdaptedWorkout)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-4 text-xs font-bold text-[#07080B]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Start Mobility Session</span>
          </button>
        </section>
      )}

      {safetyEvaluation?.blocksUnrestrictedTraining && (
        <section className="phoenix-surface flex flex-col justify-between gap-3 rounded-2xl border-[#F87171]/40 bg-[#F87171]/10 p-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#F87171]" />
            <div className="text-xs text-[#FCA5A5]">
              <div className="font-bold text-[#FAF8F5]">
                Clinical Clearance Hold · Gentle Breath &amp; Mobility Only
              </div>
              <p className="mt-0.5 leading-relaxed">{safetyEvaluation.referralSummary}</p>
            </div>
          </div>
          {onOpenSafetyScreening && (
            <button
              type="button"
              onClick={onOpenSafetyScreening}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#F87171]/45 bg-[#0D0F14] px-3.5 text-xs font-semibold text-[#FAF8F5] hover:border-white/40"
            >
              <span>Review Screening</span>
            </button>
          )}
        </section>
      )}

      <AnimatedCollapse open={showSmartGenerator} unmountAfterClose>
        <section
          aria-label="Smart Workout Generator"
          className="phoenix-surface phoenix-card-interactive space-y-5 rounded-3xl border-[#10B981]/30 p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#34D399]">
                Adaptive Engine · Smart Workout Generator
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-[#FAF8F5]">
                Build an Adaptive Session Around Your Equipment &amp; Recovery
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowSmartGenerator(false)}
              aria-label="Close smart workout generator"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-white/5 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#9CA3AF]">
                Training Focus
              </label>
              <select
                value={genFocus}
                onChange={e => setGenFocus(e.target.value as SmartWorkoutFocus)}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0D0F14] px-3 text-sm text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              >
                <option value="full_body">Balanced Full Body</option>
                <option value="strength">Compound Strength</option>
                <option value="hypertrophy">Muscle Hypertrophy</option>
                <option value="glute_leg_development">Glute &amp; Leg Development</option>
                <option value="athletic_performance">Athletic Performance</option>
                <option value="fat_loss">Metabolic Fat Loss / HIIT</option>
                <option value="healthy_ageing">Healthy Ageing &amp; Longevity</option>
                <option value="mobility">Mobility &amp; Active Recovery</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#9CA3AF]">
                Experience Level
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['beginner', 'intermediate', 'advanced'] as const).map(lvl => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setGenLevel(lvl)}
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold capitalize transition ${
                      genLevel === lvl
                        ? 'border-[#10B981] bg-[#10B981]/20 text-white'
                        : 'border-white/10 bg-[#0D0F14] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {lvl.slice(0, 5)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#9CA3AF]">
                Time Budget
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[15, 25, 40, 60].map(mins => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setGenDuration(mins)}
                    className={`min-h-[44px] rounded-xl border font-mono-tabular text-xs font-bold transition ${
                      genDuration === mins
                        ? 'border-[#D6B98C] bg-[#D6B98C]/15 text-[#EAD7B7]'
                        : 'border-white/10 bg-[#0D0F14] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#9CA3AF]">
                Weekly Frequency ({genDaysPerWeek} days/wk)
              </label>
              <input
                type="range"
                min={2}
                max={6}
                value={genDaysPerWeek}
                onChange={e => setGenDaysPerWeek(Number(e.target.value))}
                className="mt-3 w-full accent-[#10B981]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#9CA3AF]">Equipment:</span>
              {['bodyweight', 'dumbbells', 'barbell', 'bench', 'pullup_bar', 'kettlebell'].map(eq => {
                const active = genEquipment.includes(eq);
                return (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => toggleGenEquipment(eq)}
                    className={`min-h-[36px] rounded-xl border px-3 text-xs font-semibold capitalize transition ${
                      active
                        ? 'border-[#D6B98C] bg-[#D6B98C]/15 text-[#EAD7B7]'
                        : 'border-white/10 bg-[#0D0F14] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {eq.replace('_', ' ')}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleRunSmartGenerator}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 text-xs font-bold text-[#07080B] whitespace-nowrap shadow-lg shadow-[#10B981]/20"
            >
              <Sparkles className="h-4 w-4" />
              <span>Generate Adaptive Workout</span>
            </button>
          </div>

          {generatedResult && (
            <div className="phoenix-surface space-y-4 rounded-2xl p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-semibold text-[#34D399]">
                    {generatedResult.weeklySplitAdvice}
                  </p>
                  <h3 className="mt-1 text-lg font-extrabold text-[#FAF8F5]">
                    {generatedResult.workout.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                    {generatedResult.adaptationNotes.join(' ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onSaveWorkoutPlan && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveWorkoutPlan(generatedResult.workout);
                        setSavedPlanNotice(true);
                        window.setTimeout(() => setSavedPlanNotice(false), 2400);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0D0F14] px-4 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap hover:border-[#D6B98C]/50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" />
                      <span>{savedPlanNotice ? 'Saved to Cloud' : 'Save Plan'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveWorkout(generatedResult.workout)}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 text-xs font-bold text-[#07080B] whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Launch Generated Session</span>
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {generatedResult.workout.exercises.map((ex, idx) => (
                  <div
                    key={`${ex.name}-${idx}`}
                    className="phoenix-surface rounded-xl px-3.5 py-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#FAF8F5]">
                          <span className="font-mono-tabular mr-1.5 text-[#D6B98C]">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          {ex.name}
                        </div>
                        <div className="truncate text-[11px] text-[#9CA3AF]">
                          {(ex.muscle_groups ?? []).slice(0, 2).join(', ')}
                        </div>
                      </div>
                      <div className="font-mono-tabular shrink-0 text-right text-[11px] text-[#34D399]">
                        <div>
                          {ex.sets} × {ex.reps}
                        </div>
                        <div className="text-[#6B7280]">{ex.rest}</div>
                      </div>
                    </div>
                    <ExerciseAlignmentCues
                      exerciseName={ex.name}
                      category={ex.category}
                      variant="compact"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </AnimatedCollapse>

      <AnimatedCollapse open={showRescue} unmountAfterClose>
        <section className="phoenix-surface phoenix-card-interactive rounded-2xl border-[#D6B98C]/35 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D6B98C]">Rescue Mode</p>
              <h2 className="mt-1 text-xl font-bold text-[#FAF8F5]">
                Adapt today’s training to your time and energy
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowRescue(false)}
              aria-label="Close rescue mode"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-white/5 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-2 block text-xs font-medium text-[#9CA3AF]">Available Time</label>
              <div className="flex gap-2">
                {[10, 20, 30].map(mins => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setRescueDuration(mins)}
                    className={`min-h-[44px] flex-1 rounded-xl border font-mono-tabular text-sm font-semibold transition ${
                      rescueDuration === mins
                        ? 'border-[#D6B98C] bg-[#D6B98C]/15 text-[#EAD7B7]'
                        : 'border-white/10 bg-[#0D0F14] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setRescueNoEquip(prev => !prev)}
              className={`min-h-[68px] rounded-xl border px-4 py-3 text-left transition ${
                rescueNoEquip
                  ? 'border-[#10B981] bg-[#10B981]/12 text-white'
                  : 'border-white/10 bg-[#0D0F14] text-[#9CA3AF]'
              }`}
            >
              <div className="text-sm font-semibold">No Equipment</div>
              <div className="mt-0.5 text-xs text-[#9CA3AF]">
                {rescueNoEquip ? 'Bodyweight only' : 'Allow home gear'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRescueLowEnergy(prev => !prev)}
              className={`min-h-[68px] rounded-xl border px-4 py-3 text-left transition ${
                rescueLowEnergy
                  ? 'border-[#10B981] bg-[#10B981]/12 text-white'
                  : 'border-white/10 bg-[#0D0F14] text-[#9CA3AF]'
              }`}
            >
              <div className="text-sm font-semibold">Low Energy</div>
              <div className="mt-0.5 text-xs text-[#9CA3AF]">
                {rescueLowEnergy ? 'Gentle mobility focus' : 'Standard conditioning'}
              </div>
            </button>
          </div>

          {rescueCandidate && (
            <div className="mt-5 flex flex-col items-start justify-between gap-4 border-t border-white/[0.08] pt-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-medium text-[#D6B98C]">Recommended Rescue Session</p>
                <h3 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">{rescueCandidate.name}</h3>
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  {rescueCandidate.duration_min} min · {rescueCandidate.exercises.length} exercises ·{' '}
                  <span className="capitalize">{rescueCandidate.difficulty}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRescue(false);
                  setActiveWorkout(rescueCandidate);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 py-2.5 text-sm font-bold text-[#07080B] whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Rescue Session</span>
              </button>
            </div>
          )}
        </section>
      </AnimatedCollapse>

      {subTab === 'plans' && (
        <section key="plans" className="motion-screen-enter space-y-5">
          {/* Advanced Personalization Level Bar */}
          <div className="phoenix-surface flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#D6B98C]">
                Experience Adaptation · {levelMeta.label}
              </p>
              <p className="text-xs text-[#D1D5DB]">
                {levelMeta.volumeCue} · {levelMeta.restCue}
              </p>
            </div>

            {onChangeFitnessLevel && (
              <div className="flex shrink-0 rounded-xl border border-white/10 bg-[#07080B] p-1">
                {(['beginner', 'intermediate', 'advanced'] as const).map(lvl => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      onChangeFitnessLevel(lvl);
                      setGenLevel(lvl);
                    }}
                    className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold capitalize whitespace-nowrap transition ${
                      profile.fitness_level === lvl
                        ? 'bg-[#10B981] text-[#07080B]'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            )}
          </div>

          {transformationDna && (
            <div className="phoenix-surface grid gap-4 rounded-2xl p-4 sm:grid-cols-12 sm:p-5">
              <div className="space-y-1 sm:col-span-5">
                <p className="text-xs font-semibold text-[#34D399]">
                  {transformationDna.adaptivePhase} · {transformationDna.scheduleRebalance.strategyTitle}
                </p>
                <p className="text-xs leading-relaxed text-[#CBD5E1]">
                  {transformationDna.scheduleRebalance.strategyNote}
                </p>
                {transformationDna.wearableSignal.hasSyncedHr && (
                  <p className="font-mono-tabular text-[11px] text-[#EAD7B7]">
                    Resting HR: {transformationDna.wearableSignal.latestRestingHrBpm} bpm ({transformationDna.wearableSignal.statusLabel})
                  </p>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 sm:col-span-7">
                {transformationDna.muscleReadiness.map(item => (
                  <div
                    key={item.muscleGroup}
                    className={`rounded-xl border px-2.5 py-2 text-[11px] ${
                      item.status === 'ready'
                        ? 'border-[#34D399]/25 bg-[#34D399]/10 text-[#A7F3D0]'
                        : item.status === 'recovering_48h'
                        ? 'border-[#D6B98C]/30 bg-[#D6B98C]/10 text-[#EAD7B7]'
                        : 'border-[#F87171]/35 bg-[#F87171]/10 text-[#FCA5A5]'
                    }`}
                  >
                    <div className="truncate font-semibold text-[#FAF8F5]">{item.muscleGroup}</div>
                    <div className="font-mono-tabular truncate text-[10px]">{item.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#FAF8F5]">Personalized Programs</h2>
              {!isProUnlocked ? (
                <p className="mt-0.5 text-xs text-[#D6B98C]">
                  Free Tier: Workout of the Day unlocked · Upgrade to Pro for full weekly programs
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  Tap any program card to inspect sets, muscles &amp; equipment before starting
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {PLAN_CATEGORIES.map(f => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setPlanFilter(f.key)}
                  className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition ${
                    planFilter === f.key
                      ? 'border border-[#D6B98C]/60 bg-[#D6B98C] text-[#07080B] shadow-lg shadow-black/25'
                      : 'phoenix-surface text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {savedWorkoutPlans.length > 0 && (
            <div className="phoenix-surface space-y-3 rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#34D399]">Saved Cloud Plans</p>
                  <h3 className="text-base font-bold text-[#FAF8F5]">Your Saved Adaptive Routines</h3>
                </div>
                <span className="font-mono-tabular text-xs text-[#9CA3AF]">
                  {savedWorkoutPlans.length} saved
                </span>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {savedWorkoutPlans.map(plan => (
                  <div
                    key={plan.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#07080B]/75 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#FAF8F5]">{plan.name}</div>
                      <div className="font-mono-tabular mt-0.5 text-[11px] text-[#9CA3AF]">
                        {plan.duration_min}m · {plan.exercises.length} exercises · {plan.difficulty}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveWorkout(validateWorkoutForUser(plan))}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#10B981] px-3 font-bold text-[#07080B]"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>Start</span>
                      </button>
                      {onDeleteWorkoutPlan && (
                        <button
                          type="button"
                          onClick={() => onDeleteWorkoutPlan(plan.id)}
                          aria-label={`Remove saved plan ${plan.name}`}
                          className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-white/10 text-[#9CA3AF] hover:text-[#F87171]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="phoenix-perspective grid gap-5 md:grid-cols-2">
            {rankedWorkouts.map(({ workout, matchScore }, index) => {
              const isLocked = !isProUnlocked && index > 0;
              const coverImg = getWorkoutCoverImage(workout);
              const musclePreview = Array.from(
                new Set(workout.exercises.flatMap(e => e.muscle_groups ?? [])),
              )
                .slice(0, 3)
                .join(' · ');

              return (
                <DepthCard
                  key={workout.id}
                  intensity={4.8}
                  style={{ '--stagger': Math.min(index, 7) } as React.CSSProperties}
                  className="motion-card-enter phoenix-tilt-card group flex flex-col justify-between overflow-hidden rounded-2xl"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isLocked) {
                        onOpenPaywall(
                          'Free Tier includes 1 basic daily workout. Unlock Pro for full weekly custom workout plans.',
                        );
                      } else {
                        setDetailWorkout(validateWorkoutForUser(workout));
                      }
                    }}
                    className="text-left"
                  >
                    <div className="relative h-48 w-full">
                      <MediaFrame
                        src={coverImg}
                        alt={workout.name}
                        className="h-full w-full"
                        imgClassName="transition duration-500 group-hover:scale-[1.03]"
                        scrim
                      />
                      <div className="absolute bottom-3 left-5 right-5 z-10 flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold capitalize text-[#EAD7B7]">
                          {workout.type} · {workout.difficulty} · {workout.location}
                        </span>
                        <DepthRing3D
                          pct={matchScore}
                          size={44}
                          strokeWidth={4}
                          accent="emerald"
                          valueText={`${matchScore}%`}
                        />
                      </div>
                    </div>

                    <div className="p-5 pb-3">
                      <h3 className="text-lg font-bold text-[#FAF8F5]">{workout.name}</h3>
                      {workout.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">
                          {workout.description}
                        </p>
                      )}
                      <p className="font-mono-tabular mt-3 text-xs text-[#9CA3AF]">
                        {formatDuration(workout.duration_min)} · {workout.exercises.length} exercises
                        {musclePreview ? ` · ${musclePreview}` : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-3.5">
                    <span className="truncate text-xs text-[#6B7280]">
                      {workout.equipment.join(', ')}
                    </span>

                    <div className="flex shrink-0 items-center gap-2">
                      {!isLocked && (
                        <TactileButton
                          glow="subtle"
                          onClick={() => setDetailWorkout(validateWorkoutForUser(workout))}
                          className="min-h-[40px] rounded-xl border border-white/10 px-3.5 text-xs font-semibold text-[#D1D5DB] whitespace-nowrap hover:text-white"
                        >
                          Details
                        </TactileButton>
                      )}
                      <TactileButton
                        glow={isLocked ? 'subtle' : 'emerald'}
                        onClick={() => {
                          if (isLocked) {
                            onOpenPaywall(
                              'Free Tier includes 1 basic daily workout. Unlock Pro for full weekly custom workout plans.',
                            );
                          } else {
                            setActiveWorkout(validateWorkoutForUser(workout));
                          }
                        }}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition ${
                          isLocked
                            ? 'border border-[#D6B98C]/40 bg-[#D6B98C]/10 text-[#EAD7B7] hover:bg-[#D6B98C]/20'
                            : 'bg-gradient-to-r from-[#34D399] to-[#10B981] text-[#07080B] hover:brightness-105'
                        }`}
                      >
                        {isLocked ? (
                          <>
                            <Crown className="h-3.5 w-3.5" />
                            <span>Unlock Pro</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Start</span>
                          </>
                        )}
                      </TactileButton>
                    </div>
                  </div>
                </DepthCard>
              );
            })}
          </div>
        </section>
      )}

      {subTab === 'library' && (
        <section key="library" className="motion-screen-enter grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="relative">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#6B7280]" />
              <input
                type="text"
                value={exerciseSearch}
                onChange={e => setExerciseSearch(e.target.value)}
                placeholder={`Search ${EXERCISE_DATABASE.length} exercises, muscles, equipment...`}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0D0F14] py-2.5 pl-10 pr-4 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#D6B98C]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ALL_LIBRARY_CATEGORIES.map(categoryLabel => (
                <button
                  key={categoryLabel}
                  type="button"
                  onClick={() => setExerciseCat(categoryLabel)}
                  className={`min-h-[34px] rounded-xl px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                    exerciseCat === categoryLabel
                      ? 'bg-[#D6B98C] text-[#07080B]'
                      : 'phoenix-surface text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {categoryLabel}
                </button>
              ))}
            </div>

            <div className="phoenix-surface flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-[#D6B98C]">Library Mastery Progress</span>
              <span className="font-mono-tabular text-[#CBD5E1]">
                {libraryMastery.masteredCount} mastered · {libraryMastery.studiedOrAboveCount}/{libraryMastery.totalExercises} studied
              </span>
            </div>

            <div className="phoenix-surface max-h-[580px] divide-y divide-white/[0.06] overflow-y-auto rounded-2xl">
              {filteredExercises.map(ex => {
                const resolved = resolveExerciseVideo(
                  ex,
                  videoAdminRecords[ex.name],
                  'any',
                  null,
                  liveClipStatuses,
                );
                const selected = selectedExercise?.name === ex.name;
                const evalMastery = evaluateExerciseMastery(
                  ex.name,
                  exerciseMastery,
                  workoutLogs,
                  personalRecords,
                  formSessions,
                );
                const isTemporarilyUnverified =
                  resolved.realVideoCoverageStatus === 'temporarily_unverified';
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => setSelectedExercise(ex)}
                    className={`flex min-h-[64px] w-full items-center justify-between gap-2 px-4 py-3 text-left transition ${
                      selected ? 'bg-[#D6B98C]/12 text-white' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#FAF8F5]">{ex.name}</div>
                      <div className="truncate text-xs text-[#6B7280]">
                        {ex.primaryMuscles.join(' · ')} · {ex.requiredEquipment}
                        {evalMastery.tier > 0 ? ` · ${evalMastery.tierLabel}` : ''}
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold ${
                        resolved.hasPlayableVideo
                          ? 'border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]'
                          : isTemporarilyUnverified
                          ? 'border-[#FBBF24]/30 bg-[#FBBF24]/10 text-[#FBBF24]'
                          : 'border-[#D6B98C]/25 bg-[#0D0F14] text-[#EAD7B7]'
                      }`}
                    >
                      {resolved.hasPlayableVideo ? (
                        <>
                          <Video className="h-3 w-3 text-[#34D399]" />
                          <span>
                            Real Video ·{' '}
                            {resolved.availableGenders.length === 2
                              ? 'M/F'
                              : resolved.availableGenders[0] === 'female'
                              ? 'F'
                              : 'M'}
                          </span>
                        </>
                      ) : isTemporarilyUnverified ? (
                        <>
                          <Box className="h-3 w-3 text-[#FBBF24]" />
                          <span>Unverified · 3D Demo</span>
                        </>
                      ) : (
                        <>
                          <Box className="h-3 w-3 text-[#D6B98C]" />
                          <span>3D Guided Demo</span>
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
              {filteredExercises.length === 0 && (
                <div className="p-6 text-center text-xs text-[#9CA3AF]">
                  No exercises matched &ldquo;{exerciseSearch}&rdquo; in {exerciseCat}.
                </div>
              )}
            </div>
          </div>

          {selectedExercise && (
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#121216] p-4 sm:p-6 lg:col-span-7">
              <ExerciseDemoPlayer
                exerciseName={selectedExercise.name}
                adminRecord={videoAdminRecords[selectedExercise.name]}
                restLabel={selectedExercise.restPeriod}
                mastery={evaluateExerciseMastery(
                  selectedExercise.name,
                  exerciseMastery,
                  workoutLogs,
                  personalRecords,
                  formSessions,
                )}
                onStudySignal={onExerciseStudySignal}
                onReportBrokenVideo={(name, reason) => {
                  const prev = videoAdminRecords[name] ?? {};
                  const linkCheckStatus =
                    reason === 'timeout'
                      ? 'timeout'
                      : reason === 'unsupported_format'
                      ? 'unsupported_format'
                      : 'error';
                  onUpdateVideoAdminRecord?.(name, {
                    ...prev,
                    linkCheckStatus,
                    status:
                      linkCheckStatus === 'error' || linkCheckStatus === 'unsupported_format'
                        ? 'broken'
                        : prev.status ?? 'existing_video',
                    updatedAt: new Date().toISOString(),
                  });
                }}
              />

              <div className="mt-6 border-t border-white/[0.08] pt-5">
                <button
                  type="button"
                  onClick={() => {
                    const matchingWorkout =
                      workouts.find(w =>
                        w.exercises.some(e => findExerciseSpec(e.name)?.name === selectedExercise.name),
                      ) ?? workouts[0];
                    if (matchingWorkout) setActiveWorkout(validateWorkoutForUser(matchingWorkout));
                  }}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 py-2.5 text-sm font-bold text-[#07080B] shadow-lg shadow-[#10B981]/20"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Train in Guided Session</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Training History */}
      <section className="phoenix-surface rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D6B98C]">Training History</p>
            <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">Completed Sessions</h2>
          </div>
          <span className="font-mono-tabular text-xs text-[#9CA3AF]">
            {workoutLogs.length} session{workoutLogs.length === 1 ? '' : 's'} recorded
          </span>
        </div>

        {workoutLogs.length > 0 ? (
          <div className="mt-4 divide-y divide-white/[0.06]">
            {workoutLogs.slice(0, 6).map(log => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-semibold text-[#FAF8F5]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
                    <span className="truncate">{log.workout_name ?? 'Workout Session'}</span>
                  </div>
                  <div className="font-mono-tabular mt-1 pl-6 text-[#6B7280]">
                    {new Date(log.completed_at).toLocaleDateString()} · {log.duration_min ?? 30} min ·{' '}
                    {log.completion_pct ?? 100}% completed
                  </div>
                </div>
                <span className="font-semibold capitalize text-[#D6B98C]">
                  {log.difficulty_feedback?.replace('_', ' ') ?? 'Completed'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-xs text-[#9CA3AF]">
            No completed workouts recorded yet. Start any routine above to begin your training log.
          </p>
        )}
      </section>

      {/* Workout Detail Modal */}
      {detailWorkout && (
        <div
          className={`fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:p-6 ${
            detailClosing ? 'motion-modal-backdrop-exit' : 'motion-modal-backdrop'
          }`}
        >
          <div
            className={`phoenix-surface phoenix-card-interactive max-h-[94dvh] w-full max-w-2xl overflow-y-auto rounded-3xl ${
              detailClosing ? 'motion-modal-panel-exit' : 'motion-modal-panel'
            }`}
          >
            <div className="relative h-60 w-full">
              <MediaFrame
                src={getWorkoutCoverImage(detailWorkout)}
                alt={detailWorkout.name}
                className="h-full w-full"
                scrim
              />
              <button
                type="button"
                onClick={closeDetailModal}
                aria-label="Close workout details"
                className="motion-btn-tactile absolute right-4 top-4 z-20 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#07080B]/85 text-white backdrop-blur-md hover:bg-[#07080B]"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="absolute bottom-5 left-6 right-6 z-10">
                <p className="flex items-center gap-2 text-xs font-semibold capitalize text-[#EAD7B7]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{formatDuration(detailWorkout.duration_min)}</span>
                  <span>·</span>
                  <span>{detailWorkout.difficulty}</span>
                  <span>·</span>
                  <span>{detailWorkout.location}</span>
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-[#FAF8F5]">
                  {detailWorkout.name}
                </h2>
              </div>
            </div>

            <div className="space-y-6 p-6">
              {detailWorkout.description && (
                <p className="text-sm leading-relaxed text-[#D1D5DB]">
                  {detailWorkout.description}
                </p>
              )}

              <div className="phoenix-surface divide-y divide-white/[0.06] rounded-2xl">
                {detailWorkout.exercises.map((ex, i) => (
                  <div key={`${ex.name}-${i}`} className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#FAF8F5]">
                          <span className="font-mono-tabular mr-2 text-xs text-[#D6B98C]">
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          {ex.name}
                        </div>
                        <div className="mt-0.5 text-xs text-[#9CA3AF]">
                          {(ex.muscle_groups ?? []).join(', ') || ex.category}
                        </div>
                        <div className="mt-1 text-[11px] text-[#EAD7B7]">
                          {getExerciseSelectionRationale(
                            ex,
                            profile,
                            transformationDna ?? null,
                            safetyScreening,
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <div className="font-mono-tabular text-right text-xs text-[#D1D5DB]">
                          <div>
                            {ex.sets} sets × {ex.reps}
                          </div>
                          <div className="text-[#6B7280]">Rest {ex.rest}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPlanDemoExercise({
                              name: ex.name,
                              sets: ex.sets,
                              reps: ex.reps,
                              rest: ex.rest,
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#0D0F14] px-3 text-xs font-semibold text-[#FAF8F5] hover:border-[#34D399]/60 hover:text-[#34D399]"
                        >
                          <Video className="h-3.5 w-3.5 text-[#34D399]" />
                          <span>Demo</span>
                        </button>
                      </div>
                    </div>
                    <ExerciseAlignmentCues
                      exerciseName={ex.name}
                      category={ex.category}
                      variant="compact"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  const chosen = validateWorkoutForUser(detailWorkout);
                  setDetailWorkout(null);
                  setActiveWorkout(chosen);
                }}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-6 py-3 text-sm font-bold text-[#07080B] shadow-lg shadow-[#10B981]/25 transition hover:brightness-105"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Exercise Session</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {planDemoExercise && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${planDemoExercise.name} form demonstration`}
          className="motion-modal-backdrop fixed inset-0 z-[80] flex items-center justify-center bg-[#07080B]/92 p-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-6"
        >
          <div className="motion-modal-panel max-h-[94dvh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-white/10 bg-[#121216] p-4 pb-6 sm:p-7">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-xs font-semibold text-[#10B981]">Workout Form Demonstration</p>
                <h2 className="text-lg font-bold text-white">{planDemoExercise.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setPlanDemoExercise(null)}
                aria-label="Close form demonstration"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ExerciseDemoPlayer
              exerciseName={planDemoExercise.name}
              adminRecord={videoAdminRecords[planDemoExercise.name]}
              setsLabel={`${planDemoExercise.sets} sets`}
              repsLabel={planDemoExercise.reps}
              restLabel={planDemoExercise.rest}
              hideHeader
              mastery={evaluateExerciseMastery(
                planDemoExercise.name,
                exerciseMastery,
                workoutLogs,
                personalRecords,
                formSessions,
              )}
              onStudySignal={onExerciseStudySignal}
              onReportBrokenVideo={(name, reason) => {
                const prev = videoAdminRecords[name] ?? {};
                const linkCheckStatus =
                  reason === 'timeout'
                    ? 'timeout'
                    : reason === 'unsupported_format'
                    ? 'unsupported_format'
                    : 'error';
                onUpdateVideoAdminRecord?.(name, {
                  ...prev,
                  linkCheckStatus,
                  status:
                    linkCheckStatus === 'error' || linkCheckStatus === 'unsupported_format'
                      ? 'broken'
                      : prev.status ?? 'existing_video',
                  updatedAt: new Date().toISOString(),
                });
              }}
            />
          </div>
        </div>
      )}

      {activeWorkout && (
        <WorkoutPlayerModal
          workout={activeWorkout}
          videoAdminRecords={videoAdminRecords}
          onClose={() => setActiveWorkout(null)}
          onComplete={(workout, completedExercises, feedback, notes) => {
            onLogWorkout(workout, completedExercises, feedback, notes);
            setActiveWorkout(null);
            setAchievementToast({
              id: `workout-complete-${Date.now()}`,
              title: `${workout.name} Logged`,
              subtitle: `${completedExercises.length} exercise${completedExercises.length === 1 ? '' : 's'} completed`,
            });
          }}
        />
      )}

      <AchievementCelebration achievement={achievementToast} />
    </div>
  );
};
