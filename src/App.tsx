import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signOut,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Cloud,
  Cpu,
  Crown,
  Dumbbell,
  Flame,
  Loader2,
  LogOut,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react';
import type {
  CoachMemory,
  FitnessLevel,
  Meal,
  NutritionLog,
  Profile,
  ProgressEntry,
  RecoveryCheckin,
  Workout,
  WorkoutLog,
} from '@/types/database';
import type { ExerciseVideoAdminRecord } from '@/lib/exercise-database';
import type { StoredPhysiqueBlueprint } from '@/types/physique';
import type { CelebrityProfile } from '@/types/celebrity';
import type { ProfessionalReviewItem, SafetyScreeningProfile } from '@/types/safety';
import { buildCelebrityWorkoutBlueprint } from '@/lib/celebrity-library';
import { validateNutritionPlan } from '@/lib/nutrition-validation';
import {
  DEFAULT_PROFESSIONAL_REVIEW_ITEMS,
  mergeProfessionalReviews,
} from '@/lib/professional-review';
import { evaluateSafetyScreening, normalizeSafetyScreening } from '@/lib/safety-screening';
import {
  applyExerciseStudySignal,
  type ExerciseStudySignal,
} from '@/lib/exercise-mastery';
import {
  computeTransformationDna,
} from '@/lib/transformation-dna';
import {
  buildWorkspaceBackupJson,
  parseAndValidateWorkspaceBackup,
  type BackupRestoreResult,
} from '@/lib/backup-recovery';
import { computeRecoveryScore, pickAndValidateWorkoutForToday } from '@/lib/workout-utils';
import {
  computeProfileBaseTargets,
  evaluateBioFeedbackLoop,
  type BioFeedbackStrategy,
} from '@/lib/biofeedback-engine';
import { WORKOUTS_SEED } from '@/lib/workouts-seed';
import type { MealSlot } from '@/lib/food-catalog';
import {
  buildDefaultProfile,
  createNutritionLogForDate,
  DEFAULT_DAILY_HABITS,
  enforceNutritionLogSafety,
  FREE_TIER_LIMITS,
  IS_FREE_BETA_MODE,
  getDayIndex,
  getLocalDateKey,
  recalculateNutritionLogForTargets,
  recalculateNutritionTotals,
  type AppState,
  type DailyHabitsRecord,
  type FitnessCircleState,
  type FormAnalysisRecord,
  type PersonalRecord,
  type ProgressPhoto,
  type WearableMetric,
  type WeeklyAiReport,
} from '@/lib/storage';
import { mergeWearableMetrics } from '@/lib/health-connect';
import { auth, authenticatedFetch, browserPopupRedirectResolver } from '@/lib/firebase';
import {
  bootstrapAuthenticatedUserCloud,
  clearLocalUnmigratedState,
  deletePersonalRecordCloud,
  deleteProgressPhotoCloud,
  deleteWorkoutPlanCloud,
  fetchUserSubscriptionCloud,
  loadAllUserCloudData,
  mergePendingLocalDataIntoCloud,
  saveCircleNoteCloud,
  saveCoachMemoryCloud,
  saveCoachMessageCloud,
  saveDailyHabitsCloud,
  saveDailyUsageCloud,
  saveExerciseMasteryCloud,
  saveFormSessionCloud,
  saveGovernanceReviewCloud,
  saveLegalAcceptanceCloud,
  saveNutritionLogCloud,
  savePersonalRecordCloud,
  savePhysiqueBlueprintCloud,
  saveProgressEntryCloud,
  saveRecoveryCheckinCloud,
  saveSafetyScreeningCloud,
  saveUserProfile,
  saveVideoOverrideCloud,
  saveWearableMetricCloud,
  saveWeeklyReportCloud,
  saveWorkoutLogCloud,
  saveWorkoutPlanCloud,
  subscribeUserProfileDoc,
  uploadAndSaveProgressPhotoCloud,
  type CloudCoachMessage,
  type PendingLocalMigrationSummary,
  type ServerSubscriptionSnapshot,
} from '@/lib/cloud-store';
import { LEGAL_VERSIONS, type LegalPageKey } from '@/lib/legal-trust';
import { useDocumentMotionPauseSync, useMotionPreferences } from '@/lib/motion';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { AuthGate } from '@/components/AuthGate';
import { TodayView } from '@/components/TodayView';
import { WorkoutsView } from '@/components/WorkoutsView';
import { FuelView, type CelebrityFuelInspiration } from '@/components/FuelView';
import { RecoverView } from '@/components/RecoverView';
import { CoachView } from '@/components/CoachView';
import { ProgressProfileView } from '@/components/ProgressProfileView';
import { IntelligenceLabView } from '@/components/IntelligenceLabView';
import { PhysiqueArchitectView } from '@/components/PhysiqueArchitectView';
import { CelebrityLibraryView } from '@/components/CelebrityLibraryView';
import { OnboardingModal } from '@/components/OnboardingModal';
import { PaywallModal } from '@/components/PaywallModal';
import { SafetyScreeningModal } from '@/components/SafetyScreeningModal';
import { LegalTrustPages } from '@/components/LegalTrustPages';

export type TabKey =
  | 'home'
  | 'workouts'
  | 'architect'
  | 'celebrity'
  | 'nutrition'
  | 'coach'
  | 'intelligence'
  | 'progress'
  | 'legal';

const NAV_ITEMS: { key: TabKey; label: string; shortLabel: string; icon: React.ReactNode; showOnMobileBar?: boolean }[] = [
  { key: 'home', label: 'Home', shortLabel: 'Home', icon: <Flame className="h-[18px] w-[18px]" />, showOnMobileBar: true },
  { key: 'workouts', label: 'Workouts', shortLabel: 'Workout', icon: <Dumbbell className="h-[18px] w-[18px]" />, showOnMobileBar: true },
  { key: 'architect', label: 'Physique Architect', shortLabel: 'Architect', icon: <Target className="h-[18px] w-[18px]" />, showOnMobileBar: true },
  { key: 'celebrity', label: 'Celebrity Library', shortLabel: 'Celebs', icon: <BookOpen className="h-[18px] w-[18px]" />, showOnMobileBar: false },
  { key: 'nutrition', label: 'Nutrition', shortLabel: 'Fuel', icon: <Utensils className="h-[18px] w-[18px]" />, showOnMobileBar: true },
  { key: 'coach', label: 'AI Coach', shortLabel: 'Coach', icon: <MessageSquare className="h-[18px] w-[18px]" />, showOnMobileBar: true },
  { key: 'intelligence', label: 'Intelligence Lab', shortLabel: 'Lab', icon: <Cpu className="h-4 w-4" />, showOnMobileBar: true },
  { key: 'progress', label: 'Progress', shortLabel: 'Progress', icon: <TrendingUp className="h-[18px] w-[18px]" />, showOnMobileBar: true },
  { key: 'legal', label: 'Trust & Legal', shortLabel: 'Legal', icon: <ShieldCheck className="h-[18px] w-[18px]" />, showOnMobileBar: false },
];

function createEmptyShellState(): AppState {
  const profile = buildDefaultProfile();
  const today = getLocalDateKey();
  const initialScreening = normalizeSafetyScreening(null, profile.food_preferences ?? []);
  return {
    profile,
    recoveryCheckins: [],
    workoutLogs: [],
    savedWorkoutPlans: [],
    nutritionLogsByDate: {
      [today]: createNutritionLogForDate(profile, today, initialScreening),
    },
    habitsByDate: {
      [today]: { ...DEFAULT_DAILY_HABITS },
    },
    memories: [],
    progressEntries: [],
    progressPhotos: [],
    personalRecords: [],
    latestWeeklyReport: null,
    dailyUsage: { date: today, coach_messages_sent: 0 },
    joinedMissionIds: ['mission-consistency-7'],
    formSessions: [],
    circleState: {
      activeCircleName: 'Mumbai Morning Strength Club',
      inviteCode: 'PHX-9042',
      shareStreakOnly: true,
      posts: [],
    },
    videoAdminRecords: {},
    physiqueBlueprint: null,
    safetyScreening: initialScreening,
    professionalReviews: DEFAULT_PROFESSIONAL_REVIEW_ITEMS.map(item => ({ ...item })),
    wearableMetrics: [],
    exerciseMastery: {},
  };
}

function parseCloudErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string | null };
    if (parsed && typeof parsed.error === 'string') {
      return parsed.path ? `${parsed.error} (${parsed.path})` : parsed.error;
    }
  } catch {
    // Plain error string
  }
  return raw || 'Cloud synchronization failed.';
}

