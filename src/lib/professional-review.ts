import type { ProfessionalReviewItem } from '@/types/safety';

export const DEFAULT_PROFESSIONAL_REVIEW_ITEMS: ProfessionalReviewItem[] = [
  {
    id: 'rev-tpl-hypertrophy',
    category: 'programme_template',
    title: 'Muscle Hypertrophy Pathway Template',
    summary: '6–12 rep brackets, 65–80% 1RM, RPE 7.5–9, double progression & 6–22 sets/muscle/wk bounds.',
    scopeDescription: 'Applies to Muscle Gain & Hypertrophy splits across beginner, intermediate, and advanced trainees.',
    evidenceRefIds: ['acsm_progression_2009', 'schoenfeld_volume_2017'],
    requiredReviewerRole: 'Certified Strength & Conditioning Professional',
    status: 'pending_review',
    reviewerName: null,
    reviewerCredentialId: null,
    reviewedAt: null,
    reviewNotes: '',
  },
  {
    id: 'rev-tpl-strength',
    category: 'programme_template',
    title: 'Strength Development Pathway Template',
    summary: '3–6 rep primary compounds, 80–90% 1RM, 120–180s rest, and 72h heavy axial recovery guardrails.',
    scopeDescription: 'Applies to compound barbell/dumbbell strength tracks; enforces beginner 5–8 rep moderation.',
    evidenceRefIds: ['acsm_progression_2009', 'recovery_inter_session_consensus'],
    requiredReviewerRole: 'Certified Strength & Conditioning Professional',
    status: 'pending_review',
    reviewerName: null,
    reviewerCredentialId: null,
    reviewedAt: null,
    reviewNotes: '',
  },
  {
    id: 'rev-tpl-fat-loss',
    category: 'programme_template',
    title: 'Fat Loss & Fitness Pathway Template',
    summary: 'Muscle-retaining compound sets (8–12 reps) + low-impact conditioning & capped 15–22% calorie deficits.',
    scopeDescription: 'Prevents excessive HIIT burnout on fatigued CNS and enforces protein protection.',
    evidenceRefIds: ['who_pa_2020', 'issn_protein_2017'],
    requiredReviewerRole: 'Certified Strength & Conditioning Professional',
    status: 'pending_review',
    reviewerName: null,
    reviewerCredentialId: null,
    reviewedAt: null,
    reviewNotes: '',
  },
  {
    id: 'rev-tpl-glute-legs',
    category: 'programme_template',
    title: 'Glute & Lower-Body Development Template',
    summary: 'Hinge, glute bridge, split squat & quad/hamstring balance with ≥48h inter-session spacing.',
    scopeDescription: 'Balances posterior/anterior knee torque and swaps high-shear movements for knee sensitivity.',
    evidenceRefIds: ['schoenfeld_volume_2017', 'acsm_progression_2009'],
    requiredReviewerRole: 'Certified Strength & Conditioning Professional',
    status: 'pending_review',
    reviewerName: null,
    reviewerCredentialId: null,
    reviewedAt: null,
    reviewNotes: '',
  },
  {
    id: 'rev-tpl-athletic',
    category: 'programme_template',
    title: 'Athletic Performance Pathway Template',
    summary: 'Explosive power primers (3–6 reps, full rest), unilateral stability & energy-system conditioning.',
    scopeDescription: 'Automatically strips high-impact plyometrics when age ≥ 60, beginner, or joint-restricted.',
    evidenceRefIds: ['acsm_progression_2009', 'recovery_inter_session_consensus'],
    requiredReviewerRole: 'Certified Strength & Conditioning Professional',
    status: 'pending_review',
    reviewerName: null,
    reviewerCredentialId: null,
    reviewedAt: null,
    reviewNotes: '',
  },
  {
    id: 'rev-tpl-general',
    category: 'programme_template',
    title: 'General Fitness & WHO Activity Template',
    summary: 'Balanced push/pull/hinge/squat/core movements aligned with ≥150 min/wk aerobic activity.',
    scopeDescription: 'Accessible progression for everyday health, posture, and work capacity.',
    evidenceRefIds: ['who_pa_2020', 'acsm_progression_2009'],
    requiredReviewerRole: 'Certified Strength & Conditioning Professional',
    status: 'pending_review',
    reviewerName: null,
    reviewerCredentialId: null,
    reviewedAt: null,
    reviewNotes: '',
  },
  {
    id: 'rev-tpl-ageing',
    category: 'programme_template',
    title: 'Healthy Ageing & Balance Pathway Template',
    summary: 'Controlled tempo, zero ballistic impact, 72h recovery, balance & bone-protective strength.',
    scopeDescription: 'Applied to Healthy Ageing goal and users aged 60+.',
    evidenceRefIds: ['nsca_older_adults_2019', 'who_pa_2020'],
    requiredReviewerRole: 'Sports Medicine / Exercise Physiologist',
    status: 'pending_review',
    reviewerName: null,
    reviewerCredentialId: null,
    reviewedAt: null,
    reviewNotes: '',
  },
  {
    id: 'rev-nut-icmr-eer',
    category: 'nutrition_rule',
    title: 'ICMR-NIN Macro Balance, EER Uncertainty & Deficit Floors',
    summary: '±10–15% EER range, 1200F/1500M calorie safety floor, AMDR macro bounds & high-BMI protein bounds.',
    scopeDescription: 'Governs daily calorie, protein, carb, fat, fibre (25–40g), and 5-group food diversity checks.',
    evidenceRefIds: ['icmr_nin_dgi_2024', 'icmr_nin_rda_2020', 'mifflin_eer_uncertainty', 'issn_protein_2017', 'protage_protein_2013'],
    requiredReviewerRole: 'Registered Dietitian / Clinical Nutritionist',
    status: 'pending_review',
    reviewerName: null,
    reviewerCredentialId: null,
    reviewedAt: null,
    reviewNotes: '',
  },
  {
    id: 'rev-nut-allergens',
    category: 'nutrition_rule',
    title: 'Allergen Exclusion & Food-Group Swap Protocol',
    summary: 'Strict exclusion of dairy, gluten, nuts, peanuts, eggs, soy, fish, shellfish & sesame across slots.',
    scopeDescription: 'Runs automatically before rendering meals or applying budget/AI meal suggestions.',
    evidenceRefIds: ['icmr_nin_dgi_2024', 'fluid_hydration_consensus'],
    requiredReviewerRole: 'Registered Dietitian / Clinical Nutritionist',
    status: 'pending_review',
    reviewerName: null,
    reviewerCredentialId: null,
    reviewedAt: null,
    reviewNotes: '',
  },
  {
    id: 'rev-saf-parq',
    category: 'safety_policy',
    title: 'PAR-Q+ Clinical Screening & Healthcare Referral Policy',
    summary: 'Blocks unrestricted workouts & calorie deficits for chest pain, syncope, pregnancy, acute injury, renal/cardiac risks or disordered eating.',
    scopeDescription: 'Continuous safety gate across Workouts, Physique Architect, Fuel targets, and Aria AI Coach.',
    evidenceRefIds: ['parq_plus_2021', 'acsm_getp_2021'],
    requiredReviewerRole: 'Sports Medicine / Exercise Physiologist',
    status: 'pending_review',
    reviewerName: null,
    reviewerCredentialId: null,
    reviewedAt: null,
    reviewNotes: '',
  },
];

