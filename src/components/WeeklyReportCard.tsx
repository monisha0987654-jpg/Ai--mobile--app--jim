import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BatteryCharging,
  CalendarCheck,
  Dumbbell,
  Loader2,
  Sparkles,
  Utensils,
} from 'lucide-react';
import type { NutritionLog, Profile, ProgressEntry, RecoveryCheckin, WorkoutLog } from '@/types/database';
import type { PersonalRecord, WeeklyAiReport } from '@/lib/storage';
import { computeWeeklyFitnessTelemetry } from '@/lib/intelligence-engine';
import { authenticatedFetch } from '@/lib/firebase';
import { DepthCard } from '@/components/Phoenix3D';

interface WeeklyReportCardProps {
  profile: Profile;
  workoutLogs: WorkoutLog[];
  recoveryHistory: RecoveryCheckin[];
  nutritionLog: NutritionLog;
  nutritionLogsByDate: Record<string, NutritionLog>;
  progressEntries: ProgressEntry[];
  personalRecords: PersonalRecord[];
  latestWeeklyReport: WeeklyAiReport | null;
  onSaveWeeklyReport: (report: WeeklyAiReport) => void;
}

export const WeeklyReportCard: React.FC<WeeklyReportCardProps> = ({
  profile,
  workoutLogs,
  recoveryHistory,
  nutritionLog,
  nutritionLogsByDate,
  progressEntries,
  personalRecords,
  latestWeeklyReport,
  onSaveWeeklyReport,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const telemetry = useMemo(
    () =>
      computeWeeklyFitnessTelemetry(
        profile,
        workoutLogs,
        nutritionLogsByDate,
        nutritionLog,
        recoveryHistory,
      ),
    [profile, workoutLogs, nutritionLogsByDate, nutritionLog, recoveryHistory],
  );

  const validWeights = useMemo(
    () => progressEntries.filter(e => typeof e.weight_kg === 'number' && e.weight_kg !== null),
    [progressEntries],
  );
  const weightDeltaKg = useMemo(() => {
    if (validWeights.length < 2) return 0;
    const first = validWeights[0].weight_kg as number;
    const last = validWeights[validWeights.length - 1].weight_kg as number;
    return Math.round((last - first) * 10) / 10;
  }, [validWeights]);

  const handleGenerate = async () => {
    if (loading) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await authenticatedFetch('/api/reports/weekly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: {
            name: profile.name,
            goal: profile.goal,
            fitness_level: profile.fitness_level,
            training_location: profile.training_location,
            dietary_preference: profile.dietary_preference,
            training_days_per_week: profile.training_days_per_week,
          },
          telemetry,
          personalRecords: personalRecords.slice(0, 5),
          weightDeltaKg,
        }),
      });
      const data = (await res.json()) as { report?: WeeklyAiReport; error?: string };
      if (!res.ok || !data.report) {
        throw new Error(data.error || `Weekly report request failed (${res.status}).`);
      }
      onSaveWeeklyReport(data.report);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate weekly report right now.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <DepthCard className="rounded-3xl p-6 sm:p-7">
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D6B98C]">
            <Sparkles className="h-4 w-4" />
            <span>Weekly AI Fitness Report · Gemini Synthesis</span>
          </div>
          <h2 className="mt-1 text-xl font-extrabold text-[#F8FAFC] sm:text-2xl">
            Weekly Performance &amp; Coaching Summary
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Synthesizes your real 7-day sessions, strength PRs, nutrition adherence, and nervous system readiness.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 py-2.5 text-xs font-bold text-[#050608] whitespace-nowrap shadow-lg shadow-black/40 transition hover:brightness-110 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{loading ? 'Analyzing Week...' : latestWeeklyReport ? 'Refresh Weekly Report' : 'Generate Weekly AI Report'}</span>
        </button>
      </div>

      {/* Live 7-Day Telemetry Snapshot */}
      <div className="font-mono-tabular mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#07080B]/75 p-4 text-xs">
          <div className="font-sans text-[#94A3B8]">Workouts (7d)</div>
          <div className="mt-1 text-xl font-extrabold text-[#F8FAFC]">
            {telemetry.workoutsCompleted7d}{' '}
            <span className="text-xs font-normal text-[#64748B]">/ {telemetry.targetDaysPerWeek}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#07080B]/75 p-4 text-xs">
          <div className="font-sans text-[#94A3B8]">Training Volume</div>
          <div className="mt-1 text-xl font-extrabold text-[#EAD7B7]">
            {telemetry.totalMinutes7d} <span className="text-xs font-normal text-[#64748B]">min</span>
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#07080B]/75 p-4 text-xs">
          <div className="font-sans text-[#94A3B8]">Today Protein</div>
          <div className="mt-1 text-xl font-extrabold text-[#34D399]">
            {telemetry.proteinConsumedToday}g{' '}
            <span className="text-xs font-normal text-[#64748B]">/ {telemetry.proteinTarget}g</span>
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#07080B]/75 p-4 text-xs">
          <div className="font-sans text-[#94A3B8]">Recovery Status</div>
          <div className="mt-1 text-xl font-extrabold text-[#F8FAFC]">
            {telemetry.recoveryScore !== null ? `${telemetry.recoveryScore}%` : '--'}
          </div>
        </div>
      </div>

      {/* Rest-Day / Fatigue Guidance Bar */}
      <div
        className={`mt-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs ${
          telemetry.restDayRecommended
            ? 'border-[#FBBF24]/40 bg-[#FBBF24]/10 text-[#FDE68A]'
            : 'border-[#34D399]/30 bg-[#34D399]/10 text-[#A7F3D0]'
        }`}
      >
        <BatteryCharging className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <span className="font-bold">
            {telemetry.restDayRecommended ? 'Rest / Deload Advisory: ' : 'Recovery Status: '}
          </span>
          <span>{telemetry.restDayReason}</span>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-4 py-3 text-xs text-[#FCA5A5]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
          <span>{errorMsg}</span>
        </div>
      )}

      {latestWeeklyReport ? (
        <div className="mt-6 space-y-5 border-t border-white/[0.08] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-[#F8FAFC]">{latestWeeklyReport.headline}</h3>
            <span className="font-mono-tabular text-[11px] text-[#64748B]">
              Generated {new Date(latestWeeklyReport.generatedAt).toLocaleString()}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-white/[0.08] bg-[#07080B]/70 p-4 text-xs leading-relaxed">
              <div className="flex items-center gap-1.5 font-bold text-[#D6B98C]">
                <CalendarCheck className="h-4 w-4" />
                <span>Consistency Summary</span>
              </div>
              <p className="mt-2 text-[#CBD5E1]">{latestWeeklyReport.consistencySummary}</p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#07080B]/70 p-4 text-xs leading-relaxed">
              <div className="flex items-center gap-1.5 font-bold text-[#CBD5E1]">
                <Dumbbell className="h-4 w-4 text-[#D6B98C]" />
                <span>Strength &amp; Performance</span>
              </div>
              <p className="mt-2 text-[#CBD5E1]">{latestWeeklyReport.strengthProgress}</p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#07080B]/70 p-4 text-xs leading-relaxed">
              <div className="flex items-center gap-1.5 font-bold text-[#34D399]">
                <Utensils className="h-4 w-4" />
                <span>Nutrition Adherence</span>
              </div>
              <p className="mt-2 text-[#CBD5E1]">{latestWeeklyReport.nutritionAdherence}</p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#07080B]/70 p-4 text-xs leading-relaxed">
              <div className="flex items-center gap-1.5 font-bold text-[#38BDF8]">
                <Activity className="h-4 w-4" />
                <span>Recovery &amp; Rest-Day Timing</span>
              </div>
              <p className="mt-2 text-[#CBD5E1]">{latestWeeklyReport.recoveryGuidance}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#D6B98C]/30 bg-gradient-to-r from-[#141310] to-[#0D0F14] p-4 text-xs">
            <div className="font-bold text-[#EAD7B7]">
              Next Week Focus · {latestWeeklyReport.nextWeekFocus}
            </div>
            <ul className="mt-2.5 space-y-1.5 text-[#CBD5E1]">
              {latestWeeklyReport.actionItems.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono-tabular font-bold text-[#D6B98C]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="mt-5 rounded-2xl border border-white/[0.06] bg-[#07080B]/60 p-5 text-xs text-[#94A3B8]">
          Tap &ldquo;Generate Weekly AI Report&rdquo; above to get your real Gemini analysis across training consistency, strength PRs, nutrition adherence, and rest-day adjustments.
        </div>
      )}
    </DepthCard>
  );
};
