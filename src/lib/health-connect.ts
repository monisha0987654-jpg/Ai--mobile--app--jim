import { getLocalDateKey } from '@/lib/storage';

export type WearableSourceType =
  | 'health_connect_android'
  | 'health_export_file'
  | 'web_bluetooth_hr'
  | 'manual_wearable';

export interface WearableMetric {
  metricDate: string; // YYYY-MM-DD
  restingHrBpm: number | null;
  avgHrBpm?: number | null;
  stepsCount: number | null;
  sourceType: WearableSourceType;
  deviceName: string;
  syncedAt: string;
}

export interface HealthConnectAndroidBridge {
  isAvailable?: () => boolean;
  hasPermissions?: () => boolean;
  requestPermissions?: () => Promise<boolean> | boolean;
  syncLast30Days?: () => Promise<string> | string;
}

declare global {
  interface Window {
    HealthConnectBridge?: HealthConnectAndroidBridge;
  }
}

export function isAndroidHealthConnectAvailable(): boolean {
  if (typeof window === 'undefined' || !window.HealthConnectBridge) return false;
  if (typeof window.HealthConnectBridge.isAvailable === 'function') {
    return Boolean(window.HealthConnectBridge.isAvailable());
  }
  return typeof window.HealthConnectBridge.syncLast30Days === 'function';
}

export function isWebBluetoothHrSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'bluetooth' in navigator &&
    typeof (navigator as Navigator & { bluetooth?: { requestDevice?: unknown } }).bluetooth
      ?.requestDevice === 'function'
  );
}

function clampMetricNumber(val: unknown, min: number, max: number): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = typeof val === 'number' ? val : Number(String(val).replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(n)) return null;
  if (n < min || n > max) return null;
  return Math.round(n);
}

function normalizeIsoDate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const prefix = /^(\d{4}-\d{2}-\d{2})[T\s]/.exec(trimmed);
  if (prefix) return prefix[1];
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return getLocalDateKey(parsed);
  }
  return null;
}

