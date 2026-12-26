import { useEffect, useState } from 'react';
import type {
  LiveClipVerificationInfo,
  LiveClipVerificationMap,
} from '@/lib/exercise-database';

export interface EngineStatusResponse {
  externalVideoGenerationAvailable: boolean;
  externalVideoGenerationModel?: string;
  externalVideoGenerationReason?: string;
  voiceCoachingAvailable: boolean;
  voiceCoachingModel?: string;
  biomechanicsValidatorAvailable: boolean;
  biomechanicsValidatorModel?: string;
  fallbackEngine?: string;
  totalExercises?: number;
  configuredFootageCount?: number;
  configuredClipsCount?: number;
  verifiedFootageCount?: number;
  verifiedClipsCount?: number;
  temporarilyUnverifiedCount?: number;
  rateLimitedClipsCount?: number;
  timedOutClipsCount?: number;
  unavailableCount?: number;
  unavailableClipsCount?: number;
  missingVideoCount?: number;
  verificationState?: 'verified' | 'partial' | 'temporarily_unverified' | 'unavailable' | 'unverified';
  lastCheckedAt?: string;
  clips?: Array<LiveClipVerificationInfo & { clipId: string; exerciseName: string; gender: 'male' | 'female' }>;
  note?: string;
}

const CLIENT_STATUS_TTL_MS = 3 * 60_000;
let cachedStatus: { fetchedAt: number; data: EngineStatusResponse; clipMap: LiveClipVerificationMap } | null =
  null;
let inFlightFetch: Promise<{ data: EngineStatusResponse; clipMap: LiveClipVerificationMap } | null> | null =
  null;

function toClipMap(data: EngineStatusResponse): LiveClipVerificationMap {
  const map: LiveClipVerificationMap = {};
  if (!Array.isArray(data.clips)) return map;
  for (const clip of data.clips) {
    if (!clip?.clipId) continue;
    map[clip.clipId] = {
      ok: Boolean(clip.ok),
      availability: clip.availability,
      reason: clip.reason,
      httpStatus: clip.httpStatus ?? null,
      contentType: clip.contentType ?? null,
    };
  }
  return map;
}

export async function fetchLiveVideoStatus(
  forceRefresh = false,
): Promise<{ data: EngineStatusResponse; clipMap: LiveClipVerificationMap } | null> {
  const now = Date.now();
  if (!forceRefresh && cachedStatus && now - cachedStatus.fetchedAt < CLIENT_STATUS_TTL_MS) {
    return { data: cachedStatus.data, clipMap: cachedStatus.clipMap };
  }
  if (inFlightFetch) {
    return inFlightFetch;
  }

  inFlightFetch = (async () => {
    try {
      const url = forceRefresh ? '/api/videos/engine-status?refresh=1' : '/api/videos/engine-status';
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = (await res.json()) as EngineStatusResponse;
      const clipMap = toClipMap(data);
      cachedStatus = { fetchedAt: Date.now(), data, clipMap };
      return { data, clipMap };
    } catch {
      return null;
    } finally {
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}

export function useLiveVideoVerification(): {
  engineStatus: EngineStatusResponse | null;
  liveClipStatuses: LiveClipVerificationMap;
  refreshVerification: () => Promise<void>;
} {
  const [engineStatus, setEngineStatus] = useState<EngineStatusResponse | null>(
    () => cachedStatus?.data ?? null,
  );
  const [liveClipStatuses, setLiveClipStatuses] = useState<LiveClipVerificationMap>(
    () => cachedStatus?.clipMap ?? {},
  );

  useEffect(() => {
    let active = true;
    fetchLiveVideoStatus(false).then(res => {
      if (active && res) {
        setEngineStatus(res.data);
        setLiveClipStatuses(res.clipMap);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const refreshVerification = async () => {
    const res = await fetchLiveVideoStatus(true);
    if (res) {
      setEngineStatus(res.data);
      setLiveClipStatuses(res.clipMap);
    }
  };

  return { engineStatus, liveClipStatuses, refreshVerification };
}

/**
 * Checks whether the current browser natively supports decoding the video format
 * implied by the clip URL before mounting an HTML5 <video> element.
 */
export function canBrowserPlayVideoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (typeof document === 'undefined') return true;
  const cleanPath = url.split('?')[0]?.toLowerCase() ?? '';
  const probeEl = document.createElement('video');
  if (typeof probeEl.canPlayType !== 'function') return true;

  if (cleanPath.endsWith('.webm')) {
    return probeEl.canPlayType('video/webm') !== '';
  }
  if (cleanPath.endsWith('.mp4')) {
    return probeEl.canPlayType('video/mp4') !== '';
  }
  if (cleanPath.endsWith('.mov')) {
    return (
      probeEl.canPlayType('video/quicktime') !== '' ||
      probeEl.canPlayType('video/mp4') !== ''
    );
  }
  if (cleanPath.endsWith('.ogg') || cleanPath.endsWith('.ogv')) {
    return probeEl.canPlayType('video/ogg') !== '';
  }
  return false;
}
