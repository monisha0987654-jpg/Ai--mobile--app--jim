import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  Calendar,
  Camera,
  CheckCircle2,
  Cpu,
  Dumbbell,
  Flame,
  HeartPulse,
  Info,
  Loader2,
  Lock,
  MessageSquare,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Utensils,
} from 'lucide-react';
import type {
  CoachMemory,
  DietaryPreference,
  FitnessLevel,
  NutritionLog,
  Profile,
  ProgressEntry,
  RecoveryCheckin,
  TrainingLocation,
  Workout,
  WorkoutLog,
} from '@/types/database';
import type {
  SafetyScreeningEvaluation,
  SafetyScreeningProfile,
} from '@/types/safety';
import type {
  AnatomicalMuscleId,
  BodyAreaKey,
  InjuryFlagKey,
  PhysiqueAdaptationEntry,
  PhysiqueAiSynthesis,
  PhysiqueGoalConfig,
  StoredPhysiqueBlueprint,
} from '@/types/physique';
import {
  ANATOMICAL_MUSCLE_LABELS,
  blueprintDayToWorkout,
  BODY_AREA_OPTIONS,
  buildDefaultPhysiqueConfig,
  DESIRED_PHYSIQUE_OPTIONS,
  generatePhysiqueBlueprint,
  getExercisesForAnatomicalMuscle,
  INJURY_FLAG_OPTIONS,
  isExerciseAvailableForConfig,
  isExerciseJointSafe,
} from '@/lib/physique-architect';
import { ExerciseAlignmentCues } from '@/components/ExerciseAlignmentCues';
import { EXERCISE_BY_NAME, type ExerciseVideoAdminRecord } from '@/lib/exercise-database';
import type { PersonalRecord, ProgressPhoto, WeeklyAiReport } from '@/lib/storage';
import { authenticatedFetch } from '@/lib/firebase';
import { MuscleMap3D } from '@/components/MuscleMap3D';
import { ExerciseDemoPlayer } from '@/components/ExerciseDemoPlayer';
import { WorkoutPlayerModal } from '@/components/WorkoutPlayerModal';
import { MedicalDisclaimerBanner } from '@/components/MedicalDisclaimerBanner';
import type { TabKey } from '@/App';

interface PhysiqueArchitectViewProps {
  profile: Profile;
  workoutLogs: WorkoutLog[];
  recoveryHistory: RecoveryCheckin[];
  progressEntries: ProgressEntry[];
  progressPhotos: ProgressPhoto[];
  personalRecords: PersonalRecord[];
  latestWeeklyReport: WeeklyAiReport | null;
  nutritionLog: NutritionLog;
  memories: CoachMemory[];
  videoAdminRecords?: Record<string, ExerciseVideoAdminRecord>;
  storedBlueprint?: StoredPhysiqueBlueprint | null;
  safetyScreening?: SafetyScreeningProfile;
  safetyEvaluation?: SafetyScreeningEvaluation;
  isProUnlocked?: boolean;
  onOpenPaywall?: (reason: string) => void;
  onOpenSafetyScreening?: () => void;
  onOpenLegalTrust?: () => void;
  onSaveBlueprint: (next: StoredPhysiqueBlueprint) => void;
  onSaveWorkoutPlan: (workout: Workout) => void;
  onLogWorkout: (
    workout: Workout,
    completedExercises: string[],
    feedback: string,
    notes: string,
  ) => void;
  onSyncNutritionTargets: (targets: {
    caloriesTarget: number;
    proteinTargetG: number;
    waterTargetMl: number;
  }) => void;
  onSaveProfileFromArchitect?: (patch: Partial<Profile>) => void;
  onNavigateTab: (tab: TabKey) => void;
  onOpenRecoveryModal: () => void;
}

type ArchitectWorkspaceSection = 'blueprint' | 'setup' | 'dashboard';

const EQUIPMENT_CATALOG = [
  { key: 'bodyweight', label: 'Bodyweight' },
  { key: 'dumbbells', label: 'Dumbbells' },
  { key: 'barbell', label: 'Barbell' },
  { key: 'bench', label: 'Weight Bench' },
  { key: 'pullup_bar', label: 'Pull-Up Bar' },
  { key: 'kettlebell', label: 'Kettlebell' },
  { key: 'machine', label: 'Gym Machines' },
  { key: 'band', label: 'Resistance Bands' },
  { key: 'mat', label: 'Exercise Mat' },
];

