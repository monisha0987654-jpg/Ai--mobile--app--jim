import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Info,
  Plus,
  RefreshCw,
  Sparkles,
  SwitchCamera,
  Upload,
  VideoOff,
} from 'lucide-react';
import type { Meal } from '@/types/database';
import type { MealSlot } from '@/lib/food-catalog';
import { DepthRing3D } from '@/components/Phoenix3D';

interface SmartPlatePanelProps {
  dietaryPreference: string;
  goal: string;
  onLogAnalyzedMeal: (slot: MealSlot, meal: Meal) => boolean;
  autoStartCamera?: boolean;
  onMealLogged?: () => void;
}

interface PlateAnalysisResult {
  isFoodPhoto: boolean;
  dishName: string;
  detectedItems: string[];
  servingEstimate: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  dietaryCompliant: boolean;
  confidenceLabel: string;
  nutritionTip: string;
  suggestedSlot: string;
}

const PORTION_OPTIONS = [0.5, 1, 1.5, 2] as const;

export const SmartPlatePanel: React.FC<SmartPlatePanelProps> = ({
  dietaryPreference,
  goal,
  onLogAnalyzedMeal,
  autoStartCamera = false,
  onMealLogged,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
  const autoStartedRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [permissionState, setPermissionState] = useState<'prompt' | 'granted' | 'denied' | 'unknown'>('unknown');
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PlateAnalysisResult | null>(null);
  const [targetSlot, setTargetSlot] = useState<MealSlot>('lunch');
  const [portionScale, setPortionScale] = useState<number>(1);
  const [loggedSuccess, setLoggedSuccess] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (mountedRef.current) {
      setCameraActive(false);
      setStartingCamera(false);
    }
  }, []);

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user' = 'environment') => {
      if (!mountedRef.current) return;
      setCameraError(null);
      setErrorMsg(null);
      setLoggedSuccess(false);

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Live camera API is unavailable in this browser context. Use "Choose Photo" below to analyze a plate image.',
        );
        return;
      }

      // Clean up any existing active stream before opening a new one
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }

      setStartingCamera(true);
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: requestedFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          // Fallback to generic camera constraint on laptops/webcams that reject facingMode
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (!mountedRef.current) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }

        streamRef.current = stream;
        setPermissionState('granted');
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch (err: unknown) {
        if (!mountedRef.current) return;
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setPermissionState('denied');
          setCameraError(
            'Camera permission was denied. Allow camera access in your browser/frame settings, or upload a meal photo below.',
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError(
            'No camera device was detected. Upload a meal photo below for Gemini macro estimation.',
          );
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setCameraError(
            'Camera is currently in use by another app. Close the other stream or upload a photo below.',
          );
        } else {
          setCameraError(
            'Could not start camera session in this preview frame. Upload a meal photo below instead.',
          );
        }
        stopCamera();
      } finally {
        if (mountedRef.current) {
          setStartingCamera(false);
        }
      }
    },
    [stopCamera],
  );

  // Inspect existing camera permission state & release camera tracks strictly on unmount
  useEffect(() => {
    mountedRef.current = true;
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'camera' as PermissionName })
        .then(status => {
          if (!mountedRef.current) return;
          if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
            setPermissionState(status.state);
          }
        })
        .catch(() => {
          // Permissions API not supported for camera in some browsers; ignore
        });
    }

    if (autoStartCamera && !autoStartedRef.current) {
      autoStartedRef.current = true;
      void startCamera('environment');
    }

    return () => {
      mountedRef.current = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
    };
  }, [autoStartCamera, startCamera]);

  const runVisionAnalysis = async (dataUrl: string) => {
    setLoading(true);
    setErrorMsg(null);
    setLoggedSuccess(false);
    setPortionScale(1);
    try {
      const res = await fetch('/api/intelligence/plate-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: 'image/jpeg',
          dietaryPreference,
          goal,
        }),
      });
      const data = (await res.json()) as { analysis?: PlateAnalysisResult; error?: string };
      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'Could not analyze food photo.');
      }
      if (!mountedRef.current) return;
      setResult(data.analysis);
      const slotRaw = data.analysis.suggestedSlot?.toLowerCase();
      if (slotRaw === 'breakfast' || slotRaw === 'lunch' || slotRaw === 'snack' || slotRaw === 'dinner') {
        setTargetSlot(slotRaw);
      }
    } catch (err: unknown) {
      if (!mountedRef.current) return;
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to analyze image right now.',
      );
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  };

  const captureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video || !cameraActive || video.readyState < 2) return;

    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const scale = Math.min(1, 1024 / Math.max(vw, vh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    stopCamera();
    setPreviewUrl(dataUrl);
    await runVisionAnalysis(dataUrl);
  };

  const handleFlipCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    void startCamera(nextFacing);
  };

  const handleImageSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    setErrorMsg(null);
    setCameraError(null);
    setLoggedSuccess(false);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        setPreviewUrl(dataUrl);
        await runVisionAnalysis(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const scaledCalories = result ? Math.max(0, Math.round(result.calories * portionScale)) : 0;
  const scaledProtein = result ? Math.max(0, Math.round(result.protein_g * portionScale * 10) / 10) : 0;
  const scaledCarbs = result ? Math.max(0, Math.round(result.carbs_g * portionScale * 10) / 10) : 0;
  const scaledFat = result ? Math.max(0, Math.round(result.fat_g * portionScale * 10) / 10) : 0;

  const handleLogToFuel = () => {
    if (!result || !result.isFoodPhoto) return;
    const items = Array.isArray(result.detectedItems) ? result.detectedItems : [];
    const meal: Meal = {
      meal_type: targetSlot,
      name: result.dishName,
      description: `${result.servingEstimate}${portionScale !== 1 ? ` (${portionScale}×)` : ''} · Smart Plate AI${
        items.length ? ` (${items.slice(0, 3).join(', ')})` : ''
      }`,
      calories: scaledCalories,
      protein_g: scaledProtein,
      carbs_g: scaledCarbs,
      fat_g: scaledFat,
      image_query: result.dishName.toLowerCase(),
      ingredients: items,
      serving_size: result.servingEstimate,
      quantity: portionScale,
      completed: true,
    };
    const ok = onLogAnalyzedMeal(targetSlot, meal);
    if (ok) {
      setLoggedSuccess(true);
      onMealLogged?.();
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Live Camera & Photo Capture Stage */}
      <div className="phoenix-surface space-y-4 rounded-3xl p-5 sm:p-6 lg:col-span-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#F43F8E]">
              Live Camera Session + Gemini Multimodal Vision
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-[#FAF8F5]">Smart Plate AI</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
              Start a live camera session or upload a plate photo (Indian thali, home-cooked bowl, shake, or restaurant meal) to estimate calories and macros.
            </p>
          </div>
          {permissionState === 'denied' && (
            <span className="shrink-0 rounded-lg border border-[#F87171]/40 bg-[#F87171]/10 px-2.5 py-1 text-[10px] font-semibold text-[#FCA5A5]">
              Cam Blocked
            </span>
          )}
        </div>

        <div className="relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-[#09090B]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />

          {cameraActive && (
            <>
              {/* Viewfinder framing corners (no backdrop-filter over video) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-6 rounded-2xl border border-dashed border-[#F43F8E]/60"
              />
              <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-semibold text-white">
                <span className="rounded-lg bg-black/75 px-2.5 py-1 text-[#34D399]">
                  ● Live Camera Ready
                </span>
                <span className="rounded-lg bg-black/75 px-2.5 py-1 text-[#D1D5DB]">
                  Center meal in frame
                </span>
              </div>
            </>
          )}

          {!cameraActive && previewUrl && (
            <img
              src={previewUrl}
              alt="Captured meal photo for AI macro estimation"
              className="h-full w-full object-cover"
            />
          )}

          {!cameraActive && !previewUrl && (
            <div className="space-y-3 p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E11D74]/30 bg-[#E11D74]/10 text-[#F43F8E]">
                <Camera className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#FAF8F5]">
                  {startingCamera
                    ? 'Requesting Camera Permission...'
                    : 'Ready to Scan Your Plate'}
                </p>
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  Tap &ldquo;Start Camera&rdquo; for a live capture session or choose an existing photo.
                </p>
              </div>
            </div>
          )}

          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 text-center">
              <Sparkles className="h-6 w-6 animate-pulse text-[#F43F8E]" />
              <span className="text-xs font-semibold text-white">
                Estimating ingredients, calories &amp; macros...
              </span>
            </div>
          )}
        </div>

        {/* Camera & Upload Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {!cameraActive ? (
            <>
              <button
                type="button"
                disabled={startingCamera || loading}
                onClick={() => void startCamera(facingMode)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/25 transition hover:brightness-110 disabled:opacity-50"
              >
                <Camera className="h-4 w-4" />
                <span>
                  {startingCamera
                    ? 'Starting Camera...'
                    : previewUrl
                    ? 'Rescan with Camera'
                    : 'Start Camera'}
                </span>
              </button>

              <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#121318] px-4 py-2 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap transition hover:border-[#E11D74]/50">
                <Upload className="h-4 w-4 text-[#F43F8E]" />
                <span>Choose Photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageSelected}
                  className="sr-only"
                />
              </label>

              {previewUrl && !loading && (
                <button
                  type="button"
                  onClick={() => void runVisionAnalysis(previewUrl)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#121318] px-4 text-xs font-semibold text-[#FAF8F5] hover:border-[#E11D74]/50"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#F43F8E]" />
                  <span>Re-Analyze</span>
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={() => void captureCameraFrame()}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2 text-xs font-bold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/30 transition hover:brightness-110 disabled:opacity-50"
              >
                <Camera className="h-4 w-4" />
                <span>Capture &amp; Estimate Macros</span>
              </button>

              <button
                type="button"
                onClick={handleFlipCamera}
                title="Switch Front / Rear Camera"
                aria-label="Switch Front or Rear Camera"
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#121318] px-3.5 text-xs font-semibold text-[#D1D5DB] hover:text-white"
              >
                <SwitchCamera className="h-4 w-4 text-[#F43F8E]" />
                <span className="hidden sm:inline">Flip</span>
              </button>

              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#121318] px-3.5 text-xs font-semibold text-[#FCA5A5] hover:border-[#F87171]/60"
              >
                <VideoOff className="h-4 w-4" />
                <span>Stop</span>
              </button>
            </>
          )}
        </div>

        {cameraError && (
          <div className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3 text-xs text-[#FDE68A]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
            <span>{cameraError}</span>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-4 py-3 text-xs text-[#FCA5A5]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Macro Breakdown & Direct Nutrition Log Action */}
      <div className="phoenix-surface flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-6">
        {result ? (
          result.isFoodPhoto ? (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#F43F8E]">
                    {result.confidenceLabel} ·{' '}
                    {result.dietaryCompliant ? 'Matches Diet Profile' : 'Review Diet Preference'}
                  </p>
                  <h3 className="mt-1 text-2xl font-extrabold text-[#FAF8F5]">
                    {result.dishName}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                    {result.servingEstimate}
                    {portionScale !== 1 ? ` · Adjusted ${portionScale}×` : ''}
                  </p>
                </div>
                <DepthRing3D
                  pct={Math.min(100, Math.round((scaledProtein / 45) * 100))}
                  size={84}
                  strokeWidth={6}
                  valueText={`${scaledCalories}`}
                  label="kcal"
                  accent="magenta"
                />
              </div>

              <div className="font-mono-tabular grid grid-cols-3 divide-x divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#09090B]/75 py-3.5 text-center text-xs">
                <div>
                  <div className="font-sans text-[11px] text-[#9CA3AF]">Protein</div>
                  <div className="mt-1 text-base font-bold text-[#34D399]">
                    {scaledProtein}g
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#9CA3AF]">Carbs</div>
                  <div className="mt-1 text-base font-bold text-[#FAF8F5]">
                    {scaledCarbs}g
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#9CA3AF]">Fats</div>
                  <div className="mt-1 text-base font-bold text-[#FAF8F5]">
                    {scaledFat}g
                  </div>
                </div>
              </div>

              {/* Quick Portion Scaler */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#09090B]/60 px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[#D1D5DB]">Portion Multiplier</span>
                <div className="flex gap-1.5">
                  {PORTION_OPTIONS.map(scale => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => {
                        setPortionScale(scale);
                        setLoggedSuccess(false);
                      }}
                      className={`min-h-[34px] rounded-lg px-2.5 font-mono-tabular text-xs font-semibold transition ${
                        portionScale === scale
                          ? 'bg-[#E11D74] text-white'
                          : 'border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {scale}×
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#FAF8F5]">Detected Ingredients</p>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                  {(result.detectedItems ?? []).join(' · ') || 'Whole meal portion'}
                </p>
              </div>

              <div className="rounded-xl border border-[#A855F7]/25 bg-[#A855F7]/10 p-3.5 text-xs leading-relaxed text-[#E9D5FF]">
                {result.nutritionTip}
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.08] pt-4">
                <select
                  value={targetSlot}
                  onChange={e => {
                    setTargetSlot(e.target.value as MealSlot);
                    setLoggedSuccess(false);
                  }}
                  aria-label="Meal diary slot"
                  className="min-h-[44px] rounded-xl border border-white/15 bg-[#09090B] px-3 text-xs font-semibold capitalize text-[#FAF8F5]"
                >
                  {(['breakfast', 'lunch', 'snack', 'dinner'] as const).map(s => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleLogToFuel}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 text-xs font-semibold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/25 transition hover:brightness-110"
                >
                  {loggedSuccess ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Logged to Today’s Nutrition</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>Log to Today’s Fuel</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2 py-8 text-center">
              <p className="text-base font-bold text-[#FAF8F5]">No Meal Detected in Image</p>
              <p className="text-xs text-[#9CA3AF]">
                Capture or upload a clear top-down or 45° frame of your plate or drink so Gemini can estimate portion macros accurately.
              </p>
            </div>
          )
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
            <Sparkles className="h-7 w-7 text-[#F43F8E]" />
            <h3 className="text-base font-bold text-[#FAF8F5]">Instant Camera Macro Estimation</h3>
            <p className="max-w-sm text-xs leading-relaxed text-[#9CA3AF]">
              Smart Plate AI snaps your meal directly from your camera, estimates calories, protein, carbs &amp; fats, and logs straight into today’s nutrition diary.
            </p>
          </div>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.08] bg-[#09090B]/70 px-3.5 py-2.5 text-[11px] text-[#9CA3AF]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#60A5FA]" />
          <span>
            Camera photo nutrition values are visual estimates (±15–20% depending on hidden oils, ghee, and portion depth). Adjust portion multiplier before logging if needed.
          </span>
        </div>
      </div>
    </div>
  );
};

