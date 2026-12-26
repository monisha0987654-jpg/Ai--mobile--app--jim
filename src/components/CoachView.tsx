import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Crown,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  CoachMemory,
  NutritionLog,
  Profile,
  RecoveryCheckin,
  WorkoutLog,
} from '@/types/database';
import type {
  SafetyScreeningEvaluation,
  SafetyScreeningProfile,
} from '@/types/safety';
import { isSafetyConcern } from '@/lib/aria-coach';
import { computeRecoveryScore } from '@/lib/workout-utils';
import { completedMacros } from '@/lib/nutrition-data';
import { validateNutritionPlan } from '@/lib/nutrition-validation';
import { computeWeeklyFitnessTelemetry } from '@/lib/intelligence-engine';
import {
  DEFAULT_DAILY_HABITS,
  FREE_TIER_LIMITS,
  IS_FREE_BETA_MODE,
  type DailyHabitsRecord,
  type PersonalRecord,
} from '@/lib/storage';
import ariaTrainerImg from '@/assets/images/phoenix_coach_aria_1795371734061.jpg';
import luxuryAiStudioImg from '@/assets/images/beyond_intelligence_coach_1795865039218.jpg';
import { authenticatedFetch } from '@/lib/firebase';
import type { CloudCoachMessage } from '@/lib/cloud-store';
import { MediaFrame } from '@/components/MediaFrame';
import { MedicalDisclaimerBanner } from '@/components/MedicalDisclaimerBanner';
import type { StoredPhysiqueBlueprint } from '@/types/physique';
import { generatePhysiqueBlueprint } from '@/lib/physique-architect';
import {
  CoachStateVisualizer,
  TactileButton,
  type CoachVisualState,
} from '@/components/MotionPrimitives';
import {
  extractCoachToneFromMemories,
  type CoachTonePreference,
  type TransformationDnaProfile,
} from '@/lib/transformation-dna';
import type { TabKey } from '@/App';

interface CoachViewProps {
  profile: Profile;
  latestRecovery: RecoveryCheckin | null;
  recentLogs: WorkoutLog[];
  nutritionLog: NutritionLog;
  nutritionLogsByDate?: Record<string, NutritionLog>;
  habits?: DailyHabitsRecord;
  personalRecords?: PersonalRecord[];
  todaysWorkoutName: string | null;
  memories: CoachMemory[];
  physiqueBlueprint?: StoredPhysiqueBlueprint | null;
  safetyScreening?: SafetyScreeningProfile;
  safetyEvaluation?: SafetyScreeningEvaluation;
  transformationDna?: TransformationDnaProfile;
  onOpenSafetyScreening?: () => void;
  onOpenLegalTrust?: () => void;
  messagesUsedToday: number;
  isProUnlocked: boolean;
  persistedMessages?: CloudCoachMessage[];
  onPersistCoachMessage?: (msg: CloudCoachMessage) => void;
  onIncrementMessageCount: () => void;
  onOpenPaywall: (reason: string) => void;
  onSaveMemory: (key: string, value: unknown) => void;
  onNavigateTab: (tab: TabKey) => void;
}

interface ChatMessage {
  id: string;
  role: 'aria' | 'user';
  text: string;
  isSafety?: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const SUGGESTED_QUESTIONS = [
  'Review my Physique Architect split',
  'Create my workout plan',
  'What should I eat today?',
  'Help me build muscle',
  'How should I recover?',
  'Analyze my fitness progress',
];

function renderFormattedLine(line: string, keyPrefix: string) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return (
    <React.Fragment key={keyPrefix}>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={idx} className="font-semibold text-[#FAF8F5]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </React.Fragment>
  );
}

function CoachMessageBody({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D6B98C]" />
              <span>{renderFormattedLine(trimmed.slice(2), `b-${i}`)}</span>
            </div>
          );
        }
        return <p key={i}>{renderFormattedLine(trimmed, `p-${i}`)}</p>;
      })}
    </div>
  );
}

