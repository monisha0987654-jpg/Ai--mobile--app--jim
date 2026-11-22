import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Timer,
  X,
} from 'lucide-react';
import type { Workout } from '@/types/database';
import { parseRestSeconds } from '@/lib/workout-utils';
import { getExerciseGuide } from '@/lib/exercise-library';
import type { ExerciseVideoAdminRecord } from '@/lib/exercise-database';
import { ExerciseDemoPlayer } from '@/components/ExerciseDemoPlayer';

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
  const [currentExIdx, setCurrentExIdx] = useState(0);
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

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSeconds(s => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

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

  const totalSetsCompleted = Object.values(completedSetMap).flat().filter(Boolean).length;
  const totalSetsPlanned = workout.exercises.reduce((acc, e) => acc + e.sets, 0);
  const overallProgressPct = Math.round(
    (totalSetsCompleted / Math.max(1, totalSetsPlanned)) * 100,
  );
  const restProgressPct = restTotal > 0 ? Math.round((restRemaining / restTotal) * 100) : 0;

  const ex = workout.exercises[currentExIdx];
  const nextEx = workout.exercises[currentExIdx + 1] ?? null;
  const guide = getExerciseGuide(ex.name);
  const sets = completedSetMap[currentExIdx] ?? [];
  const allCurrentDone = sets.length > 0 && sets.every(Boolean);

  const elapsedFormatted = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60,
  ).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 backdrop-blur-md sm:p-6">
      <div className="phoenix-surface animate-enter max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-5 sm:p-7">
        {/* Top Session Header & Live Workout Timer */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="min-w-0 flex-1">
            <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-xs font-semibold text-[#F43F8E]">
              <span>Session Timer {elapsedFormatted}</span>
              <span aria-hidden="true">·</span>
              <span>
                {totalSetsCompleted}/{totalSetsPlanned} sets ({overallProgressPct}%)
              </span>
            </div>
            <h2 className="mt-1 truncate text-xl font-bold text-[#FAF8F5]">{workout.name}</h2>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#E11D74] to-[#F43F8E] transition-all duration-300"
                style={{ width: `${overallProgressPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close session player"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#9CA3AF] transition hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Countdown Rest Timer */}
        {restActive && (
          <div className="mt-4 rounded-2xl border border-[#E11D74]/40 bg-[#E11D74]/10 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-[#FAF8F5]">
                <Timer className="h-4 w-4 text-[#F43F8E]" />
                <span>Rest Timer</span>
                <span className="font-mono-tabular text-lg font-bold text-[#F43F8E]">
                  {restRemaining}s
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRestActive(false);
                  setRestRemaining(0);
                }}
                className="min-h-[38px] rounded-xl bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-white/15"
              >
                Skip Rest
              </button>
            </div>
            <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#F43F8E] transition-all duration-500"
                style={{ width: `${restProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Exercise Selector Strip */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {workout.exercises.map((item, idx) => {
            const allDone = (completedSetMap[idx] ?? []).every(Boolean);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentExIdx(idx)}
                className={`min-h-[40px] shrink-0 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition ${
                  currentExIdx === idx
                    ? 'border-[#E11D74] bg-[#E11D74]/15 text-white'
                    : allDone
                    ? 'border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]'
                    : 'border-white/10 bg-[#16171D] text-[#9CA3AF] hover:text-white'
                }`}
              >
                {idx + 1}. {item.name}
              </button>
            );
          })}
        </div>

        {/* Focused Exercise Stage */}
        <div className="mt-3 space-y-5">
          <div className="rounded-2xl border border-white/[0.08] bg-[#16171D] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#FAF8F5]">{ex.name}</h3>
                <p className="font-mono-tabular mt-0.5 text-xs text-[#9CA3AF]">
                  {ex.sets} sets × {ex.reps} · Rest {ex.rest}
                  {ex.muscle_groups?.length ? ` · ${ex.muscle_groups.join(', ')}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => markExerciseComplete(currentExIdx, ex.rest)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition ${
                  allCurrentDone
                    ? 'border-[#34D399] bg-[#34D399] text-[#09090B]'
                    : 'border-[#E11D74]/50 bg-[#E11D74]/12 text-[#F43F8E] hover:bg-[#E11D74]/20'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{allCurrentDone ? 'Exercise Completed' : 'Mark Exercise Complete'}</span>
              </button>
            </div>

            {/* Dedicated AI Form & Biomechanics Player */}
            <div className="mt-4 rounded-xl border border-white/10 bg-[#09090B] p-3.5">
              <ExerciseDemoPlayer
                exerciseName={ex.name}
                adminRecord={videoAdminRecords[ex.name]}
                setsLabel={`${ex.sets} sets`}
                repsLabel={ex.reps}
                compact
              />
            </div>

            {/* Interactive Set Checklist */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {sets.map((done, setIdx) => (
                <button
                  key={setIdx}
                  type="button"
                  onClick={() => toggleSet(currentExIdx, setIdx, ex.rest)}
                  className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition active:scale-[0.98] ${
                    done
                      ? 'border-[#E11D74]/70 bg-[#E11D74]/20 text-white'
                      : 'border-white/10 bg-[#0E0F13] text-[#FAF8F5] hover:border-[#E11D74]/40'
                  }`}
                >
                  <CheckCircle2 className={`h-4 w-4 ${done ? 'text-[#F43F8E]' : 'text-[#6B7280]'}`} />
                  <span>Set {setIdx + 1}</span>
                </button>
              ))}
            </div>

            <div className="mt-5 grid gap-4 border-t border-white/[0.08] pt-4 text-xs sm:grid-cols-2">
              <div>
                <div className="flex items-center gap-1.5 font-semibold text-[#F87171]">
                  <AlertTriangle className="h-3.5 w-3.5" /> Form Checkpoints
                </div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#9CA3AF]">
                  {guide.mistakes.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="flex items-center gap-1.5 font-semibold text-[#F43F8E]">
                  <ShieldAlert className="h-3.5 w-3.5" /> Safety Cue
                </div>
                <p className="mt-1.5 text-[#9CA3AF]">{guide.safety}</p>
                {guide.beginnerModification && (
                  <p className="mt-1.5 text-[#34D399]">
                    Easier option: {guide.beginnerModification}
                  </p>
                )}
              </div>
            </div>
          </div>

          {nextEx && !showFinishModal && (
            <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#121318] px-4 py-3 text-xs">
              <span className="text-[#9CA3AF]">
                Up next: <strong className="text-[#FAF8F5]">{nextEx.name}</strong>
              </span>
              <span className="font-mono-tabular text-[#6B7280]">
                {nextEx.sets} sets × {nextEx.reps}
              </span>
            </div>
          )}

          {!showFinishModal ? (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentExIdx === 0}
                onClick={() => setCurrentExIdx(i => Math.max(0, i - 1))}
                className="min-h-[44px] rounded-xl border border-white/10 px-4 py-2 text-sm font-medium text-[#9CA3AF] whitespace-nowrap disabled:opacity-40 hover:text-white"
              >
                Previous Exercise
              </button>

              {currentExIdx < workout.exercises.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentExIdx(i => i + 1)}
                  className="min-h-[44px] rounded-xl bg-[#23242E] px-5 py-2 text-sm font-semibold text-[#FAF8F5] whitespace-nowrap hover:bg-[#2C2D39]"
                >
                  Next Exercise
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowFinishModal(true)}
                  className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2 text-sm font-semibold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/25"
                >
                  Complete Workout
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border border-[#E11D74]/30 bg-[#16171D] p-5">
              <h4 className="text-base font-bold text-[#FAF8F5]">Rate Session Intensity</h4>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {FEEDBACK_OPTIONS.map(opt => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFeedback(opt.key)}
                    className={`min-h-[56px] rounded-xl border p-3 text-left transition ${
                      feedback === opt.key
                        ? 'border-[#E11D74] bg-[#E11D74]/15 text-white'
                        : 'border-white/10 bg-[#0E0F13] text-[#9CA3AF]'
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
                className="w-full rounded-xl border border-white/10 bg-[#0E0F13] px-4 py-3 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#E11D74]"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowFinishModal(false)}
                  className="min-h-[44px] rounded-xl border border-white/10 px-4 py-2 text-sm text-[#9CA3AF] hover:text-white"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={finishWorkout}
                  className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2 text-sm font-semibold text-white"
                >
                  Save Workout Log
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
