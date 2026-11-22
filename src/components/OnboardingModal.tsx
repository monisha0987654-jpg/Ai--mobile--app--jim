import React, { useState } from 'react';
import { Check, Dumbbell, Home, Sparkles, Utensils, X } from 'lucide-react';
import type { Profile } from '@/types/database';

interface OnboardingModalProps {
  profile: Profile;
  onClose: () => void;
  onComplete: (nextProfile: Profile) => void;
}

const GOALS = [
  { key: 'fat_loss', label: 'Weight Loss', hint: 'Calorie deficit + lean muscle retention' },
  { key: 'muscle_gain', label: 'Muscle Gain', hint: 'Hypertrophy + protein surplus' },
  { key: 'general_fitness', label: 'General Fitness', hint: 'Balanced stamina, mobility & strength' },
] as const;

const DIETS = [
  { key: 'vegetarian', label: 'Vegetarian', hint: 'Plant + dairy, zero meat or eggs' },
  { key: 'eggetarian', label: 'Eggetarian', hint: 'Vegetarian dishes + whole eggs & whites' },
  { key: 'non_vegetarian', label: 'Non-Vegetarian', hint: 'Chicken, fish, eggs & vegetarian dishes' },
] as const;

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  profile,
  onClose,
  onComplete,
}) => {
  const [name, setName] = useState(profile.name ?? 'Aarav Sharma');
  const [goal, setGoal] = useState(
    ['fat_loss', 'muscle_gain', 'general_fitness'].includes(profile.goal)
      ? profile.goal
      : 'fat_loss',
  );
  const [age, setAge] = useState(String(profile.age ?? 28));
  const [weightKg, setWeightKg] = useState(String(profile.weight_kg ?? 76));
  const [heightCm, setHeightCm] = useState(String(profile.height_cm ?? 176));
  const [diet, setDiet] = useState(
    ['vegetarian', 'non_vegetarian', 'eggetarian'].includes(profile.dietary_preference)
      ? profile.dietary_preference
      : 'non_vegetarian',
  );
  const [location, setLocation] = useState<'home' | 'gym'>(
    profile.training_location === 'home' ? 'home' : 'gym',
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAge = Math.min(90, Math.max(14, Number(age) || 28));
    const parsedWeight = Math.min(250, Math.max(35, Number(weightKg) || 75));
    const parsedHeight = Math.min(230, Math.max(120, Number(heightCm) || 175));

    onComplete({
      ...profile,
      name: name.trim() || 'Athlete',
      goal,
      age: parsedAge,
      weight_kg: parsedWeight,
      height_cm: parsedHeight,
      dietary_preference: diet,
      training_location: location,
      available_equipment:
        location === 'home'
          ? ['bodyweight', 'dumbbells']
          : ['barbell', 'dumbbells', 'bench', 'pullup_bar', 'kettlebell'],
      onboarding_completed: true,
      updated_at: new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6">
      <form
        onSubmit={handleSubmit}
        className="phoenix-surface animate-enter max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 sm:p-8"
      >
        <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F43F8E]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Personalized Setup</span>
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#FAF8F5]">
              Calibrate Your Training &amp; Nutrition Profile
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close onboarding"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-4">
              <label className="mb-1 block text-xs font-medium text-[#9CA3AF]">Your Name</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Enter your name"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] px-3.5 text-sm text-[#FAF8F5] outline-none focus:border-[#E11D74]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#9CA3AF]">Age</label>
              <input
                type="number"
                min={14}
                max={90}
                value={age}
                onChange={e => setAge(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] px-3.5 font-mono-tabular text-sm text-[#FAF8F5] outline-none focus:border-[#E11D74]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#9CA3AF]">Weight (kg)</label>
              <input
                type="number"
                step="0.5"
                min={35}
                max={250}
                value={weightKg}
                onChange={e => setWeightKg(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] px-3.5 font-mono-tabular text-sm text-[#FAF8F5] outline-none focus:border-[#E11D74]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#9CA3AF]">Height (cm)</label>
              <input
                type="number"
                min={120}
                max={230}
                value={heightCm}
                onChange={e => setHeightCm(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] px-3.5 font-mono-tabular text-sm text-[#FAF8F5] outline-none focus:border-[#E11D74]"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-[#9CA3AF]">
              Primary Fitness Goal
            </label>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {GOALS.map(item => {
                const active = goal === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setGoal(item.key)}
                    className={`min-h-[72px] rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? 'border-[#E11D74] bg-[#E11D74]/12 text-white'
                        : 'border-white/10 bg-[#16171D] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between text-sm font-bold">
                      <span>{item.label}</span>
                      {active && <Check className="h-4 w-4 text-[#F43F8E]" />}
                    </div>
                    <p className="mt-1 text-[11px] opacity-80">{item.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#9CA3AF]">
              <Utensils className="h-3.5 w-3.5 text-[#F43F8E]" />
              <span>Dietary Preference (Tailors Indian &amp; Daily Meals)</span>
            </label>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {DIETS.map(item => {
                const active = diet === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setDiet(item.key)}
                    className={`min-h-[72px] rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? 'border-[#E11D74] bg-[#E11D74]/12 text-white'
                        : 'border-white/10 bg-[#16171D] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between text-sm font-bold">
                      <span>{item.label}</span>
                      {active && <Check className="h-4 w-4 text-[#F43F8E]" />}
                    </div>
                    <p className="mt-1 text-[11px] opacity-80">{item.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-[#9CA3AF]">
              Workout Location
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLocation('home')}
                className={`flex min-h-[60px] items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                  location === 'home'
                    ? 'border-[#E11D74] bg-[#E11D74]/12 text-white'
                    : 'border-white/10 bg-[#16171D] text-[#9CA3AF]'
                }`}
              >
                <Home className="h-5 w-5 shrink-0 text-[#F43F8E]" />
                <div>
                  <div className="text-sm font-bold">Home</div>
                  <div className="text-[11px] opacity-80">Bodyweight &amp; dumbbells</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setLocation('gym')}
                className={`flex min-h-[60px] items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                  location === 'gym'
                    ? 'border-[#E11D74] bg-[#E11D74]/12 text-white'
                    : 'border-white/10 bg-[#16171D] text-[#9CA3AF]'
                }`}
              >
                <Dumbbell className="h-5 w-5 shrink-0 text-[#F43F8E]" />
                <div>
                  <div className="text-sm font-bold">Gym</div>
                  <div className="text-[11px] opacity-80">Full barbells, racks &amp; machines</div>
                </div>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-white/[0.08] pt-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl border border-white/10 px-5 text-sm font-medium text-[#9CA3AF] hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[46px] rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-6 text-sm font-semibold text-white shadow-lg shadow-[#E11D74]/25 transition hover:brightness-110"
          >
            Save &amp; Generate My Plan
          </button>
        </div>
      </form>
    </div>
  );
};
