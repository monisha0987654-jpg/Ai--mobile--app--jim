import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, HeartPulse, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import type { Profile } from '@/types/database';
import type { InjuryFlagKey } from '@/types/physique';
import type {
  ChronicConditionKey,
  MedicationFlagKey,
  SafetyScreeningProfile,
} from '@/types/safety';
import {
  ALLERGEN_AND_INTOLERANCE_OPTIONS,
  CHRONIC_CONDITION_OPTIONS,
  MEDICATION_FLAG_OPTIONS,
  evaluateSafetyScreening,
  normalizeSafetyScreening,
} from '@/lib/safety-screening';

interface SafetyScreeningModalProps {
  isOpen: boolean;
  screening: SafetyScreeningProfile;
  profile: Profile;
  injuries?: InjuryFlagKey[];
  onSave: (next: SafetyScreeningProfile) => void;
  onClose: () => void;
}

const PARQ_TOGGLES: {
  field: keyof Pick<
    SafetyScreeningProfile,
    | 'parqCardiacOrChestPain'
    | 'dizzinessOrSyncope'
    | 'pregnantOrPostpartum'
    | 'breastfeeding'
    | 'recentSurgeryOrAcuteInjury'
    | 'severeJointPain'
    | 'disorderedEatingHistory'
  >;
  title: string;
  detail: string;
}[] = [
  {
    field: 'parqCardiacOrChestPain',
    title: 'Chest pain, palpitations, or diagnosed cardiac condition',
    detail: 'Triggered at rest, during daily activity, or during physical exertion.',
  },
  {
    field: 'dizzinessOrSyncope',
    title: 'Unexplained dizziness, balance loss, or fainting episodes',
    detail: 'Any loss of balance or consciousness during or after movement.',
  },
  {
    field: 'pregnantOrPostpartum',
    title: 'Currently pregnant or early postpartum recovery (< 12 weeks)',
    detail: 'Pauses aggressive deficits and activates prenatal/postpartum medical review.',
  },
  {
    field: 'breastfeeding',
    title: 'Currently breastfeeding or lactating',
    detail: 'Maintains energy adequacy and disables automatic calorie deficits.',
  },
  {
    field: 'recentSurgeryOrAcuteInjury',
    title: 'Recent surgery or acute musculoskeletal injury',
    detail: 'Requires physiotherapist/physician clearance prior to unrestricted loading.',
  },
  {
    field: 'severeJointPain',
    title: 'Severe or worsening bone/joint pain during movement',
    detail: 'Automatically swaps out knee-shear, spinal-load, and high-impact movements.',
  },
  {
    field: 'disorderedEatingHistory',
    title: 'History of disordered eating or restrictive dieting harm',
    detail: 'Disables calorie-deficit prompts and prioritizes balanced recovery fuel.',
  },
];

