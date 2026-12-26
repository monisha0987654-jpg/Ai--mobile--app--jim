import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadString } from 'firebase/storage';
import {
  auth,
  db,
  ensureFirestoreOnline,
  handleFirestoreError,
  OperationType,
  storage,
  type FirestoreErrorInfo,
} from '@/lib/firebase';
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
import {
  buildDefaultProfile,
  createNutritionLogForDate,
  DEFAULT_DAILY_HABITS,
  enforceNutritionLogSafety,
  getLocalDateKey,
  recalculateNutritionTotals,
  type AppState,
  type CirclePost,
  type DailyHabitsRecord,
  type ExerciseMasteryRecord,
  type FitnessCircleState,
  type FormAnalysisRecord,
  type PersonalRecord,
  type ProgressPhoto,
  type WearableMetric,
  type WeeklyAiReport,
} from '@/lib/storage';
import type { StoredPhysiqueBlueprint } from '@/types/physique';
import type { ProfessionalReviewItem, SafetyScreeningProfile } from '@/types/safety';
import { mergeProfessionalReviews } from '@/lib/professional-review';
import {
  LACTATION_CONDITION_SENTINEL,
  normalizeSafetyScreening,
} from '@/lib/safety-screening';
import {
  clearPendingRegistrationAcceptance,
  readPendingRegistrationAcceptance,
} from '@/lib/legal-trust';

const LOCAL_STORAGE_KEY = 'transform_ai_state_v2';
const MIGRATED_UIDS_KEY = 'transform_ai_cloud_migrated_uids_v1';

const VALID_GOALS = new Set([
  'fat_loss',
  'muscle_gain',
  'strength',
  'body_recomposition',
  'glute_leg_development',
  'athletic_performance',
  'general_fitness',
  'healthy_ageing',
]);
const VALID_LEVELS = new Set(['beginner', 'intermediate', 'advanced']);
const VALID_PHOTO_LABELS = new Set(['Front', 'Side', 'Back', 'Physique Check']);

export interface CloudCoachMessage {
  id: string;
  role: 'user' | 'aria';
  text: string;
  isSafety?: boolean;
  createdAtIso: string;
}

export interface PendingLocalMigrationSummary {
  workoutLogsCount: number;
  nutritionDaysCount: number;
  progressEntriesCount: number;
  progressPhotosCount: number;
  personalRecordsCount: number;
  recoveryCheckinsCount: number;
  memoriesCount: number;
  hasCustomProfile: boolean;
}

export interface CloudBootstrapResult {
  appState: AppState;
  coachMessages: CloudCoachMessage[];
  savedWorkoutPlans: Workout[];
  isNewAccount: boolean;
  autoMigratedCount: number;
  pendingMigration: PendingLocalMigrationSummary | null;
}

function sanitizeId(raw: string, fallbackPrefix = 'doc'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

function normalizeGoal(val?: string | null): string {
  if (val && VALID_GOALS.has(val)) return val;
  return 'fat_loss';
}

function normalizeLevel(val?: string | null): FitnessLevel {
  if (val && VALID_LEVELS.has(val)) return val as FitnessLevel;
  return 'intermediate';
}

function clamp(num: number, min: number, max: number): number {
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

function isoFromTimestamp(ts: unknown, fallbackIso?: string): string {
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  return fallbackIso || new Date().toISOString();
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const next = {} as Record<string, unknown>;
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      next[k] = v;
    }
  }
  return next as T;
}

function isOfflineFirestoreError(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err ?? '').toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('failed to get document because') ||
    msg.includes('network error')
  );
}

function isNotFoundFirestoreError(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err ?? '').toLowerCase();
  return code === 'not-found' || msg.includes('no document to update');
}

function isPermissionDeniedFirestoreError(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err ?? '').toLowerCase();
  return code === 'permission-denied' || msg.includes('permission');
}

function isTransientNetworkListenerError(err: unknown): boolean {
  if (isPermissionDeniedFirestoreError(err)) {
    return false;
  }
  if (isOfflineFirestoreError(err)) {
    return true;
  }
  const code = (err as { code?: string })?.code ?? '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err ?? '').toLowerCase();
  return (
    code === 'deadline-exceeded' ||
    code === 'aborted' ||
    code === 'cancelled' ||
    msg.includes('failed to fetch') ||
    msg.includes('transport errored') ||
    msg.includes('network')
  );
}

function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map(provider => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

async function getDocWithOnlineRetry(refDoc: DocumentReference<DocumentData>) {
  try {
    return await getDoc(refDoc);
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      throw err;
    }
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      await ensureFirestoreOnline(true);
      await new Promise(resolve => setTimeout(resolve, 180));
      return await getDoc(refDoc);
    }
    throw err;
  }
}

async function safeGetDocForWrite(refDoc: DocumentReference<DocumentData>) {
  try {
    return await getDocWithOnlineRetry(refDoc);
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      throw err;
    }
    try {
      return await getDocFromCache(refDoc);
    } catch {
      return null;
    }
  }
}

async function upsertDocSafely(
  refDoc: DocumentReference<DocumentData>,
  createPayload: Record<string, unknown>,
  mutablePayload: Record<string, unknown>,
): Promise<void> {
  return withVerifiedPermissionRetry(async () => {
    const snap = await safeGetDocForWrite(refDoc);
    if (snap === null) {
      try {
        await updateDoc(refDoc, mutablePayload);
      } catch (err) {
        if (isNotFoundFirestoreError(err)) {
          try {
            await setDoc(refDoc, createPayload);
          } catch (createErr) {
            if (isPermissionDeniedFirestoreError(createErr)) {
              await updateDoc(refDoc, mutablePayload);
            } else {
              throw createErr;
            }
          }
        } else {
          throw err;
        }
      }
      return;
    }

    if (!snap.exists()) {
      await setDoc(refDoc, createPayload);
      return;
    }

    try {
      await updateDoc(refDoc, mutablePayload);
    } catch (err) {
      if (isNotFoundFirestoreError(err)) {
        await setDoc(refDoc, createPayload);
      } else {
        throw err;
      }
    }
  });
}

const LOCAL_BACKUP_PREFIX = 'transform_ai_state_v2_migrated_backup_';

function normalizeDateKey(raw?: string | null, fallback = getLocalDateKey()): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const isoMatch = /^(\d{4}-\d{2}-\d{2})[T\s]/.exec(trimmed);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return getLocalDateKey(parsed);
  }
  return fallback;
}

function buildInitialCloudProfile(user: User, localProfile?: Profile): Profile {
  const defaults = buildDefaultProfile();
  const base = localProfile ?? defaults;
  const now = new Date().toISOString();
  const hasCustomLocalName = Boolean(
    base.name && base.name.trim().length > 0 && base.name.trim() !== defaults.name,
  );
  const resolvedName = hasCustomLocalName
    ? base.name!.trim()
    : user.displayName || base.name || user.email?.split('@')[0] || 'Athlete';
  return {
    ...base,
    id: user.uid,
    name: resolvedName,
    goal: normalizeGoal(base.goal),
    fitness_level: normalizeLevel(base.fitness_level),
    created_at: base.created_at || now,
    updated_at: now,
  };
}

