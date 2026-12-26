import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const mockStore = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => mockStore.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mockStore.set(k, String(v));
      },
      removeItem: (k: string) => {
        mockStore.delete(k);
      },
      clear: () => {
        mockStore.clear();
      },
      key: (idx: number) => Array.from(mockStore.keys())[idx] ?? null,
      get length() {
        return mockStore.size;
      },
    },
    configurable: true,
  });
}

import {
  ALLOWED_NUTRITION_LOG_KEYS,
  ALLOWED_USER_PROFILE_KEYS,
  buildNormalizedUserDocument,
  buildNutritionLogWritePayloads,
  buildProgressEntryWritePayload,
  fromFirestoreProfileDoc,
  needsNutritionDocNormalization,
  needsUserDocNormalization,
  sanitizeMealForFirestore,
  toFirestoreProfilePayload,
} from '../src/lib/cloud-store';
import { buildDefaultProfile, createNutritionLogForDate } from '../src/lib/storage';
import { buildDefaultSafetyScreening } from '../src/lib/safety-screening';
import type { Meal, Profile, ProgressEntry } from '../src/types/database';

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

function makeFakeTimestamp(iso = '2026-01-01T00:00:00.000Z') {
  const d = new Date(iso);
  return {
    toDate: () => d,
  };
}

function extractKeyListBlock(rulesText: string, marker: string): string[] {
  const idx = rulesText.indexOf(marker);
  assert.notEqual(idx, -1, `Expected marker in firestore.rules: ${marker}`);
  const after = rulesText.slice(idx);
  const start = after.indexOf('[');
  const end = after.indexOf(']');
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const block = after.slice(start + 1, end);
  return Array.from(block.matchAll(/'([a-zA-Z0-9_]+)'/g)).map(m => m[1]);
}

test('1. Profile create & update payloads conform strictly to firestore.rules and round-trip keto_carb_limit_g', () => {
  const rulesText = readRepoFile('firestore.rules');
  const allowedProfileKeysInRules = new Set(
    extractKeyListBlock(rulesText, 'function isAllowedUserProfileKeyList(keys)'),
  );
  const updateAffectedKeysInRules = new Set(
    extractKeyListBlock(rulesText, 'incoming().diff(existing()).affectedKeys().hasOnly(['),
  );

  const profile: Profile = {
    ...buildDefaultProfile(),
    name: 'Aarav Sync Test',
    age: 29,
    sex: 'male',
    height_cm: 176,
    weight_kg: 76,
    goal: 'fat_loss',
    fitness_level: 'intermediate',
    training_days_per_week: 5,
    workout_duration_min: 45,
    training_location: 'gym',
    dietary_preference: 'keto',
    food_preferences: ['peanut', 'keto-30g'],
    keto_carb_limit_g: 30,
    onboarding_completed: true,
    is_pro: true, // client-side flag must NEVER leak into create or update payloads
    subscription_sku: 'tampered_sku',
  };

  // Create payload check
  const createPayload = toFirestoreProfilePayload(
    'user_uid_123',
    'athlete@example.com',
    profile,
    undefined,
    true,
  ) as Record<string, unknown>;

  assert.equal(createPayload.ownerUid, 'user_uid_123');
  assert.equal(createPayload.isPro, false, 'Create payload must force isPro=false');
  assert.equal(createPayload.proTestMode, false);
  assert.equal(createPayload.subscriptionSku, null);
  assert.equal(createPayload.ketoCarbLimitG, 30);
  for (const key of Object.keys(createPayload)) {
    assert.ok(allowedProfileKeysInRules.has(key), `Unexpected create key: ${key}`);
    assert.ok(ALLOWED_USER_PROFILE_KEYS.has(key), `Missing in ALLOWED_USER_PROFILE_KEYS: ${key}`);
  }

  // Update payload check
  const updatePayload = toFirestoreProfilePayload(
    'user_uid_123',
    'athlete@example.com',
    profile,
    undefined,
    false,
  ) as Record<string, unknown>;

  assert.equal('ownerUid' in updatePayload, false, 'Normal profile update must not send ownerUid');
  assert.equal('isPro' in updatePayload, false, 'Profile update must not touch isPro');
  assert.equal('proTestMode' in updatePayload, false);
  assert.equal('subscriptionSku' in updatePayload, false);
  assert.equal('createdAt' in updatePayload, false);
  assert.equal(updatePayload.ketoCarbLimitG, 30);
  for (const key of Object.keys(updatePayload)) {
    assert.ok(
      updateAffectedKeysInRules.has(key),
      `Update key "${key}" would be rejected by users/{userId} affectedKeys() rule`,
    );
  }

  // Simulate sign-out -> sign-in reload from Firestore document
  const persistedDoc: Record<string, unknown> = {
    ...createPayload,
    createdAt: makeFakeTimestamp('2026-01-01T10:00:00.000Z'),
    updatedAt: makeFakeTimestamp('2026-01-02T10:00:00.000Z'),
  };
  assert.equal(needsUserDocNormalization('user_uid_123', persistedDoc), false);
  const hydrated = fromFirestoreProfileDoc('user_uid_123', persistedDoc);
  assert.equal(hydrated.profile.name, 'Aarav Sync Test');
  assert.equal(hydrated.profile.dietary_preference, 'keto');
  assert.equal(hydrated.profile.keto_carb_limit_g, 30);
  assert.deepEqual(hydrated.profile.food_preferences, ['peanut', 'keto-30g']);
  assert.equal(hydrated.profile.onboarding_completed, true);
});