export const SafetyScreeningModal: React.FC<SafetyScreeningModalProps> = ({
  isOpen,
  screening,
  profile,
  injuries = [],
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<SafetyScreeningProfile>(() =>
    normalizeSafetyScreening(screening, profile.food_preferences ?? []),
  );

  useEffect(() => {
    if (isOpen) {
      setDraft(normalizeSafetyScreening(screening, profile.food_preferences ?? []));
    }
  }, [isOpen, screening, profile.food_preferences]);

  const liveEval = useMemo(
    () => evaluateSafetyScreening(draft, profile, injuries),
    [draft, profile, injuries],
  );

  if (!isOpen) return null;

  const toggleCondition = (key: ChronicConditionKey) => {
    setDraft(prev => {
      if (key === 'none') {
        return { ...prev, diagnosedChronicConditions: ['none'] };
      }
      const filtered = prev.diagnosedChronicConditions.filter(k => k !== 'none');
      const exists = filtered.includes(key);
      const next = exists ? filtered.filter(k => k !== key) : [...filtered, key];
      return {
        ...prev,
        diagnosedChronicConditions: next.length > 0 ? next : ['none'],
      };
    });
  };

  const toggleMedication = (key: MedicationFlagKey) => {
    setDraft(prev => {
      if (key === 'none') {
        return { ...prev, medicationsAffectingExercise: ['none'] };
      }
      const filtered = prev.medicationsAffectingExercise.filter(k => k !== 'none');
      const exists = filtered.includes(key);
      const next = exists ? filtered.filter(k => k !== key) : [...filtered, key];
      return {
        ...prev,
        medicationsAffectingExercise: next.length > 0 ? next : ['none'],
      };
    });
  };

  const toggleAllergen = (key: string) => {
    setDraft(prev => {
      const exists = prev.allergiesAndIntolerances.includes(key);
      return {
        ...prev,
        allergiesAndIntolerances: exists
          ? prev.allergiesAndIntolerances.filter(k => k !== key)
          : [...prev.allergiesAndIntolerances, key],
      };
    });
  };

  const handleSave = () => {
    const now = new Date().toISOString();
    onSave({
      ...draft,
      completedAt: now,
      updatedAt: now,
    });
  };

  const tierTone =
    liveEval.tier === 'clinical_supervision_required'
      ? {
          bg: 'bg-rose-500/10 border-rose-500/35 text-rose-200',
          icon: <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />,
          label: 'Medical Clearance Required Before Unrestricted Training',
        }
      : liveEval.tier === 'modified_joint_safe'
      ? {
          bg: 'bg-[#D6B98C]/10 border-[#D6B98C]/35 text-[#F3E6CE]',
          icon: <AlertTriangle className="w-5 h-5 text-[#D6B98C] shrink-0" />,
          label: 'Modified Joint-Safe Progression Active',
        }
      : !draft.completedAt
      ? {
          bg: 'bg-[#D6B98C]/10 border-[#D6B98C]/35 text-[#F3E6CE]',
          icon: <ShieldCheck className="w-5 h-5 text-[#D6B98C] shrink-0" />,
          label: 'Complete & Save Screening to Personalize Nutrition Targets',
        }
      : {
          bg: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100',
          icon: <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />,
          label: 'Standard Evidence-Based Progression Cleared',
        };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="safety-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-white/15 bg-[#0D0F14] text-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#12151E]">
          <div>
            <p className="text-xs font-medium text-[#D6B98C] flex items-center gap-1.5">
              <HeartPulse className="w-4 h-4" />
              PAR-Q+ Pre-Participation Health & Allergen Screening
            </p>
            <h2 id="safety-modal-title" className="text-lg sm:text-xl font-bold tracking-tight mt-0.5">
              Clinical Readiness & Dietary Exclusion Guardrails
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close safety screening modal"
            className="p-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Live Evaluation Banner */}
          <div className={`rounded-xl border p-4 space-y-2 ${tierTone.bg}`}>
            <div className="flex items-center gap-2.5 font-semibold text-sm">
              {tierTone.icon}
              <span>{tierTone.label}</span>
            </div>
            <p className="text-xs text-white/80 leading-relaxed">{liveEval.referralSummary}</p>
            {liveEval.triggerReasons.length > 0 && (
              <ul className="text-xs text-white/75 space-y-1 pt-1 list-disc pl-4">
                {liveEval.triggerReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Section 1: PAR-Q+ Red Flags */}
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-white">1. Core Health & Readiness Screening</h3>
              <p className="text-xs text-white/60">
                Select any condition or symptom that currently applies. High-risk flags pause intense workouts and calorie deficits automatically.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PARQ_TOGGLES.map(item => {
                const active = Boolean(draft[item.field]);
                return (
                  <button
                    key={item.field}
                    type="button"
                    onClick={() => setDraft(prev => ({ ...prev, [item.field]: !active }))}
                    className={`text-left rounded-xl border p-3.5 transition-colors ${
                      active
                        ? 'border-rose-400/50 bg-rose-500/12 text-white'
                        : 'border-white/10 bg-[#12151E] text-white/80 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold leading-snug">{item.title}</span>
                      <span
                        className={`text-[11px] font-medium whitespace-nowrap shrink-0 px-2 py-0.5 rounded ${
                          active ? 'bg-rose-500/25 text-rose-200' : 'bg-white/10 text-white/60'
                        }`}
                      >
                        {active ? 'Yes' : 'No'}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/55 mt-1.5 leading-relaxed">{item.detail}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 2: Diagnosed Chronic Conditions */}
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-white">2. Diagnosed Chronic Conditions</h3>
              <p className="text-xs text-white/60">
                Renal, cardiovascular, or insulin-managed conditions apply tailored protein and RPE pacing guardrails.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CHRONIC_CONDITION_OPTIONS.map(opt => {
                const selected = draft.diagnosedChronicConditions.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleCondition(opt.key)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                      selected
                        ? 'border-[#D6B98C]/60 bg-[#D6B98C]/12 text-[#F3E6CE]'
                        : 'border-white/10 bg-[#12151E] text-white/75 hover:border-white/20'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <CheckCircle2 className="w-4 h-4 text-[#D6B98C] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 3: Medications Affecting Exercise */}
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-white">3. Medications Affecting Exercise Response</h3>
              <p className="text-xs text-white/60">
                Beta-blockers blunt heart rate response (RPE monitoring enforced); glucose-lowering medications require fueling coordination.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MEDICATION_FLAG_OPTIONS.map(opt => {
                const selected = draft.medicationsAffectingExercise.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleMedication(opt.key)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                      selected
                        ? 'border-[#D6B98C]/60 bg-[#D6B98C]/12 text-[#F3E6CE]'
                        : 'border-white/10 bg-[#12151E] text-white/75 hover:border-white/20'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <CheckCircle2 className="w-4 h-4 text-[#D6B98C] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 4: 9 Verified Food Allergens & Intolerances */}
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-white">4. Food Allergens & Intolerances (Strict Exclusion)</h3>
              <p className="text-xs text-white/60">
                Meals containing any checked allergen are blocked across Fuel, swaps, and nutrition validation.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {ALLERGEN_AND_INTOLERANCE_OPTIONS.map(opt => {
                const selected = draft.allergiesAndIntolerances.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleAllergen(opt.key)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                      selected
                        ? 'border-emerald-400/50 bg-emerald-500/12 text-emerald-100'
                        : 'border-white/10 bg-[#12151E] text-white/75 hover:border-white/20'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 5: Physician Clearance Confirmation & Notes */}
          <section className="space-y-3 pt-1 border-t border-white/10">
            <button
              type="button"
              onClick={() =>
                setDraft(prev => ({
                  ...prev,
                  physicianClearedForExercise: !prev.physicianClearedForExercise,
                }))
              }
              className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                draft.physicianClearedForExercise
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-100'
                  : 'border-white/10 bg-[#12151E] text-white/80 hover:border-white/25'
              }`}
            >
              <div>
                <p className="text-xs font-semibold">
                  Physician / Clinician Written Clearance Obtained
                </p>
                <p className="text-[11px] text-white/60 mt-0.5">
                  Confirm only if a qualified healthcare provider cleared structured exercise (chest pain, fainting, and ED safeguards still maintain strict protections).
                </p>
              </div>
              <span
                className={`text-xs font-semibold whitespace-nowrap shrink-0 px-2.5 py-1 rounded ${
                  draft.physicianClearedForExercise
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-white/10 text-white/60'
                }`}
              >
                {draft.physicianClearedForExercise ? 'Cleared' : 'Not Confirmed'}
              </span>
            </button>

            <div>
              <label
                htmlFor="safety-clinical-notes"
                className="block text-xs font-medium text-white/75 mb-1.5"
              >
                Optional Clinician / Physiotherapist Notes
              </label>
              <textarea
                id="safety-clinical-notes"
                rows={2}
                value={draft.customClinicalNotes}
                onChange={e =>
                  setDraft(prev => ({ ...prev, customClinicalNotes: e.target.value.slice(0, 600) }))
                }
                placeholder="Example: Physiotherapist cleared goblet squats to parallel; avoid high-impact plyometrics."
                className="w-full rounded-xl border border-white/15 bg-[#12151E] px-3.5 py-2.5 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#D6B98C]/60"
              />
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-white/10 bg-[#12151E]">
          <p className="text-[11px] text-white/55 hidden sm:block">
            Screening does not diagnose medical conditions; follow qualified clinical guidance.
          </p>
          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-white/80 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-lg bg-[#D6B98C] text-[#07080B] text-xs font-semibold hover:bg-[#EAD7B7] transition-colors whitespace-nowrap shrink-0"
            >
              Save Safety Profile
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
