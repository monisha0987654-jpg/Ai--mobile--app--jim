import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FlaskConical,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { Profile } from '@/types/database';
import type {
  ContinuousValidationReport,
  EvidenceDomain,
  NutritionalValidationReport,
  ProfessionalReviewItem,
  SafetyScreeningEvaluation,
  SafetyScreeningProfile,
} from '@/types/safety';
import { EVIDENCE_LIBRARY, EVIDENCE_STRENGTH_META } from '@/lib/evidence-library';
import { getGovernanceCertificationSummary } from '@/lib/professional-review';
import {
  runSafetyValidationSuite,
  type SafetyValidationSuiteResult,
} from '@/lib/validation-test-suite';

export interface SafetyGovernanceStudioProps {
  profile: Profile;
  safetyScreening: SafetyScreeningProfile;
  safetyEvaluation: SafetyScreeningEvaluation;
  professionalReviews: ProfessionalReviewItem[];
  todaysValidation?: ContinuousValidationReport | null;
  nutritionReport?: NutritionalValidationReport | null;
  onOpenSafetyScreening: () => void;
  onUpdateProfessionalReview: (nextItem: ProfessionalReviewItem) => void;
}

type StudioSubTab =
  | 'safety_clearance'
  | 'evidence_library'
  | 'professional_review'
  | 'qa_suite';