export function mergeWearableMetrics(
  existing: WearableMetric[],
  incoming: WearableMetric[],
): WearableMetric[] {
  const byDate = new Map<string, WearableMetric>();
  for (const item of existing) {
    if (!item?.metricDate) continue;
    byDate.set(item.metricDate, item);
  }
  for (const next of incoming) {
    if (!next?.metricDate) continue;
    const prev = byDate.get(next.metricDate);
    if (!prev) {
      byDate.set(next.metricDate, next);
    } else {
      byDate.set(next.metricDate, {
        metricDate: next.metricDate,
        restingHrBpm: next.restingHrBpm ?? prev.restingHrBpm ?? null,
        avgHrBpm: next.avgHrBpm ?? prev.avgHrBpm ?? null,
        stepsCount: next.stepsCount ?? prev.stepsCount ?? null,
        sourceType: next.sourceType,
        deviceName: next.deviceName || prev.deviceName || 'Wearable Device',
        syncedAt: next.syncedAt || prev.syncedAt,
      });
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.metricDate.localeCompare(b.metricDate));
}

export async function syncFromAndroidHealthConnectBridge(): Promise<WearableMetric[]> {
  if (typeof window === 'undefined' || !window.HealthConnectBridge) {
    throw new Error(
      'Health Connect Android APK bridge not detected in this browser. Import an export file, pair a Bluetooth HRM, or log a wearable reading.',
    );
  }
  const bridge = window.HealthConnectBridge;
  if (typeof bridge.requestPermissions === 'function') {
    const granted = await Promise.resolve(bridge.requestPermissions());
    if (!granted) {
      throw new Error('Health Connect permissions for Heart Rate and Steps were not granted.');
    }
  }
  if (typeof bridge.syncLast30Days !== 'function') {
    throw new Error('Health Connect bridge does not expose syncLast30Days().');
  }

  const rawResult = await Promise.resolve(bridge.syncLast30Days());
  const parsed = typeof rawResult === 'string' ? (JSON.parse(rawResult) as unknown) : rawResult;
  const rows = extractMetricsFromJsonObject(parsed, 'health_connect_android', 'Android Health Connect');
  if (rows.length === 0) {
    throw new Error('Health Connect returned 0 resting heart rate or step records for the last 30 days.');
  }
  return rows;
}

function extractMetricsFromJsonObject(
  parsed: unknown,
  defaultSource: WearableSourceType,
  defaultDevice: string,
): WearableMetric[] {
  const nowIso = new Date().toISOString();
  const buckets = new Map<string, WearableMetric>();

  const upsert = (
    dateKey: string | null,
    rhr: number | null,
    avgHr: number | null,
    steps: number | null,
    deviceName: string,
  ) => {
    if (!dateKey) return;
    if (rhr === null && avgHr === null && steps === null) return;
    const prev = buckets.get(dateKey);
    if (!prev) {
      buckets.set(dateKey, {
        metricDate: dateKey,
        restingHrBpm: rhr,
        avgHrBpm: avgHr,
        stepsCount: steps,
        sourceType: defaultSource,
        deviceName: deviceName || defaultDevice,
        syncedAt: nowIso,
      });
    } else {
      buckets.set(dateKey, {
        ...prev,
        restingHrBpm: rhr ?? prev.restingHrBpm,
        avgHrBpm: avgHr ?? prev.avgHrBpm,
        stepsCount:
          steps !== null ? Math.max(prev.stepsCount ?? 0, steps) : prev.stepsCount,
        deviceName: deviceName || prev.deviceName,
      });
    }
  };

  const handleRow = (row: Record<string, unknown>) => {
    const dateKey = normalizeIsoDate(
      row.metricDate ??
        row.date ??
        row.day ??
        row.startTime ??
        row.time ??
        row.timestamp ??
        row.startDate,
    );
    const rhr = clampMetricNumber(
      row.restingHrBpm ??
        row.restingHeartRate ??
        row.resting_hr ??
        row.beatsPerMinute ??
        row.rhr ??
        row.bpm,
      28,
      220,
    );
    const avgHr = clampMetricNumber(row.avgHrBpm ?? row.avgHeartRate ?? row.avg_hr, 28, 230);
    const steps = clampMetricNumber(
      row.stepsCount ?? row.steps ?? row.stepCount ?? row.count,
      0,
      200000,
    );
    const deviceName = String(
      row.deviceName ?? row.device ?? row.source ?? row.dataOrigin ?? defaultDevice,
    ).slice(0, 100);
    upsert(dateKey, rhr, avgHr, steps, deviceName);
  };

  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (item && typeof item === 'object') {
        handleRow(item as Record<string, unknown>);
      }
    }
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    const arrayCandidate =
      obj.metrics ?? obj.records ?? obj.data ?? obj.dailySummaries ?? obj.days;
    if (Array.isArray(arrayCandidate)) {
      for (const item of arrayCandidate) {
        if (item && typeof item === 'object') {
          handleRow(item as Record<string, unknown>);
        }
      }
    }
    if (Array.isArray(obj.restingHeartRate)) {
      for (const item of obj.restingHeartRate) {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          upsert(
            normalizeIsoDate(rec.date ?? rec.startTime ?? rec.time),
            clampMetricNumber(rec.beatsPerMinute ?? rec.bpm ?? rec.value, 28, 220),
            null,
            null,
            String(rec.deviceName ?? rec.source ?? defaultDevice).slice(0, 100),
          );
        }
      }
    }
    if (Array.isArray(obj.steps)) {
      for (const item of obj.steps) {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          upsert(
            normalizeIsoDate(rec.date ?? rec.startTime ?? rec.time),
            null,
            null,
            clampMetricNumber(rec.count ?? rec.steps ?? rec.value, 0, 200000),
            String(rec.deviceName ?? rec.source ?? defaultDevice).slice(0, 100),
          );
        }
      }
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.metricDate.localeCompare(b.metricDate));
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseWearableExportFile(
  content: string,
  fileName = 'wearable-export',
): WearableMetric[] {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error('Selected wearable export file is empty.');
  }

  const labelDevice = fileName.replace(/\.[^/.]+$/, '').slice(0, 80) || 'Health Export';

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as unknown;
    const rows = extractMetricsFromJsonObject(parsed, 'health_export_file', labelDevice);
    if (rows.length === 0) {
      throw new Error(
        'No valid resting heart rate (28–220 BPM) or step count rows were found in this JSON export.',
      );
    }
    return rows;
  }

  const lines = trimmed.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('CSV export needs a header row and at least one daily reading.');
  }

  const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9_]/g, ''));
  const dateIdx = headers.findIndex(h =>
    ['date', 'metricdate', 'metric_date', 'day', 'starttime', 'start_time', 'timestamp'].includes(h),
  );
  const rhrIdx = headers.findIndex(h =>
    ['restinghrbpm', 'resting_hr', 'restingheartrate', 'resting_heart_rate', 'rhr', 'bpm', 'heartrate', 'heart_rate'].includes(h),
  );
  const avgIdx = headers.findIndex(h =>
    ['avghrbpm', 'avg_hr', 'avgheartrate', 'avg_heart_rate'].includes(h),
  );
  const stepsIdx = headers.findIndex(h =>
    ['steps', 'stepscount', 'steps_count', 'stepcount', 'step_count', 'daily_steps'].includes(h),
  );
  const deviceIdx = headers.findIndex(h =>
    ['device', 'devicename', 'device_name', 'source'].includes(h),
  );

  if (dateIdx === -1 || (rhrIdx === -1 && stepsIdx === -1)) {
    throw new Error(
      'CSV must include a date column plus resting_hr / bpm and/or steps columns.',
    );
  }

  const nowIso = new Date().toISOString();
  const buckets = new Map<string, WearableMetric>();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const dateKey = normalizeIsoDate(cols[dateIdx]);
    if (!dateKey) continue;
    const rhr = rhrIdx >= 0 ? clampMetricNumber(cols[rhrIdx], 28, 220) : null;
    const avgHr = avgIdx >= 0 ? clampMetricNumber(cols[avgIdx], 28, 230) : null;
    const steps = stepsIdx >= 0 ? clampMetricNumber(cols[stepsIdx], 0, 200000) : null;
    if (rhr === null && avgHr === null && steps === null) continue;

    const deviceName =
      deviceIdx >= 0 && cols[deviceIdx] ? cols[deviceIdx].slice(0, 100) : labelDevice;
    const prev = buckets.get(dateKey);
    if (!prev) {
      buckets.set(dateKey, {
        metricDate: dateKey,
        restingHrBpm: rhr,
        avgHrBpm: avgHr,
        stepsCount: steps,
        sourceType: 'health_export_file',
        deviceName,
        syncedAt: nowIso,
      });
    } else {
      buckets.set(dateKey, {
        ...prev,
        restingHrBpm: rhr ?? prev.restingHrBpm,
        avgHrBpm: avgHr ?? prev.avgHrBpm,
        stepsCount: steps !== null ? Math.max(prev.stepsCount ?? 0, steps) : prev.stepsCount,
      });
    }
  }

  const result = Array.from(buckets.values()).sort((a, b) =>
    a.metricDate.localeCompare(b.metricDate),
  );
  if (result.length === 0) {
    throw new Error('Could not parse any valid wearable rows from this CSV file.');
  }
  return result;
}

