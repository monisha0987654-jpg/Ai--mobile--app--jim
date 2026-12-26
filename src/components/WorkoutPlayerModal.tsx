import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Timer,
  X,
} from 'lucide-react';
import type { Workout } from '@/types/database';
import { parseRestSeconds } from '@/lib/workout-utils';
import type { ExerciseVideoAdminRecord, LessonStageId } from '@/lib/exercise-database';
import { ExerciseDemoPlayer } from '@/components/ExerciseDemoPlayer';
import { ExerciseAlignmentCues } from '@/components/ExerciseAlignmentCues';
import {
  useVoiceCoach,
  type BreathingCueType,
  type VoiceCoachLanguage,
} from '@/lib/voice-coach';
import { VoiceCoachControl } from '@/components/VoiceCoachControl';
import { useMotionPreferences } from '@/lib/motion';
import {
  AnimatedNumber,
  CircularCountdownRing,
  TactileButton,
} from '@/components/MotionPrimitives';

interface WorkoutPlayerModalProps {
  workout: Workout;
  videoAdminRecords?: Record<string, ExerciseVideoAdminRecord>;
  onClose: () => void;
  onComplete: (
    workout: Workout,
    completedExercises: string[],
    feedback: string,
    notes: string,
  ) => void;
}

type GuidedTrainingStep = 'learn' | 'mistakes' | 'track';

const FEEDBACK_OPTIONS = [
  { key: 'easy', label: 'Too Easy', desc: 'Step up next time' },
  { key: 'good', label: 'Just Right', desc: 'Steady progression' },
  { key: 'hard', label: 'Challenging', desc: 'Solid effort' },
  { key: 'very_hard', label: 'Very Hard', desc: 'Ease off next time' },
];

