import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Camera,
  CheckCircle2,
  Cloud,
  Crown,
  Download,
  Dumbbell,
  Flame,
  Footprints,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import type {
  DietaryPreference,
  FitnessLevel,
  Goal,
  NutritionLog,
  Profile,
  ProgressEntry,
  RecoveryCheckin,
  TrainingLocation,
  WorkoutLog,
} from '@/types/database';
import type { SafetyScreeningEvaluation, SafetyScreeningProfile } from '@/types/safety';
import { ALLERGEN_AND_INTOLERANCE_OPTIONS } from '@/lib/safety-screening';
import { computeRecoveryScore } from '@/lib/workout-utils';
import {
  IS_FREE_BETA_MODE,
  createNutritionLogForDate,
  getLocalDateKey,
  type FormAnalysisRecord,
  type PersonalRecord,
  type ProgressPhoto,
  type WearableMetric,
  type WeeklyAiReport,
} from '@/lib/storage';
import type { ExerciseMasteryRecord } from '@/lib/exercise-mastery';
import type { TransformationDnaProfile } from '@/lib/transformation-dna';
import type { BackupRestoreResult } from '@/lib/backup-recovery';
import progressAthleteImg from '@/assets/images/beyond_milestones_progress_1795865041221.jpg';
import { MediaFrame } from '@/components/MediaFrame';
import { DepthRing3D } from '@/components/Phoenix3D';
import { WeeklyReportCard } from '@/components/WeeklyReportCard';
import { ProgressChartsSection } from '@/components/ProgressChartsSection';
import { HealthConnectPanel } from '@/components/HealthConnectPanel';
import { TransformationTimeline } from '@/components/TransformationTimeline';
import type { ServerSubscriptionSnapshot } from '@/lib/cloud-store';
import { LEGAL_VERSIONS, type LegalPageKey } from '@/lib/legal-trust';
import type { BioFeedbackReport, BioFeedbackStrategy } from '@/lib/biofeedback-engine';

interface ProgressProfileViewProps {
  profile: Profile;
  workoutLogs: WorkoutLog[];
  recoveryHistory: RecoveryCheckin[];
  progressEntries: ProgressEntry[];
  progressPhotos?: ProgressPhoto[];
  personalRecords?: PersonalRecord[];
  latestWeeklyReport?: WeeklyAiReport | null;
  nutritionLog?: NutritionLog;
  nutritionLogsByDate?: Record<string, NutritionLog>;
  isProUnlocked: boolean;
  subscriptionSnapshot?: ServerSubscriptionSnapshot | null;
  onOpenPaywall: (reason: string) => void;
  onOpenLegalPage?: (page: LegalPageKey) => void;
  onAcceptCurrentTerms?: () => Promise<void> | void;
  onRequestCancelSubscription?: (reason: string) => Promise<{ ok: boolean; message: string }>;
  onOpenOnboarding: () => void;
  onSaveProfile: (next: Profile) => void;
  onAddProgress: (entry: {
    weight_kg: number;
    body_fat_pct: number | null;
    waist_cm: number | null;
    notes: string;
  }) => void;
  onAddProgressPhoto?: (photo: Omit<ProgressPhoto, 'id'>) => void;
  onDeleteProgressPhoto?: (id: string) => void;
  onAddPersonalRecord?: (input: {
    exerciseName: string;
    weightKg: number;
    reps: number;
  }) => void;
  onDeletePersonalRecord?: (id: string) => void;
  onSaveWeeklyReport?: (report: WeeklyAiReport) => void;
  onRefreshTargets: () => void;
  bioFeedbackReport?: BioFeedbackReport | null;
  onSelectBioFeedbackStrategy?: (strategy: BioFeedbackStrategy) => void;
  accountEmail?: string | null;
  onSignOut?: () => void;
  onSendPasswordReset?: () => Promise<void>;
  uploadingPhoto?: boolean;
  safetyScreening?: SafetyScreeningProfile;
  safetyEvaluation?: SafetyScreeningEvaluation;
  onOpenSafetyScreening?: () => void;
  onOpenSafetyGovernance?: () => void;
  wearableMetrics?: WearableMetric[];
  onSyncWearableMetrics?: (metrics: WearableMetric[]) => void;
  transformationDna?: TransformationDnaProfile;
  exerciseMastery?: Record<string, ExerciseMasteryRecord>;
  formSessions?: FormAnalysisRecord[];
  onExportWorkspaceBackup?: () => void;
  onImportWorkspaceBackup?: (rawJson: string) => Promise<BackupRestoreResult['summary']>;
}

const EQUIPMENT_OPTIONS = [
  { key: 'bodyweight', label: 'Bodyweight' },
  { key: 'dumbbells', label: 'Dumbbells' },
  { key: 'barbell', label: 'Barbell' },
  { key: 'bench', label: 'Bench' },
  { key: 'pullup_bar', label: 'Pull-Up Bar' },
  { key: 'kettlebell', label: 'Kettlebell' },
];

const EXCLUSION_OPTIONS = ALLERGEN_AND_INTOLERANCE_OPTIONS;

