import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Box,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Eye,
  Info,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  User,
  UserCheck,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  explainMuscleActivation,
  findExerciseSpec,
  getExerciseLessonProfile,
  MUSCLE_ZONE_LABELS,
  resolveExerciseVideo,
  type CameraAngleView,
  type ExerciseSpec,
  type ExerciseVideoAdminRecord,
  type LessonStageId,
} from '@/lib/exercise-database';
import { authenticatedFetch } from '@/lib/firebase';
import {
  type ExerciseMasteryEvaluation,
  type ExerciseStudySignal,
} from '@/lib/exercise-mastery';
import type { BuildLevel, TrainerGender, VisualStyleMode } from '@/lib/human-rig-studio';
import {
  Exercise3DDemo,
  type ExperienceLevel,
  type MovementPhaseLabel,
} from '@/components/Exercise3DDemo';
import {
  canBrowserPlayVideoUrl,
  useLiveVideoVerification,
} from '@/lib/video-verification';
import {
  mapPhaseMetaToBreathingCue,
  resolveSpeechVoice,
  useVoiceCoach,
  type BreathingCueType,
  type VoiceCoachLanguage,
} from '@/lib/voice-coach';
import { GPUProgressBar, StageTransitionVeil } from '@/components/MotionPrimitives';
import { VoiceCoachControl } from '@/components/VoiceCoachControl';
import { ExerciseAlignmentCues } from '@/components/ExerciseAlignmentCues';

interface ExerciseDemoPlayerProps {
  exerciseName: string;
  adminRecord?: ExerciseVideoAdminRecord;
  setsLabel?: string;
  repsLabel?: string;
  restLabel?: string;
  compact?: boolean;
  hideHeader?: boolean;
  hideVoiceCoachControl?: boolean;
  suppressVoiceAutoSpeak?: boolean;
  initialStageId?: LessonStageId;
  mastery?: ExerciseMasteryEvaluation;
  onBreathingCue?: (cue: BreathingCueType, isPlaying: boolean) => void;
  onStudySignal?: (exerciseName: string, signal: ExerciseStudySignal) => void;
  onReportBrokenVideo?: (
    exerciseName: string,
    reason?: 'error' | 'timeout' | 'unsupported_format',
  ) => void;
}

interface CachedVoiceClip {
  audioSrc: string;
  scriptText: string;
  voiceName: string;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25] as const;

const CAMERA_VIEWS: Array<{ id: CameraAngleView; short: string }> = [
  { id: '3/4 Studio View', short: '3/4 View' },
  { id: 'Front View', short: 'Front View' },
  { id: 'Side View', short: 'Side Form' },
  { id: 'Rear View', short: 'Rear' },
];

const CYCLE_CAMERA_VIEWS: CameraAngleView[] = ['3/4 Studio View', 'Front View', 'Side View'];

const BUILD_OPTIONS: Array<{ id: BuildLevel; label: string }> = [
  { id: 'lean', label: 'Lean' },
  { id: 'athletic', label: 'Athletic' },
  { id: 'strength', label: 'Strength' },
];

