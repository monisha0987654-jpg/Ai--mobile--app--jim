import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, X } from 'lucide-react';
import type { RecoveryCheckin } from '@/types/database';
import { computeRecoveryScore, getRecoveryLabel } from '@/lib/workout-utils';
import {
  WELLNESS_CATEGORIES,
  WELLNESS_EXERCISES,
  type WellnessExercise,
} from '@/lib/wellness-data';
import recoveryStudioImg from '@/assets/images/recovery_mobility_studio_1795366132880.jpg';
import { MediaFrame } from '@/components/MediaFrame';
import { DepthRing3D } from '@/components/Phoenix3D';

interface RecoverViewProps {
  latestRecovery: RecoveryCheckin | null;
  history: RecoveryCheckin[];
  onSaveCheckin: (checkin: {
    energy: number;
    sleep_quality: number;
    sleep_hours: number;
    soreness: number;
    stress: number;
    notes: string;
  }) => void;
}

export const RecoverView: React.FC<RecoverViewProps> = ({
  latestRecovery,
  history,
  onSaveCheckin,
}) => {
  const [energy, setEnergy] = useState(latestRecovery?.energy ?? 7);
  const [sleepQuality, setSleepQuality] = useState(latestRecovery?.sleep_quality ?? 7);
  const [sleepHours, setSleepHours] = useState(latestRecovery?.sleep_hours ?? 7.0);
  const [soreness, setSoreness] = useState(latestRecovery?.soreness ?? 3);
  const [stress, setStress] = useState(latestRecovery?.stress ?? 3);
  const [notes, setNotes] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [selectedWellness, setSelectedWellness] = useState<WellnessExercise | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning || timerSeconds <= 0) {
      if (timerSeconds <= 0 && timerRunning) setTimerRunning(false);
      return;
    }
    const id = window.setInterval(() => {
      setTimerSeconds(s => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSeconds]);

  const liveScore = computeRecoveryScore({
    energy,
    sleep_quality: sleepQuality,
    sleep_hours: sleepHours,
    soreness,
    stress,
  });
  const liveLabel = getRecoveryLabel(liveScore);
  const triggersLowImpactMobility = liveScore < 50;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCheckin({
      energy,
      sleep_quality: sleepQuality,
      sleep_hours: sleepHours,
      soreness,
      stress,
      notes,
    });
    setNotes('');
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 3000);
  };

  const openWellness = (ex: WellnessExercise) => {
    const mins = parseInt(ex.duration, 10) || 2;
    setTimerSeconds(mins * 60);
    setTimerRunning(false);
    setSelectedWellness(ex);
  };

  const filteredExercises =
    activeCategory === 'all'
      ? WELLNESS_EXERCISES
      : WELLNESS_EXERCISES.filter(e => e.category === activeCategory);

  return (
    <div className="space-y-8">
      <section className="phoenix-aura-hero phoenix-surface overflow-hidden rounded-3xl">
        <div className="grid items-stretch md:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
            <div>
              <p className="text-xs font-semibold text-[#D6B98C]">
                Recovery &amp; Nervous System Calibration
              </p>
              <h1 className="phoenix-metallic-text mt-2 text-3xl font-extrabold sm:text-4xl">
                Restore Readiness &amp; Mobility
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#94A3B8]">
                Log sleep hours, fatigue/soreness, energy, and stress to recalibrate today’s training volume automatically.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/[0.08] pt-4">
              <div>
                <span className="block text-xs text-[#94A3B8]">Live Readiness Preview</span>
                <span className="text-sm font-semibold" style={{ color: liveLabel.color }}>
                  {liveLabel.label}
                </span>
              </div>
              <DepthRing3D
                pct={liveScore}
                size={68}
                strokeWidth={6}
                accent={liveScore >= 70 ? 'emerald' : liveScore >= 50 ? 'champagne' : 'silver'}
                valueText={`${liveScore}%`}
              />
            </div>
          </div>

          <MediaFrame
            src={recoveryStudioImg}
            alt="Athlete performing calm hip flexor mobility stretch in studio"
            className="h-56 md:col-span-5 md:h-full"
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="phoenix-surface space-y-5 rounded-2xl p-6 lg:col-span-7"
        >
          <h2 className="text-xl font-bold text-[#F8FAFC]">Daily Readiness Check-In</h2>

          <div className="rounded-xl border border-white/[0.06] bg-[#07080B] p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-[#F8FAFC]">Sleep Duration</span>
              <span className="font-mono-tabular font-bold text-[#34D399]">
                {sleepHours.toFixed(1)} hrs
              </span>
            </div>
            <input
              type="range"
              min={3.5}
              max={10}
              step={0.5}
              value={sleepHours}
              onChange={e => setSleepHours(Number(e.target.value))}
              aria-label="Sleep duration in hours"
              className="mt-3 w-full accent-[#10B981]"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-[#64748B]">
              <span>3.5 hrs (Short)</span>
              <span>7.5–9.0 hrs Optimal</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { label: 'Fatigue / Muscle Soreness', value: soreness, setter: setSoreness, hint: '1 = Fresh · 10 = Very fatigued / sore' },
              { label: 'Sleep Quality', value: sleepQuality, setter: setSleepQuality, hint: '10 = Deeply rested' },
              { label: 'Morning Energy Level', value: energy, setter: setEnergy, hint: '10 = Peak energy' },
              { label: 'Stress Level', value: stress, setter: setStress, hint: '10 = High stress' },
            ].map(slider => (
              <div key={slider.label} className="rounded-xl border border-white/[0.06] bg-[#07080B] p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#F8FAFC]">{slider.label}</span>
                  <span className="font-mono-tabular font-bold text-[#EAD7B7]">
                    {slider.value}/10
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={slider.value}
                  onChange={e => slider.setter(Number(e.target.value))}
                  className="mt-3 w-full accent-[#10B981]"
                />
                <div className="mt-1 text-[11px] text-[#64748B]">{slider.hint}</div>
              </div>
            ))}
          </div>

          {triggersLowImpactMobility && (
            <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-4 py-3 text-xs leading-relaxed text-[#A7F3D0]">
              <span className="font-bold text-[#34D399]">Low Readiness Detected ({liveScore}%): </span>
              Saving this check-in will automatically adapt today’s scheduled workout into a{' '}
              <strong className="text-[#F8FAFC]">Low-Impact Mobility &amp; Light Blood-Flow Session</strong>{' '}
              to protect joints and prevent burnout.
            </div>
          )}

          <input
            type="text"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Optional recovery notes (travel, stiffness, joint feel)..."
            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] outline-none focus:border-[#D6B98C]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            {savedBanner ? (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                <CheckCircle2 className="h-4 w-4" /> Check-in saved and session calibrated
              </span>
            ) : (
              <span className="text-xs text-[#94A3B8]">
                {triggersLowImpactMobility
                  ? 'Auto-switches today to Mobility & Light Blood-Flow.'
                  : 'Updates Today’s Body Battery and Aria’s coaching advice.'}
              </span>
            )}
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-6 py-2.5 text-sm font-bold text-[#050608] whitespace-nowrap shadow-lg shadow-black/40 transition hover:brightness-110"
            >
              Save Check-In
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6 lg:col-span-5">
          <h3 className="text-base font-bold text-[#F8FAFC]">Recent Recovery Log</h3>
          <div className="mt-4 divide-y divide-white/[0.06]">
            {history.slice(0, 6).map(item => {
              const score = item.recovery_score || computeRecoveryScore(item);
              const meta = getRecoveryLabel(score);
              return (
                <div key={item.id} className="py-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-[#94A3B8]">{item.checkin_date}</span>
                    <span className="font-mono-tabular font-semibold" style={{ color: meta.color }}>
                      {score}% · {meta.label}
                    </span>
                  </div>
                  <div className="font-mono-tabular mt-1.5 flex gap-3 text-[#64748B]">
                    <span>Energy {item.energy}</span>
                    <span>Sleep {item.sleep_quality}</span>
                    <span>Sore {item.soreness}</span>
                    <span>Stress {item.stress}</span>
                  </div>
                  {item.notes && <p className="mt-1 text-[#CBD5E1]">{item.notes}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#F8FAFC]">
              Guided Mobility, Posture &amp; Breathwork
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Short guided protocols with step-by-step cues and built-in timer.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition ${
                activeCategory === 'all'
                  ? 'bg-gradient-to-r from-[#D6B98C] to-[#C2A06C] text-[#07080B]'
                  : 'border border-white/10 bg-[#0D0F14] text-[#94A3B8] hover:text-white'
              }`}
            >
              All ({WELLNESS_EXERCISES.length})
            </button>
            {WELLNESS_CATEGORIES.map(cat => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategory(cat.key)}
                className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition ${
                  activeCategory === cat.key
                    ? 'bg-gradient-to-r from-[#D6B98C] to-[#C2A06C] text-[#07080B]'
                    : 'border border-white/10 bg-[#0D0F14] text-[#94A3B8] hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredExercises.map(ex => (
            <button
              key={ex.name}
              type="button"
              onClick={() => openWellness(ex)}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 text-left transition hover:border-[#D6B98C]/40"
            >
              <div>
                <p className="text-xs font-semibold capitalize text-[#D6B98C]">
                  {ex.category} · <span className="font-mono-tabular">{ex.duration}</span>
                </p>
                <h3 className="mt-1.5 text-base font-bold text-[#F8FAFC]">{ex.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{ex.description}</p>
              </div>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Start Routine</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {selectedWellness && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07080B]/88 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg space-y-5 rounded-2xl border border-white/15 bg-[#0D0F14] p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold capitalize text-[#D6B98C]">
                  {selectedWellness.category} · {selectedWellness.duration}
                </p>
                <h3 className="mt-1 text-xl font-bold text-[#F8FAFC]">{selectedWellness.name}</h3>
                <p className="mt-1 text-xs text-[#94A3B8]">{selectedWellness.description}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setSelectedWellness(null);
                }}
                aria-label="Close wellness routine"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#94A3B8] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#D6B98C]/30 bg-[#12151E] p-4">
              <div>
                <div className="text-xs text-[#94A3B8]">Guided Timer</div>
                <div className="font-mono-tabular text-2xl font-bold text-[#F8FAFC]">
                  {Math.floor(timerSeconds / 60)}:{String(timerSeconds % 60).padStart(2, '0')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTimerRunning(r => !r)}
                className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 py-2 text-sm font-bold text-[#050608] transition hover:brightness-110"
              >
                {timerRunning ? 'Pause' : 'Start Timer'}
              </button>
            </div>

            <ol className="space-y-2.5 text-sm text-[#CBD5E1]">
              {selectedWellness.instructions.map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="font-mono-tabular mt-0.5 text-xs font-bold text-[#D6B98C]">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