export function parseHeartRateMeasurement(value: DataView): number | null {
  if (value.byteLength < 2) return null;
  const flags = value.getUint8(0);
  const is16Bit = (flags & 0x01) !== 0;
  const bpm = is16Bit && value.byteLength >= 3 ? value.getUint16(1, true) : value.getUint8(1);
  if (bpm < 28 || bpm > 230) return null;
  return bpm;
}

export async function connectAndSampleBluetoothHr(
  onSample: (bpm: number, deviceName: string) => void,
): Promise<{ deviceName: string; disconnect: () => void }> {
  if (!isWebBluetoothHrSupported()) {
    throw new Error(
      'Web Bluetooth is unavailable in this browser. Use Android Chrome over HTTPS or import a wearable export file.',
    );
  }

  type BleCharacteristic = {
    value?: DataView | null;
    startNotifications: () => Promise<unknown>;
    addEventListener: (ev: string, cb: (event: Event) => void) => void;
    removeEventListener: (ev: string, cb: (event: Event) => void) => void;
  };
  type BleService = {
    getCharacteristic: (uuid: number) => Promise<BleCharacteristic>;
  };
  type BleServer = {
    connected?: boolean;
    disconnect: () => void;
    getPrimaryService: (uuid: number) => Promise<BleService>;
  };
  type BleDevice = {
    name?: string;
    gatt?: { connect: () => Promise<BleServer> };
  };

  const bt = (
    navigator as Navigator & {
      bluetooth: { requestDevice: (opts: unknown) => Promise<BleDevice> };
    }
  ).bluetooth;

  const device = await bt.requestDevice({
    filters: [{ services: [0x180d] }],
    optionalServices: [0x180d],
  });

  if (!device.gatt) {
    throw new Error('Selected Bluetooth heart-rate strap does not expose a GATT server.');
  }

  const deviceName = (device.name || 'Bluetooth Heart Rate Sensor').slice(0, 100);
  const server = await device.gatt.connect();
  const service = await server.getPrimaryService(0x180d);
  const characteristic = await service.getCharacteristic(0x2a37);

  const onValueChanged = (event: Event) => {
    const target = event.target as unknown as BleCharacteristic;
    if (!target?.value) return;
    const bpm = parseHeartRateMeasurement(target.value);
    if (bpm !== null) {
      onSample(bpm, deviceName);
    }
  };

  characteristic.addEventListener('characteristicvaluechanged', onValueChanged);
  await characteristic.startNotifications();

  return {
    deviceName,
    disconnect: () => {
      try {
        characteristic.removeEventListener('characteristicvaluechanged', onValueChanged);
        if (server.connected) server.disconnect();
      } catch {
        // Ignore disconnect error
      }
    },
  };
}

