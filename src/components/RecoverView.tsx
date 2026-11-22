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
    soreness,
    stress,
  });
  const liveLabel = getRecoveryLabel(liveScore);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCheckin({
      energy,
      sleep_quality: sleepQuality,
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
              <p className="text-xs font-semibold text-[#F43F8E]">
                Recovery &amp; Nervous System Calibration
              </p>
              <h1 className="phoenix-metallic-text mt-2 text-3xl font-extrabold sm:text-4xl">
                Restore Readiness &amp; Mobility
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#9CA3AF]">
                Log morning energy, sleep quality, soreness, and stress to recalibrate today’s training volume automatically.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/[0.08] pt-4">
              <div>
                <span className="block text-xs text-[#9CA3AF]">Live Readiness Preview</span>
                <span className="text-sm font-semibold" style={{ color: liveLabel.color }}>
                  {liveLabel.label}
                </span>
              </div>
              <DepthRing3D
                pct={liveScore}
                size={68}
                strokeWidth={6}
                accent={liveScore >= 70 ? 'emerald' : liveScore >= 45 ? 'violet' : 'magenta'}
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
          <h2 className="text-xl font-bold text-[#FAF8F5]">Daily Check-In</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { label: 'Energy Level', value: energy, setter: setEnergy, hint: '10 = Peak energy' },
              { label: 'Sleep Quality', value: sleepQuality, setter: setSleepQuality, hint: '10 = Deeply rested' },
              { label: 'Muscle Soreness', value: soreness, setter: setSoreness, hint: '10 = Very sore' },
              { label: 'Stress Level', value: stress, setter: setStress, hint: '10 = High stress' },
            ].map(slider => (
              <div key={slider.label} className="rounded-xl border border-white/[0.06] bg-[#0E0F13] p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#FAF8F5]">{slider.label}</span>
                  <span className="font-mono-tabular font-bold text-[#F43F8E]">
                    {slider.value}/10
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={slider.value}
                  onChange={e => slider.setter(Number(e.target.value))}
                  className="mt-3 w-full accent-[#E11D74]"
                />
                <div className="mt-1 text-[11px] text-[#6B7280]">{slider.hint}</div>
              </div>
            ))}
          </div>

          <input
            type="text"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Optional recovery notes (sleep hours, travel, stiffness)..."
            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0E0F13] px-4 py-2.5 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#E11D74]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            {savedBanner ? (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                <CheckCircle2 className="h-4 w-4" /> Check-in saved and session calibrated
              </span>
            ) : (
              <span className="text-xs text-[#9CA3AF]">
                Updates Today’s Body Battery and Aria’s coaching advice.
              </span>
            )}
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-6 py-2.5 text-sm font-semibold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/20"
            >
              Save Check-In
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-white/[0.08] bg-[#121318] p-6 lg:col-span-5">
          <h3 className="text-base font-bold text-[#FAF8F5]">Recent Recovery Log</h3>
          <div className="mt-4 divide-y divide-white/[0.06]">
            {history.slice(0, 6).map(item => {
              const score = item.recovery_score || computeRecoveryScore(item);
              const meta = getRecoveryLabel(score);
              return (
                <div key={item.id} className="py-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-[#9CA3AF]">{item.checkin_date}</span>
                    <span className="font-mono-tabular font-semibold" style={{ color: meta.color }}>
                      {score}% · {meta.label}
                    </span>
                  </div>
                  <div className="font-mono-tabular mt-1.5 flex gap-3 text-[#6B7280]">
                    <span>Energy {item.energy}</span>
                    <span>Sleep {item.sleep_quality}</span>
                    <span>Sore {item.soreness}</span>
                    <span>Stress {item.stress}</span>
                  </div>
                  {item.notes && <p className="mt-1 text-[#D1D5DB]">{item.notes}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#FAF8F5]">
              Guided Mobility, Posture &amp; Breathwork
            </h2>
            <p className="mt-1 text-sm text-[#9CA3AF]">
              Short guided protocols with step-by-step cues and built-in timer.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                activeCategory === 'all'
                  ? 'bg-gradient-to-r from-[#E11D74] to-[#BE185D] text-white'
                  : 'border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
              }`}
            >
              All ({WELLNESS_EXERCISES.length})
            </button>
            {WELLNESS_CATEGORIES.map(cat => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategory(cat.key)}
                className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                  activeCategory === cat.key
                    ? 'bg-gradient-to-r from-[#E11D74] to-[#BE185D] text-white'
                    : 'border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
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
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121318] p-5 text-left transition hover:border-[#E11D74]/40"
            >
              <div>
                <p className="text-xs font-semibold capitalize text-[#F43F8E]">
                  {ex.category} · <span className="font-mono-tabular">{ex.duration}</span>
                </p>
                <h3 className="mt-1.5 text-base font-bold text-[#FAF8F5]">{ex.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">{ex.description}</p>
              </div>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[#F43F8E]">
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Start Routine</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {selectedWellness && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg space-y-5 rounded-2xl border border-white/15 bg-[#0E0F13] p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold capitalize text-[#F43F8E]">
                  {selectedWellness.category} · {selectedWellness.duration}
                </p>
                <h3 className="mt-1 text-xl font-bold text-[#FAF8F5]">{selectedWellness.name}</h3>
                <p className="mt-1 text-xs text-[#9CA3AF]">{selectedWellness.description}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setSelectedWellness(null);
                }}
                aria-label="Close wellness routine"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#9CA3AF] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#E11D74]/30 bg-[#16171D] p-4">
              <div>
                <div className="text-xs text-[#9CA3AF]">Guided Timer</div>
                <div className="font-mono-tabular text-2xl font-bold text-[#FAF8F5]">
                  {Math.floor(timerSeconds / 60)}:{String(timerSeconds % 60).padStart(2, '0')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTimerRunning(r => !r)}
                className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2 text-sm font-semibold text-white"
              >
                {timerRunning ? 'Pause' : 'Start Timer'}
              </button>
            </div>

            <ol className="space-y-2.5 text-sm text-[#D1D5DB]">
              {selectedWellness.instructions.map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="font-mono-tabular mt-0.5 text-xs font-bold text-[#F43F8E]">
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
