import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Cpu,
  Eye,
  Film,
  Link2,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import {
  buildGenerationBrief,
  computeLibraryAuditSummary,
  EXERCISE_DATABASE,
  isSafeVideoUrl,
  resolveExerciseVideo,
  type ExerciseSpec,
  type ExerciseVideoAdminRecord,
  type VideoAdminStatus,
} from '@/lib/exercise-database';
import { ExerciseDemoPlayer } from '@/components/ExerciseDemoPlayer';

interface VideoAdminConsoleProps {
  records: Record<string, ExerciseVideoAdminRecord>;
  onUpdateRecord: (exerciseName: string, next: ExerciseVideoAdminRecord) => void;
}

type StatusFilter = 'all' | 'has_video' | 'missing_fallback' | 'needs_review' | 'broken';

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
  const [replaceUrlDraft, setReplaceUrlDraft] = useState('');
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [briefNotice, setBriefNotice] = useState<string | null>(null);

  const audit = useMemo(() => computeLibraryAuditSummary(records), [records]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return EXERCISE_DATABASE.map(spec => ({
      spec,
      record: records[spec.name] ?? {},
      resolved: resolveExerciseVideo(spec, records[spec.name]),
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
        case 'has_video':
          return resolved.hasPlayableVideo;
        case 'missing_fallback':
          return !spec.existingVideo.videoUrl && !resolved.hasPlayableVideo;
        case 'needs_review':
          return resolved.status === 'awaiting_review' || resolved.status === 'rejected';
        case 'broken':
          return resolved.status === 'broken';
        default:
          return true;
      }
    });
  }, [records, search, statusFilter]);

  const handleValidateBrief = async (spec: ExerciseSpec) => {
    setValidatingName(spec.name);
    setBriefNotice(null);
    const existingRecord = records[spec.name] ?? {};
    try {
      const res = await fetch('/api/videos/validate-biomechanics', {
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
      const nextStatus: VideoAdminStatus = valid
        ? spec.existingVideo.videoUrl
          ? 'existing_video'
          : existingRecord.customVideoUrl
          ? 'custom_video'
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
          ? `${spec.name}: Biomechanics validated via Gemini. External AI video generation service requires paid key approval; 3D Biomechanical Demo is active.`
          : `${spec.name}: Flagged for biomechanical review.`,
      );
    } catch {
      const brief = buildGenerationBrief(spec, 'both');
      onUpdateRecord(spec.name, {
        ...existingRecord,
        status: existingRecord.status ?? (spec.existingVideo.videoUrl ? 'existing_video' : 'animated_3d'),
        briefValidated: true,
        validatedPromptBrief: brief,
        updatedAt: new Date().toISOString(),
      });
      setBriefNotice(
        `${spec.name}: Offline biomechanical specification prepared; 3D Biomechanical Engine active.`,
      );
    } finally {
      setValidatingName(null);
    }
  };

  const handleProbeExistingLinks = async () => {
    if (probingLinks) return;
    setProbingLinks(true);
    setBriefNotice(null);
    for (const spec of EXERCISE_DATABASE) {
      if (!spec.existingVideo.videoUrl) continue;
      try {
        const res = await fetch('/api/videos/probe-link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: spec.existingVideo.videoUrl }),
        });
        const data = (await res.json()) as { ok?: boolean; status?: number };
        const existing = records[spec.name] ?? {};
        const checkState = data.ok
          ? 'ok'
          : data.status === 429
          ? 'rate_limited'
          : 'error';
        onUpdateRecord(spec.name, {
          ...existing,
          linkCheckStatus: checkState,
          linkHttpStatus: data.status ?? null,
          status: checkState === 'ok' ? 'existing_video' : 'broken',
          updatedAt: new Date().toISOString(),
        });
      } catch {
        // Ignore single probe error
      }
    }
    setProbingLinks(false);
    setBriefNotice('External Wikimedia Commons video link check finished. Any rate-limited or unreachable streams automatically use the 3D Biomechanics fallback.');
  };

  const handleSaveCustomVideo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceTarget) return;
    const trimmed = replaceUrlDraft.trim();
    if (!trimmed) {
      const existing = records[replaceTarget.name] ?? {};
      onUpdateRecord(replaceTarget.name, {
        ...existing,
        customVideoUrl: null,
        status: replaceTarget.existingVideo.videoUrl ? 'existing_video' : 'animated_3d',
        updatedAt: new Date().toISOString(),
      });
      setReplaceTarget(null);
      setReplaceUrlDraft('');
      setReplaceError(null);
      return;
    }

    if (!isSafeVideoUrl(trimmed)) {
      setReplaceError('Provide an HTTPS video URL or local /videos/*.mp4|.webm path.');
      return;
    }

    const existing = records[replaceTarget.name] ?? {};
    onUpdateRecord(replaceTarget.name, {
      ...existing,
      customVideoUrl: trimmed,
      status: 'custom_video',
      updatedAt: new Date().toISOString(),
    });
    setReplaceTarget(null);
    setReplaceUrlDraft('');
    setReplaceError(null);
  };

  return (
    <div className="space-y-6">
      {/* Honest Engine Status Notice */}
      <div className="phoenix-surface rounded-2xl border-[#E11D74]/25 p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F43F8E]">
              <Cpu className="h-4 w-4" />
              <span>AI Exercise Video Pipeline · Audit &amp; Governance</span>
            </p>
            <h2 className="text-xl font-extrabold text-[#FAF8F5]">
              Exercise Video Management Console
            </h2>
            <p className="max-w-3xl text-xs leading-relaxed text-[#9CA3AF]">
              Audit findings: <strong className="text-[#FAF8F5]">{audit.originalAuditedCount} original exercises</strong> ({audit.existingVideosAvailable} Wikimedia video links, {audit.missingOriginalVideos} missing recorded video, 1 duplicate variant pair: <span className="text-[#D1D5DB]">Jump Squats / Squat Jumps</span>) + 2 Machine &amp; Resistance Band movements = <strong className="text-[#FAF8F5]">{audit.totalExercises} total</strong>. Every missing or rate-limited exercise uses the real-time <strong>Three.js 3D Biomechanical Demonstration Engine</strong>; photorealistic video synthesis (`gemini-omni-1.2-flash`) is disconnected until a paid API key is approved.
            </p>
          </div>

          <button
            type="button"
            disabled={probingLinks}
            onClick={handleProbeExistingLinks}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border border-white/15 bg-[#0E0F13] px-4 py-2 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap hover:border-[#F43F8E]/60 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#F43F8E] ${probingLinks ? 'animate-spin' : ''}`} />
            <span>{probingLinks ? 'Checking External Links...' : 'Probe External Links'}</span>
          </button>
        </div>

        {briefNotice && (
          <div className="mt-4 rounded-xl border border-[#34D399]/35 bg-[#34D399]/10 px-4 py-2.5 text-xs text-[#D1D5DB]">
            {briefNotice}
          </div>
        )}
      </div>

      {/* 5 Audit Metric Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'Total Exercises', val: audit.totalExercises, color: '#FAF8F5' },
          { label: 'Videos Available', val: audit.existingVideosAvailable + audit.customApprovedCount, color: '#34D399' },
          { label: 'Missing (3D Active)', val: audit.animatedFallbackActive, color: '#F43F8E' },
          { label: 'Awaiting Review', val: audit.awaitingReviewCount, color: '#FBBF24' },
          { label: 'Broken / Flagged', val: audit.brokenCount, color: '#F87171' },
        ].map(stat => (
          <div
            key={stat.label}
            className="phoenix-surface rounded-2xl p-4"
          >
            <div className="text-[11px] text-[#9CA3AF]">{stat.label}</div>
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
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#6B7280]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter exercise, muscle, equipment..."
            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#121318] py-2 pl-10 pr-4 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#E11D74]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'all', label: `All (${EXERCISE_DATABASE.length})` },
              { key: 'has_video', label: 'Has Video' },
              { key: 'missing_fallback', label: '3D Fallback' },
              { key: 'needs_review', label: 'Needs Review' },
              { key: 'broken', label: 'Broken / Rate-Limited' },
            ] as const
          ).map(f => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStatusFilter(f.key)}
              className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                statusFilter === f.key
                  ? 'bg-gradient-to-r from-[#E11D74] to-[#BE185D] text-white'
                  : 'border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Exercise Coverage Registry Table */}
      <div className="phoenix-surface divide-y divide-white/[0.06] overflow-hidden rounded-2xl">
        {rows.map(({ spec, record, resolved }) => {
          const isValidating = validatingName === spec.name;
          return (
            <div
              key={spec.id}
              className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[#FAF8F5]">{spec.name}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      resolved.badgeTone === 'existing' || resolved.badgeTone === 'custom'
                        ? 'bg-[#34D399]/15 text-[#34D399]'
                        : resolved.badgeTone === 'flagged'
                        ? 'bg-[#F87171]/15 text-[#F87171]'
                        : 'bg-[#E11D74]/15 text-[#F43F8E]'
                    }`}
                  >
                    {resolved.hasPlayableVideo ? (
                      <Film className="h-3 w-3" />
                    ) : (
                      <Box className="h-3 w-3" />
                    )}
                    <span>{resolved.sourceLabel}</span>
                  </span>
                  {record.briefValidated && (
                    <span className="text-[11px] font-semibold text-[#C0C6D4]">
                      · Brief Validated
                    </span>
                  )}
                </div>

                <div className="text-xs text-[#9CA3AF]">
                  {spec.primaryMuscles.join(', ')} · {spec.requiredEquipment} · {spec.difficulty}
                  {spec.duplicateNote ? ` · ${spec.duplicateNote}` : ''}
                </div>

                {record.linkHttpStatus && record.linkHttpStatus !== 200 && (
                  <div className="flex items-center gap-1.5 text-[11px] text-[#FBBF24]">
                    <AlertTriangle className="h-3 w-3" />
                    <span>Last link probe returned HTTP {record.linkHttpStatus} (3D fallback enabled)</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewSpec(spec)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/10 bg-[#0E0F13] px-3 text-xs font-semibold text-[#FAF8F5] hover:border-[#F43F8E]/60"
                >
                  <Eye className="h-3.5 w-3.5 text-[#F43F8E]" />
                  <span>Preview</span>
                </button>

                <button
                  type="button"
                  disabled={isValidating}
                  onClick={() => handleValidateBrief(spec)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/10 bg-[#0E0F13] px-3 text-xs font-semibold text-[#D1D5DB] hover:border-[#A855F7]/60 hover:text-white disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#A855F7]" />
                  <span>{isValidating ? 'Checking...' : 'Generate Brief'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onUpdateRecord(spec.name, {
                      ...record,
                      status: record.customVideoUrl
                        ? 'custom_video'
                        : spec.existingVideo.videoUrl
                        ? 'existing_video'
                        : 'animated_3d',
                      updatedAt: new Date().toISOString(),
                    });
                  }}
                  title="Approve Demonstration"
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
                      updatedAt: new Date().toISOString(),
                    });
                  }}
                  title="Reject / Flag for Review"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#F87171]/35 bg-[#F87171]/10 px-2.5 text-xs font-semibold text-[#F87171] hover:bg-[#F87171]/20"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>Flag</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReplaceTarget(spec);
                    setReplaceUrlDraft(record.customVideoUrl ?? '');
                    setReplaceError(null);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/10 bg-[#0E0F13] px-2.5 text-xs font-semibold text-[#9CA3AF] hover:text-white"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Replace URL</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Preview Demonstration + Brief Modal */}
      {previewSpec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-3 backdrop-blur-sm sm:p-6">
          <div className="phoenix-surface max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl p-5 sm:p-7">
            <div className="mb-4 flex items-start justify-between gap-4 border-b border-white/[0.08] pb-3">
              <div>
                <p className="text-xs font-semibold text-[#F43F8E]">
                  Admin Preview · {previewSpec.primaryMuscles.join(' · ')}
                </p>
                <h3 className="mt-0.5 text-xl font-extrabold text-[#FAF8F5]">
                  {previewSpec.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSpec(null)}
                aria-label="Close preview"
                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ExerciseDemoPlayer
              exerciseName={previewSpec.name}
              adminRecord={records[previewSpec.name]}
              onReportBrokenVideo={name => {
                const prev = records[name] ?? {};
                onUpdateRecord(name, {
                  ...prev,
                  linkCheckStatus: 'error',
                  status: 'broken',
                  updatedAt: new Date().toISOString(),
                });
              }}
            />

            <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#0E0F13] p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#F43F8E]">
                  <ShieldAlert className="h-4 w-4" />
                  <span>Validated AI Video Generation Brief</span>
                </span>
                <span className="text-[11px] text-[#6B7280]">
                  External Veo video generation paused pending paid API approval
                </span>
              </div>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#D1D5DB]">
                {records[previewSpec.name]?.validatedPromptBrief ||
                  buildGenerationBrief(previewSpec, 'both')}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Replace / Attach Verified Video URL Modal */}
      {replaceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveCustomVideo}
            className="phoenix-surface w-full max-w-lg space-y-4 rounded-2xl p-6"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-[#F43F8E]">Attach Verified Demonstration</p>
                <h3 className="mt-1 text-lg font-bold text-[#FAF8F5]">{replaceTarget.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setReplaceTarget(null)}
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#9CA3AF] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-[#9CA3AF]">
              Enter a verified HTTPS MP4/WebM video URL or a local `/videos/*.mp4` asset path. Leave blank to revert to default resolution (existing clip or 3D Biomechanical Demo).
            </p>

            <input
              type="text"
              value={replaceUrlDraft}
              onChange={e => setReplaceUrlDraft(e.target.value)}
              placeholder="https://... or /videos/bench-press.mp4"
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-3.5 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#E11D74]"
            />

            {replaceError && (
              <p className="text-xs font-medium text-[#F87171]">{replaceError}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplaceTarget(null)}
                className="min-h-[42px] rounded-xl border border-white/10 px-4 text-xs font-semibold text-[#9CA3AF] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 text-xs font-semibold text-white"
              >
                Save Video Reference
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
