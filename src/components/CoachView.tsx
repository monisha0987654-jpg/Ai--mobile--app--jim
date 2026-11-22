import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Crown,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
} from 'lucide-react';
import type {
  CoachMemory,
  NutritionLog,
  Profile,
  RecoveryCheckin,
  WorkoutLog,
} from '@/types/database';
import { isSafetyConcern } from '@/lib/aria-coach';
import { computeRecoveryScore } from '@/lib/workout-utils';
import { completedMacros } from '@/lib/nutrition-data';
import { FREE_TIER_LIMITS } from '@/lib/storage';
import ariaTrainerImg from '@/assets/images/phoenix_coach_aria_1795371734061.jpg';
import { MediaFrame } from '@/components/MediaFrame';
import type { TabKey } from '@/App';

interface CoachViewProps {
  profile: Profile;
  latestRecovery: RecoveryCheckin | null;
  recentLogs: WorkoutLog[];
  nutritionLog: NutritionLog;
  todaysWorkoutName: string | null;
  memories: CoachMemory[];
  messagesUsedToday: number;
  isProUnlocked: boolean;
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
  'Create my workout plan',
  'What should I eat today?',
  'Help me build muscle',
  'Help me lose weight',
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
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F43F8E]" />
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
  todaysWorkoutName,
  memories,
  messagesUsedToday,
  isProUnlocked,
  onIncrementMessageCount,
  onOpenPaywall,
  onSaveMemory,
  onNavigateTab,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'aria',
      text: `Welcome back, ${profile.name?.split(' ')[0] ?? 'Athlete'}. I’m Aria, your personal AI trainer and nutrition advisor. I’ve synced your ${profile.goal.replace('_', ' ')} goal, ${profile.dietary_preference.replace('_', ' ')} preference, and ${profile.training_location} schedule.\n\nAsk for workout programming, movement swaps, recovery strategies, or personalized Indian & daily meals.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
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
  const [memorySaved, setMemorySaved] = useState(false);

  const speechCtor =
    typeof window !== 'undefined'
      ? (window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionLike;
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }).SpeechRecognition ||
        (window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }).webkitSpeechRecognition
      : undefined;

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const recoveryScore = latestRecovery
    ? latestRecovery.recovery_score || computeRecoveryScore(latestRecovery)
    : null;
  const consumed = completedMacros(nutritionLog.meals);
  const freeRemaining = Math.max(0, FREE_TIER_LIMITS.maxDailyCoachMessages - messagesUsedToday);

  const toggleVoiceInput = () => {
    if (!speechCtor) return;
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
    const userEntry: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const nextHistory = [...messages, userEntry];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const dislikedExercises =
        (memories.find(m => m.memory_key === 'disliked_exercises')?.memory_value as string[] | undefined) ?? [];
      const res = await fetch('/api/coach', {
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
          },
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || `Coach API request failed (${res.status}).`);
      }

      onIncrementMessageCount();
      setMessages(prev => [
        ...prev,
        {
          id: `a-${Date.now() + 1}`,
          role: 'aria',
          text: data.reply!,
          isSafety: safetyFlag,
        },
      ]);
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
    if (styleDraft.trim()) onSaveMemory('preferred_training_style', styleDraft.trim());
    const mins = Number(durationDraft);
    if (Number.isFinite(mins) && mins >= 10) onSaveMemory('preferred_duration', mins);
    setMemorySaved(true);
    window.setTimeout(() => setMemorySaved(false), 2500);
  };

  return (
    <div className="space-y-8">
      {/* AI Trainer Editorial Intro */}
      <section className="phoenix-aura-hero phoenix-surface overflow-hidden rounded-3xl">
        <div className="grid items-stretch md:grid-cols-12">
          <div className="relative h-64 md:col-span-4 md:h-full">
            <MediaFrame
              src={ariaTrainerImg}
              alt="Aria Personal Fitness Trainer"
              className="h-full w-full"
              imgClassName="object-cover object-top"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#121318] via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-[#121318]/40"
            />
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-8">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#F43F8E]">
                  Personal AI Trainer · Context-Aware Guidance
                </p>
                {!isProUnlocked ? (
                  <button
                    type="button"
                    onClick={() => onOpenPaywall('Upgrade to Pro for unlimited AI Gym Coach chat.')}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E11D74]/40 bg-[#E11D74]/10 px-3 text-xs font-semibold text-[#FAF8F5] hover:bg-[#E11D74]/20"
                  >
                    <Crown className="h-3.5 w-3.5 text-[#F43F8E]" />
                    <span className="font-mono-tabular">{freeRemaining}/3 free left today</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F43F8E]">
                    <Crown className="h-3.5 w-3.5" /> Pro Unlimited Active
                  </span>
                )}
              </div>
              <h1 className="phoenix-metallic-text mt-2 text-3xl font-extrabold sm:text-4xl">
                Aria — AI Gym &amp; Nutrition Coach
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9CA3AF]">
                Live coaching calibrated to your {profile.goal.replace('_', ' ')} goal,{' '}
                {profile.dietary_preference.replace('_', ' ')} diet, {profile.training_location}{' '}
                equipment, and recovery score{recoveryScore !== null ? ` (${recoveryScore}%)` : ''}.
              </p>
            </div>

            <div className="font-mono-tabular mt-6 grid grid-cols-3 gap-4 border-t border-white/[0.08] pt-4 text-xs">
              <div>
                <div className="text-[#6B7280]">Goal</div>
                <div className="mt-0.5 font-sans font-semibold capitalize text-[#FAF8F5]">
                  {profile.goal.replace('_', ' ')}
                </div>
              </div>
              <div>
                <div className="text-[#6B7280]">Nutrition</div>
                <div className="mt-0.5 font-sans font-semibold capitalize text-[#F43F8E]">
                  {profile.dietary_preference.replace('_', ' ')}
                </div>
              </div>
              <div>
                <div className="text-[#6B7280]">Environment</div>
                <div className="mt-0.5 font-sans font-semibold capitalize text-[#34D399]">
                  {profile.training_location}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Conversational Coach & Memory Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="phoenix-surface flex h-[620px] flex-col rounded-2xl lg:col-span-8">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="relative h-9 w-9 shrink-0">
                <div
                  aria-hidden="true"
                  className="animate-coach-aura absolute -inset-1 rounded-full border border-[#E11D74]/45"
                />
                <MediaFrame
                  src={ariaTrainerImg}
                  alt="Aria"
                  className="relative h-9 w-9 rounded-full"
                  imgClassName="object-cover object-top"
                />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#FAF8F5]">Aria Personal Trainer</h2>
                <p className="text-xs text-[#9CA3AF]">
                  Workouts, alternatives, Indian nutrition &amp; recovery advice
                </p>
              </div>
            </div>
            {!isProUnlocked && (
              <span className="font-mono-tabular text-xs font-semibold text-[#F43F8E]">
                {messagesUsedToday}/{FREE_TIER_LIMITS.maxDailyCoachMessages} used
              </span>
            )}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map(msg => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-[#E11D74] to-[#BE185D] font-medium text-white shadow-md shadow-[#E11D74]/20'
                      : msg.isSafety
                      ? 'border border-[#F87171]/40 bg-[#F87171]/10 text-[#FAF8F5]'
                      : 'border border-white/[0.08] bg-[#0E0F13] text-[#D1D5DB]'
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

                {msg.role === 'aria' && msg.id !== 'welcome' && (
                  <div className="mt-2 flex flex-wrap gap-2 pl-1">
                    <button
                      type="button"
                      onClick={() => onNavigateTab('workouts')}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/10 bg-[#0E0F13] px-3 text-[11px] font-semibold text-[#D1D5DB] hover:border-[#E11D74]/50 hover:text-white"
                    >
                      <span>Open Workouts</span>
                      <ArrowUpRight className="h-3 w-3 text-[#F43F8E]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('nutrition')}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/10 bg-[#0E0F13] px-3 text-[11px] font-semibold text-[#D1D5DB] hover:border-[#E11D74]/50 hover:text-white"
                    >
                      <span>Open Nutrition</span>
                      <ArrowUpRight className="h-3 w-3 text-[#F43F8E]" />
                    </button>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-[#0E0F13] px-4 py-3 text-xs text-[#D1D5DB]">
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#F43F8E]" />
                    <span
                      className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#F43F8E]"
                      style={{ animationDelay: '120ms' }}
                    />
                    <span
                      className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#F43F8E]"
                      style={{ animationDelay: '240ms' }}
                    />
                  </span>
                  <span>Aria is crafting your guidance...</span>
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
              {SUGGESTED_QUESTIONS.map(q => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => sendQuestion(q)}
                  className="min-h-[36px] shrink-0 rounded-xl border border-white/10 bg-[#0E0F13] px-3 py-1.5 text-xs font-medium text-[#D1D5DB] whitespace-nowrap transition hover:border-[#E11D74]/50 hover:text-white disabled:opacity-50"
                >
                  {q}
                </button>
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
                className="min-h-[46px] flex-1 rounded-xl border border-white/10 bg-[#0E0F13] px-4 py-2.5 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#E11D74]"
              />
              {speechCtor && (
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  disabled={loading}
                  aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                  className={`flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl border transition ${
                    listening
                      ? 'border-[#E11D74] bg-[#E11D74]/20 text-[#F43F8E]'
                      : 'border-white/10 bg-[#0E0F13] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/20 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </div>

        {/* Saved Coach Memory */}
        <form
          onSubmit={handleSaveMemories}
          className="phoenix-surface space-y-4 rounded-2xl p-6 lg:col-span-4"
        >
          <div>
            <p className="text-xs font-semibold text-[#F43F8E]">Coach Memory</p>
            <h3 className="mt-1 text-lg font-bold text-[#FAF8F5]">Saved Preferences</h3>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Injected into every Gemini coaching response automatically.
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <div>
              <label className="mb-1 block text-xs text-[#9CA3AF]">
                Preferred Session Duration (min)
              </label>
              <input
                type="number"
                min={10}
                max={120}
                value={durationDraft}
                onChange={e => setDurationDraft(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 font-mono-tabular text-[#FAF8F5] outline-none focus:border-[#E11D74]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#9CA3AF]">
                Preferred Training Style
              </label>
              <input
                type="text"
                value={styleDraft}
                onChange={e => setStyleDraft(e.target.value)}
                placeholder="e.g. compound lifting + circuits"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 text-[#FAF8F5] outline-none focus:border-[#E11D74]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#9CA3AF]">
                Disliked Exercises (comma-separated)
              </label>
              <input
                type="text"
                value={dislikedDraft}
                onChange={e => setDislikedDraft(e.target.value)}
                placeholder="e.g. Burpees, Jump Squats"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3 text-[#FAF8F5] outline-none focus:border-[#E11D74]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[44px] w-full rounded-xl border border-[#E11D74]/50 bg-[#E11D74]/15 py-2.5 text-sm font-semibold text-[#F43F8E] transition hover:bg-[#E11D74]/25"
          >
            {memorySaved ? 'Preferences Saved' : 'Update Coach Memory'}
          </button>

          <div className="divide-y divide-white/[0.06] border-t border-white/[0.08] pt-3 text-xs">
            {memories.map(m => (
              <div key={m.id} className="py-2.5">
                <span className="font-semibold text-[#F43F8E]">{m.memory_key}: </span>
                <span className="text-[#D1D5DB]">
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
