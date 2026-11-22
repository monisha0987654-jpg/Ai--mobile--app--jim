import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BatteryCharging,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  IndianRupee,
  Lock,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  Utensils,
} from 'lucide-react';
import type {
  CoachMemory,
  Meal,
  NutritionLog,
  Profile,
  ProgressEntry,
  RecoveryCheckin,
  Workout,
  WorkoutLog,
} from '@/types/database';
import type { FitnessCircleState, FormAnalysisRecord } from '@/lib/storage';
import type { MealSlot } from '@/lib/food-catalog';
import type { ExerciseVideoAdminRecord } from '@/lib/exercise-database';
import { foodToMeal } from '@/lib/nutrition-data';
import { getFoodImage } from '@/lib/fuel-recipes';
import {
  buildRecoveryIntelligence,
  computeAdaptiveEngine,
  computeGoalPrediction,
  evaluateGlobalMissions,
  getBudgetFoodRecommendations,
  getCorporateAggregateAnalytics,
} from '@/lib/intelligence-engine';
import workoutStageImg from '@/assets/images/phoenix_workout_stage_1795371734309.jpg';
import progressStudioImg from '@/assets/images/phoenix_progress_studio_1795371733369.jpg';
import { MediaFrame } from '@/components/MediaFrame';
import { DepthCard, DepthRing3D } from '@/components/Phoenix3D';
import { FitnessTwin3D } from '@/components/FitnessTwin3D';
import { FormGuardianPanel } from '@/components/FormGuardianPanel';
import { SmartPlatePanel } from '@/components/SmartPlatePanel';
import { WorkoutPlayerModal } from '@/components/WorkoutPlayerModal';

export type LabModuleKey =
  | 'form_guardian'
  | 'fitness_twin'
  | 'smart_plate'
  | 'recovery_intel'
  | 'missions'
  | 'goal_predictor'
  | 'adaptive_engine'
  | 'budget_nutrition'
  | 'social_circles'
  | 'corporate_wellness';

interface IntelligenceLabViewProps {
  profile: Profile;
  workouts: Workout[];
  workoutLogs: WorkoutLog[];
  recoveryHistory: RecoveryCheckin[];
  nutritionLog: NutritionLog;
  progressEntries: ProgressEntry[];
  memories: CoachMemory[];
  joinedMissionIds: string[];
  formSessions: FormAnalysisRecord[];
  circleState: FitnessCircleState;
  corporateConsentOptIn: boolean;
  videoAdminRecords?: Record<string, ExerciseVideoAdminRecord>;
  onLogWorkout: (
    workout: Workout,
    completedExercises: string[],
    feedback: string,
    notes: string,
  ) => void;
  onLogAnalyzedMeal: (slot: MealSlot, meal: Meal) => boolean;
  onApplyBudgetDayPlan: (meals: Meal[]) => void;
  onToggleMission: (missionId: string) => void;
  onSaveFormSession: (record: FormAnalysisRecord) => void;
  onUpdateCircleState: (next: FitnessCircleState) => void;
  onToggleCorporateConsent: () => void;
  onOpenRecoveryModal: () => void;
}

const LAB_MODULES: {
  key: LabModuleKey;
  index: string;
  title: string;
  subtitle: string;
  badgeText: string;
  icon: React.ReactNode;
}[] = [
  {
    key: 'fitness_twin',
    index: '01',
    title: 'My 3D Fitness Twin',
    subtitle: 'Interactive Three.js body & goal projection',
    badgeText: 'WebGL Ready',
    icon: <Cpu className="h-4 w-4" />,
  },
  {
    key: 'form_guardian',
    index: '02',
    title: 'AI Form Guardian',
    subtitle: 'Camera posture review & motion rep counter',
    badgeText: 'Camera + Gemini',
    icon: <Camera className="h-4 w-4" />,
  },
  {
    key: 'smart_plate',
    index: '03',
    title: 'Smart Plate AI',
    subtitle: 'Meal photo vision analysis & diary log',
    badgeText: 'Vision API',
    icon: <Utensils className="h-4 w-4" />,
  },
  {
    key: 'recovery_intel',
    index: '04',
    title: 'Recovery Intelligence',
    subtitle: 'CNS strain, sleep & readiness prescription',
    badgeText: 'Live Telemetry',
    icon: <BatteryCharging className="h-4 w-4" />,
  },
  {
    key: 'missions',
    index: '05',
    title: 'Global Missions',
    subtitle: 'Streaks, challenges & achievement milestones',
    badgeText: 'Live Logs',
    icon: <Award className="h-4 w-4" />,
  },
  {
    key: 'goal_predictor',
    index: '06',
    title: 'AI Goal Predictor',
    subtitle: 'What-if adherence timeline simulator',
    badgeText: 'Trend Engine',
    icon: <TrendingUp className="h-4 w-4" />,
  },
  {
    key: 'adaptive_engine',
    index: '07',
    title: 'Adaptive Engine',
    subtitle: 'Auto-tuned sets, reps & deload calibration',
    badgeText: 'Interactive',
    icon: <Activity className="h-4 w-4" />,
  },
  {
    key: 'budget_nutrition',
    index: '08',
    title: 'Budget Nutrition AI',
    subtitle: 'Affordable high-protein Indian meal planner',
    badgeText: '₹/g Optimizer',
    icon: <IndianRupee className="h-4 w-4" />,
  },
  {
    key: 'social_circles',
    index: '09',
    title: 'Social Circles',
    subtitle: 'Private accountability groups & streak notes',
    badgeText: 'Local + Preview',
    icon: <Users className="h-4 w-4" />,
  },
  {
    key: 'corporate_wellness',
    index: '10',
    title: 'Corporate Wellness',
    subtitle: 'K-anonymity HR cohort analytics & consent',
    badgeText: 'Privacy Guarded',
    icon: <Building2 className="h-4 w-4" />,
  },
];

