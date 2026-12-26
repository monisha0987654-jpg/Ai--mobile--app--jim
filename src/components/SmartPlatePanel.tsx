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
import { authenticatedFetch } from '@/lib/firebase';
import { DepthCard, DepthRing3D } from '@/components/Phoenix3D';
import { AnimatedNumber, GPUProgressBar, TactileButton } from '@/components/MotionPrimitives';

interface SmartPlatePanelProps {
  dietaryPreference: string;
  allergies?: string[];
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
  allergenWarnings?: string[];
  uncertaintyNote?: string;
}

const PORTION_OPTIONS = [0.5, 1, 1.5, 2] as const;

export const SmartPlatePanel: React.FC<SmartPlatePanelProps> = ({
  dietaryPreference,
  allergies = [],
  goal,
  onLogAnalyzedMeal,
  autoStartCamera = false,
  onMealLogged,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
  const autoStartedRef = useRef(false);
  const shutterTimerRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [permissionState, setPermissionState] = useState<'prompt' | 'granted' | 'denied' | 'unknown'>('unknown');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [shutterFlashKey, setShutterFlashKey] = useState<number>(0);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PlateAnalysisResult | null>(null);
  const [targetSlot, setTargetSlot] = useState<MealSlot>('lunch');
  const [portionScale, setPortionScale] = useState<number>(1);
  const [loggedSuccess, setLoggedSuccess] = useState(false);

  const triggerShutterFlash = useCallback(() => {
    if (shutterTimerRef.current !== null) {
      window.clearTimeout(shutterTimerRef.current);
      shutterTimerRef.current = null;
    }
    setShutterFlashKey(Date.now());
    shutterTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) {
        setShutterFlashKey(0);
      }
      shutterTimerRef.current = null;
    }, 380);
  }, []);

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
      if (shutterTimerRef.current !== null) {
        window.clearTimeout(shutterTimerRef.current);
        shutterTimerRef.current = null;
      }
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
      const res = await authenticatedFetch('/api/intelligence/plate-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: 'image/jpeg',
          dietaryPreference,
          allergies,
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
    triggerShutterFlash();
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
      nutrition_source: 'ai_photo_estimate',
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
      <DepthCard
        intensity={3.6}
        lightSweep={cameraActive || loading}
        style={{ '--stagger': 0 } as React.CSSProperties}
        className="motion-card-enter space-y-4 rounded-3xl p-5 sm:p-6 lg:col-span-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D6B98C]">
              Live Camera Session + Gemini Multimodal Vision
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-[#FAF8F5]">Smart Plate AI</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
              Snap a live plate photo or upload an image (Indian thali, bowl, or shake) for instant macro analysis.
            </p>
            {allergies.length > 0 && (
              <p className="mt-1.5 text-[11px] font-medium text-[#FBBF24]">
                Active exclusions checked visually (not guaranteed): {allergies.join(', ')}
              </p>
            )}
          </div>
          {permissionState === 'denied' && (
            <span className="shrink-0 rounded-lg border border-[#F87171]/40 bg-[#F87171]/10 px-2.5 py-1 text-[10px] font-semibold text-[#FCA5A5]">
              Cam Blocked
            </span>
          )}
        </div>

        <div className="relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-[#07080B]">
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
                className="pointer-events-none absolute inset-6 rounded-2xl border border-dashed border-[#34D399]/65"
              />
              <span aria-hidden="true" className="pointer-events-none absolute left-5 top-5 h-4 w-4 rounded-tl border-l-2 border-t-2 border-[#34D399]" />
              <span aria-hidden="true" className="pointer-events-none absolute right-5 top-5 h-4 w-4 rounded-tr border-r-2 border-t-2 border-[#34D399]" />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-5 left-5 h-4 w-4 rounded-bl border-b-2 border-l-2 border-[#34D399]" />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-5 right-5 h-4 w-4 rounded-br border-b-2 border-r-2 border-[#34D399]" />
              <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-semibold text-white">
                <span className="rounded-lg bg-black/75 px-2.5 py-1 text-[#34D399]">
                  Live Camera Ready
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
              className="motion-hero-media-reveal h-full w-full object-cover"
            />
          )}

          {!cameraActive && !previewUrl && (
            <div className="motion-screen-enter space-y-3 p-6 text-center">
              <div className="relative mx-auto flex h-14 w-14 items-center justify-center">
                <div className="motion-emerald-breathe absolute inset-0 rounded-2xl border border-[#34D399]/40 bg-[#10B981]/12" />
                <Camera className="relative z-10 h-6 w-6 text-[#34D399]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#FAF8F5]">
                  {startingCamera
                    ? 'Requesting Camera Permission...'
                    : 'Ready to Scan Your Plate'}
                </p>
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  Tap &ldquo;Start Camera&rdquo; for a live capture session or choose a photo.
                </p>
              </div>
            </div>
          )}

          {loading && (
            <div
              role="status"
              aria-live="polite"
              data-testid="smart-plate-scanning-overlay"
              className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden bg-[#07080B]/50 backdrop-blur-[1px]"
            >
              {/* Diagonal pearlescent shimmer sweep */}
              <div
                aria-hidden="true"
                className="animate-plate-shimmer absolute inset-0 -left-[30%] w-[160%] bg-gradient-to-r from-transparent via-[#A7F3D0]/[0.16] via-50% to-transparent"
              />

              {/* Precision optical emerald laser scan */}
              <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
                <div className="animate-plate-scan absolute inset-0">
                  <div className="relative -top-8 flex h-20 w-full items-center">
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#10B981]/32 to-transparent" />
                    <div className="relative h-[2.5px] w-full bg-gradient-to-r from-transparent via-[#34D399] to-transparent shadow-[0_0_24px_5px_rgba(52,211,153,0.75)]">
                      <div className="mx-auto h-full w-3/4 bg-gradient-to-r from-transparent via-white/95 to-transparent" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Optical precision HUD corner reticles */}
              <div aria-hidden="true" className="absolute inset-4 rounded-xl border border-[#34D399]/35" />
              <span aria-hidden="true" className="absolute left-3.5 top-3.5 h-5 w-5 rounded-tl-md border-l-2 border-t-2 border-[#6EE7B7]" />
              <span aria-hidden="true" className="absolute right-3.5 top-3.5 h-5 w-5 rounded-tr-md border-r-2 border-t-2 border-[#6EE7B7]" />
              <span aria-hidden="true" className="absolute bottom-3.5 left-3.5 h-5 w-5 rounded-bl-md border-b-2 border-l-2 border-[#6EE7B7]" />
              <span aria-hidden="true" className="absolute bottom-3.5 right-3.5 h-5 w-5 rounded-br-md border-b-2 border-r-2 border-[#6EE7B7]" />

              <div className="relative z-10 w-[min(84%,268px)] space-y-2 rounded-2xl border border-[#34D399]/40 bg-[#07080B]/90 px-4 py-3 shadow-[0_16px_40px_rgba(0,0,0,0.9),0_0_28px_-6px_rgba(16,185,129,0.5)] backdrop-blur-md">
                <div className="flex items-center justify-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#34D399]" />
                  <span className="text-xs font-semibold text-[#FAF8F5]">
                    Scanning plate &amp; estimating macros...
                  </span>
                </div>
                <GPUProgressBar
                  pct={78}
                  heightClass="h-1"
                  trackClassName="bg-white/10"
                  barClassName="bg-gradient-to-r from-[#059669] via-[#34D399] to-[#A7F3D0]"
                />
              </div>
            </div>
          )}

          {shutterFlashKey > 0 && (
            <div
              key={shutterFlashKey}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
            >
              {/* Crisp optical strobe flash */}
              <div
                className="animate-shutter-flash absolute inset-0 bg-[radial-gradient(circle_at_center,#ffffff_0%,rgba(255,255,255,0.92)_55%,rgba(214,185,140,0.24)_100%)]"
              />
              {/* Dual mechanical shutter blades */}
              <div className="animate-shutter-curtain-top absolute inset-x-0 top-0 h-1/2 bg-[#07080B]/90" />
              <div className="animate-shutter-curtain-bottom absolute inset-x-0 bottom-0 h-1/2 bg-[#07080B]/90" />
            </div>
          )}
        </div>

        {/* Camera & Upload Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {!cameraActive ? (
            <>
              <TactileButton
                glow="emerald"
                disabled={startingCamera || loading}
                onClick={() => void startCamera(facingMode)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-4 py-2 text-xs font-bold text-[#07080B] whitespace-nowrap hover:brightness-105 disabled:opacity-50"
              >
                <Camera className="h-4 w-4" />
                <span>
                  {startingCamera
                    ? 'Starting Camera...'
                    : previewUrl
                    ? 'Rescan with Camera'
                    : 'Start Camera'}
                </span>
              </TactileButton>

              <label className="motion-btn-tactile inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0D0F14] px-4 py-2 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap hover:border-[#D6B98C]/50">
                <Upload className="h-4 w-4 text-[#D6B98C]" />
                <span>Choose Photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageSelected}
                  className="sr-only"
                />
              </label>

              {previewUrl && !loading && (
                <TactileButton
                  glow="subtle"
                  onClick={() => void runVisionAnalysis(previewUrl)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0D0F14] px-4 text-xs font-semibold text-[#FAF8F5] hover:border-[#D6B98C]/50"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#D6B98C]" />
                  <span>Re-Analyze</span>
                </TactileButton>
              )}
            </>
          ) : (
            <>
              <TactileButton
                glow="emerald"
                disabled={loading}
                onClick={() => void captureCameraFrame()}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 py-2 text-xs font-bold text-[#07080B] whitespace-nowrap hover:brightness-105 disabled:opacity-50"
              >
                <Camera className="h-4 w-4" />
                <span>Capture &amp; Estimate Macros</span>
              </TactileButton>

              <TactileButton
                glow="subtle"
                onClick={handleFlipCamera}
                title="Switch Front / Rear Camera"
                aria-label="Switch Front or Rear Camera"
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0D0F14] px-3.5 text-xs font-semibold text-[#D1D5DB] hover:text-white"
              >
                <SwitchCamera className="h-4 w-4 text-[#D6B98C]" />
                <span className="hidden sm:inline">Flip</span>
              </TactileButton>

              <TactileButton
                glow="none"
                onClick={stopCamera}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0D0F14] px-3.5 text-xs font-semibold text-[#FCA5A5] hover:border-[#F87171]/60"
              >
                <VideoOff className="h-4 w-4" />
                <span>Stop</span>
              </TactileButton>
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
      </DepthCard>

      {/* Macro Breakdown & Direct Nutrition Log Action */}
      <DepthCard
        intensity={3.6}
        lightSweep={Boolean(result?.isFoodPhoto)}
        style={{ '--stagger': 1 } as React.CSSProperties}
        className="motion-card-enter flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-6"
      >
        {loading ? (
          <div className="space-y-5 py-2" aria-busy="true" aria-live="polite">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-2.5">
                <div className="relative h-3.5 w-44 overflow-hidden rounded-lg bg-white/[0.06]">
                  <div className="animate-plate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-[#34D399]/25 to-transparent" />
                </div>
                <div className="relative h-7 w-56 overflow-hidden rounded-xl bg-white/[0.08]">
                  <div className="animate-plate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.16] to-transparent" />
                </div>
                <div className="relative h-3.5 w-36 overflow-hidden rounded-lg bg-white/[0.05]">
                  <div className="animate-plate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.10] to-transparent" />
                </div>
              </div>
              <div className="relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-full border border-[#34D399]/30 bg-white/[0.04]">
                <div className="animate-plate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-[#34D399]/30 to-transparent" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/[0.08] bg-[#07080B]/75 p-4">
              {[0, 1, 2].map(idx => (
                <div key={idx} className="space-y-2 text-center">
                  <div className="mx-auto h-3 w-12 rounded bg-white/[0.06]" />
                  <div className="relative mx-auto h-5 w-14 overflow-hidden rounded-lg bg-white/[0.09]">
                    <div className="animate-plate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-[#34D399]/20 to-transparent" />
                  </div>
                </div>
              ))}
            </div>

            <div className="relative h-14 overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.03]">
              <div className="animate-plate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />
            </div>

            <p className="text-center text-xs font-medium text-[#9CA3AF]">
              Smart Plate AI is analyzing plate portions and nutritional density...
            </p>
          </div>
        ) : result ? (
          result.isFoodPhoto ? (
            <div data-testid="smart-plate-result-reveal" className="space-y-5">
              <div
                style={{ '--stagger': 0 } as React.CSSProperties}
                className="motion-card-enter flex items-start justify-between gap-4"
              >
                <div>
                  <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#D6B98C]">
                    <span className="rounded-md border border-[#34D399]/35 bg-[#34D399]/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
                      AI Visual Estimate
                    </span>
                    <span>
                      {result.confidenceLabel} ·{' '}
                      {result.dietaryCompliant ? 'Matches Diet Profile' : 'Review Diet Preference'}
                    </span>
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
                  size={86}
                  strokeWidth={6}
                  valueText={`${scaledCalories}`}
                  label="kcal"
                  accent="emerald"
                />
              </div>

              <div
                style={{ '--stagger': 1 } as React.CSSProperties}
                className="motion-card-enter font-mono-tabular grid grid-cols-3 divide-x divide-white/[0.08] rounded-2xl border border-[#34D399]/25 bg-[#07080B]/75 py-3.5 text-center text-xs"
              >
                <div>
                  <div className="font-sans text-[11px] text-[#9CA3AF]">Protein</div>
                  <div className="mt-1 text-base font-bold text-[#34D399]">
                    <AnimatedNumber value={scaledProtein} decimals={1} durationMs={420} format={v => `${v}g`} />
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#9CA3AF]">Carbs</div>
                  <div className="mt-1 text-base font-bold text-[#EAD7B7]">
                    <AnimatedNumber value={scaledCarbs} decimals={1} durationMs={420} format={v => `${v}g`} />
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#9CA3AF]">Fats</div>
                  <div className="mt-1 text-base font-bold text-[#CBD5E1]">
                    <AnimatedNumber value={scaledFat} decimals={1} durationMs={420} format={v => `${v}g`} />
                  </div>
                </div>
              </div>

              {/* Quick Portion Scaler */}
              <div
                style={{ '--stagger': 2 } as React.CSSProperties}
                className="motion-card-enter flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#07080B]/60 px-3.5 py-2.5"
              >
                <span className="text-xs font-semibold text-[#D1D5DB]">Portion Multiplier</span>
                <div className="flex gap-1.5">
                  {PORTION_OPTIONS.map(scale => (
                    <TactileButton
                      key={scale}
                      glow={portionScale === scale ? 'subtle' : 'none'}
                      onClick={() => {
                        setPortionScale(scale);
                        setLoggedSuccess(false);
                      }}
                      className={`min-h-[34px] rounded-lg px-2.5 font-mono-tabular text-xs font-semibold ${
                        portionScale === scale
                          ? 'bg-[#D6B98C] text-[#07080B]'
                          : 'border border-white/10 bg-[#13161E] text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {scale}×
                    </TactileButton>
                  ))}
                </div>
              </div>

              <div style={{ '--stagger': 3 } as React.CSSProperties} className="motion-card-enter space-y-3">
                <div>
                  <p className="text-xs font-semibold text-[#FAF8F5]">Detected Ingredients</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                    {(result.detectedItems ?? []).join(' · ') || 'Whole meal portion'}
                  </p>
                </div>

                {Array.isArray(result.allergenWarnings) && result.allergenWarnings.length > 0 && (
                  <div className="rounded-xl border border-[#F87171]/45 bg-[#F87171]/12 p-3.5 text-xs leading-relaxed text-[#FECACA]">
                    <p className="font-bold text-[#FCA5A5]">
                      Potential Allergen / Dietary Warning (Visual Check)
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {result.allergenWarnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rounded-xl border border-[#D6B98C]/25 bg-[#D6B98C]/10 p-3.5 text-xs leading-relaxed text-[#EAD7B7]">
                  {result.nutritionTip}
                </div>

                {result.uncertaintyNote && (
                  <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
                    {result.uncertaintyNote}
                  </div>
                )}
              </div>

              <div
                style={{ '--stagger': 4 } as React.CSSProperties}
                className="motion-card-enter flex flex-wrap items-center gap-3 border-t border-white/[0.08] pt-4"
              >
                <select
                  value={targetSlot}
                  onChange={e => {
                    setTargetSlot(e.target.value as MealSlot);
                    setLoggedSuccess(false);
                  }}
                  aria-label="Meal diary slot"
                  className="min-h-[44px] rounded-xl border border-white/15 bg-[#07080B] px-3 text-xs font-semibold capitalize text-[#FAF8F5]"
                >
                  {(['breakfast', 'lunch', 'snack', 'dinner'] as const).map(s => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <TactileButton
                  glow="emerald"
                  onClick={handleLogToFuel}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 text-xs font-bold text-[#07080B] whitespace-nowrap hover:brightness-105"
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
                </TactileButton>
              </div>
            </div>
          ) : (
            <div className="motion-screen-enter space-y-2 py-8 text-center">
              <p className="text-base font-bold text-[#FAF8F5]">No Meal Detected in Image</p>
              <p className="text-xs text-[#9CA3AF]">
                Capture or upload a clear top-down or 45° frame of your plate or drink so Gemini can estimate portion macros accurately.
              </p>
            </div>
          )
        ) : (
          <div className="motion-screen-enter flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
            <div className="relative flex h-12 w-12 items-center justify-center">
              <div className="motion-emerald-breathe absolute inset-0 rounded-2xl border border-[#34D399]/35 bg-[#10B981]/12" />
              <Sparkles className="relative z-10 h-6 w-6 text-[#34D399]" />
            </div>
            <h3 className="text-base font-bold text-[#FAF8F5]">Instant Camera Macro Estimation</h3>
            <p className="max-w-sm text-xs leading-relaxed text-[#9CA3AF]">
              Smart Plate AI snaps your meal directly from your camera, estimates calories, protein, carbs &amp; fats, and logs straight into today’s nutrition diary.
            </p>
          </div>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.08] bg-[#09090B]/70 px-3.5 py-2.5 text-[11px] text-[#9CA3AF]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#60A5FA]" />
          <span>
            Camera photo nutrition values are visual estimates (±15–20% depending on hidden oils, ghee, and portion depth) and cannot guarantee allergen safety — hidden ingredients, cooking fats, sauces, or cross-contamination are not detectable from photos. Verify ingredients directly before consuming.
          </span>
        </div>
      </DepthCard>
    </div>
  );
};

