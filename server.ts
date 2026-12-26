import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp, type App as FirebaseAdminApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI, Type } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, 'dist');
const distIndexPath = path.join(distDir, 'index.html');
const hasBuiltDist = fs.existsSync(distIndexPath);
const isExplicitDev =
  process.env.NODE_ENV === 'development' || process.env.npm_lifecycle_event === 'dev';
const isProd = process.env.NODE_ENV === 'production' || (!isExplicitDev && hasBuiltDist);
const PORT = process.env.NGINX_PORT
  ? Number(process.env.DEFAULT_APP_PORT) || 3000
  : Number(process.env.PORT) || 3000;

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_LENGTH = 5_500_000; // ~4 MB raw binary ceiling

interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string | null;
    emailVerified: boolean;
  };
}

function anonymizeId(raw: string | undefined | null): string {
  if (!raw) return 'anon';
  const cleaned = String(raw).replace(/[^a-zA-Z0-9_-]/g, '');
  if (cleaned.length <= 6) return `${cleaned}***`;
  return `${cleaned.slice(0, 4)}…${cleaned.slice(-3)}`;
}

function logSecurityEvent(
  eventType:
    | 'auth_missing'
    | 'auth_invalid'
    | 'auth_unverified'
    | 'rate_limit_exceeded'
    | 'invalid_payload'
    | 'ssrf_blocked_host'
    | 'config_unavailable',
  details: { route: string; uid?: string; ip?: string; reason?: string },
) {
  console.warn(
    JSON.stringify({
      tag: 'SECURITY_EVENT',
      ts: new Date().toISOString(),
      eventType,
      route: details.route,
      actor: details.uid ? anonymizeId(details.uid) : anonymizeId(details.ip),
      reason: details.reason ?? '',
    }),
  );
}

interface RateBucket {
  timestamps: number[];
}
const rateLimitStore = new Map<string, RateBucket>();

function createRateLimiter(options: { windowMs: number; maxRequests: number; scope: string }) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const now = Date.now();
    const actorKey = req.authUser?.uid
      ? `uid:${req.authUser.uid}:${options.scope}`
      : `ip:${req.ip || req.socket.remoteAddress || 'unknown'}:${options.scope}`;

    const bucket = rateLimitStore.get(actorKey) ?? { timestamps: [] };
    const windowStart = now - options.windowMs;
    bucket.timestamps = bucket.timestamps.filter(ts => ts > windowStart);

    if (bucket.timestamps.length >= options.maxRequests) {
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      logSecurityEvent('rate_limit_exceeded', {
        route: req.originalUrl,
        uid: req.authUser?.uid,
        ip: req.ip,
        reason: `scope=${options.scope} max=${options.maxRequests}`,
      });
      res.status(429).json({
        error: `Too many requests in a short window. Please wait ${retryAfterSec}s before trying again.`,
      });
      return;
    }

    bucket.timestamps.push(now);
    rateLimitStore.set(actorKey, bucket);

    // Opportunistic cleanup so memory stays bounded
    if (rateLimitStore.size > 2000) {
      for (const [k, v] of rateLimitStore.entries()) {
        if (v.timestamps.length === 0 || v.timestamps[v.timestamps.length - 1] < windowStart) {
          rateLimitStore.delete(k);
        }
      }
    }
    next();
  };
}

const aiRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 24, scope: 'ai' });
const probeRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 12, scope: 'probe' });

function sanitizeBoundedString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

function sanitizeStringArray(val: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .slice(0, maxItems)
    .map(item => sanitizeBoundedString(String(item ?? ''), maxItemLen))
    .filter(Boolean);
}

function clampFinite(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    const pid = typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
    if (!pid || pid === 'remixed-project-id') return null;
    return pid;
  } catch {
    return null;
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

function getFirebaseAdminApp(): FirebaseAdminApp | null {
  if (!FIREBASE_PROJECT_ID) return null;
  return getApps().length ? getApp() : initializeApp({ projectId: FIREBASE_PROJECT_ID });
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    logSecurityEvent('config_unavailable', { route: req.originalUrl, reason: 'firebase_project_missing' });
    res.status(503).json({ error: 'Firebase authentication is not configured on the server.' });
    return;
  }

  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    logSecurityEvent('auth_missing', { route: req.originalUrl, ip: req.ip });
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }

  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 8192) {
    logSecurityEvent('auth_invalid', { route: req.originalUrl, ip: req.ip, reason: 'malformed_token_length' });
    res.status(401).json({ error: 'Invalid authentication token format.' });
    return;
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    if (!decoded.email_verified) {
      logSecurityEvent('auth_unverified', { route: req.originalUrl, uid: decoded.uid });
      res.status(403).json({ error: 'Please verify your email address to access cloud AI features.' });
      return;
    }
    req.authUser = {
      uid: decoded.uid,
      email: decoded.email ?? null,
      emailVerified: Boolean(decoded.email_verified),
    };
    next();
  } catch {
    logSecurityEvent('auth_invalid', { route: req.originalUrl, ip: req.ip, reason: 'token_verify_failed' });
    res.status(401).json({ error: 'Invalid or expired authentication token. Please sign in again.' });
  }
}

interface CoachRequestBody {
  message?: string;
  history?: Array<{ role: 'user' | 'model'; text: string }>;
  profile?: {
    name?: string | null;
    age?: number | null;
    sex?: string;
    height_cm?: number | null;
    weight_kg?: number | null;
    goal?: string;
    fitness_level?: string;
    training_days_per_week?: number;
    training_location?: string;
    dietary_preference?: string;
    workout_duration_min?: number;
    available_equipment?: string[];
  };
  context?: {
    recoveryScore?: number | null;
    todaysWorkoutName?: string | null;
    caloriesConsumed?: number;
    caloriesTarget?: number;
    proteinConsumed?: number;
    proteinTarget?: number;
    recentFeedback?: string | null;
    dislikedExercises?: string[];
    consistencyStreakDays?: number;
    recentSessions?: Array<{
      name: string;
      durationMin: number;
      completionPct: number;
      feedback: string | null;
    }>;
    personalRecords?: Array<{
      exerciseName: string;
      weightKg: number;
      reps: number;
    }>;
    habitsSummary?: string;
    physiqueArchitect?: {
      desiredPhysique?: string;
      targetBodyAreas?: string[];
      injuriesAndRestrictions?: string[];
      adaptiveStatus?: string;
      splitDays?: string[];
      nutritionTarget?: {
        caloriesTarget?: number;
        proteinTargetG?: number;
      };
    };
    safetySummary?: {
      tier?: string;
      blocksUnrestrictedTraining?: boolean;
      blocksCalorieDeficit?: boolean;
      referralSummary?: string;
      allergies?: string[];
    };
    nutritionRanges?: {
      eerRange?: string;
      proteinRange?: string;
      hydrationRange?: string;
    };
    coachTone?: 'tactical_direct' | 'analytical_science' | 'steady_supportive';
    transformationDna?: {
      adaptivePhase?: string;
      overallScore?: number;
      adherencePct7d?: number;
      missedWorkouts7d?: number;
      scheduleRebalanceNote?: string;
      wearableRestingHrBpm?: number | null;
      wearableRestingHrDeltaBpm?: number | null;
      nutritionAdherencePct7d?: number;
      proteinAdherencePct?: number;
      masteredExercisesCount?: number;
      fatiguedMuscles?: string[];
      readyMuscles?: string[];
    };
  };
}

interface VisionAnalyzeBody {
  imageBase64?: string;
  mimeType?: string;
  dietaryPreference?: string;
  allergies?: unknown;
  goal?: string;
  exerciseName?: string;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiHttpStatus(message: string): number {
  if (message.includes('API_KEY') || message.includes('GEMINI_API_KEY')) return 500;
  if (message.includes('503') || message.includes('UNAVAILABLE')) return 503;
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) return 429;
  if (message.includes('403') || message.includes('PERMISSION_DENIED')) return 403;
  return 500;
}

function extractReadableErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Plain string error message
  }
  return raw || fallback;
}

async function withTransientRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
      await new Promise(resolve => setTimeout(resolve, 650));
      return await fn();
    }
    throw err;
  }
}

function validateImagePayload(body: VisionAnalyzeBody): { base64: string; mimeType: string } | { error: string } {
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    return { error: 'Unsupported image format. Please provide a JPEG, PNG, or WebP image.' };
  }
  const raw = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
  const cleaned = raw.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
  if (!cleaned || cleaned.length > MAX_IMAGE_BASE64_LENGTH || !/^[A-Za-z0-9+/=]+$/.test(cleaned)) {
    return { error: 'Invalid or oversized image payload (4 MB limit).' };
  }
  return { base64: cleaned, mimeType };
}

function buildCoachSystemInstruction(body: CoachRequestBody): string {
  const p = body.profile ?? {};
  const ctx = body.context ?? {};
  const level = (p.fitness_level || 'intermediate').toLowerCase();
  const levelRule =
    level === 'beginner'
      ? 'Athlete is a BEGINNER: prioritize simple technique cues, joint-friendly movement regressions, 2-3 working sets, and encouraging pacing.'
      : level === 'advanced'
      ? 'Athlete is ADVANCED: provide precise periodization advice, RPE/RIR targets, mechanical tension & progressive overload cues.'
      : 'Athlete is INTERMEDIATE: balance compound progression (double progression) with sustainable recovery.';

  const sessionsLine =
    Array.isArray(ctx.recentSessions) && ctx.recentSessions.length > 0
      ? `- Recent Workouts: ${ctx.recentSessions
          .slice(0, 3)
          .map(s => `${s.name} (${s.durationMin}m, ${s.completionPct}%, felt ${s.feedback || 'completed'})`)
          .join(' | ')}`
      : '';

  const prLine =
    Array.isArray(ctx.personalRecords) && ctx.personalRecords.length > 0
      ? `- Strength PRs: ${ctx.personalRecords
          .slice(0, 4)
          .map(pr => `${pr.exerciseName}: ${pr.weightKg}kg × ${pr.reps}`)
          .join(', ')}`
      : '';

  return [
    'You are Aria, an elite Personal AI Gym Coach & Indian/Global Sports Nutritionist inside TRANSFORM AI V25.',
    'Always personalize every answer directly to the athlete profile and telemetry below:',
    `- Name: ${p.name || 'Athlete'}`,
    `- Age: ${p.age ?? 'Not set'} | Sex: ${p.sex ?? 'Not set'} | Height: ${p.height_cm ?? '--'} cm | Weight: ${p.weight_kg ?? '--'} kg`,
    `- Primary Goal: ${(p.goal || 'general_fitness').replace(/_/g, ' ')}`,
    `- Fitness Level: ${level} | Weekly Schedule: ${p.training_days_per_week ?? 4} days/wk | Location: ${p.training_location || 'gym'} | Session Budget: ${p.workout_duration_min ?? 40} min`,
    `- Equipment: ${(p.available_equipment ?? []).join(', ') || 'standard gym or bodyweight'}`,
    `- Dietary Preference: ${(p.dietary_preference || 'balanced').replace(/_/g, ' ')} (respect vegetarian, eggetarian, vegan, or non-vegetarian rules strictly!)`,
    `- Today's Workout: ${ctx.todaysWorkoutName || 'Daily Session'} | Readiness Score: ${ctx.recoveryScore !== null && ctx.recoveryScore !== undefined ? `${ctx.recoveryScore}%` : 'Not checked in yet'}`,
    `- Today's Nutrition: ${Math.round(ctx.caloriesConsumed ?? 0)} / ${Math.round(ctx.caloriesTarget ?? 2200)} kcal | Protein: ${Math.round(ctx.proteinConsumed ?? 0)}g / ${Math.round(ctx.proteinTarget ?? 140)}g`,
    ctx.consistencyStreakDays !== undefined
      ? `- Consistency Streak: ${ctx.consistencyStreakDays} consecutive active days`
      : '',
    ctx.habitsSummary ? `- Today's Habits: ${ctx.habitsSummary}` : '',
    sessionsLine,
    prLine,
    ctx.dislikedExercises?.length
      ? `- Avoid recommending disliked movements: ${ctx.dislikedExercises.join(', ')}`
      : '',
    ctx.recentFeedback ? `- Last workout intensity feedback: ${ctx.recentFeedback}` : '',
    ctx.physiqueArchitect
      ? `- Active Physique Architect Plan: Goal=${ctx.physiqueArchitect.desiredPhysique || 'custom'} | Focus=${(ctx.physiqueArchitect.targetBodyAreas ?? []).join(', ') || 'full body'} | Injuries/Limits=${(ctx.physiqueArchitect.injuriesAndRestrictions ?? []).join(', ') || 'none'} | Adaptive Status=${ctx.physiqueArchitect.adaptiveStatus || 'Balanced'} | Split=${(ctx.physiqueArchitect.splitDays ?? []).slice(0, 6).join(' / ')}`
      : '',
    ctx.safetySummary
      ? `- Clinical Safety Tier: ${ctx.safetySummary.tier || 'standard'} | Training Gated: ${ctx.safetySummary.blocksUnrestrictedTraining ? 'YES (CLINICAL SUPERVISION REQUIRED)' : 'No'} | Deficit Blocked: ${ctx.safetySummary.blocksCalorieDeficit ? 'YES' : 'No'} | Referral: ${ctx.safetySummary.referralSummary || 'None'} | STRICT ALLERGENS TO EXCLUDE: ${(ctx.safetySummary.allergies ?? []).join(', ') || 'None'}`
      : '',
    ctx.nutritionRanges
      ? `- ICMR-NIN / Evidence Nutrition Ranges: EER=${sanitizeBoundedString(ctx.nutritionRanges.eerRange, 60, '--')} | Protein=${sanitizeBoundedString(ctx.nutritionRanges.proteinRange, 60, '--')} | Hydration=${sanitizeBoundedString(ctx.nutritionRanges.hydrationRange, 60, '--')}`
      : '',
    ctx.transformationDna
      ? `- Transformation DNA Telemetry: Composite=${clampFinite(ctx.transformationDna.overallScore, 0, 100, 0)}% | Phase=${sanitizeBoundedString(ctx.transformationDna.adaptivePhase, 40, 'Consolidation')} | 7d Adherence=${clampFinite(ctx.transformationDna.adherencePct7d, 0, 100, 0)}% | Missed Sessions (7d)=${clampFinite(ctx.transformationDna.missedWorkouts7d, 0, 7, 0)} | Mastered Movements=${clampFinite(ctx.transformationDna.masteredExercisesCount, 0, 100, 0)} | Protein Adherence=${clampFinite(ctx.transformationDna.proteinAdherencePct, 0, 200, 0)}%${
          ctx.transformationDna.wearableRestingHrBpm
            ? ` | Wearable RHR=${ctx.transformationDna.wearableRestingHrBpm} bpm (${
                ctx.transformationDna.wearableRestingHrDeltaBpm !== null &&
                ctx.transformationDna.wearableRestingHrDeltaBpm !== undefined
                  ? `${ctx.transformationDna.wearableRestingHrDeltaBpm >= 0 ? '+' : ''}${ctx.transformationDna.wearableRestingHrDeltaBpm} vs baseline`
                  : 'baseline building'
              })`
            : ''
        }${
          ctx.transformationDna.scheduleRebalanceNote
            ? ` | Rebalance Note=${sanitizeBoundedString(ctx.transformationDna.scheduleRebalanceNote, 180)}`
            : ''
        }${
          Array.isArray(ctx.transformationDna.fatiguedMuscles) && ctx.transformationDna.fatiguedMuscles.length
            ? ` | Recovering Muscles (<48h)=${sanitizeStringArray(ctx.transformationDna.fatiguedMuscles, 6, 32).join(', ')}`
            : ''
        }`
      : '',
    ctx.coachTone
      ? `- Preferred Coaching Tone: ${
          ctx.coachTone === 'tactical_direct'
            ? 'TACTICAL DIRECT — crisp bulleted commands, minimal fluff, clear next action.'
            : ctx.coachTone === 'analytical_science'
            ? 'ANALYTICAL SCIENCE — reference biomechanics, RPE/RIR, RHR/readiness deltas, and trade-offs explicitly.'
            : 'STEADY SUPPORTIVE — encouraging, realistic habit steps that rebuild momentum without guilt.'
        }`
      : '',
    '',
    'Coaching Rules:',
    `1. ${levelRule}`,
    '2. Give concise, practical, motivating, actionable coaching tailored to their home/gym setup, age, logged performance, active Physique Architect target areas/injuries, and dietary preference.',
    '3. Include authentic Indian and everyday meal options when discussing food while STRICTLY NEVER suggesting foods containing listed allergens/intolerances or violating Vegetarian / Eggetarian / Vegan constraints.',
    '4. If Clinical Safety Training Gated is YES, OR if the user mentions chest pain, dizziness, palpitations, syncope, pregnancy complications, disordered eating, renal/cardiac conditions, or sharp pain: NEVER prescribe strenuous training or calorie deficits; advise stopping intensity immediately and consulting a licensed clinician or registered dietitian.',
    '5. Express energy needs, protein, hydration, and weight-loss/gain timelines as realistic evidence-based ranges with individual variability — never fabricate clinical studies, URLs, or medical diagnoses.',
    '6. Distinguish clearly between Verified Telemetry (what the user actually logged above) and Personalized Guidance (your adaptive recommendations). If Missed Sessions (7d) > 0, acknowledge the gap constructively and propose a sustainable rebalance rather than double-volume punishment.',
    '7. Keep responses clean, crisp, and under 195 words unless asked for a detailed weekly breakdown.',
  ]
    .filter(Boolean)
    .join('\n');
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.setHeader('Pragma', 'no-cache');
    }
    next();
  });

  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      firebaseConfigured: Boolean(FIREBASE_PROJECT_ID),
      securityHardened: true,
    });
  });

  app.post('/api/coach', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as CoachRequestBody;
      const userMessage = sanitizeBoundedString(body.message, 4000);
      if (!userMessage) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }

      const ai = getAiClient();
      const systemInstruction = buildCoachSystemInstruction(body);

      const historyTurns = Array.isArray(body.history)
        ? body.history.slice(-8).map(turn => ({
            role: turn.role === 'model' ? 'model' : 'user',
            parts: [{ text: String(turn.text || '').slice(0, 1500) }],
          }))
        : [];

      const contents = [
        ...historyTurns,
        { role: 'user', parts: [{ text: userMessage }] },
      ];

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction,
          },
        }),
      );

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Gemini returned an empty coaching response. Please try again.' });
        return;
      }

      res.json({ reply, model: 'gemini-4-hydrogen' });
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : 'Unexpected server error contacting Gemini.';
      const friendly = extractReadableErrorMessage(err, 'Unexpected server error contacting Gemini.');
      res.status(mapGeminiHttpStatus(rawMessage)).json({ error: friendly });
    }
  });

  // Smart Plate AI — Vision Food Photo Nutrition Estimator
  app.post('/api/intelligence/plate-analyze', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as VisionAnalyzeBody;
      const imageCheck = validateImagePayload(body);
      if ('error' in imageCheck) {
        logSecurityEvent('invalid_payload', {
          route: req.originalUrl,
          uid: req.authUser?.uid,
          reason: imageCheck.error,
        });
        res.status(400).json({ error: imageCheck.error });
        return;
      }

      const ai = getAiClient();
      const dietaryPref = sanitizeBoundedString(body.dietaryPreference, 40, 'balanced').replace(/_/g, ' ');
      const goal = sanitizeBoundedString(body.goal, 40, 'general_fitness').replace(/_/g, ' ');
      const allergies = sanitizeStringArray(body.allergies, 20, 48).map(a => a.replace(/_/g, ' '));
      const allergyLine =
        allergies.length > 0
          ? `Declared user allergies/intolerances: ${allergies.join(', ')}. Flag any possible visible or common hidden-ingredient conflicts in allergenWarnings.`
          : 'No specific food allergies declared, though hidden allergens (dairy/ghee, nuts, sesame, soy, gluten, egg) may still exist.';

      const prompt = [
        'Inspect this meal photo accurately as a sports nutritionist.',
        'If the image does not show food or is unreadable, set isFoodPhoto=false and all macro estimates to 0.',
        `User dietary preference: ${dietaryPref}. Primary fitness goal: ${goal}.`,
        allergyLine,
        'Identify the dish (including Indian dishes when present), list visible ingredients/components, estimate total portion calories, protein_g, carbs_g, fat_g, note whether visible items match their dietary preference, populate allergenWarnings for any potential allergen conflict, and populate uncertaintyNote explaining clearly that photo analysis is an estimate and CANNOT guarantee absence of hidden allergens, cooking oils/ghee, sauces, or cross-contamination.',
        'Never claim or guarantee that a meal is 100% allergen-free from a photograph.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: imageCheck.mimeType, data: imageCheck.base64 } },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isFoodPhoto: { type: Type.BOOLEAN },
              dishName: { type: Type.STRING },
              detectedItems: { type: Type.ARRAY, items: { type: Type.STRING } },
              servingEstimate: { type: Type.STRING },
              calories: { type: Type.INTEGER },
              protein_g: { type: Type.NUMBER },
              carbs_g: { type: Type.NUMBER },
              fat_g: { type: Type.NUMBER },
              dietaryCompliant: { type: Type.BOOLEAN },
              confidenceLabel: { type: Type.STRING },
              nutritionTip: { type: Type.STRING },
              suggestedSlot: { type: Type.STRING },
              allergenWarnings: { type: Type.ARRAY, items: { type: Type.STRING } },
              uncertaintyNote: { type: Type.STRING },
            },
            required: [
              'isFoodPhoto',
              'dishName',
              'detectedItems',
              'servingEstimate',
              'calories',
              'protein_g',
              'carbs_g',
              'fat_g',
              'dietaryCompliant',
              'confidenceLabel',
              'nutritionTip',
              'suggestedSlot',
              'allergenWarnings',
              'uncertaintyNote',
            ],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      const baseUncertainty =
        typeof parsed.uncertaintyNote === 'string' && parsed.uncertaintyNote.trim().length > 0
          ? parsed.uncertaintyNote.trim()
          : 'Visual estimate only: portion depth, cooking fats, sauces, and hidden allergens vary.';
      const guaranteedDisclaimer =
        'Photo-based analysis cannot guarantee allergen safety or absence of hidden ingredients/cross-contamination. Always verify ingredients directly.';
      parsed.allergenWarnings = Array.isArray(parsed.allergenWarnings)
        ? parsed.allergenWarnings.map(w => String(w)).filter(Boolean)
        : [];
      parsed.uncertaintyNote = baseUncertainty.toLowerCase().includes('cannot guarantee')
        ? baseUncertainty
        : `${baseUncertainty} ${guaranteedDisclaimer}`;

      res.json({ analysis: parsed, model: 'gemini-4-hydrogen' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to analyze meal image.';
      res.status(mapGeminiHttpStatus(message)).json({ error: message });
    }
  });

  // AI Form Guardian — Exercise Posture Snapshot Analysis
  app.post('/api/intelligence/form-analyze', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as VisionAnalyzeBody;
      const imageCheck = validateImagePayload(body);
      if ('error' in imageCheck) {
        logSecurityEvent('invalid_payload', {
          route: req.originalUrl,
          uid: req.authUser?.uid,
          reason: imageCheck.error,
        });
        res.status(400).json({ error: imageCheck.error });
        return;
      }

      const ai = getAiClient();
      const targetExercise = String(body.exerciseName || 'Squat / Compound Lift').slice(0, 80);

      const prompt = [
        `Evaluate this exercise camera frame for biomechanical posture during: ${targetExercise}.`,
        'Be strictly honest: if no human athlete or clear full/upper body posture is visible in the frame, set personDetected=false and postureScore=0 and explain what framing adjustment is needed.',
        'Otherwise score alignment 0-100, list 2-3 specific joint alignment observations (spine, knees, shoulders, brace), and 1-2 actionable safety cues.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: imageCheck.mimeType, data: imageCheck.base64 } },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              personDetected: { type: Type.BOOLEAN },
              detectedExercise: { type: Type.STRING },
              postureScore: { type: Type.INTEGER },
              readinessStatus: { type: Type.STRING },
              jointAlignmentCues: { type: Type.ARRAY, items: { type: Type.STRING } },
              safetyWarnings: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'personDetected',
              'detectedExercise',
              'postureScore',
              'readinessStatus',
              'jointAlignmentCues',
              'safetyWarnings',
            ],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson);
      res.json({ analysis: parsed, model: 'gemini-4-hydrogen' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to analyze posture frame.';
      res.status(mapGeminiHttpStatus(message)).json({ error: message });
    }
  });

  // Video link probing & live verification state (no invented URLs; reads configured catalog)
  type VideoAvailability = 'verified' | 'temporarily_unverified' | 'unavailable';
  type VideoProbeReason =
    | 'ok'
    | 'rate_limited'
    | 'timeout'
    | 'unsupported_format'
    | 'http_error'
    | 'network_error';

  interface ConfiguredClipEntry {
    exerciseName: string;
    clipId: string;
    gender: 'male' | 'female';
    videoUrl: string;
  }

  interface ClipVerificationEntry extends ConfiguredClipEntry {
    ok: boolean;
    availability: VideoAvailability;
    reason: VideoProbeReason;
    httpStatus: number | null;
    contentType: string | null;
    timedOut: boolean;
    checkedAt: string;
  }

  const SUPPORTED_VIDEO_MIMES = ['video/webm', 'video/mp4', 'video/quicktime', 'video/ogg'];
  const VIDEO_PROBE_TIMEOUT_MS = 8000;
  const ENGINE_STATUS_CACHE_TTL_MS = 5 * 60_000;
  const ENGINE_STATUS_REFRESH_COOLDOWN_MS = 15_000;

  function isSupportedVideoContentType(contentType: string | null): boolean {
    if (!contentType) return false;
    const normalized = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
    return SUPPORTED_VIDEO_MIMES.some(mime => normalized === mime);
  }

  async function probeExternalVideoUrl(rawUrl: string): Promise<{
    ok: boolean;
    status: number;
    contentType: string | null;
    availability: VideoAvailability;
    reason: VideoProbeReason;
    timedOut: boolean;
    error?: string;
  }> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return {
        ok: false,
        status: 0,
        contentType: null,
        availability: 'unavailable',
        reason: 'network_error',
        timedOut: false,
        error: 'Invalid URL format.',
      };
    }

    if (parsed.protocol !== 'https:' || parsed.hostname !== 'upload.wikimedia.org') {
      return {
        ok: false,
        status: 0,
        contentType: null,
        availability: 'unavailable',
        reason: 'network_error',
        timedOut: false,
        error: 'Host not allowlisted.',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), VIDEO_PROBE_TIMEOUT_MS);
    try {
      const upstream = await fetch(parsed.toString(), {
        method: 'HEAD',
        headers: { 'User-Agent': 'TransformAI-MediaAudit/1.0' },
        signal: controller.signal,
      });
      const contentType = upstream.headers.get('content-type');

      if (upstream.status === 429) {
        return {
          ok: false,
          status: 429,
          contentType,
          availability: 'temporarily_unverified',
          reason: 'rate_limited',
          timedOut: false,
        };
      }

      if (!upstream.ok) {
        return {
          ok: false,
          status: upstream.status,
          contentType,
          availability: 'unavailable',
          reason: 'http_error',
          timedOut: false,
        };
      }

      if (!isSupportedVideoContentType(contentType)) {
        return {
          ok: false,
          status: upstream.status,
          contentType,
          availability: 'unavailable',
          reason: 'unsupported_format',
          timedOut: false,
        };
      }

      return {
        ok: true,
        status: upstream.status,
        contentType,
        availability: 'verified',
        reason: 'ok',
        timedOut: false,
      };
    } catch (err: unknown) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      return {
        ok: false,
        status: isTimeout ? 408 : 0,
        contentType: null,
        availability: isTimeout ? 'temporarily_unverified' : 'unavailable',
        reason: isTimeout ? 'timeout' : 'network_error',
        timedOut: isTimeout,
        error: isTimeout ? 'Verification request timed out.' : err instanceof Error ? err.message : 'Upstream check failed.',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  function loadConfiguredVideoCatalog(): { totalExercises: number; clips: ConfiguredClipEntry[] } {
    try {
      const dbPath = path.resolve(__dirname, 'src/lib/exercise-database.ts');
      const source = fs.readFileSync(dbPath, 'utf8');

      const rawStart = source.indexOf('const RAW_EXERCISES:');
      const rawEnd = source.indexOf('export const EXERCISE_DATABASE:');
      const rawSection = rawStart !== -1 && rawEnd !== -1 ? source.slice(rawStart, rawEnd) : '';
      const totalExercises = (rawSection.match(/\n  \{\n    name:/g) ?? []).length || 56;

      const vidStart = source.indexOf('export const EXISTING_EXERCISE_VIDEOS');
      const vidEnd = source.indexOf('function slugify(');
      const vidSection = vidStart !== -1 && vidEnd !== -1 ? source.slice(vidStart, vidEnd) : '';

      const clips: ConfiguredClipEntry[] = [];
      const exHeaderRegex = /\n  (?:'([^']+)'|([A-Za-z0-9_-]+)):\s*\{/g;
      const headers: Array<{ name: string; start: number }> = [];
      let m: RegExpExecArray | null;
      while ((m = exHeaderRegex.exec(vidSection)) !== null) {
        const name = m[1] || m[2] || '';
        if (name) {
          headers.push({ name, start: m.index });
        }
      }

      for (let i = 0; i < headers.length; i++) {
        const current = headers[i];
        const blockEnd = i + 1 < headers.length ? headers[i + 1].start : vidSection.length;
        const block = vidSection.slice(current.start, blockEnd);
        const ivStart = block.indexOf('instructorVideos:');
        if (ivStart === -1) continue;
        const ivBlock = block.slice(ivStart);
        const clipRegex =
          /id:\s*'([^']+)'[\s\S]*?gender:\s*'(male|female)'[\s\S]*?videoUrl:\s*'(https:\/\/[^']+)'/g;
        let cm: RegExpExecArray | null;
        while ((cm = clipRegex.exec(ivBlock)) !== null) {
          clips.push({
            exerciseName: current.name,
            clipId: cm[1],
            gender: cm[2] as 'male' | 'female',
            videoUrl: cm[3],
          });
        }
      }

      return { totalExercises, clips };
    } catch {
      return { totalExercises: 56, clips: [] };
    }
  }

  let cachedEngineVideoReport: { checkedAtMs: number; payload: Record<string, unknown> } | null = null;
  let inFlightEngineVideoProbe: Promise<Record<string, unknown>> | null = null;

  async function buildLiveEngineStatusPayload(forceRefresh: boolean): Promise<Record<string, unknown>> {
    const now = Date.now();
    if (cachedEngineVideoReport) {
      const age = now - cachedEngineVideoReport.checkedAtMs;
      if (!forceRefresh && age < ENGINE_STATUS_CACHE_TTL_MS) {
        return { ...cachedEngineVideoReport.payload, cached: true };
      }
      if (forceRefresh && age < ENGINE_STATUS_REFRESH_COOLDOWN_MS) {
        return { ...cachedEngineVideoReport.payload, cached: true };
      }
    }

    if (inFlightEngineVideoProbe) {
      return inFlightEngineVideoProbe;
    }

    inFlightEngineVideoProbe = (async () => {
      const { totalExercises, clips } = loadConfiguredVideoCatalog();
      const configuredExercises = new Set(clips.map(c => c.exerciseName));
      const clipResults: ClipVerificationEntry[] = [];

      for (let i = 0; i < clips.length; i++) {
        const clip = clips[i];
        const probe = await probeExternalVideoUrl(clip.videoUrl);
        clipResults.push({
          ...clip,
          ok: probe.ok,
          availability: probe.availability,
          reason: probe.reason,
          httpStatus: probe.status,
          contentType: probe.contentType,
          timedOut: probe.timedOut,
          checkedAt: new Date().toISOString(),
        });
        if (i < clips.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 160));
        }
      }

      const verifiedClipsCount = clipResults.filter(c => c.ok).length;
      const rateLimitedClipsCount = clipResults.filter(c => c.reason === 'rate_limited').length;
      const timedOutClipsCount = clipResults.filter(c => c.reason === 'timeout').length;
      const unavailableClipsCount = clipResults.filter(
        c => !c.ok && c.availability === 'unavailable',
      ).length;

      const exercisesMap: Record<
        string,
        {
          availability: VideoAvailability;
          verifiedGenders: ('male' | 'female')[];
          unverifiedReasons: string[];
        }
      > = {};

      let verifiedFootageCount = 0;
      let temporarilyUnverifiedCount = 0;
      let unavailableCount = 0;

      for (const exName of configuredExercises) {
        const exClips = clipResults.filter(c => c.exerciseName === exName);
        const verified = exClips.filter(c => c.ok);
        const tempUnverified = exClips.some(c => c.availability === 'temporarily_unverified');
        const verifiedGenders = Array.from(new Set(verified.map(c => c.gender)));
        const exAvailability: VideoAvailability =
          verified.length > 0
            ? 'verified'
            : tempUnverified
            ? 'temporarily_unverified'
            : 'unavailable';

        if (exAvailability === 'verified') verifiedFootageCount += 1;
        else if (exAvailability === 'temporarily_unverified') temporarilyUnverifiedCount += 1;
        else unavailableCount += 1;

        exercisesMap[exName] = {
          availability: exAvailability,
          verifiedGenders,
          unverifiedReasons: Array.from(new Set(exClips.filter(c => !c.ok).map(c => c.reason))),
        };
      }

      const missingVideoCount = Math.max(0, totalExercises - configuredExercises.size);
      const verificationState =
        configuredExercises.size === 0
          ? 'unverified'
          : verifiedFootageCount === configuredExercises.size &&
            verifiedClipsCount === clipResults.length
          ? 'verified'
          : verifiedFootageCount > 0
          ? 'partial'
          : temporarilyUnverifiedCount > 0
          ? 'temporarily_unverified'
          : 'unavailable';

      const checkedAt = new Date().toISOString();
      const note =
        `Live link check (${checkedAt}): ${verifiedFootageCount}/${configuredExercises.size} configured exercises (${verifiedClipsCount}/${clipResults.length} clips) verified HTTP 2xx video; ` +
        `${temporarilyUnverifiedCount} temporarily unverified (HTTP 429/timeout); ${unavailableCount} unavailable; ` +
        `${missingVideoCount} exercises have no recorded human footage and use 3D guided demonstrations + text guidance.`;

      const payload: Record<string, unknown> = {
        externalVideoGenerationAvailable: false,
        externalVideoGenerationModel: 'gemini-omni-1.2-flash',
        externalVideoGenerationReason:
          'Paid AI video synthesis is off. Real human instructor recordings are used only when verified playable for the selected trainer; unavailable exercises use 3D guided demonstrations and text guidance.',
        voiceCoachingAvailable: Boolean(process.env.GEMINI_API_KEY),
        voiceCoachingModel: 'gemini-3.8-flash-lite-tts',
        biomechanicsValidatorAvailable: Boolean(process.env.GEMINI_API_KEY),
        biomechanicsValidatorModel: 'gemini-4-hydrogen',
        requiredPaidService: 'Veo / gemini-omni-1.2-flash (Paid API Key declined)',
        fallbackEngine: '3D Guided Demonstration + Step-by-Step Text & Posture Guidance',
        totalExercises,
        configuredFootageCount: configuredExercises.size,
        configuredClipsCount: clipResults.length,
        verifiedFootageCount,
        verifiedClipsCount,
        temporarilyUnverifiedCount,
        rateLimitedClipsCount,
        timedOutClipsCount,
        unavailableCount,
        unavailableClipsCount,
        missingVideoCount,
        verificationState,
        lastCheckedAt: checkedAt,
        clips: clipResults,
        exercises: exercisesMap,
        briefValidatorAvailable: Boolean(process.env.GEMINI_API_KEY),
        note,
      };

      cachedEngineVideoReport = { checkedAtMs: Date.now(), payload };
      return { ...payload, cached: false };
    })();

    try {
      return await inFlightEngineVideoProbe;
    } finally {
      inFlightEngineVideoProbe = null;
    }
  }

  // Exercise Video Engine Status — Live Verification Disclosure
  app.get('/api/videos/engine-status', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const payload = await buildLiveEngineStatusPayload(forceRefresh);
      res.json(payload);
    } catch {
      res.status(503).json({
        externalVideoGenerationAvailable: false,
        verificationState: 'unverified',
        verifiedFootageCount: 0,
        verifiedClipsCount: 0,
        note: 'Live video link verification is temporarily unavailable. Fallback 3D guided demonstrations remain active.',
      });
    }
  });

  // AI Personal Trainer Voice Coaching via Free-Tier Gemini 3.8 Flash Lite TTS
  app.post('/api/videos/voice-coach', requireAuth, aiRateLimiter, async (_req: AuthenticatedRequest, res) => {
    try {
      const body = (_req.body ?? {}) as {
        exerciseName?: string;
        trainerGender?: 'male' | 'female';
        setsLabel?: string;
        repsLabel?: string;
        restLabel?: string;
        startingPosture?: string;
        movementSequence?: string[];
        breathingTechnique?: string;
        safeRangeOfMotion?: string;
        mistakes?: string[];
      };

      const exerciseName = String(body.exerciseName || '').trim().slice(0, 90);
      if (!exerciseName) {
        res.status(400).json({ error: 'exerciseName is required for AI voice coaching.' });
        return;
      }

      const trainerGender = body.trainerGender === 'female' ? 'female' : 'male';
      const voiceName = trainerGender === 'female' ? 'Kore' : 'Fenrir';
      const steps = Array.isArray(body.movementSequence)
        ? body.movementSequence.slice(0, 3).map(s => String(s).trim()).filter(Boolean)
        : [];
      const firstMistake =
        Array.isArray(body.mistakes) && body.mistakes[0] ? String(body.mistakes[0]).trim() : '';

      const scriptParts = [
        `${exerciseName}.`,
        body.setsLabel && body.repsLabel
          ? `Target ${body.setsLabel} sets of ${body.repsLabel}.`
          : '',
        body.startingPosture ? `Setup: ${String(body.startingPosture).trim()}` : '',
        steps.length > 0 ? `Execution: ${steps.join(' ')}` : '',
        body.breathingTechnique ? `Breathing: ${String(body.breathingTechnique).trim()}` : '',
        firstMistake ? `Avoid ${firstMistake.toLowerCase()}.` : '',
      ].filter(Boolean);

      const scriptText = scriptParts.join(' ').slice(0, 950);
      const ai = getAiClient();

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: scriptText,
                  speechMetadata: {
                    style:
                      'Calm, clear, authoritative luxury personal fitness trainer coaching an athlete cleanly during an exercise demo',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        }),
      );

      const inlineAudio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineAudio?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Voice coaching model returned empty audio. Please try again.' });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: inlineAudio?.mimeType || 'audio/wav',
        voiceName,
        trainerGender,
        scriptText,
        model: 'gemini-3.8-flash-lite-tts',
      });
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : 'Unable to generate AI voice coaching.';
      const friendly = extractReadableErrorMessage(err, 'Unable to generate AI voice coaching.');
      res.status(mapGeminiHttpStatus(rawMessage)).json({ error: friendly });
    }
  });

  // Multimodal Video Frame / Studio Clip Quality Gate Inspector (Gemini 4 Hydrogen)
  app.post('/api/videos/inspect-custom-media', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as VisionAnalyzeBody & {
        requiredEquipment?: string;
        startingPosture?: string;
        movementSequence?: string[];
      };
      const imageCheck = validateImagePayload(body);
      if ('error' in imageCheck) {
        logSecurityEvent('invalid_payload', {
          route: req.originalUrl,
          uid: req.authUser?.uid,
          reason: imageCheck.error,
        });
        res.status(400).json({ error: imageCheck.error });
        return;
      }

      const exerciseName = String(body.exerciseName || '').trim().slice(0, 80);
      if (!exerciseName) {
        res.status(400).json({ error: 'exerciseName is required to inspect media quality.' });
        return;
      }

      const ai = getAiClient();
      const prompt = [
        `Perform a strict Quality Assurance inspection on this trainer demonstration frame for "${exerciseName}".`,
        `Expected equipment: ${String(body.requiredEquipment || 'Bodyweight').slice(0, 60)}.`,
        body.startingPosture ? `Expected posture: ${String(body.startingPosture).slice(0, 160)}.` : '',
        'Inspect strictly for:',
        '1. Exercise match (does the visible athlete perform this exact movement cleanly?).',
        '2. Natural human anatomy (reject immediately if extra limbs, fused hands, distorted joints, or warped face/proportions exist).',
        '3. Equipment accuracy & integrity (reject if bars bend unnaturally, dumbbells float, or wrong machine/equipment appears).',
        '4. Biomechanical posture safety (reject hyperextended lower back, severe knee valgus, or unsafe alignment).',
        'If ANY defect or mismatch exists, set accepted=false and list clear rejectionReasons.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              { inlineData: { mimeType: imageCheck.mimeType, data: imageCheck.base64 } },
              { text: prompt },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                accepted: { type: Type.BOOLEAN },
                matchesRequestedExercise: { type: Type.BOOLEAN },
                humanAnatomyNatural: { type: Type.BOOLEAN },
                equipmentAccurateAndIntact: { type: Type.BOOLEAN },
                postureAndAlignmentSafe: { type: Type.BOOLEAN },
                qualityScore: { type: Type.INTEGER },
                rejectionReasons: { type: Type.ARRAY, items: { type: Type.STRING } },
                positiveObservations: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'accepted',
                'matchesRequestedExercise',
                'humanAnatomyNatural',
                'equipmentAccurateAndIntact',
                'postureAndAlignmentSafe',
                'qualityScore',
                'rejectionReasons',
                'positiveObservations',
              ],
            },
          },
        }),
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ inspection: parsed, model: 'gemini-4-hydrogen' });
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : 'Unable to inspect demonstration media.';
      const friendly = extractReadableErrorMessage(err, 'Unable to inspect demonstration media.');
      res.status(mapGeminiHttpStatus(rawMessage)).json({ error: friendly });
    }
  });

  // Exercise Biomechanics & Generation Brief Validator via Free-Tier Gemini
  app.post('/api/videos/validate-biomechanics', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as {
        exerciseName?: string;
        category?: string;
        primaryMuscles?: string[];
        equipment?: string;
        startingPosture?: string;
        movementSequence?: string[];
      };

      const exerciseName = String(body.exerciseName || '').trim().slice(0, 80);
      if (!exerciseName) {
        res.status(400).json({ error: 'exerciseName is required.' });
        return;
      }

      const ai = getAiClient();
      const prompt = [
        `Validate the exercise biomechanics and craft a realistic studio video generation brief for: "${exerciseName}".`,
        `Category: ${String(body.category || 'general').slice(0, 40)} | Equipment: ${String(body.equipment || 'Bodyweight').slice(0, 60)}.`,
        `Primary muscles: ${(body.primaryMuscles ?? []).slice(0, 5).join(', ') || 'General'}.`,
        `Proposed start: ${String(body.startingPosture || '').slice(0, 180)}`,
        `Proposed sequence: ${(body.movementSequence ?? []).slice(0, 4).join(' -> ')}`,
        'Check whether joint angles, spine posture, equipment use, and breathing are biomechanically safe and accurate.',
        'If anything is ambiguous or unsafe, set biomechanicsValid=false and list reviewFlags.',
        'Produce a clean studio production brief specifying Front/Side camera angles, male/female athlete clothing consistency, equipment stability, and full ROM keyframes.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              biomechanicsValid: { type: Type.BOOLEAN },
              recommendedView: { type: Type.STRING },
              validatedKeyframes: { type: Type.ARRAY, items: { type: Type.STRING } },
              productionBrief: { type: Type.STRING },
              reviewFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'biomechanicsValid',
              'recommendedView',
              'validatedKeyframes',
              'productionBrief',
              'reviewFlags',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        validation: parsed,
        externalVideoGenerated: false,
        activeFallback: '3d_biomechanics',
        model: 'gemini-4-hydrogen',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to validate exercise biomechanics.';
      res.status(mapGeminiHttpStatus(message)).json({ error: message });
    }
  });

  // Safe Wikimedia / Public Exercise Video Link Prober (strict host allowlist, zero SSRF)
  app.post('/api/videos/probe-link', requireAuth, probeRateLimiter, async (req: AuthenticatedRequest, res) => {
    try {
      const rawUrl = sanitizeBoundedString((req.body as { url?: string } | undefined)?.url, 400);
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        res.status(400).json({ error: 'Invalid URL format.' });
        return;
      }

      if (parsed.protocol !== 'https:' || parsed.hostname !== 'upload.wikimedia.org') {
        logSecurityEvent('ssrf_blocked_host', {
          route: req.originalUrl,
          uid: req.authUser?.uid,
          reason: `host=${parsed.hostname}`,
        });
        res.status(400).json({ error: 'Server link probing is restricted strictly to upload.wikimedia.org HTTPS URLs.' });
        return;
      }

      const probe = await probeExternalVideoUrl(parsed.toString());
      res.json(probe);
    } catch (err: unknown) {
      res.status(502).json({
        ok: false,
        status: 0,
        contentType: null,
        availability: 'unavailable',
        reason: 'network_error',
        timedOut: false,
        error: err instanceof Error ? err.message : 'Upstream check failed.',
      });
    }
  });

  // Proprietary Transformation DNA Server-Side Brief Synthesis (protected IP prompt)
  app.post('/api/intelligence/dna-brief', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as {
        dnaSnapshot?: {
          athleteName?: string;
          goal?: string;
          fitnessLevel?: string;
          adaptivePhase?: string;
          compositeScore?: number;
          trainingConsistencyPct?: number;
          missedWorkouts7d?: number;
          recoveryReadinessScore?: number;
          restingHrBpm?: number | null;
          restingHrDeltaBpm?: number | null;
          nutritionAdherencePct?: number;
          proteinAdherencePct?: number;
          masteredExercisesCount?: number;
          totalExercisesCount?: number;
          safetyTier?: string;
          blocksUnrestrictedTraining?: boolean;
          topStrengthPrs?: string[];
          fatiguedMuscles?: string[];
        };
      };

      const d = body.dnaSnapshot;
      if (!d || typeof d !== 'object') {
        res.status(400).json({ error: 'Verified Transformation DNA snapshot is required.' });
        return;
      }

      const ai = getAiClient();
      const prompt = [
        'Synthesize a concise, proprietary Transformation DNA Coaching Brief grounded strictly in these real metrics:',
        `- Athlete Goal: ${sanitizeBoundedString(d.goal, 40, 'general_fitness').replace(/_/g, ' ')} | Level: ${sanitizeBoundedString(d.fitnessLevel, 24, 'intermediate')}`,
        `- DNA Composite Score: ${clampFinite(d.compositeScore, 0, 100, 0)}/100 | Adaptive Phase: ${sanitizeBoundedString(d.adaptivePhase, 40, 'Consolidation')}`,
        `- 7d Workout Consistency: ${clampFinite(d.trainingConsistencyPct, 0, 100, 0)}% | Missed Planned Sessions: ${clampFinite(d.missedWorkouts7d, 0, 7, 0)}`,
        `- Recovery Readiness: ${clampFinite(d.recoveryReadinessScore, 0, 100, 70)}%${
          d.restingHrBpm
            ? ` | Wearable RHR: ${clampFinite(d.restingHrBpm, 28, 220, 62)} bpm (${
                typeof d.restingHrDeltaBpm === 'number'
                  ? `${d.restingHrDeltaBpm >= 0 ? '+' : ''}${d.restingHrDeltaBpm} vs 30d baseline`
                  : 'baseline pending'
              })`
            : ''
        }`,
        `- Nutrition Consistency (7d): ${clampFinite(d.nutritionAdherencePct, 0, 100, 0)}% | Today Protein Hit: ${clampFinite(d.proteinAdherencePct, 0, 200, 0)}%`,
        `- Exercise Mastery: ${clampFinite(d.masteredExercisesCount, 0, 100, 0)}/${clampFinite(d.totalExercisesCount, 1, 100, 56)} movements mastered`,
        `- Top Strength PRs: ${sanitizeStringArray(d.topStrengthPrs, 4, 60).join(', ') || 'None logged yet'}`,
        `- Muscles Recovering (<48h): ${sanitizeStringArray(d.fatiguedMuscles, 6, 30).join(', ') || 'None'}`,
        `- Clinical Screening Tier: ${sanitizeBoundedString(d.safetyTier, 32, 'standard')} | Training Hold: ${d.blocksUnrestrictedTraining ? 'YES' : 'No'}`,
        'Rules: Keep observations realistic and evidence-based. Separate measured facts from coaching strategy. Never invent unlogged stats or medical diagnoses.',
      ].join('\n');

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                synthesisHeadline: { type: Type.STRING },
                adaptationFocus: { type: Type.STRING },
                consistencyStrategy: { type: Type.STRING },
                recoveryNutritionSynergy: { type: Type.STRING },
                priorityCues: { type: Type.ARRAY, items: { type: Type.STRING } },
                confidenceNote: { type: Type.STRING },
              },
              required: [
                'synthesisHeadline',
                'adaptationFocus',
                'consistencyStrategy',
                'recoveryNutritionSynergy',
                'priorityCues',
                'confidenceNote',
              ],
            },
          },
        }),
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        brief: {
          ...parsed,
          generatedAt: new Date().toISOString(),
        },
        model: 'gemini-4-hydrogen',
      });
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : 'Unable to synthesize Transformation DNA brief.';
      const friendly = extractReadableErrorMessage(err, 'Unable to synthesize Transformation DNA brief.');
      res.status(mapGeminiHttpStatus(rawMessage)).json({ error: friendly });
    }
  });

  // Weekly AI Fitness Report Generator (Consumer Transformation Insights via Gemini)
  app.post('/api/reports/weekly', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as {
        profile?: CoachRequestBody['profile'];
        telemetry?: {
          workoutsCompleted7d?: number;
          activeDays7d?: number;
          targetDaysPerWeek?: number;
          totalMinutes7d?: number;
          avgCompletionPct?: number;
          lastFeedback?: string | null;
          consistencyStreakDays?: number;
          caloriesConsumedToday?: number;
          caloriesTarget?: number;
          proteinConsumedToday?: number;
          proteinTarget?: number;
          waterConsumedMl?: number;
          waterTargetMl?: number;
          recoveryScore?: number | null;
          restDayRecommended?: boolean;
        };
        personalRecords?: Array<{ exerciseName: string; weightKg: number; reps: number; estimated1RmKg: number }>;
        weightDeltaKg?: number;
      };

      if (!body.telemetry && !body.profile) {
        res.status(400).json({ error: 'Telemetry or profile snapshot is required to generate a weekly report.' });
        return;
      }

      const ai = getAiClient();
      const p = body.profile ?? {};
      const t = body.telemetry ?? {};
      const prs = Array.isArray(body.personalRecords) ? body.personalRecords.slice(0, 5) : [];

      const prompt = [
        'Generate a crisp, encouraging, data-grounded Weekly AI Fitness Report for this individual gym/home athlete.',
        'Base every observation strictly on the numbers provided below — never invent workouts or PRs that are not listed:',
        `- Athlete: ${p.name || 'Athlete'} | Goal: ${(p.goal || 'fat_loss').replace(/_/g, ' ')} | Fitness Level: ${p.fitness_level || 'intermediate'} | Location: ${p.training_location || 'gym'} | Diet: ${(p.dietary_preference || 'balanced').replace(/_/g, ' ')}`,
        `- 7-Day Training: ${t.workoutsCompleted7d ?? 0} workouts across ${t.activeDays7d ?? 0}/${t.targetDaysPerWeek ?? 4} target days | Total time: ${t.totalMinutes7d ?? 0} min | Avg completion: ${t.avgCompletionPct ?? 0}% | Last RPE feedback: ${t.lastFeedback || 'none'}`,
        `- Consistency Streak: ${t.consistencyStreakDays ?? 0} consecutive active days | Net weight trend: ${body.weightDeltaKg ?? 0} kg`,
        `- Today's Nutrition & Hydration: ${t.caloriesConsumedToday ?? 0}/${t.caloriesTarget ?? 2200} kcal | Protein: ${t.proteinConsumedToday ?? 0}/${t.proteinTarget ?? 140}g | Water: ${t.waterConsumedMl ?? 0}/${t.waterTargetMl ?? 2500} ml`,
        `- Recovery Readiness: ${t.recoveryScore !== null && t.recoveryScore !== undefined ? `${t.recoveryScore}%` : 'Not logged'} | Rest day suggested: ${t.restDayRecommended ? 'Yes' : 'No'}`,
        `- Strength PRs on file: ${prs.length ? prs.map(pr => `${pr.exerciseName} ${pr.weightKg}kg × ${pr.reps} (est 1RM ${pr.estimated1RmKg}kg)`).join('; ') : 'None logged yet'}`,
        'Return concise, high-signal analysis tailored to their beginner/intermediate/advanced level and dietary preference. Frame nutrition and adaptation trends as realistic ranges without medical diagnosis.',
      ].join('\n');

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                consistencySummary: { type: Type.STRING },
                strengthProgress: { type: Type.STRING },
                nutritionAdherence: { type: Type.STRING },
                recoveryGuidance: { type: Type.STRING },
                nextWeekFocus: { type: Type.STRING },
                actionItems: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'headline',
                'consistencySummary',
                'strengthProgress',
                'nutritionAdherence',
                'recoveryGuidance',
                'nextWeekFocus',
                'actionItems',
              ],
            },
          },
        }),
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        report: {
          ...parsed,
          generatedAt: new Date().toISOString(),
        },
        model: 'gemini-4-hydrogen',
      });
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : 'Unable to generate weekly fitness report.';
      const friendly = extractReadableErrorMessage(err, 'Unable to generate weekly fitness report.');
      res.status(mapGeminiHttpStatus(rawMessage)).json({ error: friendly });
    }
  });

  // AI Physique Architect — Personalized Biomechanical & Transformation Synthesis
  app.post('/api/architect/synthesize', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body ?? {}) as {
        config?: {
          desiredPhysique?: string;
          primaryGoal?: string;
          fitnessLevel?: string;
          trainingDaysPerWeek?: number;
          sessionDurationMin?: number;
          trainingLocation?: string;
          trainingExperienceMonths?: number;
          availableEquipment?: string[];
          targetBodyAreas?: string[];
          injuriesAndRestrictions?: string[];
          customRestrictionNotes?: string;
          dietaryPreference?: string;
        };
        adaptiveStatus?: string;
        readinessScore?: number | null;
        consistencyPct7d?: number;
        selectedSplitSummary?: string[];
        nutrition?: {
          caloriesTarget?: number;
          proteinTargetG?: number;
          carbsTargetG?: number;
          fatTargetG?: number;
        };
      };

      if (!body.config) {
        res.status(400).json({ error: 'Physique Architect configuration is required.' });
        return;
      }

      const c = body.config;
      const ai = getAiClient();
      const prompt = [
        'You are the biomechanical coaching strategist inside TRANSFORM AI V25 Physique Architect.',
        'Synthesize a concise, realistic, evidence-based coaching brief for this athlete:',
        `- Desired Physique: ${String(c.desiredPhysique || 'lean_athletic').slice(0, 48).replace(/_/g, ' ')} | Primary Goal: ${String(c.primaryGoal || 'body_recomposition').slice(0, 40).replace(/_/g, ' ')}`,
        `- Fitness Level: ${String(c.fitnessLevel || 'intermediate').slice(0, 24)} (${Number(c.trainingExperienceMonths || 12)} months experience) | Location: ${String(c.trainingLocation || 'gym').slice(0, 16)}`,
        `- Schedule: ${Number(c.trainingDaysPerWeek || 4)} days/week · ${Number(c.sessionDurationMin || 45)} min/session | Equipment: ${(c.availableEquipment ?? []).slice(0, 12).join(', ') || 'standard'}`,
        `- Priority Body Areas: ${(c.targetBodyAreas ?? []).slice(0, 8).join(', ') || 'full_body'}`,
        `- Injuries & Restrictions: ${(c.injuriesAndRestrictions ?? []).slice(0, 8).join(', ') || 'none'} ${c.customRestrictionNotes ? `| Notes: ${String(c.customRestrictionNotes).slice(0, 200)}` : ''}`,
        `- Current Adaptive State: ${String(body.adaptiveStatus || 'Balanced Progression')} | Readiness: ${body.readinessScore ?? 'Unlogged'}% | 7d Adherence: ${body.consistencyPct7d ?? 0}%`,
        `- Program Split: ${(body.selectedSplitSummary ?? []).slice(0, 6).join(' ; ')}`,
        `- Connected Nutrition: ${body.nutrition?.caloriesTarget ?? 2200} kcal | ${body.nutrition?.proteinTargetG ?? 140}g P / ${body.nutrition?.carbsTargetG ?? 220}g C / ${body.nutrition?.fatTargetG ?? 65}g F | Diet: ${String(c.dietaryPreference || 'balanced').replace(/_/g, ' ')}`,
        'Important safety rules: Never guarantee exact transformation dates or fixed body shapes, never endorse spot fat reduction, never fabricate scientific citations or clinician clearance, account carefully for injuries/recovery, and keep guidance clear and practical.',
      ].join('\n');

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                programThesis: { type: Type.STRING },
                biomechanicalFocus: { type: Type.STRING },
                recoveryAndSafetyNote: { type: Type.STRING },
                nutritionSynergyNote: { type: Type.STRING },
                coachingCues: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'programThesis',
                'biomechanicalFocus',
                'recoveryAndSafetyNote',
                'nutritionSynergyNote',
                'coachingCues',
              ],
            },
          },
        }),
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        synthesis: {
          ...parsed,
          generatedAt: new Date().toISOString(),
        },
        model: 'gemini-4-hydrogen',
      });
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : 'Unable to synthesize physique blueprint.';
      const friendly = extractReadableErrorMessage(err, 'Unable to synthesize physique blueprint.');
      res.status(mapGeminiHttpStatus(rawMessage)).json({ error: friendly });
    }
  });

  // Subscription & Payment Gateway Verification Boundaries (no client-side unlocks allowed)
  app.get('/api/subscriptions/status', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({
      uid: req.authUser?.uid ?? null,
      gatewayConfigured: false,
      provider: null,
      plan: 'free',
      status: 'free',
      canPurchase: false,
      canCancel: false,
      message:
        'No payment gateway is connected. Only verified server-side payment events may grant or revoke premium access.',
    });
  });

  app.post('/api/subscriptions/checkout', requireAuth, (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as {
      acceptedTermsVersion?: string;
      acceptedAtIso?: string;
    };
    const version = sanitizeBoundedString(body.acceptedTermsVersion, 32);
    const acceptedAt = sanitizeBoundedString(body.acceptedAtIso, 64);
    if (!version || !acceptedAt) {
      res.status(400).json({
        error: 'Explicit Terms, Cancellation Policy, and Refund Policy acceptance is required before checkout.',
      });
      return;
    }

    res.status(501).json({
      code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
      gatewayConfigured: false,
      acceptedRecorded: { version, acceptedAt },
      error:
        'Paid billing is not enabled yet. A server-side payment gateway (Stripe/Razorpay/Google Play Billing) must be integrated before checkout can collect payments or grant Pro access.',
    });
  });

  app.post('/api/subscriptions/cancel', requireAuth, (req: AuthenticatedRequest, res) => {
    const body = (req.body ?? {}) as { reason?: string };
    const _reason = sanitizeBoundedString(body.reason, 300);

    res.status(501).json({
      code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
      gatewayConfigured: false,
      canceled: false,
      error:
        'Subscription cancellation cannot run yet because no live payment gateway or active billing subscription exists. Nothing was simulated.',
    });
  });

  app.post('/api/webhooks/payments', (req, res) => {
    logSecurityEvent('config_unavailable', {
      route: req.originalUrl,
      ip: req.ip,
      reason: 'payment_webhook_gateway_not_configured',
    });
    res.status(501).json({
      code: 'PAYMENT_WEBHOOK_NOT_CONFIGURED',
      error:
        'Payment webhook verification is not configured yet. Unverified requests cannot grant or revoke entitlements.',
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (!fs.existsSync(distIndexPath)) {
      console.error(
        `Production build output missing at ${distIndexPath}. Run "npm run build" before starting the server.`,
      );
    }

    app.use(
      express.static(distDir, {
        index: 'index.html',
        setHeaders(res, filePath) {
          if (filePath.endsWith(`${path.sep}index.html`) || filePath === distIndexPath) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );

    const sendSpaIndex = (_req: Request, res: Response) => {
      if (!fs.existsSync(distIndexPath)) {
        res.status(503).type('text/plain').send('Application build missing. Run "npm run build" first.');
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(distIndexPath);
    };

    app.get('/', sendSpaIndex);
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/assets/') || path.extname(req.path) !== '') {
        next();
        return;
      }
      sendSpaIndex(req, res);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TRANSFORM AI server running (${isProd ? 'production' : 'development'}) at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