export const CoachView: React.FC<CoachViewProps> = ({
  profile,
  latestRecovery,
  recentLogs,
  nutritionLog,
  nutritionLogsByDate = {},
  habits = DEFAULT_DAILY_HABITS,
  personalRecords = [],
  todaysWorkoutName,
  memories,
  physiqueBlueprint = null,
  safetyScreening,
  safetyEvaluation,
  transformationDna,
  onOpenSafetyScreening,
  onOpenLegalTrust,
  messagesUsedToday,
  isProUnlocked,
  persistedMessages = [],
  onPersistCoachMessage,
  onIncrementMessageCount,
  onOpenPaywall,
  onSaveMemory,
  onNavigateTab,
}) => {
  const buildWelcomeMessage = (): ChatMessage => ({
    id: 'welcome',
    role: 'aria',
    text: `Welcome back, ${profile.name?.split(' ')[0] ?? 'Athlete'}. I’m Aria 2.0, your contextual AI gym & nutrition coach. I’ve synced your ${profile.fitness_level} profile, ${profile.goal.replace('_', ' ')} goal, ${profile.dietary_preference.replace('_', ' ')} meals, workout logs, and habits.\n\nType or tap the mic to ask about workouts, exercise swaps, recovery, PR strategy, or Indian nutrition.`,
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    buildWelcomeMessage(),
    ...persistedMessages.map(m => ({
      id: m.id,
      role: m.role,
      text: m.text,
      isSafety: m.isSafety,
    })),
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const [dislikedDraft, setDislikedDraft] = useState(
    (memories.find(m => m.memory_key === 'disliked_exercises')?.memory_value as string[] | undefined)?.join(', ') ?? '',
  );
  const [styleDraft, setStyleDraft] = useState(
    String(memories.find(m => m.memory_key === 'preferred_training_style')?.memory_value ?? ''),
  );
  const [durationDraft, setDurationDraft] = useState(
    String(memories.find(m => m.memory_key === 'preferred_duration')?.memory_value ?? profile.workout_duration_min),
  );
  const [coachTone, setCoachTone] = useState<CoachTonePreference>(() =>
    extractCoachToneFromMemories(memories),
  );
  const [memorySaved, setMemorySaved] = useState(false);

  const inspiredCelebrity = useMemo(() => {
    const raw = memories.find(m => m.memory_key === 'inspired_celebrity_reference')?.memory_value;
    return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
  }, [memories]);

  const suggestedPrompts = useMemo(() => {
    if (!inspiredCelebrity) return SUGGESTED_QUESTIONS;
    const celebShortName = inspiredCelebrity.split('(')[0].trim();
    return [
      `Adapt ${celebShortName}’s documented routine safely for my level`,
      ...SUGGESTED_QUESTIONS,
    ];
  }, [inspiredCelebrity]);

  const VOICE_INPUT_ENABLED = false;
  const speechCtor =
    VOICE_INPUT_ENABLED && typeof window !== 'undefined'
      ? (window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionLike;
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }).SpeechRecognition ||
        (window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }).webkitSpeechRecognition
      : undefined;

  const speechSynthSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (persistedMessages.length > 0) {
      setMessages(prev => {
        if (prev.length > 1) return prev;
        return [
          buildWelcomeMessage(),
          ...persistedMessages.map(m => ({
            id: m.id,
            role: m.role,
            text: m.text,
            isSafety: m.isSafety,
          })),
        ];
      });
    }
  }, [persistedMessages]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      if (speechSynthSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speechSynthSupported]);

  const stopSpeech = () => {
    if (!speechSynthSupported) return;
    window.speechSynthesis.cancel();
    setSpeakingMsgId(null);
  };

  const speakMessage = (msgId: string, rawText: string) => {
    if (!speechSynthSupported) return;
    if (speakingMsgId === msgId) {
      stopSpeech();
      return;
    }
    window.speechSynthesis.cancel();
    const cleanText = rawText
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/[*#`•]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanText) return;
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'en-IN';
    utterance.rate = 1.02;
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  const recoveryScore = latestRecovery
    ? latestRecovery.recovery_score || computeRecoveryScore(latestRecovery)
    : null;
  const consumed = completedMacros(nutritionLog.meals);
  const freeRemaining = Math.max(0, FREE_TIER_LIMITS.maxDailyCoachMessages - messagesUsedToday);
  const telemetry = useMemo(
    () =>
      computeWeeklyFitnessTelemetry(
        profile,
        recentLogs,
        nutritionLogsByDate,
        nutritionLog,
        latestRecovery ? [latestRecovery] : [],
      ),
    [profile, recentLogs, nutritionLogsByDate, nutritionLog, latestRecovery],
  );
  const nutritionValidation = useMemo(
    () =>
      validateNutritionPlan({
        profile,
        meals: nutritionLog.meals,
        caloriesTarget: nutritionLog.calories_target,
        proteinTargetG: nutritionLog.protein_target_g,
        safetyScreening: safetyScreening ?? null,
        autoRemediateMeals: false,
      }).report,
    [profile, nutritionLog, safetyScreening],
  );

  const toggleVoiceInput = () => {
    if (!VOICE_INPUT_ENABLED || !speechCtor) return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const recognition = new speechCtor();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = event => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) {
        setInput(prev => (prev ? `${prev} ${spoken}` : spoken));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const sendQuestion = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    if (!isProUnlocked && messagesUsedToday >= FREE_TIER_LIMITS.maxDailyCoachMessages) {
      onOpenPaywall(
        `Free plan allows ${FREE_TIER_LIMITS.maxDailyCoachMessages} AI Coach messages per day. Unlock Pro for unlimited Gemini coaching.`,
      );
      return;
    }

    setErrorMsg(null);
    const safetyFlag = isSafetyConcern(trimmed);
    const userNowIso = new Date().toISOString();
    const userEntry: ChatMessage = { id: `u_${Date.now()}`, role: 'user', text: trimmed };
    const nextHistory = [...messages, userEntry];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    onPersistCoachMessage?.({
      id: userEntry.id,
      role: 'user',
      text: userEntry.text,
      createdAtIso: userNowIso,
    });

    try {
      const dislikedExercises =
        (memories.find(m => m.memory_key === 'disliked_exercises')?.memory_value as string[] | undefined) ?? [];
      const res = await authenticatedFetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory
            .filter(m => m.id !== 'welcome')
            .slice(-8)
            .map(m => ({
              role: m.role === 'aria' ? 'model' : 'user',
              text: m.text,
            })),
          profile: {
            name: profile.name,
            age: profile.age,
            sex: profile.sex,
            height_cm: profile.height_cm,
            weight_kg: profile.weight_kg,
            goal: profile.goal,
            fitness_level: profile.fitness_level,
            training_days_per_week: profile.training_days_per_week,
            training_location: profile.training_location,
            dietary_preference: profile.dietary_preference,
            workout_duration_min: profile.workout_duration_min,
            available_equipment: profile.available_equipment,
          },
          context: {
            recoveryScore,
            todaysWorkoutName,
            caloriesConsumed: consumed.calories,
            caloriesTarget: nutritionLog.calories_target,
            proteinConsumed: consumed.protein_g,
            proteinTarget: nutritionLog.protein_target_g,
            recentFeedback: recentLogs[0]?.difficulty_feedback ?? null,
            dislikedExercises,
            consistencyStreakDays: telemetry.consistencyStreakDays,
            recentSessions: recentLogs.slice(0, 3).map(log => ({
              name: log.workout_name ?? 'Workout Session',
              durationMin: log.duration_min ?? 30,
              completionPct: log.completion_pct ?? 100,
              feedback: log.difficulty_feedback,
            })),
            personalRecords: personalRecords.slice(0, 4).map(pr => ({
              exerciseName: pr.exerciseName,
              weightKg: pr.weightKg,
              reps: pr.reps,
            })),
            habitsSummary: `Water ${nutritionLog.water_consumed_ml}/${nutritionLog.water_target_ml}ml, Steps ${habits.stepsCount}, Meditation ${habits.meditationDone ? 'Done' : 'Pending'}`,
            celebrityInspiration: inspiredCelebrity ?? undefined,
            safetySummary: safetyEvaluation
              ? {
                  tier: safetyEvaluation.tier,
                  blocksUnrestrictedTraining: safetyEvaluation.blocksUnrestrictedTraining,
                  blocksCalorieDeficit: safetyEvaluation.blocksCalorieDeficit,
                  referralSummary: safetyEvaluation.referralSummary,
                  allergies: safetyScreening?.allergiesAndIntolerances ?? [],
                }
              : undefined,
            nutritionRanges: {
              eerRange: `${nutritionValidation.eerRange.min}–${nutritionValidation.eerRange.max} kcal/day`,
              proteinRange: `${nutritionValidation.proteinTargetRange.min}–${nutritionValidation.proteinTargetRange.max} g/day`,
              hydrationRange: `${nutritionValidation.hydrationRange.min}–${nutritionValidation.hydrationRange.max} ml/day`,
            },
            coachTone,
            transformationDna: transformationDna
              ? {
                  compositeScore: transformationDna.compositeScore,
                  adaptivePhase: transformationDna.adaptivePhase,
                  trainingConsistencyPct7d: transformationDna.trainingConsistencyPct7d,
                  recoveryReadinessScore: transformationDna.recoveryReadinessScore,
                  nutritionAdherencePct7d: transformationDna.nutritionAdherencePct7d,
                  proteinAdherencePctToday: transformationDna.proteinAdherencePctToday,
                  scheduleRebalance: transformationDna.scheduleRebalance,
                  wearableSignal: transformationDna.wearableSignal,
                  fatiguedMuscles: transformationDna.fatiguedMuscles,
                  masteredExercisesCount: transformationDna.masteredExercisesCount,
                  totalLibraryExercises: transformationDna.totalLibraryExercises,
                }
              : undefined,
            physiqueArchitect: physiqueBlueprint
              ? (() => {
                  const computed = generatePhysiqueBlueprint({
                    profile,
                    config: physiqueBlueprint.config,
                    workoutLogs: recentLogs,
                    recoveryCheckins: latestRecovery ? [latestRecovery] : [],
                    progressEntries: [],
                    personalRecords,
                    exerciseSwaps: physiqueBlueprint.exerciseSwaps,
                    safetyScreening: safetyScreening ?? null,
                  });
                  return {
                    desiredPhysique: physiqueBlueprint.config.desiredPhysique,
                    targetBodyAreas: physiqueBlueprint.config.targetBodyAreas,
                    injuriesAndRestrictions: physiqueBlueprint.config.injuriesAndRestrictions,
                    adaptiveStatus: computed.adaptive.statusLabel,
                    splitDays: computed.days.map(d => d.dayTitle),
                    nutritionTarget: {
                      caloriesTarget: computed.nutrition.caloriesTarget,
                      proteinTargetG: computed.nutrition.proteinTargetG,
                    },
                  };
                })()
              : undefined,
          },
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || `Coach API request failed (${res.status}).`);
      }

      onIncrementMessageCount();
      const replyId = `a_${Date.now() + 1}`;
      const replyIso = new Date().toISOString();
      setMessages(prev => [
        ...prev,
        {
          id: replyId,
          role: 'aria',
          text: data.reply!,
          isSafety: safetyFlag,
        },
      ]);
      onPersistCoachMessage?.({
        id: replyId,
        role: 'aria',
        text: data.reply!,
        isSafety: safetyFlag,
        createdAtIso: replyIso,
      });
      if (autoSpeak && speechSynthSupported) {
        speakMessage(replyId, data.reply!);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reach Gemini Coach right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveMemories = (e: React.FormEvent) => {
    e.preventDefault();
    const disliked = dislikedDraft
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    onSaveMemory('disliked_exercises', disliked);
    onSaveMemory('preferred_coach_tone', coachTone);
    if (styleDraft.trim()) onSaveMemory('preferred_training_style', styleDraft.trim());
    const mins = Number(durationDraft);
    if (Number.isFinite(mins) && mins >= 10) onSaveMemory('preferred_duration', mins);
    setMemorySaved(true);
    window.setTimeout(() => setMemorySaved(false), 2500);
  };

  return (
    <div className="space-y-8">
      {/* AI Trainer Editorial Studio Intro */}
      <section className="phoenix-aura-hero phoenix-surface relative overflow-hidden rounded-3xl border border-white/[0.08]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35"
        >
          <img
            src={luxuryAiStudioImg}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07080B]/95 via-[#07080B]/82 to-[#07080B]/86" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-64 w-64 rounded-full border border-[#34D399]/25 shadow-[0_0_52px_-10px_rgba(16,185,129,0.28)]"
        />
        <div
          aria-hidden="true"
          className="animate-studio-sweep pointer-events-none absolute -bottom-16 right-1/4 h-44 w-1/2 rounded-full bg-gradient-to-r from-transparent via-[#10B981]/18 to-transparent blur-3xl"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 900 320"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
          fill="none"
        >
          <ellipse
            cx="710"
            cy="145"
            rx="180"
            ry="64"
            transform="rotate(-18 710 145)"
            stroke="rgba(203, 213, 225, 0.22)"
            strokeWidth="1"
          />
          <ellipse
            cx="710"
            cy="145"
            rx="140"
            ry="48"
            transform="rotate(24 710 145)"
            stroke="rgba(52, 211, 153, 0.22)"
            strokeWidth="0.9"
          />
        </svg>

        <div className="relative z-10 grid items-stretch md:grid-cols-12">
          <div className="relative h-64 md:col-span-4 md:h-full">
            <MediaFrame
              src={ariaTrainerImg}
              alt="Aria Personal Fitness Trainer"
              className="h-full w-full"
              imgClassName="object-cover object-top"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D0F14] via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-[#0D0F14]/85"
            />
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-8">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#D6B98C]">
                  Personal AI Trainer · Context-Aware Guidance
                </p>
                {!isProUnlocked ? (
                  <button
                    type="button"
                    onClick={() => onOpenPaywall('Upgrade to Pro for unlimited AI Gym Coach chat.')}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D6B98C]/40 bg-[#D6B98C]/10 px-3 text-xs font-semibold text-[#EAD7B7] whitespace-nowrap shrink-0 transition hover:bg-[#D6B98C]/20"
                  >
                    <Crown className="h-3.5 w-3.5 text-[#D6B98C]" />
                    <span className="font-mono-tabular">{freeRemaining}/3 free left today</span>
                  </button>
                ) : IS_FREE_BETA_MODE && !profile.is_pro ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                    <Sparkles className="h-3.5 w-3.5 text-[#34D399]" /> Free Beta · Unlimited Text Coach
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                    <Crown className="h-3.5 w-3.5 text-[#D6B98C]" /> Pro Unlimited Active
                  </span>
                )}
              </div>
              <h1 className="phoenix-metallic-text mt-2 text-3xl font-extrabold sm:text-4xl">
                Aria — AI Gym &amp; Nutrition Coach
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#CBD5E1]">
                Live coaching calibrated to your {profile.goal.replace('_', ' ')} goal,{' '}
                {profile.dietary_preference.replace('_', ' ')} diet, {profile.training_location}{' '}
                equipment, and recovery score{recoveryScore !== null ? ` (${recoveryScore}%)` : ''}.
              </p>
            </div>

            <div className="font-mono-tabular mt-6 grid grid-cols-3 gap-4 border-t border-white/[0.08] pt-4 text-xs">
              <div>
                <div className="text-[#94A3B8]">Goal</div>
                <div className="mt-0.5 font-sans font-semibold capitalize text-[#FAF8F5]">
                  {profile.goal.replace('_', ' ')}
                </div>
              </div>
              <div>
                <div className="text-[#94A3B8]">Nutrition</div>
                <div className="mt-0.5 font-sans font-semibold capitalize text-[#EAD7B7]">
                  {profile.dietary_preference.replace('_', ' ')}
                </div>
              </div>
              <div>
                <div className="text-[#94A3B8]">Environment</div>
                <div className="mt-0.5 font-sans font-semibold capitalize text-[#34D399]">
                  {profile.training_location}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <MedicalDisclaimerBanner
        context="coach"
        compact
        onOpenSafetyScreening={onOpenSafetyScreening}
        onOpenLegalTrust={onOpenLegalTrust}
      />

      {/* Conversational Coach & Memory Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="phoenix-surface flex h-[620px] flex-col rounded-2xl border border-white/[0.08] bg-[#0D0F14] lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="relative h-9 w-9 shrink-0">
                <div
                  aria-hidden="true"
                  className={`animate-coach-aura absolute -inset-1 rounded-full border transition-colors duration-300 ${
                    listening
                      ? 'border-[#34D399] shadow-[0_0_16px_rgba(16,185,129,0.55)]'
                      : loading
                      ? 'border-[#D6B98C] shadow-[0_0_14px_rgba(214,185,140,0.45)]'
                      : speakingMsgId !== null
                      ? 'border-[#6EE7B7] shadow-[0_0_16px_rgba(52,211,153,0.5)]'
                      : 'border-[#D6B98C]/45'
                  }`}
                />
                <MediaFrame
                  src={ariaTrainerImg}
                  alt="Aria"
                  className="relative h-9 w-9 rounded-full"
                  imgClassName="object-cover object-top"
                />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-sm font-bold text-[#FAF8F5]">
                    Aria 2.0 · {VOICE_INPUT_ENABLED ? 'Personal & Voice Coach' : 'Personal Text Coach'}
                  </h2>
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#07080B] px-2 py-0.5">
                    <CoachStateVisualizer
                      compact
                      state={
                        (listening
                          ? 'listening'
                          : loading
                          ? 'thinking'
                          : speakingMsgId !== null
                          ? 'speaking'
                          : 'idle') as CoachVisualState
                      }
                    />
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      {listening
                        ? 'Listening'
                        : loading
                        ? 'Calibrating'
                        : speakingMsgId !== null
                        ? 'Speaking'
                        : 'Synced'}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#94A3B8]">
                  Level: <span className="capitalize text-[#FAF8F5]">{profile.fitness_level}</span> · Streak:{' '}
                  <span className="font-mono-tabular text-[#34D399]">{telemetry.consistencyStreakDays}d</span>
                  {transformationDna && (
                    <>
                      {' '}· Phase:{' '}
                      <span className="text-[#EAD7B7]">{transformationDna.adaptivePhase}</span>
                      {transformationDna.wearableSignal.hasSyncedHr && (
                        <>
                          {' '}· RHR{' '}
                          <span className="font-mono-tabular text-[#34D399]">
                            {transformationDna.wearableSignal.latestRestingHrBpm} bpm
                          </span>
                        </>
                      )}
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {speechSynthSupported ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoSpeak}
                  onClick={() => {
                    if (autoSpeak) stopSpeech();
                    setAutoSpeak(v => !v);
                  }}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold whitespace-nowrap shrink-0 transition ${
                    autoSpeak
                      ? 'border-[#D6B98C] bg-[#D6B98C]/15 text-[#EAD7B7]'
                      : 'border-white/10 bg-[#07080B] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {autoSpeak ? <Volume2 className="h-3.5 w-3.5 text-[#D6B98C]" /> : <VolumeX className="h-3.5 w-3.5" />}
                  <span>Voice Reply {autoSpeak ? 'ON' : 'OFF'}</span>
                </button>
              ) : (
                <span className="text-[11px] text-[#64748B]">Voice playback unsupported</span>
              )}

              {!isProUnlocked && (
                <span className="font-mono-tabular text-xs font-semibold text-[#D6B98C]">
                  {messagesUsedToday}/{FREE_TIER_LIMITS.maxDailyCoachMessages} used
                </span>
              )}
            </div>
          </div>

          {(safetyEvaluation?.blocksUnrestrictedTraining ||
            safetyEvaluation?.blocksCalorieDeficit ||
            (safetyScreening?.allergiesAndIntolerances.length ?? 0) > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#07080B]/70 px-6 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-[#CBD5E1]">
                {safetyEvaluation?.blocksUnrestrictedTraining ? (
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#F87171]" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                )}
                <span>
                  {safetyEvaluation?.blocksUnrestrictedTraining
                    ? 'Clinical clearance hold synced to Aria.'
                    : safetyEvaluation?.blocksCalorieDeficit
                    ? 'Calorie deficit guardrail active.'
                    : 'Safety context synced.'}
                  {(safetyScreening?.allergiesAndIntolerances.length ?? 0) > 0
                    ? ` Excluding: ${safetyScreening!.allergiesAndIntolerances.join(', ')}.`
                    : ''}
                </span>
              </div>
              {onOpenSafetyScreening && (
                <button
                  type="button"
                  onClick={onOpenSafetyScreening}
                  className="text-[11px] font-semibold text-[#D6B98C] hover:underline"
                >
                  Review Screening
                </button>
              )}
            </div>
          )}

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map(msg => (
              <div
                key={msg.id}
                className={`motion-card-enter flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-[#10B981] to-[#059669] font-semibold text-[#050608] shadow-md shadow-[#10B981]/15'
                      : msg.isSafety
                      ? 'border border-[#F87171]/40 bg-[#F87171]/10 text-[#FAF8F5]'
                      : 'border border-white/[0.08] bg-[#07080B] text-[#CBD5E1]'
                  }`}
                >
                  {msg.isSafety && (
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#F87171]">
                      <ShieldAlert className="h-4 w-4" />
                      <span>Safety Guidance</span>
                    </div>
                  )}
                  {msg.role === 'aria' ? (
                    <CoachMessageBody text={msg.text} />
                  ) : (
                    <span>{msg.text}</span>
                  )}
                </div>

                {msg.role === 'aria' && (
                  <div className="mt-2 flex flex-wrap gap-2 pl-1">
                    {speechSynthSupported && (
                      <button
                        type="button"
                        onClick={() => speakMessage(msg.id, msg.text)}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold whitespace-nowrap shrink-0 transition ${
                          speakingMsgId === msg.id
                            ? 'border-[#D6B98C] bg-[#D6B98C]/15 text-[#EAD7B7]'
                            : 'border-white/10 bg-[#07080B] text-[#CBD5E1] hover:border-[#D6B98C]/50 hover:text-white'
                        }`}
                      >
                        {speakingMsgId === msg.id ? (
                          <>
                            <Square className="h-3 w-3 fill-current" />
                            <span>Stop Audio</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5 text-[#D6B98C]" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>
                    )}
                    {msg.id !== 'welcome' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('workouts')}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/10 bg-[#07080B] px-3 text-[11px] font-semibold text-[#CBD5E1] whitespace-nowrap shrink-0 hover:border-[#34D399]/50 hover:text-white"
                        >
                          <span>Open Workouts</span>
                          <ArrowUpRight className="h-3 w-3 text-[#34D399]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('nutrition')}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/10 bg-[#07080B] px-3 text-[11px] font-semibold text-[#CBD5E1] whitespace-nowrap shrink-0 hover:border-[#D6B98C]/50 hover:text-white"
                        >
                          <span>Open Nutrition</span>
                          <ArrowUpRight className="h-3 w-3 text-[#D6B98C]" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="motion-card-enter flex justify-start">
                <div className="inline-flex items-center gap-3 rounded-2xl border border-[#34D399]/30 bg-[#07080B] px-4 py-3 text-xs text-[#CBD5E1] shadow-[0_0_24px_-8px_rgba(16,185,129,0.35)]">
                  <CoachStateVisualizer state="thinking" />
                  <span>Aria is analyzing your recovery, training &amp; macro logs...</span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-4 py-3 text-xs text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
                <span>{errorMsg}</span>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          <div className="border-t border-white/[0.08] p-4">
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
              {suggestedPrompts.map(q => (
                <TactileButton
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => sendQuestion(q)}
                  className="min-h-[36px] shrink-0 rounded-xl border border-white/10 bg-[#07080B] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] whitespace-nowrap transition hover:border-[#D6B98C]/50 hover:text-white disabled:opacity-50"
                >
                  {q}
                </TactileButton>
              ))}
            </div>

            <form
              onSubmit={e => {
                e.preventDefault();
                sendQuestion(input);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                disabled={loading}
                placeholder="Ask Aria for workouts, swaps, recovery, or Indian meals..."
                className="min-h-[46px] flex-1 rounded-xl border border-white/10 bg-[#07080B] px-4 py-2.5 text-sm text-[#FAF8F5] placeholder-[#64748B] outline-none focus:border-[#D6B98C]"
              />
              {speechCtor && (
                <TactileButton
                  type="button"
                  onClick={toggleVoiceInput}
                  disabled={loading}
                  aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                  className={`flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl border transition ${
                    listening
                      ? 'border-[#34D399] bg-[#10B981]/20 text-[#34D399] shadow-[0_0_20px_-4px_rgba(16,185,129,0.6)]'
                      : 'border-white/10 bg-[#07080B] text-[#94A3B8] hover:border-[#D6B98C]/40 hover:text-white'
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </TactileButton>
              )}
              <TactileButton
                type="submit"
                disabled={loading}
                className="motion-btn-emerald-glow inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 py-2.5 text-sm font-bold text-[#050608] whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </TactileButton>
            </form>
          </div>
        </div>

        {/* Saved Coach Memory */}
        <form
          onSubmit={handleSaveMemories}
          className="phoenix-surface space-y-4 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6 lg:col-span-4"
        >
          <div>
            <p className="text-xs font-semibold text-[#D6B98C]">Coach Memory</p>
            <h3 className="mt-1 text-lg font-bold text-[#FAF8F5]">Saved Preferences</h3>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Injected into every Gemini coaching response automatically.
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">
                Preferred Session Duration (min)
              </label>
              <input
                type="number"
                min={10}
                max={120}
                value={durationDraft}
                onChange={e => setDurationDraft(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 font-mono-tabular text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">
                Preferred Training Style
              </label>
              <input
                type="text"
                value={styleDraft}
                onChange={e => setStyleDraft(e.target.value)}
                placeholder="e.g. compound lifting + circuits"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-[#94A3B8]">
                Aria Coaching Tone
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: 'tactical_direct', label: 'Tactical' },
                    { key: 'analytical_science', label: 'Analytical' },
                    { key: 'steady_supportive', label: 'Supportive' },
                  ] as const
                ).map(item => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setCoachTone(item.key);
                      onSaveMemory('preferred_coach_tone', item.key);
                    }}
                    className={`min-h-[38px] rounded-xl border px-2 text-xs font-semibold transition ${
                      coachTone === item.key
                        ? 'border-[#34D399] bg-[#10B981]/18 text-[#34D399]'
                        : 'border-white/10 bg-[#07080B] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#94A3B8]">
                Disliked Exercises (comma-separated)
              </label>
              <input
                type="text"
                value={dislikedDraft}
                onChange={e => setDislikedDraft(e.target.value)}
                placeholder="e.g. Burpees, Jump Squats"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-3 text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[44px] w-full rounded-xl border border-[#D6B98C]/45 bg-[#D6B98C]/12 py-2.5 text-sm font-semibold text-[#EAD7B7] transition hover:bg-[#D6B98C]/20"
          >
            {memorySaved ? 'Preferences Saved' : 'Update Coach Memory'}
          </button>

          <div className="divide-y divide-white/[0.06] border-t border-white/[0.08] pt-3 text-xs">
            {memories.map(m => (
              <div key={m.id} className="py-2.5">
                <span className="font-semibold text-[#D6B98C]">{m.memory_key}: </span>
                <span className="text-[#CBD5E1]">
                  {Array.isArray(m.memory_value)
                    ? m.memory_value.join(', ') || 'none'
                    : String(m.memory_value)}
                </span>
              </div>
            ))}
          </div>
        </form>
      </div>
    </div>
  );
};
