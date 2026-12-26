export type LegalPageKey = 'privacy' | 'terms' | 'cancellation' | 'refund' | 'support';

export const LEGAL_VERSIONS = {
  privacy: '2026-12-01.v1',
  terms: '2026-12-01.v1',
  cancellation: '2026-12-01.v1',
  refund: '2026-12-01.v1',
} as const;

export const LEGAL_EFFECTIVE_DATE = '2026-12-01';

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const configuredSupportEmail = (env.VITE_SUPPORT_EMAIL ?? '').trim();

export const SUPPORT_CONFIG = {
  supportEmail: configuredSupportEmail || null,
  supportEmailPlaceholder: '[CONFIGURE_VITE_SUPPORT_EMAIL]',
  isConfigured: Boolean(configuredSupportEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredSupportEmail)),
  legalEntityPlaceholder: '[COMPANY_LEGAL_NAME_PENDING_CONFIRMATION]',
  businessAddressPlaceholder: '[REGISTERED_BUSINESS_ADDRESS_PENDING_CONFIRMATION]',
  jurisdictionPlaceholder: '[GOVERNING_LAW_AND_JURISDICTION_PENDING_CONFIRMATION]',
  responseSlaPlaceholder: '[SUPPORT_RESPONSE_SLA_PENDING_CONFIRMATION]',
  refundWindowPlaceholder: '[REFUND_ELIGIBILITY_WINDOW_PENDING_CONFIRMATION]',
} as const;

export const MEDICAL_SAFETY_DISCLAIMER = {
  title: 'Educational Fitness & Nutrition Guidance — Not Medical Advice',
  shortText:
    'AI coaching, workout plans, calorie/macro targets, and form cues are educational fitness tools and do not replace evaluation, diagnosis, or treatment from a licensed physician, physiotherapist, or registered dietitian.',
  emergencyText:
    'Stop training immediately and seek qualified medical attention if you experience chest pain, dizziness, fainting, shortness of breath, or sharp joint pain.',
} as const;

export interface LegalAcceptanceRecord {
  termsAcceptedVersion: string;
  termsAcceptedAtIso: string;
  privacyAcceptedVersion: string;
}

const PENDING_SIGNUP_ACCEPTANCE_KEY = 'transform_ai_pending_terms_acceptance_v1';