export function toFirestoreProfilePayload(
  uid: string,
  email: string | null,
  profile: Profile,
  extras?: {
    circleName?: string;
    circleInviteCode?: string;
    circleShareStreakOnly?: boolean;
    joinedMissionIds?: string[];
    migratedFromLocalAt?: string;
  },
  isCreate = false,
) {
  return stripUndefined({
    ...(isCreate ? { ownerUid: uid } : {}),
    email: (email || '').slice(0, 200) || null,
    name: (profile.name || 'Athlete').slice(0, 80),
    age: profile.age !== null && profile.age !== undefined ? clamp(Math.round(profile.age), 13, 110) : null,
    sex: (profile.sex || 'male').slice(0, 20),
    heightCm:
      profile.height_cm !== null && profile.height_cm !== undefined
        ? clamp(profile.height_cm, 80, 260)
        : null,
    weightKg:
      profile.weight_kg !== null && profile.weight_kg !== undefined
        ? clamp(profile.weight_kg, 25, 350)
        : null,
    goal: normalizeGoal(profile.goal),
    fitnessLevel: normalizeLevel(profile.fitness_level),
    trainingDaysPerWeek: clamp(Math.round(profile.training_days_per_week || 4), 1, 7),
    workoutDurationMin: clamp(Math.round(profile.workout_duration_min || 40), 5, 180),
    trainingLocation: (profile.training_location || 'gym').slice(0, 20),
    availableEquipment: (profile.available_equipment ?? []).slice(0, 20).map(s => String(s).slice(0, 100)),
    dailyActivity: (profile.daily_activity || 'moderate').slice(0, 32),
    sleepDuration: (profile.sleep_duration || '7-8').slice(0, 24),
    dietaryPreference: (profile.dietary_preference || 'balanced').slice(0, 32),
    foodPreferences: (profile.food_preferences ?? []).slice(0, 20).map(s => String(s).slice(0, 100)),
    ketoCarbLimitG:
      profile.keto_carb_limit_g === null
        ? null
        : typeof profile.keto_carb_limit_g === 'number' && Number.isFinite(profile.keto_carb_limit_g)
        ? clamp(Math.round(profile.keto_carb_limit_g), 15, 100)
        : undefined,
    onboardingCompleted: Boolean(profile.onboarding_completed),
    ...(isCreate
      ? {
          isPro: false,
          proTestMode: false,
          subscriptionSku: null,
        }
      : {}),
    termsAcceptedVersion: profile.terms_accepted_version
      ? profile.terms_accepted_version.slice(0, 32)
      : undefined,
    termsAcceptedAtIso: profile.terms_accepted_at
      ? profile.terms_accepted_at.slice(0, 64)
      : undefined,
    privacyAcceptedVersion: profile.privacy_accepted_version
      ? profile.privacy_accepted_version.slice(0, 32)
      : undefined,
    checkoutTermsAcceptedVersion: profile.checkout_terms_accepted_version
      ? profile.checkout_terms_accepted_version.slice(0, 32)
      : undefined,
    checkoutTermsAcceptedAtIso: profile.checkout_terms_accepted_at
      ? profile.checkout_terms_accepted_at.slice(0, 64)
      : undefined,
    joinedMissionIds: extras?.joinedMissionIds
      ? extras.joinedMissionIds.slice(0, 20).map(s => String(s).slice(0, 100))
      : undefined,
    circleName: extras?.circleName ? extras.circleName.slice(0, 80) : undefined,
    circleInviteCode: extras?.circleInviteCode ? extras.circleInviteCode.slice(0, 24) : undefined,
    circleShareStreakOnly:
      extras?.circleShareStreakOnly !== undefined ? extras.circleShareStreakOnly : undefined,
    migratedFromLocalAt: extras?.migratedFromLocalAt
      ? extras.migratedFromLocalAt.slice(0, 64)
      : undefined,
    ...(isCreate ? { createdAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp(),
  });
}

export const ALLOWED_USER_PROFILE_KEYS = new Set([
  'ownerUid', 'email', 'name', 'age', 'sex', 'heightCm', 'weightKg',
  'goal', 'fitnessLevel', 'trainingDaysPerWeek', 'workoutDurationMin',
  'trainingLocation', 'availableEquipment', 'dailyActivity', 'sleepDuration',
  'dietaryPreference', 'foodPreferences', 'ketoCarbLimitG', 'onboardingCompleted',
  'isPro', 'proTestMode', 'subscriptionSku',
  'termsAcceptedVersion', 'termsAcceptedAtIso', 'privacyAcceptedVersion',
  'checkoutTermsAcceptedVersion', 'checkoutTermsAcceptedAtIso',
  'joinedMissionIds',
  'circleName', 'circleInviteCode', 'circleShareStreakOnly',
  'migratedFromLocalAt', 'createdAt', 'updatedAt',
]);

function isFirestoreTimestamp(val: unknown): boolean {
  return Boolean(val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function');
}

function isValidBoundedListForRules(val: unknown, maxLen: number): boolean {
  if (val === undefined || val === null) return true;
  if (!Array.isArray(val) || val.length > maxLen) return false;
  if (val.length === 0) return true;
  return typeof val[0] === 'string' && val[0].length <= 180;
}

function isValidOptStr(val: unknown, maxLen: number): boolean {
  return val === undefined || val === null || (typeof val === 'string' && val.length <= maxLen);
}

function isValidOptNum(val: unknown, minVal: number, maxVal: number): boolean {
  return val === undefined || val === null || (typeof val === 'number' && Number.isFinite(val) && val >= minVal && val <= maxVal);
}

function isValidOptBoolean(val: unknown): boolean {
  return val === undefined || val === null || typeof val === 'boolean';
}

export function needsUserDocNormalization(uid: string, data: Record<string, unknown>): boolean {
  if (data.ownerUid !== uid) return true;
  if (!isFirestoreTimestamp(data.createdAt)) return true;
  if (!isFirestoreTimestamp(data.updatedAt)) return true;
  if (typeof data.goal !== 'string' || !VALID_GOALS.has(data.goal)) return true;
  if (typeof data.fitnessLevel !== 'string' || !VALID_LEVELS.has(data.fitnessLevel)) return true;
  for (const key of Object.keys(data)) {
    if (!ALLOWED_USER_PROFILE_KEYS.has(key)) return true;
  }
  if (!isValidBoundedListForRules(data.availableEquipment, 20)) return true;
  if (!isValidBoundedListForRules(data.foodPreferences, 20)) return true;
  if (!isValidBoundedListForRules(data.joinedMissionIds, 20)) return true;
  if (!isValidOptStr(data.email, 200)) return true;
  if (!isValidOptStr(data.name, 80)) return true;
  if (!isValidOptStr(data.sex, 20)) return true;
  if (!isValidOptStr(data.trainingLocation, 20)) return true;
  if (!isValidOptStr(data.dailyActivity, 32)) return true;
  if (!isValidOptStr(data.sleepDuration, 24)) return true;
  if (!isValidOptStr(data.dietaryPreference, 32)) return true;
  if (!isValidOptStr(data.subscriptionSku, 64)) return true;
  if (!isValidOptStr(data.termsAcceptedVersion, 32)) return true;
  if (!isValidOptStr(data.termsAcceptedAtIso, 64)) return true;
  if (!isValidOptStr(data.privacyAcceptedVersion, 32)) return true;
  if (!isValidOptStr(data.checkoutTermsAcceptedVersion, 32)) return true;
  if (!isValidOptStr(data.checkoutTermsAcceptedAtIso, 64)) return true;
  if (!isValidOptStr(data.circleName, 80)) return true;
  if (!isValidOptStr(data.circleInviteCode, 24)) return true;
  if (!isValidOptStr(data.migratedFromLocalAt, 64)) return true;
  if (!isValidOptBoolean(data.onboardingCompleted)) return true;
  if (!isValidOptBoolean(data.isPro)) return true;
  if (!isValidOptBoolean(data.proTestMode)) return true;
  if (!isValidOptBoolean(data.circleShareStreakOnly)) return true;
  if (!isValidOptNum(data.age, 13, 110)) return true;
  if (!isValidOptNum(data.heightCm, 80, 260)) return true;
  if (!isValidOptNum(data.weightKg, 25, 350)) return true;
  if (!isValidOptNum(data.trainingDaysPerWeek, 1, 7)) return true;
  if (!isValidOptNum(data.workoutDurationMin, 5, 180)) return true;
  if (!isValidOptNum(data.ketoCarbLimitG, 15, 100)) return true;
  return false;
}

export const ALLOWED_NUTRITION_LOG_KEYS = new Set([
  'ownerUid',
  'logDate',
  'meals',
  'proteinTargetG',
  'proteinConsumedG',
  'waterTargetMl',
  'waterConsumedMl',
  'caloriesTarget',
  'caloriesConsumed',
  'createdAt',
  'updatedAt',
]);

export function needsNutritionDocNormalization(
  uid: string,
  dateKey: string,
  data: Record<string, unknown>,
): boolean {
  if (data.ownerUid !== uid) return true;
  if (data.logDate !== dateKey) return true;
  if (!isFirestoreTimestamp(data.createdAt)) return true;
  if (!isFirestoreTimestamp(data.updatedAt)) return true;
  if (!Array.isArray(data.meals) || data.meals.length > 25) return true;
  if (data.meals.length > 0 && (typeof data.meals[0] !== 'object' || data.meals[0] === null)) {
    return true;
  }
  if (typeof data.waterTargetMl !== 'number' || !Number.isFinite(data.waterTargetMl) || data.waterTargetMl < 500 || data.waterTargetMl > 10000) {
    return true;
  }
  if (typeof data.caloriesTarget !== 'number' || !Number.isFinite(data.caloriesTarget) || data.caloriesTarget < 800 || data.caloriesTarget > 10000) {
    return true;
  }
  if (!isValidOptNum(data.proteinTargetG, 20, 600)) return true;
  if (!isValidOptNum(data.proteinConsumedG, 0, 1000)) return true;
  if (!isValidOptNum(data.waterConsumedMl, 0, 15000)) return true;
  if (!isValidOptNum(data.caloriesConsumed, 0, 15000)) return true;
  for (const key of Object.keys(data)) {
    if (!ALLOWED_NUTRITION_LOG_KEYS.has(key)) return true;
  }
  return false;
}

async function refreshVerifiedTokenIfStale(forceRefresh = false): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  try {
    if (!user.emailVerified) {
      await user.reload();
    }
  } catch {
    // Non-fatal; inspect current auth user state below
  }
  const current = auth.currentUser ?? user;
  if (!current.emailVerified) return false;
  try {
    const tokenResult = await current.getIdTokenResult();
    if (forceRefresh || tokenResult?.claims?.email_verified !== true) {
      await current.getIdToken(true);
      await new Promise(resolve => setTimeout(resolve, 120));
      return true;
    }
  } catch {
    try {
      await current.getIdToken(true);
      await new Promise(resolve => setTimeout(resolve, 120));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

async function withVerifiedPermissionRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isPermissionDeniedFirestoreError(err) && (await refreshVerifiedTokenIfStale(true))) {
      return await fn();
    }
    throw err;
  }
}

export function buildNormalizedUserDocument(
  uid: string,
  email: string | null,
  existingData: Record<string, unknown>,
  overrideProfile?: Profile,
  overrideExtras?: {
    joinedMissionIds?: string[];
    circleName?: string;
    circleInviteCode?: string;
    circleShareStreakOnly?: boolean;
    migratedFromLocalAt?: string;
  },
  legalPatch?: {
    termsAcceptedVersion?: string;
    termsAcceptedAtIso?: string;
    privacyAcceptedVersion?: string;
    checkoutTermsAcceptedVersion?: string;
    checkoutTermsAcceptedAtIso?: string;
  },
) {
  const parsed = fromFirestoreProfileDoc(uid, existingData);
  const baseProfile: Profile = overrideProfile
    ? {
        ...parsed.profile,
        ...overrideProfile,
      }
    : parsed.profile;

  const mergedProfile: Profile = {
    ...baseProfile,
    terms_accepted_version:
      legalPatch?.termsAcceptedVersion ?? baseProfile.terms_accepted_version,
    terms_accepted_at:
      legalPatch?.termsAcceptedAtIso ?? baseProfile.terms_accepted_at,
    privacy_accepted_version:
      legalPatch?.privacyAcceptedVersion ?? baseProfile.privacy_accepted_version,
    checkout_terms_accepted_version:
      legalPatch?.checkoutTermsAcceptedVersion ?? baseProfile.checkout_terms_accepted_version,
    checkout_terms_accepted_at:
      legalPatch?.checkoutTermsAcceptedAtIso ?? baseProfile.checkout_terms_accepted_at,
  };

  const payload = toFirestoreProfilePayload(
    uid,
    email ?? ((existingData.email as string | null) ?? null),
    mergedProfile,
    {
      joinedMissionIds: overrideExtras?.joinedMissionIds ?? parsed.joinedMissionIds,
      circleName: overrideExtras?.circleName ?? parsed.circleName,
      circleInviteCode: overrideExtras?.circleInviteCode ?? parsed.circleInviteCode,
      circleShareStreakOnly:
        overrideExtras?.circleShareStreakOnly ?? parsed.circleShareStreakOnly,
      migratedFromLocalAt:
        overrideExtras?.migratedFromLocalAt ?? parsed.migratedFromLocalAt ?? undefined,
    },
    false,
  );

  const preservedSubscriptionFields: Record<string, unknown> = {};
  if ('isPro' in existingData) {
    preservedSubscriptionFields.isPro =
      existingData.isPro === null
        ? null
        : typeof existingData.isPro === 'boolean'
        ? existingData.isPro
        : false;
  }
  if ('proTestMode' in existingData) {
    preservedSubscriptionFields.proTestMode =
      existingData.proTestMode === null
        ? null
        : typeof existingData.proTestMode === 'boolean'
        ? existingData.proTestMode
        : false;
  }
  if ('subscriptionSku' in existingData) {
    preservedSubscriptionFields.subscriptionSku =
      existingData.subscriptionSku === null
        ? null
        : typeof existingData.subscriptionSku === 'string'
        ? existingData.subscriptionSku.slice(0, 64)
        : null;
  }

  return stripUndefined({
    ownerUid: uid,
    ...payload,
    ...preservedSubscriptionFields,
    createdAt: isFirestoreTimestamp(existingData.createdAt)
      ? existingData.createdAt
      : serverTimestamp(),
  });
}

export function fromFirestoreProfileDoc(uid: string, data: Record<string, unknown>): {
  profile: Profile;
  joinedMissionIds: string[];
  circleName: string;
  circleInviteCode: string;
  circleShareStreakOnly: boolean;
  migratedFromLocalAt: string | null;
} {
  const defaults = buildDefaultProfile();
  return {
    profile: {
      id: uid,
      name: (data.name as string) ?? defaults.name,
      age: (data.age as number | null) ?? defaults.age,
      sex: (data.sex as string) ?? defaults.sex,
      height_cm: (data.heightCm as number | null) ?? defaults.height_cm,
      weight_kg: (data.weightKg as number | null) ?? defaults.weight_kg,
      goal: (data.goal as string) ?? defaults.goal,
      fitness_level: (data.fitnessLevel as string) ?? defaults.fitness_level,
      training_days_per_week: (data.trainingDaysPerWeek as number) ?? defaults.training_days_per_week,
      workout_duration_min: (data.workoutDurationMin as number) ?? defaults.workout_duration_min,
      training_location: (data.trainingLocation as string) ?? defaults.training_location,
      available_equipment: Array.isArray(data.availableEquipment)
        ? (data.availableEquipment as string[])
        : defaults.available_equipment,
      daily_activity: (data.dailyActivity as string) ?? defaults.daily_activity,
      sleep_duration: (data.sleepDuration as string) ?? defaults.sleep_duration,
      dietary_preference: (data.dietaryPreference as string) ?? defaults.dietary_preference,
      food_preferences: Array.isArray(data.foodPreferences)
        ? (data.foodPreferences as string[])
        : [],
      keto_carb_limit_g:
        typeof data.ketoCarbLimitG === 'number' && Number.isFinite(data.ketoCarbLimitG)
          ? data.ketoCarbLimitG
          : data.ketoCarbLimitG === null
          ? null
          : undefined,
      onboarding_completed: Boolean(data.onboardingCompleted),
      is_pro: Boolean(data.isPro),
      pro_test_mode: false,
      subscription_sku: (data.subscriptionSku as string | null) ?? null,
      terms_accepted_version: (data.termsAcceptedVersion as string | null) ?? null,
      terms_accepted_at: (data.termsAcceptedAtIso as string | null) ?? null,
      privacy_accepted_version: (data.privacyAcceptedVersion as string | null) ?? null,
      checkout_terms_accepted_version: (data.checkoutTermsAcceptedVersion as string | null) ?? null,
      checkout_terms_accepted_at: (data.checkoutTermsAcceptedAtIso as string | null) ?? null,
      created_at: isoFromTimestamp(data.createdAt),
      updated_at: isoFromTimestamp(data.updatedAt),
    },
    joinedMissionIds: Array.isArray(data.joinedMissionIds)
      ? (data.joinedMissionIds as string[])
      : ['mission-consistency-7'],
    circleName: (data.circleName as string) || 'Mumbai Morning Strength Club',
    circleInviteCode: (data.circleInviteCode as string) || 'PHX-9042',
    circleShareStreakOnly:
      typeof data.circleShareStreakOnly === 'boolean' ? data.circleShareStreakOnly : true,
    migratedFromLocalAt: (data.migratedFromLocalAt as string | null) ?? null,
  };
}

function getMigratedUids(): string[] {
  try {
    const raw = localStorage.getItem(MIGRATED_UIDS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter(v => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function markUidMigratedLocally(uid: string) {
  try {
    const current = getMigratedUids();
    if (!current.includes(uid)) {
      localStorage.setItem(MIGRATED_UIDS_KEY, JSON.stringify([...current, uid]));
    }
  } catch {
    // ignore
  }
}

export function archiveLocalStateBackup(uid: string): void {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      localStorage.setItem(`${LOCAL_BACKUP_PREFIX}${uid}`, raw);
    }
  } catch {
    // ignore quota errors so migration can still finish
  }
}

export function clearLocalUnmigratedState(uidForBackup?: string): void {
  try {
    if (uidForBackup) {
      archiveLocalStateBackup(uidForBackup);
    }
    localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch {
    // ignore
  }
}

const DEFAULT_SEED_IDS = new Set([
  'log-seed-1',
  'rec-initial',
  'prog-1',
  'prog-2',
  'pr-seed-squat',
  'pr-seed-press',
  'circle-post-1',
  'circle-post-2',
  'mem-duration',
  'mem-style',
]);

export function inspectPendingLocalState(): {
  rawState: Partial<AppState>;
  summary: PendingLocalMigrationSummary;
} | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const defaults = buildDefaultProfile();

    const realWorkoutLogs = Array.isArray(parsed.workoutLogs)
      ? parsed.workoutLogs.filter(w => !DEFAULT_SEED_IDS.has(w.id))
      : [];
    const realNutritionEntries = parsed.nutritionLogsByDate
      ? Object.entries(parsed.nutritionLogsByDate).filter(
          ([, log]) =>
            Boolean(log?.meals?.some(m => m.completed || m.food_id)) ||
            (typeof log?.water_consumed_ml === 'number' && log.water_consumed_ml !== 750),
        )
      : [];
    const realHabitsEntries = parsed.habitsByDate
      ? Object.entries(parsed.habitsByDate).filter(
          ([, h]) =>
            Boolean(h) &&
            (h.meditationDone !== DEFAULT_DAILY_HABITS.meditationDone ||
              h.mobilityDone !== DEFAULT_DAILY_HABITS.mobilityDone ||
              h.stepsCount !== DEFAULT_DAILY_HABITS.stepsCount ||
              h.meditationMinutes !== DEFAULT_DAILY_HABITS.meditationMinutes),
        )
      : [];
    const realSavedPlans = Array.isArray(parsed.savedWorkoutPlans)
      ? parsed.savedWorkoutPlans
      : [];
    const realProgressEntries = Array.isArray(parsed.progressEntries)
      ? parsed.progressEntries.filter(p => !DEFAULT_SEED_IDS.has(p.id))
      : [];
    const realPhotos = Array.isArray(parsed.progressPhotos) ? parsed.progressPhotos : [];
    const realPrs = Array.isArray(parsed.personalRecords)
      ? parsed.personalRecords.filter(pr => !DEFAULT_SEED_IDS.has(pr.id))
      : [];
    const realRecovery = Array.isArray(parsed.recoveryCheckins)
      ? parsed.recoveryCheckins.filter(r => !DEFAULT_SEED_IDS.has(r.id))
      : [];
    const realMemories = Array.isArray(parsed.memories)
      ? parsed.memories.filter(m => !DEFAULT_SEED_IDS.has(m.id))
      : [];
    const realFormSessions = Array.isArray(parsed.formSessions) ? parsed.formSessions : [];
    const realVideoOverrides = parsed.videoAdminRecords ? Object.keys(parsed.videoAdminRecords) : [];
    const realCirclePosts = Array.isArray(parsed.circleState?.posts)
      ? parsed.circleState.posts.filter(p => !DEFAULT_SEED_IDS.has(p.id))
      : [];

    const p = parsed.profile;
    const hasCustomProfile = Boolean(
      p &&
        (p.onboarding_completed ||
          (p.name && p.name !== defaults.name) ||
          p.goal !== defaults.goal ||
          p.is_pro ||
          p.weight_kg !== defaults.weight_kg ||
          p.height_cm !== defaults.height_cm ||
          p.age !== defaults.age ||
          p.sex !== defaults.sex ||
          p.fitness_level !== defaults.fitness_level ||
          p.dietary_preference !== defaults.dietary_preference ||
          p.training_location !== defaults.training_location ||
          p.training_days_per_week !== defaults.training_days_per_week ||
          p.workout_duration_min !== defaults.workout_duration_min),
    );

    const workoutLogsCount = realWorkoutLogs.length;
    const nutritionDaysCount = realNutritionEntries.length;
    const progressEntriesCount = realProgressEntries.length;
    const progressPhotosCount = realPhotos.length;
    const personalRecordsCount = realPrs.length;
    const recoveryCheckinsCount = realRecovery.length;
    const memoriesCount = realMemories.length;

    const hasAnyData =
      workoutLogsCount > 0 ||
      nutritionDaysCount > 0 ||
      realHabitsEntries.length > 0 ||
      realSavedPlans.length > 0 ||
      progressEntriesCount > 0 ||
      progressPhotosCount > 0 ||
      personalRecordsCount > 0 ||
      recoveryCheckinsCount > 0 ||
      memoriesCount > 0 ||
      realFormSessions.length > 0 ||
      realVideoOverrides.length > 0 ||
      realCirclePosts.length > 0 ||
      Boolean(parsed.latestWeeklyReport) ||
      hasCustomProfile;

    if (!hasAnyData) return null;

    const filteredState: Partial<AppState> = {
      ...parsed,
      workoutLogs: realWorkoutLogs,
      savedWorkoutPlans: realSavedPlans,
      nutritionLogsByDate: Object.fromEntries(realNutritionEntries),
      habitsByDate: Object.fromEntries(realHabitsEntries),
      progressEntries: realProgressEntries,
      progressPhotos: realPhotos,
      personalRecords: realPrs,
      recoveryCheckins: realRecovery,
      memories: realMemories,
      circleState: parsed.circleState
        ? {
            ...parsed.circleState,
            posts: realCirclePosts,
          }
        : undefined,
    };

    return {
      rawState: filteredState,
      summary: {
        workoutLogsCount,
        nutritionDaysCount,
        progressEntriesCount,
        progressPhotosCount,
        personalRecordsCount,
        recoveryCheckinsCount,
        memoriesCount,
        hasCustomProfile,
      },
    };
  } catch {
    return null;
  }
}

async function queryUserCollection(uid: string, subcollectionName: string) {
  const path = `users/${uid}/${subcollectionName}`;
  const q = query(collection(db, 'users', uid, subcollectionName), where('ownerUid', '==', uid));
  try {
    const snap = await getDocs(q);
    return snap.docs;
  } catch (err) {
    if (
      isOfflineFirestoreError(err) &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      try {
        await ensureFirestoreOnline(true);
        await new Promise(resolve => setTimeout(resolve, 180));
        const retrySnap = await getDocs(q);
        return retrySnap.docs;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveUserProfile(
  uid: string,
  email: string | null,
  profile: Profile,
  extras?: {
    joinedMissionIds?: string[];
    circleName?: string;
    circleInviteCode?: string;
    circleShareStreakOnly?: boolean;
    migratedFromLocalAt?: string;
  },
): Promise<void> {
  const path = `users/${uid}`;
  const refDoc = doc(db, 'users', uid);
  try {
    const writeOnce = async () => {
      const existingSnap = await safeGetDocForWrite(refDoc);
      if (existingSnap === null) {
        try {
          await updateDoc(refDoc, toFirestoreProfilePayload(uid, email, profile, extras, false));
        } catch (directErr) {
          if (isNotFoundFirestoreError(directErr)) {
            try {
              await setDoc(refDoc, toFirestoreProfilePayload(uid, email, profile, extras, true));
            } catch (createErr) {
              if (isPermissionDeniedFirestoreError(createErr)) {
                await updateDoc(refDoc, toFirestoreProfilePayload(uid, email, profile, extras, false));
              } else {
                throw createErr;
              }
            }
          } else if (isPermissionDeniedFirestoreError(directErr)) {
            const latestSnap = await getDocWithOnlineRetry(refDoc);
            if (!latestSnap.exists()) {
              await setDoc(refDoc, toFirestoreProfilePayload(uid, email, profile, extras, true));
            } else {
              const latestData = latestSnap.data() as Record<string, unknown>;
              await setDoc(
                refDoc,
                buildNormalizedUserDocument(uid, email, latestData, profile, extras),
              );
            }
          } else {
            throw directErr;
          }
        }
        return;
      }

      if (!existingSnap.exists()) {
        await setDoc(refDoc, toFirestoreProfilePayload(uid, email, profile, extras, true));
      } else {
        const existingData = existingSnap.data() as Record<string, unknown>;
        if (!existingSnap.metadata.hasPendingWrites && needsUserDocNormalization(uid, existingData)) {
          await setDoc(
            refDoc,
            buildNormalizedUserDocument(uid, email, existingData, profile, extras),
          );
        } else {
          try {
            await updateDoc(refDoc, toFirestoreProfilePayload(uid, email, profile, extras, false));
          } catch (updateErr) {
            if (isNotFoundFirestoreError(updateErr)) {
              await setDoc(refDoc, toFirestoreProfilePayload(uid, email, profile, extras, true));
            } else if (isPermissionDeniedFirestoreError(updateErr)) {
              await setDoc(
                refDoc,
                buildNormalizedUserDocument(uid, email, existingData, profile, extras),
              );
            } else {
              throw updateErr;
            }
          }
        }
      }
    };

    await withVerifiedPermissionRetry(writeOnce);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveLegalAcceptanceCloud(
  uid: string,
  patch: {
    termsAcceptedVersion?: string;
    termsAcceptedAtIso?: string;
    privacyAcceptedVersion?: string;
    checkoutTermsAcceptedVersion?: string;
    checkoutTermsAcceptedAtIso?: string;
  },
): Promise<void> {
  const path = `users/${uid}`;
  const refDoc = doc(db, 'users', uid);
  const cleanPatch = stripUndefined({
    termsAcceptedVersion: patch.termsAcceptedVersion?.slice(0, 32),
    termsAcceptedAtIso: patch.termsAcceptedAtIso?.slice(0, 64),
    privacyAcceptedVersion: patch.privacyAcceptedVersion?.slice(0, 32),
    checkoutTermsAcceptedVersion: patch.checkoutTermsAcceptedVersion?.slice(0, 32),
    checkoutTermsAcceptedAtIso: patch.checkoutTermsAcceptedAtIso?.slice(0, 64),
  });

  try {
    await withVerifiedPermissionRetry(async () => {
      try {
        await updateDoc(refDoc, {
          ...cleanPatch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        if (isPermissionDeniedFirestoreError(err)) {
          const snap = await getDocWithOnlineRetry(refDoc);
          if (snap.exists()) {
            const existingData = snap.data() as Record<string, unknown>;
            await setDoc(
              refDoc,
              buildNormalizedUserDocument(
                uid,
                auth.currentUser?.email ?? null,
                existingData,
                undefined,
                undefined,
                cleanPatch,
              ),
            );
            return;
          }
        }
        throw err;
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export interface ServerSubscriptionSnapshot {
  plan: string;
  status: string;
  sku: string | null;
  startedAtIso: string | null;
  updatedAtIso: string | null;
}

export async function fetchUserSubscriptionCloud(
  uid: string,
): Promise<ServerSubscriptionSnapshot | null> {
  const path = `users/${uid}/subscriptions/current`;
  try {
    const snap = await getDocWithOnlineRetry(doc(db, 'users', uid, 'subscriptions', 'current'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      plan: String(data.plan || 'free'),
      status: String(data.status || 'free'),
      sku: (data.sku as string | null) ?? null,
      startedAtIso: isoFromTimestamp(data.startedAt),
      updatedAtIso: isoFromTimestamp(data.updatedAt),
    };
  } catch (err) {
    if (isOfflineFirestoreError(err)) {
      return null;
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveWorkoutPlanCloud(uid: string, workout: Workout): Promise<void> {
  const planId = sanitizeId(workout.id || `plan_${Date.now()}`, 'plan');
  const path = `users/${uid}/workoutPlans/${planId}`;
  const refDoc = doc(db, 'users', uid, 'workoutPlans', planId);
  const difficulty = normalizeLevel(workout.difficulty);
  try {
    const basePayload = stripUndefined({
      ownerUid: uid,
      name: workout.name.slice(0, 120),
      description: workout.description ? workout.description.slice(0, 500) : null,
      type: (workout.type || 'strength').slice(0, 40),
      difficulty,
      durationMin: clamp(Math.round(workout.duration_min || 40), 5, 180),
      location: (workout.location || 'gym').slice(0, 20),
      goalCategory: (workout.goal_category || 'general_fitness').slice(0, 40),
      equipment: (workout.equipment ?? []).slice(0, 15).map(e => String(e).slice(0, 60)),
      exercises: workout.exercises.slice(0, 30).map(ex => ({
        name: ex.name,
        sets: ex.sets,
        reps: ex.reps,
        rest: ex.rest,
        category: ex.category ?? '',
        muscle_groups: ex.muscle_groups ?? [],
        equipment: ex.equipment ?? '',
      })),
      updatedAt: serverTimestamp(),
    });
    const { ownerUid: _o, ...mutablePayload } = basePayload;
    await upsertDocSafely(
      refDoc,
      { ...basePayload, createdAt: serverTimestamp() },
      mutablePayload,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteWorkoutPlanCloud(uid: string, planId: string): Promise<void> {
  const safeId = sanitizeId(planId, 'plan');
  const path = `users/${uid}/workoutPlans/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'workoutPlans', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveWorkoutLogCloud(uid: string, log: WorkoutLog): Promise<void> {
  const logId = sanitizeId(log.id, 'wlog');
  const path = `users/${uid}/workoutLogs/${logId}`;
  try {
    await withVerifiedPermissionRetry(() =>
      setDoc(
        doc(db, 'users', uid, 'workoutLogs', logId),
        stripUndefined({
          ownerUid: uid,
          workoutId: log.workout_id ? String(log.workout_id).slice(0, 128) : null,
          workoutName: (log.workout_name || 'Workout Session').slice(0, 140),
          completedExercises: (log.completed_exercises ?? [])
            .slice(0, 40)
            .map(x => String(x).slice(0, 140)),
          durationMin:
            log.duration_min !== null && log.duration_min !== undefined
              ? clamp(Math.round(log.duration_min), 1, 300)
              : null,
          difficulty: log.difficulty ? String(log.difficulty).slice(0, 32) : null,
          difficultyFeedback: log.difficulty_feedback
            ? String(log.difficulty_feedback).slice(0, 40)
            : null,
          completionPct:
            log.completion_pct !== null && log.completion_pct !== undefined
              ? clamp(Math.round(log.completion_pct), 0, 100)
              : null,
          notes: log.notes ? String(log.notes).slice(0, 500) : null,
          completedAtIso: (log.completed_at || new Date().toISOString()).slice(0, 64),
          createdAt: serverTimestamp(),
        }),
      ),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function sanitizeMealForFirestore(m: Meal): Meal {
  const safeUrl =
    typeof m.image_url === 'string' &&
    m.image_url.length > 0 &&
    m.image_url.length <= 500 &&
    !m.image_url.startsWith('data:image/')
      ? m.image_url
      : undefined;
  const safeNutritionSource =
    m.nutrition_source === 'verified_catalog' ||
    m.nutrition_source === 'ai_photo_estimate' ||
    m.nutrition_source === 'manual_entry'
      ? m.nutrition_source
      : undefined;
  const safeNum = (v: unknown, fallback = 0, decimals = 1): number => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
    const factor = Math.pow(10, decimals);
    return Math.max(0, Math.round(v * factor) / factor);
  };

  return deepCleanUndefined({
    meal_type: String(m.meal_type || 'snack').slice(0, 32),
    name: String(m.name || 'Meal').slice(0, 140),
    description: String(m.description || '').slice(0, 300),
    protein_g: safeNum(m.protein_g, 0, 1),
    calories: Math.round(safeNum(m.calories, 0, 0)),
    image_query: String(m.image_query || 'indian_meals').slice(0, 80),
    image_url: safeUrl,
    ingredients: Array.isArray(m.ingredients)
      ? m.ingredients.slice(0, 30).map(item => String(item).slice(0, 120))
      : undefined,
    serving_size: m.serving_size ? String(m.serving_size).slice(0, 120) : undefined,
    completed: m.completed !== undefined ? Boolean(m.completed) : undefined,
    food_id: m.food_id ? String(m.food_id).slice(0, 100) : undefined,
    quantity:
      typeof m.quantity === 'number' && Number.isFinite(m.quantity)
        ? clamp(Math.round(m.quantity * 100) / 100, 0.25, 10)
        : undefined,
    carbs_g: m.carbs_g !== undefined ? safeNum(m.carbs_g, 0, 1) : undefined,
    fat_g: m.fat_g !== undefined ? safeNum(m.fat_g, 0, 1) : undefined,
    fiber_g: m.fiber_g !== undefined ? safeNum(m.fiber_g, 0, 1) : undefined,
    nutrition_source: safeNutritionSource,
  });
}

export function buildNutritionLogWritePayloads(uid: string, log: NutritionLog) {
  const dateKey = normalizeDateKey(log.log_date);
  const recalculated = recalculateNutritionTotals({ ...log, log_date: dateKey });
  const sanitizedMeals: Meal[] = (recalculated.meals ?? [])
    .filter((m): m is Meal => Boolean(m && typeof m === 'object'))
    .slice(0, 25)
    .map(sanitizeMealForFirestore);

  const mutableFields = {
    meals: sanitizedMeals,
    proteinTargetG: clamp(recalculated.protein_target_g || 140, 20, 600),
    proteinConsumedG: clamp(recalculated.protein_consumed_g || 0, 0, 1000),
    waterTargetMl: clamp(recalculated.water_target_ml || 2500, 500, 10000),
    waterConsumedMl: clamp(recalculated.water_consumed_ml || 0, 0, 15000),
    caloriesTarget: clamp(recalculated.calories_target || 2200, 800, 10000),
    caloriesConsumed: clamp(recalculated.calories_consumed || 0, 0, 15000),
    updatedAt: serverTimestamp(),
  };

  const createPayload = {
    ownerUid: uid,
    logDate: dateKey,
    ...mutableFields,
    createdAt: serverTimestamp(),
  };

  return { dateKey, recalculated, mutableFields, createPayload };
}

export async function saveNutritionLogCloud(uid: string, log: NutritionLog): Promise<void> {
  const { dateKey, mutableFields, createPayload } = buildNutritionLogWritePayloads(uid, log);
  const path = `users/${uid}/nutritionLogs/${dateKey}`;
  const refDoc = doc(db, 'users', uid, 'nutritionLogs', dateKey);

  try {
    const writeOnce = async () => {
      const snap = await safeGetDocForWrite(refDoc);
      if (snap === null) {
        try {
          await updateDoc(refDoc, mutableFields);
        } catch (directErr) {
          if (isNotFoundFirestoreError(directErr)) {
            try {
              await setDoc(refDoc, createPayload);
            } catch (createErr) {
              if (isPermissionDeniedFirestoreError(createErr)) {
                await updateDoc(refDoc, mutableFields);
              } else {
                throw createErr;
              }
            }
          } else if (isPermissionDeniedFirestoreError(directErr)) {
            const latestSnap = await getDocWithOnlineRetry(refDoc);
            if (!latestSnap.exists()) {
              await setDoc(refDoc, createPayload);
            } else {
              const latestData = latestSnap.data() as Record<string, unknown>;
              await setDoc(refDoc, {
                ...createPayload,
                createdAt: isFirestoreTimestamp(latestData.createdAt)
                  ? latestData.createdAt
                  : serverTimestamp(),
              });
            }
          } else {
            throw directErr;
          }
        }
        return;
      }

      if (!snap.exists()) {
        await setDoc(refDoc, createPayload);
      } else {
        const existingData = snap.data() as Record<string, unknown>;
        if (!snap.metadata.hasPendingWrites && needsNutritionDocNormalization(uid, dateKey, existingData)) {
          await setDoc(refDoc, {
            ...createPayload,
            createdAt: isFirestoreTimestamp(existingData.createdAt)
              ? existingData.createdAt
              : serverTimestamp(),
          });
        } else {
          try {
            await updateDoc(refDoc, mutableFields);
          } catch (updateErr) {
            if (isNotFoundFirestoreError(updateErr)) {
              await setDoc(refDoc, createPayload);
            } else if (isPermissionDeniedFirestoreError(updateErr)) {
              await setDoc(refDoc, {
                ...createPayload,
                createdAt: isFirestoreTimestamp(existingData.createdAt)
                  ? existingData.createdAt
                  : serverTimestamp(),
              });
            } else {
              throw updateErr;
            }
          }
        }
      }
    };

    await withVerifiedPermissionRetry(writeOnce);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveDailyHabitsCloud(
  uid: string,
  dateKeyInput: string,
  habits: DailyHabitsRecord,
): Promise<void> {
  const dateKey = normalizeDateKey(dateKeyInput);
  const path = `users/${uid}/dailyHabits/${dateKey}`;
  const refDoc = doc(db, 'users', uid, 'dailyHabits', dateKey);
  const mutablePayload = {
    meditationDone: Boolean(habits.meditationDone),
    meditationMinutes: clamp(Math.round(habits.meditationMinutes || 10), 1, 180),
    mobilityDone: Boolean(habits.mobilityDone),
    stepsCount: clamp(Math.round(habits.stepsCount || 0), 0, 100000),
    updatedAt: serverTimestamp(),
  };
  try {
    await upsertDocSafely(
      refDoc,
      { ownerUid: uid, habitDate: dateKey, ...mutablePayload },
      mutablePayload,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveDailyUsageCloud(
  uid: string,
  dateKeyInput: string,
  coachMessagesSent: number,
): Promise<void> {
  const dateKey = normalizeDateKey(dateKeyInput);
  const path = `users/${uid}/dailyUsage/${dateKey}`;
  const refDoc = doc(db, 'users', uid, 'dailyUsage', dateKey);
  const mutablePayload = {
    coachMessagesSent: clamp(Math.round(coachMessagesSent), 0, 10000),
    updatedAt: serverTimestamp(),
  };
  try {
    await upsertDocSafely(
      refDoc,
      { ownerUid: uid, usageDate: dateKey, ...mutablePayload },
      mutablePayload,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function buildProgressEntryWritePayload(uid: string, entry: ProgressEntry) {
  const entryDate = normalizeDateKey(entry.entry_date);
  return {
    ownerUid: uid,
    weightKg:
      entry.weight_kg !== null && entry.weight_kg !== undefined
        ? clamp(entry.weight_kg, 20, 350)
        : null,
    bodyFatPct:
      entry.body_fat_pct !== null && entry.body_fat_pct !== undefined
        ? clamp(entry.body_fat_pct, 2, 70)
        : null,
    muscleMassKg:
      entry.muscle_mass_kg !== null && entry.muscle_mass_kg !== undefined
        ? clamp(entry.muscle_mass_kg, 10, 180)
        : null,
    waistCm:
      entry.waist_cm !== null && entry.waist_cm !== undefined
        ? clamp(entry.waist_cm, 30, 220)
        : null,
    chestCm:
      entry.chest_cm !== null && entry.chest_cm !== undefined
        ? clamp(entry.chest_cm, 40, 220)
        : null,
    notes: entry.notes ? String(entry.notes).slice(0, 500) : null,
    entryDate,
    createdAt: serverTimestamp(),
  };
}

export async function saveProgressEntryCloud(uid: string, entry: ProgressEntry): Promise<void> {
  const entryId = sanitizeId(entry.id, 'prog');
  const path = `users/${uid}/progressEntries/${entryId}`;
  try {
    await withVerifiedPermissionRetry(() =>
      setDoc(
        doc(db, 'users', uid, 'progressEntries', entryId),
        buildProgressEntryWritePayload(uid, entry),
      ),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function uploadAndSaveProgressPhotoCloud(
  uid: string,
  photo: ProgressPhoto,
): Promise<ProgressPhoto> {
  const photoId = sanitizeId(photo.id, 'pphoto');
  const photoDate = normalizeDateKey(photo.date);
  const path = `users/${uid}/progressPhotos/${photoId}`;
  let finalUrl = photo.imageDataUrl;
  let storagePath: string | null = null;
  let storageBackend: 'firebase_storage' | 'firestore_compressed' = 'firestore_compressed';

  // Attempt Firebase Storage upload first (falls back cleanly if bucket is not enabled on Spark plan)
  if (photo.imageDataUrl.startsWith('data:image/')) {
    const targetStoragePath = `users/${uid}/progressPhotos/${photoId}.jpg`;
    try {
      storage.maxUploadRetryTime = 3500;
      storage.maxOperationRetryTime = 3500;
      const objRef = ref(storage, targetStoragePath);
      await uploadString(objRef, photo.imageDataUrl, 'data_url', { contentType: 'image/jpeg' });
      finalUrl = await getDownloadURL(objRef);
      storagePath = targetStoragePath;
      storageBackend = 'firebase_storage';
    } catch {
      // Storage bucket disabled or unauthorized -> keep compressed JPEG data URL cleanly in Firestore
      storagePath = null;
      storageBackend = 'firestore_compressed';
    }
  } else if (photo.storageBackend === 'firebase_storage' && photo.storagePath) {
    storagePath = photo.storagePath;
    storageBackend = 'firebase_storage';
  }

  if (!/^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/.test(finalUrl)) {
    throw new Error('Progress photo image format is invalid.');
  }
  if (finalUrl.length > 450000) {
    throw new Error('Progress photo exceeds the 450 KB Firestore document size limit.');
  }

  const label = VALID_PHOTO_LABELS.has(photo.label) ? photo.label : 'Front';
  try {
    await withVerifiedPermissionRetry(() =>
      setDoc(doc(db, 'users', uid, 'progressPhotos', photoId), {
        ownerUid: uid,
        imageDataUrl: finalUrl,
        storagePath,
        storageBackend,
        date: photoDate,
        weightKg:
          photo.weightKg !== null && photo.weightKg !== undefined
            ? clamp(photo.weightKg, 20, 350)
            : null,
        label,
        notes: (photo.notes || '').slice(0, 300),
        createdAt: serverTimestamp(),
      }),
    );
    return {
      ...photo,
      id: photoId,
      date: photoDate,
      imageDataUrl: finalUrl,
      storagePath,
      storageBackend,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteProgressPhotoCloud(
  uid: string,
  photo: ProgressPhoto,
): Promise<void> {
  const photoId = sanitizeId(photo.id, 'pphoto');
  const path = `users/${uid}/progressPhotos/${photoId}`;
  if (photo.storagePath) {
    try {
      await deleteObject(ref(storage, photo.storagePath));
    } catch {
      // Non-fatal if Storage object already missing or bucket unactivated
    }
  }
  try {
    await deleteDoc(doc(db, 'users', uid, 'progressPhotos', photoId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function savePersonalRecordCloud(uid: string, pr: PersonalRecord): Promise<void> {
  const prId = sanitizeId(pr.id, 'pr');
  const path = `users/${uid}/personalRecords/${prId}`;
  try {
    await withVerifiedPermissionRetry(() =>
      setDoc(doc(db, 'users', uid, 'personalRecords', prId), {
        ownerUid: uid,
        exerciseName: pr.exerciseName.slice(0, 100),
        weightKg: clamp(pr.weightKg, 0.5, 1000),
        reps: clamp(Math.round(pr.reps), 1, 100),
        estimated1RmKg: clamp(pr.estimated1RmKg, 0.5, 1500),
        achievedAtIso: (pr.achievedAt || new Date().toISOString()).slice(0, 64),
        createdAt: serverTimestamp(),
      }),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deletePersonalRecordCloud(uid: string, prId: string): Promise<void> {
  const safeId = sanitizeId(prId, 'pr');
  const path = `users/${uid}/personalRecords/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'personalRecords', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveRecoveryCheckinCloud(uid: string, rec: RecoveryCheckin): Promise<void> {
  const recId = sanitizeId(rec.id, 'rec');
  const checkinDate = normalizeDateKey(rec.checkin_date);
  const path = `users/${uid}/recoveryCheckins/${recId}`;
  try {
    await withVerifiedPermissionRetry(() =>
      setDoc(doc(db, 'users', uid, 'recoveryCheckins', recId), {
        ownerUid: uid,
        energy: clamp(Math.round(rec.energy), 1, 10),
        sleepQuality: clamp(Math.round(rec.sleep_quality), 1, 10),
        soreness: clamp(Math.round(rec.soreness), 1, 10),
        stress: clamp(Math.round(rec.stress), 1, 10),
        recoveryScore: clamp(Math.round(rec.recovery_score), 0, 100),
        notes: rec.notes ? String(rec.notes).slice(0, 400) : null,
        checkinDate,
        createdAt: serverTimestamp(),
      }),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveCoachMessageCloud(
  uid: string,
  msg: CloudCoachMessage,
): Promise<void> {
  const msgId = sanitizeId(msg.id, 'msg');
  const path = `users/${uid}/coachMessages/${msgId}`;
  try {
    await withVerifiedPermissionRetry(() =>
      setDoc(doc(db, 'users', uid, 'coachMessages', msgId), {
        ownerUid: uid,
        role: msg.role,
        text: msg.text.slice(0, 4000),
        safety: Boolean(msg.isSafety),
        createdAtIso: msg.createdAtIso.slice(0, 64),
        createdAt: serverTimestamp(),
      }),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveCoachMemoryCloud(uid: string, memory: CoachMemory): Promise<void> {
  const memKey = sanitizeId(memory.memory_key, 'mem').slice(0, 80);
  const path = `users/${uid}/coachMemories/${memKey}`;
  const refDoc = doc(db, 'users', uid, 'coachMemories', memKey);
  const value = Array.isArray(memory.memory_value)
    ? memory.memory_value.slice(0, 30).map(v => String(v).slice(0, 120))
    : typeof memory.memory_value === 'number'
    ? clamp(memory.memory_value, -100000, 100000)
    : typeof memory.memory_value === 'boolean'
    ? memory.memory_value
    : String(memory.memory_value ?? '').slice(0, 500);

  const mutablePayload = {
    memoryType: (memory.memory_type || 'preference').slice(0, 40),
    memoryValue: value,
    updatedAt: serverTimestamp(),
  };

  try {
    await upsertDocSafely(
      refDoc,
      { ownerUid: uid, memoryKey: memKey, ...mutablePayload },
      mutablePayload,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveWeeklyReportCloud(uid: string, report: WeeklyAiReport): Promise<void> {
  const reportId = sanitizeId(`rep_${Date.now()}`, 'rep');
  const path = `users/${uid}/weeklyReports/${reportId}`;
  try {
    await withVerifiedPermissionRetry(() =>
      setDoc(doc(db, 'users', uid, 'weeklyReports', reportId), {
        ownerUid: uid,
        generatedAtIso: (report.generatedAt || new Date().toISOString()).slice(0, 64),
        headline: (report.headline || 'Weekly Performance Summary').slice(0, 240),
        consistencySummary: (report.consistencySummary || '').slice(0, 1200),
        strengthProgress: (report.strengthProgress || '').slice(0, 1200),
        nutritionAdherence: (report.nutritionAdherence || '').slice(0, 1200),
        recoveryGuidance: (report.recoveryGuidance || '').slice(0, 1200),
        nextWeekFocus: (report.nextWeekFocus || '').slice(0, 300),
        actionItems: (report.actionItems ?? []).slice(0, 10).map(a => String(a).slice(0, 180)),
        createdAt: serverTimestamp(),
      }),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveFormSessionCloud(uid: string, session: FormAnalysisRecord): Promise<void> {
  const sessionId = sanitizeId(session.id, 'form');
  const path = `users/${uid}/formSessions/${sessionId}`;
  try {
    await withVerifiedPermissionRetry(() =>
      setDoc(doc(db, 'users', uid, 'formSessions', sessionId), {
        ownerUid: uid,
        exerciseName: session.exerciseName.slice(0, 100),
        postureScore: clamp(Math.round(session.postureScore), 0, 100),
        repCount: clamp(Math.round(session.repCount), 0, 1000),
        readinessStatus: (session.readinessStatus || '').slice(0, 60),
        cues: (session.cues ?? []).slice(0, 10).map(c => String(c).slice(0, 180)),
        createdAtIso: (session.createdAt || new Date().toISOString()).slice(0, 64),
        createdAt: serverTimestamp(),
      }),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveCircleNoteCloud(uid: string, post: CirclePost): Promise<void> {
  const noteId = sanitizeId(post.id, 'note');
  const path = `users/${uid}/circleNotes/${noteId}`;
  try {
    await withVerifiedPermissionRetry(() =>
      setDoc(doc(db, 'users', uid, 'circleNotes', noteId), {
        ownerUid: uid,
        author: (post.author || 'Athlete').slice(0, 80),
        note: (post.note || '').slice(0, 500),
        metric: (post.metric || '').slice(0, 120),
        createdAtIso: (post.createdAt || new Date().toISOString()).slice(0, 64),
        createdAt: serverTimestamp(),
      }),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveVideoOverrideCloud(
  uid: string,
  exerciseName: string,
  rec: ExerciseVideoAdminRecord,
): Promise<void> {
  const overrideId = sanitizeId(exerciseName.toLowerCase(), 'vid').slice(0, 100);
  const path = `users/${uid}/videoOverrides/${overrideId}`;
  const refDoc = doc(db, 'users', uid, 'videoOverrides', overrideId);
  const payload = stripUndefined({
    ownerUid: uid,
    exerciseName: exerciseName.slice(0, 100),
    status: rec.status ? rec.status.slice(0, 40) : undefined,
    customVideoUrl: rec.customVideoUrl !== undefined ? (rec.customVideoUrl ? rec.customVideoUrl.slice(0, 400) : null) : undefined,
    briefValidated: rec.briefValidated,
    validatedPromptBrief: rec.validatedPromptBrief ? rec.validatedPromptBrief.slice(0, 4000) : undefined,
    biomechanicalFlags: rec.biomechanicalFlags
      ? rec.biomechanicalFlags.slice(0, 20).map(f => String(f).slice(0, 180))
      : undefined,
    linkCheckStatus: rec.linkCheckStatus ? rec.linkCheckStatus.slice(0, 32) : undefined,
    linkHttpStatus: rec.linkHttpStatus ?? null,
    updatedAtIso: (rec.updatedAt || new Date().toISOString()).slice(0, 64),
    updatedAt: serverTimestamp(),
  });

  try {
    const { ownerUid: _o, exerciseName: _e, ...mutable } = payload;
    await upsertDocSafely(refDoc, payload, mutable);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

function deepCleanUndefined<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map(item => deepCleanUndefined(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = deepCleanUndefined(v);
      }
    }
    return out as T;
  }
  return input;
}

export async function savePhysiqueBlueprintCloud(
  uid: string,
  blueprint: StoredPhysiqueBlueprint,
): Promise<void> {
  const blueprintId = sanitizeId(blueprint.id || 'active', 'arch');
  const path = `users/${uid}/physiqueBlueprints/${blueprintId}`;
  const refDoc = doc(db, 'users', uid, 'physiqueBlueprints', blueprintId);

  const sanitizedConfig = deepCleanUndefined({
    ...blueprint.config,
    desiredPhysique: String(blueprint.config.desiredPhysique || 'lean_athletic').slice(0, 48),
    primaryGoal: normalizeGoal(blueprint.config.primaryGoal).slice(0, 40),
    fitnessLevel: normalizeLevel(blueprint.config.fitnessLevel),
    trainingDaysPerWeek: clamp(Math.round(blueprint.config.trainingDaysPerWeek || 4), 1, 7),
    sessionDurationMin: clamp(Math.round(blueprint.config.sessionDurationMin || 45), 15, 180),
    trainingLocation: blueprint.config.trainingLocation === 'home' ? 'home' : 'gym',
    trainingExperienceMonths: clamp(Math.round(blueprint.config.trainingExperienceMonths || 0), 0, 600),
    availableEquipment: (blueprint.config.availableEquipment ?? []).slice(0, 20).map(s => String(s).slice(0, 80)),
    targetBodyAreas: (blueprint.config.targetBodyAreas ?? []).slice(0, 10).map(s => String(s).slice(0, 40)),
    injuriesAndRestrictions: (blueprint.config.injuriesAndRestrictions ?? []).slice(0, 10).map(s => String(s).slice(0, 60)),
    customRestrictionNotes: String(blueprint.config.customRestrictionNotes || '').slice(0, 400),
  });

  const cleanSwaps: Record<string, string> = {};
  for (const [k, v] of Object.entries(blueprint.exerciseSwaps ?? {}).slice(0, 40)) {
    if (v) cleanSwaps[String(k).slice(0, 40)] = String(v).slice(0, 120);
  }

  const cleanHistory = (blueprint.adaptationHistory ?? []).slice(0, 25).map(item =>
    deepCleanUndefined({
      id: String(item.id || `adp_${Date.now()}`).slice(0, 80),
      createdAt: String(item.createdAt || new Date().toISOString()).slice(0, 64),
      trigger: String(item.trigger || 'manual').slice(0, 40),
      title: String(item.title || 'Plan Update').slice(0, 120),
      summary: String(item.summary || '').slice(0, 400),
      appliedAdjustment: String(item.appliedAdjustment || '').slice(0, 300),
    }),
  );

  const cleanSynthesis = blueprint.aiSynthesis
    ? deepCleanUndefined({
        generatedAt: String(blueprint.aiSynthesis.generatedAt || new Date().toISOString()).slice(0, 64),
        programThesis: String(blueprint.aiSynthesis.programThesis || '').slice(0, 1200),
        biomechanicalFocus: String(blueprint.aiSynthesis.biomechanicalFocus || '').slice(0, 1200),
        recoveryAndSafetyNote: String(blueprint.aiSynthesis.recoveryAndSafetyNote || '').slice(0, 1200),
        nutritionSynergyNote: String(blueprint.aiSynthesis.nutritionSynergyNote || '').slice(0, 1200),
        coachingCues: (blueprint.aiSynthesis.coachingCues ?? []).slice(0, 10).map(c => String(c).slice(0, 240)),
      })
    : null;

  const updatedAtIso = (blueprint.updatedAt || new Date().toISOString()).slice(0, 64);

  const mutablePayload = {
    config: sanitizedConfig,
    exerciseSwaps: cleanSwaps,
    adaptationHistory: cleanHistory,
    aiSynthesis: cleanSynthesis,
    nutritionSyncedAt: blueprint.nutritionSyncedAt ? String(blueprint.nutritionSyncedAt).slice(0, 64) : null,
    updatedAtIso,
    updatedAt: serverTimestamp(),
  };

  try {
    await upsertDocSafely(
      refDoc,
      { ownerUid: uid, ...mutablePayload, createdAt: serverTimestamp() },
      mutablePayload,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSafetyScreeningCloud(
  uid: string,
  screening: SafetyScreeningProfile,
): Promise<void> {
  const path = `users/${uid}/safetyScreenings/current`;
  const refDoc = doc(db, 'users', uid, 'safetyScreenings', 'current');
  const cleanConditions = (screening.diagnosedChronicConditions ?? [])
    .filter(c => String(c) !== LACTATION_CONDITION_SENTINEL)
    .map(s => String(s).slice(0, 120));
  const encodedConditions = screening.breastfeeding
    ? [...cleanConditions.slice(0, 14), LACTATION_CONDITION_SENTINEL]
    : cleanConditions.slice(0, 15);

  const mutablePayload = {
    parqChestPain: Boolean(screening.parqCardiacOrChestPain),
    parqDizzinessOrFainting: Boolean(screening.dizzinessOrSyncope),
    pregnantOrPostpartum: Boolean(screening.pregnantOrPostpartum),
    recentSurgeryOrAcuteInjury: Boolean(screening.recentSurgeryOrAcuteInjury),
    severeJointPain: Boolean(screening.severeJointPain),
    disorderedEatingHistory: Boolean(screening.disorderedEatingHistory),
    physicianCleared: Boolean(screening.physicianClearedForExercise),
    chronicConditions: encodedConditions,
    medicationFlags: (screening.medicationsAffectingExercise ?? []).slice(0, 15).map(s => String(s).slice(0, 120)),
    allergiesAndIntolerances: (screening.allergiesAndIntolerances ?? []).slice(0, 20).map(s => String(s).slice(0, 120)),
    clinicalNotes: String(screening.customClinicalNotes || '').slice(0, 600),
    screenedAtIso: String(screening.completedAt || '').slice(0, 64),
    updatedAt: serverTimestamp(),
  };

  try {
    try {
      await upsertDocSafely(
        refDoc,
        { ownerUid: uid, ...mutablePayload },
        mutablePayload,
      );
    } catch (upsertErr) {
      if (isPermissionDeniedFirestoreError(upsertErr)) {
        await withVerifiedPermissionRetry(() =>
          setDoc(refDoc, { ownerUid: uid, ...mutablePayload }),
        );
      } else {
        throw upsertErr;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveGovernanceReviewCloud(
  uid: string,
  review: ProfessionalReviewItem,
): Promise<void> {
  const docId = sanitizeId(review.id, 'rev');
  const path = `users/${uid}/governanceReviews/${docId}`;
  const refDoc = doc(db, 'users', uid, 'governanceReviews', docId);
  const statusVal =
    review.status === 'approved' || review.status === 'changes_requested'
      ? review.status
      : 'pending_review';
  const domainVal =
    review.category === 'nutrition_rule'
      ? 'nutrition'
      : review.category === 'safety_policy'
      ? 'safety'
      : 'workout';

  const mutablePayload = {
    status: statusVal,
    reviewerName: String(review.reviewerName || '').slice(0, 100),
    reviewerRole: String(review.requiredReviewerRole || '').slice(0, 100),
    reviewerCredential: String(review.reviewerCredentialId || '').slice(0, 120),
    reviewNotes: String(review.reviewNotes || '').slice(0, 600),
    reviewedAtIso: review.reviewedAt ? String(review.reviewedAt).slice(0, 64) : null,
    updatedAt: serverTimestamp(),
  };

  const createPayload = {
    ownerUid: uid,
    reviewId: docId.slice(0, 80),
    domain: domainVal,
    title: String(review.title || 'Protocol Review').slice(0, 140),
    ...mutablePayload,
  };

  try {
    await upsertDocSafely(refDoc, createPayload, mutablePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveWearableMetricCloud(
  uid: string,
  metric: WearableMetric,
): Promise<void> {
  const dateKey = normalizeDateKey(metric.metricDate);
  const path = `users/${uid}/wearableMetrics/${dateKey}`;
  const refDoc = doc(db, 'users', uid, 'wearableMetrics', dateKey);
  const validSources = new Set([
    'health_connect_android',
    'health_export_file',
    'web_bluetooth_hr',
    'manual_wearable',
  ]);
  const sourceType = validSources.has(metric.sourceType) ? metric.sourceType : 'manual_wearable';
  const mutablePayload = {
    restingHrBpm:
      metric.restingHrBpm !== null && metric.restingHrBpm !== undefined
        ? clamp(Math.round(metric.restingHrBpm), 28, 220)
        : null,
    avgHrBpm:
      metric.avgHrBpm !== null && metric.avgHrBpm !== undefined
        ? clamp(Math.round(metric.avgHrBpm), 28, 230)
        : null,
    stepsCount:
      metric.stepsCount !== null && metric.stepsCount !== undefined
        ? clamp(Math.round(metric.stepsCount), 0, 200000)
        : null,
    sourceType,
    deviceName: (metric.deviceName || 'Wearable Device').slice(0, 100),
    syncedAtIso: (metric.syncedAt || new Date().toISOString()).slice(0, 64),
    updatedAt: serverTimestamp(),
  };

  try {
    await upsertDocSafely(
      refDoc,
      { ownerUid: uid, metricDate: dateKey, ...mutablePayload },
      mutablePayload,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveExerciseMasteryCloud(
  uid: string,
  record: ExerciseMasteryRecord,
): Promise<void> {
  const key = sanitizeId(record.exerciseKey || record.exerciseName.toLowerCase(), 'ex').slice(0, 80);
  const path = `users/${uid}/exerciseMastery/${key}`;
  const refDoc = doc(db, 'users', uid, 'exerciseMastery', key);

  const mutablePayload = {
    exerciseName: (record.exerciseName || key).slice(0, 100),
    cuesViewed: Boolean(record.cuesViewed),
    slowMoUsed: Boolean(record.slowMoUsed),
    mistakeCompared: Boolean(record.mistakeCompared),
    voiceUsed: Boolean(record.voiceUsed),
    updatedAtIso: (record.updatedAt || new Date().toISOString()).slice(0, 64),
    updatedAt: serverTimestamp(),
  };

  try {
    await upsertDocSafely(
      refDoc,
      { ownerUid: uid, exerciseKey: key, ...mutablePayload },
      mutablePayload,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

async function migrateMissingRecords(
  uid: string,
  local: Partial<AppState>,
): Promise<number> {
  let migratedCount = 0;

  if (Array.isArray(local.savedWorkoutPlans)) {
    for (const plan of local.savedWorkoutPlans) {
      const id = sanitizeId(plan.id || `plan_${Date.now()}`, 'plan');
      const refDoc = doc(db, 'users', uid, 'workoutPlans', id);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveWorkoutPlanCloud(uid, { ...plan, id });
        migratedCount++;
      }
    }
  }

  if (Array.isArray(local.workoutLogs)) {
    for (const log of local.workoutLogs) {
      const id = sanitizeId(log.id || `wlog_${Date.now()}`, 'wlog');
      const refDoc = doc(db, 'users', uid, 'workoutLogs', id);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveWorkoutLogCloud(uid, { ...log, id, user_id: uid });
        migratedCount++;
      }
    }
  }

  if (local.nutritionLogsByDate) {
    for (const [rawDateKey, nutLog] of Object.entries(local.nutritionLogsByDate)) {
      if (!nutLog) continue;
      const dateKey = normalizeDateKey(nutLog.log_date || rawDateKey);
      const refDoc = doc(db, 'users', uid, 'nutritionLogs', dateKey);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveNutritionLogCloud(uid, { ...nutLog, log_date: dateKey, user_id: uid });
        migratedCount++;
      }
    }
  }

  if (local.habitsByDate) {
    for (const [rawDateKey, habits] of Object.entries(local.habitsByDate)) {
      if (!habits) continue;
      const dateKey = normalizeDateKey(rawDateKey);
      const refDoc = doc(db, 'users', uid, 'dailyHabits', dateKey);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveDailyHabitsCloud(uid, dateKey, habits);
        migratedCount++;
      }
    }
  }

  if (local.dailyUsage?.date && local.dailyUsage.coach_messages_sent > 0) {
    const dateKey = normalizeDateKey(local.dailyUsage.date);
    const refDoc = doc(db, 'users', uid, 'dailyUsage', dateKey);
    const snap = await getDoc(refDoc);
    if (!snap.exists()) {
      await saveDailyUsageCloud(uid, dateKey, local.dailyUsage.coach_messages_sent);
      migratedCount++;
    }
  }

  if (Array.isArray(local.progressEntries)) {
    for (const entry of local.progressEntries) {
      const id = sanitizeId(entry.id || `prog_${Date.now()}`, 'prog');
      const refDoc = doc(db, 'users', uid, 'progressEntries', id);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveProgressEntryCloud(uid, { ...entry, id, user_id: uid });
        migratedCount++;
      }
    }
  }

  if (Array.isArray(local.progressPhotos)) {
    for (const photo of local.progressPhotos.slice(0, 12)) {
      const id = sanitizeId(photo.id || `pphoto_${Date.now()}`, 'pphoto');
      const refDoc = doc(db, 'users', uid, 'progressPhotos', id);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        try {
          await uploadAndSaveProgressPhotoCloud(uid, { ...photo, id });
          migratedCount++;
        } catch (err) {
          console.warn('Skipped legacy local photo that could not be uploaded cleanly:', err);
        }
      }
    }
  }

  if (Array.isArray(local.personalRecords)) {
    for (const pr of local.personalRecords) {
      const id = sanitizeId(pr.id || `pr_${Date.now()}`, 'pr');
      const refDoc = doc(db, 'users', uid, 'personalRecords', id);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await savePersonalRecordCloud(uid, { ...pr, id });
        migratedCount++;
      }
    }
  }

  if (Array.isArray(local.recoveryCheckins)) {
    for (const rec of local.recoveryCheckins) {
      const id = sanitizeId(rec.id || `rec_${Date.now()}`, 'rec');
      const refDoc = doc(db, 'users', uid, 'recoveryCheckins', id);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveRecoveryCheckinCloud(uid, { ...rec, id, user_id: uid });
        migratedCount++;
      }
    }
  }

  if (Array.isArray(local.memories)) {
    for (const mem of local.memories) {
      const memKey = sanitizeId(mem.memory_key, 'mem').slice(0, 80);
      const refDoc = doc(db, 'users', uid, 'coachMemories', memKey);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveCoachMemoryCloud(uid, { ...mem, memory_key: memKey, user_id: uid });
        migratedCount++;
      }
    }
  }

  if (Array.isArray(local.formSessions)) {
    for (const fs of local.formSessions.slice(0, 20)) {
      const id = sanitizeId(fs.id || `form_${Date.now()}`, 'form');
      const refDoc = doc(db, 'users', uid, 'formSessions', id);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveFormSessionCloud(uid, { ...fs, id });
        migratedCount++;
      }
    }
  }

  if (local.circleState?.posts) {
    for (const post of local.circleState.posts) {
      const id = sanitizeId(post.id || `note_${Date.now()}`, 'note');
      const refDoc = doc(db, 'users', uid, 'circleNotes', id);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveCircleNoteCloud(uid, { ...post, id });
        migratedCount++;
      }
    }
  }

  if (local.latestWeeklyReport) {
    const reports = await queryUserCollection(uid, 'weeklyReports');
    if (reports.length === 0) {
      await saveWeeklyReportCloud(uid, local.latestWeeklyReport);
      migratedCount++;
    }
  }

  if (local.videoAdminRecords) {
    for (const [exerciseName, rec] of Object.entries(local.videoAdminRecords)) {
      const id = sanitizeId(exerciseName.toLowerCase(), 'vid').slice(0, 100);
      const refDoc = doc(db, 'users', uid, 'videoOverrides', id);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveVideoOverrideCloud(uid, exerciseName, rec);
        migratedCount++;
      }
    }
  }

  if (local.physiqueBlueprint) {
    const refDoc = doc(db, 'users', uid, 'physiqueBlueprints', 'active');
    const snap = await getDoc(refDoc);
    if (!snap.exists()) {
      await savePhysiqueBlueprintCloud(uid, { ...local.physiqueBlueprint, id: 'active' });
      migratedCount++;
    }
  }

  if (local.safetyScreening && local.safetyScreening.completedAt) {
    const refDoc = doc(db, 'users', uid, 'safetyScreenings', 'current');
    const snap = await getDoc(refDoc);
    if (!snap.exists()) {
      await saveSafetyScreeningCloud(uid, local.safetyScreening);
      migratedCount++;
    }
  }

  if (Array.isArray(local.professionalReviews)) {
    for (const rev of local.professionalReviews) {
      if (rev.status !== 'pending_review') {
        const revId = sanitizeId(rev.id, 'rev');
        const refDoc = doc(db, 'users', uid, 'governanceReviews', revId);
        const snap = await getDoc(refDoc);
        if (!snap.exists()) {
          await saveGovernanceReviewCloud(uid, rev);
          migratedCount++;
        }
      }
    }
  }

  if (Array.isArray(local.wearableMetrics)) {
    for (const wm of local.wearableMetrics.slice(0, 60)) {
      if (!wm?.metricDate) continue;
      const dateKey = normalizeDateKey(wm.metricDate);
      const refDoc = doc(db, 'users', uid, 'wearableMetrics', dateKey);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveWearableMetricCloud(uid, { ...wm, metricDate: dateKey });
        migratedCount++;
      }
    }
  }

  if (local.exerciseMastery && typeof local.exerciseMastery === 'object') {
    for (const [key, rec] of Object.entries(local.exerciseMastery)) {
      if (!rec || typeof rec.exerciseName !== 'string') continue;
      const safeKey = sanitizeId(rec.exerciseKey || key, 'ex').slice(0, 80);
      const refDoc = doc(db, 'users', uid, 'exerciseMastery', safeKey);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        await saveExerciseMasteryCloud(uid, { ...rec, exerciseKey: safeKey });
        migratedCount++;
      }
    }
  }

  // Verify cloud write readability before archiving & clearing active localStorage key
  const verifySnap = await getDoc(doc(db, 'users', uid));
  if (!verifySnap.exists()) {
    throw new Error('Verification check failed after local migration.');
  }

  const existingData = verifySnap.data() as Record<string, unknown>;
  const profileMergePatch: Record<string, unknown> = {};
  if (local.profile && existingData.onboardingCompleted === false && local.profile.onboarding_completed) {
    const defaults = buildDefaultProfile();
    if (local.profile.name && local.profile.name !== defaults.name) {
      profileMergePatch.name = local.profile.name.slice(0, 80);
    }
    if (local.profile.age !== null && local.profile.age !== undefined) {
      profileMergePatch.age = clamp(Math.round(local.profile.age), 13, 110);
    }
    if (local.profile.sex) {
      profileMergePatch.sex = local.profile.sex.slice(0, 20);
    }
    if (local.profile.height_cm !== null && local.profile.height_cm !== undefined) {
      profileMergePatch.heightCm = clamp(local.profile.height_cm, 80, 260);
    }
    if (local.profile.weight_kg !== null && local.profile.weight_kg !== undefined) {
      profileMergePatch.weightKg = clamp(local.profile.weight_kg, 25, 350);
    }
    profileMergePatch.goal = normalizeGoal(local.profile.goal);
    profileMergePatch.fitnessLevel = normalizeLevel(local.profile.fitness_level);
    profileMergePatch.trainingDaysPerWeek = clamp(Math.round(local.profile.training_days_per_week || 4), 1, 7);
    profileMergePatch.workoutDurationMin = clamp(Math.round(local.profile.workout_duration_min || 40), 5, 180);
    profileMergePatch.trainingLocation = (local.profile.training_location || 'gym').slice(0, 20);
    profileMergePatch.dietaryPreference = (local.profile.dietary_preference || 'balanced').slice(0, 32);
    if (Array.isArray(local.profile.food_preferences) && local.profile.food_preferences.length > 0) {
      profileMergePatch.foodPreferences = local.profile.food_preferences.slice(0, 20).map(s => String(s).slice(0, 100));
    }
    profileMergePatch.availableEquipment = (local.profile.available_equipment ?? []).slice(0, 20).map(s => String(s).slice(0, 100));
    if (local.profile.keto_carb_limit_g === null) {
      profileMergePatch.ketoCarbLimitG = null;
    } else if (
      typeof local.profile.keto_carb_limit_g === 'number' &&
      Number.isFinite(local.profile.keto_carb_limit_g)
    ) {
      profileMergePatch.ketoCarbLimitG = clamp(Math.round(local.profile.keto_carb_limit_g), 15, 100);
    }
    profileMergePatch.onboardingCompleted = true;
  }

  const migratedAt = new Date().toISOString().slice(0, 64);
  try {
    if (needsUserDocNormalization(uid, existingData)) {
      const normalized = buildNormalizedUserDocument(
        uid,
        auth.currentUser?.email ?? null,
        existingData,
        undefined,
        { migratedFromLocalAt: migratedAt },
      );
      await setDoc(doc(db, 'users', uid), {
        ...normalized,
        ...profileMergePatch,
        migratedFromLocalAt: migratedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      try {
        await updateDoc(doc(db, 'users', uid), {
          ...profileMergePatch,
          migratedFromLocalAt: migratedAt,
          updatedAt: serverTimestamp(),
        });
      } catch (updateErr) {
        const errCode = (updateErr as { code?: string })?.code ?? '';
        const errMsg = updateErr instanceof Error ? updateErr.message.toLowerCase() : '';
        if (errCode === 'permission-denied' || errMsg.includes('permission')) {
          const normalized = buildNormalizedUserDocument(
            uid,
            auth.currentUser?.email ?? null,
            existingData,
            undefined,
            { migratedFromLocalAt: migratedAt },
          );
          await setDoc(doc(db, 'users', uid), {
            ...normalized,
            ...profileMergePatch,
            migratedFromLocalAt: migratedAt,
            updatedAt: serverTimestamp(),
          });
        } else {
          throw updateErr;
        }
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
  markUidMigratedLocally(uid);
  clearLocalUnmigratedState(uid);

  return migratedCount;
}

export async function mergePendingLocalDataIntoCloud(user: User): Promise<number> {
  const inspected = inspectPendingLocalState();
  if (!inspected) {
    markUidMigratedLocally(user.uid);
    return 0;
  }
  return migrateMissingRecords(user.uid, inspected.rawState);
}

export async function loadAllUserCloudData(
  uid: string,
  preloadedUserSnap?: DocumentSnapshot<DocumentData>,
): Promise<{
  appState: AppState;
  coachMessages: CloudCoachMessage[];
  savedWorkoutPlans: Workout[];
  migratedFromLocalAt: string | null;
}> {
  const today = getLocalDateKey();
  const userSnap =
    preloadedUserSnap && preloadedUserSnap.exists()
      ? preloadedUserSnap
      : await getDocWithOnlineRetry(doc(db, 'users', uid));
  if (!userSnap.exists()) {
    throw new Error('User profile missing from Firestore.');
  }
  const parsedRoot = fromFirestoreProfileDoc(uid, userSnap.data() as Record<string, unknown>);
  const profile = parsedRoot.profile;

  // Query user subcollections in small batches of 4 so we do not open 20+ simultaneous
  // short-lived WatchStream targets at startup (prevents Firestore 13.4.0 ca9 Watch races).
  const [workoutPlanDocs, workoutLogDocs, nutritionLogDocs, habitDocs] = await Promise.all([
    queryUserCollection(uid, 'workoutPlans'),
    queryUserCollection(uid, 'workoutLogs'),
    queryUserCollection(uid, 'nutritionLogs'),
    queryUserCollection(uid, 'dailyHabits'),
  ]);
  const [usageDocs, progressEntryDocs, progressPhotoDocs, prDocs] = await Promise.all([
    queryUserCollection(uid, 'dailyUsage'),
    queryUserCollection(uid, 'progressEntries'),
    queryUserCollection(uid, 'progressPhotos'),
    queryUserCollection(uid, 'personalRecords'),
  ]);
  const [recoveryDocs, coachMsgDocs, memoryDocs, weeklyReportDocs] = await Promise.all([
    queryUserCollection(uid, 'recoveryCheckins'),
    queryUserCollection(uid, 'coachMessages'),
    queryUserCollection(uid, 'coachMemories'),
    queryUserCollection(uid, 'weeklyReports'),
  ]);
  const [formSessionDocs, circleNoteDocs, videoOverrideDocs, physiqueBlueprintDocs] =
    await Promise.all([
      queryUserCollection(uid, 'formSessions'),
      queryUserCollection(uid, 'circleNotes'),
      queryUserCollection(uid, 'videoOverrides'),
      queryUserCollection(uid, 'physiqueBlueprints'),
    ]);
  const [safetyScreeningDocs, governanceReviewDocs, wearableMetricDocs, exerciseMasteryDocs] =
    await Promise.all([
      queryUserCollection(uid, 'safetyScreenings'),
      queryUserCollection(uid, 'governanceReviews'),
      queryUserCollection(uid, 'wearableMetrics'),
      queryUserCollection(uid, 'exerciseMastery'),
    ]);

  const savedWorkoutPlans: Workout[] = workoutPlanDocs
    .map(d => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || 'Custom Workout'),
        type: String(data.type || 'strength'),
        description: (data.description as string | null) ?? null,
        duration_min: Number(data.durationMin || 40),
        difficulty: String(data.difficulty || 'intermediate'),
        equipment: Array.isArray(data.equipment) ? (data.equipment as string[]) : [],
        location: String(data.location || 'gym'),
        goal_category: String(data.goalCategory || 'general_fitness'),
        exercises: Array.isArray(data.exercises) ? data.exercises : [],
        is_rescue: false,
        rescue_duration_min: null,
        created_at: isoFromTimestamp(data.createdAt),
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const workoutLogs: WorkoutLog[] = workoutLogDocs
    .map(d => {
      const data = d.data();
      return {
        id: d.id,
        user_id: uid,
        workout_id: (data.workoutId as string | null) ?? null,
        workout_name: (data.workoutName as string | null) ?? 'Workout Session',
        completed_exercises: Array.isArray(data.completedExercises) ? data.completedExercises : [],
        duration_min: (data.durationMin as number | null) ?? null,
        difficulty: (data.difficulty as string | null) ?? null,
        difficulty_feedback: (data.difficultyFeedback as string | null) ?? null,
        completion_pct: (data.completionPct as number | null) ?? null,
        notes: (data.notes as string | null) ?? null,
        completed_at: String(data.completedAtIso || isoFromTimestamp(data.createdAt)),
        created_at: isoFromTimestamp(data.createdAt, String(data.completedAtIso || '')),
      };
    })
    .sort((a, b) => b.completed_at.localeCompare(a.completed_at));

  const latestScreeningDoc = safetyScreeningDocs[0];
  const rawScreeningData = latestScreeningDoc ? latestScreeningDoc.data() : null;
  const safetyScreening = normalizeSafetyScreening(
    rawScreeningData
      ? {
          parqCardiacOrChestPain: Boolean(rawScreeningData.parqChestPain),
          dizzinessOrSyncope: Boolean(rawScreeningData.parqDizzinessOrFainting),
          pregnantOrPostpartum: Boolean(rawScreeningData.pregnantOrPostpartum),
          recentSurgeryOrAcuteInjury: Boolean(rawScreeningData.recentSurgeryOrAcuteInjury),
          severeJointPain: Boolean(rawScreeningData.severeJointPain),
          disorderedEatingHistory: Boolean(rawScreeningData.disorderedEatingHistory),
          physicianClearedForExercise: Boolean(rawScreeningData.physicianCleared),
          diagnosedChronicConditions: Array.isArray(rawScreeningData.chronicConditions)
            ? (rawScreeningData.chronicConditions as SafetyScreeningProfile['diagnosedChronicConditions'])
            : undefined,
          medicationsAffectingExercise: Array.isArray(rawScreeningData.medicationFlags)
            ? (rawScreeningData.medicationFlags as SafetyScreeningProfile['medicationsAffectingExercise'])
            : undefined,
          allergiesAndIntolerances: Array.isArray(rawScreeningData.allergiesAndIntolerances)
            ? (rawScreeningData.allergiesAndIntolerances as string[])
            : undefined,
          customClinicalNotes: String(rawScreeningData.clinicalNotes || ''),
          completedAt: rawScreeningData.screenedAtIso ? String(rawScreeningData.screenedAtIso) : null,
          updatedAt: isoFromTimestamp(rawScreeningData.updatedAt),
        }
      : null,
    profile.food_preferences ?? [],
  );

  const nutritionLogsByDate: Record<string, NutritionLog> = {};
  for (const d of nutritionLogDocs) {
    const data = d.data();
    const dateKey = String(data.logDate || d.id);
    nutritionLogsByDate[dateKey] = {
      id: `nut-${dateKey}`,
      user_id: uid,
      log_date: dateKey,
      meals: Array.isArray(data.meals) ? (data.meals as Meal[]) : [],
      protein_target_g: Number(data.proteinTargetG || 140),
      protein_consumed_g: Number(data.proteinConsumedG || 0),
      water_target_ml: Number(data.waterTargetMl || 2500),
      water_consumed_ml: Number(data.waterConsumedMl || 0),
      calories_target: Number(data.caloriesTarget || 2200),
      calories_consumed: Number(data.caloriesConsumed || 0),
      created_at: isoFromTimestamp(data.createdAt),
      updated_at: isoFromTimestamp(data.updatedAt),
    };
  }
  if (!nutritionLogsByDate[today]) {
    nutritionLogsByDate[today] = createNutritionLogForDate(profile, today, safetyScreening);
  } else {
    nutritionLogsByDate[today] = enforceNutritionLogSafety(
      nutritionLogsByDate[today],
      profile,
      safetyScreening,
    );
  }

  const habitsByDate: Record<string, DailyHabitsRecord> = {};
  for (const d of habitDocs) {
    const data = d.data();
    const dateKey = String(data.habitDate || d.id);
    habitsByDate[dateKey] = {
      meditationDone: Boolean(data.meditationDone),
      meditationMinutes: Number(data.meditationMinutes || 10),
      mobilityDone: Boolean(data.mobilityDone),
      stepsCount: Number(data.stepsCount || 0),
    };
  }
  if (!habitsByDate[today]) {
    habitsByDate[today] = { ...DEFAULT_DAILY_HABITS };
  }

  const todayUsageDoc = usageDocs.find(d => d.id === today || d.data().usageDate === today);
  const dailyUsage = {
    date: today,
    coach_messages_sent: todayUsageDoc ? Number(todayUsageDoc.data().coachMessagesSent || 0) : 0,
  };

  const progressEntries: ProgressEntry[] = progressEntryDocs
    .map(d => {
      const data = d.data();
      return {
        id: d.id,
        user_id: uid,
        weight_kg: (data.weightKg as number | null) ?? null,
        body_fat_pct: (data.bodyFatPct as number | null) ?? null,
        muscle_mass_kg: (data.muscleMassKg as number | null) ?? null,
        waist_cm: (data.waistCm as number | null) ?? null,
        chest_cm: (data.chestCm as number | null) ?? null,
        notes: (data.notes as string | null) ?? null,
        entry_date: String(data.entryDate || today),
        created_at: isoFromTimestamp(data.createdAt),
      };
    })
    .sort((a, b) => a.entry_date.localeCompare(b.entry_date));

  const progressPhotos: ProgressPhoto[] = progressPhotoDocs
    .map(d => {
      const data = d.data();
      return {
        id: d.id,
        imageDataUrl: String(data.imageDataUrl || ''),
        storagePath: (data.storagePath as string | null) ?? null,
        storageBackend:
          data.storageBackend === 'firebase_storage'
            ? ('firebase_storage' as const)
            : ('firestore_compressed' as const),
        date: String(data.date || today),
        weightKg: (data.weightKg as number | null) ?? null,
        label: (VALID_PHOTO_LABELS.has(String(data.label))
          ? data.label
          : 'Front') as ProgressPhoto['label'],
        notes: String(data.notes || ''),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const personalRecords: PersonalRecord[] = prDocs
    .map(d => {
      const data = d.data();
      return {
        id: d.id,
        exerciseName: String(data.exerciseName || ''),
        weightKg: Number(data.weightKg || 0),
        reps: Number(data.reps || 1),
        estimated1RmKg: Number(data.estimated1RmKg || 0),
        achievedAt: String(data.achievedAtIso || isoFromTimestamp(data.createdAt)),
      };
    })
    .sort((a, b) => b.achievedAt.localeCompare(a.achievedAt));

  const recoveryCheckins: RecoveryCheckin[] = recoveryDocs
    .map(d => {
      const data = d.data();
      return {
        id: d.id,
        user_id: uid,
        energy: Number(data.energy || 7),
        sleep_quality: Number(data.sleepQuality || 7),
        soreness: Number(data.soreness || 4),
        stress: Number(data.stress || 4),
        recovery_score: Number(data.recoveryScore || 70),
        notes: (data.notes as string | null) ?? null,
        checkin_date: String(data.checkinDate || today),
        created_at: isoFromTimestamp(data.createdAt),
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const coachMessages: CloudCoachMessage[] = coachMsgDocs
    .map(d => {
      const data = d.data();
      return {
        id: d.id,
        role: (data.role === 'user' ? 'user' : 'aria') as 'user' | 'aria',
        text: String(data.text || ''),
        isSafety: Boolean(data.safety),
        createdAtIso: String(data.createdAtIso || isoFromTimestamp(data.createdAt)),
      };
    })
    .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));

  const memories: CoachMemory[] = memoryDocs.map(d => {
    const data = d.data();
    return {
      id: d.id,
      user_id: uid,
      memory_type: String(data.memoryType || 'preference'),
      memory_key: String(data.memoryKey || d.id),
      memory_value: data.memoryValue,
      created_at: isoFromTimestamp(data.updatedAt),
      updated_at: isoFromTimestamp(data.updatedAt),
    };
  });

  const sortedReports = weeklyReportDocs
    .map(d => {
      const data = d.data();
      return {
        generatedAt: String(data.generatedAtIso || isoFromTimestamp(data.createdAt)),
        headline: String(data.headline || ''),
        consistencySummary: String(data.consistencySummary || ''),
        strengthProgress: String(data.strengthProgress || ''),
        nutritionAdherence: String(data.nutritionAdherence || ''),
        recoveryGuidance: String(data.recoveryGuidance || ''),
        nextWeekFocus: String(data.nextWeekFocus || ''),
        actionItems: Array.isArray(data.actionItems) ? (data.actionItems as string[]) : [],
      } as WeeklyAiReport;
    })
    .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));

  const formSessions: FormAnalysisRecord[] = formSessionDocs
    .map(d => {
      const data = d.data();
      return {
        id: d.id,
        exerciseName: String(data.exerciseName || ''),
        postureScore: Number(data.postureScore || 0),
        repCount: Number(data.repCount || 0),
        readinessStatus: String(data.readinessStatus || ''),
        cues: Array.isArray(data.cues) ? (data.cues as string[]) : [],
        createdAt: String(data.createdAtIso || isoFromTimestamp(data.createdAt)),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const circlePosts: CirclePost[] = circleNoteDocs
    .map(d => {
      const data = d.data();
      return {
        id: d.id,
        author: String(data.author || 'Athlete'),
        note: String(data.note || ''),
        metric: String(data.metric || ''),
        createdAt: String(data.createdAtIso || isoFromTimestamp(data.createdAt)),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const circleState: FitnessCircleState = {
    activeCircleName: parsedRoot.circleName,
    inviteCode: parsedRoot.circleInviteCode,
    shareStreakOnly: parsedRoot.circleShareStreakOnly,
    posts: circlePosts,
  };

  const videoAdminRecords: Record<string, ExerciseVideoAdminRecord> = {};
  for (const d of videoOverrideDocs) {
    const data = d.data();
    const exName = String(data.exerciseName || '');
    if (!exName) continue;
    videoAdminRecords[exName] = {
      status: data.status as ExerciseVideoAdminRecord['status'],
      customVideoUrl: (data.customVideoUrl as string | null) ?? null,
      briefValidated: typeof data.briefValidated === 'boolean' ? data.briefValidated : undefined,
      validatedPromptBrief: (data.validatedPromptBrief as string | undefined) ?? undefined,
      biomechanicalFlags: Array.isArray(data.biomechanicalFlags)
        ? (data.biomechanicalFlags as string[])
        : undefined,
      linkCheckStatus: data.linkCheckStatus as ExerciseVideoAdminRecord['linkCheckStatus'],
      linkHttpStatus: (data.linkHttpStatus as number | null) ?? null,
      updatedAt: String(data.updatedAtIso || isoFromTimestamp(data.updatedAt)),
    };
  }

  const latestBlueprintDoc = physiqueBlueprintDocs[0];
  let physiqueBlueprint: StoredPhysiqueBlueprint | null = null;
  if (latestBlueprintDoc) {
    const bData = latestBlueprintDoc.data();
    if (bData.config && typeof bData.config === 'object') {
      physiqueBlueprint = {
        id: latestBlueprintDoc.id,
        config: bData.config as StoredPhysiqueBlueprint['config'],
        exerciseSwaps:
          bData.exerciseSwaps && typeof bData.exerciseSwaps === 'object'
            ? (bData.exerciseSwaps as Record<string, string>)
            : {},
        adaptationHistory: Array.isArray(bData.adaptationHistory)
          ? (bData.adaptationHistory as StoredPhysiqueBlueprint['adaptationHistory'])
          : [],
        aiSynthesis:
          bData.aiSynthesis && typeof bData.aiSynthesis === 'object'
            ? (bData.aiSynthesis as StoredPhysiqueBlueprint['aiSynthesis'])
            : null,
        nutritionSyncedAt: (bData.nutritionSyncedAt as string | null) ?? null,
        updatedAt: String(bData.updatedAtIso || isoFromTimestamp(bData.updatedAt)),
      };
    }
  }


  const cloudReviews = governanceReviewDocs.map(d => {
    const data = d.data();
    return {
      id: String(data.reviewId || d.id),
      title: String(data.title || ''),
      status: data.status as ProfessionalReviewItem['status'],
      reviewerName: data.reviewerName ? String(data.reviewerName) : null,
      reviewerCredentialId: data.reviewerCredential ? String(data.reviewerCredential) : null,
      reviewedAt: data.reviewedAtIso ? String(data.reviewedAtIso) : null,
      reviewNotes: String(data.reviewNotes || ''),
    } as ProfessionalReviewItem;
  });
  const professionalReviews = mergeProfessionalReviews(cloudReviews);

  const wearableMetrics: WearableMetric[] = wearableMetricDocs
    .map(d => {
      const data = d.data();
      return {
        metricDate: String(data.metricDate || d.id),
        restingHrBpm:
          typeof data.restingHrBpm === 'number' ? data.restingHrBpm : null,
        avgHrBpm: typeof data.avgHrBpm === 'number' ? data.avgHrBpm : null,
        stepsCount: typeof data.stepsCount === 'number' ? data.stepsCount : null,
        sourceType: (data.sourceType as WearableMetric['sourceType']) || 'manual_wearable',
        deviceName: String(data.deviceName || 'Wearable Device'),
        syncedAt: String(data.syncedAtIso || isoFromTimestamp(data.updatedAt)),
      };
    })
    .sort((a, b) => a.metricDate.localeCompare(b.metricDate));

  const exerciseMastery: Record<string, ExerciseMasteryRecord> = {};
  for (const d of exerciseMasteryDocs) {
    const data = d.data();
    const key = String(data.exerciseKey || d.id);
    exerciseMastery[key] = {
      exerciseKey: key,
      exerciseName: String(data.exerciseName || key),
      cuesViewed: Boolean(data.cuesViewed),
      slowMoUsed: Boolean(data.slowMoUsed),
      mistakeCompared: Boolean(data.mistakeCompared),
      voiceUsed: Boolean(data.voiceUsed),
      updatedAt: String(data.updatedAtIso || isoFromTimestamp(data.updatedAt)),
    };
  }

  return {
    appState: {
      profile,
      recoveryCheckins,
      workoutLogs,
      savedWorkoutPlans,
      nutritionLogsByDate,
      habitsByDate,
      memories,
      progressEntries,
      progressPhotos,
      personalRecords,
      latestWeeklyReport: sortedReports[0] ?? null,
      dailyUsage,
      joinedMissionIds: parsedRoot.joinedMissionIds,
      formSessions,
      circleState,
      videoAdminRecords,
      physiqueBlueprint,
      safetyScreening,
      professionalReviews,
      wearableMetrics,
      exerciseMastery,
    },
    coachMessages,
    savedWorkoutPlans,
    migratedFromLocalAt: parsedRoot.migratedFromLocalAt,
  };
}

export async function bootstrapAuthenticatedUserCloud(user: User): Promise<CloudBootstrapResult> {
  const userRef = doc(db, 'users', user.uid);
  let snap;
  try {
    snap = await getDocWithOnlineRetry(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
  }

  const migratedUids = getMigratedUids();
  const alreadyMarkedLocally = migratedUids.includes(user.uid);
  const localInspection = !alreadyMarkedLocally ? inspectPendingLocalState() : null;

  let isNewAccount = false;
  let autoMigratedCount = 0;

  const pendingAcceptance = readPendingRegistrationAcceptance();

  if (!snap.exists()) {
    isNewAccount = true;
    const baseProfile = buildInitialCloudProfile(user, localInspection?.rawState.profile);
    const seedProfile: Profile = pendingAcceptance
      ? {
          ...baseProfile,
          terms_accepted_version: pendingAcceptance.termsAcceptedVersion,
          terms_accepted_at: pendingAcceptance.termsAcceptedAtIso,
          privacy_accepted_version: pendingAcceptance.privacyAcceptedVersion,
        }
      : baseProfile;
    await saveUserProfile(user.uid, user.email, seedProfile, {
      joinedMissionIds: localInspection?.rawState.joinedMissionIds ?? ['mission-consistency-7'],
      circleName:
        localInspection?.rawState.circleState?.activeCircleName || 'Mumbai Morning Strength Club',
      circleInviteCode: localInspection?.rawState.circleState?.inviteCode || 'PHX-9042',
      circleShareStreakOnly:
        localInspection?.rawState.circleState?.shareStreakOnly !== undefined
          ? localInspection.rawState.circleState.shareStreakOnly
          : true,
    });
    if (pendingAcceptance) {
      clearPendingRegistrationAcceptance();
    }

    if (localInspection) {
      autoMigratedCount = await migrateMissingRecords(user.uid, localInspection.rawState);
    } else {
      markUidMigratedLocally(user.uid);
    }
  } else {
    const existingData = snap.data() as Record<string, unknown>;
    const legalPatch =
      pendingAcceptance && !existingData.termsAcceptedAtIso
        ? {
            termsAcceptedVersion: pendingAcceptance.termsAcceptedVersion,
            termsAcceptedAtIso: pendingAcceptance.termsAcceptedAtIso,
            privacyAcceptedVersion: pendingAcceptance.privacyAcceptedVersion,
          }
        : undefined;

    let userDocMutated = false;
    if (needsUserDocNormalization(user.uid, existingData)) {
      userDocMutated = true;
      try {
        await withVerifiedPermissionRetry(() =>
          setDoc(
            userRef,
            buildNormalizedUserDocument(
              user.uid,
              user.email,
              existingData,
              undefined,
              undefined,
              legalPatch,
            ),
          ),
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    } else if (legalPatch) {
      userDocMutated = true;
      await saveLegalAcceptanceCloud(user.uid, legalPatch);
    }

    if (pendingAcceptance) {
      clearPendingRegistrationAcceptance();
    }

    const loaded = await loadAllUserCloudData(
      user.uid,
      userDocMutated ? undefined : snap,
    );

    const pendingMigration =
      !isNewAccount && !alreadyMarkedLocally && localInspection
        ? localInspection.summary
        : null;

    return {
      appState: loaded.appState,
      coachMessages: loaded.coachMessages,
      savedWorkoutPlans: loaded.savedWorkoutPlans,
      isNewAccount,
      autoMigratedCount,
      pendingMigration,
    };
  }

  const loaded = await loadAllUserCloudData(user.uid);

  const pendingMigration =
    !isNewAccount && !alreadyMarkedLocally && localInspection
      ? localInspection.summary
      : null;

  return {
    appState: loaded.appState,
    coachMessages: loaded.coachMessages,
    savedWorkoutPlans: loaded.savedWorkoutPlans,
    isNewAccount,
    autoMigratedCount,
    pendingMigration,
  };
}

export interface ProfileListenerErrorMeta {
  isPermissionError: boolean;
  isNetworkError: boolean;
}

export function subscribeUserProfileDoc(
  uid: string,
  onUpdate: (profile: Profile) => void,
  onError?: (error: Error, meta: ProfileListenerErrorMeta) => void,
): Unsubscribe {
  const path = `users/${uid}`;
  let unsubscribed = false;

  const unsub = onSnapshot(
    doc(db, 'users', uid),
    snapshot => {
      if (unsubscribed) return;
      if (snapshot.exists()) {
        const parsed = fromFirestoreProfileDoc(uid, snapshot.data() as Record<string, unknown>);
        onUpdate(parsed.profile);
      }
    },
    err => {
      if (unsubscribed) return;

      const isPermissionError = isPermissionDeniedFirestoreError(err);
      const isNetworkError = !isPermissionError && isTransientNetworkListenerError(err);

      if (isNetworkError) {
        const errInfo = buildFirestoreErrorInfo(err, OperationType.GET, path);
        const serialized = JSON.stringify(errInfo);
        console.warn('Firestore Listener Network Error: ', serialized);
        if (typeof navigator === 'undefined' || navigator.onLine !== false) {
          void ensureFirestoreOnline(true).catch(() => undefined);
        }
        if (onError) {
          try {
            onError(new Error(serialized), { isPermissionError: false, isNetworkError: true });
          } catch {
            // Prevent callback failure from escaping Firestore's async observer
          }
        }
        return;
      }

      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (structuredErr) {
        if (onError) {
          try {
            onError(
              structuredErr instanceof Error
                ? structuredErr
                : new Error(String(structuredErr)),
              { isPermissionError, isNetworkError: false },
            );
          } catch {
            // Prevent callback failure from escaping Firestore's async observer
          }
        }
      }
    },
  );

  return () => {
    unsubscribed = true;
    unsub();
  };
}
