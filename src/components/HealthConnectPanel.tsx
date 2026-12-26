import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bluetooth,
  CheckCircle2,
  FileUp,
  Footprints,
  HeartPulse,
  Plus,
  Smartphone,
  Watch,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  build30DayRestingHrSeries,
  connectAndSampleBluetoothHr,
  isAndroidHealthConnectAvailable,
  isWebBluetoothHrSupported,
  parseWearableExportFile,
  syncFromAndroidHealthConnectBridge,
  type RestingHrChartPoint,
  type WearableMetric,
} from '@/lib/health-connect';
import { getLocalDateKey } from '@/lib/storage';

interface HealthConnectPanelProps {
  wearableMetrics: WearableMetric[];
  onSyncMetrics: (metrics: WearableMetric[]) => void;
}

const SOURCE_LABELS: Record<WearableMetric['sourceType'], string> = {
  health_connect_android: 'Android Health Connect',
  health_export_file: 'Wearable Export File',
  web_bluetooth_hr: 'Bluetooth HRM Sensor',
  manual_wearable: 'Manual Wearable Log',
};

const RhrTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload: RestingHrChartPoint }>;
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;
  return (
    <div className="rounded-xl border border-white/15 bg-[#07080B]/95 px-3 py-2 text-xs shadow-xl">
      <div className="font-mono-tabular font-semibold text-[#D6B98C]">{pt.dateKey}</div>
      {pt.restingHrBpm !== null ? (
        <div className="mt-1 font-mono-tabular font-bold text-[#34D399]">
          Resting HR: {pt.restingHrBpm} bpm
        </div>
      ) : (
        <div className="mt-1 text-[#94A3B8]">No resting HR reading</div>
      )}
      {pt.stepsCount !== null && (
        <div className="mt-0.5 font-mono-tabular text-[#CBD5E1]">
          Steps: {pt.stepsCount.toLocaleString()}
        </div>
      )}
      {pt.deviceName && (
        <div className="mt-0.5 text-[11px] text-[#94A3B8]">{pt.deviceName}</div>
      )}
    </div>
  );
};