export function savePendingRegistrationAcceptance(record: LegalAcceptanceRecord): void {
  try {
    localStorage.setItem(PENDING_SIGNUP_ACCEPTANCE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage restrictions
  }
}

export function readPendingRegistrationAcceptance(): LegalAcceptanceRecord | null {
  try {
    const raw = localStorage.getItem(PENDING_SIGNUP_ACCEPTANCE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LegalAcceptanceRecord>;
    if (
      typeof parsed.termsAcceptedVersion === 'string' &&
      typeof parsed.termsAcceptedAtIso === 'string' &&
      typeof parsed.privacyAcceptedVersion === 'string'
    ) {
      return {
        termsAcceptedVersion: parsed.termsAcceptedVersion,
        termsAcceptedAtIso: parsed.termsAcceptedAtIso,
        privacyAcceptedVersion: parsed.privacyAcceptedVersion,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearPendingRegistrationAcceptance(): void {
  try {
    localStorage.removeItem(PENDING_SIGNUP_ACCEPTANCE_KEY);
  } catch {
    // ignore
  }
}

export interface PolicySection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  manualConfirmationNote?: string;
}

export interface LegalDocumentDefinition {
  key: LegalPageKey;
  title: string;
  subtitle: string;
  version: string;
  lastUpdated: string;
  sections: PolicySection[];
}

export const PRIVACY_POLICY_DOC: LegalDocumentDefinition = {
  key: 'privacy',
  title: 'Privacy Policy',
  subtitle:
    'Grounded directly in the current TRANSFORM AI V25 codebase implementation, marking pending legal details for confirmation before commercial launch.',
  version: LEGAL_VERSIONS.privacy,
  lastUpdated: LEGAL_EFFECTIVE_DATE,
  sections: [
    {
      id: 'operator',
      heading: '1. Data Controller & Operator Details',
      paragraphs: [
        `TRANSFORM AI is currently configured as a software workspace operated by ${SUPPORT_CONFIG.legalEntityPlaceholder} (${SUPPORT_CONFIG.businessAddressPlaceholder}).`,
        `Privacy inquiries contact: ${SUPPORT_CONFIG.isConfigured ? SUPPORT_CONFIG.supportEmail : `${SUPPORT_CONFIG.supportEmailPlaceholder} (set VITE_SUPPORT_EMAIL)`}.`,
      ],
      manualConfirmationNote:
        'Manual confirmation required before launch: insert verified legal entity name, registered address, Data Protection Officer / Grievance Officer contact (if applicable under DPDP Act / GDPR / CCPA), and official support email.',
    },
    {
      id: 'auth',
      heading: '2. Authentication & Account Information Collected',
      paragraphs: [
        'Authentication is handled through Firebase Authentication (Google Sign-In and Email/Password with mandatory email verification).',
      ],
      bullets: [
        'Account identifiers: Firebase user ID (UID), email address, email verification status, display name, and sign-in provider metadata.',
        'Legal acceptance records: Terms & Conditions version, Privacy Policy version, and ISO acceptance timestamps stored on your user profile document.',
      ],
    },
    {
      id: 'firestore',
      heading: '3. Fitness, Nutrition, Health Screening & Wearable Data Stored in Firestore',
      paragraphs: [
        'Verified accounts store workspace data inside Cloud Firestore isolated under users/{uid} so only your authenticated UID can read or write your records.',
      ],
      bullets: [
        'Profile & preferences: name, age, sex, height, weight, fitness goal, fitness level, training days/duration/location, equipment list, sleep duration, dietary preference, allergen/food exclusions, circle name/invite code, and legal acceptance metadata.',
        'Training & habits: saved workout plans, workout completion logs, exercise mastery progress, personal strength records (PRs), daily habit flags (meditation, mobility, steps), and AI Form Guardian session posture scores/cues.',
        'Nutrition & recovery: daily meal plans, logged calories/macros, water intake, recovery check-ins (energy, sleep quality, soreness, stress), body measurement entries, weekly reports, and Physique Architect blueprints.',
        'PAR-Q+ safety screening & governance: voluntary safety questionnaire flags (cardiac symptoms, dizziness, pregnancy/postpartum, surgery/injury, joint pain, disordered eating history, chronic conditions, medications, clinical notes, and allergies) and governance review sign-off records.',
        'Wearable telemetry: resting heart rate, average heart rate, and step counts imported via Android Health Connect exports, Web Bluetooth HR monitors, or manual wearable sync.',
      ],
    },
    {
      id: 'photos',
      heading: '4. Uploaded Photographs & Camera Frames',
      paragraphs: [
        'TRANSFORM AI handles two distinct types of visual media in the current codebase:',
      ],
      bullets: [
        'Progress Photos: Compressed client-side (JPEG, max 520px dimension) and uploaded to Firebase Storage at users/{uid}/progressPhotos/{photoId}.jpg (restricted by storage.rules to your verified UID, max 5 MB). If Firebase Storage is unavailable, compressed JPEG data (up to 450 KB) is stored in your private Firestore users/{uid}/progressPhotos document.',
        'Smart Plate & Form Guardian Camera Captures: Meal photos and posture snapshots are sent over HTTPS with your Firebase ID token to our Express backend (/api/intelligence/plate-analyze and /api/intelligence/form-analyze) for real-time analysis via Gemini. The application server does not persist these raw camera frames to disk or Firestore.',
      ],
      manualConfirmationNote:
        'Manual confirmation required: confirm whether your production Google Cloud / Gemini API tier logs request payloads transiently or offers zero-data-retention terms.',
    },
    {
      id: 'ai-processing',
      heading: '5. AI Processing (Google Gemini)',
      paragraphs: [
        'When you use Aria AI Coach, Smart Plate meal estimation, Form Guardian posture analysis, Transformation DNA briefs, Weekly Reports, Physique Architect synthesis, or exercise voice coaching, relevant profile/telemetry context and prompts are sent by server.ts to Google Gemini APIs (gemini-4-hydrogen and gemini-3.8-flash-lite-tts).',
        'AI Coach chat transcripts (users/{uid}/coachMessages) and coaching preference memories (users/{uid}/coachMemories) are saved in your Firestore account so your conversation history persists across sessions.',
      ],
      manualConfirmationNote:
        'Manual confirmation required: document exact API provider data-processing agreement (DPA), human-review opt-outs, and regional processing locations.',
    },
    {
      id: 'analytics',
      heading: '6. Analytics, Telemetry & Local Browser Storage',
      paragraphs: [
        'Codebase verification confirms that Firebase Analytics / Google Analytics is NOT currently initialized (measurementId is empty in firebase-applet-config.json and no analytics SDK is imported).',
        'The browser uses localStorage for Firebase Auth session persistence, pre-migration V24 workspace caches/backups (transform_ai_state_v2 and transform_ai_state_v2_migrated_backup_{uid}), and temporary registration legal-acceptance state prior to email verification.',
      ],
      manualConfirmationNote:
        'Manual confirmation required: update this section if you add Google Analytics, crash reporting (e.g., Sentry/Crashlytics), or marketing pixels before launch.',
    },
    {
      id: 'retention',
      heading: '7. Data Retention, Deletion & User Rights',
      paragraphs: [
        'Your Firestore records remain stored in your private users/{uid} workspace until you delete individual items (such as progress photos, personal records, or custom workout plans) or request account erasure.',
        'You can export a full JSON workspace backup at any time from Progress & Profile -> Workspace Backup & Recovery.',
      ],
      manualConfirmationNote:
        'Unknown / Manual confirmation required: define exact retention schedules (e.g., inactive account deletion timelines, billing invoice retention after payment gateway integration, backup purge windows) and provide a verified self-serve or email-based full-account deletion workflow.',
    },
    {
      id: 'payments',
      heading: '8. Payment & Billing Data',
      paragraphs: [
        'No payment gateway is currently connected in TRANSFORM AI. The application does not collect, process, or store credit card numbers, UPI IDs, bank details, or payment tokens.',
      ],
      manualConfirmationNote:
        'Manual confirmation required before enabling paid plans: disclose your chosen payment processor (e.g., Stripe, Razorpay, Google Play Billing) and link its privacy policy.',
    },
  ],
};

export const TERMS_DOC: LegalDocumentDefinition = {
  key: 'terms',
  title: 'Terms & Conditions',
  subtitle:
    'Rules governing access to TRANSFORM AI, user responsibilities, AI limitations, and pending legal disclosures.',
  version: LEGAL_VERSIONS.terms,
  lastUpdated: LEGAL_EFFECTIVE_DATE,
  sections: [
    {
      id: 'agreement',
      heading: '1. Acceptance of Terms',
      paragraphs: [
        `By creating an account or accessing TRANSFORM AI (operated by ${SUPPORT_CONFIG.legalEntityPlaceholder}), you agree to be bound by these Terms & Conditions (Version ${LEGAL_VERSIONS.terms}) and our Privacy Policy.`,
      ],
      manualConfirmationNote:
        'Manual confirmation required: verify operator legal entity, minimum age eligibility (currently profile age input starts at 13), and local consumer law requirements.',
    },
    {
      id: 'medical',
      heading: '2. Health, Fitness & AI Disclaimer (Not Medical Advice)',
      paragraphs: [
        MEDICAL_SAFETY_DISCLAIMER.shortText,
        MEDICAL_SAFETY_DISCLAIMER.emergencyText,
        'If your PAR-Q+ screening indicates cardiovascular, metabolic, pregnancy, post-surgical, or acute injury risks, unrestricted training and weight-loss deficits are gated until you confirm medical clearance from a qualified clinician.',
      ],
    },
    {
      id: 'accounts',
      heading: '3. Accounts & Security',
      paragraphs: [
        'You are responsible for maintaining the confidentiality of your login credentials and verifying your email address. Access to cloud sync and AI routes requires an authenticated, email-verified Firebase session.',
      ],
    },
    {
      id: 'acceptable-use',
      heading: '4. Acceptable Use',
      paragraphs: [
        'You agree not to abuse rate-limited AI endpoints, upload unlawful or non-consensual imagery, attempt to bypass Firestore security boundaries, or impersonate another user or medical professional.',
      ],
    },
    {
      id: 'subscriptions',
      heading: '5. Subscriptions & Payment Status',
      paragraphs: [
        'Paid billing is NOT currently active in this build. Any pricing displayed in preview screens (such as ₹299/month) is a non-billing product preview until a verified server-side payment gateway is integrated. Only verified server-side payment events may grant or revoke paid entitlements.',
      ],
      manualConfirmationNote:
        'Manual confirmation required before launch: finalize auto-renewal terms, taxes/GST disclosures, pricing currency, and payment processor terms.',
    },
    {
      id: 'governing-law',
      heading: '6. Disclaimers, Liability & Governing Law',
      paragraphs: [
        `The software is provided on an "as available" basis without guarantees of specific physique or weight outcomes. Governing law and dispute venue: ${SUPPORT_CONFIG.jurisdictionPlaceholder}.`,
      ],
      manualConfirmationNote:
        'Manual confirmation required: have qualified legal counsel review limitation of liability, warranty disclaimers, and jurisdiction clauses for your target regions.',
    },
  ],
};

export const CANCELLATION_POLICY_DOC: LegalDocumentDefinition = {
  key: 'cancellation',
  title: 'Subscription Cancellation Policy',
  subtitle:
    'Transparent subscription cancellation rules and current pre-launch billing status.',
  version: LEGAL_VERSIONS.cancellation,
  lastUpdated: LEGAL_EFFECTIVE_DATE,
  sections: [
    {
      id: 'current-status',
      heading: '1. Current Billing & Gateway Status',
      paragraphs: [
        'No live payment gateway (such as Stripe, Razorpay, or Google Play Billing) is currently integrated into TRANSFORM AI. No customer is being charged, and simulated client-side unlocks have been disabled.',
        'Because no paid subscription exists yet, the in-app Subscription & Cancellation screen will not simulate or fake a cancellation.',
      ],
    },
    {
      id: 'how-it-will-work',
      heading: '2. Planned Self-Serve Cancellation Workflow',
      paragraphs: [
        'Once a server-verified payment gateway is connected, subscribers will be able to cancel directly from Progress & Profile -> Subscription & Billing (or via their app store billing account if purchased on Google Play / Apple App Store).',
      ],
      bullets: [
        'Cancelling stops future automatic renewals through a verified server request to the payment processor.',
        'Paid access remains active through the end of the current already-paid billing period unless otherwise required by applicable law.',
        'Free-tier data (workouts, nutrition logs, measurements) stays preserved under your private Firebase account after cancellation.',
      ],
      manualConfirmationNote:
        'Manual confirmation required before launch: confirm exact renewal cut-off window (e.g., 24 hours before renewal), billing processor portal links, and regional statutory cancellation rights.',
    },
  ],
};

export const REFUND_POLICY_DOC: LegalDocumentDefinition = {
  key: 'refund',
  title: 'Refund Policy',
  subtitle:
    'Pre-launch refund disclosure — pending owner policy confirmation before any payments are accepted.',
  version: LEGAL_VERSIONS.refund,
  lastUpdated: LEGAL_EFFECTIVE_DATE,
  sections: [
    {
      id: 'no-active-charges',
      heading: '1. No Active Paid Charges',
      paragraphs: [
        'TRANSFORM AI does not currently process live payments or accept customer billing details. No refund claims can arise until a live payment gateway is enabled.',
      ],
    },
    {
      id: 'pending-rules',
      heading: '2. Refund Eligibility & Rules (Pending Confirmation)',
      paragraphs: [
        `Before paid checkout is enabled, ${SUPPORT_CONFIG.legalEntityPlaceholder} must publish explicit refund terms for: ${SUPPORT_CONFIG.refundWindowPlaceholder}.`,
      ],
      bullets: [
        'Billing errors & duplicate charges: verified accidental duplicate charges or post-cancellation billing failures should be escalated via Customer Support.',
        'App Store vs. Web Purchases: if distributed via Google Play or Apple App Store, platform refund rules may govern store-billed subscriptions.',
        'Statutory rights: nothing in the final policy will override non-waivable consumer protection rights in your jurisdiction.',
      ],
      manualConfirmationNote:
        'Manual confirmation required before accepting paying customers: specify exact refund window (e.g., 7-day / 14-day / non-refundable digital service except statutory/billing errors), processing timeline, and support contact email.',
    },
  ],
};

export const LEGAL_DOCUMENTS: Record<Exclude<LegalPageKey, 'support'>, LegalDocumentDefinition> = {
  privacy: PRIVACY_POLICY_DOC,
  terms: TERMS_DOC,
  cancellation: CANCELLATION_POLICY_DOC,
  refund: REFUND_POLICY_DOC,
};
