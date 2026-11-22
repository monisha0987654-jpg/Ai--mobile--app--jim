import React, { useEffect, useMemo, useState } from 'react';
import {
  Cpu,
  Crown,
  Dumbbell,
  Flame,
  MessageSquare,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react';
import type {
  CoachMemory,
  Meal,
  NutritionLog,
  Profile,
  RecoveryCheckin,
  Workout,
  WorkoutLog,
} from '@/types/database';
import type { ExerciseVideoAdminRecord } from '@/lib/exercise-database';
import { computeRecoveryScore, pickWorkoutForToday } from '@/lib/workout-utils';
import { WORKOUTS_SEED } from '@/lib/workouts-seed';
import type { MealSlot } from '@/lib/food-catalog';
import {
  createNutritionLogForDate,
  FREE_TIER_LIMITS,
  getDayIndex,
  getLocalDateKey,
  loadAppState,
  recalculateNutritionTotals,
  resetAppState,
  saveAppState,
  type AppState,
  type FitnessCircleState,
  type FormAnalysisRecord,
} from '@/lib/storage';
import { TodayView } from '@/components/TodayView';
import { WorkoutsView } from '@/components/WorkoutsView';
import { FuelView } from '@/components/FuelView';
import { RecoverView } from '@/components/RecoverView';
import { CoachView } from '@/components/CoachView';
import { ProgressProfileView } from '@/components/ProgressProfileView';
import { IntelligenceLabView } from '@/components/IntelligenceLabView';
import { OnboardingModal } from '@/components/OnboardingModal';
import { PaywallModal } from '@/components/PaywallModal';

export type TabKey =
  | 'home'
  | 'workouts'
  | 'nutrition'
  | 'coach'
  | 'intelligence'
  | 'progress';

const NAV_ITEMS: { key: TabKey; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { key: 'home', label: 'Home', shortLabel: 'Home', icon: <Flame className="h-[18px] w-[18px]" /> },
  { key: 'workouts', label: 'Workouts', shortLabel: 'Workout', icon: <Dumbbell className="h-[18px] w-[18px]" /> },
  { key: 'nutrition', label: 'Nutrition', shortLabel: 'Nutrition', icon: <Utensils className="h-[18px] w-[18px]" /> },
  { key: 'coach', label: 'AI Coach', shortLabel: 'AI Coach', icon: <MessageSquare className="h-[18px] w-[18px]" /> },
  { key: 'intelligence', label: 'Intelligence Lab', shortLabel: 'AI Lab', icon: <Cpu className="h-4 w-4" /> },
  { key: 'progress', label: 'Progress', shortLabel: 'Progress', icon: <TrendingUp className="h-[18px] w-[18px]" /> },
];

export function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [paywallReason, setPaywallReason] = useState<string | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const todayKey = getLocalDateKey();
  const latestRecovery = state.recoveryCheckins[0] ?? null;
  const isProUnlocked = Boolean(state.profile.is_pro || state.profile.pro_test_mode);

  const todaysWorkout = useMemo(
    () =>
      pickWorkoutForToday(
        WORKOUTS_SEED,
        state.profile,
        getDayIndex(),
        state.workoutLogs,
        latestRecovery,
      ),
    [state.profile, state.workoutLogs, latestRecovery],
  );

  const todaysNutrition = useMemo(
    () =>
      state.nutritionLogsByDate[todayKey] ??
      createNutritionLogForDate(state.profile, todayKey),
    [state.nutritionLogsByDate, state.profile, todayKey],
  );

  const openPaywall = (reason: string) => {
    setPaywallReason(reason);
    setShowPaywall(true);
  };

  const handleLogWorkout = (
    workout: Workout,
    completedExercises: string[],
    feedback: string,
    notes: string,
  ) => {
    const now = new Date().toISOString();
    const newLog: WorkoutLog = {
      id: `wlog-${Date.now()}`,
      user_id: state.profile.id,
      workout_id: workout.id,
      workout_name: workout.name,
      completed_exercises: completedExercises,
      duration_min: workout.duration_min,
      difficulty: workout.difficulty,
      difficulty_feedback: feedback,
      completion_pct: Math.round(
        (completedExercises.length / Math.max(1, workout.exercises.length)) * 100,
      ),
      notes: notes || null,
      completed_at: now,
      created_at: now,
    };

    const updatedMemories = upsertMemory(
      state.memories,
      state.profile.id,
      'last_workout_feedback',
      feedback,
    );

    setState(prev => ({
      ...prev,
      workoutLogs: [newLog, ...prev.workoutLogs],
      memories: updatedMemories,
    }));
  };

  const handleUpdateNutrition = (nextLog: NutritionLog) => {
    const recalculated = recalculateNutritionTotals(nextLog);
    setState(prev => ({
      ...prev,
      nutritionLogsByDate: {
        ...prev.nutritionLogsByDate,
        [todayKey]: recalculated,
      },
    }));
  };

  const handleLogAnalyzedMeal = (slot: MealSlot, meal: Meal): boolean => {
    const current =
      state.nutritionLogsByDate[todayKey] ??
      createNutritionLogForDate(state.profile, todayKey);
    const loggedCount = current.meals.filter(m => m.completed).length;
    const existingIdx = current.meals.findIndex(m => m.meal_type === slot);
    const replacingLogged = existingIdx >= 0 && Boolean(current.meals[existingIdx]?.completed);

    if (
      meal.completed &&
      !replacingLogged &&
      !isProUnlocked &&
      loggedCount >= FREE_TIER_LIMITS.maxDailyMealsLogged
    ) {
      openPaywall(
        `Free plan allows logging up to ${FREE_TIER_LIMITS.maxDailyMealsLogged} meals per day. Unlock Pro for unlimited daily Smart Plate logs.`,
      );
      return false;
    }

    const nextMeals =
      existingIdx >= 0
        ? current.meals.map((m, i) => (i === existingIdx ? meal : m))
        : [...current.meals, meal];

    handleUpdateNutrition({ ...current, meals: nextMeals });
    return true;
  };

  const handleApplyBudgetDayPlan = (meals: Meal[]) => {
    const current =
      state.nutritionLogsByDate[todayKey] ??
      createNutritionLogForDate(state.profile, todayKey);
    handleUpdateNutrition({ ...current, meals });
  };

  const handleToggleMission = (missionId: string) => {
    setState(prev => {
      const exists = prev.joinedMissionIds.includes(missionId);
      return {
        ...prev,
        joinedMissionIds: exists
          ? prev.joinedMissionIds.filter(id => id !== missionId)
          : [...prev.joinedMissionIds, missionId],
      };
    });
  };

  const handleSaveFormSession = (record: FormAnalysisRecord) => {
    setState(prev => ({
      ...prev,
      formSessions: [record, ...prev.formSessions].slice(0, 20),
    }));
  };

  const handleUpdateCircleState = (next: FitnessCircleState) => {
    setState(prev => ({
      ...prev,
      circleState: next,
    }));
  };

  const handleToggleCorporateConsent = () => {
    setState(prev => ({
      ...prev,
      corporateConsentOptIn: !prev.corporateConsentOptIn,
    }));
  };

  const handleUpdateVideoAdminRecord = (
    exerciseName: string,
    next: ExerciseVideoAdminRecord,
  ) => {
    setState(prev => ({
      ...prev,
      videoAdminRecords: {
        ...prev.videoAdminRecords,
        [exerciseName]: next,
      },
    }));
  };

  const handleSaveRecovery = (input: {
    energy: number;
    sleep_quality: number;
    soreness: number;
    stress: number;
    notes: string;
  }) => {
    const score = computeRecoveryScore(input);
    const now = new Date().toISOString();
    const checkin: RecoveryCheckin = {
      id: `rec-${Date.now()}`,
      user_id: state.profile.id,
      energy: input.energy,
      sleep_quality: input.sleep_quality,
      soreness: input.soreness,
      stress: input.stress,
      recovery_score: score,
      notes: input.notes || null,
      checkin_date: todayKey,
      created_at: now,
    };
    setState(prev => ({
      ...prev,
      recoveryCheckins: [checkin, ...prev.recoveryCheckins],
    }));
  };

  const handleSaveMemory = (key: string, value: unknown) => {
    setState(prev => ({
      ...prev,
      memories: upsertMemory(prev.memories, prev.profile.id, key, value),
    }));
  };

  const handleSaveProfile = (nextProfile: Profile) => {
    const regeneratedLog = createNutritionLogForDate(nextProfile, todayKey);
    const existingWater = todaysNutrition.water_consumed_ml;
    setState(prev => ({
      ...prev,
      profile: nextProfile,
      nutritionLogsByDate: {
        ...prev.nutritionLogsByDate,
        [todayKey]: recalculateNutritionTotals({
          ...regeneratedLog,
          water_consumed_ml: existingWater,
        }),
      },
    }));
  };

  const handleAddProgress = (entry: {
    weight_kg: number;
    body_fat_pct: number | null;
    waist_cm: number | null;
    notes: string;
  }) => {
    const now = new Date().toISOString();
    setState(prev => ({
      ...prev,
      profile: {
        ...prev.profile,
        weight_kg: entry.weight_kg,
        updated_at: now,
      },
      progressEntries: [
        ...prev.progressEntries,
        {
          id: `prog-${Date.now()}`,
          user_id: prev.profile.id,
          weight_kg: entry.weight_kg,
          body_fat_pct: entry.body_fat_pct,
          muscle_mass_kg: null,
          waist_cm: entry.waist_cm,
          chest_cm: null,
          notes: entry.notes || null,
          entry_date: todayKey,
          created_at: now,
        },
      ],
    }));
  };

  const handleIncrementCoachMessage = () => {
    setState(prev => {
      const sameDay = prev.dailyUsage?.date === todayKey;
      const count = sameDay ? prev.dailyUsage.coach_messages_sent + 1 : 1;
      return {
        ...prev,
        dailyUsage: { date: todayKey, coach_messages_sent: count },
      };
    });
  };

  const handleSubscribePro = (sku: string) => {
    setState(prev => ({
      ...prev,
      profile: {
        ...prev.profile,
        is_pro: true,
        subscription_sku: sku,
        updated_at: new Date().toISOString(),
      },
    }));
    setShowPaywall(false);
  };

  const handleToggleTestMode = () => {
    setState(prev => ({
      ...prev,
      profile: {
        ...prev.profile,
        pro_test_mode: !prev.profile.pro_test_mode,
        updated_at: new Date().toISOString(),
      },
    }));
  };

  const handleResetDemo = () => {
    setState(resetAppState());
  };

  const currentNav = NAV_ITEMS.find(n => n.key === activeTab) ?? NAV_ITEMS[0];
  const messagesUsedToday =
    state.dailyUsage?.date === todayKey ? state.dailyUsage.coach_messages_sent : 0;

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAF8F5] lg:flex">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-white/[0.08] lg:bg-[#0E0F13]/95 lg:px-5 lg:py-6">
        <div className="space-y-8">
          <div className="flex items-center gap-3 px-2">
            <img
              src="/icon.png"
              alt="TRANSFORM AI"
              className="h-9 w-9 rounded-xl border border-white/15 object-cover shadow-lg shadow-[#E11D74]/15"
            />
            <div>
              <span className="font-display block text-base font-extrabold tracking-tight text-[#FAF8F5] whitespace-nowrap">
                TRANSFORM <span className="text-[#E11D74]">AI</span>
              </span>
              <span className="block text-[10px] font-semibold tracking-wider text-[#9CA3AF]">
                BEYOND FITNESS · V24
              </span>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map(item => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap transition ${
                    active
                      ? 'border border-[#E11D74]/30 bg-gradient-to-r from-[#E11D74]/20 to-[#A855F7]/10 text-[#FAF8F5] shadow-md shadow-[#E11D74]/10'
                      : 'border border-transparent text-[#9CA3AF] hover:bg-white/[0.04] hover:text-[#FAF8F5]'
                  }`}
                >
                  <span className={active ? 'text-[#F43F8E]' : 'text-[#6B7280]'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('progress')}
          className="phoenix-surface rounded-2xl p-4 text-left transition hover:border-white/20"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-[#FAF8F5]">
              {state.profile.name ?? 'Athlete'}
            </span>
            <span className="text-[11px] font-bold text-[#F43F8E]">
              {isProUnlocked ? 'PRO' : 'FREE'}
            </span>
          </div>
          <div className="mt-1 text-xs capitalize text-[#9CA3AF]">
            {state.profile.goal.replace('_', ' ')} · {state.profile.training_location}
          </div>
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean 3-Zone Top Bar */}
        <header className="phoenix-glass-bar sticky top-0 z-30 flex h-14 items-center justify-between gap-8 px-4 sm:px-8">
          <div className="flex items-center gap-2.5 lg:hidden">
            <img
              src="/icon.png"
              alt="TRANSFORM AI"
              className="h-7 w-7 rounded-lg border border-white/10 object-cover"
            />
            <span className="font-display text-sm font-extrabold tracking-tight text-[#FAF8F5] whitespace-nowrap shrink-0">
              TRANSFORM <span className="text-[#E11D74]">AI</span>
            </span>
          </div>

          <span className="hidden text-sm font-medium text-[#C0C6D4] lg:inline whitespace-nowrap shrink-0">
            {currentNav.label}
          </span>

          {!isProUnlocked ? (
            <button
              type="button"
              onClick={() =>
                openPaywall('Upgrade to Pro for ₹299/month to unlock all workouts, meals & unlimited Gemini coaching.')
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-4 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 shadow-lg shadow-[#E11D74]/20 transition hover:brightness-110"
            >
              <Crown className="h-3.5 w-3.5" />
              <span>Upgrade Pro</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowRecoveryModal(true)}
              className="min-h-[38px] rounded-xl border border-[#E11D74]/40 bg-[#E11D74]/10 px-4 py-1.5 text-xs font-semibold text-[#F43F8E] whitespace-nowrap shrink-0 transition hover:bg-[#E11D74]/20"
            >
              Log Check-In
            </button>
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-8 lg:pb-12">
          {activeTab === 'home' && (
            <TodayView
              profile={state.profile}
              todaysWorkout={todaysWorkout}
              allWorkouts={WORKOUTS_SEED}
              latestRecovery={latestRecovery}
              recentLogs={state.workoutLogs}
              nutritionLog={todaysNutrition}
              memories={state.memories}
              videoAdminRecords={state.videoAdminRecords}
              onLogWorkout={handleLogWorkout}
              onOpenOnboarding={() => setShowOnboarding(true)}
              onOpenRecovery={() => setShowRecoveryModal(true)}
              onJumpToWorkouts={() => setActiveTab('workouts')}
              onJumpToFuel={() => setActiveTab('nutrition')}
              onJumpToCoach={() => setActiveTab('coach')}
              onJumpToLab={() => setActiveTab('intelligence')}
              onJumpToProgress={() => setActiveTab('progress')}
            />
          )}

          {activeTab === 'workouts' && (
            <WorkoutsView
              profile={state.profile}
              workouts={WORKOUTS_SEED}
              workoutLogs={state.workoutLogs}
              isProUnlocked={isProUnlocked}
              videoAdminRecords={state.videoAdminRecords}
              onUpdateVideoAdminRecord={handleUpdateVideoAdminRecord}
              onOpenPaywall={openPaywall}
              onLogWorkout={handleLogWorkout}
            />
          )}

          {activeTab === 'nutrition' && (
            <FuelView
              profile={state.profile}
              nutritionLog={todaysNutrition}
              isProUnlocked={isProUnlocked}
              onOpenPaywall={openPaywall}
              onUpdateNutrition={handleUpdateNutrition}
              onLogAnalyzedMeal={handleLogAnalyzedMeal}
            />
          )}

          {activeTab === 'coach' && (
            <CoachView
              profile={state.profile}
              latestRecovery={latestRecovery}
              recentLogs={state.workoutLogs}
              nutritionLog={todaysNutrition}
              todaysWorkoutName={todaysWorkout?.name ?? null}
              memories={state.memories}
              messagesUsedToday={messagesUsedToday}
              isProUnlocked={isProUnlocked}
              onIncrementMessageCount={handleIncrementCoachMessage}
              onOpenPaywall={openPaywall}
              onSaveMemory={handleSaveMemory}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'intelligence' && (
            <IntelligenceLabView
              profile={state.profile}
              workouts={WORKOUTS_SEED}
              workoutLogs={state.workoutLogs}
              recoveryHistory={state.recoveryCheckins}
              nutritionLog={todaysNutrition}
              progressEntries={state.progressEntries}
              memories={state.memories}
              joinedMissionIds={state.joinedMissionIds}
              formSessions={state.formSessions}
              circleState={state.circleState}
              corporateConsentOptIn={state.corporateConsentOptIn}
              videoAdminRecords={state.videoAdminRecords}
              onLogWorkout={handleLogWorkout}
              onLogAnalyzedMeal={handleLogAnalyzedMeal}
              onApplyBudgetDayPlan={handleApplyBudgetDayPlan}
              onToggleMission={handleToggleMission}
              onSaveFormSession={handleSaveFormSession}
              onUpdateCircleState={handleUpdateCircleState}
              onToggleCorporateConsent={handleToggleCorporateConsent}
              onOpenRecoveryModal={() => setShowRecoveryModal(true)}
            />
          )}

          {activeTab === 'progress' && (
            <ProgressProfileView
              profile={state.profile}
              workoutLogs={state.workoutLogs}
              recoveryHistory={state.recoveryCheckins}
              progressEntries={state.progressEntries}
              isProUnlocked={isProUnlocked}
              onToggleTestMode={handleToggleTestMode}
              onOpenPaywall={openPaywall}
              onOpenOnboarding={() => setShowOnboarding(true)}
              onSaveProfile={handleSaveProfile}
              onAddProgress={handleAddProgress}
              onResetDemo={handleResetDemo}
            />
          )}
        </main>
      </div>

      {/* Mobile 6-Tab Bottom Thumb Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="phoenix-glass-bar fixed bottom-0 left-0 right-0 z-30 grid h-16 grid-cols-6 items-center border-t border-white/[0.08] px-1 lg:hidden"
      >
        {NAV_ITEMS.map(tab => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[10px] font-semibold tracking-tight whitespace-nowrap transition ${
                active ? 'text-[#F43F8E]' : 'text-[#9CA3AF]'
              }`}
            >
              {tab.icon}
              <span>{tab.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Onboarding & Profile Setup Modal */}
      {showOnboarding && (
        <OnboardingModal
          profile={state.profile}
          onClose={() => setShowOnboarding(false)}
          onComplete={nextProfile => {
            handleSaveProfile(nextProfile);
            setShowOnboarding(false);
          }}
        />
      )}

      {/* Pro Paywall Modal */}
      {showPaywall && (
        <PaywallModal
          reason={paywallReason}
          onClose={() => setShowPaywall(false)}
          onSubscribePro={handleSubscribePro}
          onEnableTestMode={() => {
            if (!state.profile.pro_test_mode) {
              handleToggleTestMode();
            }
            setShowPaywall(false);
          }}
        />
      )}

      {/* Recovery & Mobility Modal */}
      {showRecoveryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6">
          <div className="phoenix-surface max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl p-5 sm:p-7">
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h2 className="text-lg font-bold text-[#FAF8F5]">Readiness Check-In &amp; Mobility</h2>
              <button
                type="button"
                onClick={() => setShowRecoveryModal(false)}
                aria-label="Close check-in"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <RecoverView
              latestRecovery={latestRecovery}
              history={state.recoveryCheckins}
              onSaveCheckin={input => {
                handleSaveRecovery(input);
                setShowRecoveryModal(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function upsertMemory(
  memories: CoachMemory[],
  userId: string,
  key: string,
  value: unknown,
): CoachMemory[] {
  const now = new Date().toISOString();
  const existing = memories.find(m => m.memory_key === key);
  if (existing) {
    return memories.map(m =>
      m.memory_key === key ? { ...m, memory_value: value, updated_at: now } : m,
    );
  }
  return [
    ...memories,
    {
      id: `mem-${Date.now()}`,
      user_id: userId,
      memory_type: 'preference',
      memory_key: key,
      memory_value: value,
      created_at: now,
      updated_at: now,
    },
  ];
}

export default App;