export const PhysiqueArchitectView: React.FC<PhysiqueArchitectViewProps> = ({
  profile,
  workoutLogs,
  recoveryHistory,
  progressEntries,
  progressPhotos,
  personalRecords,
  latestWeeklyReport,
  nutritionLog,
  videoAdminRecords = {},
  storedBlueprint,
  safetyScreening,
  safetyEvaluation,
  isProUnlocked = false,
  onOpenPaywall,
  onOpenSafetyScreening,
  onOpenLegalTrust,
  onSaveBlueprint,
  onSaveWorkoutPlan,
  onLogWorkout,
  onSyncNutritionTargets,
  onSaveProfileFromArchitect,
  onNavigateTab,
  onOpenRecoveryModal,
}) => {
  const [section, setSection] = useState<ArchitectWorkspaceSection>('blueprint');

  const initialConfig = useMemo<PhysiqueGoalConfig>(
    () => storedBlueprint?.config ?? buildDefaultPhysiqueConfig(profile, progressEntries),
    [storedBlueprint?.config, profile, progressEntries],
  );

  const [configDraft, setConfigDraft] = useState<PhysiqueGoalConfig>(initialConfig);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [selectedExerciseSlotId, setSelectedExerciseSlotId] = useState<string | null>(null);
  const [inspectedMuscle, setInspectedMuscle] = useState<AnatomicalMuscleId | null>(null);

  const [synthesizingAi, setSynthesizingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [liveWorkout, setLiveWorkout] = useState<Workout | null>(null);

  const exerciseSwaps = storedBlueprint?.exerciseSwaps ?? {};
  const adaptationHistory = storedBlueprint?.adaptationHistory ?? [];
  const aiSynthesis = storedBlueprint?.aiSynthesis ?? null;

  // Live deterministic + adaptive computation driven by real profile, logs, PRs, recovery, swaps
  const blueprint = useMemo(
    () =>
      generatePhysiqueBlueprint({
        profile,
        config: configDraft,
        workoutLogs,
        recoveryCheckins: recoveryHistory,
        progressEntries,
        personalRecords,
        exerciseSwaps,
        aiSynthesis,
        adaptationHistory,
        safetyScreening: safetyScreening ?? null,
      }),
    [
      profile,
      configDraft,
      workoutLogs,
      recoveryHistory,
      progressEntries,
      personalRecords,
      exerciseSwaps,
      aiSynthesis,
      adaptationHistory,
      safetyScreening,
    ],
  );

  const effectiveDayIdx = isProUnlocked ? selectedDayIdx : 0;
  const activeDay = blueprint.days[Math.min(effectiveDayIdx, Math.max(0, blueprint.days.length - 1))];
  const selectedExercise =
    activeDay?.exercises.find(ex => ex.id === selectedExerciseSlotId) ??
    activeDay?.exercises[0] ??
    null;

  const daysTwoToSeven = useMemo(() => {
    return [2, 3, 4, 5, 6, 7].map(dayNum => {
      const trainingDay = blueprint.days.find(d => d.dayNumber === dayNum);
      if (trainingDay) {
        return {
          dayNumber: dayNum,
          title: trainingDay.dayTitle,
          focus: trainingDay.focusLabel,
          minutes: trainingDay.estimatedMinutes,
          exercises: trainingDay.exercises.map(e => `${e.exerciseName} (${e.sets}×${e.reps})`),
          isRestDay: false,
        };
      }
      return {
        dayNumber: dayNum,
        title: `Day ${dayNum} · Active Recovery & Mobility`,
        focus: 'Parasympathetic recovery, light walking & joint decompression',
        minutes: 25,
        exercises: [
          '15–25 min brisk Zone 2 walk',
          'Thoracic Spine & Hip Flexor Mobility (2×8)',
          'Cat-Cow & Deep Nasal Breathing (5 min)',
        ],
        isRestDay: true,
      };
    });
  }, [blueprint.days]);

  const focusAnatomicalMuscles = useMemo<AnatomicalMuscleId[]>(() => {
    const out = new Set<AnatomicalMuscleId>();
    for (const area of configDraft.targetBodyAreas) {
      const opt = BODY_AREA_OPTIONS.find(o => o.key === area);
      opt?.muscles.forEach(m => out.add(m));
    }
    return Array.from(out);
  }, [configDraft.targetBodyAreas]);

  const muscleFilteredExercises = useMemo(() => {
    if (!inspectedMuscle) return [];
    return getExercisesForAnatomicalMuscle(inspectedMuscle).map(spec => ({
      spec,
      available: isExerciseAvailableForConfig(spec, configDraft),
      jointSafe: isExerciseJointSafe(
        spec,
        configDraft.injuriesAndRestrictions,
        configDraft.customRestrictionNotes,
      ),
    }));
  }, [inspectedMuscle, configDraft]);

  const notify = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 4200);
  };

  const persistState = (
    nextConfig: PhysiqueGoalConfig,
    nextSwaps: Record<string, string> = exerciseSwaps,
    nextHistory: PhysiqueAdaptationEntry[] = adaptationHistory,
    nextSynthesis: PhysiqueAiSynthesis | null = aiSynthesis,
    nutritionSyncedAt: string | null = storedBlueprint?.nutritionSyncedAt ?? null,
  ) => {
    onSaveBlueprint({
      id: 'active',
      config: nextConfig,
      exerciseSwaps: nextSwaps,
      adaptationHistory: nextHistory.slice(0, 25),
      aiSynthesis: nextSynthesis,
      nutritionSyncedAt,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleApplySetup = (e: React.FormEvent) => {
    e.preventDefault();
    const safeAreas =
      configDraft.targetBodyAreas.length > 0 ? configDraft.targetBodyAreas : (['full_body'] as BodyAreaKey[]);
    const normalized: PhysiqueGoalConfig = {
      ...configDraft,
      targetBodyAreas: safeAreas,
    };
    setConfigDraft(normalized);
    const entry: PhysiqueAdaptationEntry = {
      id: `adp_${Date.now()}`,
      createdAt: new Date().toISOString(),
      trigger: 'manual',
      title: 'Goal & Injury Profile Recalibrated',
      summary: `${normalized.trainingDaysPerWeek}-day ${normalized.trainingLocation} split focused on ${safeAreas.join(', ')}.`,
      appliedAdjustment: `${normalized.injuriesAndRestrictions.length} injury filter(s) enforced.`,
    };
    persistState(normalized, {}, [entry, ...adaptationHistory], aiSynthesis);
    onSaveProfileFromArchitect?.({
      goal: normalized.primaryGoal,
      fitness_level: normalized.fitnessLevel,
      training_days_per_week: normalized.trainingDaysPerWeek,
      workout_duration_min: normalized.sessionDurationMin,
      training_location: normalized.trainingLocation,
      available_equipment: normalized.availableEquipment,
      dietary_preference: normalized.dietaryPreference,
    });
    setSelectedDayIdx(0);
    setSelectedExerciseSlotId(null);
    setSection('blueprint');
    notify('Physique Architect blueprint updated and saved to Cloud Firestore.');
  };

  const handleToggleArea = (area: BodyAreaKey) => {
    setConfigDraft(prev => {
      if (area === 'full_body') {
        return { ...prev, targetBodyAreas: ['full_body'] };
      }
      const withoutFull = prev.targetBodyAreas.filter(a => a !== 'full_body');
      const exists = withoutFull.includes(area);
      const next = exists ? withoutFull.filter(a => a !== area) : [...withoutFull, area];
      return {
        ...prev,
        targetBodyAreas: next.length > 0 ? next : ['full_body'],
      };
    });
  };

  const handleToggleEquipment = (eq: string) => {
    setConfigDraft(prev => {
      const exists = prev.availableEquipment.includes(eq);
      const next = exists
        ? prev.availableEquipment.filter(item => item !== eq)
        : [...prev.availableEquipment, eq];
      return {
        ...prev,
        availableEquipment: next.length > 0 ? next : ['bodyweight'],
      };
    });
  };

  const handleToggleInjury = (inj: InjuryFlagKey) => {
    setConfigDraft(prev => {
      const exists = prev.injuriesAndRestrictions.includes(inj);
      return {
        ...prev,
        injuriesAndRestrictions: exists
          ? prev.injuriesAndRestrictions.filter(i => i !== inj)
          : [...prev.injuriesAndRestrictions, inj],
      };
    });
  };

  const handleSwapExercise = (slotId: string, replacementName: string) => {
    if (!EXERCISE_BY_NAME[replacementName]) return;
    const nextSwaps = {
      ...exerciseSwaps,
      [slotId]: replacementName,
    };
    const entry: PhysiqueAdaptationEntry = {
      id: `adp_${Date.now()}`,
      createdAt: new Date().toISOString(),
      trigger: 'manual',
      title: `Exercise Swapped to ${replacementName}`,
      summary: `Replaced exercise slot ${slotId} with ${replacementName} matching biomechanics & joint constraints.`,
      appliedAdjustment: 'Updated prescription & 3D muscle activation map.',
    };
    persistState(configDraft, nextSwaps, [entry, ...adaptationHistory], aiSynthesis);
    notify(`Swapped slot to ${replacementName} and synced to cloud.`);
  };

  const handleRecordAdaptiveCheckpoint = () => {
    const snap = blueprint.adaptive;
    const entry: PhysiqueAdaptationEntry = {
      id: `adp_${Date.now()}`,
      createdAt: new Date().toISOString(),
      trigger:
        snap.statusLabel === 'Recovery Deload'
          ? 'recovery'
          : snap.statusLabel === 'Progressive Overload'
          ? 'performance'
          : 'consistency',
      title: `${snap.statusLabel} Applied`,
      summary: snap.rationale,
      appliedAdjustment: snap.recommendedAction,
    };
    persistState(configDraft, exerciseSwaps, [entry, ...adaptationHistory], aiSynthesis);
    notify(`Logged ${snap.statusLabel} adaptation checkpoint.`);
  };

  const handleSaveDayPlan = () => {
    if (!activeDay) return;
    const plan = blueprintDayToWorkout(activeDay, configDraft);
    onSaveWorkoutPlan(plan);
    notify(`Saved "${plan.name}" into your Workouts Library.`);
  };

  const handleSyncNutrition = () => {
    onSyncNutritionTargets({
      caloriesTarget: blueprint.nutrition.caloriesTarget,
      proteinTargetG: blueprint.nutrition.proteinTargetG,
      waterTargetMl: blueprint.nutrition.waterTargetMl,
    });
    const nowIso = new Date().toISOString();
    persistState(configDraft, exerciseSwaps, adaptationHistory, aiSynthesis, nowIso);
    notify(
      safetyEvaluation?.blocksCalorieDeficit
        ? `Deficit paused under safety guardrail — synced maintenance targets (${blueprint.nutrition.caloriesTarget} kcal · ${blueprint.nutrition.proteinTargetG}g P).`
        : `Synced ${blueprint.nutrition.caloriesTarget} kcal & ${blueprint.nutrition.proteinTargetG}g protein targets to Nutrition Tracker.`,
    );
  };

  const handleSynthesizeAi = async () => {
    setSynthesizingAi(true);
    setAiError(null);
    try {
      const res = await authenticatedFetch('/api/architect/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: configDraft,
          adaptiveStatus: blueprint.adaptive.statusLabel,
          readinessScore: blueprint.adaptive.readinessScore,
          consistencyPct7d: blueprint.adaptive.consistencyPct7d,
          selectedSplitSummary: blueprint.days.map(
            d => `${d.dayTitle}: ${d.exercises.map(ex => ex.exerciseName).join(', ')}`,
          ),
          nutrition: {
            caloriesTarget: blueprint.nutrition.caloriesTarget,
            proteinTargetG: blueprint.nutrition.proteinTargetG,
            carbsTargetG: blueprint.nutrition.carbsTargetG,
            fatTargetG: blueprint.nutrition.fatTargetG,
          },
        }),
      });
      const data = (await res.json()) as { synthesis?: PhysiqueAiSynthesis; error?: string };
      if (!res.ok || !data.synthesis) {
        throw new Error(data.error || 'Could not synthesize AI physique brief.');
      }
      persistState(configDraft, exerciseSwaps, adaptationHistory, data.synthesis);
      notify('Generated Gemini biomechanical strategy brief.');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI strategy service.');
    } finally {
      setSynthesizingAi(false);
    }
  };

  const startWeight = progressEntries[0]?.weight_kg ?? profile.weight_kg ?? 74;
  const currentWeight = progressEntries[progressEntries.length - 1]?.weight_kg ?? profile.weight_kg ?? 74;
  const weightDelta = Math.round((currentWeight - startWeight) * 10) / 10;

  return (
    <div className="space-y-6">
      {/* Top Hero Header & Section Switcher */}
      <section className="phoenix-surface rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D6B98C]">
              <Target className="h-4 w-4" />
              <span>AI Physique Architect · Biomechanical Transformation Engine</span>
            </div>
            <h1 className="phoenix-metallic-text font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {DESIRED_PHYSIQUE_OPTIONS.find(o => o.key === configDraft.desiredPhysique)?.label ??
                'Custom Physique Blueprint'}
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-[#94A3B8] sm:text-sm">
              Personalized exercise selection driven by joint biomechanics, recovery capacity, equipment access, and
              adaptive progression — synchronized live with Workouts, Nutrition, Progress, and Aria Coach.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'blueprint', label: '3D Muscle & Split', icon: <Cpu className="h-3.5 w-3.5" /> },
                { key: 'setup', label: 'Goal & Injury Setup', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
                { key: 'dashboard', label: 'Transformation Hub', icon: <TrendingUp className="h-3.5 w-3.5" /> },
              ] as { key: ArchitectWorkspaceSection; label: string; icon: React.ReactNode }[]
            ).map(tab => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSection(tab.key)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                  section === tab.key
                    ? 'border-[#D6B98C] bg-gradient-to-r from-[#D6B98C] to-[#C2A06C] text-[#07080B] shadow-lg shadow-[#D6B98C]/15'
                    : 'border-white/10 bg-[#0D0F14] text-[#94A3B8] hover:text-white'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Status / Sync Toast */}
        {statusNotice && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#34D399]/35 bg-[#34D399]/10 px-3.5 py-2.5 text-xs font-medium text-[#A7F3D0]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Adaptive Telemetry Strip */}
        <div className="mt-5 grid gap-3 border-t border-white/[0.08] pt-4 sm:grid-cols-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-3">
            <div className="text-[11px] font-medium text-[#94A3B8]">Adaptive Status</div>
            <div className="mt-0.5 text-sm font-bold text-[#FAF8F5]">{blueprint.adaptive.statusLabel}</div>
            <div className="mt-0.5 text-[11px] text-[#D6B98C]">{configDraft.trainingDaysPerWeek} days/wk · {configDraft.trainingLocation}</div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-3">
            <div className="text-[11px] font-medium text-[#94A3B8]">7-Day Consistency</div>
            <div className="font-mono-tabular mt-0.5 text-sm font-bold text-[#FAF8F5]">
              {blueprint.adaptive.consistencyPct7d}% ({blueprint.adaptive.sessionsCompleted7d} sessions)
            </div>
            <div className="mt-0.5 text-[11px] text-[#34D399]">
              Volume Δ: {blueprint.adaptive.volumeDeltaSets >= 0 ? `+${blueprint.adaptive.volumeDeltaSets}` : blueprint.adaptive.volumeDeltaSets} set/lift
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-3">
            <div className="text-[11px] font-medium text-[#94A3B8]">Recovery Readiness</div>
            <div className="font-mono-tabular mt-0.5 text-sm font-bold text-[#FAF8F5]">
              {blueprint.adaptive.readinessScore !== null ? `${blueprint.adaptive.readinessScore}%` : 'Not Checked'}
            </div>
            <button
              type="button"
              onClick={onOpenRecoveryModal}
              className="mt-0.5 text-[11px] font-semibold text-[#EAD7B7] hover:underline"
            >
              Update readiness →
            </button>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-3">
            <div className="text-[11px] font-medium text-[#94A3B8]">Fuel Connection</div>
            <div className="font-mono-tabular mt-0.5 text-sm font-bold text-[#FAF8F5]">
              {blueprint.nutrition.caloriesTarget} kcal · {blueprint.nutrition.proteinTargetG}g P
            </div>
            <button
              type="button"
              onClick={handleSyncNutrition}
              className="mt-0.5 text-[11px] font-semibold text-[#34D399] hover:underline"
            >
              {safetyEvaluation?.blocksCalorieDeficit ? 'Sync Safe Maintenance →' : 'Sync to Nutrition →'}
            </button>
          </div>
        </div>

        {/* Continuous Safety & Validation Governance Strip */}
        {(blueprint.validationReport || blueprint.nutritionValidation) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#07080B]/75 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-[#CBD5E1]">
              {blueprint.validationReport?.status === 'blocked_clinical_referral' ||
              safetyEvaluation?.blocksUnrestrictedTraining ? (
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#F87171]" />
              ) : (
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#34D399]" />
              )}
              <span>
                <strong className="text-[#FAF8F5]">
                  {blueprint.validationReport?.goalSpecLabel ?? 'Validated Split'}
                </strong>
                {blueprint.nutritionValidation && (
                  <>
                    {' '}
                    · EER {blueprint.nutritionValidation.eerRange.min}–
                    {blueprint.nutritionValidation.eerRange.max} kcal · Protein{' '}
                    {blueprint.nutritionValidation.proteinTargetRange.min}–
                    {blueprint.nutritionValidation.proteinTargetRange.max}g
                  </>
                )}{' '}
                ·{' '}
                {blueprint.validationReport?.remediationsApplied.length
                  ? `${blueprint.validationReport.remediationsApplied.length} safety adjustment(s) active`
                  : 'Volume, impact & ICMR-NIN bounds verified'}
              </span>
            </div>
            {onOpenSafetyScreening && (
              <button
                type="button"
                onClick={onOpenSafetyScreening}
                className="shrink-0 text-[11px] font-semibold text-[#D6B98C] hover:underline"
              >
                Review PAR-Q+
              </button>
            )}
          </div>
        )}
      </section>

      <MedicalDisclaimerBanner
        context="workout"
        compact
        onOpenSafetyScreening={onOpenSafetyScreening}
        onOpenLegalTrust={onOpenLegalTrust}
      />

      {/* SECTION 1: 3D MUSCLE MAP & PERSONALIZED WORKOUT BLUEPRINT */}
      {section === 'blueprint' && (
        <div className="space-y-6">
          {/* Adaptive Recommendation + Gemini AI Synthesis Row */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="phoenix-surface rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#34D399]">
                    <HeartPulse className="h-4 w-4" />
                    <span>Adaptive Engine Decision</span>
                  </div>
                  <h2 className="mt-1 text-base font-bold text-[#FAF8F5]">
                    {blueprint.adaptive.statusLabel}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleRecordAdaptiveCheckpoint}
                  className="min-h-[34px] rounded-lg border border-white/15 bg-[#0D0F14] px-3 text-[11px] font-semibold text-[#FAF8F5] whitespace-nowrap shrink-0 hover:border-[#34D399]/60"
                >
                  Log Adaptation
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                {blueprint.adaptive.rationale}
              </p>
              <p className="mt-2 text-xs font-medium text-[#EAD7B7]">
                Action: {blueprint.adaptive.recommendedAction}
              </p>
              {blueprint.balanceAssessment.injurySubstitutions.length > 0 && (
                <div className="mt-3 rounded-xl border border-[#D6B98C]/35 bg-[#D6B98C]/10 p-3 text-[11px] text-[#EAD7B7]">
                  <div className="font-bold">Active Injury & Restriction Safeguards:</div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {blueprint.balanceAssessment.injurySubstitutions.slice(0, 3).map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="phoenix-surface rounded-2xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D6B98C]">
                    <Sparkles className="h-4 w-4" />
                    <span>Gemini Biomechanics Strategist</span>
                  </div>
                  <h2 className="mt-1 text-base font-bold text-[#FAF8F5]">
                    {aiSynthesis ? 'Personalized Program Thesis' : 'Generate AI Strategy Brief'}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={synthesizingAi}
                    onClick={() => void handleSynthesizeAi()}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D6B98C]/40 bg-[#D6B98C]/15 px-3 text-[11px] font-semibold text-[#EAD7B7] whitespace-nowrap shrink-0 hover:bg-[#D6B98C]/25 disabled:opacity-50"
                  >
                    {synthesizingAi ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>{aiSynthesis ? 'Refresh AI Brief' : 'Synthesize Plan'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('coach')}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 px-3 text-[11px] font-semibold text-[#CBD5E1] whitespace-nowrap shrink-0 hover:text-white"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Ask Aria</span>
                  </button>
                </div>
              </div>

              {aiError && (
                <div className="mt-2 rounded-lg border border-[#F87171]/35 bg-[#F87171]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                  {aiError}
                </div>
              )}

              {aiSynthesis ? (
                <div className="mt-2.5 space-y-2 text-xs text-[#CBD5E1]">
                  <p className="leading-relaxed">{aiSynthesis.programThesis}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-white/[0.06] bg-[#0D0F14] p-2.5">
                      <span className="font-semibold text-[#D6B98C]">Mechanics: </span>
                      <span>{aiSynthesis.biomechanicalFocus}</span>
                    </div>
                    <div className="rounded-lg border border-white/[0.06] bg-[#0D0F14] p-2.5">
                      <span className="font-semibold text-[#34D399]">Nutrition Synergy: </span>
                      <span>{aiSynthesis.nutritionSynergyNote}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
                  Tap <strong>Synthesize Plan</strong> to generate a tailored biomechanical rationale, recovery safety
                  note, and nutrition timing brief calibrated to your active injuries and equipment.
                </p>
              )}
            </div>
          </div>

          {/* Multi-Day Split Strip & Action Controls */}
          <div className="phoenix-surface rounded-2xl p-4 sm:p-5">
            <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {blueprint.days.map((day, idx) => {
                  const lockedDay = !isProUnlocked && idx > 0;
                  return (
                    <button
                      key={day.dayNumber}
                      type="button"
                      onClick={() => {
                        if (lockedDay) {
                          onOpenPaywall?.(
                            'Day 1 is free. Unlock Days 2 to 7 of your custom Physique Architect split with Pro.',
                          );
                          return;
                        }
                        setSelectedDayIdx(idx);
                        setSelectedExerciseSlotId(null);
                      }}
                      className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-left text-xs font-semibold whitespace-nowrap transition ${
                        idx === effectiveDayIdx
                          ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                          : lockedDay
                          ? 'border-white/10 bg-[#09090b] text-white/55 hover:border-[#10B981]/40 hover:text-white'
                          : 'border-white/10 bg-[#0D0F14] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {lockedDay && <Lock className="h-3 w-3 text-[#10B981]" />}
                      <span>
                        Day {day.dayNumber} · {day.focusLabel.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeDay && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleSaveDayPlan}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0D0F14] px-3.5 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap hover:border-[#D6B98C]/60"
                  >
                    <BookmarkCheck className="h-3.5 w-3.5 text-[#D6B98C]" />
                    <span>Save Day Plan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLiveWorkout(blueprintDayToWorkout(activeDay, configDraft))}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-4 text-xs font-bold text-[#050608] whitespace-nowrap shadow-lg shadow-[#10B981]/20"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Start Day {activeDay.dayNumber} Workout</span>
                  </button>
                </div>
              )}
            </div>

            {activeDay && (
              <div className="mt-4 grid gap-6 lg:grid-cols-12">
                {/* Left Column: Selected Day Exercise Prescription Stack */}
                <div className="space-y-3 lg:col-span-5">
                  <div>
                    <h3 className="text-base font-bold text-[#FAF8F5]">{activeDay.dayTitle}</h3>
                    <p className="font-mono-tabular mt-0.5 text-xs text-[#94A3B8]">
                      {activeDay.focusLabel} · ~{activeDay.estimatedMinutes} min · {activeDay.exercises.length} movements
                    </p>
                    <p className="mt-1 text-[11px] text-[#34D399]">{activeDay.recoveryWindowNote}</p>
                  </div>

                  <div className="space-y-2">
                    {activeDay.exercises.map((ex, idx) => {
                      const active = selectedExercise?.id === ex.id;
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => {
                            setSelectedExerciseSlotId(ex.id);
                            setInspectedMuscle(null);
                          }}
                          className={`w-full rounded-xl border p-3.5 text-left transition ${
                            active
                              ? 'border-[#10B981]/70 bg-[#10B981]/12'
                              : 'border-white/[0.08] bg-[#0D0F14] hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono-tabular text-[11px] font-bold text-[#D6B98C]">
                                  0{idx + 1}
                                </span>
                                <span className="truncate text-sm font-bold text-[#FAF8F5]">
                                  {ex.exerciseName}
                                </span>
                              </div>
                              <div className="mt-1 text-[11px] text-[#94A3B8]">
                                Primary: {ex.primaryMuscles.join(', ')}
                              </div>
                            </div>
                            <div className="font-mono-tabular shrink-0 text-right text-xs font-semibold text-[#FAF8F5]">
                              <div>
                                {ex.sets} × {ex.reps}
                              </div>
                              <div className="text-[10px] text-[#94A3B8]">Rest {ex.restLabel}</div>
                            </div>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[10px] text-[#CBD5E1]">
                            <span>Pattern: {ex.movementPattern.replace(/_/g, ' ')}</span>
                            <span>Recovery: {ex.recoveryHoursRequired}h</span>
                          </div>
                          <ExerciseAlignmentCues
                            exerciseName={ex.exerciseName}
                            variant="compact"
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Body-Area Balance Notice */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-3.5 text-[11px] leading-relaxed text-[#94A3B8]">
                    <div className="flex items-center gap-1.5 font-semibold text-[#FAF8F5]">
                      <Info className="h-3.5 w-3.5 text-[#D6B98C]" />
                      <span>Body-Area Intelligence & Structural Balance</span>
                    </div>
                    <p className="mt-1">{blueprint.balanceAssessment.spotReductionNotice}</p>
                    {blueprint.balanceAssessment.coverageNotes.map((n, i) => (
                      <p key={i} className="mt-1 text-[#A7F3D0]">
                        • {n}
                      </p>
                    ))}
                  </div>
                </div>

                {/* Right Column: 3D Interactive Muscle Map + Selected Exercise Mechanics & Demo */}
                <div className="space-y-4 lg:col-span-7">
                  <MuscleMap3D
                    primaryMuscles={
                      inspectedMuscle
                        ? [inspectedMuscle]
                        : selectedExercise?.primaryMuscleIds ?? activeDay.targetMuscles
                    }
                    secondaryMuscles={
                      inspectedMuscle ? [] : selectedExercise?.secondaryMuscleIds ?? []
                    }
                    focusAreas={focusAnatomicalMuscles}
                    selectedMuscle={inspectedMuscle}
                    selectedExerciseName={selectedExercise?.exerciseName ?? activeDay.dayTitle}
                    gender={profile.sex === 'female' ? 'female' : 'male'}
                    onSelectMuscle={m =>
                      setInspectedMuscle(prev => (prev === m ? null : m))
                    }
                  />

                  {/* Clicked Muscle Filter Drawer */}
                  {inspectedMuscle && (
                    <div className="rounded-2xl border border-[#D6B98C]/40 bg-[#0D0F14] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-[#D6B98C]">
                            Anatomical Filter Active
                          </div>
                          <h4 className="text-sm font-bold text-[#FAF8F5]">
                            Exercises Targeting {ANATOMICAL_MUSCLE_LABELS[inspectedMuscle]}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectedMuscle(null)}
                          className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-[#94A3B8] hover:text-white"
                        >
                          Clear Filter
                        </button>
                      </div>
                      <div className="mt-3 grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                        {muscleFilteredExercises.map(({ spec, available, jointSafe }) => (
                          <div
                            key={spec.name}
                            className="flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-[#07080B] p-3 text-xs"
                          >
                            <div>
                              <div className="font-bold text-[#FAF8F5]">{spec.name}</div>
                              <div className="mt-0.5 text-[10px] text-[#94A3B8]">
                                {spec.requiredEquipment} · {spec.difficulty}
                              </div>
                              {!jointSafe.safe && (
                                <div className="mt-1 text-[10px] text-[#D6B98C]">
                                  Caution: {jointSafe.conflictReasons.join(', ')}
                                </div>
                              )}
                            </div>
                            {selectedExercise && available && jointSafe.safe && (
                              <button
                                type="button"
                                onClick={() => handleSwapExercise(selectedExercise.id, spec.name)}
                                className="min-h-[30px] rounded-lg border border-[#34D399]/35 bg-[#10B981]/15 px-2.5 text-[11px] font-semibold text-[#34D399] hover:bg-[#10B981]/25"
                              >
                                Swap into Slot 0{activeDay.exercises.findIndex(e => e.id === selectedExercise.id) + 1}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Selected Exercise Deep Mechanics & Video / 3D Animation Stage */}
                  {selectedExercise && (
                    <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                        <div>
                          <div className="text-[11px] font-semibold text-[#D6B98C]">
                            {selectedExercise.movementPattern.replace(/_/g, ' ')} · {selectedExercise.targetRpe}
                          </div>
                          <h4 className="mt-0.5 text-lg font-extrabold text-[#FAF8F5]">
                            {selectedExercise.exerciseName}
                          </h4>
                          <p className="mt-1 text-xs text-[#94A3B8]">{selectedExercise.biomechanicsSummary}</p>
                        </div>
                        <div className="font-mono-tabular rounded-xl border border-white/10 bg-[#07080B] px-3 py-2 text-right text-xs">
                          <div className="font-bold text-[#FAF8F5]">
                            {selectedExercise.sets} sets × {selectedExercise.reps}
                          </div>
                          <div className="text-[11px] text-[#34D399]">Rest {selectedExercise.restLabel}</div>
                        </div>
                      </div>

                      {/* Real Wikimedia Video or Full 3D Biomechanical Demo */}
                      <div className="mt-4">
                        <ExerciseDemoPlayer
                          exerciseName={selectedExercise.exerciseName}
                          adminRecord={videoAdminRecords[selectedExercise.exerciseName]}
                          setsLabel={`${selectedExercise.sets} sets`}
                          repsLabel={selectedExercise.reps}
                          restLabel={selectedExercise.restLabel}
                          compact
                          hideHeader
                        />
                      </div>

                      <div className="mt-4">
                        <ExerciseAlignmentCues
                          exerciseName={selectedExercise.exerciseName}
                          variant="full"
                        />
                      </div>

                      {/* Execution, Posture, Breathing, Mistakes, Regression/Progression */}
                      <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                        <div className="rounded-xl border border-white/[0.08] bg-[#0B0C10] p-3.5">
                          <div className="font-bold text-[#FAF8F5]">Posture &amp; Breathing</div>
                          <p className="mt-1 text-[#D1D5DB]">{selectedExercise.startingPosture}</p>
                          <p className="mt-1.5 text-[#34D399]">
                            <strong>Breathing:</strong> {selectedExercise.breathingCue}
                          </p>
                        </div>
                        <div className="rounded-xl border border-white/[0.08] bg-[#0B0C10] p-3.5">
                          <div className="font-bold text-[#FAF8F5]">Execution Sequence</div>
                          <ol className="mt-1 list-decimal space-y-1 pl-4 text-[#D1D5DB]">
                            {selectedExercise.executionSteps.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>
                        <div className="rounded-xl border border-[#F87171]/25 bg-[#0B0C10] p-3.5">
                          <div className="flex items-center gap-1.5 font-bold text-[#F87171]">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>Common Mistakes &amp; Safety</span>
                          </div>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-[#D1D5DB]">
                            {selectedExercise.commonMistakes.map((m, i) => (
                              <li key={i}>{m}</li>
                            ))}
                          </ul>
                          <p className="mt-1.5 text-[11px] text-[#FCA5A5]">{selectedExercise.safetyNotes}</p>
                        </div>
                        <div className="rounded-xl border border-[#34D399]/25 bg-[#0B0C10] p-3.5">
                          <div className="font-bold text-[#34D399]">Progression &amp; Regression</div>
                          <p className="mt-1 text-[#D1D5DB]">
                            <strong>Step Up:</strong> {selectedExercise.progressionOption}
                          </p>
                          <p className="mt-1.5 text-[#9CA3AF]">
                            <strong>Easier Regression:</strong> {selectedExercise.regressionOption}
                          </p>
                        </div>
                      </div>

                      {/* Suitable Alternatives with One-Click Swap */}
                      {selectedExercise.suitableAlternatives.length > 0 && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                          <span className="text-xs font-semibold text-[#9CA3AF]">
                            Joint-Safe Alternatives:
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {selectedExercise.suitableAlternatives.map(alt => (
                              <button
                                key={alt}
                                type="button"
                                onClick={() => handleSwapExercise(selectedExercise.id, alt)}
                                className="min-h-[34px] rounded-lg border border-white/15 bg-[#07080B] px-3 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap shrink-0 hover:border-[#34D399]/60"
                              >
                                Swap → {alt}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Days 2 to 7 Full Weekly Blueprint (CSS Blur Overlay + Centered Unlock Full Plan CTA when Free) */}
            <div className="mt-6 border-t border-white/[0.08] pt-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#34D399]">
                    Weekly Architecture · Days 2 to 7
                  </span>
                  <h3 className="mt-0.5 text-base font-bold text-white">
                    Remaining Weekly Split &amp; Recovery Schedule
                  </h3>
                </div>
                {!isProUnlocked && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#09090b] px-2.5 py-1 text-[11px] font-semibold text-white/75">
                    <Lock className="h-3 w-3 text-[#10B981]" />
                    <span>Day 1 Free · Days 2–7 Pro</span>
                  </span>
                )}
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#09090b]/85 p-4">
                <div
                  aria-hidden={!isProUnlocked}
                  className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-3 transition ${
                    !isProUnlocked ? 'pointer-events-none select-none opacity-80 blur-[6px]' : ''
                  }`}
                >
                  {daysTwoToSeven.map(d => (
                    <div
                      key={d.dayNumber}
                      className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#121216] p-4 text-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular font-bold text-[#34D399]">
                            Day {d.dayNumber}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-white/60">
                            ~{d.minutes} min
                          </span>
                        </div>
                        <h4 className="mt-1 font-bold text-white">{d.title}</h4>
                        <p className="mt-0.5 text-[11px] text-white/65">{d.focus}</p>
                        <ul className="mt-2.5 space-y-1 text-[11px] text-white/80">
                          {d.exercises.slice(0, 4).map((item, idx) => (
                            <li key={idx} className="truncate">
                              • {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                      {isProUnlocked && !d.isRestDay && (
                        <button
                          type="button"
                          onClick={() => {
                            const matchIdx = blueprint.days.findIndex(
                              bd => bd.dayNumber === d.dayNumber,
                            );
                            if (matchIdx >= 0) {
                              setSelectedDayIdx(matchIdx);
                              setSelectedExerciseSlotId(null);
                            }
                          }}
                          className="mt-3 min-h-[34px] rounded-lg border border-[#10B981]/40 bg-[#10B981]/12 px-3 text-[11px] font-semibold text-[#34D399] hover:bg-[#10B981]/20"
                        >
                          Open Day {d.dayNumber} Split
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {!isProUnlocked && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#09090b]/45 p-5 text-center">
                    <div className="max-w-sm space-y-3 rounded-2xl border border-white/15 bg-[#121216]/95 p-5 shadow-2xl">
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#10B981]/40 bg-[#10B981]/15">
                        <Lock className="h-4 w-4 text-[#34D399]" />
                      </div>
                      <div>
                        <h4 className="text-sm font-extrabold text-white">
                          Days 2 to 7 Locked on Free Plan
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-white/75">
                          Day 1 is unlocked above. Upgrade to Pro (₹299/month or ₹1,999/year) to reveal your complete 7-day training architecture.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPaywall?.(
                            'Unlock Days 2 to 7 of your custom Physique Architect training split with Pro.',
                          )
                        }
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 text-xs font-extrabold text-[#09090b] shadow-lg shadow-[#10B981]/25 transition hover:brightness-105"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>Unlock Full Plan</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: GOAL, EQUIPMENT, BODY AREAS & INJURY ANALYSIS */}
      {section === 'setup' && (
        <form onSubmit={handleApplySetup} className="phoenix-surface space-y-6 rounded-3xl p-5 sm:p-7">
          <div>
            <h2 className="text-lg font-extrabold text-[#FAF8F5]">1. Desired Physique &amp; Experience</h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Select your target physique direction. The engine automatically balances antagonist musculature and recovery spacing.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {DESIRED_PHYSIQUE_OPTIONS.map(opt => {
                const active = configDraft.desiredPhysique === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setConfigDraft(prev => ({
                        ...prev,
                        desiredPhysique: opt.key,
                        primaryGoal: opt.goalAlignment,
                        targetBodyAreas: opt.defaultAreas,
                      }))
                    }
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? 'border-[#D6B98C] bg-[#D6B98C]/14'
                        : 'border-white/10 bg-[#0D0F14] hover:border-white/25'
                    }`}
                  >
                    <div className="text-sm font-bold text-[#FAF8F5]">{opt.label}</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{opt.summary}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Schedule, Experience & Location */}
          <div className="grid gap-4 border-t border-white/[0.08] pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-[#D1D5DB]">Fitness Level</span>
              <select
                value={configDraft.fitnessLevel}
                onChange={e =>
                  setConfigDraft(prev => ({ ...prev, fitnessLevel: e.target.value as FitnessLevel }))
                }
                className="w-full rounded-xl border border-white/15 bg-[#121318] px-3 py-2.5 text-sm text-[#FAF8F5]"
              >
                <option value="beginner">Beginner (Form &amp; Foundation)</option>
                <option value="intermediate">Intermediate (Double Progression)</option>
                <option value="advanced">Advanced (High-Demand Volume)</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-[#D1D5DB]">Training Days / Week</span>
              <select
                value={configDraft.trainingDaysPerWeek}
                onChange={e =>
                  setConfigDraft(prev => ({ ...prev, trainingDaysPerWeek: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-white/15 bg-[#121318] px-3 py-2.5 text-sm text-[#FAF8F5]"
              >
                {[2, 3, 4, 5, 6].map(d => (
                  <option key={d} value={d}>
                    {d} days / week
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-[#D1D5DB]">Workout Environment</span>
              <select
                value={configDraft.trainingLocation}
                onChange={e =>
                  setConfigDraft(prev => ({
                    ...prev,
                    trainingLocation: e.target.value as TrainingLocation,
                  }))
                }
                className="w-full rounded-xl border border-white/15 bg-[#121318] px-3 py-2.5 text-sm text-[#FAF8F5]"
              >
                <option value="gym">Commercial / Full Gym</option>
                <option value="home">Home Workout Setup</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-[#D1D5DB]">Training Experience (Months)</span>
              <input
                type="number"
                min={0}
                max={240}
                value={configDraft.trainingExperienceMonths}
                onChange={e =>
                  setConfigDraft(prev => ({
                    ...prev,
                    trainingExperienceMonths: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full rounded-xl border border-white/15 bg-[#121318] px-3 py-2.5 text-sm text-[#FAF8F5]"
              />
            </label>
          </div>

          {/* Body-Area Intelligence */}
          <div className="border-t border-white/[0.08] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#FAF8F5]">
                  2. Priority Body Areas &amp; Muscle Focus
                </h2>
                <p className="text-xs text-[#9CA3AF]">
                  Highlights priority musculature while preserving antagonist balance (never isolated fat-loss promises).
                </p>
              </div>
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {BODY_AREA_OPTIONS.map(area => {
                const selected = configDraft.targetBodyAreas.includes(area.key);
                return (
                  <button
                    key={area.key}
                    type="button"
                    onClick={() => handleToggleArea(area.key)}
                    className={`rounded-xl border p-3 text-left transition ${
                      selected
                        ? 'border-[#D6B98C] bg-[#D6B98C]/14 text-[#FAF8F5]'
                        : 'border-white/10 bg-[#0D0F14] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-bold">{area.label}</div>
                    <div className="mt-0.5 text-[11px] opacity-80">{area.anatomyHint}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Equipment Access */}
          <div className="border-t border-white/[0.08] pt-5">
            <h2 className="text-base font-extrabold text-[#FAF8F5]">3. Available Equipment</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {EQUIPMENT_CATALOG.map(eq => {
                const active = configDraft.availableEquipment.includes(eq.key);
                return (
                  <button
                    key={eq.key}
                    type="button"
                    onClick={() => handleToggleEquipment(eq.key)}
                    className={`min-h-[38px] rounded-xl border px-3.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[#34D399]/60 bg-[#34D399]/15 text-[#A7F3D0]'
                        : 'border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {eq.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Injuries, Limitations & Target Measurements */}
          <div className="grid gap-6 border-t border-white/[0.08] pt-5 lg:grid-cols-2">
            <div>
              <h2 className="text-base font-extrabold text-[#FAF8F5]">
                4. Injuries, Limitations &amp; Restrictions
              </h2>
              <div className="mt-3 space-y-2">
                {INJURY_FLAG_OPTIONS.map(inj => {
                  const active = configDraft.injuriesAndRestrictions.includes(inj.key);
                  return (
                    <button
                      key={inj.key}
                      type="button"
                      onClick={() => handleToggleInjury(inj.key)}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        active
                          ? 'border-[#FBBF24]/70 bg-[#FBBF24]/15 text-[#FEF3C7]'
                          : 'border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-bold">{inj.label}</div>
                      <div className="mt-0.5 text-[11px] opacity-85">{inj.guidance}</div>
                    </button>
                  );
                })}
                <input
                  type="text"
                  value={configDraft.customRestrictionNotes}
                  onChange={e =>
                    setConfigDraft(prev => ({
                      ...prev,
                      customRestrictionNotes: e.target.value.slice(0, 300),
                    }))
                  }
                  placeholder="Optional custom limitation notes (e.g., left knee meniscus, mild lumbar stiffness)..."
                  className="w-full rounded-xl border border-white/15 bg-[#121318] px-3.5 py-2.5 text-xs text-[#FAF8F5] placeholder-[#6B7280]"
                />
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-base font-extrabold text-[#FAF8F5]">
                5. Target Measurements &amp; Diet Alignment
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="text-[#9CA3AF]">Target Weight (kg)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={configDraft.targetMeasurements.weightKg ?? ''}
                    onChange={e =>
                      setConfigDraft(prev => ({
                        ...prev,
                        targetMeasurements: {
                          ...prev.targetMeasurements,
                          weightKg: e.target.value ? Number(e.target.value) : null,
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#121318] px-3 py-2 text-sm text-[#FAF8F5]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#9CA3AF]">Target Waist (cm)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={configDraft.targetMeasurements.waistCm ?? ''}
                    onChange={e =>
                      setConfigDraft(prev => ({
                        ...prev,
                        targetMeasurements: {
                          ...prev.targetMeasurements,
                          waistCm: e.target.value ? Number(e.target.value) : null,
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#121318] px-3 py-2 text-sm text-[#FAF8F5]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#9CA3AF]">Target Body Fat (%)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={configDraft.targetMeasurements.bodyFatPct ?? ''}
                    onChange={e =>
                      setConfigDraft(prev => ({
                        ...prev,
                        targetMeasurements: {
                          ...prev.targetMeasurements,
                          bodyFatPct: e.target.value ? Number(e.target.value) : null,
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#121318] px-3 py-2 text-sm text-[#FAF8F5]"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#9CA3AF]">Dietary Preference</span>
                  <select
                    value={configDraft.dietaryPreference}
                    onChange={e =>
                      setConfigDraft(prev => ({
                        ...prev,
                        dietaryPreference: e.target.value as DietaryPreference,
                      }))
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#121318] px-3 py-2 text-sm text-[#FAF8F5]"
                  >
                    <option value="balanced">Balanced</option>
                    <option value="non_vegetarian">Non-Vegetarian</option>
                    <option value="vegetarian">Vegetarian</option>
                    <option value="eggetarian">Eggetarian</option>
                    <option value="vegan">Vegan</option>
                    <option value="high_protein">High Protein</option>
                    <option value="keto">Keto</option>
                  </select>
                </label>
              </div>

              <div className="rounded-xl border border-[#D6B98C]/35 bg-[#D6B98C]/10 p-3.5 text-xs text-[#EAD7B7]">
                <div className="flex items-center gap-1.5 font-bold text-[#D6B98C]">
                  <ShieldAlert className="h-4 w-4" />
                  <span>Realistic Estimates &amp; Safety</span>
                </div>
                <p className="mt-1 text-[#CBD5E1]">{blueprint.safetyDisclaimer}</p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-6 text-sm font-bold text-[#050608] whitespace-nowrap shrink-0 shadow-lg shadow-[#10B981]/20"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Build &amp; Save Physique Blueprint</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* SECTION 3: AI TRANSFORMATION DASHBOARD & NUTRITION CONNECTION */}
      {section === 'dashboard' && (
        <div className="space-y-6">
          {/* Measurement & PR Overview Grid */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="phoenix-surface rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#9CA3AF]">
                  Starting vs Target Measurements
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('progress')}
                  className="text-xs font-semibold text-[#EAD7B7] hover:underline"
                >
                  Log Entry →
                </button>
              </div>
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                  <span className="text-[#94A3B8]">Weight Trajectory</span>
                  <span className="font-mono-tabular font-bold text-[#FAF8F5]">
                    {startWeight.toFixed(1)} → {currentWeight.toFixed(1)} kg ({weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg)
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                  <span className="text-[#94A3B8]">Target Weight Goal</span>
                  <span className="font-mono-tabular font-bold text-[#34D399]">
                    {configDraft.targetMeasurements.weightKg !== null
                      ? `${configDraft.targetMeasurements.weightKg} kg`
                      : 'Not set'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#94A3B8]">Waist Start → Target</span>
                  <span className="font-mono-tabular font-bold text-[#FAF8F5]">
                    {progressEntries[progressEntries.length - 1]?.waist_cm ?? '--'} cm →{' '}
                    {configDraft.targetMeasurements.waistCm ?? '--'} cm
                  </span>
                </div>
              </div>
            </div>

            <div className="phoenix-surface rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#94A3B8]">
                  Strength Improvements (PRs)
                </span>
                <Trophy className="h-4 w-4 text-[#D6B98C]" />
              </div>
              {personalRecords.length > 0 ? (
                <div className="mt-3 space-y-2 text-xs">
                  {personalRecords.slice(0, 3).map(pr => (
                    <div
                      key={pr.id}
                      className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0D0F14] px-3 py-2"
                    >
                      <span className="font-semibold text-[#FAF8F5]">{pr.exerciseName}</span>
                      <span className="font-mono-tabular text-[#34D399]">
                        {pr.weightKg}kg × {pr.reps} · 1RM {pr.estimated1RmKg}kg
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#94A3B8]">
                  Log strength sets inside Progress to quantify estimated 1RM trajectories.
                </p>
              )}
            </div>

            <div className="phoenix-surface rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#94A3B8]">
                  Consistency &amp; Weekly Report
                </span>
                <Calendar className="h-4 w-4 text-[#D6B98C]" />
              </div>
              <div className="mt-3 text-sm font-bold text-[#FAF8F5]">
                {latestWeeklyReport ? latestWeeklyReport.headline : 'Consistency Baseline Active'}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                {latestWeeklyReport
                  ? latestWeeklyReport.consistencySummary
                  : `${blueprint.adaptive.sessionsCompleted7d} completed workouts over the last 7 days (${blueprint.adaptive.consistencyPct7d}% of target). Generate full AI Weekly Reports inside Progress & Profile.`}
              </p>
            </div>
          </div>

          {/* Estimated Milestones with Realistic Uncertainty */}
          <div className="phoenix-surface rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-[#FAF8F5]">
                  Estimated Milestones (Non-Guaranteed Uncertainty Ranges)
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  Projections show realistic time bands reflecting biology, sleep, and training consistency.
                </p>
              </div>
              <span className="text-[11px] font-semibold text-[#D6B98C]">
                Individual Variance Applied
              </span>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {blueprint.milestones.map(m => (
                <div key={m.metric} className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-4 text-xs">
                  <div className="font-bold text-[#FAF8F5]">{m.metric}</div>
                  <div className="font-mono-tabular mt-1.5 text-sm font-extrabold text-[#EAD7B7]">
                    {m.estimatedWeeksMin}–{m.estimatedWeeksMax} weeks (est.)
                  </div>
                  <div className="mt-1 text-[#CBD5E1]">
                    {m.startingLabel} → {m.targetLabel}
                  </div>
                  <div className="mt-1.5 text-[11px] font-medium text-[#34D399]">{m.weeklyPaceNote}</div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#94A3B8]">{m.uncertaintyNote}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Nutrition Connection & Progress Photos Row */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="phoenix-surface rounded-2xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                    <Utensils className="h-4 w-4" />
                    <span>Connected Nutrition Targets</span>
                  </div>
                  <h3 className="mt-1 text-base font-bold text-[#FAF8F5]">
                    {blueprint.nutrition.calorieStrategyLabel}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleSyncNutrition}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#34D399] to-[#059669] px-4 text-xs font-bold text-[#050608] whitespace-nowrap shrink-0"
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>Sync Nutrition Targets</span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-2.5">
                  <div className="text-[10px] text-[#94A3B8]">Calories</div>
                  <div className="font-mono-tabular text-sm font-bold text-[#FAF8F5]">
                    {blueprint.nutrition.caloriesTarget}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-2.5">
                  <div className="text-[10px] text-[#94A3B8]">Protein</div>
                  <div className="font-mono-tabular text-sm font-bold text-[#EAD7B7]">
                    {blueprint.nutrition.proteinTargetG}g
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-2.5">
                  <div className="text-[10px] text-[#94A3B8]">Carbs</div>
                  <div className="font-mono-tabular text-sm font-bold text-[#34D399]">
                    {blueprint.nutrition.carbsTargetG}g
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-2.5">
                  <div className="text-[10px] text-[#94A3B8]">Fats</div>
                  <div className="font-mono-tabular text-sm font-bold text-[#CBD5E1]">
                    {blueprint.nutrition.fatTargetG}g
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-1.5 text-xs text-[#CBD5E1]">
                <p>
                  <strong>Pre-Workout:</strong> {blueprint.nutrition.preWorkoutGuidance}
                </p>
                <p>
                  <strong>Post-Workout:</strong> {blueprint.nutrition.postWorkoutGuidance}
                </p>
                <p className="text-[11px] text-[#94A3B8]">
                  Current Nutrition Tracker Target: {nutritionLog.calories_target} kcal / {nutritionLog.protein_target_g}g protein
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('nutrition')}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#EAD7B7] hover:underline"
              >
                <span>Open Full Nutrition &amp; Smart Plate AI</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="phoenix-surface rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D6B98C]">
                  <Camera className="h-4 w-4" />
                  <span>Progress Photographs &amp; Adaptation Log</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('progress')}
                  className="text-xs font-semibold text-[#EAD7B7] hover:underline"
                >
                  Manage Photos →
                </button>
              </div>

              {progressPhotos.length > 0 ? (
                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  {progressPhotos.slice(0, 3).map(photo => (
                    <div
                      key={photo.id}
                      className="overflow-hidden rounded-xl border border-white/10 bg-[#121318]"
                    >
                      <img
                        src={photo.imageDataUrl}
                        alt={photo.label}
                        className="h-24 w-full object-cover"
                      />
                      <div className="px-2 py-1 text-[10px] text-[#9CA3AF]">
                        {photo.label} · {photo.date}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-dashed border-white/15 bg-[#121318] p-4 text-xs text-[#9CA3AF]">
                  No physique check-in photos uploaded yet. Capture visual checkpoints in the Progress tab.
                </div>
              )}

              <div className="mt-4 space-y-2 border-t border-white/[0.08] pt-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#FAF8F5]">
                  <Activity className="h-3.5 w-3.5 text-[#34D399]" />
                  <span>Recent Adaptation Events</span>
                </div>
                {adaptationHistory.length > 0 ? (
                  adaptationHistory.slice(0, 3).map(ev => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-white/[0.06] bg-[#121318] px-3 py-2 text-[11px]"
                    >
                      <div className="flex items-center justify-between font-semibold text-[#FAF8F5]">
                        <span>{ev.title}</span>
                        <span className="font-mono-tabular text-[10px] text-[#9CA3AF]">
                          {ev.createdAt.slice(0, 10)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[#9CA3AF]">{ev.summary}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-[#9CA3AF]">
                    Adaptation events log automatically as you adjust training goals, log recovery, or swap movements.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Mandatory Safety Disclaimer Banner */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-4 text-xs text-[#94A3B8]">
            <div className="flex items-center gap-2 font-bold text-[#FAF8F5]">
              <Dumbbell className="h-4 w-4 text-[#D6B98C]" />
              <span>Evidence-Based Safety Notice</span>
            </div>
            <p className="mt-1 leading-relaxed">{blueprint.safetyDisclaimer}</p>
          </div>
        </div>
      )}

      {/* Live Workout Player Modal for Any Day in Physique Architect */}
      {liveWorkout && (
        <WorkoutPlayerModal
          workout={liveWorkout}
          videoAdminRecords={videoAdminRecords}
          onClose={() => setLiveWorkout(null)}
          onComplete={(completedWorkout, completedEx, feedback, notes) => {
            onLogWorkout(completedWorkout, completedEx, feedback, notes);
            setLiveWorkout(null);
            notify(`Logged "${completedWorkout.name}" cleanly to Cloud Firestore.`);
          }}
        />
      )}
    </div>
  );
};
