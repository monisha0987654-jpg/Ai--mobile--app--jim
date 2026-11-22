import React, { useMemo, useState } from 'react';
import {
  Box,
  CheckCircle2,
  Clock,
  Crown,
  Lock,
  Play,
  Search,
  ShieldCheck,
  Video,
  X,
  Zap,
} from 'lucide-react';
import type { Profile, Workout, WorkoutLog } from '@/types/database';
import { formatDuration, pickRescueWorkout, scoreWorkoutForProfile } from '@/lib/workout-utils';
import {
  ALL_LIBRARY_CATEGORIES,
  EXERCISE_DATABASE,
  resolveExerciseVideo,
  type ExerciseSpec,
  type ExerciseVideoAdminRecord,
} from '@/lib/exercise-database';
import strengthAthleteImg from '@/assets/images/workout_strength_athlete_1795366133725.jpg';
import phoenixStageImg from '@/assets/images/phoenix_workout_stage_1795371734309.jpg';
import dumbbellStudioImg from '@/assets/images/workout_dumbbell_studio_1795368704047.jpg';
import cardioRunnerImg from '@/assets/images/workout_cardio_runner_1795368704093.jpg';
import recoveryStudioImg from '@/assets/images/recovery_mobility_studio_1795366132880.jpg';
import { MediaFrame } from '@/components/MediaFrame';
import { DepthCard, DepthRing3D } from '@/components/Phoenix3D';
import { WorkoutPlayerModal } from '@/components/WorkoutPlayerModal';
import { ExerciseDemoPlayer } from '@/components/ExerciseDemoPlayer';
import { VideoAdminConsole } from '@/components/VideoAdminConsole';

interface WorkoutsViewProps {
  profile: Profile;
  workouts: Workout[];
  workoutLogs: WorkoutLog[];
  isProUnlocked: boolean;
  videoAdminRecords?: Record<string, ExerciseVideoAdminRecord>;
  onUpdateVideoAdminRecord?: (exerciseName: string, next: ExerciseVideoAdminRecord) => void;
  onOpenPaywall: (reason: string) => void;
  onLogWorkout: (
    workout: Workout,
    completedExercises: string[],
    feedback: string,
    notes: string,
  ) => void;
}

type PlanCategory =
  | 'all'
  | 'strength'
  | 'cardio'
  | 'beginner'
  | 'advanced'
  | 'rescue';

const PLAN_CATEGORIES: { key: PlanCategory; label: string }[] = [
  { key: 'all', label: 'All Programs' },
  { key: 'strength', label: 'Strength & Weights' },
  { key: 'cardio', label: 'Cardio & HIIT' },
  { key: 'beginner', label: 'Beginner' },
  { key: 'advanced', label: 'Intermediate & Pro' },
  { key: 'rescue', label: 'Rescue Express' },
];

function getWorkoutCoverImage(workout: Workout): string {
  switch (workout.type) {
    case 'hiit':
    case 'conditioning':
      return cardioRunnerImg;
    case 'hypertrophy':
      return dumbbellStudioImg;
    case 'mobility':
      return recoveryStudioImg;
    default:
      return strengthAthleteImg;
  }
}