/** Clean exercise-specific posture stage schematic for the 4-stage interactive breakdown. */
const StagePostureSchematic: React.FC<{
  stageId: LessonStageId;
  category: ExerciseSpec['category'];
  pattern: ExerciseSpec['animationPattern'];
}> = ({ stageId, category, pattern }) => {
  const isMistake = stageId === 'mistake';
  const stroke = isMistake ? '#FBBF24' : stageId === 'finish' ? '#34D399' : '#FFFFFF';
  const accent = isMistake ? '#F59E0B' : '#10B981';
  const isFloor =
    category === 'core' ||
    category === 'mobility' ||
    pattern.startsWith('pushup') ||
    pattern === 'glute_bridge' ||
    pattern === 'band_glute_bridge' ||
    pattern === 'bench_press';

  return (
    <svg
      viewBox="0 0 64 56"
      aria-hidden="true"
      className="h-12 w-14 shrink-0 rounded-lg border border-white/10 bg-[#09090b] p-1"
      fill="none"
    >
      {/* Floor/Reference Line */}
      <line x1="6" y1="48" x2="58" y2="48" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" strokeLinecap="round" />

      {isFloor ? (
        stageId === 'start' ? (
          <>
            <circle cx="17" cy="24" r="3.5" stroke={stroke} strokeWidth="2" />
            <path d="M20 26 L44 36 L52 46" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M22 27 L20 46" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          </>
        ) : stageId === 'movement' ? (
          <>
            <circle cx="17" cy="31" r="3.5" stroke={stroke} strokeWidth="2" />
            <path d="M20 33 L44 39 L52 46" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M22 34 L19 46" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
            <path d="M32 18 L32 28 M29 25 L32 28 L35 25" stroke={accent} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : stageId === 'finish' ? (
          <>
            <circle cx="17" cy="21" r="3.5" stroke={accent} strokeWidth="2" />
            <path d="M20 23 L44 34 L52 46" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M22 24 L20 46" stroke={accent} strokeWidth="2" strokeLinecap="round" />
            <path d="M32 27 L32 16 M29 19 L32 16 L35 19" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : (
          <>
            <circle cx="17" cy="25" r="3.5" stroke={stroke} strokeWidth="2" />
            <path d="M20 27 Q34 44 46 37 L52 46" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M22 28 L20 46" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
            <path d="M31 21 L37 27 M37 21 L31 27" stroke="#F87171" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )
      ) : stageId === 'start' ? (
        <>
          <circle cx="32" cy="11" r="3.8" stroke={stroke} strokeWidth="2" />
          <path d="M32 15 L32 31 L27 46 M32 31 L37 46" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M24 20 L40 20" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        </>
      ) : stageId === 'movement' ? (
        <>
          <circle cx="30" cy="18" r="3.8" stroke={stroke} strokeWidth="2" />
          <path d="M30 22 L26 34 L34 39 L28 46 M26 34 L22 46" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M47 18 L47 31 M44 28 L47 31 L50 28" stroke={accent} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : stageId === 'finish' ? (
        <>
          <circle cx="32" cy="10" r="3.8" stroke={accent} strokeWidth="2" />
          <path d="M32 14 L32 30 L27 46 M32 30 L37 46" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21 15 L32 19 L43 15" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M47 28 L47 15 M44 18 L47 15 L50 18" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="24" cy="17" r="3.8" stroke={stroke} strokeWidth="2" />
          <path d="M25 21 Q32 27 29 35 L39 40 L34 46" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M44 16 L50 22 M50 16 L44 22" stroke="#F87171" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};

export const ExerciseDemoPlayer: React.FC<ExerciseDemoPlayerProps> = ({
  exerciseName,
  adminRecord,
  setsLabel,
  repsLabel,
  restLabel,
  compact = false,
  hideHeader = false,
  hideVoiceCoachControl = false,
  suppressVoiceAutoSpeak = false,
  initialStageId = 'start',
  mastery,
  onBreathingCue,
  onStudySignal,
  onReportBrokenVideo,
}) => {
  const spec: ExerciseSpec | undefined = findExerciseSpec(exerciseName);
  const { liveClipStatuses } = useLiveVideoVerification();
  const voiceCoach = useVoiceCoach();
  const voiceCoachRef = useRef(voiceCoach);
  voiceCoachRef.current = voiceCoach;
  const suppressVoiceAutoSpeakRef = useRef(suppressVoiceAutoSpeak);
  suppressVoiceAutoSpeakRef.current = suppressVoiceAutoSpeak;
  const lastSpokenCueRef = useRef<BreathingCueType | null>(null);
  const lastCueSpokenAtRef = useRef<number>(0);
  const prevExForVoiceRef = useRef<string>(exerciseName);

  // Instructor / Trainer Gender (persisted cleanly across sessions)
  const [trainerGender, setTrainerGender] = useState<TrainerGender>(() => {
    try {
      const saved = window.localStorage.getItem('transform_trainer_gender');
      return saved === 'female' ? 'female' : 'male';
    } catch {
      return 'male';
    }
  });
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);

  const resolved = spec
    ? resolveExerciseVideo(spec, adminRecord, trainerGender, selectedClipId, liveClipStatuses)
    : null;

  const lesson = useMemo(
    () => (spec ? getExerciseLessonProfile(spec) : null),
    [spec],
  );

  // Use real verified video as primary when available; automatically switch to 3D Guided Demonstration otherwise
  const [viewMode, setViewMode] = useState<'video' | '3d'>('video');
  const [selectedStageId, setSelectedStageId] = useState<LessonStageId>(initialStageId);
  const [controlsOpen, setControlsOpen] = useState(false);

  // Unified Playback State (shared by Real Video & 3D Anatomy)
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [replayTick, setReplayTick] = useState(0);
  const [resetCameraTick, setResetCameraTick] = useState(0);
  const [scrubPhaseSignal, setScrubPhaseSignal] = useState<{ phase01: number; seq: number } | null>(
    null,
  );

  // 3D Anatomy Appearance & Biomechanics State
  const [buildLevel, setBuildLevel] = useState<BuildLevel>('athletic');
  const [visualMode, setVisualMode] = useState<VisualStyleMode>('natural');
  const [showMuscleOverlay, setShowMuscleOverlay] = useState(true);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('advanced');
  const [mistakeMode, setMistakeMode] = useState(false);
  const [activeView, setActiveView] = useState<CameraAngleView>('3/4 Studio View');

  // Live 3D Phase State & 3D Renderer Status
  const [livePhase01, setLivePhase01] = useState(0);
  const [livePhaseLabel, setLivePhaseLabel] = useState<MovementPhaseLabel>('Starting Position');
  const [model3dError, setModel3dError] = useState<string | null>(null);

  // Recorded Video State
  const [clientVideoErrorReason, setClientVideoErrorReason] = useState<
    null | 'timeout' | 'unsupported_format' | 'error'
  >(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);

  // Fullscreen Cinema Portal State
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Voice Coaching State
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);
  const [voiceScript, setVoiceScript] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const viewportWrapperRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const voiceCacheRef = useRef<Map<string, CachedVoiceClip>>(new Map());
  const scrubSeqRef = useRef(0);

  const stopVoiceCoaching = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech synthesis cancel error
      }
    }
    setVoiceSpeaking(false);
  };

  useEffect(() => {
    setClientVideoErrorReason(null);
    setModel3dError(null);
    setVideoReady(false);
    setVideoPlaying(false);
    setVideoProgress(0);
    setVideoDuration(0);
    setSelectedClipId(null);
    setVoiceError(null);
    setVoiceScript(null);
    setMistakeMode(initialStageId === 'mistake');
    setSelectedStageId(initialStageId);
    setLivePhase01(0);
    setLivePhaseLabel('Starting Position');
    setActiveView(spec?.recommendedViews?.[0] ?? '3/4 Studio View');
    stopVoiceCoaching();
    setViewMode('video');
    setPlaying(true);
    lastSpokenCueRef.current = null;
    if (
      !suppressVoiceAutoSpeakRef.current &&
      voiceCoachRef.current.enabled &&
      prevExForVoiceRef.current !== exerciseName &&
      spec
    ) {
      voiceCoachRef.current.speakExerciseName(spec.name, true);
    }
    prevExForVoiceRef.current = exerciseName;
  }, [exerciseName, spec, initialStageId]);

  useEffect(() => {
    const onNativeFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onNativeFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onNativeFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  useEffect(() => {
    const cacheMap = voiceCacheRef.current;
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore browser speech synthesis cancel error
        }
      }
      for (const item of cacheMap.values()) {
        if (item.audioSrc.startsWith('blob:')) {
          URL.revokeObjectURL(item.audioSrc);
        }
      }
      cacheMap.clear();
    };
  }, []);

  const formatSupported = useMemo(
    () => canBrowserPlayVideoUrl(resolved?.activeVideoUrl),
    [resolved?.activeVideoUrl],
  );

  const canPlayRecordedVideo = Boolean(
    resolved &&
      resolved.hasPlayableVideo &&
      resolved.activeVideoUrl &&
      !clientVideoErrorReason &&
      formatSupported,
  );
  // Transparent Fallback: whenever real footage is unavailable/unverified, render the 3D Guided Demonstration
  const activeMode: 'video' | '3d' = viewMode === 'video' && canPlayRecordedVideo ? 'video' : '3d';

  useEffect(() => {
    if (!spec || !resolved?.hasPlayableVideo || !resolved.activeVideoUrl) return;
    if (!formatSupported && clientVideoErrorReason !== 'unsupported_format') {
      setClientVideoErrorReason('unsupported_format');
      setVideoPlaying(false);
      setViewMode('3d');
      setPlaying(true);
      onReportBrokenVideo?.(spec.name, 'unsupported_format');
    }
  }, [spec, resolved?.hasPlayableVideo, resolved?.activeVideoUrl, formatSupported, clientVideoErrorReason, onReportBrokenVideo]);

  useEffect(() => {
    if (
      activeMode !== 'video' ||
      !resolved?.activeVideoUrl ||
      videoReady ||
      clientVideoErrorReason ||
      !spec
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      setClientVideoErrorReason('timeout');
      setVideoPlaying(false);
      setViewMode('3d');
      setPlaying(true);
      onReportBrokenVideo?.(spec.name, 'timeout');
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [activeMode, resolved?.activeVideoUrl, videoReady, clientVideoErrorReason, spec, onReportBrokenVideo]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || activeMode !== 'video') return;
    el.playbackRate = speed;
    el.loop = loop;
  }, [speed, loop, activeMode, resolved?.activeVideoUrl]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || activeMode !== 'video') return;
    if (playing) {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Browser autoplay gate: keep paused gracefully until user taps Play
          setVideoPlaying(false);
        });
      }
    } else if (!el.paused) {
      el.pause();
    }
  }, [playing, activeMode, resolved?.activeVideoUrl]);

  if (!spec || !resolved || !lesson) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#0E0F13] p-4 text-xs text-[#9CA3AF]">
        Exercise lesson details unavailable for &ldquo;{exerciseName}&rdquo;.
      </div>
    );
  }

  const activeInstructor = activeMode === 'video' ? resolved.activeInstructor : null;
  const effectiveRest = restLabel || spec.restPeriod;
  const isPlaying = activeMode === 'video' ? videoPlaying : playing;
  const activeStage =
    lesson.stages.find(s => s.id === selectedStageId) ?? lesson.stages[0];

  const handleSelectTrainerGender = (gender: TrainerGender) => {
    stopVoiceCoaching();
    setTrainerGender(gender);
    try {
      window.localStorage.setItem('transform_trainer_gender', gender);
    } catch {
      // Ignore storage quota / privacy mode error
    }

    const match = resolved.instructorVideos.find(v => v.gender === gender);
    if (match) {
      setSelectedClipId(match.id);
      setClientVideoErrorReason(null);
      setVideoReady(false);
      setVideoProgress(0);
      setViewMode('video');
    } else {
      // Selected gender does not have a verified recorded video for this exercise;
      // never silently switch to the opposite gender trainer — use the matching 3D guided demonstration instead.
      setSelectedClipId(null);
      setClientVideoErrorReason(null);
      setVideoReady(false);
      setVideoPlaying(false);
      setViewMode('3d');
      setPlaying(true);
    }
  };

  const handleToggleFullscreen = async () => {
    if (isFullscreen) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Safe fallback
        }
      }
      setIsFullscreen(false);
      return;
    }

    setIsFullscreen(true);
    const el = viewportWrapperRef.current;
    if (el && el.requestFullscreen) {
      try {
        await el.requestFullscreen();
      } catch {
        // React portal fullscreen stays active cleanly
      }
    }
  };

  const handleTogglePlay = () => {
    if (activeMode === 'video') {
      const el = videoRef.current;
      if (!el) return;
      if (el.paused) {
        el.play().catch(() => {
          setClientVideoErrorReason('error');
          setVideoPlaying(false);
          setViewMode('3d');
          setPlaying(true);
          onReportBrokenVideo?.(spec.name, 'error');
        });
      } else {
        el.pause();
      }
      return;
    }
    setPlaying(p => !p);
  };

  const handleReplay = () => {
    if (activeMode === 'video') {
      const el = videoRef.current;
      if (!el) return;
      el.currentTime = 0;
      setVideoProgress(0);
      el.play().catch(() => {
        setClientVideoErrorReason('error');
        setVideoPlaying(false);
        setViewMode('3d');
        setPlaying(true);
        onReportBrokenVideo?.(spec.name, 'error');
      });
      return;
    }
    setMistakeMode(false);
    setReplayTick(t => t + 1);
    setPlaying(true);
  };

  const handleScrub = (ratio: number) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    if (activeMode === 'video') {
      const el = videoRef.current;
      if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
      el.currentTime = clamped * el.duration;
      setVideoProgress(clamped);
      return;
    }
    setPlaying(false);
    setLivePhase01(clamped);
    scrubSeqRef.current += 1;
    setScrubPhaseSignal({ phase01: clamped, seq: scrubSeqRef.current });
  };

  const handleSelectStage = (stageId: LessonStageId, force3dPose = false) => {
    const targetStage = lesson.stages.find(s => s.id === stageId) ?? lesson.stages[0];
    setSelectedStageId(stageId);
    setMistakeMode(targetStage.mistakeMode);
    if (targetStage.mistakeMode) {
      onStudySignal?.(spec.name, 'mistake_preview');
    } else {
      onStudySignal?.(spec.name, 'cues');
    }

    if (activeMode === '3d' || force3dPose) {
      if (force3dPose) setViewMode('3d');
      setPlaying(false);
      setLivePhase01(targetStage.phase01);
      scrubSeqRef.current += 1;
      setScrubPhaseSignal({ phase01: targetStage.phase01, seq: scrubSeqRef.current });
    }
  };

  const handleSpeedSelect = (nextRate: number) => {
    setSpeed(nextRate);
    if (nextRate <= 0.75) {
      onStudySignal?.(spec.name, 'slow_mo');
    }
  };

  const handleToggleVoiceCoach = async () => {
    if (voiceSpeaking) {
      stopVoiceCoaching();
      return;
    }
    if (voiceLoading) return;

    setVoiceError(null);
    const cacheKey = `${spec.name}__${trainerGender}`;
    const cached = voiceCacheRef.current.get(cacheKey);

    const playAudioClip = (clip: CachedVoiceClip) => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(clip.audioSrc);
      audioRef.current = audio;
      setVoiceScript(clip.scriptText);
      audio.onended = () => setVoiceSpeaking(false);
      audio.onerror = () => {
        setVoiceSpeaking(false);
        setVoiceError('Audio playback could not start in this browser.');
      };
      audio
        .play()
        .then(() => setVoiceSpeaking(true))
        .catch(() => {
          setVoiceSpeaking(false);
          setVoiceError('Audio autoplay blocked. Tap Listen again.');
        });
    };

    if (cached) {
      playAudioClip(cached);
      return;
    }

    setVoiceLoading(true);
    onStudySignal?.(spec.name, 'voice_coach');
    try {
      const res = await authenticatedFetch('/api/videos/voice-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exerciseName: spec.name,
          trainerGender,
          setsLabel,
          repsLabel,
          restLabel: effectiveRest,
          startingPosture: spec.startingPosture,
          movementSequence: spec.movementSequence,
          breathingTechnique: spec.breathingTechnique,
          safeRangeOfMotion: spec.safeRangeOfMotion,
          mistakes: spec.mistakes,
        }),
      });
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        scriptText?: string;
        voiceName?: string;
        error?: string;
      };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Audio coaching unavailable right now.');
      }

      const bin = atob(data.audioBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const objectUrl = URL.createObjectURL(blob);
      const clip: CachedVoiceClip = {
        audioSrc: objectUrl,
        scriptText: data.scriptText || spec.movementSequence.join(' '),
        voiceName: data.voiceName || (trainerGender === 'female' ? 'Kore' : 'Fenrir'),
      };
      voiceCacheRef.current.set(cacheKey, clip);
      playAudioClip(clip);
    } catch {
      const localScript = [
        `${spec.name}.`,
        `Start: ${spec.startingPosture}`,
        `Move: ${spec.movementSequence.slice(0, 2).join(' ')}`,
        `Breathe: ${spec.breathingTechnique}`,
        spec.mistakes[0] ? `Avoid ${spec.mistakes[0].toLowerCase()}.` : '',
      ]
        .filter(Boolean)
        .join(' ');

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(localScript);
          const resolvedVoice = resolveSpeechVoice(voiceCoach.language);
          if (resolvedVoice.voice) {
            utterance.voice = resolvedVoice.voice;
            utterance.lang = resolvedVoice.voice.lang || resolvedVoice.effectiveLang;
          } else {
            utterance.lang = resolvedVoice.effectiveLang;
          }
          utterance.rate = speed <= 0.75 ? 0.92 : 1.0;
          utterance.onend = () => setVoiceSpeaking(false);
          utterance.onerror = () => setVoiceSpeaking(false);
          setVoiceScript(localScript);
          setVoiceError(null);
          setVoiceSpeaking(true);
          window.speechSynthesis.speak(utterance);
          return;
        } catch {
          // Fall through to written script display
        }
      }

      setVoiceScript(localScript);
      setVoiceError('Showing spoken lesson cues as text.');
    } finally {
      setVoiceLoading(false);
    }
  };

  const timelineProgress = activeMode === 'video' ? videoProgress : livePhase01;
  const activeViewShort =
    CAMERA_VIEWS.find(v => v.id === activeView)?.short ?? '3/4 View';

  const handleCycleCameraAngle = () => {
    const idx = CYCLE_CAMERA_VIEWS.indexOf(activeView);
    const nextView = CYCLE_CAMERA_VIEWS[(idx + 1) % CYCLE_CAMERA_VIEWS.length];
    setActiveView(nextView);
    setResetCameraTick(t => t + 1);
  };

  const viewportHeightClass = isFullscreen
    ? 'h-full min-h-[220px]'
    : compact
    ? 'h-[min(42dvh,310px)] min-h-[235px] sm:h-[340px]'
    : 'h-[min(48dvh,390px)] min-h-[270px] sm:h-[420px]';

  // Angle list for current video gender (shown only when >1 real clips exist for that gender)
  const angleClipsForActiveGender =
    activeMode === 'video'
      ? resolved.instructorVideos.filter(
          c => c.gender === (activeInstructor?.gender ?? trainerGender),
        )
      : [];

  const stageAndControls = (
    <div
      ref={viewportWrapperRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[120] flex h-[100dvh] w-screen flex-col gap-2.5 bg-[#09090b] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-5'
          : 'space-y-2.5'
      }
    >
      {isFullscreen && (
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold text-[#34D399]">
              {spec.primaryMuscles.join(' · ')} · {spec.requiredEquipment}
            </p>
            <h3 className="truncate text-base font-extrabold text-white sm:text-lg">
              {spec.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-[#121216] px-3.5 text-xs font-semibold text-white hover:border-[#10B981]/60"
          >
            <Minimize2 className="h-4 w-4 text-[#10B981]" />
            <span>Exit Fullscreen</span>
          </button>
        </div>
      )}

      {/* Discreet Lesson Mode & Angle Header Above Viewport (Zero Overlay on Trainer) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5 text-white/85">
          {activeMode === 'video' && activeInstructor ? (
            <>
              <span className="font-semibold text-[#34D399]">Verified Human Footage</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="font-medium text-white">{activeInstructor.instructorName}</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="text-white/65">{activeInstructor.cameraAngle}</span>
              {!activeInstructor.fullBodyVisible && (
                <>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span className="text-white/65">Upper/mid framing</span>
                </>
              )}
            </>
          ) : model3dError ? (
            <>
              <span className="font-semibold text-[#FBBF24]">Text &amp; Posture Guidance Only</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="text-white/65">Real video &amp; 3D renderer unavailable on this view</span>
            </>
          ) : (
            <>
              <span className="font-semibold text-[#34D399]">3D Guided Demonstration</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="text-white/70">
                Interactive 3D {trainerGender} trainer
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Verified Video Camera Angle Switcher (only when multiple clips exist for active gender) */}
          {activeMode === 'video' && angleClipsForActiveGender.length > 1 && (
            <div className="flex items-center gap-1">
              {angleClipsForActiveGender.map(clip => {
                const isSelected = activeInstructor?.id === clip.id;
                return (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => {
                      setSelectedClipId(clip.id);
                      setClientVideoErrorReason(null);
                      setVideoReady(false);
                    }}
                    className={`min-h-[28px] whitespace-nowrap rounded-md border px-2 text-[10px] font-semibold transition ${
                      isSelected
                        ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#34D399]'
                        : 'border-white/10 bg-[#121216] text-white/70 hover:text-white'
                    }`}
                  >
                    {clip.angleLabel || clip.cameraAngle}
                  </button>
                );
              })}
            </div>
          )}

          {/* Switch between Verified Human Footage & 3D Guided Demonstration when playable video is verified */}
          {canPlayRecordedVideo && (
            <button
              type="button"
              onClick={() => setViewMode(m => (m === 'video' ? '3d' : 'video'))}
              className="inline-flex min-h-[28px] items-center gap-1 whitespace-nowrap rounded-md border border-white/12 bg-[#121216] px-2.5 text-[10px] font-semibold text-white/85 transition hover:border-[#10B981]/60 hover:text-white"
            >
              {activeMode === 'video' ? (
                <>
                  <Box className="h-3 w-3 text-[#10B981]" />
                  <span>3D Guided Demo</span>
                </>
              ) : (
                <>
                  <Video className="h-3 w-3 text-[#34D399]" />
                  <span>Watch Real Video</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Honest Availability Notice when Real Human Footage is Unavailable or Temporarily Unverified */}
      {activeMode === '3d' && !canPlayRecordedVideo && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#10B981]/25 bg-[#121216] px-3 py-2 text-[11px] text-white/85">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
            <span>
              {clientVideoErrorReason === 'timeout' || resolved.unavailableReason === 'timeout'
                ? 'Instructor clip timed out. Showing the interactive 3D guided demonstration.'
                : clientVideoErrorReason === 'unsupported_format' ||
                  resolved.unavailableReason === 'unsupported_format'
                ? 'Instructor clip format is unsupported on this device. Showing the 3D guided demonstration.'
                : clientVideoErrorReason === 'error' || resolved.unavailableReason === 'broken'
                ? 'Instructor clip is currently unavailable. Showing the 3D guided demonstration.'
                : resolved.unavailableReason === 'rate_limited'
                ? 'Instructor clip is temporarily unavailable. Showing the 3D guided demonstration.'
                : resolved.unavailableReason === 'gender_not_available'
                ? `Showing the ${trainerGender} 3D guided trainer for this movement.`
                : 'Showing the interactive 3D guided trainer demonstration for this movement.'}
            </span>
          </div>
          {resolved.unavailableReason === 'gender_not_available' &&
            resolved.otherAvailableGenders.length > 0 && (
              <button
                type="button"
                onClick={() => handleSelectTrainerGender(resolved.otherAvailableGenders[0])}
                className="min-h-[28px] shrink-0 whitespace-nowrap rounded-lg border border-[#10B981]/40 bg-[#10B981]/15 px-2.5 text-[10px] font-semibold capitalize text-[#34D399] hover:bg-[#10B981]/25"
              >
                Switch to {resolved.otherAvailableGenders[0]} real video
              </button>
            )}
        </div>
      )}

      {/* Main Demonstration Viewport (100% Free of Overlapping Control Docks) */}
      <div
        className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#09090b] ${
          isFullscreen ? 'min-h-0 flex-1' : ''
        }`}
      >
        {activeMode === 'video' && canPlayRecordedVideo && resolved.activeVideoUrl ? (
          <div className={`relative flex w-full items-center justify-center bg-black ${viewportHeightClass}`}>
            <video
              ref={videoRef}
              key={resolved.activeVideoUrl}
              src={resolved.activeVideoUrl}
              poster={resolved.thumbnailUrl ?? undefined}
              preload="auto"
              autoPlay
              playsInline
              loop={loop}
              muted
              onCanPlay={() => setVideoReady(true)}
              onLoadedMetadata={e => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setVideoDuration(dur);
              }}
              onTimeUpdate={e => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) {
                  setVideoProgress(e.currentTarget.currentTime / dur);
                }
              }}
              onPlay={() => {
                setVideoPlaying(true);
                setPlaying(true);
              }}
              onPause={() => {
                setVideoPlaying(false);
                setPlaying(false);
              }}
              onEnded={() => {
                if (!loop) {
                  setVideoPlaying(false);
                  setPlaying(false);
                }
              }}
              onError={e => {
                const errCode = e.currentTarget.error?.code;
                const reason: 'unsupported_format' | 'error' =
                  errCode === 4 ? 'unsupported_format' : 'error';
                setClientVideoErrorReason(reason);
                setVideoPlaying(false);
                setViewMode('3d');
                setPlaying(true);
                onReportBrokenVideo?.(spec.name, reason);
              }}
              className="h-full w-full bg-black object-contain"
            />
            {!videoReady && !videoPlaying && (
              <div className="pointer-events-none absolute left-2.5 top-2.5 rounded-lg border border-white/10 bg-[#07080B]/85 px-2.5 py-1 text-[10px] font-semibold text-[#D1D5DB]">
                Verifying &amp; loading instructor clip...
              </div>
            )}
          </div>
        ) : (
          <Exercise3DDemo
            exercise={spec}
            heightClass={viewportHeightClass}
            trainerGender={trainerGender}
            buildLevel={buildLevel}
            visualMode={visualMode}
            showMuscleOverlay={showMuscleOverlay}
            experienceLevel={experienceLevel}
            playing={playing}
            onPlayingChange={setPlaying}
            loop={loop}
            speed={speed}
            activeView={activeView}
            mistakeMode={mistakeMode}
            resetCameraTick={resetCameraTick}
            replayTick={replayTick}
            scrubPhaseSignal={scrubPhaseSignal}
            onModelStatusChange={status => setModel3dError(status.error)}
            onPhaseUpdate={meta => {
              setLivePhase01(meta.phase01);
              setLivePhaseLabel(meta.phaseLabel);
              const cue = mapPhaseMetaToBreathingCue(meta.phaseLabel, meta.breathingLabel);
              onBreathingCue?.(cue, playing);
              if (!suppressVoiceAutoSpeak && voiceCoach.enabled && playing) {
                const nowMs = Date.now();
                if (
                  cue !== lastSpokenCueRef.current &&
                  nowMs - lastCueSpokenAtRef.current >= 1500
                ) {
                  lastSpokenCueRef.current = cue;
                  lastCueSpokenAtRef.current = nowMs;
                  voiceCoach.speakBreathing(cue, true);
                }
              }
            }}
          />
        )}
        <StageTransitionVeil
          transitionKey={`${spec.name}-${trainerGender}-${activeMode}-${activeView}`}
        />
      </div>

      {/* Compact Playback & Trainer Toolbar Directly Below Viewport */}
      <div className="shrink-0 space-y-2 rounded-xl border border-white/10 bg-[#121216] px-3 py-2.5">
        {/* Row 1: Scrubber + Honest Male/Female Selector + Angle Cycle + Fullscreen */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular w-10 shrink-0 text-[11px] font-semibold text-white/75">
            {activeMode === 'video' && videoDuration > 0
              ? `${Math.round(videoProgress * videoDuration)}s`
              : `${Math.round(timelineProgress * 100)}%`}
          </span>

          <input
            type="range"
            min={0}
            max={1000}
            step={5}
            value={Math.round(timelineProgress * 1000)}
            aria-label={
              activeMode === 'video'
                ? 'Scrub instructor video timeline'
                : 'Scrub guided movement phase'
            }
            onChange={e => handleScrub(Number(e.target.value) / 1000)}
            className="h-2 min-w-[80px] flex-1 cursor-pointer accent-[#10B981]"
          />

          {/* Trainer Gender Selector: Always Interactive Across All 56 Exercises */}
          <div
            role="group"
            aria-label="Select male or female trainer"
            className="flex shrink-0 items-center rounded-lg border border-white/10 bg-[#09090b] p-0.5"
          >
            {(['male', 'female'] as const).map(gender => {
              const selected = trainerGender === gender;
              return (
                <button
                  key={gender}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectTrainerGender(gender)}
                  className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md px-2.5 text-[11px] font-semibold capitalize transition ${
                    selected
                      ? 'bg-[#10B981] text-[#09090b]'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  <User className="h-3 w-3" />
                  <span>{gender}</span>
                </button>
              );
            })}
          </div>

          {activeMode === '3d' && (
            <button
              type="button"
              onClick={handleCycleCameraAngle}
              aria-label={`Cycle camera angle (current: ${activeViewShort})`}
              title="Switch angle: 3/4 View · Front View · Side Form"
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#09090b] px-2 text-[11px] font-semibold text-white/90 transition hover:border-[#10B981]/60 hover:text-white"
            >
              <Camera className="h-3.5 w-3.5 text-[#10B981]" />
              <span className="hidden sm:inline">{activeViewShort}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen view'}
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#09090b] px-2.5 text-[11px] font-semibold text-white/90 hover:border-[#10B981]/60 hover:text-white"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5 text-[#10B981]" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5 text-[#10B981]" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>
        </div>

        {/* Row 2: Play/Pause, Replay, Loop, Speed (0.5x–1.25x), Lesson Tools Drawer Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="motion-btn-tactile inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#34D399] to-[#10B981] px-3.5 text-xs font-bold text-[#09090b] transition hover:brightness-105"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={handleReplay}
              aria-label="Replay demonstration"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-white/10 bg-[#09090b] px-2.5 text-xs font-semibold text-white/85 hover:border-[#10B981]/50 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#10B981]" />
              <span className="hidden sm:inline">Replay</span>
            </button>

            <button
              type="button"
              onClick={() => setLoop(l => !l)}
              aria-pressed={loop}
              aria-label="Toggle looping"
              className={`inline-flex min-h-[40px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
                loop
                  ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#34D399]'
                  : 'border-white/10 bg-[#09090b] text-white/70 hover:text-white'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Loop</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Playback Speed: 0.5x, 0.75x, 1x, 1.25x */}
            <div
              role="group"
              aria-label="Playback speed"
              className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-[#09090b] p-0.5"
            >
              {SPEED_OPTIONS.map(rate => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => handleSpeedSelect(rate)}
                  className={`font-mono-tabular min-h-[34px] rounded-md px-2 text-[11px] font-semibold transition ${
                    speed === rate
                      ? 'bg-[#10B981] text-[#09090b]'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>

            {!isFullscreen && (
              <button
                type="button"
                aria-expanded={controlsOpen}
                onClick={() => setControlsOpen(open => !open)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
                  controlsOpen
                    ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#34D399]'
                    : 'border-white/12 bg-[#09090b] text-white hover:border-[#10B981]/50'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Tools</span>
                <span className="hidden text-[10px] font-normal text-white/65 md:inline">
                  ({activeMode === 'video' ? 'Verified Human Video' : model3dError ? 'Text Guidance' : `3D Demo · ${activeViewShort}`})
                </span>
                {controlsOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Row 3: Live Voice Coach Toggle & Regional Language Selector */}
        {!hideVoiceCoachControl && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-2">
            <VoiceCoachControl
              compact
              enabled={voiceCoach.enabled}
              language={voiceCoach.language}
              isEnglishFallback={voiceCoach.isEnglishFallback}
              speechSupported={voiceCoach.speechSupported}
              onToggle={next => {
                voiceCoach.setEnabled(next);
                if (next) {
                  lastSpokenCueRef.current = null;
                  lastCueSpokenAtRef.current = Date.now();
                  voiceCoach.speakStart(spec.name, true);
                }
              }}
              onChangeLanguage={(nextLang: VoiceCoachLanguage) => {
                voiceCoach.setLanguage(nextLang);
              }}
            />
            <span className="text-[10px] text-white/60">
              Speaks Start, Inhale, Exhale, Hold &amp; 3-2-1 cues
            </span>
          </div>
        )}

        {/* Collapsible Lesson Tools Drawer */}
        {controlsOpen && !isFullscreen && (
          <div className="space-y-3 border-t border-white/10 pt-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {CAMERA_VIEWS.map(view => (
                  <button
                    key={view.id}
                    type="button"
                    onClick={() => {
                      setViewMode('3d');
                      setActiveView(view.id);
                      setResetCameraTick(t => t + 1);
                    }}
                    className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                      activeView === view.id && activeMode === '3d'
                        ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                        : 'border-white/10 bg-[#09090b] text-white/75 hover:text-white'
                    }`}
                  >
                    {view.short}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={voiceLoading}
                onClick={handleToggleVoiceCoach}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
                  voiceSpeaking
                    ? 'border-[#10B981]/60 bg-[#10B981]/20 text-[#34D399]'
                    : 'border-white/10 bg-[#09090b] text-white/85 hover:border-[#10B981]/50 hover:text-white'
                } disabled:opacity-60`}
              >
                {voiceLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#10B981]" />
                ) : voiceSpeaking ? (
                  <VolumeX className="h-3.5 w-3.5 text-[#10B981]" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#10B981]" />
                )}
                <span>
                  {voiceLoading ? 'Preparing Audio...' : voiceSpeaking ? 'Stop Audio' : 'Voice Cues'}
                </span>
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-white/70">
                  3D Guide Physique
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {BUILD_OPTIONS.map(option => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        setViewMode('3d');
                        setBuildLevel(option.id);
                      }}
                      className={`min-h-[34px] rounded-lg border px-2 text-[11px] font-semibold transition ${
                        buildLevel === option.id
                          ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                          : 'border-white/10 bg-[#09090b] text-white/75 hover:text-white'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-white/70">
                  Muscle &amp; Tempo Options
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = visualMode === 'natural' ? 'anatomy' : 'natural';
                      setViewMode('3d');
                      setVisualMode(next);
                      setShowMuscleOverlay(true);
                      if (next === 'anatomy') onStudySignal?.(spec.name, 'anatomy');
                    }}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                      visualMode === 'anatomy'
                        ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                        : 'border-white/10 bg-[#09090b] text-white/85 hover:text-white'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5 text-[#10B981]" />
                    <span>{visualMode === 'anatomy' ? 'Anatomy Overlay' : 'Natural Skin'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('3d');
                      setShowMuscleOverlay(prev => !prev);
                    }}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                      showMuscleOverlay
                        ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]'
                        : 'border-white/10 bg-[#09090b] text-white/70 hover:text-white'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Muscles {showMuscleOverlay ? 'On' : 'Off'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = experienceLevel === 'beginner' ? 'advanced' : 'beginner';
                      setExperienceLevel(next);
                      setSpeed(next === 'beginner' ? 0.75 : 1);
                      onStudySignal?.(spec.name, 'cues');
                    }}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                      experienceLevel === 'beginner'
                        ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                        : 'border-white/10 bg-[#09090b] text-white/85 hover:text-white'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
                    <span>{experienceLevel === 'beginner' ? 'Beginner Pace' : 'Standard Pace'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {activeMode === 'video' && resolved.attribution && !isFullscreen && (
        <p className="text-[11px] text-[#6B7280]">
          {resolved.attribution}
        </p>
      )}
    </div>
  );

  return (
    <div className="space-y-3.5">
      {/* 1. CLEAN EXERCISE HEADER */}
      {!hideHeader && (
        <header className="space-y-2 border-b border-white/10 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="font-semibold text-[#10B981]">
                  {spec.primaryMuscles.join(', ')}
                </span>
                {spec.secondaryMuscles.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className="text-white/70">{spec.secondaryMuscles.join(', ')}</span>
                  </>
                )}
              </div>
              <h3 className="mt-0.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {spec.name}
              </h3>
            </div>

            <div className="font-mono-tabular shrink-0 text-right text-xs">
              <div className="font-bold text-white">
                {setsLabel && repsLabel ? `${setsLabel} × ${repsLabel}` : spec.prescription}
              </div>
              <div className="text-[11px] text-[#34D399]">Rest {effectiveRest}</div>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-white/80">{lesson.shortPurpose}</p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/70">
            <span className="inline-flex items-center gap-1 text-[#34D399]">
              <Dumbbell className="h-3 w-3" />
              <span>{spec.requiredEquipment}</span>
            </span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span>Difficulty: <strong className="text-white">{spec.difficulty}</strong></span>
            {lesson.requiresSupervision && (
              <>
                <span aria-hidden="true" className="text-white/20">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-[#34D399]">
                  <UserCheck className="h-3 w-3" />
                  <span>Spotter / Coaching Advised</span>
                </span>
              </>
            )}
          </div>
        </header>
      )}

      {/* 2. LARGE VISUAL DEMONSTRATION AREA + PLAYBACK BAR */}
      {isFullscreen ? (
        <>
          <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#09090b] text-xs text-white/70">
            <span>Fullscreen demonstration active</span>
          </div>
          {createPortal(stageAndControls, document.body)}
        </>
      ) : (
        stageAndControls
      )}

      {/* Voice Script / Notice */}
      {voiceScript && (
        <div className="flex items-start gap-2 rounded-xl border border-[#10B981]/35 bg-[#121216] px-3.5 py-2.5 text-xs text-white">
          <Volume2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
          <div>
            <span className="font-semibold text-[#34D399]">Audio Cue: </span>
            <span className="text-white/85">{voiceScript}</span>
          </div>
        </div>
      )}

      {voiceError && (
        <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#121216] px-3 py-2 text-xs text-white/75">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
          <span>{voiceError}</span>
        </div>
      )}

      {/* Joint Alignment & Setup Cues */}
      <ExerciseAlignmentCues
        exerciseName={spec.name}
        category={spec.category}
        variant="full"
      />

      {/* 3. INTERACTIVE 4-STAGE MOVEMENT BREAKDOWN */}
      <section aria-label="Interactive 4-stage movement breakdown" className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#34D399]">
            Posture Guidance · 4-Stage Movement Breakdown
          </span>
          {activeMode === '3d' && !model3dError && (
            <span className="font-mono-tabular text-[11px] text-white/75">
              3D Pose: <strong className="text-[#10B981]">{mistakeMode ? 'Common Mistake' : livePhaseLabel}</strong>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {lesson.stages.map((stage, idx) => {
            const isSelected = selectedStageId === stage.id;
            const isMistakeStage = stage.id === 'mistake';
            return (
              <button
                key={stage.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectStage(stage.id)}
                className={`flex min-h-[44px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition ${
                  isSelected
                    ? isMistakeStage
                      ? 'border-[#F59E0B]/70 bg-[#121216] text-[#FDE68A]'
                      : 'border-[#10B981]/80 bg-[#10B981]/15 text-white'
                    : 'border-white/10 bg-[#121216] text-white/70 hover:border-[#10B981]/40 hover:text-white'
                }`}
              >
                <span className="font-mono-tabular text-[10px] font-bold tracking-wider text-[#34D399]">
                  0{idx + 1} · {stage.label}
                </span>
                <span className="mt-0.5 line-clamp-1 text-xs font-semibold text-white">
                  {stage.shortTitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Stage Visual Card */}
        <div
          key={activeStage.id}
          className={`motion-card-enter flex flex-col gap-3 rounded-xl border p-3.5 text-xs sm:flex-row sm:items-center ${
            activeStage.id === 'mistake'
              ? 'border-[#F59E0B]/40 bg-[#121216]'
              : 'border-white/10 bg-[#121216]'
          }`}
        >
          <StagePostureSchematic
            stageId={activeStage.id}
            category={spec.category}
            pattern={spec.animationPattern}
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`font-bold ${
                  activeStage.id === 'mistake' ? 'text-[#FBBF24]' : 'text-[#34D399]'
                }`}
              >
                {activeStage.label}: {activeStage.shortTitle}
              </span>
              {activeMode === 'video' && (
                <button
                  type="button"
                  onClick={() => handleSelectStage(activeStage.id, true)}
                  className="text-[11px] font-semibold text-[#10B981] hover:underline"
                >
                  Inspect Pose in 3D
                </button>
              )}
            </div>
            <p className="leading-relaxed text-white">{activeStage.instruction}</p>
            <p className="text-[11px] text-white/70">{activeStage.cueDetail}</p>
          </div>
        </div>
      </section>

      {/* 4. MUSCLE ACTIVATION, MODIFICATIONS & SAFETY */}
      {compact ? (
        <div className="grid gap-2 rounded-xl border border-white/10 bg-[#121216] p-3 text-xs sm:grid-cols-2">
          <div>
            <span className="font-semibold text-[#10B981]">Breathing: </span>
            <span className="text-white/85">{spec.breathingTechnique}</span>
          </div>
          <div>
            <span className="font-semibold text-[#34D399]">Safety: </span>
            <span className="text-white/85">{lesson.stopPainCue}</span>
          </div>
          {lesson.requiresSupervision && lesson.supervisionNote && (
            <div className="sm:col-span-2 flex items-start gap-1.5 text-[11px] text-white/85">
              <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
              <span>{lesson.supervisionNote}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3 border-t border-white/10 pt-3.5 text-xs">
          {/* Live Mastery Strip (if tracked) */}
          {mastery && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#121216] px-3.5 py-2.5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#34D399]">
                    Mastery: {mastery.tierLabel}
                  </span>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span className="font-mono-tabular text-white/70">
                    {mastery.progressPct}% · {mastery.sessionsTrained} session
                    {mastery.sessionsTrained === 1 ? '' : 's'}
                  </span>
                </div>
                <GPUProgressBar pct={Math.max(4, mastery.progressPct)} />
                <p className="text-[11px] text-white/70">Next: {mastery.nextStepHint}</p>
              </div>
              {mastery.tier === 0 && onStudySignal && (
                <button
                  type="button"
                  onClick={() => onStudySignal(spec.name, 'cues')}
                  className="motion-btn-tactile min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border border-[#10B981]/50 bg-[#10B981]/15 px-3 text-[11px] font-semibold text-[#34D399] hover:bg-[#10B981]/25"
                >
                  Mark Form Studied
                </button>
              )}
            </div>
          )}

          {/* Target Muscles & Physiological Activation Readout */}
          <div className="rounded-xl border border-white/10 bg-[#121216] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-white">Target Muscles:</span>
              <span className="font-semibold text-[#34D399]">
                {spec.targetMuscleZones.map(z => MUSCLE_ZONE_LABELS[z]).join(', ')}
              </span>
              {spec.secondaryMuscleZones.length > 0 && (
                <span className="text-white/70">
                  + {spec.secondaryMuscleZones.map(z => MUSCLE_ZONE_LABELS[z]).join(', ')}
                </span>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-[#6EE7B7]">
                    Primary Drive ({spec.primaryMuscles[0] ?? 'Target'})
                  </span>
                  <span className="font-mono-tabular text-[#34D399]">92%</span>
                </div>
                <GPUProgressBar pct={92} heightClass="h-1.5" />
              </div>
              {spec.secondaryMuscles.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[#EAD7B7]">
                      Synergist ({spec.secondaryMuscles[0]})
                    </span>
                    <span className="font-mono-tabular text-[#D6B98C]">54%</span>
                  </div>
                  <GPUProgressBar
                    pct={54}
                    heightClass="h-1.5"
                    barClassName="bg-gradient-to-r from-[#B89B6A] via-[#D6B98C] to-[#EAD7B7]"
                  />
                </div>
              )}
            </div>
            <p className="leading-relaxed text-white/85">{explainMuscleActivation(spec)}</p>
          </div>

          {/* Breathing, Modifications & Safety Grid */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#121216] p-3.5">
              <div className="flex items-center gap-1.5 font-semibold text-[#34D399]">
                <BookOpen className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Breathing &amp; Modifications</span>
              </div>
              <p className="leading-relaxed text-white/85">
                <span className="font-semibold text-white">Breathing: </span>
                {spec.breathingTechnique}
              </p>
              {spec.beginnerModification && (
                <p className="leading-relaxed text-white/85">
                  <span className="font-semibold text-[#34D399]">Beginner Option: </span>
                  {spec.beginnerModification}
                </p>
              )}
              <p className="leading-relaxed text-white/85">
                <span className="font-semibold text-white">Mobility Modification: </span>
                {lesson.mobilityModification}
              </p>
              {spec.equipmentFreeAlternative && (
                <p className="leading-relaxed text-white/70">
                  <span className="font-semibold text-white">No-Equipment Swap: </span>
                  {spec.equipmentFreeAlternative}
                </p>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-white/10 bg-[#121216] p-3.5">
              <div className="flex items-center gap-1.5 font-semibold text-[#34D399]">
                <ShieldAlert className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Safety &amp; Supervision</span>
              </div>
              <p className="leading-relaxed text-white/85">{spec.safety}</p>
              <p className="leading-relaxed text-[#FCA5A5]">{lesson.stopPainCue}</p>
              {lesson.requiresSupervision && lesson.supervisionNote && (
                <div className="flex items-start gap-1.5 rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 p-2 text-[11px] text-white/90">
                  <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                  <span>
                    <strong className="text-[#34D399]">Professional Supervision Recommended:</strong>{' '}
                    {lesson.supervisionNote}
                  </span>
                </div>
              )}
              <div className="pt-0.5 text-[11px] text-white/75">
                <span className="inline-flex items-center gap-1 font-semibold text-white">
                  <Activity className="h-3 w-3 text-[#10B981]" />
                  <span>Full Range Check:</span>
                </span>{' '}
                {spec.safeRangeOfMotion}
              </div>
              {spec.mistakes.length > 1 && (
                <div className="pt-0.5 text-[11px] text-white/75">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#FBBF24]">
                    <AlertTriangle className="h-3 w-3" />
                    <span>Also Avoid:</span>
                  </span>{' '}
                  {spec.mistakes.slice(1).join(' · ')}
                </div>
              )}
            </div>
          </div>

          {/* Quick Confirmation Action for Guided Flow */}
          {!mastery && (
            <div className="flex items-center gap-2 text-[11px] text-white/75">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
              <span>Always warm up joints gently before loading full working sets.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