export const IntelligenceLabView: React.FC<IntelligenceLabViewProps> = ({
  profile,
  workouts,
  workoutLogs,
  recoveryHistory,
  nutritionLog,
  progressEntries,
  memories,
  joinedMissionIds,
  formSessions,
  circleState,
  corporateConsentOptIn,
  videoAdminRecords = {},
  onLogWorkout,
  onLogAnalyzedMeal,
  onApplyBudgetDayPlan,
  onToggleMission,
  onSaveFormSession,
  onUpdateCircleState,
  onToggleCorporateConsent,
  onOpenRecoveryModal,
}) => {
  const [activeModule, setActiveModule] = useState<LabModuleKey>('fitness_twin');
  const [launchedWorkout, setLaunchedWorkout] = useState<Workout | null>(null);

  // Goal Predictor simulator state
  const [simWorkoutsPerWeek, setSimWorkoutsPerWeek] = useState(profile.training_days_per_week || 4);
  const [simAdherencePct, setSimAdherencePct] = useState(85);

  // Budget Nutrition state
  const [dailyBudgetInr, setDailyBudgetInr] = useState<number>(220);
  const [budgetApplied, setBudgetApplied] = useState(false);

  // Circle post & invite copy state
  const [circleDraft, setCircleDraft] = useState('');
  const [inviteCopied, setInviteCopied] = useState(false);

  // Corporate Wellness RBAC simulation view toggle (strictly aggregate only!)
  const [corpViewMode, setCorpViewMode] = useState<'employee' | 'hr_aggregate'>('employee');

  const latestRecovery = recoveryHistory[0] ?? null;
  const recoveryReport = useMemo(
    () => buildRecoveryIntelligence(profile, latestRecovery, workoutLogs),
    [profile, latestRecovery, workoutLogs],
  );
  const adaptivePlan = useMemo(
    () => computeAdaptiveEngine(workouts, profile, workoutLogs, latestRecovery, memories),
    [workouts, profile, workoutLogs, latestRecovery, memories],
  );
  const goalPrediction = useMemo(
    () =>
      computeGoalPrediction(
        profile,
        progressEntries,
        workoutLogs,
        nutritionLog,
        simWorkoutsPerWeek,
        simAdherencePct,
      ),
    [profile, progressEntries, workoutLogs, nutritionLog, simWorkoutsPerWeek, simAdherencePct],
  );
  const missionsEval = useMemo(
    () => evaluateGlobalMissions(workoutLogs, nutritionLog, recoveryHistory),
    [workoutLogs, nutritionLog, recoveryHistory],
  );
  const budgetPlan = useMemo(
    () => getBudgetFoodRecommendations(profile, dailyBudgetInr, 'all'),
    [profile, dailyBudgetInr],
  );
  const corporateAnalytics = useMemo(
    () => getCorporateAggregateAnalytics(corporateConsentOptIn, recoveryReport.overallScore),
    [corporateConsentOptIn, recoveryReport.overallScore],
  );

  const latestBodyFat = progressEntries[progressEntries.length - 1]?.body_fat_pct ?? null;
  const latestWeight = progressEntries[progressEntries.length - 1]?.weight_kg ?? profile.weight_kg ?? 76;

  const handleCopyInvite = () => {
    navigator.clipboard?.writeText(circleState.inviteCode).catch(() => {});
    setInviteCopied(true);
    window.setTimeout(() => setInviteCopied(false), 2000);
  };

  const handleAddCirclePost = (e: React.FormEvent) => {
    e.preventDefault();
    const note = circleDraft.trim();
    if (!note) return;
    const newPost = {
      id: `cp-${Date.now()}`,
      author: profile.name?.split(' ')[0] ?? 'You',
      note,
      metric: `${missionsEval.currentStreakDays}-day streak · ${workoutLogs.length} workouts`,
      createdAt: new Date().toISOString(),
    };
    onUpdateCircleState({
      ...circleState,
      posts: [newPost, ...circleState.posts],
    });
    setCircleDraft('');
  };

  const handleApplyFullBudgetPlan = () => {
    const newMeals = budgetPlan.suggestedDayPlan.map(({ slot, pick }) => foodToMeal(pick.food, slot, 1));
    onApplyBudgetDayPlan(newMeals);
    setBudgetApplied(true);
    window.setTimeout(() => setBudgetApplied(false), 2500);
  };

  const activeMeta = LAB_MODULES.find(m => m.key === activeModule) ?? LAB_MODULES[0];

  return (
    <div className="space-y-8">
      {/* Studio Header */}
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#121318]">
        <div className="relative min-h-[210px] w-full sm:min-h-[240px]">
          <MediaFrame
            src={workoutStageImg}
            alt="Athlete inside dark luxury fitness studio"
            className="absolute inset-0 h-full w-full"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#09090B] via-[#09090B]/85 to-[#09090B]/35"
          />
          <div
            aria-hidden="true"
            className="phoenix-aura-hero pointer-events-none absolute inset-0"
          />
          <div className="relative z-10 flex min-h-[210px] flex-col justify-end p-6 sm:min-h-[240px] sm:p-8">
            <p className="text-xs font-semibold text-[#F43F8E]">
              AI GYM COACH — INTELLIGENCE LAB · 10 CONNECTED MODULES
            </p>
            <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-[#FAF8F5] sm:text-4xl">
              Beyond Fitness Intelligence Studio
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#D1D5DB] sm:text-sm">
              3D biometric twin modeling, camera posture review, meal photo vision analysis, adaptive periodization, Indian budget meal planning, and privacy-first analytics.
            </p>
          </div>
        </div>
      </section>

      {/* 10-Module Command Selector */}
      <section aria-label="Intelligence Lab modules">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {LAB_MODULES.map(mod => {
            const active = activeModule === mod.key;
            return (
              <button
                key={mod.key}
                type="button"
                onClick={() => setActiveModule(mod.key)}
                className={`flex min-h-[82px] flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? 'border-[#E11D74] bg-gradient-to-br from-[#23101D] to-[#121318] text-white shadow-lg shadow-[#E11D74]/15'
                    : 'border-white/[0.08] bg-[#121318] text-[#9CA3AF] hover:border-white/20 hover:text-[#FAF8F5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono-tabular text-[11px] font-bold ${
                      active ? 'text-[#F43F8E]' : 'text-[#6B7280]'
                    }`}
                  >
                    {mod.index} · {mod.badgeText}
                  </span>
                  <span className={active ? 'text-[#F43F8E]' : 'text-[#6B7280]'}>{mod.icon}</span>
                </div>
                <div className="mt-2">
                  <div className="truncate text-xs font-bold text-[#FAF8F5]">{mod.title}</div>
                  <div className="mt-0.5 truncate text-[11px] text-[#9CA3AF]">{mod.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Module Stage */}
      <section aria-label={activeMeta.title} className="animate-enter space-y-6">
        {activeModule === 'fitness_twin' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <FitnessTwin3D
                heightCm={profile.height_cm ?? 176}
                weightKg={latestWeight}
                bodyFatPct={latestBodyFat}
                goal={profile.goal}
                recoveryScore={recoveryReport.overallScore}
                workoutsCompleted={workoutLogs.length}
              />
            </div>

            <div className="space-y-4 lg:col-span-4">
              <DepthCard className="rounded-3xl p-6">
                <p className="text-xs font-semibold text-[#F43F8E]">Live Twin Biometrics</p>
                <h2 className="mt-1 text-xl font-bold text-[#FAF8F5]">
                  {profile.name ?? 'Athlete'}’s 3D Twin
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                  Every geometry proportion, readiness ring hue, and target projection responds directly to your saved measurements and training history.
                </p>

                <div className="font-mono-tabular mt-5 divide-y divide-white/[0.08] text-xs">
                  <div className="flex justify-between py-2.5">
                    <span className="font-sans text-[#9CA3AF]">Current Weight</span>
                    <span className="font-bold text-[#FAF8F5]">{latestWeight} kg</span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="font-sans text-[#9CA3AF]">Body Fat</span>
                    <span className="font-bold text-[#FAF8F5]">
                      {latestBodyFat !== null ? `${latestBodyFat}%` : 'Not logged'}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="font-sans text-[#9CA3AF]">Projected Target</span>
                    <span className="font-bold text-[#F43F8E]">{goalPrediction.targetWeightKg} kg</span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="font-sans text-[#9CA3AF]">Readiness Plinth Aura</span>
                    <span className="font-bold text-[#34D399]">{recoveryReport.overallScore}%</span>
                  </div>
                </div>
              </DepthCard>

              <div className="phoenix-surface rounded-3xl p-5 text-xs leading-relaxed text-[#9CA3AF]">
                <strong className="text-[#FAF8F5]">How it works:</strong> Uses real-time Three.js PBR rendering with studio reflections and parametric torso, core, and limb geometry scaling—zero external 3D asset files required.
              </div>
            </div>
          </div>
        )}

        {activeModule === 'form_guardian' && (
          <FormGuardianPanel
            goal={profile.goal}
            history={formSessions}
            onSaveSession={onSaveFormSession}
          />
        )}

        {activeModule === 'smart_plate' && (
          <SmartPlatePanel
            dietaryPreference={profile.dietary_preference}
            goal={profile.goal}
            onLogAnalyzedMeal={onLogAnalyzedMeal}
          />
        )}

        {activeModule === 'recovery_intel' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <DepthCard className="rounded-3xl p-6 lg:col-span-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#F43F8E]">
                    Recovery Intelligence · {recoveryReport.cnsStatus} State
                  </p>
                  <h2 className="mt-1 text-2xl font-extrabold text-[#FAF8F5]">
                    {recoveryReport.prescriptionTitle}
                  </h2>
                </div>
                <DepthRing3D
                  pct={recoveryReport.overallScore}
                  size={88}
                  strokeWidth={7}
                  valueText={`${recoveryReport.overallScore}%`}
                  label="Ready"
                  accent={recoveryReport.cnsStatus === 'Peak' ? 'emerald' : 'magenta'}
                />
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#D1D5DB]">
                {recoveryReport.prescriptionSummary}
              </p>

              <div className="font-mono-tabular mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-white/[0.08] bg-[#09090B]/70 p-4 text-xs">
                <div>
                  <span className="font-sans text-[#9CA3AF]">7-Day Strain</span>
                  <div className="mt-1 text-lg font-bold text-[#FAF8F5]">
                    {recoveryReport.acuteStrainMinutes7d} min
                  </div>
                </div>
                <div>
                  <span className="font-sans text-[#9CA3AF]">Volume Multiplier</span>
                  <div className="mt-1 text-lg font-bold text-[#F43F8E]">
                    {recoveryReport.recommendedIntensityMultiplier.toFixed(2)}×
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenRecoveryModal}
                className="mt-5 min-h-[46px] w-full rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 text-sm font-semibold text-white shadow-lg shadow-[#E11D74]/25"
              >
                Log Morning Check-In &amp; Mobility Flow
              </button>
            </DepthCard>

            <div className="phoenix-surface space-y-5 rounded-3xl p-6 lg:col-span-7">
              <div>
                <p className="text-xs font-semibold text-[#F43F8E]">Today’s Recovery Protocol</p>
                <h3 className="mt-1 text-xl font-bold text-[#FAF8F5]">
                  {recoveryReport.recommendedMobilityTitle}
                </h3>
              </div>

              <div className="space-y-3">
                {recoveryReport.protocolSteps.map((step, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-[#09090B]/70 p-4 text-sm text-[#D1D5DB]"
                  >
                    <span className="font-mono-tabular mt-0.5 text-xs font-bold text-[#F43F8E]">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeModule === 'missions' && (
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#121318]">
              <div className="grid items-center md:grid-cols-12">
                <div className="space-y-2 p-6 sm:p-8 md:col-span-7">
                  <p className="text-xs font-semibold text-[#F43F8E]">
                    Global Fitness Missions · Tracked Live
                  </p>
                  <h2 className="text-2xl font-extrabold text-[#FAF8F5] sm:text-3xl">
                    {missionsEval.currentStreakDays} Active Training Days ·{' '}
                    {missionsEval.totalMinutesAllTime} min Total
                  </h2>
                  <p className="text-xs leading-relaxed text-[#9CA3AF] sm:text-sm">
                    Join missions below and progress automatically updates whenever you complete workouts, log nutrition, or check in recovery.
                  </p>
                </div>
                <MediaFrame
                  src={progressStudioImg}
                  alt="Sprint athlete inside modern luxury training sanctuary"
                  className="h-44 md:col-span-5 md:h-full"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {missionsEval.missions.map(mission => {
                const joined = joinedMissionIds.includes(mission.id);
                const pct = Math.min(100, Math.round((mission.current / mission.target) * 100));
                const unlocked = pct >= 100;
                return (
                  <DepthCard key={mission.id} className="flex flex-col justify-between rounded-2xl p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#F43F8E]">{mission.category}</span>
                        <span className="font-mono-tabular font-semibold text-[#FAF8F5]">
                          {mission.current} / {mission.target} {mission.unit}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-lg font-bold text-[#FAF8F5]">{mission.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                        {mission.description}
                      </p>

                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            unlocked
                              ? 'bg-[#34D399]'
                              : 'bg-gradient-to-r from-[#E11D74] to-[#A855F7]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3.5 text-xs">
                      <span className="text-[#9CA3AF]">
                        Emblem: <strong className="text-[#FAF8F5]">{mission.rewardTitle}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleMission(mission.id)}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 font-semibold whitespace-nowrap transition ${
                          joined
                            ? 'border border-[#34D399]/50 bg-[#34D399]/15 text-[#34D399]'
                            : 'bg-[#E11D74] text-white'
                        }`}
                      >
                        {joined && <Check className="h-3.5 w-3.5" />}
                        <span>{unlocked ? 'Completed' : joined ? 'Active Mission' : 'Join Mission'}</span>
                      </button>
                    </div>
                  </DepthCard>
                );
              })}
            </div>

            <div className="phoenix-surface rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#FAF8F5]">
                    Benchmark Consistency Standings
                  </h3>
                  <p className="text-xs text-[#9CA3AF]">
                    Sample club tier benchmarks shown for pacing alongside your live logged minutes; global multi-user rankings require a live leaderboard backend.
                  </p>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-[#F43F8E]">
                  Your Output: {missionsEval.totalMinutesAllTime} min
                </span>
              </div>
            </div>
          </div>
        )}

        {activeModule === 'goal_predictor' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <DepthCard className="rounded-3xl p-6 lg:col-span-5">
              <p className="text-xs font-semibold text-[#F43F8E]">{goalPrediction.confidenceLabel}</p>
              <h2 className="mt-1 text-2xl font-extrabold text-[#FAF8F5]">
                Projected Target: {goalPrediction.projectedDateLabel}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">
                {goalPrediction.rationale}
              </p>

              <div className="font-mono-tabular mt-5 grid grid-cols-3 divide-x divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#09090B]/80 py-3.5 text-center text-xs">
                <div>
                  <div className="font-sans text-[11px] text-[#9CA3AF]">Current</div>
                  <div className="mt-1 font-bold text-[#FAF8F5]">
                    {goalPrediction.currentWeightKg} kg
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#9CA3AF]">Goal</div>
                  <div className="mt-1 font-bold text-[#34D399]">
                    {goalPrediction.targetWeightKg} kg
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#9CA3AF]">Timeline</div>
                  <div className="mt-1 font-bold text-[#F43F8E]">
                    {goalPrediction.estimatedWeeks} wks
                  </div>
                </div>
              </div>
            </DepthCard>

            <div className="phoenix-surface space-y-5 rounded-3xl p-6 lg:col-span-7">
              <div>
                <p className="text-xs font-semibold text-[#F43F8E]">What-If Adherence Simulator</p>
                <h3 className="mt-1 text-lg font-bold text-[#FAF8F5]">
                  Adjust weekly consistency to forecast impact
                </h3>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/[0.08] bg-[#09090B]/70 p-4">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-[#FAF8F5]">Weekly Sessions</span>
                    <span className="font-mono-tabular font-bold text-[#F43F8E]">
                      {simWorkoutsPerWeek} / week
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={6}
                    value={simWorkoutsPerWeek}
                    onChange={e => setSimWorkoutsPerWeek(Number(e.target.value))}
                    className="mt-3 w-full accent-[#E11D74]"
                  />
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#09090B]/70 p-4">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-[#FAF8F5]">Calorie &amp; Protein Adherence</span>
                    <span className="font-mono-tabular font-bold text-[#34D399]">
                      {simAdherencePct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    step={5}
                    value={simAdherencePct}
                    onChange={e => setSimAdherencePct(Number(e.target.value))}
                    className="mt-3 w-full accent-[#34D399]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#09090B]/70 px-4 py-3 text-xs">
                <span className="text-[#9CA3AF]">Projected Sustainable Weekly Pace</span>
                <span className="font-mono-tabular font-bold text-[#FAF8F5]">
                  {profile.goal === 'muscle_gain' ? '+' : ''}
                  {goalPrediction.weeklyRateKg} kg / week
                </span>
              </div>
            </div>
          </div>
        )}

        {activeModule === 'adaptive_engine' && (
          <div className="space-y-5">
            <div className="phoenix-surface flex flex-col justify-between gap-4 rounded-3xl p-6 sm:flex-row sm:items-center">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-[#F43F8E]">{adaptivePlan.modeLabel}</p>
                <h2 className="mt-1 text-2xl font-bold text-[#FAF8F5]">
                  Adaptive Workout Periodization Engine
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                  {adaptivePlan.summary}
                </p>
              </div>
              <div className="font-mono-tabular shrink-0 rounded-2xl border border-white/[0.08] bg-[#09090B]/75 px-4 py-3 text-xs">
                <div className="text-[#9CA3AF]">Active Calibration</div>
                <div className="mt-0.5 font-bold text-[#FAF8F5]">
                  {adaptivePlan.setAdjustmentLabel}
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {adaptivePlan.adaptedWorkouts.slice(0, 4).map(({ adapted, matchScore, appliedNote }) => (
                <DepthCard key={adapted.id} className="flex flex-col justify-between rounded-2xl p-5">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold capitalize text-[#F43F8E]">
                        {adapted.type} · {adapted.difficulty} · {adapted.location}
                      </span>
                      <span className="font-mono-tabular font-semibold text-[#34D399]">
                        {matchScore}% fit
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-lg font-bold text-[#FAF8F5]">{adapted.name}</h3>
                    <p className="mt-1 text-xs text-[#9CA3AF]">{appliedNote}</p>

                    <div className="font-mono-tabular mt-3 space-y-1.5 border-t border-white/[0.06] pt-3 text-xs text-[#D1D5DB]">
                      {adapted.exercises.slice(0, 3).map((ex, i) => (
                        <div key={i} className="flex justify-between">
                          <span className="truncate font-sans">{ex.name}</span>
                          <span className="shrink-0 text-[#9CA3AF]">
                            {ex.sets} × {ex.reps}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setLaunchedWorkout(adapted)}
                    className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-4 text-xs font-semibold text-white"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Launch Adapted Session</span>
                  </button>
                </DepthCard>
              ))}
            </div>
          </div>
        )}

        {activeModule === 'budget_nutrition' && (
          <div className="space-y-6">
            <div className="phoenix-surface flex flex-col justify-between gap-4 rounded-3xl p-6 lg:flex-row lg:items-center">
              <div>
                <p className="text-xs font-semibold text-[#F43F8E]">
                  Indian High-Protein Value Optimizer · {profile.dietary_preference.replace('_', ' ')}
                </p>
                <h2 className="mt-1 text-2xl font-bold text-[#FAF8F5]">
                  Budget Nutrition AI (₹/day Optimizer)
                </h2>
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  Built from whole Indian staples (moong chilla, soya chunks, paneer, egg whites, poha, dal chawal) ranked by protein grams per rupee.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {[150, 220, 320].map(budget => (
                  <button
                    key={budget}
                    type="button"
                    onClick={() => setDailyBudgetInr(budget)}
                    className={`min-h-[42px] rounded-xl border px-4 font-mono-tabular text-xs font-bold whitespace-nowrap transition ${
                      dailyBudgetInr === budget
                        ? 'border-[#E11D74] bg-[#E11D74] text-white'
                        : 'border-white/10 bg-[#09090B] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    ₹{budget} / day
                  </button>
                ))}
              </div>
            </div>

            <div className="phoenix-surface space-y-5 rounded-3xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="font-mono-tabular text-xs text-[#D1D5DB]">
                  Suggested 4-Meal Plan:{' '}
                  <strong className="text-[#FAF8F5]">₹{budgetPlan.totalDayCostInr} total</strong> ·{' '}
                  <strong className="text-[#34D399]">{Math.round(budgetPlan.totalDayProteinG)}g protein</strong> ·{' '}
                  <span>{budgetPlan.totalDayCalories} kcal</span>
                </div>

                <button
                  type="button"
                  onClick={handleApplyFullBudgetPlan}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 text-xs font-semibold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/20"
                >
                  {budgetApplied ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Applied to Today’s Fuel</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Apply Budget Menu to Today’s Fuel</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {budgetPlan.suggestedDayPlan.map(({ slot, pick }) => (
                  <div
                    key={`${slot}-${pick.food.id}`}
                    className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#09090B]/80"
                  >
                    <div className="relative h-32 w-full">
                      <MediaFrame
                        src={getFoodImage(pick.food)}
                        alt={pick.food.name}
                        className="h-full w-full"
                        scrim
                      />
                      <div className="font-mono-tabular absolute bottom-2.5 left-3 right-3 z-10 flex justify-between text-xs font-bold text-white">
                        <span className="capitalize text-[#F43F8E]">{slot}</span>
                        <span>₹{pick.costInr}</span>
                      </div>
                    </div>
                    <div className="p-3.5">
                      <h3 className="truncate text-sm font-bold text-[#FAF8F5]">
                        {pick.food.name}
                      </h3>
                      <p className="font-mono-tabular mt-1 text-xs text-[#34D399]">
                        {pick.food.protein_g}g protein · {pick.proteinPerRupee}g / ₹1
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeModule === 'social_circles' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="phoenix-surface space-y-5 rounded-3xl p-6 lg:col-span-5">
              <div>
                <p className="text-xs font-semibold text-[#F43F8E]">Private Accountability Group</p>
                <h2 className="mt-1 text-xl font-bold text-[#FAF8F5]">
                  {circleState.activeCircleName}
                </h2>
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  Control what your circle sees. Health weights and recovery check-ins remain private to your device unless toggled off.
                </p>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#09090B]/75 px-4 py-3 text-xs">
                <div>
                  <span className="text-[#9CA3AF]">Invite Code</span>
                  <div className="font-mono-tabular text-sm font-bold text-[#FAF8F5]">
                    {circleState.inviteCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#121318] px-3 text-xs font-semibold text-[#FAF8F5]"
                >
                  <Copy className="h-3.5 w-3.5 text-[#F43F8E]" />
                  <span>{inviteCopied ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={circleState.shareStreakOnly}
                onClick={() =>
                  onUpdateCircleState({
                    ...circleState,
                    shareStreakOnly: !circleState.shareStreakOnly,
                  })
                }
                className="flex min-h-[56px] w-full items-center justify-between rounded-2xl border border-white/10 bg-[#09090B]/75 px-4 py-3 text-left text-xs"
              >
                <div>
                  <div className="font-semibold text-[#FAF8F5]">Share Streaks Only</div>
                  <div className="text-[11px] text-[#9CA3AF]">
                    Hides body weight, calories, and soreness from group feed
                  </div>
                </div>
                <span className="font-mono-tabular font-bold text-[#F43F8E]">
                  {circleState.shareStreakOnly ? 'PRIVATE' : 'STANDARD'}
                </span>
              </button>

              <p className="text-[11px] leading-relaxed text-[#6B7280]">
                Sync Scope: Posts and privacy preferences persist locally on this device. Real-time multi-member syncing requires connecting a backend database + WebSocket room service.
              </p>
            </div>

            <div className="phoenix-surface flex flex-col justify-between rounded-3xl p-6 lg:col-span-7">
              <div className="space-y-4">
                <h3 className="text-base font-bold text-[#FAF8F5]">Circle Activity Feed</h3>
                <div className="divide-y divide-white/[0.06]">
                  {circleState.posts.map(post => (
                    <div key={post.id} className="py-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#FAF8F5]">{post.author}</span>
                        <span className="font-mono-tabular text-[#F43F8E]">{post.metric}</span>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-[#D1D5DB]">{post.note}</p>
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAddCirclePost} className="mt-5 flex gap-2 border-t border-white/[0.08] pt-4">
                <input
                  type="text"
                  value={circleDraft}
                  onChange={e => setCircleDraft(e.target.value)}
                  placeholder="Share today’s session milestone or encouragement..."
                  className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#09090B] px-4 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#E11D74]"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 text-xs font-semibold text-white"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Post</span>
                </button>
              </form>
            </div>
          </div>
        )}

        {activeModule === 'corporate_wellness' && (
          <div className="space-y-6">
            <div className="phoenix-surface flex flex-col justify-between gap-4 rounded-3xl p-6 lg:flex-row lg:items-center">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    Zero Individual Health Exposure · Minimum Cohort k ≥ {corporateAnalytics.kAnonymityThreshold}
                  </span>
                </div>
                <h2 className="text-2xl font-extrabold text-[#FAF8F5]">
                  Corporate Wellness Intelligence
                </h2>
                <p className="max-w-2xl text-xs leading-relaxed text-[#9CA3AF]">
                  HR sees strictly de-identified departmental participation &amp; ergonomic mobility ratios. Names, weights, injuries, and personal check-in notes are blocked at the schema boundary.
                </p>
              </div>

              <div className="flex rounded-xl border border-white/15 bg-[#09090B] p-1">
                <button
                  type="button"
                  onClick={() => setCorpViewMode('employee')}
                  className={`min-h-[40px] rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition ${
                    corpViewMode === 'employee'
                      ? 'bg-[#E11D74] text-white'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  Employee Privacy Controls
                </button>
                <button
                  type="button"
                  onClick={() => setCorpViewMode('hr_aggregate')}
                  className={`min-h-[40px] rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition ${
                    corpViewMode === 'hr_aggregate'
                      ? 'bg-[#E11D74] text-white'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  HR Aggregate View
                </button>
              </div>
            </div>

            {corpViewMode === 'employee' ? (
              <div className="grid gap-6 lg:grid-cols-2">
                <DepthCard className="space-y-4 rounded-3xl p-6">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#F43F8E]">
                    <UserCheck className="h-4 w-4" />
                    <span>Explicit Consent Firewall</span>
                  </div>
                  <h3 className="text-xl font-bold text-[#FAF8F5]">
                    Your Personal Data Protection Settings
                  </h3>
                  <p className="text-xs leading-relaxed text-[#9CA3AF]">
                    Choose whether your anonymized workout frequency (boolean active/inactive week) may be folded into company cohort totals of 15+ peers. Individual weights, food logs, soreness ratings, and AI chat messages are never shared.
                  </p>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={corporateConsentOptIn}
                    onClick={onToggleCorporateConsent}
                    className={`flex min-h-[60px] w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
                      corporateConsentOptIn
                        ? 'border-[#34D399]/60 bg-[#34D399]/10 text-white'
                        : 'border-white/15 bg-[#09090B] text-[#D1D5DB]'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold">
                        {corporateConsentOptIn
                          ? 'Opted In: Aggregate-Only Contribution'
                          : 'Opted Out: Private Personal Mode'}
                      </div>
                      <div className="text-xs text-[#9CA3AF]">
                        {corporateConsentOptIn
                          ? 'Anonymous streak counter included in >=15 peer cohort'
                          : 'Zero telemetry leaves your personal device workspace'}
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-[#F43F8E]">
                      {corporateConsentOptIn ? 'ANON ON' : 'OFF'}
                    </span>
                  </button>
                </DepthCard>

                <div className="phoenix-surface space-y-3 rounded-3xl p-6 text-xs leading-relaxed text-[#9CA3AF]">
                  <div className="flex items-center gap-2 font-semibold text-[#FAF8F5]">
                    <Lock className="h-4 w-4 text-[#A855F7]" />
                    <span>Enterprise Deployment Requirements</span>
                  </div>
                  <p>
                    In this standalone web companion, cohort data below demonstrates the k-anonymity aggregate dashboard layout cleanly.
                  </p>
                  <p>
                    Production enterprise rollout requires SSO authentication (Okta/Workspace SAML), role-based access enforcement on a dedicated server database, and an immutable consent audit log before exposing HR aggregate endpoints.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <div className="phoenix-surface rounded-2xl p-5">
                    <div className="text-xs text-[#9CA3AF]">Eligible Organization Cohort</div>
                    <div className="font-mono-tabular mt-1.5 text-2xl font-extrabold text-[#FAF8F5]">
                      {corporateAnalytics.totalCoveredEmployees}
                    </div>
                  </div>
                  <div className="phoenix-surface rounded-2xl p-5">
                    <div className="text-xs text-[#9CA3AF]">Aggregate Weekly Active</div>
                    <div className="font-mono-tabular mt-1.5 text-2xl font-extrabold text-[#34D399]">
                      {corporateAnalytics.overallParticipationPct}%
                    </div>
                  </div>
                  <div className="phoenix-surface col-span-2 rounded-2xl p-5 sm:col-span-1">
                    <div className="text-xs text-[#9CA3AF]">Aggregate Recovery Band</div>
                    <div className="font-mono-tabular mt-1.5 text-lg font-extrabold text-[#F43F8E]">
                      {corporateAnalytics.avgRecoveryBracket}
                    </div>
                  </div>
                </div>

                <div className="phoenix-surface overflow-x-auto rounded-2xl p-5">
                  <table className="w-full min-w-[540px] text-left text-xs">
                    <thead className="border-b border-white/[0.08] text-[#9CA3AF]">
                      <tr>
                        <th className="pb-3 font-semibold">Department Cohort (k≥15)</th>
                        <th className="pb-3 font-semibold">Participants</th>
                        <th className="pb-3 font-semibold">Weekly Active</th>
                        <th className="pb-3 font-semibold">Mobility Breaks</th>
                        <th className="pb-3 font-semibold">Burnout Risk Tier</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] font-mono-tabular">
                      {corporateAnalytics.departments.map(dept => (
                        <tr key={dept.department}>
                          <td className="py-3 font-sans font-semibold text-[#FAF8F5]">
                            {dept.department}
                          </td>
                          <td className="py-3 text-[#D1D5DB]">{dept.cohortSize}</td>
                          <td className="py-3 font-bold text-[#34D399]">{dept.weeklyActivePct}%</td>
                          <td className="py-3 text-[#FAF8F5]">{dept.avgMobilityBreaksPct}%</td>
                          <td className="py-3 font-sans font-semibold text-[#F43F8E]">
                            {dept.burnoutRiskLabel}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {launchedWorkout && (
        <WorkoutPlayerModal
          workout={launchedWorkout}
          videoAdminRecords={videoAdminRecords}
          onClose={() => setLaunchedWorkout(null)}
          onComplete={(workout, completedExercises, feedback, notes) => {
            onLogWorkout(workout, completedExercises, feedback, notes);
            setLaunchedWorkout(null);
          }}
        />
      )}
    </div>
  );
};
