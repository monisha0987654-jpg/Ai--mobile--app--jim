import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Info,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { FormAnalysisRecord } from '@/lib/storage';
import { authenticatedFetch } from '@/lib/firebase';
import { DepthRing3D } from '@/components/Phoenix3D';

interface FormGuardianPanelProps {
  goal: string;
  history: FormAnalysisRecord[];
  onSaveSession: (record: FormAnalysisRecord) => void;
}

interface PostureAiResponse {
  personDetected: boolean;
  detectedExercise: string;
  postureScore: number;
  readinessStatus: string;
  jointAlignmentCues: string[];
  safetyWarnings: string[];
}

const TARGET_MOVEMENTS = [
  'Barbell / Bodyweight Squat',
  'Push-Up',
  'Overhead Press',
  'Romanian Deadlift',
  'Plank Hold',
];

export const FormGuardianPanel: React.FC<FormGuardianPanelProps> = ({
  goal,
  history,
  onSaveSession,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevLumaRef = useRef<Uint8Array | null>(null);
  const repPhaseRef = useRef<'rest' | 'active'>('rest');

  const [selectedExercise, setSelectedExercise] = useState(TARGET_MOVEMENTS[0]);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [motionPct, setMotionPct] = useState(0);
  const [repCount, setRepCount] = useState(0);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<PostureAiResponse | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    prevLumaRef.current = null;
    setCameraActive(false);
    setMotionPct(0);
  };

  const startCamera = async () => {
    setCameraError(null);
    setAnalysisError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Camera API unavailable in this browser context. You can still upload a posture photo below for Gemini biomechanical inspection.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setRepCount(0);
      repPhaseRef.current = 'rest';
      setCameraActive(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access in your browser settings or upload a posture photo below.'
          : 'Could not initialize device camera. Upload a posture photo below for Gemini snapshot form review.';
      setCameraError(msg);
      stopCamera();
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Client-side optical motion-cadence detector (real pixel luminance difference on live camera feed)
  useEffect(() => {
    if (!cameraActive) return;
    if (!sampleCanvasRef.current) {
      sampleCanvasRef.current = document.createElement('canvas');
      sampleCanvasRef.current.width = 48;
      sampleCanvasRef.current.height = 36;
    }

    const id = window.setInterval(() => {
      const video = videoRef.current;
      const canvas = sampleCanvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, 48, 36);
      const { data } = ctx.getImageData(0, 0, 48, 36);
      const currentLuma = new Uint8Array(48 * 36);
      for (let i = 0; i < currentLuma.length; i++) {
        const p = i * 4;
        currentLuma[i] = Math.round(data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114);
      }

      if (prevLumaRef.current) {
        let diffSum = 0;
        for (let i = 0; i < currentLuma.length; i++) {
          const d = Math.abs(currentLuma[i] - prevLumaRef.current[i]);
          if (d > 14) diffSum++;
        }
        const pct = Math.min(100, Math.round((diffSum / currentLuma.length) * 100));
        setMotionPct(pct);

        // Hysteresis peak cycle: enter active phase above 18% frame motion, complete rep when settling below 7%
        if (repPhaseRef.current === 'rest' && pct >= 18) {
          repPhaseRef.current = 'active';
        } else if (repPhaseRef.current === 'active' && pct <= 7) {
          repPhaseRef.current = 'rest';
          setRepCount(r => r + 1);
        }
      }
      prevLumaRef.current = currentLuma;
    }, 150);

    return () => window.clearInterval(id);
  }, [cameraActive]);

  const sendFrameForGeminiAnalysis = async (base64DataUrl: string, mimeType: string) => {
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const res = await authenticatedFetch('/api/intelligence/form-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64DataUrl,
          mimeType,
          exerciseName: selectedExercise,
          goal,
        }),
      });
      const data = (await res.json()) as { analysis?: PostureAiResponse; error?: string };
      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'Form analysis failed.');
      }
      setAiResult(data.analysis);
      if (data.analysis.personDetected) {
        onSaveSession({
          id: `form-${Date.now()}`,
          exerciseName: data.analysis.detectedExercise || selectedExercise,
          postureScore: data.analysis.postureScore,
          repCount,
          readinessStatus: data.analysis.readinessStatus,
          cues: data.analysis.jointAlignmentCues.slice(0, 3),
          createdAt: new Date().toISOString(),
        });
      }
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to reach Form Guardian backend.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const captureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video || !cameraActive || video.readyState < 2) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 800 / Math.max(1, video.videoWidth || 640));
    canvas.width = Math.round((video.videoWidth || 640) * scale);
    canvas.height = Math.round((video.videoHeight || 480) * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    setPreviewDataUrl(dataUrl);
    await sendFrameForGeminiAnalysis(dataUrl, 'image/jpeg');
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const img = new Image();
      img.onload = async () => {
        const scale = Math.min(1, 900 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        setPreviewDataUrl(dataUrl);
        await sendFrameForGeminiAnalysis(dataUrl, 'image/jpeg');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Camera / Frame Stage */}
        <div className="phoenix-surface space-y-4 rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#D6B98C]">
                Live Camera + Gemini Posture Check
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-[#F8FAFC]">AI Form Guardian</h2>
            </div>

            <select
              value={selectedExercise}
              onChange={e => setSelectedExercise(e.target.value)}
              aria-label="Target exercise for posture check"
              className="min-h-[40px] rounded-xl border border-white/10 bg-[#07080B] px-3 text-xs font-semibold text-[#F8FAFC] outline-none focus:border-[#D6B98C]"
            >
              {TARGET_MOVEMENTS.map(m => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#07080B]">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />

            {!cameraActive && previewDataUrl && (
              <img
                src={previewDataUrl}
                alt="Uploaded exercise posture frame"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            )}

            {!cameraActive && !previewDataUrl && (
              <div className="max-w-sm space-y-2 p-6 text-center">
                <Camera className="mx-auto h-8 w-8 text-[#D6B98C]" />
                <p className="text-sm font-semibold text-[#F8FAFC]">
                  Enable Camera or Upload Posture Photo
                </p>
                <p className="text-xs leading-relaxed text-[#94A3B8]">
                  Uses real device camera frames + Gemini multimodal vision to inspect joint alignment, torso angle, and safety cues.
                </p>
              </div>
            )}

            {cameraActive && (
              <div className="font-mono-tabular absolute left-3 top-3 flex items-center gap-3 rounded-xl border border-white/15 bg-[#07080B]/85 px-3 py-1.5 text-xs text-white">
                <span className="font-semibold text-[#EAD7B7]">Motion Reps: {repCount}</span>
                <span className="text-[#94A3B8]">Cadence {motionPct}%</span>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="flex items-start gap-2 rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-4 py-3 text-xs text-[#FDE68A]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" />
              <span>{cameraError}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 py-2 text-xs font-bold text-[#050608] whitespace-nowrap shadow-lg shadow-black/40 transition hover:brightness-110"
              >
                <Camera className="h-4 w-4" />
                <span>Start Live Camera</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={captureCameraFrame}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 py-2 text-xs font-bold text-[#050608] whitespace-nowrap transition hover:brightness-110 disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{analyzing ? 'Analyzing Frame...' : 'Analyze Posture Snapshot'}</span>
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#0D0F14] px-4 py-2 text-xs font-semibold text-[#CBD5E1] hover:text-white"
                >
                  <CameraOff className="h-4 w-4" />
                  <span>Stop Camera</span>
                </button>
              </>
            )}

            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-[#0D0F14] px-4 py-2 text-xs font-semibold text-[#F8FAFC] hover:border-[#D6B98C]/50">
              <Upload className="h-4 w-4 text-[#D6B98C]" />
              <span>Upload Posture Photo</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-white/[0.08] bg-[#07080B]/70 px-3.5 py-2.5 text-[11px] text-[#94A3B8]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D6B98C]" />
            <span>
              <strong>Capability Scope:</strong> Motion Rep Counter tracks real optical luminance cycles locally; posture critique analyzes snapshots via server-side <span className="font-mono-tabular">gemini-4-hydrogen</span>. Continuous 30fps skeletal joint-angle vectors require adding a client pose-estimation runtime (e.g. MediaPipe Pose / MoveNet).
            </span>
          </div>
        </div>

        {/* Form Analysis Results & History */}
        <div className="space-y-5 lg:col-span-5">
          <div className="phoenix-surface rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#D6B98C]">Biomechanical Feedback</p>
                <h3 className="mt-0.5 text-lg font-bold text-[#F8FAFC]">
                  {aiResult ? aiResult.detectedExercise : 'Awaiting Frame Inspection'}
                </h3>
              </div>
              {aiResult && aiResult.personDetected && (
                <DepthRing3D
                  pct={aiResult.postureScore}
                  size={74}
                  strokeWidth={6}
                  valueText={`${aiResult.postureScore}`}
                  label="Form"
                  accent={aiResult.postureScore >= 75 ? 'emerald' : 'champagne'}
                />
              )}
            </div>

            {analysisError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 p-3.5 text-xs text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
                <span>{analysisError}</span>
              </div>
            )}

            {aiResult ? (
              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                  <span className="text-[#94A3B8]">Status</span>
                  <span className="font-semibold text-[#F8FAFC]">{aiResult.readinessStatus}</span>
                </div>

                {!aiResult.personDetected && (
                  <p className="text-[#FDE68A]">
                    No clear athlete posture detected in frame. Step back so shoulders, hips, and knees are visible and retry.
                  </p>
                )}

                {aiResult.jointAlignmentCues.length > 0 && (
                  <div>
                    <p className="font-semibold text-[#34D399]">Alignment Cues</p>
                    <ul className="mt-1 space-y-1 text-[#CBD5E1]">
                      {aiResult.jointAlignmentCues.map((cue, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                          <span>{cue}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {aiResult.safetyWarnings.length > 0 && (
                  <div>
                    <p className="font-semibold text-[#EAD7B7]">Safety Checkpoints</p>
                    <ul className="mt-1 space-y-1 text-[#94A3B8]">
                      {aiResult.safetyWarnings.map((warn, idx) => (
                        <li key={idx}>• {warn}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/[0.06] bg-[#07080B]/70 p-4 text-xs text-[#94A3B8]">
                <Activity className="h-5 w-5 shrink-0 text-[#D6B98C]" />
                <span>
                  Start your camera and press Analyze Posture Snapshot, or upload a photo of your lift to get Gemini form notes.
                </span>
              </div>
            )}
          </div>

          <div className="phoenix-surface rounded-3xl p-6">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Saved Posture Reviews</h3>
            {history.length > 0 ? (
              <div className="mt-3 divide-y divide-white/[0.06]">
                {history.slice(0, 4).map(item => (
                  <div key={item.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div className="min-w-0 pr-2">
                      <div className="truncate font-semibold text-[#F8FAFC]">
                        {item.exerciseName}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#64748B]">
                        {new Date(item.createdAt).toLocaleDateString()} · {item.repCount} motion reps
                      </div>
                    </div>
                    <span className="font-mono-tabular shrink-0 font-bold text-[#EAD7B7]">
                      {item.postureScore}/100
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#94A3B8]">
                No posture checks recorded yet. Verified sessions will appear here.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
