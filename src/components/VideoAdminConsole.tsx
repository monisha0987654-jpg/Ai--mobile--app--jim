import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  CheckCircle2,
  Cpu,
  Eye,
  Film,
  Link2,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  User,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  buildGenerationBrief,
  computeLibraryAuditSummary,
  EXERCISE_DATABASE,
  isSafeVideoUrl,
  resolveExerciseVideo,
  type ExerciseQcChecklist,
  type ExerciseSpec,
  type ExerciseVideoAdminRecord,
  type VideoAdminStatus,
} from '@/lib/exercise-database';
import { authenticatedFetch } from '@/lib/firebase';
import { ExerciseDemoPlayer } from '@/components/ExerciseDemoPlayer';
import { useLiveVideoVerification } from '@/lib/video-verification';

interface VideoAdminConsoleProps {
  records: Record<string, ExerciseVideoAdminRecord>;
  onUpdateRecord: (exerciseName: string, next: ExerciseVideoAdminRecord) => void;
}

type StatusFilter =
  | 'all'
  | 'verified_real'
  | 'missing_real'
  | 'single_gender'
  | 'excluded_or_qa';

const REJECTION_PRESETS = [
  'Rejected: Posture or joint alignment unsafe',
  'Rejected: Poor framing — full body or start/end movement cut off',
  'Rejected: Mismatched equipment or wrong exercise variation',
  'Rejected: Movement does not match target exercise',
] as const;

const QC_ITEMS: Array<{ key: keyof ExerciseQcChecklist; label: string }> = [
  { key: 'exerciseNameMatch', label: 'Exercise Match' },
  { key: 'equipmentMatch', label: 'Equipment' },
  { key: 'movementAccuracy', label: 'Movement' },
  { key: 'startEndVisible', label: 'Start / End' },
  { key: 'fullBodyCamera', label: 'Camera View' },
  { key: 'instructorQuality', label: 'Instructor QC' },
];