export interface RestingHrChartPoint {
  dateKey: string;
  shortLabel: string;
  restingHrBpm: number | null;
  stepsCount: number | null;
  deviceName: string | null;
  sourceType: WearableSourceType | null;
}

export function build30DayRestingHrSeries(
  metrics: WearableMetric[],
  referenceDate = new Date(),
): {
  points: RestingHrChartPoint[];
  syncedHrDays: number;
  averageRestingHr: number | null;
  latestRestingHr: number | null;
  latestSteps: number | null;
  latestDateKey: string | null;
} {
  const byDate = new Map<string, WearableMetric>();
  for (const m of metrics) {
    if (m?.metricDate) byDate.set(m.metricDate, m);
  }

  const points: RestingHrChartPoint[] = [];
  for (let offset = 29; offset >= 0; offset--) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - offset,
    );
    const dateKey = getLocalDateKey(d);
    const rec = byDate.get(dateKey);
    points.push({
      dateKey,
      shortLabel: `${d.getMonth() + 1}/${d.getDate()}`,
      restingHrBpm: rec?.restingHrBpm ?? null,
      stepsCount: rec?.stepsCount ?? null,
      deviceName: rec?.deviceName ?? null,
      sourceType: rec?.sourceType ?? null,
    });
  }

  const hrValues = points
    .map(p => p.restingHrBpm)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

  const averageRestingHr =
    hrValues.length > 0
      ? Math.round((hrValues.reduce((sum, v) => sum + v, 0) / hrValues.length) * 10) / 10
      : null;

  const sortedDesc = [...metrics].sort((a, b) => b.metricDate.localeCompare(a.metricDate));
  const latestHrEntry = sortedDesc.find(m => m.restingHrBpm !== null);
  const latestStepsEntry = sortedDesc.find(m => m.stepsCount !== null);

  return {
    points,
    syncedHrDays: hrValues.length,
    averageRestingHr,
    latestRestingHr: latestHrEntry?.restingHrBpm ?? null,
    latestSteps: latestStepsEntry?.stepsCount ?? null,
    latestDateKey: sortedDesc[0]?.metricDate ?? null,
  };
}