export const WorkoutsView: React.FC<WorkoutsViewProps> = ({
  profile,
  workouts,
  workoutLogs,
  isProUnlocked,
  videoAdminRecords = {},
  onUpdateVideoAdminRecord,
  onOpenPaywall,
  onLogWorkout,
}) => {
  const [subTab, setSubTab] = useState<'plans' | 'library' | 'admin'>('plans');
  const [planFilter, setPlanFilter] = useState<PlanCategory>('all');
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [exerciseCat, setExerciseCat] = useState<string>('All');
  const [selectedExercise, setSelectedExercise] = useState<ExerciseSpec | null>(
    EXERCISE_DATABASE[0] ?? null,
  );
  const [detailWorkout, setDetailWorkout] = useState<Workout | null>(null);
  const [activeWorkout, setActiveWorkout] = useState<Workout | null>(null);
  const [showRescue, setShowRescue] = useState(false);
  const [rescueDuration, setRescueDuration] = useState(20);
  const [rescueNoEquip, setRescueNoEquip] = useState(true);
  const [rescueLowEnergy, setRescueLowEnergy] = useState(false);

  const rescueCandidate = showRescue
    ? pickRescueWorkout(workouts, rescueDuration, rescueNoEquip, rescueLowEnergy, profile)
    : null;

  const rankedWorkouts = useMemo(() => {
    return workouts
      .filter(w => {
        switch (planFilter) {
          case 'strength':
            return w.type === 'strength' || w.type === 'hypertrophy';
          case 'cardio':
            return w.type === 'hiit' || w.type === 'conditioning';
          case 'beginner':
            return w.difficulty === 'beginner';
          case 'advanced':
            return w.difficulty === 'intermediate' || w.difficulty === 'advanced';
          case 'rescue':
            return w.is_rescue;
          default:
            return true;
        }
      })
      .map(w => ({ workout: w, matchScore: scoreWorkoutForProfile(w, profile) }))
      .sort((a, b) => b.matchScore - a.matchScore);
  }, [workouts, planFilter, profile]);

  const filteredExercises = useMemo(() => {
    const term = exerciseSearch.trim().toLowerCase();
    return EXERCISE_DATABASE.filter(ex => {
      const catMatch =
        exerciseCat === 'All' ||
        ex.muscleTags.some(t => t.toLowerCase() === exerciseCat.toLowerCase()) ||
        ex.equipmentTags.some(t => t.toLowerCase() === exerciseCat.toLowerCase());
      const textMatch =
        !term ||
        ex.name.toLowerCase().includes(term) ||
        ex.primaryMuscles.join(' ').toLowerCase().includes(term) ||
        ex.requiredEquipment.toLowerCase().includes(term);
      return catMatch && textMatch;
    });
  }, [exerciseSearch, exerciseCat]);

  const handleOpenLibraryTab = () => {
    if (!isProUnlocked) {
      onOpenPaywall(
        `The full ${EXERCISE_DATABASE.length}-movement AI Exercise Video & 3D Library is part of Pro. Unlock Pro or enable Test Mode in Progress.`,
      );
      return;
    }
    setSubTab('library');
  };

  return (
    <div className="space-y-8">
      {/* Studio Editorial Hero */}
      <section className="phoenix-aura-hero phoenix-surface overflow-hidden rounded-3xl">
        <div className="grid items-stretch md:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
            <div>
              <p className="text-xs font-semibold text-[#F43F8E]">
                Personal Training Studio · {workouts.length} Programs · {EXERCISE_DATABASE.length} Movements
              </p>
              <h1 className="phoenix-metallic-text mt-2 text-3xl font-extrabold sm:text-4xl">
                Workouts &amp; Form Studio
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#9CA3AF]">
                Structured strength, weight training, cardio conditioning, and mobility programs with biomechanical 3D &amp; video demonstrations tailored for your {profile.goal.replace('_', ' ')} goal at {profile.training_location}.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSubTab('plans')}
                className={`min-h-[44px] rounded-xl px-5 py-2 text-sm font-semibold whitespace-nowrap transition ${
                  subTab === 'plans'
                    ? 'bg-gradient-to-r from-[#E11D74] to-[#BE185D] text-white shadow-lg shadow-[#E11D74]/20'
                    : 'border border-white/10 bg-[#0E0F13] text-[#9CA3AF] hover:text-white'
                }`}
              >
                Training Programs
              </button>
              <button
                type="button"
                onClick={handleOpenLibraryTab}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold whitespace-nowrap transition ${
                  subTab === 'library'
                    ? 'bg-gradient-to-r from-[#E11D74] to-[#BE185D] text-white shadow-lg shadow-[#E11D74]/20'
                    : 'border border-white/10 bg-[#0E0F13] text-[#9CA3AF] hover:text-white'
                }`}
              >
                {!isProUnlocked && <Lock className="h-3.5 w-3.5 text-[#F43F8E]" />}
                <span>Exercise Library ({EXERCISE_DATABASE.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('admin')}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold whitespace-nowrap transition ${
                  subTab === 'admin'
                    ? 'bg-gradient-to-r from-[#E11D74] to-[#A855F7] text-white shadow-lg shadow-[#E11D74]/20'
                    : 'border border-white/10 bg-[#0E0F13] text-[#D1D5DB] hover:border-[#A855F7]/50 hover:text-white'
                }`}
              >
                <ShieldCheck className="h-4 w-4 text-[#F43F8E]" />
                <span>Video Admin</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRescue(r => !r)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold whitespace-nowrap transition ${
                  showRescue
                    ? 'border-[#E11D74] bg-[#E11D74]/15 text-[#F43F8E]'
                    : 'border-white/10 bg-[#0E0F13] text-[#D1D5DB] hover:border-[#F43F8E]/50'
                }`}
              >
                <Zap className="h-4 w-4 text-[#F43F8E]" />
                <span>Rescue Mode</span>
              </button>
            </div>
          </div>

          <MediaFrame
            src={phoenixStageImg}
            alt="Minimalist obsidian stone and barbell stage setup"
            className="h-56 md:col-span-5 md:h-full"
          />
        </div>
      </section>

      {showRescue && (
        <section className="phoenix-surface animate-enter rounded-2xl border-[#E11D74]/35 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#F43F8E]">Rescue Mode</p>
              <h2 className="mt-1 text-xl font-bold text-[#FAF8F5]">
                Adapt today’s training to your time and energy
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowRescue(false)}
              aria-label="Close rescue mode"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-white/5 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-2 block text-xs font-medium text-[#9CA3AF]">Available Time</label>
              <div className="flex gap-2">
                {[10, 20, 30].map(mins => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setRescueDuration(mins)}
                    className={`min-h-[44px] flex-1 rounded-xl border font-mono-tabular text-sm font-semibold transition ${
                      rescueDuration === mins
                        ? 'border-[#E11D74] bg-[#E11D74]/15 text-[#F43F8E]'
                        : 'border-white/10 bg-[#0E0F13] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setRescueNoEquip(prev => !prev)}
              className={`min-h-[68px] rounded-xl border px-4 py-3 text-left transition ${
                rescueNoEquip
                  ? 'border-[#E11D74] bg-[#E11D74]/12 text-white'
                  : 'border-white/10 bg-[#0E0F13] text-[#9CA3AF]'
              }`}
            >
              <div className="text-sm font-semibold">No Equipment</div>
              <div className="mt-0.5 text-xs text-[#9CA3AF]">
                {rescueNoEquip ? 'Bodyweight only' : 'Allow home gear'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRescueLowEnergy(prev => !prev)}
              className={`min-h-[68px] rounded-xl border px-4 py-3 text-left transition ${
                rescueLowEnergy
                  ? 'border-[#E11D74] bg-[#E11D74]/12 text-white'
                  : 'border-white/10 bg-[#0E0F13] text-[#9CA3AF]'
              }`}
            >
              <div className="text-sm font-semibold">Low Energy</div>
              <div className="mt-0.5 text-xs text-[#9CA3AF]">
                {rescueLowEnergy ? 'Gentle mobility focus' : 'Standard conditioning'}
              </div>
            </button>
          </div>

          {rescueCandidate && (
            <div className="mt-5 flex flex-col items-start justify-between gap-4 border-t border-white/[0.08] pt-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-medium text-[#F43F8E]">Recommended Rescue Session</p>
                <h3 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">{rescueCandidate.name}</h3>
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  {rescueCandidate.duration_min} min · {rescueCandidate.exercises.length} exercises ·{' '}
                  <span className="capitalize">{rescueCandidate.difficulty}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRescue(false);
                  setActiveWorkout(rescueCandidate);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Rescue Session</span>
              </button>
            </div>
          )}
        </section>
      )}

      {subTab === 'plans' && (
        <section className="space-y-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#FAF8F5]">Personalized Programs</h2>
              {!isProUnlocked ? (
                <p className="mt-0.5 text-xs text-[#F43F8E]">
                  Free Tier: Workout of the Day unlocked · Upgrade to Pro for full weekly programs
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  Tap any program card to inspect sets, muscles &amp; equipment before starting
                </p>
              )}
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {PLAN_CATEGORIES.map(f => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setPlanFilter(f.key)}
                  className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition ${
                    planFilter === f.key
                      ? 'bg-gradient-to-r from-[#E11D74] to-[#BE185D] text-white'
                      : 'border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {rankedWorkouts.map(({ workout, matchScore }, index) => {
              const isLocked = !isProUnlocked && index > 0;
              const coverImg = getWorkoutCoverImage(workout);
              const musclePreview = Array.from(
                new Set(workout.exercises.flatMap(e => e.muscle_groups ?? [])),
              )
                .slice(0, 3)
                .join(' · ');

              return (
                <DepthCard
                  key={workout.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isLocked) {
                        onOpenPaywall(
                          'Free Tier includes 1 basic daily workout. Unlock Pro for full weekly custom workout plans.',
                        );
                      } else {
                        setDetailWorkout(workout);
                      }
                    }}
                    className="text-left"
                  >
                    <div className="relative h-48 w-full">
                      <MediaFrame
                        src={coverImg}
                        alt={workout.name}
                        className="h-full w-full"
                        imgClassName="transition duration-500 group-hover:scale-[1.03]"
                        scrim
                      />
                      <div className="absolute bottom-3 left-5 right-5 z-10 flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold capitalize text-[#F43F8E]">
                          {workout.type} · {workout.difficulty} · {workout.location}
                        </span>
                        <DepthRing3D
                          pct={matchScore}
                          size={44}
                          strokeWidth={4}
                          valueText={`${matchScore}%`}
                        />
                      </div>
                    </div>

                    <div className="p-5 pb-3">
                      <h3 className="text-lg font-bold text-[#FAF8F5]">{workout.name}</h3>
                      {workout.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">
                          {workout.description}
                        </p>
                      )}
                      <p className="font-mono-tabular mt-3 text-xs text-[#9CA3AF]">
                        {formatDuration(workout.duration_min)} · {workout.exercises.length} exercises
                        {musclePreview ? ` · ${musclePreview}` : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-3.5">
                    <span className="truncate text-xs text-[#6B7280]">
                      {workout.equipment.join(', ')}
                    </span>

                    <div className="flex shrink-0 items-center gap-2">
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => setDetailWorkout(workout)}
                          className="min-h-[40px] rounded-xl border border-white/10 px-3.5 text-xs font-semibold text-[#D1D5DB] whitespace-nowrap hover:text-white"
                        >
                          Details
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (isLocked) {
                            onOpenPaywall(
                              'Free Tier includes 1 basic daily workout. Unlock Pro for full weekly custom workout plans.',
                            );
                          } else {
                            setActiveWorkout(workout);
                          }
                        }}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition ${
                          isLocked
                            ? 'border border-[#E11D74]/40 bg-[#E11D74]/10 text-[#F43F8E] hover:bg-[#E11D74]/20'
                            : 'bg-gradient-to-r from-[#E11D74] to-[#BE185D] text-white hover:brightness-110'
                        }`}
                      >
                        {isLocked ? (
                          <>
                            <Crown className="h-3.5 w-3.5" />
                            <span>Unlock Pro</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Start</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </DepthCard>
              );
            })}
          </div>
        </section>
      )}

      {subTab === 'library' && (
        <section className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="relative">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#6B7280]" />
              <input
                type="text"
                value={exerciseSearch}
                onChange={e => setExerciseSearch(e.target.value)}
                placeholder={`Search ${EXERCISE_DATABASE.length} exercises, muscles, equipment...`}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#121318] py-2.5 pl-10 pr-4 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#E11D74]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ALL_LIBRARY_CATEGORIES.map(categoryLabel => (
                <button
                  key={categoryLabel}
                  type="button"
                  onClick={() => setExerciseCat(categoryLabel)}
                  className={`min-h-[34px] rounded-xl px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                    exerciseCat === categoryLabel
                      ? 'bg-gradient-to-r from-[#E11D74] to-[#BE185D] text-white'
                      : 'border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {categoryLabel}
                </button>
              ))}
            </div>

            <div className="max-h-[580px] divide-y divide-white/[0.06] overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#121318]">
              {filteredExercises.map(ex => {
                const resolved = resolveExerciseVideo(ex, videoAdminRecords[ex.name]);
                const selected = selectedExercise?.name === ex.name;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => setSelectedExercise(ex)}
                    className={`flex min-h-[64px] w-full items-center justify-between gap-2 px-4 py-3 text-left transition ${
                      selected ? 'bg-[#E11D74]/12 text-white' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#FAF8F5]">{ex.name}</div>
                      <div className="truncate text-xs text-[#6B7280]">
                        {ex.primaryMuscles.join(' · ')} · {ex.requiredEquipment} · {ex.difficulty}
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/10 bg-[#0E0F13] px-2 py-1 text-[10px] font-semibold text-[#D1D5DB]">
                      {resolved.hasPlayableVideo ? (
                        <>
                          <Video className="h-3 w-3 text-[#34D399]" />
                          <span>Video</span>
                        </>
                      ) : (
                        <>
                          <Box className="h-3 w-3 text-[#F43F8E]" />
                          <span>3D Demo</span>
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
              {filteredExercises.length === 0 && (
                <div className="p-6 text-center text-xs text-[#9CA3AF]">
                  No exercises matched &ldquo;{exerciseSearch}&rdquo; in {exerciseCat}.
                </div>
              )}
            </div>
          </div>

          {selectedExercise && (
            <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121318] p-5 sm:p-6 lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#F43F8E]">
                    {selectedExercise.muscleTags.join(' · ')} · {selectedExercise.difficulty}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-[#FAF8F5]">
                    {selectedExercise.name}
                  </h2>
                </div>
                <span className="font-mono-tabular rounded-lg border border-white/10 bg-[#0E0F13] px-3 py-1.5 text-xs font-semibold text-[#D1D5DB]">
                  {selectedExercise.prescription}
                </span>
              </div>

              <ExerciseDemoPlayer
                exerciseName={selectedExercise.name}
                adminRecord={videoAdminRecords[selectedExercise.name]}
                onReportBrokenVideo={name => {
                  const prev = videoAdminRecords[name] ?? {};
                  onUpdateVideoAdminRecord?.(name, {
                    ...prev,
                    linkCheckStatus: 'error',
                    status: 'broken',
                    updatedAt: new Date().toISOString(),
                  });
                }}
              />

              <div className="mt-6 border-t border-white/[0.08] pt-5">
                <button
                  type="button"
                  onClick={() => {
                    const matchingWorkout =
                      workouts.find(w =>
                        w.exercises.some(e => e.name === selectedExercise.name),
                      ) ?? workouts[0];
                    if (matchingWorkout) setActiveWorkout(matchingWorkout);
                  }}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#E11D74]/20"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Train in Guided Session</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {subTab === 'admin' && (
        <VideoAdminConsole
          records={videoAdminRecords}
          onUpdateRecord={(name, next) => onUpdateVideoAdminRecord?.(name, next)}
        />
      )}

      {/* Training History */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#121318] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#F43F8E]">Training History</p>
            <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">Completed Sessions</h2>
          </div>
          <span className="font-mono-tabular text-xs text-[#9CA3AF]">
            {workoutLogs.length} session{workoutLogs.length === 1 ? '' : 's'} recorded
          </span>
        </div>

        {workoutLogs.length > 0 ? (
          <div className="mt-4 divide-y divide-white/[0.06]">
            {workoutLogs.slice(0, 6).map(log => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-semibold text-[#FAF8F5]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
                    <span className="truncate">{log.workout_name ?? 'Workout Session'}</span>
                  </div>
                  <div className="font-mono-tabular mt-1 pl-6 text-[#6B7280]">
                    {new Date(log.completed_at).toLocaleDateString()} · {log.duration_min ?? 30} min ·{' '}
                    {log.completion_pct ?? 100}% completed
                  </div>
                </div>
                <span className="font-semibold capitalize text-[#F43F8E]">
                  {log.difficulty_feedback?.replace('_', ' ') ?? 'Completed'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-xs text-[#9CA3AF]">
            No completed workouts recorded yet. Start any routine above to begin your training log.
          </p>
        )}
      </section>

      {/* Workout Detail Modal */}
      {detailWorkout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6">
          <div className="animate-enter max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-[#0E0F13]">
            <div className="relative h-60 w-full">
              <MediaFrame
                src={getWorkoutCoverImage(detailWorkout)}
                alt={detailWorkout.name}
                className="h-full w-full"
                scrim
              />
              <button
                type="button"
                onClick={() => setDetailWorkout(null)}
                aria-label="Close workout details"
                className="absolute right-4 top-4 z-20 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#09090B]/80 text-white backdrop-blur-md hover:bg-[#09090B]"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="absolute bottom-5 left-6 right-6 z-10">
                <p className="flex items-center gap-2 text-xs font-semibold capitalize text-[#F43F8E]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{formatDuration(detailWorkout.duration_min)}</span>
                  <span>·</span>
                  <span>{detailWorkout.difficulty}</span>
                  <span>·</span>
                  <span>{detailWorkout.location}</span>
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-[#FAF8F5]">
                  {detailWorkout.name}
                </h2>
              </div>
            </div>

            <div className="space-y-6 p-6">
              {detailWorkout.description && (
                <p className="text-sm leading-relaxed text-[#D1D5DB]">
                  {detailWorkout.description}
                </p>
              )}

              <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-[#16171D]">
                {detailWorkout.exercises.map((ex, i) => (
                  <div key={`${ex.name}-${i}`} className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div>
                      <div className="text-sm font-semibold text-[#FAF8F5]">
                        <span className="font-mono-tabular mr-2 text-xs text-[#F43F8E]">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        {ex.name}
                      </div>
                      <div className="mt-0.5 text-xs text-[#9CA3AF]">
                        {(ex.muscle_groups ?? []).join(', ') || ex.category}
                      </div>
                    </div>
                    <div className="font-mono-tabular shrink-0 text-right text-xs text-[#D1D5DB]">
                      <div>
                        {ex.sets} sets × {ex.reps}
                      </div>
                      <div className="text-[#6B7280]">Rest {ex.rest}</div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  const chosen = detailWorkout;
                  setDetailWorkout(null);
                  setActiveWorkout(chosen);
                }}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#E11D74]/25 transition hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Exercise Session</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {activeWorkout && (
        <WorkoutPlayerModal
          workout={activeWorkout}
          videoAdminRecords={videoAdminRecords}
          onClose={() => setActiveWorkout(null)}
          onComplete={(workout, completedExercises, feedback, notes) => {
            onLogWorkout(workout, completedExercises, feedback, notes);
            setActiveWorkout(null);
          }}
        />
      )}
    </div>
  );
};