export const SafetyGovernanceStudio: React.FC<SafetyGovernanceStudioProps> = ({
  profile,
  safetyScreening,
  safetyEvaluation,
  professionalReviews,
  todaysValidation,
  nutritionReport,
  onOpenSafetyScreening,
  onUpdateProfessionalReview,
}) => {
  const [subTab, setSubTab] = useState<StudioSubTab>('safety_clearance');
  const [evidenceSearch, setEvidenceSearch] = useState('');
  const [evidenceDomain, setEvidenceDomain] = useState<EvidenceDomain | 'all'>('all');
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [reviewerNameDraft, setReviewerNameDraft] = useState('');
  const [reviewerCredDraft, setReviewerCredDraft] = useState('');
  const [reviewNotesDraft, setReviewNotesDraft] = useState('');
  const [qaResult, setQaResult] = useState<SafetyValidationSuiteResult | null>(null);

  const govSummary = useMemo(
    () => getGovernanceCertificationSummary(professionalReviews),
    [professionalReviews],
  );

  const filteredEvidence = useMemo(() => {
    const q = evidenceSearch.trim().toLowerCase();
    return EVIDENCE_LIBRARY.filter(ref => {
      if (evidenceDomain !== 'all' && ref.domain !== evidenceDomain) return false;
      if (!q) return true;
      return (
        ref.title.toLowerCase().includes(q) ||
        ref.organizationOrAuthors.toLowerCase().includes(q) ||
        ref.scope.toLowerCase().includes(q) ||
        ref.keyThresholds.toLowerCase().includes(q)
      );
    });
  }, [evidenceSearch, evidenceDomain]);

  const startEditingReview = (item: ProfessionalReviewItem) => {
    setEditingReviewId(item.id);
    setReviewerNameDraft(item.reviewerName ?? '');
    setReviewerCredDraft(item.reviewerCredentialId ?? '');
    setReviewNotesDraft(item.reviewNotes ?? '');
  };

  const commitReviewAction = (
    item: ProfessionalReviewItem,
    nextStatus: ProfessionalReviewItem['status'],
  ) => {
    const now = new Date().toISOString();
    onUpdateProfessionalReview({
      ...item,
      status: nextStatus,
      reviewerName:
        nextStatus === 'pending_review' ? null : reviewerNameDraft.trim() || 'Credentialed Reviewer',
      reviewerCredentialId:
        nextStatus === 'pending_review' ? null : reviewerCredDraft.trim() || 'ID Recorded',
      reviewedAt: nextStatus === 'pending_review' ? null : now,
      reviewNotes: nextStatus === 'pending_review' ? '' : reviewNotesDraft.trim(),
    });
    setEditingReviewId(null);
  };

  const handleRunQaSuite = () => {
    setQaResult(runSafetyValidationSuite());
  };

  return (
    <div className="space-y-5">
      {/* Top Clinical & Evidence Governance Strip */}
      <div className="rounded-2xl border border-white/10 bg-[#0D0F14] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#D6B98C]">
            <span>Clinical Safety & Evidence Governance</span>
            <span aria-hidden="true">·</span>
            <span>{govSummary.approvedCount}/{govSummary.total} Modules Signed Off</span>
            <span aria-hidden="true">·</span>
            <span>{safetyScreening.completedAt ? 'PAR-Q+ Completed' : 'PAR-Q+ Pending'}</span>
          </div>
          <h3 className="text-lg font-bold text-white tracking-tight">
            {govSummary.bannerHeadline}
          </h3>
          <p className="text-xs text-white/65 max-w-3xl leading-relaxed">
            {govSummary.bannerDetail}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSafetyScreening}
          className="px-4 py-2.5 rounded-xl bg-[#D6B98C] text-[#07080B] text-xs font-semibold hover:bg-[#EAD7B7] transition-colors whitespace-nowrap shrink-0 self-start lg:self-center"
        >
          Update PAR-Q+ Screening
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
        {(
          [
            { id: 'safety_clearance', label: 'Safety & Validation', icon: ShieldCheck },
            { id: 'evidence_library', label: 'Evidence Library', icon: BookOpen },
            { id: 'professional_review', label: 'Professional Review', icon: ClipboardCheck },
            { id: 'qa_suite', label: 'Safety Verification', icon: FlaskConical },
          ] as const
        ).map(tab => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#D6B98C] text-[#07080B]'
                  : 'bg-[#12151E] text-white/75 border border-white/10 hover:border-white/25'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: Safety & Continuous Validation Readout */}
      {subTab === 'safety_clearance' && (
        <div className="space-y-4">
          {/* Active Clinical Clearance Card */}
          <div
            className={`rounded-2xl border p-5 space-y-3 ${
              safetyEvaluation.tier === 'clinical_supervision_required'
                ? 'border-rose-500/35 bg-rose-500/10'
                : safetyEvaluation.tier === 'modified_joint_safe'
                ? 'border-[#D6B98C]/35 bg-[#D6B98C]/10'
                : 'border-emerald-500/30 bg-emerald-500/10'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {safetyEvaluation.tier === 'clinical_supervision_required' ? (
                  <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
                ) : safetyEvaluation.tier === 'modified_joint_safe' ? (
                  <AlertTriangle className="w-5 h-5 text-[#D6B98C] shrink-0" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                )}
                <div>
                  <h4 className="text-sm font-semibold text-white">
                    {safetyEvaluation.tier === 'clinical_supervision_required'
                      ? 'Medical Clearance Required'
                      : safetyEvaluation.tier === 'modified_joint_safe'
                      ? 'Modified Joint-Safe Guardrails Active'
                      : 'Unrestricted Training & Fuel Cleared'}
                  </h4>
                  <p className="text-xs text-white/70 mt-0.5">{safetyEvaluation.referralSummary}</p>
                </div>
              </div>
              <span className="text-xs font-mono-tabular text-white/60 whitespace-nowrap shrink-0">
                Age {profile.age ?? 28} · {profile.goal.replace(/_/g, ' ')}
              </span>
            </div>

            {safetyEvaluation.exerciseGuardrails.length > 0 && (
              <div className="pt-2 border-t border-white/10">
                <p className="text-xs font-medium text-white/80 mb-1.5">Active Training Guardrails</p>
                <ul className="text-xs text-white/70 space-y-1 list-disc pl-4">
                  {safetyEvaluation.exerciseGuardrails.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
            )}

            {safetyEvaluation.nutritionGuardrails.length > 0 && (
              <div className="pt-2 border-t border-white/10">
                <p className="text-xs font-medium text-white/80 mb-1.5">Active Nutrition Guardrails</p>
                <ul className="text-xs text-white/70 space-y-1 list-disc pl-4">
                  {safetyEvaluation.nutritionGuardrails.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Workout Continuous Validation Audit */}
            <div className="rounded-2xl border border-white/10 bg-[#0D0F14] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">Today’s Workout Validation Audit</h4>
                <span className="text-xs font-mono-tabular text-emerald-300">
                  {todaysValidation ? todaysValidation.status.replace(/_/g, ' ') : 'Not Run'}
                </span>
              </div>

              {todaysValidation ? (
                <>
                  <p className="text-xs text-white/65">
                    Goal Path: <span className="text-white font-medium">{todaysValidation.goalSpecLabel}</span>
                    {' · '}Recovery Conflicts: <span className="font-mono-tabular text-white">{todaysValidation.recoveryConflictsDetected}</span>
                  </p>

                  {todaysValidation.remediationsApplied.length > 0 ? (
                    <ul className="text-xs text-[#F3E6CE] space-y-1.5 list-disc pl-4">
                      {todaysValidation.remediationsApplied.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-emerald-300/90">
                      All prescribed movements, set volumes, rest windows, and recovery spacing passed cleanly without overrides.
                    </p>
                  )}

                  {Object.keys(todaysValidation.weeklyMuscleSetEstimates).length > 0 && (
                    <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2 text-xs">
                      {Object.entries(todaysValidation.weeklyMuscleSetEstimates).map(([muscle, sets]) => (
                        <div key={muscle} className="flex items-center justify-between text-white/75">
                          <span className="capitalize">{muscle}</span>
                          <span className="font-mono-tabular text-white">{sets} sets/wk</span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs text-white/55">
                  Open Today or Workouts to inspect live exercise validation telemetry.
                </p>
              )}
            </div>

            {/* ICMR-NIN Nutrition Validation Audit */}
            <div className="rounded-2xl border border-white/10 bg-[#0D0F14] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">ICMR-NIN Nutrition & Uncertainty Bands</h4>
                <span className="text-xs font-mono-tabular text-[#D6B98C]">
                  {nutritionReport ? nutritionReport.status.replace(/_/g, ' ') : 'Pending'}
                </span>
              </div>

              {nutritionReport ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-white/55">EER Maintenance Band</p>
                      <p className="font-mono-tabular text-white font-semibold mt-0.5">
                        {nutritionReport.eerRange.min}–{nutritionReport.eerRange.max} kcal
                      </p>
                    </div>
                    <div>
                      <p className="text-white/55">Safe Goal Calorie Band</p>
                      <p className="font-mono-tabular text-[#D6B98C] font-semibold mt-0.5">
                        {nutritionReport.calorieTargetRange.min}–{nutritionReport.calorieTargetRange.max} kcal
                      </p>
                    </div>
                    <div>
                      <p className="text-white/55">Protein Adequacy Band</p>
                      <p className="font-mono-tabular text-white font-semibold mt-0.5">
                        {nutritionReport.proteinTargetRange.min}–{nutritionReport.proteinTargetRange.max} g/day
                      </p>
                    </div>
                    <div>
                      <p className="text-white/55">Fluid Intake Band</p>
                      <p className="font-mono-tabular text-white font-semibold mt-0.5">
                        {nutritionReport.hydrationRange.min}–{nutritionReport.hydrationRange.max} ml
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/10 text-xs text-white/75 flex flex-wrap gap-3">
                    <span className="font-mono-tabular">
                      Fibre: {nutritionReport.estimatedDailyFiberG}g / {nutritionReport.fiberTargetRange.min}–{nutritionReport.fiberTargetRange.max}g
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      Food Groups: {nutritionReport.foodGroupDiversityScore}/6 ICMR-NIN
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Allergens Enforced: {nutritionReport.enforcedAllergens.length}
                    </span>
                  </div>

                  {nutritionReport.guidanceNotes.length > 0 && (
                    <p className="text-xs text-white/65 leading-relaxed">
                      {nutritionReport.guidanceNotes[0]}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-white/55">
                  Daily Fuel metrics populate live uncertainty ranges automatically.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: Source Transparency & Evidence Library */}
      {subTab === 'evidence_library' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={evidenceSearch}
                onChange={e => setEvidenceSearch(e.target.value)}
                placeholder="Search guidelines, ICMR-NIN, PAR-Q+, PROT-AGE..."
                className="w-full rounded-xl border border-white/15 bg-[#12151E] pl-9 pr-3.5 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#D6B98C]/60"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'workout', 'nutrition', 'safety', 'hydration', 'recovery'] as const).map(dom => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => setEvidenceDomain(dom)}
                  className={`px-3 py-1.5 rounded-lg text-xs capitalize transition-colors whitespace-nowrap shrink-0 ${
                    evidenceDomain === dom
                      ? 'bg-[#D6B98C] text-[#07080B] font-semibold'
                      : 'bg-[#12151E] text-white/70 border border-white/10 hover:border-white/25'
                  }`}
                >
                  {dom}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredEvidence.map(ref => {
              const strength = EVIDENCE_STRENGTH_META[ref.evidenceStrength];
              return (
                <article
                  key={ref.id}
                  className="rounded-2xl border border-white/10 bg-[#0D0F14] p-4 sm:p-5 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
                    <span className="font-semibold" style={{ color: strength.color }}>
                      {strength.label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{ref.domain}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">Published {ref.publicationDate}</span>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-semibold text-white">{ref.title}</h4>
                      <p className="text-xs text-white/65 mt-0.5">{ref.organizationOrAuthors}</p>
                    </div>
                    <a
                      href={ref.referenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#D6B98C] hover:text-[#EAD7B7] whitespace-nowrap shrink-0"
                    >
                      <span>Source</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <p className="text-xs text-white/75 leading-relaxed">{ref.scope}</p>
                  <p className="text-xs text-emerald-200/90 leading-relaxed">
                    Thresholds Enforced: {ref.keyThresholds}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: Professional Review Workflow */}
      {subTab === 'professional_review' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#D6B98C]/30 bg-[#D6B98C]/10 p-4 grid grid-cols-3 gap-4 text-center sm:text-left">
            <div>
              <p className="text-xs text-white/65">Approved Modules</p>
              <p className="text-lg font-bold font-mono-tabular text-emerald-300 mt-0.5">
                {govSummary.approvedCount} / {govSummary.total}
              </p>
            </div>
            <div>
              <p className="text-xs text-white/65">Pending Review</p>
              <p className="text-lg font-bold font-mono-tabular text-[#D6B98C] mt-0.5">
                {govSummary.pendingCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-white/65">Changes Requested</p>
              <p className="text-lg font-bold font-mono-tabular text-rose-300 mt-0.5">
                {govSummary.changesRequestedCount}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {professionalReviews.map(item => {
              const isEditing = editingReviewId === item.id;
              const statusLabel =
                item.status === 'approved'
                  ? 'Sign-Off Recorded'
                  : item.status === 'changes_requested'
                  ? 'Changes Requested'
                  : 'Pending Professional Review';
              const statusClass =
                item.status === 'approved'
                  ? 'text-emerald-300'
                  : item.status === 'changes_requested'
                  ? 'text-rose-300'
                  : 'text-[#D6B98C]';

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-white/10 bg-[#0D0F14] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
                        <span className={`font-semibold ${statusClass}`}>{statusLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.requiredReviewerRole}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-white">{item.title}</h4>
                      <p className="text-xs text-white/70 leading-relaxed">{item.summary}</p>
                      <p className="text-[11px] text-white/55">{item.scopeDescription}</p>
                    </div>

                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditingReview(item)}
                        className="px-3.5 py-2 rounded-lg border border-white/15 bg-[#12151E] text-xs font-medium text-white hover:border-[#D6B98C]/50 transition-colors whitespace-nowrap shrink-0 self-start"
                      >
                        Inspect & Record Review
                      </button>
                    )}
                  </div>

                  {item.reviewerName && !isEditing && (
                    <p className="text-xs text-white/70 pt-2 border-t border-white/10">
                      Reviewer: <span className="text-white font-medium">{item.reviewerName}</span>
                      {item.reviewerCredentialId ? ` · Credential: ${item.reviewerCredentialId}` : ''}
                      {item.reviewedAt ? ` · ${item.reviewedAt.slice(0, 10)}` : ''}
                      {item.reviewNotes ? ` — "${item.reviewNotes}"` : ''}
                    </p>
                  )}

                  {isEditing && (
                    <div className="pt-3 border-t border-white/10 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={reviewerNameDraft}
                          onChange={e => setReviewerNameDraft(e.target.value)}
                          placeholder="Reviewer full name (e.g., Dr. Kavita Nair, RD)"
                          className="rounded-lg border border-white/15 bg-[#12151E] px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#D6B98C]/60"
                        />
                        <input
                          type="text"
                          value={reviewerCredDraft}
                          onChange={e => setReviewerCredDraft(e.target.value)}
                          placeholder="License / Credential ID (CSCS, RD, ACSM-EP)"
                          className="rounded-lg border border-white/15 bg-[#12151E] px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#D6B98C]/60"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={reviewNotesDraft}
                        onChange={e => setReviewNotesDraft(e.target.value)}
                        placeholder="Audit notes, clinical caveats, or revision instructions..."
                        className="w-full rounded-lg border border-white/15 bg-[#12151E] px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#D6B98C]/60"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => commitReviewAction(item, 'approved')}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 transition-colors whitespace-nowrap shrink-0"
                        >
                          Record Approval Sign-Off
                        </button>
                        <button
                          type="button"
                          onClick={() => commitReviewAction(item, 'changes_requested')}
                          className="px-3.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 transition-colors whitespace-nowrap shrink-0"
                        >
                          Request Changes
                        </button>
                        <button
                          type="button"
                          onClick={() => commitReviewAction(item, 'pending_review')}
                          className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-white/75 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                        >
                          Reset Pending
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingReviewId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs text-white/60 hover:text-white transition-colors ml-auto whitespace-nowrap shrink-0"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: Automated Safety & Scientific Verification */}
      {subTab === 'qa_suite' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-[#0D0F14] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-white">
                Automated Safety &amp; Scientific Logic Verification
              </h4>
              <p className="text-xs text-white/65 max-w-2xl leading-relaxed">
                Runs deterministic checks across beginner ceilings, Strength vs. Hypertrophy differentiation, Healthy Ageing + PROT-AGE, knee/back injuries, pregnancy/cardiac/ED clinical blocks, allergen filtering, and fatigue remediation.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunQaSuite}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-[#07080B] text-xs font-semibold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Run Safety Verification</span>
            </button>
          </div>

          {qaResult ? (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-4 flex items-center justify-between ${
                  qaResult.allPassed
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
                    : 'border-rose-500/35 bg-rose-500/10 text-rose-100'
                }`}
              >
                <div className="flex items-center gap-2.5 text-sm font-semibold">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>
                    {qaResult.allPassed
                      ? `All ${qaResult.totalTests} Safety & Evidence Assertions Passed`
                      : `${qaResult.passedCount}/${qaResult.totalTests} Passed (${qaResult.failedCount} Failed)`}
                  </span>
                </div>
                <span className="text-xs font-mono-tabular text-white/65">
                  {qaResult.ranAt.slice(0, 19).replace('T', ' ')} UTC
                </span>
              </div>

              {qaResult.cases.map(c => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-white/10 bg-[#0D0F14] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          c.passed ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {c.passed ? 'PASS' : 'FAIL'}
                      </span>
                      <span aria-hidden="true" className="text-white/30">·</span>
                      <span className="text-xs font-semibold text-white">{c.name}</span>
                    </div>
                    <span className="text-[11px] capitalize text-white/55">{c.domain}</span>
                  </div>

                  {c.details.length > 0 && (
                    <ul className="text-xs text-white/70 space-y-1 list-disc pl-4">
                      {c.details.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  )}
                  {c.failures.length > 0 && (
                    <ul className="text-xs text-rose-300 space-y-1 list-disc pl-4">
                      {c.failures.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#0D0F14] p-6 text-center text-xs text-white/60">
              Click &ldquo;Run Safety Verification&rdquo; above to verify all active training, safety, and nutrition rules.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