export function App() {
  useDocumentMotionPauseSync();
  const { canAnimate } = useMotionPreferences();
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authRefreshTick, setAuthRefreshTick] = useState(0);
  const [redirectAuthError, setRedirectAuthError] = useState<unknown>(null);

  const [state, setState] = useState<AppState>(() => createEmptyShellState());
  const [coachMessages, setCoachMessages] = useState<CloudCoachMessage[]>([]);
  const [savedWorkoutPlans, setSavedWorkoutPlans] = useState<Workout[]>([]);

  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);

  const [autoMigratedCount, setAutoMigratedCount] = useState(0);
  const [pendingMigration, setPendingMigration] = useState<PendingLocalMigrationSummary | null>(null);
  const [mergingLocal, setMergingLocal] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [legalPage, setLegalPage] = useState<LegalPageKey>('privacy');
  const [legalPaywallOverlayPage, setLegalPaywallOverlayPage] = useState<LegalPageKey | null>(null);
  const [subscriptionSnapshot, setSubscriptionSnapshot] = useState<ServerSubscriptionSnapshot | null>(null);
  const [celebrityNutritionContext, setCelebrityNutritionContext] =
    useState<CelebrityFuelInspiration | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [openSafetyGovernanceTick, setOpenSafetyGovernanceTick] = useState(0);
  const [paywallReason, setPaywallReason] = useState<string | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: canAnimate ? 'smooth' : 'auto' });
  }, [activeTab, canAnimate]);

  useEffect(() => {
    let active = true;
    void getRedirectResult(auth, browserPopupRedirectResolver)
      .then(result => {
        if (active && result?.user) {
          setRedirectAuthError(null);
        }
      })
      .catch(err => {
        if (active) {
          setRedirectAuthError(err);
        }
      });

    const unsub = onAuthStateChanged(auth, user => {
      setAuthUser(user);
      setAuthChecked(true);
      if (user) {
        setRedirectAuthError(null);
      } else {
        setState(createEmptyShellState());
        setCoachMessages([]);
        setSavedWorkoutPlans([]);
        setCloudReady(false);
        setCloudLoading(false);
        setCloudError(null);
        setSyncWarning(null);
        setAutoMigratedCount(0);
        setPendingMigration(null);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const hydrateCloudWorkspace = useCallback(async (user: User) => {
    setCloudLoading(true);
    setCloudReady(false);
    setCloudError(null);
    setSyncWarning(null);
    try {
      if (!user.emailVerified) {
        await user.reload().catch(() => undefined);
      }
      if (user.emailVerified) {
        const tokenRes = await user.getIdTokenResult();
        if (tokenRes?.claims?.email_verified !== true) {
          await user.getIdToken(true);
        }
      }
      const result = await bootstrapAuthenticatedUserCloud(user);
      setState(result.appState);
      setCoachMessages(result.coachMessages);
      setSavedWorkoutPlans(result.savedWorkoutPlans);
      setAutoMigratedCount(result.autoMigratedCount);
      setPendingMigration(result.pendingMigration);
      setCloudReady(true);
    } catch (err) {
      setCloudError(parseCloudErrorMessage(err));
      setCloudReady(false);
    } finally {
      setCloudLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authChecked || !authUser || !authUser.emailVerified) return;
    void hydrateCloudWorkspace(authUser);
  }, [authChecked, authUser?.uid, authUser?.emailVerified, authRefreshTick, hydrateCloudWorkspace]);

  // Real-time multi-tab profile sync + server subscription snapshot
  useEffect(() => {
    if (!cloudReady || !authUser || !authUser.emailVerified) return;
    let active = true;
    let unsub: (() => void) | null = null;

    void fetchUserSubscriptionCloud(authUser.uid)
      .then(snapshot => {
        if (active) setSubscriptionSnapshot(snapshot);
      })
      .catch(() => {
        if (active) setSubscriptionSnapshot(null);
      })
      .finally(() => {
        if (!active) return;
        unsub = subscribeUserProfileDoc(authUser.uid, updatedProfile => {
          if (!active) return;
          setState(prev => ({
            ...prev,
            profile: updatedProfile,
          }));
        });
      });

    return () => {
      active = false;
      unsub?.();
    };
  }, [cloudReady, authUser?.uid, authUser?.emailVerified]);

  const runCloudWrite = useCallback(async (task: Promise<unknown>, actionLabel: string) => {
    try {
      await task;
    } catch (err) {
      setSyncWarning(`Cloud sync issue while ${actionLabel}: ${parseCloudErrorMessage(err)}`);
    }
  }, []);

  const activeUid = authUser?.uid ?? null;
  const activeEmail = authUser?.email ?? null;

  const todayKey = getLocalDateKey();
  const latestSleepHours = useMemo(() => {
    const mem = state.memories.find(m => m.memory_key === 'latest_sleep_hours');
    return typeof mem?.memory_value === 'number' && Number.isFinite(mem.memory_value)
      ? mem.memory_value
      : null;
  }, [state.memories]);

  const bioFeedbackStrategy: BioFeedbackStrategy = useMemo(() => {
    const mem = state.memories.find(m => m.memory_key === 'biofeedback_strategy');
    if (mem?.memory_value === 'kcal' || mem?.memory_value === 'steps') {
      return mem.memory_value;
    }
    return 'none';
  }, [state.memories]);

  const rawLatestRecovery = state.recoveryCheckins[0] ?? null;
  const latestRecovery = useMemo<RecoveryCheckin | null>(() => {
    if (!rawLatestRecovery) return null;
    const resolvedSleep =
      typeof rawLatestRecovery.sleep_hours === 'number'
        ? rawLatestRecovery.sleep_hours
        : latestSleepHours;
    if (resolvedSleep === null || resolvedSleep === undefined) return rawLatestRecovery;
    return {
      ...rawLatestRecovery,
      sleep_hours: resolvedSleep,
    };
  }, [rawLatestRecovery, latestSleepHours]);

  // Server-verified entitlement only — client test mode removed
  const isProUnlocked = Boolean(state.profile.is_pro);
  const hasBetaFeatureAccess = isProUnlocked || IS_FREE_BETA_MODE;

  const safetyScreening = useMemo(
    () => normalizeSafetyScreening(state.safetyScreening, state.profile.food_preferences ?? []),
    [state.safetyScreening, state.profile.food_preferences],
  );

  const safetyEvaluation = useMemo(
    () =>
      evaluateSafetyScreening(
        safetyScreening,
        state.profile,
        state.physiqueBlueprint?.config.injuriesAndRestrictions ?? [],
      ),
    [safetyScreening, state.profile, state.physiqueBlueprint?.config.injuriesAndRestrictions],
  );

  const professionalReviews = useMemo(
    () => mergeProfessionalReviews(state.professionalReviews),
    [state.professionalReviews],
  );

  const { workout: todaysWorkout, report: todaysValidation } = useMemo(
    () =>
      pickAndValidateWorkoutForToday(
        WORKOUTS_SEED,
        state.profile,
        getDayIndex(),
        state.workoutLogs,
        latestRecovery,
        safetyScreening,
        state.wearableMetrics ?? [],
      ),
    [state.profile, state.workoutLogs, latestRecovery, safetyScreening, state.wearableMetrics],
  );

  const todaysNutrition = useMemo(() => {
    const raw =
      state.nutritionLogsByDate[todayKey] ??
      createNutritionLogForDate(state.profile, todayKey, safetyScreening);
    return enforceNutritionLogSafety(raw, state.profile, safetyScreening);
  }, [state.nutritionLogsByDate, state.profile, todayKey, safetyScreening]);

  const todaysNutritionReport = useMemo(
    () =>
      validateNutritionPlan({
        profile: {
          ...state.profile,
          food_preferences: Array.from(
            new Set([
              ...(state.profile.food_preferences ?? []),
              ...safetyScreening.allergiesAndIntolerances,
            ]),
          ),
        },
        meals: todaysNutrition.meals,
        caloriesTarget: todaysNutrition.calories_target,
        proteinTargetG: todaysNutrition.protein_target_g,
        safetyScreening,
      }).report,
    [state.profile, safetyScreening, todaysNutrition],
  );

  const todaysHabits = useMemo(
    () => state.habitsByDate?.[todayKey] ?? DEFAULT_DAILY_HABITS,
    [state.habitsByDate, todayKey],
  );

  const bioFeedbackReport = useMemo(
    () =>
      evaluateBioFeedbackLoop({
        profile: state.profile,
        progressEntries: state.progressEntries,
        nutritionLogsByDate: state.nutritionLogsByDate,
        workoutLogs: state.workoutLogs,
        safetyEvaluation,
        safetyScreening,
        activeStrategy: bioFeedbackStrategy,
      }),
    [
      state.profile,
      state.progressEntries,
      state.nutritionLogsByDate,
      state.workoutLogs,
      safetyEvaluation,
      bioFeedbackStrategy,
    ],
  );

  const transformationDna = useMemo(
    () =>
      computeTransformationDna({
        profile: state.profile,
        workoutLogs: state.workoutLogs,
        recoveryCheckins: state.recoveryCheckins,
        nutritionLog: todaysNutrition,
        nutritionLogsByDate: state.nutritionLogsByDate,
        progressEntries: state.progressEntries,
        personalRecords: state.personalRecords,
        memories: state.memories,
        wearableMetrics: state.wearableMetrics ?? [],
        exerciseMastery: state.exerciseMastery ?? {},
        formSessions: state.formSessions,
        safetyEvaluation,
      }),
    [
      state.profile,
      state.workoutLogs,
      state.recoveryCheckins,
      todaysNutrition,
      state.nutritionLogsByDate,
      state.progressEntries,
      state.personalRecords,
      state.memories,
      state.wearableMetrics,
      state.exerciseMastery,
      state.formSessions,
      safetyEvaluation,
    ],
  );

  const openPaywall = (reason: string) => {
    if (IS_FREE_BETA_MODE) return;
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
    const uid = activeUid ?? state.profile.id;
    const newLog: WorkoutLog = {
      id: `wlog-${Date.now()}`,
      user_id: uid,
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
      uid,
      'last_workout_feedback',
      feedback,
    );
    const feedbackMemory = updatedMemories.find(m => m.memory_key === 'last_workout_feedback');

    setState(prev => ({
      ...prev,
      workoutLogs: [newLog, ...prev.workoutLogs],
      memories: updatedMemories,
    }));

    if (activeUid) {
      void runCloudWrite(saveWorkoutLogCloud(activeUid, newLog), 'saving workout log');
      if (feedbackMemory) {
        void runCloudWrite(saveCoachMemoryCloud(activeUid, feedbackMemory), 'updating coach memory');
      }
    }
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

    if (activeUid) {
      void runCloudWrite(saveNutritionLogCloud(activeUid, recalculated), 'saving nutrition log');
    }
  };

  const handleAddWater = (deltaMl: number) => {
    const current = enforceNutritionLogSafety(
      state.nutritionLogsByDate[todayKey] ??
        createNutritionLogForDate(state.profile, todayKey, safetyScreening),
      state.profile,
      safetyScreening,
    );
    handleUpdateNutrition({
      ...current,
      water_consumed_ml: Math.max(0, current.water_consumed_ml + deltaMl),
    });
  };

  const handleUpdateHabits = (nextHabits: DailyHabitsRecord) => {
    setState(prev => ({
      ...prev,
      habitsByDate: {
        ...(prev.habitsByDate ?? {}),
        [todayKey]: nextHabits,
      },
    }));

    if (activeUid) {
      void runCloudWrite(
        saveDailyHabitsCloud(activeUid, todayKey, nextHabits),
        'saving daily habits',
      );
    }
  };

  const handleLogAnalyzedMeal = (slot: MealSlot, meal: Meal): boolean => {
    const current = enforceNutritionLogSafety(
      state.nutritionLogsByDate[todayKey] ??
        createNutritionLogForDate(state.profile, todayKey, safetyScreening),
      state.profile,
      safetyScreening,
    );
    const loggedCount = current.meals.filter(m => m.completed).length;
    const existingIdx = current.meals.findIndex(m => m.meal_type === slot);
    const replacingLogged = existingIdx >= 0 && Boolean(current.meals[existingIdx]?.completed);

    if (
      meal.completed &&
      !replacingLogged &&
      !hasBetaFeatureAccess &&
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
      createNutritionLogForDate(state.profile, todayKey, safetyScreening);
    const safeApplied = enforceNutritionLogSafety(
      { ...current, meals },
      state.profile,
      safetyScreening,
    );
    handleUpdateNutrition(safeApplied);
  };

  const handleToggleMission = (missionId: string) => {
    const exists = state.joinedMissionIds.includes(missionId);
    const nextJoined = exists
      ? state.joinedMissionIds.filter(id => id !== missionId)
      : [...state.joinedMissionIds, missionId];

    setState(prev => ({
      ...prev,
      joinedMissionIds: nextJoined,
    }));

    if (activeUid) {
      void runCloudWrite(
        saveUserProfile(activeUid, activeEmail, state.profile, {
          joinedMissionIds: nextJoined,
        }),
        'saving challenge progress',
      );
    }
  };

  const handleSaveFormSession = (record: FormAnalysisRecord) => {
    setState(prev => ({
      ...prev,
      formSessions: [record, ...prev.formSessions].slice(0, 20),
    }));

    if (activeUid) {
      void runCloudWrite(saveFormSessionCloud(activeUid, record), 'saving form analysis');
    }
  };

  const handleUpdateCircleState = (next: FitnessCircleState) => {
    const prevPostIds = new Set(state.circleState.posts.map(p => p.id));
    const newlyAddedPost = next.posts.find(p => !prevPostIds.has(p.id));

    setState(prev => ({
      ...prev,
      circleState: next,
    }));

    if (activeUid) {
      if (newlyAddedPost) {
        void runCloudWrite(saveCircleNoteCloud(activeUid, newlyAddedPost), 'saving circle check-in');
      }
      void runCloudWrite(
        saveUserProfile(activeUid, activeEmail, state.profile, {
          circleName: next.activeCircleName,
          circleInviteCode: next.inviteCode,
          circleShareStreakOnly: next.shareStreakOnly,
        }),
        'updating circle settings',
      );
    }
  };

  const handleAddProgressPhoto = async (photo: Omit<ProgressPhoto, 'id'>) => {
    const newPhoto: ProgressPhoto = {
      ...photo,
      id: `pphoto-${Date.now()}`,
      storageBackend: 'firestore_compressed',
    };

    setState(prev => ({
      ...prev,
      progressPhotos: [newPhoto, ...(prev.progressPhotos ?? [])].slice(0, 12),
    }));

    if (!activeUid) return;

    setUploadingPhoto(true);
    try {
      const savedPhoto = await uploadAndSaveProgressPhotoCloud(activeUid, newPhoto);
      setState(prev => ({
        ...prev,
        progressPhotos: prev.progressPhotos.map(p => (p.id === newPhoto.id ? savedPhoto : p)),
      }));
    } catch (err) {
      setSyncWarning(`Cloud sync issue while saving progress photo: ${parseCloudErrorMessage(err)}`);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeleteProgressPhoto = (id: string) => {
    const targetPhoto = state.progressPhotos.find(p => p.id === id);
    setState(prev => ({
      ...prev,
      progressPhotos: (prev.progressPhotos ?? []).filter(p => p.id !== id),
    }));

    if (activeUid && targetPhoto) {
      void runCloudWrite(
        deleteProgressPhotoCloud(activeUid, targetPhoto),
        'deleting progress photo',
      );
    }
  };

  const handleAddPersonalRecord = (input: {
    exerciseName: string;
    weightKg: number;
    reps: number;
  }) => {
    const estimated1RmKg =
      input.reps <= 1
        ? input.weightKg
        : Math.round(input.weightKg * (1 + input.reps / 30) * 10) / 10;
    const record: PersonalRecord = {
      id: `pr-${Date.now()}`,
      exerciseName: input.exerciseName.trim(),
      weightKg: input.weightKg,
      reps: input.reps,
      estimated1RmKg,
      achievedAt: new Date().toISOString(),
    };

    setState(prev => ({
      ...prev,
      personalRecords: [record, ...(prev.personalRecords ?? [])].slice(0, 30),
    }));

    if (activeUid) {
      void runCloudWrite(savePersonalRecordCloud(activeUid, record), 'saving personal record');
    }
  };

  const handleDeletePersonalRecord = (id: string) => {
    setState(prev => ({
      ...prev,
      personalRecords: (prev.personalRecords ?? []).filter(pr => pr.id !== id),
    }));

    if (activeUid) {
      void runCloudWrite(deletePersonalRecordCloud(activeUid, id), 'deleting personal record');
    }
  };

  const handleSaveWeeklyReport = (report: WeeklyAiReport) => {
    setState(prev => ({
      ...prev,
      latestWeeklyReport: report,
    }));

    if (activeUid) {
      void runCloudWrite(saveWeeklyReportCloud(activeUid, report), 'saving weekly report');
    }
  };

  const handleSyncWearableMetrics = (metrics: WearableMetric[]) => {
    if (!Array.isArray(metrics) || metrics.length === 0) return;

    const todaySynced = metrics.find(m => m.metricDate === todayKey && m.stepsCount !== null);
    let updatedTodayHabits: DailyHabitsRecord | null = null;

    setState(prev => {
      const merged = mergeWearableMetrics(prev.wearableMetrics ?? [], metrics);
      let nextHabitsByDate = prev.habitsByDate ?? {};
      if (todaySynced && todaySynced.stepsCount !== null) {
        const currentToday = nextHabitsByDate[todayKey] ?? { ...DEFAULT_DAILY_HABITS };
        updatedTodayHabits = {
          ...currentToday,
          stepsCount: Math.max(currentToday.stepsCount, todaySynced.stepsCount),
        };
        nextHabitsByDate = {
          ...nextHabitsByDate,
          [todayKey]: updatedTodayHabits,
        };
      }
      return {
        ...prev,
        wearableMetrics: merged,
        habitsByDate: nextHabitsByDate,
      };
    });

    if (activeUid) {
      for (const m of metrics.slice(0, 60)) {
        void runCloudWrite(saveWearableMetricCloud(activeUid, m), 'syncing wearable metrics');
      }
      if (updatedTodayHabits) {
        void runCloudWrite(
          saveDailyHabitsCloud(activeUid, todayKey, updatedTodayHabits),
          'syncing wearable steps',
        );
      }
    }
  };

  const handleExerciseStudySignal = useCallback(
    (exerciseName: string, signal: ExerciseStudySignal) => {
      const { nextMap, updatedRecord } = applyExerciseStudySignal(
        state.exerciseMastery ?? {},
        exerciseName,
        signal,
      );
      setState(prev => ({
        ...prev,
        exerciseMastery: nextMap,
      }));

      if (activeUid) {
        void runCloudWrite(
          saveExerciseMasteryCloud(activeUid, updatedRecord),
          'saving exercise mastery progress',
        );
      }
    },
    [state.exerciseMastery, activeUid, runCloudWrite],
  );

  const handleExportWorkspaceBackup = () => {
    const { filename, json } = buildWorkspaceBackupJson(state, savedWorkoutPlans);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleImportWorkspaceBackup = async (
    rawJson: string,
  ): Promise<BackupRestoreResult['summary']> => {
    const { nextState, summary } = parseAndValidateWorkspaceBackup(rawJson, state);
    setState(nextState);
    if ((nextState.savedWorkoutPlans ?? []).length > 0) {
      setSavedWorkoutPlans(prev => {
        const merged = new Map<string, Workout>();
        for (const p of prev) merged.set(p.id, p);
        for (const p of nextState.savedWorkoutPlans ?? []) merged.set(p.id, p);
        return Array.from(merged.values());
      });
    }

    if (activeUid) {
      const tasks: Promise<unknown>[] = [
        saveUserProfile(activeUid, activeEmail, nextState.profile, {
          joinedMissionIds: nextState.joinedMissionIds,
        }),
      ];
      for (const w of nextState.workoutLogs.slice(0, 60)) {
        tasks.push(saveWorkoutLogCloud(activeUid, w));
      }
      for (const pr of nextState.personalRecords.slice(0, 30)) {
        tasks.push(savePersonalRecordCloud(activeUid, pr));
      }
      for (const entry of nextState.progressEntries.slice(0, 60)) {
        tasks.push(saveProgressEntryCloud(activeUid, entry));
      }
      for (const rec of nextState.recoveryCheckins.slice(0, 60)) {
        tasks.push(saveRecoveryCheckinCloud(activeUid, rec));
      }
      for (const m of (nextState.wearableMetrics ?? []).slice(0, 60)) {
        tasks.push(saveWearableMetricCloud(activeUid, m));
      }
      for (const mas of Object.values(nextState.exerciseMastery ?? {})) {
        tasks.push(saveExerciseMasteryCloud(activeUid, mas));
      }
      for (const mem of nextState.memories) {
        tasks.push(saveCoachMemoryCloud(activeUid, mem));
      }
      for (const nLog of Object.values(nextState.nutritionLogsByDate).slice(0, 14)) {
        tasks.push(saveNutritionLogCloud(activeUid, nLog));
      }
      void runCloudWrite(Promise.allSettled(tasks), 'restoring workspace backup to Firestore');
    }

    return summary;
  };

  const handleChangeFitnessLevel = (level: FitnessLevel) => {
    const nextProfile: Profile = {
      ...state.profile,
      fitness_level: level,
      updated_at: new Date().toISOString(),
    };
    setState(prev => ({
      ...prev,
      profile: nextProfile,
    }));

    if (activeUid) {
      void runCloudWrite(
        saveUserProfile(activeUid, activeEmail, nextProfile),
        'updating fitness level',
      );
    }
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

    if (activeUid) {
      void runCloudWrite(
        saveVideoOverrideCloud(activeUid, exerciseName, next),
        'saving video audit override',
      );
    }
  };

  const handleSaveRecovery = (input: {
    energy: number;
    sleep_quality: number;
    sleep_hours?: number;
    soreness: number;
    stress: number;
    notes: string;
  }) => {
    const score = computeRecoveryScore(input);
    const now = new Date().toISOString();
    const uid = activeUid ?? state.profile.id;
    const sleepNotePart =
      typeof input.sleep_hours === 'number' && Number.isFinite(input.sleep_hours)
        ? `Sleep: ${input.sleep_hours.toFixed(1)}h`
        : '';
    const trimmedNotes = input.notes.trim();
    const combinedNotes =
      sleepNotePart && !trimmedNotes.toLowerCase().includes('sleep:')
        ? trimmedNotes
          ? `${trimmedNotes} · ${sleepNotePart}`
          : sleepNotePart
        : trimmedNotes;

    const checkin: RecoveryCheckin = {
      id: `rec-${Date.now()}`,
      user_id: uid,
      energy: input.energy,
      sleep_quality: input.sleep_quality,
      sleep_hours: input.sleep_hours ?? null,
      soreness: input.soreness,
      stress: input.stress,
      recovery_score: score,
      notes: combinedNotes || null,
      checkin_date: todayKey,
      created_at: now,
    };

    const nextMemories =
      typeof input.sleep_hours === 'number' && Number.isFinite(input.sleep_hours)
        ? upsertMemory(state.memories, uid, 'latest_sleep_hours', input.sleep_hours)
        : state.memories;
    const sleepMem = nextMemories.find(m => m.memory_key === 'latest_sleep_hours');

    setState(prev => ({
      ...prev,
      recoveryCheckins: [checkin, ...prev.recoveryCheckins],
      memories: nextMemories,
    }));

    if (activeUid) {
      void runCloudWrite(saveRecoveryCheckinCloud(activeUid, checkin), 'saving recovery check-in');
      if (sleepMem && typeof input.sleep_hours === 'number') {
        void runCloudWrite(saveCoachMemoryCloud(activeUid, sleepMem), 'saving sleep duration');
      }
    }
  };

  const handleSaveMemory = (key: string, value: unknown) => {
    const uid = activeUid ?? state.profile.id;
    const updatedMemories = upsertMemory(state.memories, uid, key, value);
    const savedMem = updatedMemories.find(m => m.memory_key === key);

    setState(prev => ({
      ...prev,
      memories: updatedMemories,
    }));

    if (activeUid && savedMem) {
      void runCloudWrite(saveCoachMemoryCloud(activeUid, savedMem), 'saving coaching preference');
    }
  };

  const handleSaveProfile = (nextProfile: Profile) => {
    const normalizedProfile: Profile = {
      ...nextProfile,
      id: activeUid ?? nextProfile.id,
      updated_at: new Date().toISOString(),
    };
    const nextScreening = normalizeSafetyScreening(
      state.safetyScreening,
      normalizedProfile.food_preferences ?? [],
    );
    const nextSafetyEval = evaluateSafetyScreening(
      nextScreening,
      normalizedProfile,
      state.physiqueBlueprint?.config.injuriesAndRestrictions ?? [],
    );
    const regeneratedLog = createNutritionLogForDate(
      normalizedProfile,
      todayKey,
      nextScreening,
    );
    const nextBioReport = evaluateBioFeedbackLoop({
      profile: normalizedProfile,
      progressEntries: state.progressEntries,
      nutritionLogsByDate: state.nutritionLogsByDate,
      workoutLogs: state.workoutLogs,
      safetyEvaluation: nextSafetyEval,
      safetyScreening: nextScreening,
      activeStrategy: bioFeedbackStrategy,
    });
    const minSafeKcal = normalizedProfile.sex === 'female' ? 1200 : 1500;
    const applyBioOffset =
      bioFeedbackStrategy === 'kcal' &&
      !nextSafetyEval.blocksCalorieDeficit &&
      nextBioReport.canReduceCalories &&
      regeneratedLog.calories_target - 120 >= minSafeKcal;
    const existingWater = todaysNutrition.water_consumed_ml;
    const baseUpdatedLog: NutritionLog = {
      ...regeneratedLog,
      water_consumed_ml: existingWater,
    };
    const nextTodayNutrition = applyBioOffset
      ? recalculateNutritionLogForTargets(baseUpdatedLog, normalizedProfile, nextScreening, {
          caloriesTarget: regeneratedLog.calories_target - 120,
        })
      : enforceNutritionLogSafety(
          recalculateNutritionTotals(baseUpdatedLog),
          normalizedProfile,
          nextScreening,
        );

    setState(prev => ({
      ...prev,
      profile: normalizedProfile,
      safetyScreening: nextScreening,
      nutritionLogsByDate: {
        ...prev.nutritionLogsByDate,
        [todayKey]: nextTodayNutrition,
      },
    }));

    if (activeUid) {
      void runCloudWrite(
        saveUserProfile(activeUid, activeEmail, normalizedProfile).then(() =>
          saveNutritionLogCloud(activeUid, nextTodayNutrition),
        ),
        'saving profile preferences and nutrition targets',
      );
    }
  };

  const handleSelectBioFeedbackStrategy = (strategy: BioFeedbackStrategy) => {
    const uid = activeUid ?? state.profile.id;
    const resolved: BioFeedbackStrategy =
      strategy === 'kcal' && (!bioFeedbackReport.canReduceCalories || safetyEvaluation.blocksCalorieDeficit)
        ? 'steps'
        : strategy;
    const nextMemories = upsertMemory(state.memories, uid, 'biofeedback_strategy', resolved);
    const stratMem = nextMemories.find(m => m.memory_key === 'biofeedback_strategy');

    const baseTargets = computeProfileBaseTargets(state.profile, safetyScreening);
    const targetCalories =
      resolved === 'kcal' && bioFeedbackReport.canReduceCalories && !safetyEvaluation.blocksCalorieDeficit
        ? bioFeedbackReport.adjustedCaloriesTarget
        : baseTargets.calories;

    const currentLog =
      state.nutritionLogsByDate[todayKey] ??
      createNutritionLogForDate(state.profile, todayKey, safetyScreening);
    const updatedNutrition = recalculateNutritionLogForTargets(
      currentLog,
      state.profile,
      safetyScreening,
      {
        caloriesTarget: targetCalories,
        proteinTargetG: baseTargets.proteinG,
      },
    );

    setState(prev => ({
      ...prev,
      memories: nextMemories,
      nutritionLogsByDate: {
        ...prev.nutritionLogsByDate,
        [todayKey]: updatedNutrition,
      },
    }));

    if (activeUid) {
      if (stratMem) {
        void runCloudWrite(
          saveCoachMemoryCloud(activeUid, stratMem),
          'saving bio-feedback adaptation strategy',
        );
      }
      void runCloudWrite(
        saveNutritionLogCloud(activeUid, updatedNutrition),
        'updating adaptive calorie target',
      );
    }
  };

  const handleAddProgress = (entry: {
    weight_kg: number;
    body_fat_pct: number | null;
    waist_cm: number | null;
    notes: string;
  }) => {
    const now = new Date().toISOString();
    const uid = activeUid ?? state.profile.id;
    const nextProfile: Profile = {
      ...state.profile,
      weight_kg: entry.weight_kg,
      updated_at: now,
    };
    const nextSafetyEval = evaluateSafetyScreening(
      safetyScreening,
      nextProfile,
      state.physiqueBlueprint?.config.injuriesAndRestrictions ?? [],
    );
    const newEntry: ProgressEntry = {
      id: `prog-${Date.now()}`,
      user_id: uid,
      weight_kg: entry.weight_kg,
      body_fat_pct: entry.body_fat_pct,
      muscle_mass_kg: null,
      waist_cm: entry.waist_cm,
      chest_cm: null,
      notes: entry.notes || null,
      entry_date: todayKey,
      created_at: now,
    };

    const nextProgressEntries = [...state.progressEntries, newEntry];
    const evaluated = evaluateBioFeedbackLoop({
      profile: nextProfile,
      progressEntries: nextProgressEntries,
      nutritionLogsByDate: state.nutritionLogsByDate,
      workoutLogs: state.workoutLogs,
      safetyEvaluation: nextSafetyEval,
      safetyScreening,
      activeStrategy: bioFeedbackStrategy,
    });

    let nextMemories = state.memories;
    let nextTodayNutrition: NutritionLog | null = null;
    let autoStrategyMem: CoachMemory | undefined;
    let effectiveStrategyAfter = bioFeedbackStrategy;

    if (evaluated.stallDetected && bioFeedbackStrategy === 'none') {
      const autoStrategy: BioFeedbackStrategy = evaluated.canReduceCalories ? 'kcal' : 'steps';
      effectiveStrategyAfter = autoStrategy;
      nextMemories = upsertMemory(state.memories, uid, 'biofeedback_strategy', autoStrategy);
      autoStrategyMem = nextMemories.find(m => m.memory_key === 'biofeedback_strategy');
    }

    const useKcalReduction =
      effectiveStrategyAfter === 'kcal' &&
      evaluated.canReduceCalories &&
      !nextSafetyEval.blocksCalorieDeficit;

    const currentLog =
      state.nutritionLogsByDate[todayKey] ??
      createNutritionLogForDate(nextProfile, todayKey, safetyScreening);
    const recalculated = recalculateNutritionLogForTargets(
      currentLog,
      nextProfile,
      safetyScreening,
      useKcalReduction
        ? {
            caloriesTarget: evaluated.adjustedCaloriesTarget,
            proteinTargetG: evaluated.proteinPreservedG,
          }
        : undefined,
    );
    if (
      useKcalReduction ||
      entry.weight_kg !== state.profile.weight_kg ||
      recalculated.calories_target !== currentLog.calories_target ||
      recalculated.protein_target_g !== currentLog.protein_target_g
    ) {
      nextTodayNutrition = recalculated;
    }

    setState(prev => ({
      ...prev,
      profile: nextProfile,
      progressEntries: nextProgressEntries,
      memories: nextMemories,
      nutritionLogsByDate: nextTodayNutrition
        ? {
            ...prev.nutritionLogsByDate,
            [todayKey]: nextTodayNutrition,
          }
        : prev.nutritionLogsByDate,
    }));

    if (activeUid) {
      void runCloudWrite(
        saveUserProfile(activeUid, activeEmail, nextProfile).then(() => {
          const followUps: Promise<unknown>[] = [saveProgressEntryCloud(activeUid, newEntry)];
          if (autoStrategyMem) {
            followUps.push(saveCoachMemoryCloud(activeUid, autoStrategyMem));
          }
          if (nextTodayNutrition) {
            followUps.push(saveNutritionLogCloud(activeUid, nextTodayNutrition));
          }
          return Promise.all(followUps);
        }),
        'saving measurement entry and updating nutrition targets',
      );
    }
  };

  const handleIncrementCoachMessage = () => {
    const sameDay = state.dailyUsage?.date === todayKey;
    const nextCount = sameDay ? state.dailyUsage.coach_messages_sent + 1 : 1;

    setState(prev => ({
      ...prev,
      dailyUsage: { date: todayKey, coach_messages_sent: nextCount },
    }));

    if (activeUid) {
      void runCloudWrite(
        saveDailyUsageCloud(activeUid, todayKey, nextCount),
        'updating daily AI usage',
      );
    }
  };

  const handlePersistCoachMessage = useCallback(
    (msg: CloudCoachMessage) => {
      setCoachMessages(prev => {
        if (prev.some(m => m.id === msg.id)) return prev;
        return [...prev, msg];
      });

      if (activeUid) {
        void runCloudWrite(saveCoachMessageCloud(activeUid, msg), 'saving AI coach transcript');
      }
    },
    [activeUid, runCloudWrite],
  );

  const handleSaveWorkoutPlan = (workout: Workout) => {
    const cleanPlan: Workout = {
      ...workout,
      id: workout.id || `plan-${Date.now()}`,
      created_at: workout.created_at || new Date().toISOString(),
    };
    setSavedWorkoutPlans(prev => {
      const exists = prev.some(p => p.id === cleanPlan.id);
      return exists ? prev.map(p => (p.id === cleanPlan.id ? cleanPlan : p)) : [cleanPlan, ...prev];
    });

    if (activeUid) {
      void runCloudWrite(saveWorkoutPlanCloud(activeUid, cleanPlan), 'saving workout plan');
    }
  };

  const handleDeleteWorkoutPlan = (planId: string) => {
    setSavedWorkoutPlans(prev => prev.filter(p => p.id !== planId));
    if (activeUid) {
      void runCloudWrite(deleteWorkoutPlanCloud(activeUid, planId), 'deleting workout plan');
    }
  };

  const handleSavePhysiqueBlueprint = (next: StoredPhysiqueBlueprint) => {
    setState(prev => ({
      ...prev,
      physiqueBlueprint: next,
    }));
    if (activeUid) {
      void runCloudWrite(
        savePhysiqueBlueprintCloud(activeUid, next),
        'saving Physique Architect blueprint',
      );
    }
  };

  const handleSyncArchitectNutrition = (targets: {
    caloriesTarget: number;
    proteinTargetG: number;
    waterTargetMl: number;
  }) => {
    const current =
      state.nutritionLogsByDate[todayKey] ??
      createNutritionLogForDate(state.profile, todayKey, safetyScreening);
    const enforced = recalculateNutritionLogForTargets(
      current,
      state.profile,
      safetyScreening,
      {
        caloriesTarget: targets.caloriesTarget,
        proteinTargetG: targets.proteinTargetG,
        waterTargetMl: targets.waterTargetMl,
      },
    );
    handleUpdateNutrition(enforced);
  };

  const handleSaveSafetyScreening = (nextScreening: SafetyScreeningProfile) => {
    const mergedFoodPrefs = Array.from(
      new Set([...(nextScreening.allergiesAndIntolerances ?? [])]),
    );
    const nextProfile: Profile = {
      ...state.profile,
      food_preferences: mergedFoodPrefs,
      updated_at: new Date().toISOString(),
    };
    const baseLog = createNutritionLogForDate(nextProfile, todayKey, nextScreening);
    const nextTodayNutrition = enforceNutritionLogSafety(
      recalculateNutritionTotals({
        ...baseLog,
        water_consumed_ml: todaysNutrition.water_consumed_ml,
      }),
      nextProfile,
      nextScreening,
    );

    setState(prev => ({
      ...prev,
      profile: nextProfile,
      safetyScreening: nextScreening,
      nutritionLogsByDate: {
        ...prev.nutritionLogsByDate,
        [todayKey]: nextTodayNutrition,
      },
    }));
    setShowSafetyModal(false);

    if (activeUid) {
      void runCloudWrite(
        saveUserProfile(activeUid, activeEmail, nextProfile).then(() =>
          Promise.all([
            saveSafetyScreeningCloud(activeUid, nextScreening),
            saveNutritionLogCloud(activeUid, nextTodayNutrition),
          ]),
        ),
        'saving PAR-Q+ safety screening and nutrition plan',
      );
    }
  };

  const handleUpdateProfessionalReview = (nextItem: ProfessionalReviewItem) => {
    const updatedReviews = professionalReviews.map(item =>
      item.id === nextItem.id ? nextItem : item,
    );
    setState(prev => ({
      ...prev,
      professionalReviews: updatedReviews,
    }));

    if (activeUid) {
      void runCloudWrite(
        saveGovernanceReviewCloud(activeUid, nextItem),
        'saving professional review sign-off',
      );
    }
  };

  const handleOpenSafetyGovernance = () => {
    setActiveTab('intelligence');
    setOpenSafetyGovernanceTick(t => t + 1);
  };

  const savedCelebrityIds = useMemo<string[]>(() => {
    const raw = state.memories?.find(m => m.memory_key === 'saved_celebrity_ids')?.memory_value;
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
  }, [state.memories]);

  const handleToggleSaveCelebrity = (id: string) => {
    const next = savedCelebrityIds.includes(id)
      ? savedCelebrityIds.filter(item => item !== id)
      : [id, ...savedCelebrityIds].slice(0, 30);
    handleSaveMemory('saved_celebrity_ids', next);
  };

  const handleAskCoachAboutCelebrity = (celebrity: CelebrityProfile) => {
    handleSaveMemory(
      'inspired_celebrity_reference',
      `${celebrity.name} (${celebrity.industry}, Age ${celebrity.age}, ${celebrity.category})`,
    );
    setActiveTab('coach');
  };

  const handleAdoptCelebrityWorkout = (celebrity: CelebrityProfile) => {
    const plan = buildCelebrityWorkoutBlueprint(celebrity);
    handleSaveWorkoutPlan(plan);
    handleSaveMemory(
      'inspired_celebrity_reference',
      `${celebrity.name} (${celebrity.industry}, Age ${celebrity.age}, ${celebrity.category})`,
    );
    setActiveTab('workouts');
  };

  const handleExploreCelebrityNutrition = (celebrity: CelebrityProfile) => {
    setCelebrityNutritionContext({
      name: celebrity.name,
      dietaryStyle: celebrity.nutrition.dietaryStyle,
      filter: celebrity.nutrition.nutritionFocusTag,
    });
    handleSaveMemory(
      'inspired_celebrity_nutrition',
      `${celebrity.name} — ${celebrity.nutrition.dietaryStyle}`,
    );
    setActiveTab('nutrition');
  };

  const handleSaveProfilePatch = (patch: Partial<Profile>) => {
    handleSaveProfile({
      ...state.profile,
      ...patch,
    });
  };

  const openLegalPage = useCallback((page: LegalPageKey) => {
    setLegalPage(page);
    setActiveTab('legal');
  }, []);

  const handleRecordLegalAcceptance = useCallback(
    async (scope: 'registration' | 'checkout', version: string, acceptedAtIso: string) => {
      setState(prev => ({
        ...prev,
        profile:
          scope === 'checkout'
            ? {
                ...prev.profile,
                checkout_terms_accepted_version: version,
                checkout_terms_accepted_at: acceptedAtIso,
                updated_at: acceptedAtIso,
              }
            : {
                ...prev.profile,
                terms_accepted_version: version,
                terms_accepted_at: acceptedAtIso,
                privacy_accepted_version: LEGAL_VERSIONS.privacy,
                updated_at: acceptedAtIso,
              },
      }));

      if (activeUid) {
        await runCloudWrite(
          saveLegalAcceptanceCloud(
            activeUid,
            scope === 'checkout'
              ? {
                  checkoutTermsAcceptedVersion: version,
                  checkoutTermsAcceptedAtIso: acceptedAtIso,
                }
              : {
                  termsAcceptedVersion: version,
                  termsAcceptedAtIso: acceptedAtIso,
                  privacyAcceptedVersion: LEGAL_VERSIONS.privacy,
                },
          ),
          'recording legal policy acceptance',
        );
      }
    },
    [activeUid, runCloudWrite],
  );

  const handleRequestCancelSubscription = useCallback(
    async (reason: string): Promise<{ ok: boolean; message: string }> => {
      const res = await authenticatedFetch('/api/subscriptions/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      return {
        ok: res.ok,
        message:
          payload.message ||
          payload.error ||
          'Subscription cancellation is not available until a payment gateway is connected.',
      };
    },
    [],
  );

  const handleRefreshTodayTargets = () => {
    const baseTargets = computeProfileBaseTargets(state.profile, safetyScreening);
    const minSafeKcal = state.profile.sex === 'female' ? 1200 : 1500;
    const applyBioOffset =
      bioFeedbackStrategy === 'kcal' &&
      !safetyEvaluation.blocksCalorieDeficit &&
      bioFeedbackReport.canReduceCalories &&
      baseTargets.calories - 120 >= minSafeKcal;
    const currentLog =
      state.nutritionLogsByDate[todayKey] ??
      createNutritionLogForDate(state.profile, todayKey, safetyScreening);
    const freshToday = recalculateNutritionLogForTargets(
      currentLog,
      state.profile,
      safetyScreening,
      applyBioOffset
        ? {
            caloriesTarget: baseTargets.calories - 120,
            proteinTargetG: baseTargets.proteinG,
          }
        : undefined,
    );
    setState(prev => ({
      ...prev,
      nutritionLogsByDate: {
        ...prev.nutritionLogsByDate,
        [todayKey]: freshToday,
      },
    }));

    if (activeUid) {
      void runCloudWrite(
        saveNutritionLogCloud(activeUid, freshToday),
        'refreshing daily meal targets',
      );
    }
  };

  const handleMergePendingLocal = async () => {
    if (!authUser) return;
    setMergingLocal(true);
    setSyncWarning(null);
    try {
      const migratedCount = await mergePendingLocalDataIntoCloud(authUser);
      const reloaded = await loadAllUserCloudData(authUser.uid);
      setState(reloaded.appState);
      setCoachMessages(reloaded.coachMessages);
      setSavedWorkoutPlans(reloaded.savedWorkoutPlans);
      setPendingMigration(null);
      setAutoMigratedCount(migratedCount);
    } catch (err) {
      setSyncWarning(`Could not merge local records: ${parseCloudErrorMessage(err)}`);
    } finally {
      setMergingLocal(false);
    }
  };

  const handleDismissPendingLocal = () => {
    clearLocalUnmigratedState(authUser?.uid);
    setPendingMigration(null);
  };

  const handleSendPasswordReset = async () => {
    if (!authUser?.email) return;
    await sendPasswordResetEmail(auth, authUser.email, { url: window.location.origin });
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  // Gate 1: Waiting for Firebase Auth session hydration
  if (!authChecked) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#07080B] text-[#F8FAFC]">
        <AmbientBackdrop variant="auth" />
        <div className="relative z-10 flex flex-col items-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#D6B98C]" />
          <p className="mt-3 text-xs font-semibold tracking-wider text-[#94A3B8]">
            RESTORING CLOUD SESSION...
          </p>
        </div>
      </div>
    );
  }

  // Gate 2: Protected Application Routes — must be signed in AND email-verified
  if (!authUser || !authUser.emailVerified) {
    return (
      <AuthGate
        currentUser={authUser}
        onUserVerified={() => setAuthRefreshTick(t => t + 1)}
        initialAuthError={redirectAuthError}
      />
    );
  }

  // Gate 3: Hydrating user workspace from Cloud Firestore
  if (cloudLoading && !cloudReady) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#07080B] px-4 text-center text-[#F8FAFC]">
        <AmbientBackdrop variant="home" />
        <div className="relative z-10 flex flex-col items-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#D6B98C]" />
          <h2 className="mt-4 text-base font-extrabold text-[#F8FAFC]">
            Syncing {authUser.displayName || authUser.email}
          </h2>
          <p className="mt-1 max-w-sm text-xs text-[#94A3B8]">
            Loading your encrypted workouts, nutrition targets, progress timeline, and Aria AI coaching memory from Firestore...
          </p>
        </div>
      </div>
    );
  }

  // Gate 4: Cloud bootstrap failure recovery screen
  if (cloudError) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07080B] p-4 text-[#F8FAFC]">
        <AmbientBackdrop variant="auth" />
        <div className="phoenix-surface relative z-10 w-full max-w-md space-y-4 rounded-3xl p-6 text-center">
          <AlertCircle className="mx-auto h-9 w-9 text-[#F87171]" />
          <h2 className="text-lg font-extrabold text-[#F8FAFC]">Cloud Workspace Load Failed</h2>
          <p className="text-xs leading-relaxed text-[#FCA5A5]">{cloudError}</p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => void hydrateCloudWorkspace(authUser)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 text-xs font-bold text-[#050608] transition hover:brightness-110"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Retry Cloud Sync</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#0D0F14] px-4 text-xs font-semibold text-[#CBD5E1] hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentNav = NAV_ITEMS.find(n => n.key === activeTab) ?? NAV_ITEMS[0];
  const messagesUsedToday =
    state.dailyUsage?.date === todayKey ? state.dailyUsage.coach_messages_sent : 0;

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#07080B] text-[#F8FAFC] lg:flex">
      <AmbientBackdrop variant={activeTab === 'legal' ? 'progress' : activeTab} />

      {/* Desktop Sidebar Navigation */}
      <aside className="relative z-20 hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-white/[0.08] lg:bg-[#090B10]/85 lg:backdrop-blur-xl lg:px-5 lg:py-6">
        <div className="space-y-8">
          <div className="flex items-center gap-3 px-2">
            <img
              src="/icon.png"
              alt="TRANSFORM AI"
              className="h-9 w-9 rounded-xl border border-[#D6B98C]/30 object-cover shadow-lg shadow-black/60"
            />
            <span className="font-display text-base font-extrabold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0">
              TRANSFORM <span className="text-[#D6B98C]">AI</span>
            </span>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map(item => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`motion-btn-tactile relative flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap transition ${
                    active
                      ? 'border border-[#34D399]/35 bg-gradient-to-r from-[#10B981]/16 via-[#151822] to-[#D6B98C]/10 text-[#F8FAFC] shadow-md shadow-black/40'
                      : 'border border-transparent text-[#94A3B8] hover:bg-white/[0.04] hover:text-[#F8FAFC]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="motion-nav-indicator absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-gradient-to-b from-[#6EE7B7] to-[#10B981] shadow-[0_0_10px_#34D399]"
                    />
                  )}
                  <span className={active ? 'text-[#34D399]' : 'text-[#64748B]'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('progress')}
            className="luxury-surface w-full rounded-2xl p-4 text-left transition hover:border-[#D6B98C]/30"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-semibold text-[#F8FAFC]">
                {state.profile.name ?? 'Athlete'}
              </span>
              <span className="text-[11px] font-bold tracking-wide text-[#D6B98C]">
                {isProUnlocked ? 'PRO' : IS_FREE_BETA_MODE ? 'BETA' : 'FREE'}
              </span>
            </div>
            <div className="mt-1 text-xs capitalize text-[#94A3B8]">
              {state.profile.goal.replace('_', ' ')} · {state.profile.training_location}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold text-[#34D399]">
              <Cloud className="h-3 w-3" />
              <span className="truncate">{authUser.email}</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#07080B]/80 px-3 text-xs font-semibold text-[#94A3B8] transition hover:border-white/25 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Clean 3-Zone Top Bar */}
        <header className="luxury-glass-bar sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-white/[0.06] px-4 sm:px-8">
          <div className="flex items-center gap-2.5 lg:hidden">
            <img
              src="/icon.png"
              alt="TRANSFORM AI"
              className="h-7 w-7 rounded-lg border border-[#D6B98C]/30 object-cover"
            />
            <span className="font-display text-sm font-extrabold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0">
              TRANSFORM <span className="text-[#D6B98C]">AI</span>
            </span>
          </div>

          <span className="hidden text-sm font-semibold tracking-tight text-[#CBD5E1] lg:inline whitespace-nowrap shrink-0">
            {currentNav.label}
          </span>

          <div className="flex items-center gap-2">
            {!isProUnlocked && !IS_FREE_BETA_MODE ? (
              <button
                type="button"
                onClick={() =>
                  openPaywall('Upgrade to Pro for ₹299/month to unlock all workouts, meals & unlimited Gemini coaching.')
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D6B98C] to-[#B89768] px-4 py-1.5 text-xs font-bold text-[#07080B] whitespace-nowrap shrink-0 shadow-lg shadow-black/40 transition hover:brightness-110"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>Upgrade Pro</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowRecoveryModal(true)}
                className="min-h-[38px] rounded-xl border border-[#34D399]/35 bg-[#10B981]/12 px-4 py-1.5 text-xs font-semibold text-[#34D399] whitespace-nowrap shrink-0 transition hover:bg-[#10B981]/20"
              >
                Log Check-In
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-white/10 bg-[#0D0F14] text-[#94A3B8] hover:text-white lg:hidden"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 pb-24 pt-6 sm:px-8 lg:pb-12">
          {/* Cloud Write Warning Banner */}
          {syncWarning && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#FBBF24]/35 bg-[#FBBF24]/10 px-4 py-3 text-xs text-[#FDE68A]">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#FBBF24]" />
                <span>{syncWarning}</span>
              </div>
              <button
                type="button"
                onClick={() => setSyncWarning(null)}
                className="rounded-lg px-2 py-1 text-[11px] font-bold hover:bg-white/10"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Auto-Migration Confirmation Banner */}
          {autoMigratedCount > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#34D399]/35 bg-[#34D399]/10 px-4 py-3 text-xs text-[#A7F3D0]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
                <span>
                  Migrated <strong>{autoMigratedCount}</strong> local fitness record
                  {autoMigratedCount === 1 ? '' : 's'} securely into your cloud account.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAutoMigratedCount(0)}
                className="rounded-lg px-2 py-1 text-[11px] font-bold hover:bg-white/10"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Safe Duplicate-Free Pending Local Data Merge Prompt */}
          {pendingMigration && (
            <div className="phoenix-surface flex flex-col justify-between gap-3 rounded-2xl border border-[#D6B98C]/35 p-4 sm:flex-row sm:items-center">
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[#D6B98C]">
                  <Sparkles className="h-4 w-4" />
                  <span>Previous Local Fitness Data Found on This Device</span>
                </div>
                <p className="text-[#CBD5E1]">
                  Merge {pendingMigration.workoutLogsCount} workouts, {pendingMigration.nutritionDaysCount} meal logs,{' '}
                  {pendingMigration.personalRecordsCount} PRs, and {pendingMigration.progressEntriesCount} measurements without overwriting existing cloud entries?
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={mergingLocal}
                  onClick={() => void handleMergePendingLocal()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-4 text-xs font-bold text-[#050608] disabled:opacity-50"
                >
                  {mergingLocal ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>Merge Missing Records</span>
                </button>
                <button
                  type="button"
                  disabled={mergingLocal}
                  onClick={handleDismissPendingLocal}
                  className="min-h-[38px] rounded-xl border border-white/15 px-3 text-xs font-semibold text-[#94A3B8] hover:text-white"
                >
                  Discard Local Copy
                </button>
              </div>
            </div>
          )}

          {/* Clinical Medical Clearance Hold Banner */}
          {safetyEvaluation.blocksUnrestrictedTraining && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/12 px-4 py-3.5 text-xs text-rose-100">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                <div>
                  <span className="font-bold text-white">Medical Clearance Hold Active: </span>
                  <span className="text-rose-100/90">{safetyEvaluation.referralSummary}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowSafetyModal(true)}
                  className="rounded-lg bg-rose-400 px-3 py-1.5 text-[11px] font-bold text-[#07080B] hover:bg-rose-300 transition whitespace-nowrap shrink-0"
                >
                  Review Screening
                </button>
                <button
                  type="button"
                  onClick={handleOpenSafetyGovernance}
                  className="rounded-lg border border-white/20 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/10 transition whitespace-nowrap shrink-0"
                >
                  Safety Details
                </button>
              </div>
            </div>
          )}

          <div key={activeTab} className="motion-screen-enter">
            {activeTab === 'home' && (
              <TodayView
                profile={state.profile}
                todaysWorkout={todaysWorkout}
                allWorkouts={WORKOUTS_SEED}
                latestRecovery={latestRecovery}
                recentLogs={state.workoutLogs}
                nutritionLog={todaysNutrition}
                habits={todaysHabits}
                stepsTarget={bioFeedbackReport.effectiveStepTarget}
                memories={state.memories}
                videoAdminRecords={state.videoAdminRecords}
                physiqueBlueprint={state.physiqueBlueprint ?? null}
                safetyScreening={safetyScreening}
                safetyEvaluation={safetyEvaluation}
                todaysValidation={todaysValidation}
                transformationDna={transformationDna}
                exerciseMastery={state.exerciseMastery ?? {}}
                personalRecords={state.personalRecords}
                formSessions={state.formSessions}
                onExerciseStudySignal={handleExerciseStudySignal}
                onOpenSafetyScreening={() => setShowSafetyModal(true)}
                onLogWorkout={handleLogWorkout}
                onUpdateHabits={handleUpdateHabits}
                onAddWater={handleAddWater}
                onOpenOnboarding={() => setShowOnboarding(true)}
                onOpenRecovery={() => setShowRecoveryModal(true)}
                onJumpToWorkouts={() => setActiveTab('workouts')}
                onJumpToFuel={() => setActiveTab('nutrition')}
                onJumpToCoach={() => setActiveTab('coach')}
                onJumpToLab={() => setActiveTab('intelligence')}
                onJumpToProgress={() => setActiveTab('progress')}
                onJumpToArchitect={() => setActiveTab('architect')}
                onJumpToCelebrity={() => setActiveTab('celebrity')}
              />
            )}

            {activeTab === 'workouts' && (
              <WorkoutsView
                profile={state.profile}
                workouts={WORKOUTS_SEED}
                savedWorkoutPlans={savedWorkoutPlans}
                todaysAdaptedWorkout={todaysWorkout}
                workoutLogs={state.workoutLogs}
                latestRecovery={latestRecovery}
                memories={state.memories}
                isProUnlocked={hasBetaFeatureAccess}
                videoAdminRecords={state.videoAdminRecords}
                safetyScreening={safetyScreening}
                safetyEvaluation={safetyEvaluation}
                transformationDna={transformationDna}
                exerciseMastery={state.exerciseMastery ?? {}}
                personalRecords={state.personalRecords}
                formSessions={state.formSessions}
                onExerciseStudySignal={handleExerciseStudySignal}
                onOpenSafetyScreening={() => setShowSafetyModal(true)}
                onOpenLegalTrust={() => openLegalPage('terms')}
                onUpdateVideoAdminRecord={handleUpdateVideoAdminRecord}
                onChangeFitnessLevel={handleChangeFitnessLevel}
                onSaveWorkoutPlan={handleSaveWorkoutPlan}
                onDeleteWorkoutPlan={handleDeleteWorkoutPlan}
                onOpenPaywall={openPaywall}
                onJumpToArchitect={() => setActiveTab('architect')}
                onJumpToCelebrity={() => setActiveTab('celebrity')}
                onLogWorkout={handleLogWorkout}
              />
            )}

            {activeTab === 'celebrity' && (
              <CelebrityLibraryView
                savedCelebrityIds={savedCelebrityIds}
                videoAdminRecords={state.videoAdminRecords}
                onToggleSaveCelebrity={handleToggleSaveCelebrity}
                onAskCoachAboutCelebrity={handleAskCoachAboutCelebrity}
                onAdoptCelebrityWorkout={handleAdoptCelebrityWorkout}
                onExploreCelebrityNutrition={handleExploreCelebrityNutrition}
              />
            )}

            {activeTab === 'architect' && (
              <PhysiqueArchitectView
                profile={state.profile}
                workoutLogs={state.workoutLogs}
                recoveryHistory={state.recoveryCheckins}
                progressEntries={state.progressEntries}
                progressPhotos={state.progressPhotos}
                personalRecords={state.personalRecords}
                latestWeeklyReport={state.latestWeeklyReport}
                nutritionLog={todaysNutrition}
                memories={state.memories}
                videoAdminRecords={state.videoAdminRecords}
                storedBlueprint={state.physiqueBlueprint ?? null}
                safetyScreening={safetyScreening}
                safetyEvaluation={safetyEvaluation}
                isProUnlocked={hasBetaFeatureAccess}
                onOpenPaywall={openPaywall}
                onOpenSafetyScreening={() => setShowSafetyModal(true)}
                onOpenLegalTrust={() => openLegalPage('terms')}
                onSaveBlueprint={handleSavePhysiqueBlueprint}
                onSaveWorkoutPlan={handleSaveWorkoutPlan}
                onLogWorkout={handleLogWorkout}
                onSyncNutritionTargets={handleSyncArchitectNutrition}
                onSaveProfileFromArchitect={handleSaveProfilePatch}
                onNavigateTab={setActiveTab}
                onOpenRecoveryModal={() => setShowRecoveryModal(true)}
              />
            )}

            {activeTab === 'nutrition' && (
              <FuelView
                profile={state.profile}
                nutritionLog={todaysNutrition}
                nutritionLogsByDate={state.nutritionLogsByDate}
                isProUnlocked={hasBetaFeatureAccess}
                celebrityInspiration={celebrityNutritionContext}
                safetyScreening={safetyScreening}
                safetyEvaluation={safetyEvaluation}
                transformationDna={transformationDna}
                onOpenSafetyScreening={() => setShowSafetyModal(true)}
                onOpenLegalTrust={() => openLegalPage('terms')}
                onClearCelebrityInspiration={() => setCelebrityNutritionContext(null)}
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
                nutritionLogsByDate={state.nutritionLogsByDate}
                habits={todaysHabits}
                personalRecords={state.personalRecords}
                todaysWorkoutName={todaysWorkout?.name ?? null}
                memories={state.memories}
                physiqueBlueprint={state.physiqueBlueprint ?? null}
                safetyScreening={safetyScreening}
                safetyEvaluation={safetyEvaluation}
                transformationDna={transformationDna}
                onOpenSafetyScreening={() => setShowSafetyModal(true)}
                onOpenLegalTrust={() => openLegalPage('terms')}
                messagesUsedToday={messagesUsedToday}
                isProUnlocked={hasBetaFeatureAccess}
                persistedMessages={coachMessages}
                onPersistCoachMessage={handlePersistCoachMessage}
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
                nutritionLogsByDate={state.nutritionLogsByDate}
                progressEntries={state.progressEntries}
                personalRecords={state.personalRecords}
                latestWeeklyReport={state.latestWeeklyReport}
                memories={state.memories}
                joinedMissionIds={state.joinedMissionIds}
                formSessions={state.formSessions}
                circleState={state.circleState}
                videoAdminRecords={state.videoAdminRecords}
                safetyScreening={safetyScreening}
                safetyEvaluation={safetyEvaluation}
                professionalReviews={professionalReviews}
                todaysValidation={todaysValidation}
                nutritionReport={todaysNutritionReport}
                wearableMetrics={state.wearableMetrics ?? []}
                transformationDna={transformationDna}
                openSafetyGovernanceTick={openSafetyGovernanceTick}
                onOpenSafetyScreening={() => setShowSafetyModal(true)}
                onUpdateProfessionalReview={handleUpdateProfessionalReview}
                onLogWorkout={handleLogWorkout}
                onLogAnalyzedMeal={handleLogAnalyzedMeal}
                onApplyBudgetDayPlan={handleApplyBudgetDayPlan}
                onToggleMission={handleToggleMission}
                onSaveFormSession={handleSaveFormSession}
                onUpdateCircleState={handleUpdateCircleState}
                onSaveWeeklyReport={handleSaveWeeklyReport}
                onOpenRecoveryModal={() => setShowRecoveryModal(true)}
                onJumpToArchitect={() => setActiveTab('architect')}
              />
            )}

            {activeTab === 'progress' && (
              <ProgressProfileView
                profile={state.profile}
                workoutLogs={state.workoutLogs}
                recoveryHistory={state.recoveryCheckins}
                progressEntries={state.progressEntries}
                progressPhotos={state.progressPhotos}
                personalRecords={state.personalRecords}
                latestWeeklyReport={state.latestWeeklyReport}
                nutritionLog={todaysNutrition}
                nutritionLogsByDate={state.nutritionLogsByDate}
                isProUnlocked={hasBetaFeatureAccess}
                subscriptionSnapshot={subscriptionSnapshot}
                safetyScreening={safetyScreening}
                safetyEvaluation={safetyEvaluation}
                onOpenSafetyScreening={() => setShowSafetyModal(true)}
                onOpenSafetyGovernance={handleOpenSafetyGovernance}
                onOpenLegalPage={openLegalPage}
                onAcceptCurrentTerms={() =>
                  handleRecordLegalAcceptance(
                    'registration',
                    LEGAL_VERSIONS.terms,
                    new Date().toISOString(),
                  )
                }
                onRequestCancelSubscription={handleRequestCancelSubscription}
                onOpenPaywall={openPaywall}
                onOpenOnboarding={() => setShowOnboarding(true)}
                onSaveProfile={handleSaveProfile}
                onAddProgress={handleAddProgress}
                onAddProgressPhoto={handleAddProgressPhoto}
                onDeleteProgressPhoto={handleDeleteProgressPhoto}
                onAddPersonalRecord={handleAddPersonalRecord}
                onDeletePersonalRecord={handleDeletePersonalRecord}
                onSaveWeeklyReport={handleSaveWeeklyReport}
                onRefreshTargets={handleRefreshTodayTargets}
                bioFeedbackReport={bioFeedbackReport}
                onSelectBioFeedbackStrategy={handleSelectBioFeedbackStrategy}
                accountEmail={authUser.email}
                onSignOut={() => void handleSignOut()}
                onSendPasswordReset={handleSendPasswordReset}
                uploadingPhoto={uploadingPhoto}
                wearableMetrics={state.wearableMetrics ?? []}
                onSyncWearableMetrics={handleSyncWearableMetrics}
                transformationDna={transformationDna}
                exerciseMastery={state.exerciseMastery ?? {}}
                formSessions={state.formSessions}
                onExportWorkspaceBackup={handleExportWorkspaceBackup}
                onImportWorkspaceBackup={handleImportWorkspaceBackup}
              />
            )}

            {activeTab === 'legal' && (
              <LegalTrustPages
                initialPage={legalPage}
                onSelectPage={setLegalPage}
                accountEmail={authUser.email}
                accountUid={authUser.uid}
                termsAcceptedVersion={state.profile.terms_accepted_version}
                termsAcceptedAt={state.profile.terms_accepted_at}
                checkoutTermsAcceptedVersion={state.profile.checkout_terms_accepted_version}
                checkoutTermsAcceptedAt={state.profile.checkout_terms_accepted_at}
                onAcceptCurrentTerms={() =>
                  void handleRecordLegalAcceptance(
                    'registration',
                    LEGAL_VERSIONS.terms,
                    new Date().toISOString(),
                  )
                }
                onSendPasswordReset={handleSendPasswordReset}
                onExportWorkspaceBackup={handleExportWorkspaceBackup}
                onOpenSubscriptionSection={
                  IS_FREE_BETA_MODE ? undefined : () => setActiveTab('progress')
                }
              />
            )}
          </div>

          {/* Global Customer Trust, Legal & Support Footer Links */}
          <footer className="mt-8 border-t border-white/[0.08] pt-5 text-center text-[11px] text-[#94A3B8]">
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              <button type="button" onClick={() => openLegalPage('privacy')} className="hover:text-white">
                Privacy Policy
              </button>
              <button type="button" onClick={() => openLegalPage('terms')} className="hover:text-white">
                Terms &amp; Conditions
              </button>
              <button type="button" onClick={() => openLegalPage('cancellation')} className="hover:text-white">
                Cancellation Policy
              </button>
              <button type="button" onClick={() => openLegalPage('refund')} className="hover:text-white">
                Refund Policy
              </button>
              <button
                type="button"
                onClick={() => openLegalPage('support')}
                className="font-semibold text-[#D6B98C] hover:text-white"
              >
                Customer Support
              </button>
            </div>
            <p className="mt-2 text-[10px] text-[#64748B]">
              AI fitness &amp; nutrition outputs are educational guidance only and not a substitute for professional medical advice.
            </p>
          </footer>
        </main>
      </div>

      {/* Mobile 7-Tab Bottom Thumb Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="luxury-glass-bar fixed bottom-0 left-0 right-0 z-30 grid h-16 grid-cols-7 items-center border-t border-white/[0.08] px-0.5 lg:hidden"
      >
        {NAV_ITEMS.filter(tab => tab.showOnMobileBar !== false).map(tab => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`motion-btn-tactile relative flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1 text-[9.5px] font-semibold tracking-tight whitespace-nowrap ${
                active ? 'text-[#34D399]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="motion-nav-indicator absolute top-0 left-1/2 h-[2.5px] w-6 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#10B981] to-[#6EE7B7] shadow-[0_0_8px_#34D399]"
                />
              )}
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
            if (!safetyScreening.completedAt) {
              setShowSafetyModal(true);
            }
          }}
        />
      )}

      {/* Pro Paywall Modal (disabled during free beta) */}
      {!IS_FREE_BETA_MODE && showPaywall && (
        <PaywallModal
          reason={paywallReason}
          existingCheckoutAcceptedVersion={state.profile.checkout_terms_accepted_version}
          existingCheckoutAcceptedAt={state.profile.checkout_terms_accepted_at}
          onClose={() => setShowPaywall(false)}
          onOpenLegalPage={page => setLegalPaywallOverlayPage(page)}
          onRecordCheckoutAcceptance={(version, acceptedAtIso) =>
            handleRecordLegalAcceptance('checkout', version, acceptedAtIso)
          }
        />
      )}

      {!IS_FREE_BETA_MODE && legalPaywallOverlayPage && (
        <LegalTrustPages
          isModal
          initialPage={legalPaywallOverlayPage}
          accountEmail={authUser.email}
          accountUid={authUser.uid}
          termsAcceptedVersion={state.profile.terms_accepted_version}
          termsAcceptedAt={state.profile.terms_accepted_at}
          checkoutTermsAcceptedVersion={state.profile.checkout_terms_accepted_version}
          checkoutTermsAcceptedAt={state.profile.checkout_terms_accepted_at}
          onAcceptCurrentTerms={() =>
            void handleRecordLegalAcceptance(
              'registration',
              LEGAL_VERSIONS.terms,
              new Date().toISOString(),
            )
          }
          onSendPasswordReset={handleSendPasswordReset}
          onExportWorkspaceBackup={handleExportWorkspaceBackup}
          onClose={() => setLegalPaywallOverlayPage(null)}
        />
      )}

      {/* Recovery & Mobility Modal */}
      {showRecoveryModal && (
        <div className="motion-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#07080B]/90 p-3 backdrop-blur-sm sm:p-6">
          <div className="motion-modal-panel phoenix-surface max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl p-5 sm:p-7">
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h2 className="text-lg font-bold text-[#F8FAFC]">Readiness Check-In &amp; Mobility</h2>
              <button
                type="button"
                onClick={() => setShowRecoveryModal(false)}
                aria-label="Close check-in"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#94A3B8] hover:bg-white/5 hover:text-white"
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

      <SafetyScreeningModal
        isOpen={showSafetyModal}
        screening={safetyScreening}
        profile={state.profile}
        injuries={state.physiqueBlueprint?.config.injuriesAndRestrictions ?? []}
        onSave={handleSaveSafetyScreening}
        onClose={() => setShowSafetyModal(false)}
      />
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
