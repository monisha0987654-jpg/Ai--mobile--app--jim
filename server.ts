import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;
const isProd = process.env.NODE_ENV === 'production';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_LENGTH = 5_500_000; // ~4 MB raw binary ceiling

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
  };
}

interface VisionAnalyzeBody {
  imageBase64?: string;
  mimeType?: string;
  dietaryPreference?: string;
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
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) return 429;
  if (message.includes('403') || message.includes('PERMISSION_DENIED')) return 403;
  return 500;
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
  return [
    'You are Aria, an elite AI Personal Gym Coach & Indian/Global Sports Nutritionist inside TRANSFORM AI.',
    'Always personalize every answer directly to the athlete profile below:',
    `- Name: ${p.name || 'Athlete'}`,
    `- Age: ${p.age ?? 'Not set'} | Sex: ${p.sex ?? 'Not set'} | Height: ${p.height_cm ?? '--'} cm | Weight: ${p.weight_kg ?? '--'} kg`,
    `- Primary Goal: ${(p.goal || 'general_fitness').replace(/_/g, ' ')}`,
    `- Fitness Level: ${p.fitness_level || 'intermediate'} | Location: ${p.training_location || 'gym'} | Session Budget: ${p.workout_duration_min ?? 40} min`,
    `- Equipment: ${(p.available_equipment ?? []).join(', ') || 'standard gym or bodyweight'}`,
    `- Dietary Preference: ${(p.dietary_preference || 'balanced').replace(/_/g, ' ')} (respect vegetarian, eggetarian, or non-vegetarian rules strictly!)`,
    `- Today's Workout: ${ctx.todaysWorkoutName || 'Daily Session'} | Readiness Score: ${ctx.recoveryScore !== null && ctx.recoveryScore !== undefined ? `${ctx.recoveryScore}%` : 'Not checked in yet'}`,
    `- Today's Nutrition: ${Math.round(ctx.caloriesConsumed ?? 0)} / ${Math.round(ctx.caloriesTarget ?? 2200)} kcal | Protein: ${Math.round(ctx.proteinConsumed ?? 0)}g / ${Math.round(ctx.proteinTarget ?? 140)}g`,
    ctx.dislikedExercises?.length
      ? `- Avoid recommending disliked movements: ${ctx.dislikedExercises.join(', ')}`
      : '',
    ctx.recentFeedback ? `- Last workout intensity feedback: ${ctx.recentFeedback}` : '',
    '',
    'Coaching Rules:',
    '1. Give concise, practical, motivating, actionable coaching tailored to their home/gym setup and dietary preference.',
    '2. Include authentic Indian and everyday meal options when discussing food (e.g., moong dal chilla, paneer bhurji, idli sambar, dal rice, chicken tikka saag, egg white bhurji, whey/mango protein shakes) respecting Vegetarian / Eggetarian / Non-Vegetarian constraints.',
    '3. If the user mentions sharp pain, dizziness, chest pain, or injury, prioritize medical safety: advise stopping that movement immediately and consulting a physician before continuing.',
    '4. Keep responses clean, structured, and under 180 words unless asked for a detailed weekly breakdown.',
  ]
    .filter(Boolean)
    .join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/coach', async (req, res) => {
    try {
      const body = (req.body ?? {}) as CoachRequestBody;
      const userMessage = typeof body.message === 'string' ? body.message.trim() : '';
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

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Gemini returned an empty coaching response. Please try again.' });
        return;
      }

      res.json({ reply, model: 'gemini-4-hydrogen' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected server error contacting Gemini.';
      res.status(mapGeminiHttpStatus(message)).json({ error: message });
    }
  });

  // Smart Plate AI — Vision Food Photo Nutrition Estimator
  app.post('/api/intelligence/plate-analyze', async (req, res) => {
    try {
      const body = (req.body ?? {}) as VisionAnalyzeBody;
      const imageCheck = validateImagePayload(body);
      if ('error' in imageCheck) {
        res.status(400).json({ error: imageCheck.error });
        return;
      }

      const ai = getAiClient();
      const dietaryPref = String(body.dietaryPreference || 'balanced').slice(0, 40).replace(/_/g, ' ');
      const goal = String(body.goal || 'general_fitness').slice(0, 40).replace(/_/g, ' ');

      const prompt = [
        'Inspect this meal photo accurately as a sports nutritionist.',
        'If the image does not show food or is unreadable, set isFoodPhoto=false and all macro estimates to 0.',
        `User dietary preference: ${dietaryPref}. Primary fitness goal: ${goal}.`,
        'Identify the dish (including Indian dishes when present), list visible ingredients/components, estimate total portion calories, protein_g, carbs_g, fat_g, note whether it matches their dietary preference, and give a concise nutrition tip.',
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
            ],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson);
      res.json({ analysis: parsed, model: 'gemini-4-hydrogen' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to analyze meal image.';
      res.status(mapGeminiHttpStatus(message)).json({ error: message });
    }
  });

  // AI Form Guardian — Exercise Posture Snapshot Analysis
  app.post('/api/intelligence/form-analyze', async (req, res) => {
    try {
      const body = (req.body ?? {}) as VisionAnalyzeBody;
      const imageCheck = validateImagePayload(body);
      if ('error' in imageCheck) {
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

  // Exercise Video Engine Status — Honest capability & external service disclosure
  app.get('/api/videos/engine-status', (_req, res) => {
    res.json({
      externalVideoGenerationAvailable: false,
      requiredPaidService: 'Veo / gemini-omni-1.2-flash (Paid API Key & explicit approval required)',
      fallbackEngine: 'Interactive Three.js 3D Biomechanical Demonstration Engine (44 validated exercises)',
      briefValidatorAvailable: Boolean(process.env.GEMINI_API_KEY),
      note: 'No external AI video synthesizer is activated without your explicit approval of a paid video model. Existing verified Wikimedia videos and full-body 3D biomechanical animations operate natively.',
    });
  });

  // Exercise Biomechanics & Generation Brief Validator via Free-Tier Gemini
  app.post('/api/videos/validate-biomechanics', async (req, res) => {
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
  app.post('/api/videos/probe-link', async (req, res) => {
    try {
      const rawUrl = String((req.body as { url?: string } | undefined)?.url ?? '').trim();
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        res.status(400).json({ error: 'Invalid URL format.' });
        return;
      }

      if (parsed.protocol !== 'https:' || parsed.hostname !== 'upload.wikimedia.org') {
        res.status(400).json({ error: 'Server link probing is restricted strictly to upload.wikimedia.org HTTPS URLs.' });
        return;
      }

      const upstream = await fetch(parsed.toString(), {
        method: 'HEAD',
        headers: { 'User-Agent': 'TransformAI-MediaAudit/1.0' },
      });
      res.json({
        ok: upstream.ok,
        status: upstream.status,
        contentType: upstream.headers.get('content-type'),
      });
    } catch (err: unknown) {
      res.status(502).json({
        ok: false,
        status: 0,
        error: err instanceof Error ? err.message : 'Upstream check failed.',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TRANSFORM AI server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