export const HealthConnectPanel: React.FC<HealthConnectPanelProps> = ({
  wearableMetrics,
  onSyncMetrics,
}) => {
  const todayKey = getLocalDateKey();
  const androidBridgeDetected = useMemo(() => isAndroidHealthConnectAvailable(), []);
  const bleSupported = useMemo(() => isWebBluetoothHrSupported(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bleSessionRef = useRef<{ disconnect: () => void; deviceName: string } | null>(null);

  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncingBridge, setSyncingBridge] = useState(false);

  // Web Bluetooth live sensor state
  const [bleConnecting, setBleConnecting] = useState(false);
  const [bleConnectedDevice, setBleConnectedDevice] = useState<string | null>(null);
  const [bleLiveBpm, setBleLiveBpm] = useState<number | null>(null);

  // Manual verified wearable entry state
  const [manualDate, setManualDate] = useState(todayKey);
  const [manualRhr, setManualRhr] = useState('');
  const [manualSteps, setManualSteps] = useState('');
  const [manualDevice, setManualDevice] = useState('');

  const summary = useMemo(
    () => build30DayRestingHrSeries(wearableMetrics),
    [wearableMetrics],
  );

  const recentRecords = useMemo(
    () => [...wearableMetrics].sort((a, b) => b.metricDate.localeCompare(a.metricDate)).slice(0, 6),
    [wearableMetrics],
  );

  const handleAndroidHealthConnectSync = async () => {
    setSyncError(null);
    setSyncNotice(null);
    setSyncingBridge(true);
    try {
      const synced = await syncFromAndroidHealthConnectBridge();
      onSyncMetrics(synced);
      setSyncNotice(
        `Synced ${synced.length} daily reading${synced.length === 1 ? '' : 's'} from Android Health Connect.`,
      );
    } catch (err: unknown) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Could not connect to Android Health Connect from this browser.',
      );
    } finally {
      setSyncingBridge(false);
    }
  };

  const handleImportExportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSyncError(null);
    setSyncNotice(null);

    try {
      const text = await file.text();
      const parsed = parseWearableExportFile(text, file.name);
      onSyncMetrics(parsed);
      setSyncNotice(
        `Imported ${parsed.length} wearable day${parsed.length === 1 ? '' : 's'} from "${file.name}".`,
      );
    } catch (err: unknown) {
      setSyncError(
        err instanceof Error ? err.message : 'Unable to parse wearable JSON/CSV export file.',
      );
    }
  };

  const handleToggleBluetoothHr = async () => {
    setSyncError(null);
    setSyncNotice(null);

    if (bleSessionRef.current) {
      bleSessionRef.current.disconnect();
      bleSessionRef.current = null;
      setBleConnectedDevice(null);
      setBleLiveBpm(null);
      return;
    }

    setBleConnecting(true);
    try {
      const session = await connectAndSampleBluetoothHr((bpm, deviceName) => {
        setBleLiveBpm(bpm);
        setBleConnectedDevice(deviceName);
      });
      bleSessionRef.current = session;
      setBleConnectedDevice(session.deviceName);
      setSyncNotice(
        `Connected to ${session.deviceName}. Resting HR samples update live below — save when calm.`,
      );
    } catch (err: unknown) {
      setSyncError(
        err instanceof Error ? err.message : 'Bluetooth heart rate pairing was cancelled or failed.',
      );
    } finally {
      setBleConnecting(false);
    }
  };

  const handleSaveBluetoothReading = () => {
    if (bleLiveBpm === null) return;
    onSyncMetrics([
      {
        metricDate: todayKey,
        restingHrBpm: bleLiveBpm,
        stepsCount: null,
        sourceType: 'web_bluetooth_hr',
        deviceName: bleConnectedDevice || 'Bluetooth Heart Rate Sensor',
        syncedAt: new Date().toISOString(),
      },
    ]);
    setSyncNotice(
      `Saved ${bleLiveBpm} bpm resting heart rate reading from ${bleConnectedDevice || 'Bluetooth HRM'} for ${todayKey}.`,
    );
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSyncError(null);
    setSyncNotice(null);

    const rhrVal = manualRhr.trim() ? Math.round(Number(manualRhr)) : null;
    const stepsVal = manualSteps.trim() ? Math.round(Number(manualSteps)) : null;

    if (rhrVal !== null && (!Number.isFinite(rhrVal) || rhrVal < 28 || rhrVal > 220)) {
      setSyncError('Enter a valid resting heart rate between 28 and 220 BPM.');
      return;
    }
    if (stepsVal !== null && (!Number.isFinite(stepsVal) || stepsVal < 0 || stepsVal > 200000)) {
      setSyncError('Enter a valid daily step count between 0 and 200,000.');
      return;
    }
    if (rhrVal === null && stepsVal === null) {
      setSyncError('Provide a resting heart rate reading and/or step count from your wearable.');
      return;
    }

    onSyncMetrics([
      {
        metricDate: manualDate || todayKey,
        restingHrBpm: rhrVal,
        stepsCount: stepsVal,
        sourceType: 'manual_wearable',
        deviceName: manualDevice.trim() || 'Wearable Watch',
        syncedAt: new Date().toISOString(),
      },
    ]);

    setManualRhr('');
    setManualSteps('');
    setSyncNotice(`Saved wearable metrics for ${manualDate || todayKey}.`);
  };

  return (
    <section className="rounded-3xl border border-white/[0.08] bg-[#0D0F14] p-6">
      {/* Header & Honest Sync Capability Badge */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399]">
            <Watch className="h-4 w-4" />
            <span>Health Connect &amp; Wearable Biometrics</span>
          </div>
          <h2 className="text-xl font-extrabold text-[#FAF8F5]">
            30-Day Resting Heart Rate &amp; Step Sync
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-[#94A3B8]">
            Sync resting heart rate and daily steps from Health Connect Android (APK WebView bridge), smartwatch JSON/CSV exports, or a live Web Bluetooth Heart Rate sensor. Synced today&apos;s steps update your Daily Habits automatically.
          </p>
        </div>

        {/* Summary KPI Chips */}
        <div className="grid grid-cols-3 gap-2.5 shrink-0">
          <div className="rounded-xl border border-white/[0.08] bg-[#07080B] px-3.5 py-2.5">
            <div className="text-[11px] text-[#94A3B8]">Latest RHR</div>
            <div className="font-mono-tabular mt-0.5 text-lg font-extrabold text-[#34D399]">
              {summary.latestRestingHr !== null ? `${summary.latestRestingHr} bpm` : '--'}
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#07080B] px-3.5 py-2.5">
            <div className="text-[11px] text-[#94A3B8]">30d Avg RHR</div>
            <div className="font-mono-tabular mt-0.5 text-lg font-extrabold text-[#EAD7B7]">
              {summary.averageRestingHr !== null ? `${summary.averageRestingHr} bpm` : '--'}
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#07080B] px-3.5 py-2.5">
            <div className="text-[11px] text-[#94A3B8]">Latest Steps</div>
            <div className="font-mono-tabular mt-0.5 text-lg font-extrabold text-[#FAF8F5]">
              {summary.latestSteps !== null ? summary.latestSteps.toLocaleString() : '--'}
            </div>
          </div>
        </div>
      </div>

      {/* Recharts 30-Day Resting Heart Rate Trend Line */}
      <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#07080B] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-[#FAF8F5]">
            <HeartPulse className="h-4 w-4 text-[#34D399]" />
            <span>Resting Heart Rate · Last 30 Days</span>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
            {summary.syncedHrDays} / 30 days synced
            {summary.averageRestingHr !== null ? ` · Avg ${summary.averageRestingHr} bpm` : ''}
          </span>
        </div>

        {summary.syncedHrDays > 0 ? (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={summary.points} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: '#64748B', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={18}
                />
                <YAxis
                  domain={['dataMin - 4', 'dataMax + 4']}
                  tick={{ fill: '#64748B', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  width={42}
                />
                <Tooltip content={<RhrTooltip />} />
                {summary.averageRestingHr !== null && (
                  <ReferenceLine
                    y={summary.averageRestingHr}
                    stroke="#D6B98C"
                    strokeDasharray="4 4"
                    label={{
                      value: `Avg ${summary.averageRestingHr}`,
                      fill: '#D6B98C',
                      fontSize: 10,
                      position: 'insideTopRight',
                    }}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="restingHrBpm"
                  stroke="#34D399"
                  strokeWidth={2.5}
                  connectNulls
                  dot={{ r: 3, fill: '#34D399', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#FAF8F5', stroke: '#34D399', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 px-4 text-center">
            <HeartPulse className="h-6 w-6 text-[#34D399]/70" />
            <p className="mt-2 text-xs font-semibold text-[#FAF8F5]">
              No wearable heart rate readings synced yet
            </p>
            <p className="mt-1 max-w-md text-[11px] text-[#94A3B8]">
              Connect Health Connect on Android, import a smartwatch CSV/JSON export, pair a Bluetooth HRM, or log today&apos;s wearable reading below to plot your 30-day resting heart rate trend.
            </p>
          </div>
        )}
      </div>

      {/* Feedback Banners */}
      {syncNotice && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#34D399]/35 bg-[#34D399]/10 px-3.5 py-2.5 text-xs text-[#A7F3D0]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{syncNotice}</span>
        </div>
      )}
      {syncError && (
        <div className="mt-4 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#FDE68A]">
          {syncError}
        </div>
      )}

      {/* Real Device & Export Sync Channels */}
      <div className={`mt-4 grid gap-3 ${androidBridgeDetected ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
        {/* 1. Android Health Connect Bridge (only rendered inside Android APK wrapper) */}
        {androidBridgeDetected && (
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#07080B] p-4">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-[#FAF8F5]">
              <span className="flex items-center gap-1.5">
                <Smartphone className="h-4 w-4 text-[#34D399]" />
                <span>Health Connect (Android)</span>
              </span>
              <span className="rounded bg-[#34D399]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#34D399]">
                BRIDGE READY
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#94A3B8]">
              Android Health Connect native bridge detected. Tap below to grant permissions &amp; pull last 30 days.
            </p>
          </div>
          <button
            type="button"
            disabled={syncingBridge}
            onClick={() => void handleAndroidHealthConnectSync()}
            className="mt-3 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#34D399]/40 bg-[#34D399]/12 px-3 text-xs font-bold text-[#34D399] transition hover:bg-[#34D399]/20 disabled:opacity-50"
          >
            <Activity className="h-3.5 w-3.5" />
            <span>{syncingBridge ? 'Syncing...' : 'Sync Health Connect'}</span>
          </button>
        </div>
        )}

        {/* 2. Health Export File (.json / .csv) */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#07080B] p-4">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-[#FAF8F5]">
              <span className="flex items-center gap-1.5">
                <FileUp className="h-4 w-4 text-[#D6B98C]" />
                <span>Import Wearable Export</span>
              </span>
              <span className="rounded bg-[#D6B98C]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#EAD7B7]">
                JSON / CSV
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#94A3B8]">
              Upload Health Connect, Google Fit, Garmin, or Apple Health export files containing daily resting HR &amp; step counts.
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            onChange={e => void handleImportExportFile(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D6B98C]/40 bg-[#D6B98C]/15 px-3 text-xs font-bold text-[#EAD7B7] transition hover:bg-[#D6B98C]/25"
          >
            <FileUp className="h-3.5 w-3.5" />
            <span>Choose JSON or CSV File</span>
          </button>
        </div>

        {/* 3. Web Bluetooth Live Heart Rate Monitor */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#07080B] p-4">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-[#FAF8F5]">
              <span className="flex items-center gap-1.5">
                <Bluetooth className="h-4 w-4 text-[#38BDF8]" />
                <span>Bluetooth HR Sensor</span>
              </span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-[#CBD5E1]">
                {bleConnectedDevice ? 'LIVE' : bleSupported ? 'GATT 0x180D' : 'UNSUPPORTED'}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#94A3B8]">
              {bleConnectedDevice
                ? `Streaming from ${bleConnectedDevice}: ${bleLiveBpm ?? '--'} bpm`
                : 'Pair any standard Bluetooth chest strap or optical HR sensor directly via Web Bluetooth.'}
            </p>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={bleConnecting}
              onClick={() => void handleToggleBluetoothHr()}
              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#11151E] px-3 text-xs font-bold text-[#FAF8F5] transition hover:border-[#38BDF8]/60 disabled:opacity-50"
            >
              <Bluetooth className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>
                {bleConnecting
                  ? 'Pairing...'
                  : bleConnectedDevice
                  ? 'Disconnect'
                  : 'Pair Sensor'}
              </span>
            </button>
            {bleLiveBpm !== null && (
              <button
                type="button"
                onClick={handleSaveBluetoothReading}
                className="inline-flex min-h-[38px] items-center rounded-xl bg-[#10B981] px-3 text-xs font-bold text-[#050608]"
              >
                Save {bleLiveBpm}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. Manual Verified Wearable Reading Form */}
      <form
        onSubmit={handleManualSubmit}
        className="mt-4 grid gap-2.5 rounded-2xl border border-white/[0.08] bg-[#07080B] p-4 sm:grid-cols-5"
      >
        <div>
          <label className="mb-1 block text-[11px] text-[#94A3B8]">Date</label>
          <input
            type="date"
            value={manualDate}
            max={todayKey}
            onChange={e => setManualDate(e.target.value)}
            className="min-h-[38px] w-full rounded-xl border border-white/10 bg-[#0D0F14] px-2.5 font-mono-tabular text-xs text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[#94A3B8]">Resting HR (bpm)</label>
          <input
            type="number"
            min={28}
            max={220}
            value={manualRhr}
            onChange={e => setManualRhr(e.target.value)}
            placeholder="e.g. 58"
            className="min-h-[38px] w-full rounded-xl border border-white/10 bg-[#0D0F14] px-2.5 font-mono-tabular text-xs text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[#94A3B8]">Daily Steps</label>
          <input
            type="number"
            min={0}
            max={200000}
            value={manualSteps}
            onChange={e => setManualSteps(e.target.value)}
            placeholder="e.g. 8450"
            className="min-h-[38px] w-full rounded-xl border border-white/10 bg-[#0D0F14] px-2.5 font-mono-tabular text-xs text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[#94A3B8]">Wearable Device</label>
          <input
            type="text"
            value={manualDevice}
            onChange={e => setManualDevice(e.target.value)}
            placeholder="Pixel Watch / Garmin"
            className="min-h-[38px] w-full rounded-xl border border-white/10 bg-[#0D0F14] px-2.5 text-xs text-[#FAF8F5] outline-none focus:border-[#D6B98C]"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-4 text-xs font-bold text-[#050608] transition hover:brightness-105"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Save Reading</span>
          </button>
        </div>
      </form>

      {/* Recent Synced Readings List */}
      {recentRecords.length > 0 && (
        <div className="mt-4 divide-y divide-white/[0.06] border-t border-white/[0.08] pt-2">
          {recentRecords.map(rec => (
            <div
              key={rec.metricDate}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular font-semibold text-[#FAF8F5]">
                  {rec.metricDate}
                </span>
                <span className="text-[#94A3B8]">
                  · {rec.deviceName} ({SOURCE_LABELS[rec.sourceType]})
                </span>
              </div>
              <div className="flex items-center gap-4 font-mono-tabular">
                {rec.restingHrBpm !== null && (
                  <span className="flex items-center gap-1 font-bold text-[#34D399]">
                    <HeartPulse className="h-3.5 w-3.5" />
                    {rec.restingHrBpm} bpm
                  </span>
                )}
                {rec.stepsCount !== null && (
                  <span className="flex items-center gap-1 font-semibold text-[#EAD7B7]">
                    <Footprints className="h-3.5 w-3.5" />
                    {rec.stepsCount.toLocaleString()} steps
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