export function mergeProfessionalReviews(
  saved?: ProfessionalReviewItem[] | null,
): ProfessionalReviewItem[] {
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_PROFESSIONAL_REVIEW_ITEMS.map(item => ({ ...item }));
  }
  const byId = new Map(saved.map(item => [item.id, item]));
  return DEFAULT_PROFESSIONAL_REVIEW_ITEMS.map(def => {
    const existing = byId.get(def.id);
    if (!existing) return { ...def };
    return {
      ...def,
      status: existing.status ?? 'pending_review',
      reviewerName: existing.reviewerName ?? null,
      reviewerCredentialId: existing.reviewerCredentialId ?? null,
      reviewedAt: existing.reviewedAt ?? null,
      reviewNotes: existing.reviewNotes ?? '',
    };
  });
}

export function getGovernanceCertificationSummary(items: ProfessionalReviewItem[]): {
  total: number;
  approvedCount: number;
  pendingCount: number;
  changesRequestedCount: number;
  isFullyReviewed: boolean;
  bannerHeadline: string;
  bannerDetail: string;
} {
  const total = items.length;
  const approvedCount = items.filter(i => i.status === 'approved').length;
  const changesRequestedCount = items.filter(i => i.status === 'changes_requested').length;
  const pendingCount = total - approvedCount - changesRequestedCount;
  const isFullyReviewed = total > 0 && approvedCount === total;

  if (isFullyReviewed) {
    return {
      total,
      approvedCount,
      pendingCount,
      changesRequestedCount,
      isFullyReviewed: true,
      bannerHeadline: `Internal Review Sign-Off Recorded (${approvedCount}/${total} Modules)`,
      bannerDetail:
        'All rules, templates, and safety policies carry recorded sign-off metadata in this workspace. Does not replace formal regulatory/medical licensure.',
    };
  }

  return {
    total,
    approvedCount,
    pendingCount,
    changesRequestedCount,
    isFullyReviewed: false,
    bannerHeadline: `Pending Qualified Professional Review — Not Yet Clinically Certified (${approvedCount}/${total} Signed Off)`,
    bannerDetail:
      'Evidence-based algorithms follow published ACSM, WHO, ISSN, NSCA & ICMR-NIN guidelines, but await formal sign-off by a Certified Strength Professional & Registered Dietitian prior to clinical or commercial certification.',
  };
}