test('2. Legacy user document normalization repairs corrupted fields while preserving valid Pro status and matching changedKeys rule', () => {
  const rulesText = readRepoFile('firestore.rules');
  const legacyChangedKeysInRules = new Set(
    extractKeyListBlock(rulesText, 'incoming().diff(existing()).changedKeys().hasOnly(['),
  );

  // Case A: Existing doc with corrupted legacy isPro/subscriptionSku and missing ownerUid/createdAt
  const corruptLegacyDoc: Record<string, unknown> = {
    name: 'Legacy User',
    goal: 'fat_loss',
    fitnessLevel: 'beginner',
    isPro: 'yes_legacy', // invalid non-boolean
    subscriptionSku: 999, // invalid non-string
    updatedAt: makeFakeTimestamp(),
  };
  assert.equal(needsUserDocNormalization('uid_a', corruptLegacyDoc), true);

  const repaired = buildNormalizedUserDocument(
    'uid_a',
    'legacy@example.com',
    corruptLegacyDoc,
    {
      ...buildDefaultProfile(),
      name: 'Legacy User',
      keto_carb_limit_g: 40,
    },
  ) as Record<string, unknown>;

  assert.equal(repaired.ownerUid, 'uid_a');
  assert.equal(repaired.isPro, false, 'Corrupt legacy isPro must reset to false');
  assert.equal(repaired.subscriptionSku, null, 'Corrupt legacy sku must reset to null');
  assert.equal(repaired.ketoCarbLimitG, 40);
  for (const key of Object.keys(repaired)) {
    assert.ok(
      legacyChangedKeysInRules.has(key),
      `Legacy repair key "${key}" missing from users/{userId} changedKeys() rule`,
    );
  }

  // Case B: Existing valid Pro user doc keeps isPro=true and subscriptionSku intact
  const validProDoc: Record<string, unknown> = {
    ownerUid: 'uid_pro',
    name: 'Pro Athlete',
    goal: 'muscle_gain',
    fitnessLevel: 'advanced',
    isPro: true,
    proTestMode: false,
    subscriptionSku: 'pro_annual',
    createdAt: makeFakeTimestamp('2025-12-01T00:00:00.000Z'),
    updatedAt: makeFakeTimestamp('2026-01-01T00:00:00.000Z'),
  };
  const rebuiltPro = buildNormalizedUserDocument('uid_pro', 'pro@example.com', validProDoc) as Record<
    string,
    unknown
  >;
  assert.equal(rebuiltPro.isPro, true);
  assert.equal(rebuiltPro.subscriptionSku, 'pro_annual');
});

