import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Cpu,
  Dumbbell,
  Info,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  ShieldAlert,
  Video,
} from 'lucide-react';
import {
  EXERCISE_BY_NAME,
  resolveExerciseVideo,
  type ExerciseSpec,
  type ExerciseVideoAdminRecord,
} from '@/lib/exercise-database';
import { BREATHING_BY_CATEGORY } from '@/lib/exercise-library';
import { Exercise3DDemo } from '@/components/Exercise3DDemo';

interface ExerciseDemoPlayerProps {
  exerciseName: string;
  adminRecord?: ExerciseVideoAdminRecord;
  setsLabel?: string;
  repsLabel?: string;
  compact?: boolean;
  onReportBrokenVideo?: (exerciseName: string) => void;
}

export const ExerciseDemoPlayer: React.FC<ExerciseDemoPlayerProps> = ({
  exerciseName,
  adminRecord,
  setsLabel,
  repsLabel,
  compact = false,
  onReportBrokenVideo,
}) => {
  const spec: ExerciseSpec | undefined = EXERCISE_BY_NAME[exerciseName];
  const resolved = spec ? resolveExerciseVideo(spec, adminRecord) : null;

  const [mode, setMode] = useState<'video' | '3d'>(() =>
    resolved?.hasPlayableVideo ? 'video' : '3d',
  );
  const [videoLoadError, setVideoLoadError] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoLoop, setVideoLoop] = useState(true);
  const [videoSpeed, setVideoSpeed] = useState<number>(1);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setVideoLoadError(false);
    setVideoReady(false);
    setVideoPlaying(false);
    setMode(resolved?.hasPlayableVideo ? 'video' : '3d');
  }, [exerciseName, resolved?.hasPlayableVideo, resolved?.activeVideoUrl]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = videoSpeed;
      videoRef.current.loop = videoLoop;
    }
  }, [videoSpeed, videoLoop, mode]);

  if (!spec || !resolved) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#0E0F13] p-4 text-xs text-[#9CA3AF]">
        Biomechanical demonstration metadata unavailable for &ldquo;{exerciseName}&rdquo;.
      </div>
    );
  }

  const canPlayRecordedVideo = resolved.hasPlayableVideo && Boolean(resolved.activeVideoUrl) && !videoLoadError;
  const activeMode = canPlayRecordedVideo && mode === 'video' ? 'video' : '3d';

  const handleToggleVideoPlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {
        setVideoLoadError(true);
      });
    } else {
      el.pause();
    }
  };

  const handleReplayVideo = () => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    el.play().catch(() => {
      setVideoLoadError(true);
    });
  };

  return (
    <div className="space-y-4">
      {/* Honest Media Source Header + Video / 3D Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold ${
              resolved.badgeTone === 'existing' || resolved.badgeTone === 'custom'
                ? 'text-[#34D399]'
                : resolved.badgeTone === 'flagged'
                ? 'text-[#F87171]'
                : 'text-[#F43F8E]'
            }`}
          >
            {activeMode === 'video' ? (
              <Video className="h-3.5 w-3.5" />
            ) : (
              <Box className="h-3.5 w-3.5" />
            )}
            <span>
              {videoLoadError
                ? '3D Animated Fallback (Video Stream Failed / Rate-Limited)'
                : resolved.sourceLabel}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {canPlayRecordedVideo && (
            <button
              type="button"
              onClick={() => setMode('video')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                activeMode === 'video'
                  ? 'bg-[#E11D74] text-white'
                  : 'border border-white/10 bg-[#0E0F13] text-[#9CA3AF] hover:text-white'
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              <span>Real Video</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMode('3d')}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
              activeMode === '3d'
                ? 'bg-gradient-to-r from-[#E11D74] to-[#A855F7] text-white'
                : 'border border-white/10 bg-[#0E0F13] text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>3D Biomechanics</span>
          </button>
        </div>
      </div>

      {/* Main Viewport: Real Lazy Video OR Biomechanical 3D Animation */}
      {activeMode === 'video' && resolved.activeVideoUrl ? (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black">
            {!videoReady && (
              <div className="flex items-center gap-2 border-b border-white/[0.06] bg-[#0E0F13] px-4 py-2 text-[11px] text-[#9CA3AF]">
                <span>Lazy streaming metadata ready — press Play to load video stream</span>
              </div>
            )}
            <video
              ref={videoRef}
              key={resolved.activeVideoUrl}
              src={resolved.activeVideoUrl}
              poster={resolved.thumbnailUrl ?? undefined}
              preload="metadata"
              playsInline
              loop={videoLoop}
              muted
              onCanPlay={() => setVideoReady(true)}
              onPlay={() => setVideoPlaying(true)}
              onPause={() => setVideoPlaying(false)}
              onError={() => {
                setVideoLoadError(true);
                setMode('3d');
                onReportBrokenVideo?.(spec.name);
              }}
              className={`${compact ? 'max-h-56' : 'max-h-[380px]'} w-full bg-black object-contain`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0E0F13] px-3 py-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleVideoPlay}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-3.5 text-xs font-semibold text-white"
              >
                {videoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                <span>{videoPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={handleReplayVideo}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-white/10 px-2.5 text-xs font-semibold text-[#D1D5DB] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Replay</span>
              </button>
              <button
                type="button"
                onClick={() => setVideoLoop(l => !l)}
                className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                  videoLoop
                    ? 'border-[#E11D74]/50 bg-[#E11D74]/15 text-[#F43F8E]'
                    : 'border-white/10 text-[#9CA3AF]'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>Loop</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              <span className="mr-1 text-[11px] text-[#9CA3AF]">Speed:</span>
              {[0.5, 0.75, 1, 1.25].map(rate => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setVideoSpeed(rate)}
                  className={`min-h-[34px] rounded-lg px-2.5 font-mono-tabular text-[11px] font-semibold transition ${
                    videoSpeed === rate
                      ? 'bg-[#E11D74] text-white'
                      : 'border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {rate === 0.5 ? '0.5x Slow' : `${rate}x`}
                </button>
              ))}
            </div>
          </div>

          {resolved.attribution && (
            <p className="text-[11px] text-[#6B7280]">{resolved.attribution}</p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <Exercise3DDemo
            exercise={spec}
            heightClass={compact ? 'h-[280px] sm:h-[320px]' : 'h-[350px] sm:h-[410px]'}
          />
          <div className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-[#0E0F13] px-3 py-2 text-[11px] text-[#9CA3AF]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C0C6D4]" />
            <span>
              Showing real-time interactive 3D biomechanical simulation ({spec.recommendedViews.join(' · ')}, slow-motion 0.25x/0.5x, Male/Female physique models). Photorealistic AI video synthesis requires connecting a paid video model (`gemini-omni-1.2-flash`).
            </span>
          </div>
        </div>
      )}

      {/* Full Biomechanical Details Panel */}
      {!compact && (
        <div className="space-y-4 border-t border-white/[0.08] pt-4 text-xs">
          <div className="font-mono-tabular grid grid-cols-2 gap-3 rounded-xl border border-white/[0.08] bg-[#0E0F13] p-3.5 sm:grid-cols-4">
            <div>
              <div className="font-sans text-[11px] text-[#6B7280]">Primary Muscles</div>
              <div className="mt-0.5 font-sans font-semibold text-[#FAF8F5]">
                {spec.primaryMuscles.join(', ')}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-[#6B7280]">Secondary</div>
              <div className="mt-0.5 font-sans font-semibold text-[#D1D5DB]">
                {spec.secondaryMuscles.join(', ')}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-[#6B7280]">Equipment</div>
              <div className="mt-0.5 flex items-center gap-1 font-sans font-semibold text-[#F43F8E]">
                <Dumbbell className="h-3 w-3 shrink-0" />
                <span>{spec.requiredEquipment}</span>
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-[#6B7280]">Sets &amp; Reps</div>
              <div className="mt-0.5 font-semibold text-[#34D399]">
                {setsLabel && repsLabel ? `${setsLabel} × ${repsLabel}` : spec.prescription}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-white/[0.06] bg-[#0E0F13] p-4">
              <div className="font-semibold text-[#FAF8F5]">Starting Posture</div>
              <p className="leading-relaxed text-[#D1D5DB]">{spec.startingPosture}</p>
              <div className="pt-1 font-semibold text-[#FAF8F5]">Movement Sequence</div>
              <ol className="space-y-1 text-[#9CA3AF]">
                {spec.movementSequence.map((step, i) => (
                  <li key={i}>
                    <span className="font-mono-tabular mr-1.5 font-bold text-[#F43F8E]">
                      {i + 1}.
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
              <div className="pt-1">
                <span className="font-semibold text-[#34D399]">Breathing: </span>
                <span className="text-[#D1D5DB]">{BREATHING_BY_CATEGORY[spec.category]}</span>
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-white/[0.06] bg-[#0E0F13] p-4">
              <div>
                <div className="flex items-center gap-1.5 font-semibold text-[#F87171]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Common Mistakes</span>
                </div>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-[#9CA3AF]">
                  {spec.mistakes.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="flex items-center gap-1.5 font-semibold text-[#F43F8E]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Safety Priority</span>
                </div>
                <p className="mt-1 leading-relaxed text-[#9CA3AF]">{spec.safety}</p>
              </div>

              {spec.beginnerModification && (
                <p className="text-[#34D399]">
                  <span className="font-semibold">Easier Option: </span>
                  {spec.beginnerModification}
                </p>
              )}
              {spec.equipmentFreeAlternative && (
                <p className="text-[#C0C6D4]">
                  <span className="font-semibold">No-Equipment Swap: </span>
                  {spec.equipmentFreeAlternative}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