async function compressProgressPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxDim = 520;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const ProgressProfileView: React.FC<ProgressProfileViewProps> = ({
  profile,
  workoutLogs,
  recoveryHistory,
  progressEntries,
  progressPhotos = [],
  personalRecords = [],
  latestWeeklyReport = null,
  nutritionLog,
  nutritionLogsByDate = {},
  isProUnlocked,
  subscriptionSnapshot = null,
  onOpenPaywall,
  onOpenLegalPage,
  onAcceptCurrentTerms,
  onRequestCancelSubscription,
  onOpenOnboarding,
  onSaveProfile,
  onAddProgress,
  onAddProgressPhoto,
  onDeleteProgressPhoto,
  onAddPersonalRecord,
  onDeletePersonalRecord,
  onSaveWeeklyReport,
  onRefreshTargets,
  bioFeedbackReport = null,
  onSelectBioFeedbackStrategy,
  accountEmail,
  onSignOut,
  onSendPasswordReset,
  uploadingPhoto = false,
  safetyScreening,
  safetyEvaluation,
  onOpenSafetyScreening,
  onOpenSafetyGovernance,
  wearableMetrics = [],
  onSyncWearableMetrics,
  transformationDna,
  exerciseMastery = {},
  formSessions = [],
  onExportWorkspaceBackup,
  onImportWorkspaceBackup,
}) => {
  const [draft, setDraft] = useState<Profile>(profile);
  const [profileSaved, setProfileSaved] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('Not using Pro features enough');
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelResultMsg, setCancelResultMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [chartScope, setChartScope] = useState<'weekly' | 'monthly'>('weekly');
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [photoPose, setPhotoPose] = useState<ProgressPhoto['label']>('Front');
  const [photoNotes, setPhotoNotes] = useState('');
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [prExercise, setPrExercise] = useState('Barbell Squat');
  const [prWeight, setPrWeight] = useState('');
  const [prReps, setPrReps] = useState('5');

  const [weightInput, setWeightInput] = useState(String(profile.weight_kg ?? 76));
  const [bfInput, setBfInput] = useState('');
  const [waistInput, setWaistInput] = useState('');
  const [progressNote, setProgressNote] = useState('');

  useEffect(() => {
    setDraft(profile);
    if (profile.weight_kg) {
      setWeightInput(String(profile.weight_kg));
    }
  }, [profile]);

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({ ...draft, onboarding_completed: true, updated_at: new Date().toISOString() });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 3000);
  };

  const toggleEquipment = (eq: string) => {
    const current = draft.available_equipment ?? [];
    const next = current.includes(eq) ? current.filter(i => i !== eq) : [...current, eq];
    setDraft({ ...draft, available_equipment: next });
  };

  const toggleExclusion = (pref: string) => {
    const current = draft.food_preferences ?? [];
    const next = current.includes(pref) ? current.filter(i => i !== pref) : [...current, pref];
    setDraft({ ...draft, food_preferences: next });
  };

  const handleProgressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(weightInput);
    if (!Number.isFinite(w) || w <= 20) return;
    const bf = bfInput.trim() ? Number(bfInput) : null;
    const waist = waistInput.trim() ? Number(waistInput) : null;
    onAddProgress({
      weight_kg: w,
      body_fat_pct: bf && Number.isFinite(bf) ? bf : null,
      waist_cm: waist && Number.isFinite(waist) ? waist : null,
      notes: progressNote.trim(),
    });
    setBfInput('');
    setWaistInput('');
    setProgressNote('');
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onAddProgressPhoto) return;
    setPhotoError(null);
    try {
      const dataUrl = await compressProgressPhoto(file);
      onAddProgressPhoto({
        imageDataUrl: dataUrl,
        date: getLocalDateKey(),
        weightKg: profile.weight_kg ?? null,
        label: photoPose,
        notes: photoNotes.trim(),
      });
      setPhotoNotes('');
    } catch (err: unknown) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to save progress photograph.');
    }
  };

  const handleAddPrSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddPersonalRecord) return;
    const weight = Number(prWeight);
    const reps = Math.max(1, Math.round(Number(prReps) || 1));
    if (!prExercise.trim() || !Number.isFinite(weight) || weight <= 0) return;
    onAddPersonalRecord({
      exerciseName: prExercise.trim(),
      weightKg: weight,
      reps,
    });
    setPrWeight('');
  };

  const weightPoints = useMemo(
    () =>
      progressEntries
        .filter(p => typeof p.weight_kg === 'number' && p.weight_kg !== null)
        .map(p => ({ date: p.entry_date, value: p.weight_kg as number })),
    [progressEntries],
  );

  const recoveryPoints = useMemo(
    () =>
      [...recoveryHistory]
        .slice(0, 7)
        .reverse()
        .map(r => ({
          date: r.checkin_date,
          value: r.recovery_score || computeRecoveryScore(r),
        })),
    [recoveryHistory],
  );

  const {
    weeklyActiveDays,
    totalCaloriesBurned,
    totalMinutesTrained,
    weeklyBars,
    monthlyBars,
  } = useMemo(() => {
    const today = new Date();
    const dayMap: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`;
      dayMap[key] = 0;
    }

    const weekBuckets = [0, 0, 0, 0]; // [3w ago, 2w ago, 1w ago, this week]
    let caloriesSum = 0;
    let minutesSum = 0;

    for (const log of workoutLogs) {
      const mins = log.duration_min ?? 30;
      const burned = Math.round(mins * 7.2);
      caloriesSum += burned;
      minutesSum += mins;
      const dateKey = log.completed_at.slice(0, 10);
      if (dateKey in dayMap) {
        dayMap[dateKey] += burned;
      }
      const diffDays = Math.floor((today.getTime() - new Date(log.completed_at).getTime()) / 86400000);
      if (diffDays >= 0 && diffDays < 28) {
        const weekIdx = 3 - Math.min(3, Math.floor(diffDays / 7));
        weekBuckets[weekIdx] += burned;
      }
    }

    const wBars = Object.entries(dayMap).map(([date, kcal]) => ({
      label: date.slice(5),
      kcal,
    }));
    const mBars = weekBuckets.map((kcal, i) => ({
      label: i === 3 ? 'This Wk' : `Wk -${3 - i}`,
      kcal,
    }));
    const activeDays = wBars.filter(b => b.kcal > 0).length;

    return {
      weeklyActiveDays: activeDays,
      totalCaloriesBurned: caloriesSum,
      totalMinutesTrained: minutesSum,
      weeklyBars: wBars,
      monthlyBars: mBars,
    };
  }, [workoutLogs]);

  const activeBars = chartScope === 'weekly' ? weeklyBars : monthlyBars;
  const maxBarKcal = Math.max(250, ...activeBars.map(b => b.kcal));

  const targetDays = Math.max(1, profile.training_days_per_week || 4);
  const goalCompletionPct = Math.min(100, Math.round((weeklyActiveDays / targetDays) * 100));

  const latestWeight = weightPoints[weightPoints.length - 1]?.value ?? profile.weight_kg;
  const firstWeight = weightPoints[0]?.value ?? latestWeight;
  const weightDelta =
    latestWeight !== null && firstWeight !== null
      ? Math.round((latestWeight - firstWeight) * 10) / 10
      : 0;

  const effectiveNutritionLog = useMemo(
    () =>
      nutritionLog ??
      nutritionLogsByDate[getLocalDateKey()] ??
      createNutritionLogForDate(profile, getLocalDateKey(), safetyScreening),
    [nutritionLog, nutritionLogsByDate, profile, safetyScreening],
  );

  const badgeCatalog = useMemo(() => {
    const loggedMealsTotal = Object.values(nutritionLogsByDate).reduce(
      (sum, log) => sum + (log?.meals?.filter(m => m.completed).length ?? 0),
      0,
    );
    return [
      {
        id: 'badge-first-rep',
        title: 'First Rep Iron',
        detail: 'Log your first completed workout session',
        unlocked: workoutLogs.length >= 1,
      },
      {
        id: 'badge-3day-streak',
        title: '3-Day Habit Ignition',
        detail: 'Train or log balanced meals 3 days',
        unlocked: workoutLogs.length >= 2 || loggedMealsTotal >= 3,
      },
      {
        id: 'badge-120m',
        title: '120-Minute Engine',
        detail: 'Accumulate 120+ training minutes',
        unlocked: totalMinutesTrained >= 120,
      },
      {
        id: 'badge-pr-hunter',
        title: 'PR Breaker',
        detail: 'Record 3+ strength personal records',
        unlocked: personalRecords.length >= 3,
      },
      {
        id: 'badge-visual-tracker',
        title: 'Physique Archivist',
        detail: 'Save body metrics or progress photo',
        unlocked: progressEntries.length >= 2 || progressPhotos.length >= 1,
      },
      {
        id: 'badge-recovery-architect',
        title: 'Recovery Architect',
        detail: 'Complete CNS readiness calibration',
        unlocked: recoveryHistory.length >= 1,
      },
    ];
  }, [
    nutritionLogsByDate,
    workoutLogs.length,
    totalMinutesTrained,
    personalRecords.length,
    progressEntries.length,
    progressPhotos.length,
    recoveryHistory.length,
  ]);

  const consistencyStreak = useMemo(() => {
    const workoutDays = new Set<string>();
    for (const log of workoutLogs) {
      workoutDays.add(getLocalDateKey(new Date(log.completed_at)));
    }

    const mealDays = new Set<string>();
    for (const [dateKey, log] of Object.entries(nutritionLogsByDate)) {
      if (log?.meals?.some(m => m.completed)) {
        mealDays.add(dateKey);
      }
    }

    const activeDays = new Set<string>([...workoutDays, ...mealDays]);
    const today = new Date();
    const todayKey = getLocalDateKey(today);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const yesterdayKey = getLocalDateKey(yesterday);

    const activeToday = activeDays.has(todayKey);
    let currentStreak = 0;
    const cursor = new Date(today);
    if (!activeToday && activeDays.has(yesterdayKey)) {
      cursor.setDate(cursor.getDate() - 1);
    }

    if (activeDays.has(getLocalDateKey(cursor))) {
      while (activeDays.has(getLocalDateKey(cursor))) {
        currentStreak += 1;
        cursor.setDate(cursor.getDate() - 1);
      }
    }

    // Compute longest streak across all recorded active dates
    const sortedDates = Array.from(activeDays).sort();
    let bestStreak = 0;
    let run = 0;
    let prevMs: number | null = null;
    for (const key of sortedDates) {
      const [y, m, d] = key.split('-').map(Number);
      const ms = new Date(y, (m || 1) - 1, d || 1).getTime();
      if (prevMs !== null && Math.round((ms - prevMs) / 86400000) === 1) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prevMs = ms;
    }

    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      const key = getLocalDateKey(d);
      const hasWorkout = workoutDays.has(key);
      const hasMeal = mealDays.has(key);
      return {
        key,
        shortDay: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
        isToday: key === todayKey,
        hasWorkout,
        hasMeal,
        active: hasWorkout || hasMeal,
      };
    });

    return {
      currentStreak,
      bestStreak,
      activeToday,
      totalActiveDays: activeDays.size,
      last7Days,
    };
  }, [workoutLogs, nutritionLogsByDate]);

  return (
    <div className="space-y-8">
      {/* Editorial Analytics Hero */}
      <section className="phoenix-aura-hero phoenix-surface relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[250px] w-full sm:min-h-[280px]">
          <MediaFrame
            src={progressAthleteImg}
            alt="Dimensional corridor of receding obsidian architectural portals illuminated with volumetric emerald milestone light"
            className="absolute inset-0 h-full w-full"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#07080B] via-[#07080B]/82 to-[#07080B]/28"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#07080B] via-transparent to-transparent"
          />
          <div
            aria-hidden="true"
            className="animate-studio-sweep pointer-events-none absolute -top-20 left-1/3 h-48 w-1/2 rounded-full bg-gradient-to-r from-transparent via-[#10B981]/18 to-[#CBD5E1]/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -bottom-20 h-56 w-56 rounded-full border border-[#34D399]/22"
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 900 280"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
            fill="none"
          >
            <polygon
              points="610,36 770,36 805,244 575,244"
              stroke="rgba(203, 213, 225, 0.22)"
              strokeWidth="1"
            />
            <polygon
              points="645,62 735,62 760,224 620,224"
              stroke="rgba(52, 211, 153, 0.22)"
              strokeWidth="0.9"
            />
          </svg>

          <div className="relative z-10 flex min-h-[250px] flex-col justify-end gap-4 p-6 sm:min-h-[280px] sm:flex-row sm:items-end sm:justify-between sm:p-8">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#D6B98C]">
                Visual Fitness Journey · Measured Performance
              </p>
              <h1 className="phoenix-metallic-text mt-1 text-3xl font-extrabold sm:text-4xl">
                Progress &amp; Analytics Studio
              </h1>
              <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                Every chart and milestone below reflects your actual logged sessions, weigh-ins, and check-ins.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-[#12151E]/90 px-4 py-2 text-xs font-semibold text-[#FAF8F5] backdrop-blur-md transition hover:border-[#D6B98C]/50"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#D6B98C]" />
                <span>Onboarding Wizard</span>
              </button>
              <button
                type="button"
                onClick={onRefreshTargets}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-[#12151E]/90 px-4 py-2 text-xs font-semibold text-[#CBD5E1] backdrop-blur-md transition hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Refresh Targets</span>
              </button>
              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-[#12151E]/90 px-4 py-2 text-xs font-semibold text-[#FCA5A5] backdrop-blur-md transition hover:border-[#F87171]/50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Authenticated Cloud Account & Security Controls */}
      {accountEmail && (
        <section className="phoenix-surface flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#34D399]">
              <ShieldCheck className="h-4 w-4" />
              <span>Authenticated Cloud Account · Multi-User Isolated</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#FAF8F5]">
              <Cloud className="h-4 w-4 text-[#D6B98C]" />
              <span>{accountEmail}</span>
            </div>
            {resetEmailSent && (
              <p className="text-xs text-[#34D399]">{resetEmailSent}</p>
            )}
            {backupNotice && (
              <p className="text-xs text-[#34D399]">{backupNotice}</p>
            )}
            {backupError && (
              <p className="text-xs text-[#FCA5A5]">{backupError}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onExportWorkspaceBackup && (
              <button
                type="button"
                onClick={() => {
                  setBackupError(null);
                  onExportWorkspaceBackup();
                  setBackupNotice('Workspace backup downloaded cleanly.');
                }}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#34D399]/35 bg-[#10B981]/10 px-3.5 text-xs font-semibold text-[#34D399] transition hover:bg-[#10B981]/20"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Backup</span>
              </button>
            )}
            {onImportWorkspaceBackup && (
              <>
                <input
                  ref={backupFileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={async e => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setBackupNotice(null);
                    setBackupError(null);
                    try {
                      const raw = await file.text();
                      const summary = await onImportWorkspaceBackup(raw);
                      setBackupNotice(
                        `Restored backup: ${summary.workoutLogsCount} workouts, ${summary.personalRecordsCount} PRs, ${summary.wearableDaysCount} wearable days.`,
                      );
                    } catch (err) {
                      setBackupError(
                        err instanceof Error ? err.message : 'Could not validate workspace backup.',
                      );
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => backupFileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#0D0F14] px-3.5 text-xs font-semibold text-[#FAF8F5] transition hover:border-[#D6B98C]/50"
                >
                  <Upload className="h-3.5 w-3.5 text-[#D6B98C]" />
                  <span>Restore Backup</span>
                </button>
              </>
            )}
            {onSendPasswordReset && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await onSendPasswordReset();
                    setResetEmailSent(`Password reset link sent to ${accountEmail}.`);
                  } catch (err) {
                    setResetEmailSent(
                      err instanceof Error ? err.message : 'Unable to send password reset email.',
                    );
                  }
                }}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#0D0F14] px-3.5 text-xs font-semibold text-[#FAF8F5] transition hover:border-[#D6B98C]/50"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#D6B98C]" />
                <span>Reset Password</span>
              </button>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 text-xs font-semibold text-[#FCA5A5] transition hover:bg-[#F87171]/20"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Consistency Streak Showcase Badge */}
      <section
        aria-label="Consistency Streak"
        className="phoenix-surface rounded-2xl border border-[#D6B98C]/30 bg-gradient-to-r from-[#141310]/90 via-[#0D0F14]/90 to-[#0B1211]/90 p-5 backdrop-blur-xl sm:p-6"
      >
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#D6B98C]/40 bg-[#D6B98C]/15 text-[#EAD7B7] shadow-lg shadow-[#D6B98C]/10">
              <Flame className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#D6B98C]">Consistency Streak</span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span
                  className={`font-semibold ${
                    consistencyStreak.activeToday ? 'text-[#34D399]' : 'text-[#CBD5E1]'
                  }`}
                >
                  {consistencyStreak.activeToday
                    ? 'Active Today'
                    : 'Log a workout or meal today to extend'}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-mono-tabular text-2xl font-extrabold text-[#FAF8F5] sm:text-3xl">
                  {consistencyStreak.currentStreak}{' '}
                  {consistencyStreak.currentStreak === 1 ? 'Day' : 'Days'}
                </span>
                <span className="font-mono-tabular text-xs text-[#94A3B8]">
                  Consecutive days logging a workout or healthy meal · Best:{' '}
                  <strong className="text-[#FAF8F5]">{consistencyStreak.bestStreak}d</strong> · Total:{' '}
                  <strong className="text-[#FAF8F5]">{consistencyStreak.totalActiveDays}d</strong>
                </span>
              </div>
            </div>
          </div>

          {/* 7-Day Visual Streak Chain */}
          <div className="flex items-center gap-2">
            {consistencyStreak.last7Days.map(day => (
              <div
                key={day.key}
                title={`${day.key}${day.hasWorkout ? ' · Workout logged' : ''}${
                  day.hasMeal ? ' · Healthy meal logged' : ''
                }${!day.active ? ' · No activity logged' : ''}`}
                className={`flex h-11 w-9 flex-col items-center justify-center rounded-xl border font-mono-tabular text-[11px] transition sm:w-10 ${
                  day.hasWorkout && day.hasMeal
                    ? 'border-[#D6B98C]/60 bg-gradient-to-b from-[#D6B98C]/25 to-[#10B981]/20 text-white'
                    : day.hasWorkout
                    ? 'border-[#D6B98C]/45 bg-[#D6B98C]/15 text-[#EAD7B7]'
                    : day.hasMeal
                    ? 'border-[#34D399]/45 bg-[#34D399]/16 text-[#6EE7B7]'
                    : 'border-white/[0.08] bg-[#07080B]/60 text-[#64748B]'
                } ${day.isToday ? 'ring-1 ring-[#D6B98C]/70 ring-offset-1 ring-offset-[#07080B]' : ''}`}
              >
                <span className="font-semibold leading-none">{day.shortDay}</span>
                <span className="mt-1 text-[9px] leading-none">
                  {day.active ? '✓' : '·'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4-Column Tabular KPI Strip with 3D Depth Rings */}
      <section className="phoenix-surface grid grid-cols-2 divide-y divide-white/[0.08] overflow-hidden rounded-2xl sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="flex items-center justify-between gap-2 p-5">
          <div>
            <div className="text-xs text-[#94A3B8]">Weekly Consistency</div>
            <div className="font-mono-tabular mt-2 flex items-baseline gap-1.5 text-2xl font-bold text-[#EAD7B7]">
              <span>{weeklyActiveDays}</span>
              <span className="text-xs font-normal text-[#94A3B8]">/ {targetDays} days</span>
            </div>
            <div className="font-mono-tabular mt-1 text-xs text-[#64748B]">
              {totalMinutesTrained} min total
            </div>
          </div>
          <DepthRing3D
            pct={goalCompletionPct}
            size={52}
            strokeWidth={5}
            accent="champagne"
            valueText={`${goalCompletionPct}%`}
          />
        </div>

        <div className="p-5">
          <div className="text-xs text-[#94A3B8]">Calories Burned</div>
          <div className="font-mono-tabular mt-2 flex items-baseline gap-1 text-2xl font-bold text-[#FAF8F5]">
            <Flame className="h-5 w-5 self-center text-[#D6B98C]" />
            <span>{totalCaloriesBurned}</span>
            <span className="text-xs font-normal text-[#94A3B8]">kcal</span>
          </div>
          <div className="mt-1 text-xs text-[#64748B]">{workoutLogs.length} logged workouts</div>
        </div>

        <div className="p-5">
          <div className="text-xs text-[#94A3B8]">Current Weight</div>
          <div className="font-mono-tabular mt-2 text-2xl font-bold text-[#FAF8F5]">
            {latestWeight ?? '--'} kg
          </div>
          <div className="font-mono-tabular mt-1 text-xs text-[#D6B98C]">
            {weightPoints.length === 0
              ? 'Not yet logged'
              : weightDelta === 0
              ? 'Baseline'
              : `${weightDelta > 0 ? '+' : ''}${weightDelta} kg net`}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 p-5">
          <div>
            <div className="text-xs text-[#94A3B8]">Goal Completion</div>
            <div className="font-mono-tabular mt-2 text-2xl font-bold text-[#34D399]">
              {goalCompletionPct}%
            </div>
            <div className="mt-1 text-xs capitalize text-[#64748B]">
              {profile.goal.replace('_', ' ')} focus
            </div>
          </div>
          <DepthRing3D
            pct={goalCompletionPct}
            size={52}
            strokeWidth={5}
            accent="emerald"
            valueText={`${weeklyActiveDays}d`}
          />
        </div>
      </section>

      {/* 7-Day Adaptive Bio-Feedback Loop & Trainer Adaptation Note */}
      {bioFeedbackReport && (
        <section
          aria-label="7-Day Adaptive Bio-Feedback Loop"
          className={`phoenix-surface rounded-2xl border p-5 backdrop-blur-xl sm:p-6 ${
            bioFeedbackReport.status === 'stall_detected'
              ? 'border-[#34D399]/35 bg-gradient-to-br from-[#0A1612]/95 via-[#0D0F14]/95 to-[#07080B]'
              : 'border-white/[0.08] bg-[#0D0F14]'
          }`}
        >
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#34D399]">
                  <Activity className="h-3.5 w-3.5" />
                  <span>7-Day Adaptive Bio-Feedback Loop</span>
                </span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span
                  className={`font-semibold ${
                    bioFeedbackReport.stallDetected
                      ? 'text-[#FDE68A]'
                      : bioFeedbackReport.status === 'on_track'
                      ? 'text-[#34D399]'
                      : 'text-[#94A3B8]'
                  }`}
                >
                  {bioFeedbackReport.activeStrategy !== 'none'
                    ? 'Adaptation Active'
                    : bioFeedbackReport.stallDetected
                    ? '2-Week Plateau Detected'
                    : bioFeedbackReport.status === 'on_track'
                    ? 'On Track'
                    : 'Monitoring'}
                </span>
              </div>
              <h2 className="text-lg font-extrabold text-[#FAF8F5] sm:text-xl">
                {bioFeedbackReport.trainerNoteTitle}
              </h2>
              <p className="max-w-3xl text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                {bioFeedbackReport.trainerNoteBody}
              </p>
            </div>

            <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4 lg:w-auto">
              <div className="rounded-xl border border-white/[0.08] bg-[#07080B]/80 px-3.5 py-2.5">
                <div className="text-[10px] text-[#94A3B8]">Week -2 Avg</div>
                <div className="font-mono-tabular mt-1 text-sm font-bold text-[#FAF8F5]">
                  {bioFeedbackReport.priorWeekAvgKg !== null
                    ? `${bioFeedbackReport.priorWeekAvgKg} kg`
                    : '--'}
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#07080B]/80 px-3.5 py-2.5">
                <div className="text-[10px] text-[#94A3B8]">Week -1 Avg</div>
                <div className="font-mono-tabular mt-1 text-sm font-bold text-[#FAF8F5]">
                  {bioFeedbackReport.prevWeekAvgKg !== null
                    ? `${bioFeedbackReport.prevWeekAvgKg} kg`
                    : '--'}
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#07080B]/80 px-3.5 py-2.5">
                <div className="text-[10px] text-[#94A3B8]">Current 7d</div>
                <div className="font-mono-tabular mt-1 text-sm font-bold text-[#34D399]">
                  {bioFeedbackReport.currentWeekAvgKg !== null
                    ? `${bioFeedbackReport.currentWeekAvgKg} kg`
                    : '--'}
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#07080B]/80 px-3.5 py-2.5">
                <div className="text-[10px] text-[#94A3B8]">14d Adherence</div>
                <div className="font-mono-tabular mt-1 text-sm font-bold text-[#EAD7B7]">
                  {bioFeedbackReport.adherencePct}%
                </div>
              </div>
            </div>
          </div>

          {(bioFeedbackReport.stallDetected || bioFeedbackReport.activeStrategy !== 'none') && (
            <div className="mt-4 flex flex-col justify-between gap-3 border-t border-white/[0.08] pt-4 sm:flex-row sm:items-center">
              <div className="font-mono-tabular text-xs text-[#CBD5E1]">
                Active Intake:{' '}
                <strong className="text-[#FAF8F5]">
                  {bioFeedbackReport.effectiveCaloriesTarget} kcal
                </strong>{' '}
                · Protein Preserved:{' '}
                <strong className="text-[#34D399]">
                  {bioFeedbackReport.proteinPreservedG}g/day
                </strong>{' '}
                · Daily Steps:{' '}
                <strong className="text-[#EAD7B7]">
                  {bioFeedbackReport.effectiveStepTarget.toLocaleString()}
                </strong>
              </div>

              {onSelectBioFeedbackStrategy && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!bioFeedbackReport.canReduceCalories}
                    onClick={() => onSelectBioFeedbackStrategy('kcal')}
                    className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      bioFeedbackReport.activeStrategy === 'kcal'
                        ? 'border-[#34D399] bg-[#10B981]/20 text-[#6EE7B7]'
                        : 'border-white/15 bg-[#07080B] text-[#FAF8F5] hover:border-[#34D399]/50 disabled:cursor-not-allowed disabled:opacity-45'
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5 text-[#34D399]" />
                    <span>
                      -120 kcal ({`-${bioFeedbackReport.carbReductionG}g C / -${bioFeedbackReport.fatReductionG}g F`})
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectBioFeedbackStrategy('steps')}
                    className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      bioFeedbackReport.activeStrategy === 'steps'
                        ? 'border-[#34D399] bg-[#10B981]/20 text-[#6EE7B7]'
                        : 'border-white/15 bg-[#07080B] text-[#FAF8F5] hover:border-[#34D399]/50'
                    }`}
                  >
                    <Footprints className="h-3.5 w-3.5 text-[#34D399]" />
                    <span>+1,500 Steps ({bioFeedbackReport.adjustedStepTarget.toLocaleString()})</span>
                  </button>

                  {bioFeedbackReport.activeStrategy !== 'none' && (
                    <button
                      type="button"
                      onClick={() => onSelectBioFeedbackStrategy('none')}
                      className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl border border-white/10 bg-[#07080B] px-3 py-2 text-xs font-semibold text-[#94A3B8] transition hover:text-white"
                    >
                      Reset to Baseline
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Recharts Weight Trends & Personal Record Improvements Section */}
      <ProgressChartsSection
        progressEntries={progressEntries}
        personalRecords={personalRecords}
        fallbackWeightKg={profile.weight_kg}
      />

      {/* Health Connect & Wearable Biometrics (30-Day Resting HR Trend + Step Sync) */}
      <HealthConnectPanel
        wearableMetrics={wearableMetrics}
        onSyncMetrics={metrics => onSyncWearableMetrics?.(metrics)}
      />

      {/* Transformation DNA Intelligence Profile & Chronological Event Timeline */}
      {transformationDna && (
        <TransformationTimeline
          profile={profile}
          dna={transformationDna}
          workoutLogs={workoutLogs}
          personalRecords={personalRecords}
          progressEntries={progressEntries}
          recoveryHistory={recoveryHistory}
          wearableMetrics={wearableMetrics}
          nutritionLogsByDate={nutritionLogsByDate}
          exerciseMastery={exerciseMastery}
          formSessions={formSessions}
        />
      )}

      {/* Activity Burn & Readiness Analytics Row */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Weekly / Monthly Activity Burn */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#FAF8F5]">
                {chartScope === 'weekly' ? 'Weekly Performance' : 'Monthly Performance'}
              </h2>
              <p className="text-xs text-[#94A3B8]">Training expenditure (kcal)</p>
            </div>
            <div className="flex rounded-lg border border-white/10 bg-[#07080B] p-0.5">
              {(['weekly', 'monthly'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setChartScope(mode)}
                  className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-bold capitalize transition ${
                    chartScope === mode
                      ? 'bg-[#D6B98C] text-[#07080B]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex h-36 items-end gap-2 border-b border-white/[0.08] pb-2">
            {activeBars.map((bar, idx) => {
              const pct = bar.kcal > 0 ? Math.max(14, Math.round((bar.kcal / maxBarKcal) * 100)) : 6;
              return (
                <div key={idx} className="group flex flex-1 flex-col items-center gap-1.5">
                  <span className="font-mono-tabular text-[10px] font-semibold text-[#FAF8F5]">
                    {bar.kcal > 0 ? bar.kcal : ''}
                  </span>
                  <div className="flex w-full max-w-[30px] flex-1 items-end rounded-t-lg bg-white/[0.04]">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-500 ${
                        bar.kcal > 0
                          ? 'bg-gradient-to-t from-[#D6B98C] to-[#EAD7B7] group-hover:brightness-110'
                          : 'bg-white/[0.08]'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[9px] text-[#64748B]">{bar.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recovery Readiness History (Pro Gated) */}
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#FAF8F5]">Readiness Analytics</h2>
              <p className="text-xs text-[#94A3B8]">
                Last {recoveryPoints.length} check-in{recoveryPoints.length === 1 ? '' : 's'}
              </p>
            </div>
            <span className="font-mono-tabular text-xs font-semibold text-[#D6B98C]">
              0–100 scale
            </span>
          </div>

          {!isProUnlocked ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-[#D6B98C]/30 bg-[#07080B] p-5 text-center">
              <Lock className="h-5 w-5 text-[#D6B98C]" />
              <p className="mt-2 text-xs font-semibold text-[#FAF8F5]">
                Pro Analytics Locked
              </p>
              <p className="mt-1 text-[11px] text-[#94A3B8]">
                A server-verified Pro subscription unlocks readiness &amp; body composition trends.
              </p>
              <button
                type="button"
                onClick={() => onOpenPaywall('Unlock complete progress & readiness analytics with Pro.')}
                className="mt-3 min-h-[38px] shrink-0 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#D6B98C] to-[#B89768] px-4 text-xs font-bold text-[#07080B] transition hover:brightness-105"
              >
                Unlock Pro Analytics
              </button>
            </div>
          ) : recoveryPoints.length > 0 ? (
            <div className="mt-6 flex h-36 items-end gap-3 border-b border-white/[0.08] pb-2">
              {recoveryPoints.map((pt, idx) => (
                <div key={idx} className="group flex flex-1 flex-col items-center gap-2">
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#FAF8F5]">
                    {pt.value}%
                  </span>
                  <div className="flex w-full max-w-[36px] flex-1 items-end rounded-t-lg bg-white/[0.04]">
                    <div
                      className="w-full rounded-t-lg bg-gradient-to-t from-[#10B981] to-[#34D399] transition-all duration-500 group-hover:brightness-110"
                      style={{ height: `${Math.max(12, pt.value)}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[10px] text-[#64748B]">
                    {pt.date.slice(5)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-white/[0.06] bg-[#07080B]/70 p-6 text-center text-xs text-[#94A3B8]">
              Unavailable yet — log a check-in from Home to track readiness history.
            </div>
          )}
        </div>
      </section>

      {/* Weekly AI Fitness Report */}
      {onSaveWeeklyReport && (
        <WeeklyReportCard
          profile={profile}
          workoutLogs={workoutLogs}
          recoveryHistory={recoveryHistory}
          nutritionLog={effectiveNutritionLog}
          nutritionLogsByDate={nutritionLogsByDate}
          progressEntries={progressEntries}
          personalRecords={personalRecords}
          latestWeeklyReport={latestWeeklyReport}
          onSaveWeeklyReport={onSaveWeeklyReport}
        />
      )}

      {/* Body Progress Photographs Studio */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#0D0F14] p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-semibold text-[#D6B98C]">
              Body Progress Intelligence · Visual Timeline
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-[#FAF8F5]">
              Progress Photographs &amp; Side-by-Side Comparison
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Private to your authenticated account — uploads to Firebase Storage when enabled, or stores compressed JPEG snapshots in Cloud Firestore.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={photoPose}
              onChange={e => setPhotoPose(e.target.value as ProgressPhoto['label'])}
              className="min-h-[42px] rounded-xl border border-white/10 bg-[#07080B] px-3 text-xs font-semibold text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
            >
              <option value="Front">Front Pose</option>
              <option value="Side">Side Profile</option>
              <option value="Back">Back Pose</option>
              <option value="Physique Check">Physique Check</option>
            </select>
            <input
              type="text"
              value={photoNotes}
              onChange={e => setPhotoNotes(e.target.value)}
              placeholder="Optional note (e.g. Week 4 morning)"
              className="min-h-[42px] rounded-xl border border-white/10 bg-[#07080B] px-3 text-xs text-[#FAF8F5] placeholder-[#64748B] outline-none focus:border-[#D6B98C]"
            />
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => photoInputRef.current?.click()}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-4 text-xs font-bold text-[#050608] shadow-lg shadow-[#10B981]/20 transition hover:brightness-105 disabled:opacity-50"
            >
              <Camera className="h-4 w-4" />
              <span>{uploadingPhoto ? 'Uploading...' : 'Add Photo'}</span>
            </button>
          </div>
        </div>

        {photoError && (
          <p className="mt-3 text-xs text-[#F87171]">{photoError}</p>
        )}

        {progressPhotos.length > 0 ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {progressPhotos.map((photo, idx) => (
              <div
                key={photo.id}
                className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-[#07080B]"
              >
                <div className="relative h-56 w-full">
                  <img
                    src={photo.imageDataUrl}
                    alt={`${photo.label} progress snapshot ${photo.date}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-2.5 top-2.5 rounded-lg border border-white/15 bg-[#07080B]/85 px-2.5 py-1 text-[10px] font-bold text-[#EAD7B7] backdrop-blur-md">
                    {idx === 0 ? 'Latest · ' : idx === progressPhotos.length - 1 && progressPhotos.length > 1 ? 'Baseline · ' : ''}
                    {photo.label}
                  </div>
                  {onDeleteProgressPhoto && (
                    <button
                      type="button"
                      onClick={() => onDeleteProgressPhoto(photo.id)}
                      aria-label={`Delete photo from ${photo.date}`}
                      className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#07080B]/85 text-[#94A3B8] hover:text-[#F87171]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="p-3 text-xs">
                  <div className="font-mono-tabular flex justify-between font-semibold text-[#FAF8F5]">
                    <span>{photo.date}</span>
                    <span>{photo.weightKg ? `${photo.weightKg} kg` : ''}</span>
                  </div>
                  <div className="mt-0.5 text-[10px] font-semibold text-[#34D399]">
                    {photo.storageBackend === 'firebase_storage'
                      ? 'Firebase Storage'
                      : 'Cloud Firestore'}
                  </div>
                  {photo.notes && (
                    <p className="mt-1 truncate text-[11px] text-[#94A3B8]">{photo.notes}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-dashed border-white/15 bg-[#07080B]/60 p-6 text-center text-xs text-[#94A3B8]">
            No progress photographs added yet. Tap &ldquo;Add Photo&rdquo; above to capture or upload your baseline check-in photo.
          </div>
        )}
      </section>

      {/* Gamification Engine: Achievement Badges & Strength Personal Records */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#D6B98C]">Gamification Engine</p>
              <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">
                Achievement Badges ({badgeCatalog.filter(b => b.unlocked).length}/{badgeCatalog.length})
              </h2>
            </div>
            <Award className="h-5 w-5 text-[#D6B98C]" />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {badgeCatalog.map(b => (
              <div
                key={b.id}
                className={`rounded-2xl border p-3.5 text-xs transition ${
                  b.unlocked
                    ? 'border-[#D6B98C]/40 bg-[#141310]/85'
                    : 'border-white/[0.06] bg-[#07080B]/60 opacity-65'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#FAF8F5]">{b.title}</span>
                  {b.unlocked ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                  )}
                </div>
                <p className="mt-1 text-[11px] text-[#94A3B8]">{b.detail}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Strength Improvements & Personal Records */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#D6B98C]">Strength Improvements</p>
              <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">Personal Records (PRs)</h2>
            </div>
            <Trophy className="h-5 w-5 text-[#D6B98C]" />
          </div>

          {onAddPersonalRecord && (
            <form onSubmit={handleAddPrSubmit} className="mt-4 flex flex-wrap gap-2">
              <input
                type="text"
                value={prExercise}
                onChange={e => setPrExercise(e.target.value)}
                placeholder="Exercise (e.g. Bench Press)"
                className="min-h-[40px] flex-1 rounded-xl border border-white/10 bg-[#07080B] px-3 text-xs text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              />
              <input
                type="number"
                step="0.5"
                value={prWeight}
                onChange={e => setPrWeight(e.target.value)}
                placeholder="kg"
                className="min-h-[40px] w-20 rounded-xl border border-white/10 bg-[#07080B] px-3 font-mono-tabular text-xs text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              />
              <input
                type="number"
                min="1"
                max="30"
                value={prReps}
                onChange={e => setPrReps(e.target.value)}
                placeholder="reps"
                className="min-h-[40px] w-16 rounded-xl border border-white/10 bg-[#07080B] px-3 font-mono-tabular text-xs text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              />
              <button
                type="submit"
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-[#10B981] px-3.5 text-xs font-bold text-[#050608] transition hover:brightness-105"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Log PR</span>
              </button>
            </form>
          )}

          {personalRecords.length > 0 ? (
            <div className="mt-4 divide-y divide-white/[0.06]">
              {personalRecords.slice(0, 6).map(pr => (
                <div key={pr.id} className="flex items-center justify-between gap-2 py-3 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <Dumbbell className="h-3.5 w-3.5 shrink-0 text-[#D6B98C]" />
                    <span className="truncate font-semibold text-[#FAF8F5]">{pr.exerciseName}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 font-mono-tabular">
                    <span className="font-bold text-[#34D399]">
                      {pr.weightKg} kg × {pr.reps}
                    </span>
                    <span className="text-[11px] text-[#94A3B8]">
                      est 1RM {pr.estimated1RmKg} kg
                    </span>
                    {onDeletePersonalRecord && (
                      <button
                        type="button"
                        onClick={() => onDeletePersonalRecord(pr.id)}
                        aria-label={`Remove ${pr.exerciseName} PR`}
                        className="text-[#64748B] hover:text-[#F87171]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-xs text-[#94A3B8]">
              Log your best lift weights above to track estimated 1RM strength progression.
            </p>
          )}
        </div>
      </section>

      {/* Training History Timeline */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#D6B98C]">Training History</p>
            <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">Recent Sessions</h2>
          </div>
          <span className="font-mono-tabular text-xs text-[#94A3B8]">
            {workoutLogs.length} total
          </span>
        </div>

        {workoutLogs.length > 0 ? (
          <div className="mt-4 divide-y divide-white/[0.06]">
            {workoutLogs.slice(0, 6).map(log => (
              <div key={log.id} className="flex items-center justify-between py-3 text-xs">
                <div className="min-w-0 pr-3">
                  <div className="truncate font-semibold text-[#FAF8F5]">
                    {log.workout_name ?? 'Workout Session'}
                  </div>
                  <div className="font-mono-tabular mt-0.5 text-[#64748B]">
                    {new Date(log.completed_at).toLocaleDateString()} · {log.duration_min ?? 30}m ·{' '}
                    {log.completion_pct ?? 100}%
                  </div>
                </div>
                <span className="shrink-0 font-semibold capitalize text-[#EAD7B7]">
                  {log.difficulty_feedback?.replace('_', ' ') ?? 'Done'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-xs text-[#94A3B8]">
            No workout history logged yet. Complete a workout to populate this timeline.
          </p>
        )}
      </section>

      {/* Server-Verified Subscription, Billing & Cancellation Interface (hidden during free beta) */}
      {!IS_FREE_BETA_MODE && (
      <section
        id="subscription-billing-section"
        className="space-y-5 rounded-3xl border border-[#D6B98C]/30 bg-gradient-to-br from-[#16140E] via-[#0D0F14] to-[#07080B] p-6"
      >
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#D6B98C]">
              <Crown className="h-4 w-4" />
              <span>
                {profile.is_pro
                  ? `TRANSFORM AI PRO · Server-Verified Active (${profile.subscription_sku ?? subscriptionSnapshot?.sku ?? 'verified'})`
                  : 'FREE TIER · No Active Paid Subscription'}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-[#FAF8F5]">
              Subscription, Billing &amp; Cancellation Controls
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-[#94A3B8]">
              Pro membership status is synchronized securely from your verified account billing record.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!profile.is_pro && (
              <button
                type="button"
                onClick={() =>
                  onOpenPaywall('Review Pro membership plans and benefits.')
                }
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#D6B98C] to-[#B89768] px-5 py-2 text-xs font-bold text-[#07080B] shadow-lg shadow-[#D6B98C]/20 transition hover:brightness-105"
              >
                <Sparkles className="h-4 w-4" />
                <span>View Pro Plans</span>
              </button>
            )}
            {onOpenLegalPage && (
              <button
                type="button"
                onClick={() => onOpenLegalPage('cancellation')}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-[#07080B] px-4 py-2 text-xs font-semibold text-[#FAF8F5] hover:border-[#D6B98C]/50"
              >
                <span>Cancellation &amp; Refund Terms</span>
              </button>
            )}
          </div>
        </div>

        {/* Real Cancellation Interface */}
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#07080B]/80 p-4">
          <div className="grid gap-3 text-xs sm:grid-cols-3">
            <div>
              <div className="text-[#94A3B8]">Account Entitlement</div>
              <div className="mt-0.5 font-semibold text-[#FAF8F5]">
                {subscriptionSnapshot?.status ?? (profile.is_pro ? 'active' : 'free')}
              </div>
            </div>
            <div>
              <div className="text-[#94A3B8]">Billing Status</div>
              <div className="mt-0.5 font-semibold text-[#FBBF24]">
                {profile.is_pro ? 'Verified Active' : 'No Payment Method Linked'}
              </div>
            </div>
            <div>
              <div className="text-[#94A3B8]">Active Plan</div>
              <div className="font-mono-tabular mt-0.5 font-semibold text-[#FAF8F5]">
                {profile.subscription_sku ?? subscriptionSnapshot?.sku ?? 'Free Tier'}
              </div>
            </div>
          </div>

          <div className="border-t border-white/10 pt-3">
            <div className="text-xs font-bold text-[#FAF8F5]">Cancel Paid Subscription</div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
              {profile.is_pro
                ? 'Submit a cancellation request for your active Pro plan. Status updates immediately once confirmed.'
                : 'You do not currently have an active paid Pro subscription on this account.'}
            </p>

            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <select
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                aria-label="Cancellation reason"
                className="min-h-[42px] flex-1 rounded-xl border border-white/10 bg-[#0D0F14] px-3 text-xs text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              >
                <option value="Not using Pro features enough">Not using Pro features enough</option>
                <option value="Pricing / budget change">Pricing / budget change</option>
                <option value="Completed my goal">Completed my fitness goal</option>
                <option value="Technical or coaching issue">Technical or coaching issue</option>
              </select>

              <button
                type="button"
                disabled={cancelBusy || !onRequestCancelSubscription}
                onClick={async () => {
                  if (!onRequestCancelSubscription) return;
                  setCancelBusy(true);
                  setCancelResultMsg(null);
                  try {
                    const result = await onRequestCancelSubscription(cancelReason);
                    setCancelResultMsg({ ok: result.ok, text: result.message });
                  } catch (err) {
                    setCancelResultMsg({
                      ok: false,
                      text:
                        err instanceof Error
                          ? err.message
                          : 'Unable to reach cancellation service.',
                    });
                  } finally {
                    setCancelBusy(false);
                  }
                }}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-4 text-xs font-bold text-[#FCA5A5] transition hover:bg-[#F87171]/20 disabled:opacity-50"
              >
                {cancelBusy ? 'Checking Server Billing...' : 'Request Subscription Cancellation'}
              </button>
            </div>

            {cancelResultMsg && (
              <p
                className={`mt-2.5 text-xs ${
                  cancelResultMsg.ok ? 'text-[#34D399]' : 'text-[#FDE68A]'
                }`}
              >
                {cancelResultMsg.text}
              </p>
            )}
          </div>
        </div>
      </section>
      )}

      {/* Trust, Legal Policies & Customer Support Settings Card */}
      {onOpenLegalPage && (
        <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-[#D6B98C]">
                Settings · Legal, Privacy &amp; Customer Support
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">
                Policies, Recorded Consent &amp; Support Center
              </h2>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {profile.terms_accepted_at
                  ? `Accepted Terms & Privacy ${profile.terms_accepted_version ?? LEGAL_VERSIONS.terms} on ${profile.terms_accepted_at.slice(0, 10)}.`
                  : 'Terms acceptance timestamp has not yet been recorded on this profile.'}
                {profile.checkout_terms_accepted_at
                  ? ` · Checkout acceptance ${profile.checkout_terms_accepted_version ?? LEGAL_VERSIONS.terms} (${profile.checkout_terms_accepted_at.slice(0, 10)}).`
                  : ''}
              </p>
            </div>

            {!profile.terms_accepted_at && onAcceptCurrentTerms && (
              <button
                type="button"
                onClick={() => void onAcceptCurrentTerms()}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-4 py-2 text-xs font-bold text-[#050608] hover:brightness-105"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Record Legal Acceptance (v{LEGAL_VERSIONS.terms})</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['privacy', 'Privacy Policy'],
                ['terms', 'Terms & Conditions'],
                ['cancellation', 'Cancellation Policy'],
                ['refund', 'Refund Policy'],
                ['support', 'Customer Support'],
              ] as [LegalPageKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onOpenLegalPage(key)}
                className="min-h-[40px] rounded-xl border border-white/15 bg-[#07080B] px-3.5 py-2 text-xs font-semibold text-[#FAF8F5] transition hover:border-[#D6B98C]/50 hover:text-[#EAD7B7]"
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Clinical PAR-Q+ Safety & Governance Strip */}
      {(onOpenSafetyScreening || onOpenSafetyGovernance) && (
        <section className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#D6B98C] flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>PAR-Q+ Clinical Readiness &amp; Allergen Guardrails</span>
            </p>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              {safetyEvaluation
                ? `${safetyEvaluation.referralSummary}${safetyScreening?.completedAt ? ` · Last updated ${safetyScreening.completedAt.slice(0, 10)}` : ''}`
                : 'Complete the PAR-Q+ screening to personalize joint, medical clearance, and 9-allergen protections.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenSafetyScreening && (
              <button
                type="button"
                onClick={onOpenSafetyScreening}
                className="min-h-[40px] rounded-xl bg-[#D6B98C] px-4 py-2 text-xs font-bold text-[#07080B] transition hover:bg-[#EAD7B7] whitespace-nowrap shrink-0"
              >
                {safetyScreening?.completedAt ? 'Update PAR-Q+ Screening' : 'Complete PAR-Q+ Screening'}
              </button>
            )}
            {onOpenSafetyGovernance && (
              <button
                type="button"
                onClick={onOpenSafetyGovernance}
                className="min-h-[40px] rounded-xl border border-white/15 bg-[#12151E] px-4 py-2 text-xs font-semibold text-white transition hover:border-[#D6B98C]/50 whitespace-nowrap shrink-0"
              >
                Evidence &amp; Review Status
              </button>
            )}
          </div>
        </section>
      )}

      {/* Body Metrics Logger & Athlete Profile Settings */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6">
          <div>
            <p className="text-xs font-semibold text-[#D6B98C]">Body Metrics</p>
            <h2 className="mt-1 text-xl font-bold text-[#FAF8F5]">Log Weight &amp; Measurements</h2>
          </div>

          <form onSubmit={handleProgressSubmit} className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-[#94A3B8]">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={weightInput}
                  onChange={e => setWeightInput(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 font-mono-tabular text-sm text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#94A3B8]">Body Fat %</label>
                <input
                  type="number"
                  step="0.1"
                  value={bfInput}
                  onChange={e => setBfInput(e.target.value)}
                  placeholder="Optional"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 font-mono-tabular text-sm text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#94A3B8]">Waist (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  value={waistInput}
                  onChange={e => setWaistInput(e.target.value)}
                  placeholder="Optional"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 font-mono-tabular text-sm text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={progressNote}
                onChange={e => setProgressNote(e.target.value)}
                placeholder="Note (e.g. morning weigh-in)"
                className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#07080B] px-3 text-sm text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              />
              <button
                type="submit"
                className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 text-sm font-bold text-[#050608] transition hover:brightness-105"
              >
                Log Entry
              </button>
            </div>
          </form>

          <div className="divide-y divide-white/[0.06] border-t border-white/[0.08] pt-3">
            {[...progressEntries].reverse().map(entry => (
              <div key={entry.id} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <div className="font-mono-tabular font-semibold text-[#FAF8F5]">
                    {entry.weight_kg} kg
                    {entry.body_fat_pct ? ` · ${entry.body_fat_pct}% BF` : ''}
                    {entry.waist_cm ? ` · ${entry.waist_cm} cm waist` : ''}
                  </div>
                  {entry.notes && <div className="mt-0.5 text-[#94A3B8]">{entry.notes}</div>}
                </div>
                <span className="font-mono-tabular text-[#64748B]">{entry.entry_date}</span>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleProfileSubmit}
          className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6"
        >
          <div>
            <p className="text-xs font-semibold text-[#D6B98C]">Athlete Calibration</p>
            <h2 className="mt-1 text-xl font-bold text-[#FAF8F5]">Profile &amp; Preferences</h2>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Name</label>
              <input
                type="text"
                value={draft.name ?? ''}
                onChange={e => setDraft({ ...draft, name: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Primary Goal</label>
              <select
                value={draft.goal}
                onChange={e => setDraft({ ...draft, goal: e.target.value as Goal })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              >
                <option value="fat_loss">Fat Loss &amp; Fitness</option>
                <option value="muscle_gain">Muscle Hypertrophy</option>
                <option value="strength">Strength Development</option>
                <option value="glute_leg_development">Glute &amp; Leg Development</option>
                <option value="athletic_performance">Athletic Performance</option>
                <option value="body_recomposition">Body Recomposition</option>
                <option value="general_fitness">General Fitness</option>
                <option value="healthy_ageing">Healthy Ageing &amp; Mobility</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Age</label>
              <input
                type="number"
                value={draft.age ?? 28}
                onChange={e => setDraft({ ...draft, age: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 font-mono-tabular text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Height (cm)</label>
              <input
                type="number"
                value={draft.height_cm ?? 176}
                onChange={e => setDraft({ ...draft, height_cm: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 font-mono-tabular text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Weight (kg)</label>
              <input
                type="number"
                value={draft.weight_kg ?? 76}
                onChange={e => setDraft({ ...draft, weight_kg: Number(e.target.value) })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 font-mono-tabular text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Location</label>
              <select
                value={draft.training_location}
                onChange={e =>
                  setDraft({ ...draft, training_location: e.target.value as TrainingLocation })
                }
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              >
                <option value="gym">Gym</option>
                <option value="home">Home</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Dietary Preference</label>
              <select
                value={draft.dietary_preference}
                onChange={e =>
                  setDraft({ ...draft, dietary_preference: e.target.value as DietaryPreference })
                }
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              >
                <option value="vegetarian">Vegetarian</option>
                <option value="non_vegetarian">Non-Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="high_protein">High Protein</option>
                <option value="balanced">Balanced</option>
                <option value="vegan">Vegan</option>
                <option value="keto">Keto (Therapeutic / Low Carb)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">Fitness Level</label>
              <select
                value={draft.fitness_level}
                onChange={e => setDraft({ ...draft, fitness_level: e.target.value as FitnessLevel })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#94A3B8]">Available Equipment</label>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT_OPTIONS.map(eq => {
                const active = (draft.available_equipment ?? []).includes(eq.key);
                return (
                  <button
                    key={eq.key}
                    type="button"
                    onClick={() => toggleEquipment(eq.key)}
                    className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[#D6B98C] bg-[#D6B98C]/15 text-[#EAD7B7]'
                        : 'border-white/10 bg-[#07080B] text-[#94A3B8]'
                    }`}
                  >
                    {eq.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#94A3B8]">Food Allergens &amp; Exclusions</label>
            <div className="flex flex-wrap gap-2">
              {EXCLUSION_OPTIONS.map(opt => {
                const active = (draft.food_preferences ?? []).includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleExclusion(opt.key)}
                    className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[#D6B98C]/60 bg-[#D6B98C]/15 text-[#EAD7B7]'
                        : 'border-white/10 bg-[#07080B] text-[#94A3B8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {profileSaved ? (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                <CheckCircle2 className="h-4 w-4" /> Profile &amp; targets updated
              </span>
            ) : (
              <span className="text-xs text-[#94A3B8]">
                Recalculates workouts, AI advice, and Indian/daily meals.
              </span>
            )}
            <button
              type="submit"
              className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-6 py-2 text-sm font-bold text-[#050608] shadow-lg shadow-[#10B981]/20 transition hover:brightness-105"
            >
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