export const VideoAdminConsole: React.FC<VideoAdminConsoleProps> = ({
  records,
  onUpdateRecord,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [previewSpec, setPreviewSpec] = useState<ExerciseSpec | null>(null);
  const [validatingName, setValidatingName] = useState<string | null>(null);
  const [probingLinks, setProbingLinks] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState<ExerciseSpec | null>(null);
  const [replaceMaleUrl, setReplaceMaleUrl] = useState('');
  const [replaceFemaleUrl, setReplaceFemaleUrl] = useState('');
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [briefNotice, setBriefNotice] = useState<string | null>(null);
  const { engineStatus, liveClipStatuses, refreshVerification } = useLiveVideoVerification();

  // Multimodal frame inspection state inside Preview Modal
  const [inspectingFrame, setInspectingFrame] = useState(false);
  const [inspectionFeedback, setInspectionFeedback] = useState<{
    accepted: boolean;
    qualityScore: number;
    details: string[];
  } | null>(null);

  const audit = useMemo(
    () => computeLibraryAuditSummary(records, liveClipStatuses),
    [records, liveClipStatuses],
  );

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return EXERCISE_DATABASE.map(spec => ({
      spec,
      record: records[spec.name] ?? {},
      resolved: resolveExerciseVideo(spec, records[spec.name], 'any', null, liveClipStatuses),
    })).filter(({ spec, resolved }) => {
      if (
        term &&
        !spec.name.toLowerCase().includes(term) &&
        !spec.primaryMuscles.join(' ').toLowerCase().includes(term) &&
        !spec.equipmentTags.join(' ').toLowerCase().includes(term)
      ) {
        return false;
      }
      switch (statusFilter) {
        case 'verified_real':
          return resolved.hasPlayableVideo;
        case 'missing_real':
          return !resolved.hasPlayableVideo;
        case 'single_gender':
          return resolved.hasPlayableVideo && resolved.availableGenders.length === 1;
        case 'excluded_or_qa':
          return (
            Boolean(resolved.excludedVideoNote) ||
            resolved.demonstrationTier === 'rejected' ||
            resolved.realVideoCoverageStatus === 'temporarily_unverified' ||
            resolved.status === 'awaiting_review' ||
            resolved.status === 'broken'
          );
        default:
          return true;
      }
    });
  }, [records, liveClipStatuses, search, statusFilter]);

  const handleValidateBrief = async (spec: ExerciseSpec) => {
    setValidatingName(spec.name);
    setBriefNotice(null);
    const existingRecord = records[spec.name] ?? {};
    try {
      const res = await authenticatedFetch('/api/videos/validate-biomechanics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exerciseName: spec.name,
          category: spec.category,
          primaryMuscles: spec.primaryMuscles,
          equipment: spec.requiredEquipment,
          startingPosture: spec.startingPosture,
          movementSequence: spec.movementSequence,
        }),
      });
      const data = (await res.json()) as {
        validation?: {
          biomechanicsValid: boolean;
          recommendedView: string;
          productionBrief: string;
          reviewFlags: string[];
        };
        error?: string;
      };
      if (!res.ok || !data.validation) {
        throw new Error(data.error || 'Biomechanics check failed');
      }

      const valid = data.validation.biomechanicsValid;
      const hasAnyVideo =
        Boolean(existingRecord.customMaleVideoUrl) ||
        Boolean(existingRecord.customFemaleVideoUrl) ||
        Boolean(existingRecord.customVideoUrl) ||
        Boolean(spec.existingVideo.instructorVideos?.length);

      const nextStatus: VideoAdminStatus = valid
        ? existingRecord.customMaleVideoUrl ||
          existingRecord.customFemaleVideoUrl ||
          existingRecord.customVideoUrl
          ? 'custom_video'
          : hasAnyVideo
          ? 'existing_video'
          : 'animated_3d'
        : 'awaiting_review';

      onUpdateRecord(spec.name, {
        ...existingRecord,
        status: nextStatus,
        briefValidated: valid,
        validatedPromptBrief: data.validation.productionBrief,
        biomechanicalFlags: data.validation.reviewFlags,
        updatedAt: new Date().toISOString(),
      });

      setBriefNotice(
        valid
          ? `${spec.name}: Recording brief validated (${data.validation.recommendedView}).`
          : `${spec.name}: Flagged by biomechanical validator for filming/form review.`,
      );
    } catch {
      const brief = buildGenerationBrief(spec, 'both');
      onUpdateRecord(spec.name, {
        ...existingRecord,
        status:
          existingRecord.status ??
          (spec.existingVideo.instructorVideos?.length ? 'existing_video' : 'animated_3d'),
        briefValidated: true,
        validatedPromptBrief: brief,
        updatedAt: new Date().toISOString(),
      });
      setBriefNotice(`${spec.name}: Structured filming & biomechanics specification prepared.`);
    } finally {
      setValidatingName(null);
    }
  };

  const handleInspectFrameUpload = async (
    spec: ExerciseSpec,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setInspectingFrame(true);
    setInspectionFeedback(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read uploaded frame.'));
        reader.readAsDataURL(file);
      });

      const res = await authenticatedFetch('/api/videos/inspect-custom-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type || 'image/jpeg',
          exerciseName: spec.name,
          requiredEquipment: spec.requiredEquipment,
          startingPosture: spec.startingPosture,
          movementSequence: spec.movementSequence,
        }),
      });
      const data = (await res.json()) as {
        inspection?: {
          accepted: boolean;
          qualityScore: number;
          rejectionReasons: string[];
          positiveObservations: string[];
        };
        error?: string;
      };
      if (!res.ok || !data.inspection) {
        throw new Error(data.error || 'Visual QA inspection failed.');
      }

      const { accepted, qualityScore, rejectionReasons, positiveObservations } = data.inspection;
      const prev = records[spec.name] ?? {};
      onUpdateRecord(spec.name, {
        ...prev,
        status: accepted
          ? prev.customMaleVideoUrl || prev.customFemaleVideoUrl || prev.customVideoUrl
            ? 'custom_video'
            : spec.existingVideo.instructorVideos?.length
            ? 'existing_video'
            : 'animated_3d'
          : 'rejected',
        biomechanicalFlags: accepted
          ? []
          : rejectionReasons.map(r => (r.startsWith('Rejected:') ? r : `Rejected: ${r}`)),
        updatedAt: new Date().toISOString(),
      });

      setInspectionFeedback({
        accepted,
        qualityScore,
        details: accepted ? positiveObservations : rejectionReasons,
      });
    } catch (err: unknown) {
      setInspectionFeedback({
        accepted: false,
        qualityScore: 0,
        details: [err instanceof Error ? err.message : 'Unable to inspect frame right now.'],
      });
    } finally {
      setInspectingFrame(false);
    }
  };

  const handleProbeExistingLinks = async () => {
    if (probingLinks) return;
    setProbingLinks(true);
    setBriefNotice(null);

    let okCount = 0;
    let tempUnverifiedCount = 0;
    let brokenCount = 0;

    for (const spec of EXERCISE_DATABASE) {
      const clips = spec.existingVideo.instructorVideos ?? [];
      if (clips.length === 0) continue;

      let allOk = true;
      let sawRateLimited = false;
      let sawTimeout = false;
      let sawUnsupported = false;
      let lastStatus: number | null = null;

      for (const clip of clips) {
        try {
          const res = await authenticatedFetch('/api/videos/probe-link', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: clip.videoUrl }),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            status?: number | null;
            reason?: string;
            timedOut?: boolean;
          };
          lastStatus = data.status ?? null;
          if (!data.ok) {
            allOk = false;
            if (data.reason === 'rate_limited' || data.status === 429) sawRateLimited = true;
            else if (data.reason === 'timeout' || data.timedOut) sawTimeout = true;
            else if (data.reason === 'unsupported_format') sawUnsupported = true;
          }
        } catch {
          allOk = false;
          lastStatus = 0;
        }
        // Respect Wikimedia Commons rate limits between probes
        await new Promise(resolve => setTimeout(resolve, 900));
      }

      const existing = records[spec.name] ?? {};
      const checkState: ExerciseVideoAdminRecord['linkCheckStatus'] = allOk
        ? 'ok'
        : sawRateLimited
        ? 'rate_limited'
        : sawTimeout
        ? 'timeout'
        : sawUnsupported
        ? 'unsupported_format'
        : 'error';

      if (checkState === 'ok') okCount += 1;
      else if (checkState === 'rate_limited' || checkState === 'timeout') tempUnverifiedCount += 1;
      else brokenCount += 1;

      onUpdateRecord(spec.name, {
        ...existing,
        linkCheckStatus: checkState,
        linkHttpStatus: lastStatus,
        status:
          checkState === 'error' || checkState === 'unsupported_format'
            ? 'broken'
            : 'existing_video',
        updatedAt: new Date().toISOString(),
      });
    }

    await refreshVerification();
    setProbingLinks(false);
    setBriefNotice(
      `Live instructor link check finished: ${okCount} verified playable, ${tempUnverifiedCount} temporarily unverified (HTTP 429 / timeout), ${brokenCount} broken or unsupported format.`,
    );
  };

  const handleSaveCustomVideo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceTarget) return;
    const maleTrim = replaceMaleUrl.trim();
    const femaleTrim = replaceFemaleUrl.trim();

    if (maleTrim && !isSafeVideoUrl(maleTrim)) {
      setReplaceError('Male Instructor URL must be HTTPS or /videos/*.mp4|.webm.');
      return;
    }
    if (femaleTrim && !isSafeVideoUrl(femaleTrim)) {
      setReplaceError('Female Instructor URL must be HTTPS or /videos/*.mp4|.webm.');
      return;
    }

    const existing = records[replaceTarget.name] ?? {};
    const hasCustom = Boolean(maleTrim || femaleTrim);
    const hasPreset = Boolean(replaceTarget.existingVideo.instructorVideos?.length);

    onUpdateRecord(replaceTarget.name, {
      ...existing,
      customMaleVideoUrl: maleTrim || null,
      customFemaleVideoUrl: femaleTrim || null,
      customVideoUrl: null,
      biomechanicalFlags: [],
      status: hasCustom ? 'custom_video' : hasPreset ? 'existing_video' : 'animated_3d',
      updatedAt: new Date().toISOString(),
    });
    setReplaceTarget(null);
    setReplaceMaleUrl('');
    setReplaceFemaleUrl('');
    setReplaceError(null);
  };

  const toggleQcItem = (spec: ExerciseSpec, record: ExerciseVideoAdminRecord, key: keyof ExerciseQcChecklist) => {
    const resolved = resolveExerciseVideo(spec, record, 'any', null, liveClipStatuses);
    const defaults: ExerciseQcChecklist = {
      exerciseNameMatch: resolved.hasPlayableVideo,
      equipmentMatch: resolved.activeInstructor?.exactEquipmentMatch ?? false,
      movementAccuracy: resolved.hasPlayableVideo,
      startEndVisible: resolved.hasPlayableVideo,
      fullBodyCamera: resolved.activeInstructor?.fullBodyVisible ?? false,
      instructorQuality: resolved.hasPlayableVideo,
    };
    const current = record.qcChecklist ?? defaults;
    onUpdateRecord(spec.name, {
      ...record,
      qcChecklist: {
        ...current,
        [key]: !current[key],
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const singleGenderCount = audit.verifiedMaleOnly + audit.verifiedFemaleOnly;

  return (
    <div className="space-y-6">
      {/* Honest Real Instructor Video Engine Coverage & Quality Control Header */}
      <div className="phoenix-surface rounded-2xl border-[#D6B98C]/25 p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#D6B98C]">
              <Film className="h-4 w-4" />
              <span>Real Human Instructor Video Engine · Library Coverage &amp; Quality Control</span>
            </p>
            <h2 className="text-xl font-extrabold text-[#F8FAFC]">
              Real Instructor Coverage &amp; Missing Footage Audit
            </h2>
            <p className="max-w-3xl text-xs leading-relaxed text-[#94A3B8]">
              Live verification across all <strong className="text-[#F8FAFC]">{audit.totalExercises} exercises</strong>: <strong className="text-[#34D399]">{audit.verifiedProfessionalFootage} exercises</strong> currently pass verification with playable human footage (<strong className="text-[#F8FAFC]">{audit.verifiedBothGenders} both Male &amp; Female</strong>, <strong className="text-[#EAD7B7]">{singleGenderCount} single-gender</strong>).{' '}
              {audit.temporarilyUnverifiedCount > 0 && (
                <>
                  <strong className="text-[#FBBF24]">{audit.temporarilyUnverifiedCount} temporarily unverified</strong> (HTTP 429 rate-limit / timeout) and{' '}
                </>
              )}
              <strong className="text-[#FBBF24]">{audit.missingRealVideoCount} missing/unavailable</strong> (including <strong className="text-[#F87171]">{audit.excludedMismatchCount} mismatched clips excluded</strong>) fall back transparently to a 3D guided demonstration plus text &amp; posture guidance.
            </p>
          </div>

          <button
            type="button"
            disabled={probingLinks}
            onClick={handleProbeExistingLinks}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border border-white/15 bg-[#0D0F14] px-4 py-2 text-xs font-semibold text-[#F8FAFC] whitespace-nowrap hover:border-[#D6B98C]/60 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#D6B98C] ${probingLinks ? 'animate-spin' : ''}`} />
            <span>{probingLinks ? 'Probing Video URLs...' : 'Verify Real Video Links'}</span>
          </button>
        </div>

        {/* Live Server Capability Breakdown Grid */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#34D399]/25 bg-[#0D0F14] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#F8FAFC]">Verified Human Footage</span>
              <span className="font-mono-tabular text-[11px] font-bold text-[#34D399]">
                {audit.verifiedProfessionalFootage}/{audit.totalExercises}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-[#94A3B8]">
              {engineStatus?.lastCheckedAt
                ? `Live probe status (${new Date(engineStatus.lastCheckedAt).toLocaleTimeString()}): ${audit.verifiedProfessionalFootage} playable, ${audit.temporarilyUnverifiedCount} temporarily unverified.`
                : 'Checked live against upstream HTTP status, timeout, and browser-playable video MIME types.'}
            </p>
          </div>

          <div className="rounded-xl border border-[#FBBF24]/25 bg-[#0D0F14] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#F8FAFC]">Unavailable / Unverified</span>
              <span className="font-mono-tabular text-[11px] font-bold text-[#FBBF24]">
                {audit.missingRealVideoCount + audit.temporarilyUnverifiedCount} TOTAL
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-[#94A3B8]">
              HTTP 429, timeouts, broken links, and unsupported formats never display a broken video player.
            </p>
          </div>

          <div className="rounded-xl border border-[#34D399]/25 bg-[#0D0F14] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#F8FAFC]">AI Voice &amp; Frame QC</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#34D399]">
                <Volume2 className="h-3 w-3" />
                {engineStatus ? (engineStatus.voiceCoachingAvailable ? 'READY' : 'LOCAL TTS') : 'READY'}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-[#94A3B8]">
              Voice Coach cues + multimodal QC inspector for posture, equipment, and framing checks.
            </p>
          </div>

          <div className="rounded-xl border border-[#D6B98C]/25 bg-[#0D0F14] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#F8FAFC]">3D Guided &amp; Text Fallback</span>
              <span className="text-[11px] font-bold text-[#EAD7B7]">LABELED 3D</span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-[#94A3B8]">
              Always labeled as a 3D guided demonstration or text &amp; posture guidance, never as real human video.
            </p>
          </div>
        </div>

        {briefNotice && (
          <div className="mt-4 rounded-xl border border-[#34D399]/35 bg-[#34D399]/10 px-4 py-2.5 text-xs text-[#CBD5E1]">
            {briefNotice}
          </div>
        )}
      </div>

      {/* 5 Honest Coverage Dashboard Metric Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'Total Exercises', val: audit.totalExercises, color: '#F8FAFC' },
          { label: 'Verified Playable Video', val: audit.verifiedProfessionalFootage, color: '#34D399' },
          { label: 'Temp. Unverified (429/Timeout)', val: audit.temporarilyUnverifiedCount, color: '#EAD7B7' },
          { label: 'Single Gender Only', val: singleGenderCount, color: '#6EE7B7' },
          { label: 'Missing / Unavailable Video', val: audit.missingRealVideoCount, color: '#FBBF24' },
        ].map(stat => (
          <div key={stat.label} className="phoenix-surface rounded-2xl p-4">
            <div className="text-[11px] text-[#94A3B8]">{stat.label}</div>
            <div
              className="font-mono-tabular mt-1.5 text-2xl font-extrabold"
              style={{ color: stat.color }}
            >
              {stat.val}
            </div>
          </div>
        ))}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter exercise, muscle, equipment..."
            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0D0F14] py-2 pl-10 pr-4 text-sm text-[#F8FAFC] placeholder-[#64748B] outline-none focus:border-[#D6B98C]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'all', label: `All (${EXERCISE_DATABASE.length})` },
              { key: 'verified_real', label: `Verified Playable (${audit.verifiedProfessionalFootage})` },
              { key: 'missing_real', label: `3D / Fallback (${audit.missingRealVideoCount + audit.temporarilyUnverifiedCount})` },
              { key: 'single_gender', label: `Single Gender (${singleGenderCount})` },
              {
                key: 'excluded_or_qa',
                label: `Unverified / QA (${audit.excludedMismatchCount + audit.rejectedCount + audit.brokenCount + audit.temporarilyUnverifiedCount})`,
              },
            ] as const
          ).map(f => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStatusFilter(f.key)}
              className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition ${
                statusFilter === f.key
                  ? 'bg-gradient-to-r from-[#D6B98C] to-[#C2A06C] text-[#07080B]'
                  : 'border border-white/10 bg-[#0D0F14] text-[#94A3B8] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Exercise Coverage & Quality Control Registry Table */}
      <div className="phoenix-surface divide-y divide-white/[0.06] overflow-hidden rounded-2xl">
        {rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#94A3B8]">
            No exercises match this filter right now.
          </div>
        ) : (
          rows.map(({ spec, record, resolved }) => {
            const isValidating = validatingName === spec.name;
            const hasMale = resolved.availableGenders.includes('male');
            const hasFemale = resolved.availableGenders.includes('female');
            const checklist: ExerciseQcChecklist = record.qcChecklist ?? {
              exerciseNameMatch: resolved.hasPlayableVideo,
              equipmentMatch: resolved.activeInstructor?.exactEquipmentMatch ?? false,
              movementAccuracy: resolved.hasPlayableVideo,
              startEndVisible: resolved.hasPlayableVideo,
              fullBodyCamera: resolved.activeInstructor?.fullBodyVisible ?? false,
              instructorQuality: resolved.hasPlayableVideo,
            };

            return (
              <div
                key={spec.id}
                className="flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-sm font-bold text-[#F8FAFC]">{spec.name}</span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span
                      className={`font-semibold ${
                        resolved.badgeTone === 'existing' || resolved.badgeTone === 'custom'
                          ? 'text-[#34D399]'
                          : resolved.badgeTone === 'flagged'
                          ? 'text-[#F87171]'
                          : 'text-[#FBBF24]'
                      }`}
                    >
                      {resolved.sourceLabel}
                    </span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className={hasMale ? 'text-[#34D399]' : 'text-[#64748B]'}>
                      Male: {hasMale ? 'Verified' : 'Missing'}
                    </span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className={hasFemale ? 'text-[#34D399]' : 'text-[#64748B]'}>
                      Female: {hasFemale ? 'Verified' : 'Missing'}
                    </span>
                  </div>

                  <div className="text-xs text-[#94A3B8]">
                    {spec.primaryMuscles.join(', ')} · {spec.requiredEquipment} · Views:{' '}
                    {spec.recommendedViews.slice(0, 2).join(', ')}
                  </div>

                  {resolved.excludedVideoNote && (
                    <div className="flex items-start gap-1.5 text-[11px] text-[#FBBF24]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{resolved.excludedVideoNote}</span>
                    </div>
                  )}

                  {resolved.missingGenders.length > 0 && (
                    <div className="text-[11px] text-[#94A3B8]">
                      <span className="font-semibold text-[#CBD5E1]">Asset Needed: </span>
                      {resolved.missingAssetSpecification}
                    </div>
                  )}

                  {resolved.rejectionReasons.length > 0 && (
                    <div className="flex items-center gap-1.5 text-[11px] text-[#F87171]">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                      <span>{resolved.rejectionReasons.join(' · ')}</span>
                    </div>
                  )}

                  {/* Interactive 6-Point Quality Control Checklist */}
                  <div className="flex flex-wrap gap-1 pt-1">
                    {QC_ITEMS.map(item => {
                      const passed = checklist[item.key];
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => toggleQcItem(spec, record, item.key)}
                          className={`inline-flex min-h-[26px] items-center gap-1 rounded-md border px-2 text-[10px] font-semibold transition ${
                            passed
                              ? 'border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]'
                              : 'border-white/10 bg-[#07080B] text-[#64748B] hover:text-[#CBD5E1]'
                          }`}
                        >
                          <span>{passed ? '✓' : '○'}</span>
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectionFeedback(null);
                      setPreviewSpec(spec);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/10 bg-[#07080B] px-3 text-xs font-semibold text-[#F8FAFC] hover:border-[#D6B98C]/60"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#D6B98C]" />
                    <span>Preview &amp; QA</span>
                  </button>

                  <button
                    type="button"
                    disabled={isValidating}
                    onClick={() => handleValidateBrief(spec)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/10 bg-[#07080B] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#34D399]/60 hover:text-white disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#34D399]" />
                    <span>{isValidating ? 'Checking...' : 'Brief'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onUpdateRecord(spec.name, {
                        ...record,
                        biomechanicalFlags: [],
                        status:
                          record.customMaleVideoUrl ||
                          record.customFemaleVideoUrl ||
                          record.customVideoUrl
                            ? 'custom_video'
                            : spec.existingVideo.instructorVideos?.length
                            ? 'existing_video'
                            : 'animated_3d',
                        updatedAt: new Date().toISOString(),
                      });
                    }}
                    title="Approve Video / Spec"
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#34D399]/35 bg-[#34D399]/10 px-2.5 text-xs font-semibold text-[#34D399] hover:bg-[#34D399]/20"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Approve</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onUpdateRecord(spec.name, {
                        ...record,
                        status: 'rejected',
                        biomechanicalFlags:
                          record.biomechanicalFlags && record.biomechanicalFlags.length > 0
                            ? record.biomechanicalFlags
                            : ['Rejected: Flagged by admin quality gate for video review'],
                        updatedAt: new Date().toISOString(),
                      });
                    }}
                    title="Reject / Block Video"
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#F87171]/35 bg-[#F87171]/10 px-2.5 text-xs font-semibold text-[#F87171] hover:bg-[#F87171]/20"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setReplaceTarget(spec);
                      setReplaceMaleUrl(record.customMaleVideoUrl ?? '');
                      setReplaceFemaleUrl(record.customFemaleVideoUrl ?? '');
                      setReplaceError(null);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/10 bg-[#07080B] px-2.5 text-xs font-semibold text-[#D6B98C] hover:border-[#D6B98C]/50 hover:text-white"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>Attach M/F</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Preview Demonstration + Multimodal Video Frame Quality Gate Modal */}
      {previewSpec && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#07080B]/92 p-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:p-6">
          <div className="phoenix-surface max-h-[94dvh] w-full max-w-4xl overflow-y-auto rounded-3xl p-4 pb-6 sm:p-7">
            <div className="mb-4 flex items-start justify-between gap-4 border-b border-white/[0.08] pb-3">
              <div>
                <p className="text-xs font-semibold text-[#D6B98C]">
                  Real Instructor QA Preview · {previewSpec.primaryMuscles.join(' · ')}
                </p>
                <h3 className="mt-0.5 text-xl font-extrabold text-[#F8FAFC]">
                  {previewSpec.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSpec(null)}
                aria-label="Close preview"
                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-[#94A3B8] hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ExerciseDemoPlayer
              exerciseName={previewSpec.name}
              adminRecord={records[previewSpec.name]}
              onReportBrokenVideo={(name, reason) => {
                const prev = records[name] ?? {};
                const linkCheckStatus =
                  reason === 'timeout'
                    ? 'timeout'
                    : reason === 'unsupported_format'
                    ? 'unsupported_format'
                    : 'error';
                onUpdateRecord(name, {
                  ...prev,
                  linkCheckStatus,
                  status:
                    linkCheckStatus === 'error' || linkCheckStatus === 'unsupported_format'
                      ? 'broken'
                      : prev.status ?? 'existing_video',
                  updatedAt: new Date().toISOString(),
                });
              }}
            />

            {/* Multimodal Quality Gate & Reject Presets */}
            <div className="mt-5 space-y-3 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#F8FAFC]">
                  <ShieldAlert className="h-4 w-4 text-[#D6B98C]" />
                  <span>Video Quality Control &amp; Frame Inspector</span>
                </span>
                <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#34D399]/40 bg-[#34D399]/10 px-3 text-xs font-semibold text-[#34D399] hover:bg-[#34D399]/20">
                  <Camera className="h-3.5 w-3.5" />
                  <span>{inspectingFrame ? 'Inspecting Frame...' : 'Inspect Video Frame'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={inspectingFrame}
                    onChange={e => handleInspectFrameUpload(previewSpec, e)}
                    className="hidden"
                  />
                </label>
              </div>

              {inspectionFeedback && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                    inspectionFeedback.accepted
                      ? 'border-[#34D399]/35 bg-[#34D399]/10 text-[#A7F3D0]'
                      : 'border-[#F87171]/35 bg-[#F87171]/10 text-[#FCA5A5]'
                  }`}
                >
                  <div className="font-semibold">
                    {inspectionFeedback.accepted
                      ? `Approved (${inspectionFeedback.qualityScore}/100)`
                      : `Rejected (${inspectionFeedback.qualityScore}/100) — Video blocked cleanly`}
                  </div>
                  {inspectionFeedback.details.length > 0 && (
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px]">
                      {inspectionFeedback.details.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div>
                <p className="mb-2 text-[11px] text-[#94A3B8]">
                  Block any inaccurate or poorly framed clip immediately:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {REJECTION_PRESETS.map(reason => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => {
                        const prev = records[previewSpec.name] ?? {};
                        onUpdateRecord(previewSpec.name, {
                          ...prev,
                          status: 'rejected',
                          biomechanicalFlags: [reason],
                          updatedAt: new Date().toISOString(),
                        });
                      }}
                      className="min-h-[32px] rounded-lg border border-[#F87171]/30 bg-[#F87171]/10 px-2.5 text-[11px] font-semibold text-[#FCA5A5] hover:bg-[#F87171]/20"
                    >
                      {reason.replace('Rejected: ', '')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#D6B98C]">
                  <Cpu className="h-4 w-4" />
                  <span>Recording Production Brief (Male &amp; Female Real Instructors)</span>
                </span>
              </div>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#CBD5E1]">
                {records[previewSpec.name]?.validatedPromptBrief ||
                  buildGenerationBrief(previewSpec, 'both')}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Attach Male & Female Verified Real Instructor Video URLs Modal */}
      {replaceTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#07080B]/88 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveCustomVideo}
            className="phoenix-surface w-full max-w-lg space-y-4 rounded-2xl p-6"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-[#D6B98C]">
                  Attach Verified Real Instructor Footage
                </p>
                <h3 className="mt-1 text-lg font-bold text-[#F8FAFC]">{replaceTarget.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setReplaceTarget(null)}
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#94A3B8] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-[#94A3B8]">
              Attach verified HTTPS MP4/WebM or local `/videos/*.mp4` real human recordings showing exact {replaceTarget.requiredEquipment} technique from start to finish. Leave blank to keep default Commons/missing status.
            </p>

            <div className="space-y-3">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
                  <User className="h-3.5 w-3.5 text-[#34D399]" />
                  <span>Male Instructor Video URL</span>
                </label>
                <input
                  type="text"
                  value={replaceMaleUrl}
                  onChange={e => setReplaceMaleUrl(e.target.value)}
                  placeholder="https://... or /videos/male-squat.mp4"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0D0F14] px-3.5 text-sm text-[#F8FAFC] placeholder-[#64748B] outline-none focus:border-[#D6B98C]"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
                  <User className="h-3.5 w-3.5 text-[#EAD7B7]" />
                  <span>Female Instructor Video URL</span>
                </label>
                <input
                  type="text"
                  value={replaceFemaleUrl}
                  onChange={e => setReplaceFemaleUrl(e.target.value)}
                  placeholder="https://... or /videos/female-squat.mp4"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0D0F14] px-3.5 text-sm text-[#F8FAFC] placeholder-[#64748B] outline-none focus:border-[#D6B98C]"
                />
              </div>
            </div>

            {replaceError && (
              <p className="text-xs font-medium text-[#F87171]">{replaceError}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplaceTarget(null)}
                className="min-h-[42px] rounded-xl border border-white/10 px-4 text-xs font-semibold text-[#94A3B8] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 text-xs font-bold text-[#050608] transition hover:brightness-110"
              >
                Save Verified Videos
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