export const WorkoutPlayerModal: React.FC<WorkoutPlayerModalProps> = ({
  workout,
  videoAdminRecords = {},
  onClose,
  onComplete,
}) => {
  const { canAnimate } = useMotionPreferences();
  const [currentExIdx, setCurrentExIdx] = useState(0);
  const [guidedStep, setGuidedStep] = useState<GuidedTrainingStep>('learn');
  const [lessonExpanded, setLessonExpanded] = useState(true);
  const [completedSetMap, setCompletedSetMap] = useState<Record<number, boolean[]>>(() => {
    const map: Record<number, boolean[]> = {};
    workout.exercises.forEach((ex, idx) => {
      map[idx] = Array.from({ length: ex.sets }, () => false);
    });
    return map;
  });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restTotal, setRestTotal] = useState(60);
  const [restRemaining, setRestRemaining] = useState(0);
  const [restActive, setRestActive] = useState(false);
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [feedback, setFeedback] = useState('good');
  const [workoutNotes, setWorkoutNotes] = useState('');
  const [closing, setClosing] = useState(false);
  const [activationStep, setActivationStep] = useState<3 | 2 | 1 | 'begin' | null>(() =>
    canAnimate ? 3 : null,
  );

  // Cinematic 3 · 2 · 1 · Begin session launch sequence (auto-skips under reduced motion)
  useEffect(() => {
    if (!canAnimate || activationStep === null) {
      if (activationStep !== null) setActivationStep(null);
      return;
    }
    const delays: Record<string, { next: 2 | 1 | 'begin' | null; ms: number }> = {
      '3': { next: 2, ms: 560 },
      '2': { next: 1, ms: 560 },
      '1': { next: 'begin', ms: 560 },
      begin: { next: null, ms: 520 },
    };
    const cfg = delays[String(activationStep)];
    if (!cfg) return;
    const t = window.setTimeout(() => setActivationStep(cfg.next), cfg.ms);
    return () => window.clearTimeout(t);
  }, [activationStep, canAnimate]);

  const requestClose = () => {
    setClosing(true);
    window.setTimeout(() => {
      onClose();
    }, 185);
  };

  const voiceCoach = useVoiceCoach();
  const voiceCoachRef = useRef(voiceCoach);
  voiceCoachRef.current = voiceCoach;
  const lastSpokenBreathRef = useRef<BreathingCueType | null>(null);
  const lastBreathAtRef = useRef<number>(0);
  const prevExIdxRef = useRef<number>(currentExIdx);
  const prevRestRef = useRef<number>(restRemaining);

  const stripRef = useRef<HTMLDivElement | null>(null);
  const setsRef = useRef<HTMLDivElement | null>(null);
  const activePillRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    return () => {
      voiceCoachRef.current.cancel();
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSeconds(s => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (activePillRef.current) {
      activePillRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [currentExIdx]);

  useEffect(() => {
    if (prevExIdxRef.current !== currentExIdx) {
      prevExIdxRef.current = currentExIdx;
      lastSpokenBreathRef.current = null;
      const currentName = workout.exercises[currentExIdx]?.name;
      if (voiceCoachRef.current.enabled && currentName) {
        voiceCoachRef.current.speakStart(currentName, true);
      }
    }
  }, [currentExIdx, workout.exercises]);

  useEffect(() => {
    if (!restActive || restRemaining <= 0) {
      if (restRemaining <= 0 && restActive) setRestActive(false);
      return;
    }
    const timer = window.setInterval(() => {
      setRestRemaining(prev => {
        if (prev <= 1) {
          setRestActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [restActive, restRemaining]);

  useEffect(() => {
    const prev = prevRestRef.current;
    prevRestRef.current = restRemaining;
    if (!voiceCoachRef.current.enabled) return;
    if (restActive && (restRemaining === 3 || restRemaining === 2 || restRemaining === 1) && prev !== restRemaining) {
      voiceCoachRef.current.speakCountdown(restRemaining, undefined, true);
    } else if (prev === 1 && restRemaining === 0) {
      const targetName = workout.exercises[currentExIdx + 1]?.name ?? workout.exercises[currentExIdx]?.name;
      voiceCoachRef.current.speakCountdown('next', targetName, true);
    }
  }, [restActive, restRemaining, currentExIdx, workout.exercises]);

  const startRestTimer = (restStr: string) => {
    const secs = parseRestSeconds(restStr);
    setRestTotal(secs);
    setRestRemaining(secs);
    setRestActive(true);
  };

  const toggleSet = (exIdx: number, setIdx: number, restStr: string) => {
    setCompletedSetMap(prev => {
      const nextArr = [...(prev[exIdx] ?? [])];
      const nextVal = !nextArr[setIdx];
      nextArr[setIdx] = nextVal;
      if (nextVal) {
        startRestTimer(restStr);
      }
      return { ...prev, [exIdx]: nextArr };
    });
  };

  const markExerciseComplete = (exIdx: number, restStr: string) => {
    const currentlyAllDone = (completedSetMap[exIdx] ?? []).every(Boolean);
    setCompletedSetMap(prev => ({
      ...prev,
      [exIdx]: (prev[exIdx] ?? []).map(() => !currentlyAllDone),
    }));
    if (!currentlyAllDone) {
      startRestTimer(restStr);
    }
  };

  const finishWorkout = () => {
    const completedNames = workout.exercises
      .filter((_, idx) => (completedSetMap[idx] ?? []).some(Boolean))
      .map(ex => ex.name);
    onComplete(
      workout,
      completedNames.length ? completedNames : workout.exercises.map(e => e.name),
      feedback,
      workoutNotes,
    );
  };

  const handleGuidedStepClick = (step: GuidedTrainingStep) => {
    setGuidedStep(step);
    if (step === 'learn' || step === 'mistakes') {
      setLessonExpanded(true);
    } else if (step === 'track') {
      setsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const scrollStrip = (dir: -1 | 1) => {
    stripRef.current?.scrollBy({ left: dir * 180, behavior: 'smooth' });
  };

  const totalSetsCompleted = Object.values(completedSetMap).flat().filter(Boolean).length;
  const totalSetsPlanned = workout.exercises.reduce((acc, e) => acc + e.sets, 0);
  const overallProgressPct = Math.round(
    (totalSetsCompleted / Math.max(1, totalSetsPlanned)) * 100,
  );
  const restProgressPct = restTotal > 0 ? Math.round((restRemaining / restTotal) * 100) : 0;

  const ex = workout.exercises[currentExIdx];
  const nextEx = workout.exercises[currentExIdx + 1] ?? null;
  const sets = completedSetMap[currentExIdx] ?? [];
  const setsDoneCount = sets.filter(Boolean).length;
  const allCurrentDone = sets.length > 0 && sets.every(Boolean);

  const elapsedFormatted = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60,
  ).padStart(2, '0')}`;

  const demoInitialStage: LessonStageId = guidedStep === 'mistakes' ? 'mistake' : 'start';

  return (
    <div
      className={`fixed inset-0 z-[70] flex items-end justify-center bg-black/90 p-0 backdrop-blur-md sm:items-center sm:p-5 ${
        closing ? 'motion-modal-backdrop-exit' : 'motion-modal-backdrop'
      }`}
    >
      <div
        className={`relative flex h-[96dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-[#34D399]/25 bg-[#121216] shadow-[0_0_40px_-14px_rgba(16,185,129,0.4)] sm:h-auto sm:max-h-[94dvh] sm:rounded-3xl ${
          closing ? 'motion-modal-panel-exit' : 'motion-modal-panel'
        }`}
      >
        {/* Cinematic Workout Activation Countdown Overlay */}
        {activationStep !== null && (
          <div
            data-testid="workout-activation-overlay"
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#07080B]/95 px-6 text-center backdrop-blur-md"
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(16,185,129,0.2),transparent_62%)]" />
            <p className="relative text-[11px] font-bold uppercase tracking-[0.22em] text-[#6EE7B7]">
              Session Activation
            </p>
            <h3 className="relative mt-1 max-w-md truncate text-lg font-extrabold text-[#F8FAFC] sm:text-xl">
              {workout.name}
            </h3>

            <div className="relative my-7 flex items-center justify-center">
              <CircularCountdownRing
                size={132}
                strokeWidth={5}
                accent={activationStep === 'begin' ? 'emerald' : 'champagne'}
                progressPct={
                  activationStep === 3
                    ? 100
                    : activationStep === 2
                    ? 66
                    : activationStep === 1
                    ? 33
                    : 100
                }
              >
                <span
                  key={String(activationStep)}
                  className={`motion-activation-digit font-mono-tabular font-black tracking-tight ${
                    activationStep === 'begin'
                      ? 'text-2xl uppercase text-[#6EE7B7]'
                      : 'text-5xl text-[#F8FAFC]'
                  }`}
                >
                  {activationStep === 'begin' ? 'Begin' : activationStep}
                </span>
              </CircularCountdownRing>
            </div>

            {ex && (
              <p className="relative text-xs text-[#94A3B8]">
                First up: <strong className="text-[#F8FAFC]">{ex.name}</strong> ·{' '}
                <span className="font-mono-tabular text-[#34D399]">
                  {ex.sets} × {ex.reps}
                </span>
              </p>
            )}

            <TactileButton
              type="button"
              onClick={() => setActivationStep(null)}
              className="relative mt-6 min-h-[42px] rounded-xl border border-[#34D399]/50 bg-[#10B981]/18 px-5 text-xs font-bold uppercase tracking-wider text-[#6EE7B7] hover:bg-[#10B981]/28"
            >
              Start Immediately
            </TactileButton>
          </div>
        )}
        {/* Compact Sticky Session Header */}
        <header className="shrink-0 border-b border-white/10 bg-[#121216] px-3.5 pb-2.5 pt-3 sm:px-6 sm:pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="font-mono-tabular flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#10B981]">
                <span>{elapsedFormatted}</span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span className="text-white/80">
                  <AnimatedNumber value={totalSetsCompleted} durationMs={320} />/{totalSetsPlanned} sets (<AnimatedNumber value={overallProgressPct} durationMs={320} />%)
                </span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span className="text-[#34D399]">
                  Exercise {currentExIdx + 1}/{workout.exercises.length}
                </span>
              </div>
              <h2 className="mt-0.5 truncate text-base font-bold text-white sm:text-lg">
                {workout.name}
              </h2>
            </div>

            <button
              type="button"
              onClick={requestClose}
              aria-label="Close session player"
              className="motion-btn-tactile flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#9CA3AF] transition hover:bg-white/5 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <VoiceCoachControl
              compact
              enabled={voiceCoach.enabled}
              language={voiceCoach.language}
              isEnglishFallback={voiceCoach.isEnglishFallback}
              speechSupported={voiceCoach.speechSupported}
              onToggle={next => {
                voiceCoach.setEnabled(next);
                if (next && ex) {
                  lastSpokenBreathRef.current = null;
                  lastBreathAtRef.current = Date.now();
                  voiceCoach.speakStart(ex.name, true);
                }
              }}
              onChangeLanguage={(nextLang: VoiceCoachLanguage) => {
                voiceCoach.setLanguage(nextLang);
              }}
            />

            {voiceCoach.enabled && (
              <button
                type="button"
                onClick={() => voiceCoach.speakFullCountdown(nextEx?.name ?? ex?.name, true)}
                className="min-h-[32px] shrink-0 whitespace-nowrap rounded-lg border border-[#10B981]/35 bg-[#10B981]/12 px-2.5 text-[11px] font-semibold text-[#34D399] transition hover:bg-[#10B981]/20"
              >
                3-2-1 Next Cue
              </button>
            )}
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full w-full rounded-full bg-gradient-to-r from-[#059669] via-[#10B981] to-[#6EE7B7] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{ transform: `translate3d(${overallProgressPct - 100}%, 0, 0)` }}
            />
          </div>

          {/* Horizontal Exercise Selector Strip with Scroll Controls */}
          <div className="mt-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollStrip(-1)}
              aria-label="Scroll exercises left"
              className="flex min-h-[34px] min-w-[30px] shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#13161E] text-[#9CA3AF] hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div
              ref={stripRef}
              className="flex flex-1 snap-x gap-1.5 overflow-x-auto scroll-smooth py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {workout.exercises.map((item, idx) => {
                const allDone = (completedSetMap[idx] ?? []).every(Boolean);
                const isActive = currentExIdx === idx;
                return (
                  <button
                    key={`${item.name}-${idx}`}
                    ref={isActive ? activePillRef : undefined}
                    type="button"
                    onClick={() => {
                      setCurrentExIdx(idx);
                      setShowFinishModal(false);
                    }}
                    className={`min-h-[34px] shrink-0 snap-center whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition ${
                      isActive
                        ? 'border-[#D6B98C] bg-[#D6B98C]/15 text-[#EAD7B7]'
                        : allDone
                        ? 'border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]'
                        : 'border-white/10 bg-[#13161E] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {idx + 1}. {item.name}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => scrollStrip(1)}
              aria-label="Scroll exercises right"
              className="flex min-h-[34px] min-w-[30px] shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#13161E] text-[#9CA3AF] hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Live Rest Timer Banner (Pinned Right Under Header When Active) */}
        {restActive && (
          <div className="motion-card-enter shrink-0 border-b border-[#D6B98C]/35 bg-[#D6B98C]/12 px-4 py-2.5 sm:px-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs font-semibold text-[#FAF8F5] sm:text-sm">
                <CircularCountdownRing
                  progressPct={restProgressPct}
                  size={44}
                  strokeWidth={3.5}
                  accent="champagne"
                >
                  <span className="font-mono-tabular text-xs font-bold text-[#EAD7B7]">
                    {restRemaining}
                  </span>
                </CircularCountdownRing>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#FAF8F5] sm:text-sm">
                    <Timer className="h-3.5 w-3.5 text-[#D6B98C]" />
                    <span>Recovery Rest</span>
                  </div>
                  <p className="font-mono-tabular text-[11px] text-[#EAD7B7]/85">
                    {restRemaining}s remaining of {restTotal}s
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {restRemaining > 5 && (
                  <TactileButton
                    type="button"
                    onClick={() => {
                      setRestTotal(5);
                      setRestRemaining(5);
                    }}
                    className="min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border border-white/15 bg-[#121216] px-2.5 text-xs font-semibold text-white/85 hover:border-[#10B981]/50"
                  >
                    5s Countdown
                  </TactileButton>
                )}
                <TactileButton
                  type="button"
                  onClick={() => {
                    setRestActive(false);
                    setRestRemaining(0);
                  }}
                  className="min-h-[34px] shrink-0 whitespace-nowrap rounded-lg bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20"
                >
                  Skip Rest
                </TactileButton>
              </div>
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full w-full rounded-full bg-[#D6B98C] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{ transform: `translate3d(${restProgressPct - 100}%, 0, 0)` }}
              />
            </div>
          </div>
        )}

        {/* Main Scrollable Lesson & Sets Area */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3.5 py-4 sm:px-6 sm:py-5">
          {!showFinishModal ? (
            <div key={currentExIdx} className="motion-screen-enter space-y-4">
              {/* Guided Training Sequence Navigator + Lesson Collapse Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Guided training sequence"
                  className="flex flex-wrap items-center gap-1"
                >
                  {(
                    [
                      { id: 'learn', label: '1. Learn Movement' },
                      { id: 'mistakes', label: '2. Mistakes' },
                      { id: 'track', label: '3. Track Sets' },
                    ] as const
                  ).map(step => (
                    <button
                      key={step.id}
                      type="button"
                      role="tab"
                      aria-selected={guidedStep === step.id}
                      onClick={() => handleGuidedStepClick(step.id)}
                      className={`min-h-[32px] whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                        guidedStep === step.id
                          ? 'border-[#34D399]/60 bg-[#34D399]/15 text-[#34D399]'
                          : 'border-white/10 bg-[#0D0F14] text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {step.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setLessonExpanded(v => !v)}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-[#121216] px-2.5 text-[11px] font-semibold text-white/85 hover:border-[#10B981]/50 hover:text-white"
                >
                  {lessonExpanded ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5 text-[#10B981]" />
                      <span>Minimize Lesson</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5 text-[#34D399]" />
                      <span>Show Lesson</span>
                    </>
                  )}
                </button>
              </div>

              {/* Clean Personal Training Lesson (Unnested, Direct) */}
              {lessonExpanded ? (
                <ExerciseDemoPlayer
                  exerciseName={ex.name}
                  adminRecord={videoAdminRecords[ex.name]}
                  setsLabel={`${ex.sets} sets`}
                  repsLabel={ex.reps}
                  restLabel={ex.rest}
                  initialStageId={demoInitialStage}
                  compact
                  hideVoiceCoachControl
                  suppressVoiceAutoSpeak
                  onBreathingCue={(cue, isDemoPlaying) => {
                    if (!voiceCoachRef.current.enabled || !isDemoPlaying || restActive) return;
                    const nowMs = Date.now();
                    if (
                      cue !== lastSpokenBreathRef.current &&
                      nowMs - lastBreathAtRef.current >= 1500
                    ) {
                      lastSpokenBreathRef.current = cue;
                      lastBreathAtRef.current = nowMs;
                      voiceCoachRef.current.speakBreathing(cue, true);
                    }
                  }}
                />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#121216] px-3.5 py-2.5">
                  <div>
                    <h3 className="text-base font-bold text-white">{ex.name}</h3>
                    <p className="font-mono-tabular text-xs text-white/70">
                      {ex.sets} sets × {ex.reps} · Rest {ex.rest}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLessonExpanded(true)}
                    className="min-h-[34px] rounded-lg border border-[#10B981]/40 bg-[#10B981]/15 px-3 text-xs font-semibold text-[#34D399]"
                  >
                    Open Form Guide
                  </button>
                </div>
              )}

              <ExerciseAlignmentCues
                exerciseName={ex.name}
                category={ex.category}
                variant="compact"
              />

              {/* Set Tracking & Rest Controls */}
              <section
                ref={setsRef}
                aria-label="Track exercise sets"
                className="space-y-2.5 border-t border-white/[0.08] pt-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#D6B98C]">
                      Track Working Sets
                    </span>
                    <span className="font-mono-tabular ml-2 text-xs text-[#9CA3AF]">
                      {setsDoneCount}/{sets.length} done · {ex.reps}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => startRestTimer(ex.rest)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/12 bg-[#0D0F14] px-2.5 text-[11px] font-semibold text-[#EAD7B7] hover:border-[#D6B98C]/50"
                  >
                    <Timer className="h-3.5 w-3.5 text-[#D6B98C]" />
                    <span>Start {ex.rest} Rest</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {sets.map((done, setIdx) => (
                    <TactileButton
                      key={setIdx}
                      type="button"
                      onClick={() => toggleSet(currentExIdx, setIdx, ex.rest)}
                      className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
                        done
                          ? 'border-[#34D399]/80 bg-[#34D399]/20 text-white shadow-[0_0_20px_-6px_rgba(16,185,129,0.55)]'
                          : 'border-white/10 bg-[#0D0F14] text-[#FAF8F5] hover:border-[#D6B98C]/40'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-4 w-4 transition-transform duration-200 ${
                          done ? 'scale-110 text-[#34D399]' : 'text-[#6B7280]'
                        }`}
                      />
                      <span>Set {setIdx + 1}</span>
                    </TactileButton>
                  ))}
                </div>
              </section>

              {nextEx && (
                <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0D0F14] px-3.5 py-2.5 text-xs">
                  <span className="truncate text-[#9CA3AF]">
                    Up next: <strong className="text-[#FAF8F5]">{nextEx.name}</strong>
                  </span>
                  <span className="font-mono-tabular shrink-0 text-[#6B7280]">
                    {nextEx.sets} × {nextEx.reps}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border border-[#D6B98C]/30 bg-[#0D0F14] p-4 sm:p-5">
              <div>
                <p className="text-xs font-semibold text-[#34D399]">Session Complete</p>
                <h4 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">Rate Session Intensity</h4>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {FEEDBACK_OPTIONS.map(opt => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFeedback(opt.key)}
                    className={`min-h-[56px] rounded-xl border p-3 text-left transition ${
                      feedback === opt.key
                        ? 'border-[#10B981] bg-[#10B981]/15 text-white'
                        : 'border-white/10 bg-[#07080B] text-[#9CA3AF]'
                    }`}
                  >
                    <div className="text-sm font-semibold">{opt.label}</div>
                    <div className="text-[11px] opacity-80">{opt.desc}</div>
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={workoutNotes}
                onChange={e => setWorkoutNotes(e.target.value)}
                placeholder="Optional session notes (e.g. felt strong on squats)..."
                className="w-full rounded-xl border border-white/10 bg-[#07080B] px-4 py-3 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#D6B98C]"
              />
            </div>
          )}
        </div>

        {/* Sticky Bottom Completion & Navigation Bar */}
        <footer className="shrink-0 border-t border-white/[0.08] bg-[#0A0C11] px-3.5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          {!showFinishModal ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={currentExIdx === 0}
                onClick={() => setCurrentExIdx(i => Math.max(0, i - 1))}
                className="min-h-[44px] rounded-xl border border-white/10 px-3.5 text-xs font-medium text-[#9CA3AF] whitespace-nowrap disabled:opacity-40 hover:text-white sm:text-sm"
              >
                Prev
              </button>

              <button
                type="button"
                onClick={() => markExerciseComplete(currentExIdx, ex.rest)}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition sm:flex-none sm:px-4 ${
                  allCurrentDone
                    ? 'border-[#34D399] bg-[#34D399] text-[#07080B]'
                    : 'border-[#34D399]/50 bg-[#34D399]/12 text-[#6EE7B7] hover:bg-[#34D399]/20'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{allCurrentDone ? 'Done' : 'Complete Exercise'}</span>
              </button>

              {currentExIdx < workout.exercises.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentExIdx(i => i + 1)}
                  className="min-h-[44px] rounded-xl bg-[#23242E] px-4 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap hover:bg-[#2C2D39] sm:text-sm"
                >
                  Next
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowFinishModal(true)}
                  className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-4 text-xs font-bold text-[#07080B] whitespace-nowrap shadow-lg shadow-[#10B981]/25 sm:text-sm"
                >
                  Finish Workout
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowFinishModal(false)}
                className="min-h-[44px] rounded-xl border border-white/10 px-4 text-sm text-[#9CA3AF] hover:text-white"
              >
                Back
              </button>
              <button
                type="button"
                onClick={finishWorkout}
                className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 text-sm font-bold text-[#07080B]"
              >
                Save Workout Log
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
};