test('3. Nutrition targets & meal logs (catalog + Smart Plate + fiber_g + nutrition_source) pass firestore.rules bounds', () => {
  const screening = { ...buildDefaultSafetyScreening(), completedAt: '2026-01-01T00:00:00.000Z' };
  const profile: Profile = {
    ...buildDefaultProfile(),
    goal: 'body_recomposition',
    weight_kg: 74,
    height_cm: 174,
    age: 28,
    sex: 'male',
    dietary_preference: 'vegetarian',
    onboarding_completed: true,
  };
  const log = createNutritionLogForDate(profile, '2026-05-12', screening);
  const smartPlateMeal: Meal = {
    meal_type: 'snack',
    name: 'Smart Plate Paneer Bowl',
    description: 'Smart Plate AI visual estimate',
    protein_g: 24.4,
    calories: 360,
    carbs_g: 28.2,
    fat_g: 15.1,
    fiber_g: 6.5,
    nutrition_source: 'ai_photo_estimate',
    image_query: 'indian_meals',
    image_url: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/', // must be stripped from Firestore doc
    ingredients: ['Paneer 100g', 'Spices'],
    serving_size: '1 bowl',
    completed: true,
  };

  const nextLog = {
    ...log,
    meals: [...log.meals.slice(0, 3), smartPlateMeal],
    water_consumed_ml: 2750,
  };

  const { dateKey, mutableFields, createPayload } = buildNutritionLogWritePayloads(
    'uid_nutrition_1',
    nextLog,
  );

  assert.equal(dateKey, '2026-05-12');
  assert.equal(createPayload.ownerUid, 'uid_nutrition_1');
  assert.equal(createPayload.logDate, '2026-05-12');
  for (const key of Object.keys(createPayload)) {
    assert.ok(ALLOWED_NUTRITION_LOG_KEYS.has(key), `Disallowed nutrition key: ${key}`);
  }
  assert.ok(mutableFields.waterTargetMl >= 500 && mutableFields.waterTargetMl <= 10000);
  assert.ok(mutableFields.caloriesTarget >= 800 && mutableFields.caloriesTarget <= 10000);
  assert.ok(mutableFields.proteinTargetG >= 20 && mutableFields.proteinTargetG <= 600);
  assert.equal(mutableFields.waterConsumedMl, 2750);
  assert.ok(mutableFields.meals.length <= 25);

  const savedAiMeal = mutableFields.meals.find(m => m.name === 'Smart Plate Paneer Bowl');
  assert.ok(savedAiMeal);
  assert.equal(savedAiMeal.fiber_g, 6.5);
  assert.equal(savedAiMeal.nutrition_source, 'ai_photo_estimate');
  assert.equal(savedAiMeal.image_url, undefined, 'Inline base64 image_url must be omitted from nutrition log meal');

  // Safe static URL path is preserved cleanly
  const safeSanitized = sanitizeMealForFirestore({
    ...smartPlateMeal,
    image_url: '/assets/indian_thali.jpg',
  });
  assert.equal(safeSanitized.image_url, '/assets/indian_thali.jpg');

  // Out-of-range legacy nutrition log triggers normalization
  assert.equal(
    needsNutritionDocNormalization('uid_nutrition_1', '2026-05-12', {
      ownerUid: 'uid_nutrition_1',
      logDate: '2026-05-12',
      meals: [],
      caloriesTarget: 0, // below rule minimum 800
      waterTargetMl: 2500,
      createdAt: makeFakeTimestamp(),
      updatedAt: makeFakeTimestamp(),
    }),
    true,
  );
});

test('4. Progress entry payload enforces UID ownership and firestore.rules numeric bounds', () => {
  const entry: ProgressEntry = {
    id: 'prog-1700000000000',
    user_id: 'uid_prog_1',
    weight_kg: 72.4,
    body_fat_pct: 15.5,
    muscle_mass_kg: null,
    waist_cm: 79,
    chest_cm: null,
    notes: 'Morning fasted check-in',
    entry_date: '2026-05-12',
    created_at: '2026-05-12T06:30:00.000Z',
  };

  const payload = buildProgressEntryWritePayload('uid_prog_1', entry);
  assert.equal(payload.ownerUid, 'uid_prog_1');
  assert.equal(payload.weightKg, 72.4);
  assert.equal(payload.bodyFatPct, 15.5);
  assert.equal(payload.waistCm, 79);
  assert.equal(payload.entryDate, '2026-05-12');
});

test('5. Security invariants: firestore.rules enforces strict per-user isolation and syncs with firebase-blueprint.json', () => {
  const rulesText = readRepoFile('firestore.rules');
  const blueprint = JSON.parse(readRepoFile('firebase-blueprint.json')) as {
    entities: { UserProfile: { properties: Record<string, unknown> } };
  };

  assert.equal(
    /allow\s+read,\s*write\s*:\s*if\s+true/.test(rulesText),
    false,
    'firestore.rules must never allow unrestricted public read/write',
  );
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rulesText, /function isVerifiedOwner\(userId\)\s*\{\s*return isVerifiedUser\(\) && request\.auth\.uid == userId;/);
  assert.match(rulesText, /match \/users\/\{userId\}/);

  // Every subcollection list rule must require isVerifiedOwner(userId) && existing().ownerUid == request.auth.uid
  const listRules = Array.from(rulesText.matchAll(/allow list:[^\n]+/g)).map(m => m[0]);
  assert.ok(listRules.length >= 18, 'Expected list rules for all user subcollections');
  for (const rule of listRules) {
    assert.match(rule, /isVerifiedOwner\(userId\)/);
    assert.match(rule, /existing\(\)\.ownerUid == request\.auth\.uid/);
  }

  // Subscriptions must remain immutable to clients
  assert.match(
    rulesText,
    /match \/subscriptions\/\{subId\}[\s\S]*allow create: if false;\s*allow update: if false;\s*allow delete: if false;/,
  );

  // Blueprint schema synchronization check for ketoCarbLimitG
  assert.ok(
    'ketoCarbLimitG' in blueprint.entities.UserProfile.properties,
    'firebase-blueprint.json must include ketoCarbLimitG',
  );
  assert.match(rulesText, /isOptNumber\(data, 'ketoCarbLimitG', 15, 100\)/);
});
