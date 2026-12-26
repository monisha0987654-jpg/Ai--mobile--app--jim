import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  Dumbbell,
  ExternalLink,
  MessageSquare,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { EXERCISE_BY_NAME, type ExerciseVideoAdminRecord } from '@/lib/exercise-database';
import {
  CELEBRITY_AGE_GROUPS,
  CELEBRITY_CATEGORIES,
  CELEBRITY_FITNESS_LIBRARY,
  filterCelebrityLibrary,
} from '@/lib/celebrity-library';
import type {
  CelebrityAgeGroup,
  CelebrityCategory,
  CelebrityFoodVisualTheme,
  CelebrityIndustry,
  CelebrityProfile,
  CelebrityWorkoutVisualTheme,
  DisclosureFactType,
} from '@/types/celebrity';
import { ExerciseDemoPlayer } from '@/components/ExerciseDemoPlayer';
import { MediaFrame } from '@/components/MediaFrame';

import celebrityEditorialHeroImg from '@/assets/images/celebrity_editorial_hero_1795758772009.jpg';
import celebrityBoxingAthleticImg from '@/assets/images/celebrity_boxing_athletic_1795758772951.jpg';
import celebrityLongevityOutdoorImg from '@/assets/images/celebrity_longevity_outdoor_1795758774203.jpg';
import celebrityGourmetCheatImg from '@/assets/images/celebrity_gourmet_cheat_meal_1795758773894.jpg';
import strengthGymImg from '@/assets/images/hero_gym_training_1795366132966.jpg';
import mobilityStudioImg from '@/assets/images/recovery_mobility_studio_1795366132880.jpg';
import cardioRunnerImg from '@/assets/images/workout_cardio_runner_1795368704093.jpg';
import foodIndianThaliImg from '@/assets/images/food_indian_thali_1795370591747.jpg';
import foodIndianBreakfastImg from '@/assets/images/food_indian_breakfast_1795366946874.jpg';
import foodSalmonDinnerImg from '@/assets/images/food_salmon_dinner_1795366947670.jpg';
import foodChickenSaladImg from '@/assets/images/food_chicken_salad_1795366947787.jpg';
import foodAvocadoOatsImg from '@/assets/images/food_avocado_oats_1795366947102.jpg';

interface CelebrityLibraryViewProps {
  savedCelebrityIds: string[];
  videoAdminRecords?: Record<string, ExerciseVideoAdminRecord>;
  onToggleSaveCelebrity: (id: string) => void;
  onAskCoachAboutCelebrity: (celebrity: CelebrityProfile) => void;
  onAdoptCelebrityWorkout: (celebrity: CelebrityProfile) => void;
  onExploreCelebrityNutrition: (celebrity: CelebrityProfile) => void;
}

const INDUSTRY_FILTERS: ('All' | CelebrityIndustry)[] = ['All', 'Bollywood', 'Hollywood'];

const WORKOUT_THEME_IMAGE: Record<CelebrityWorkoutVisualTheme, string> = {
  editorial: celebrityEditorialHeroImg,
  strength: strengthGymImg,
  boxing: celebrityBoxingAthleticImg,
  yoga: mobilityStudioImg,
  longevity: celebrityLongevityOutdoorImg,
  conditioning: cardioRunnerImg,
};

const FOOD_THEME_IMAGE: Record<CelebrityFoodVisualTheme, string> = {
  indian_thali: foodIndianThaliImg,
  indian_breakfast: foodIndianBreakfastImg,
  salmon: foodSalmonDinnerImg,
  clean_bowl: foodChickenSaladImg,
  oats_eggs: foodAvocadoOatsImg,
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0] ?? '')
    .join('')
    .toUpperCase();
}

function getFactToneClass(factType: DisclosureFactType): string {
  if (factType === 'Confirmed Public Record') return 'text-[#34D399]';
  if (factType === 'Editorial Estimate') return 'text-[#FBBF24]';
  return 'text-[#9CA3AF]';
}

export const CelebrityLibraryView: React.FC<CelebrityLibraryViewProps> = ({
  savedCelebrityIds,
  videoAdminRecords = {},
  onToggleSaveCelebrity,
  onAskCoachAboutCelebrity,
  onAdoptCelebrityWorkout,
  onExploreCelebrityNutrition,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [industry, setIndustry] = useState<'All' | CelebrityIndustry>('All');
  const [ageGroup, setAgeGroup] = useState<'All' | CelebrityAgeGroup>('All');
  const [category, setCategory] = useState<'All' | CelebrityCategory>('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(CELEBRITY_FITNESS_LIBRARY[0]?.id ?? '');
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    CELEBRITY_FITNESS_LIBRARY.slice(0, 2).map(c => c.id),
  );
  const [compareMode, setCompareMode] = useState(false);
  const [previewExerciseName, setPreviewExerciseName] = useState<string | null>(null);
  const [adoptedBanner, setAdoptedBanner] = useState<string | null>(null);

  const filteredProfiles = useMemo(
    () =>
      filterCelebrityLibrary({
        query: searchQuery,
        industry,
        category,
        ageGroup,
        savedOnly,
        savedIds: savedCelebrityIds,
      }),
    [searchQuery, industry, category, ageGroup, savedOnly, savedCelebrityIds],
  );

  const activeProfile: CelebrityProfile | null = useMemo(() => {
    if (filteredProfiles.length === 0) return null;
    return filteredProfiles.find(p => p.id === selectedId) ?? filteredProfiles[0];
  }, [filteredProfiles, selectedId]);

  const compareProfiles = useMemo(
    () =>
      compareIds
        .map(id => CELEBRITY_FITNESS_LIBRARY.find(c => c.id === id))
        .filter((c): c is CelebrityProfile => Boolean(c)),
    [compareIds],
  );

  const previewSpec = previewExerciseName ? EXERCISE_BY_NAME[previewExerciseName] ?? null : null;

  const bollywoodCount = useMemo(
    () => CELEBRITY_FITNESS_LIBRARY.filter(c => c.industry === 'Bollywood').length,
    [],
  );
  const hollywoodCount = useMemo(
    () => CELEBRITY_FITNESS_LIBRARY.filter(c => c.industry === 'Hollywood').length,
    [],
  );

  const toggleCompareProfile = (id: string) => {
    setCompareIds(prev => {
      if (prev.includes(id)) {
        return prev.filter(item => item !== id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setIndustry('All');
    setAgeGroup('All');
    setCategory('All');
    setSavedOnly(false);
  };

  const handleAdoptClick = (profile: CelebrityProfile) => {
    setAdoptedBanner(`Saved "${profile.name} Inspired" routine to your Workouts tab.`);
    onAdoptCelebrityWorkout(profile);
  };

  return (
    <div className="space-y-6">
      {/* Editorial Hero Banner */}
      <section className="phoenix-surface relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[220px] sm:min-h-[240px]">
          <MediaFrame
            src={celebrityEditorialHeroImg}
            fallbackSrc={strengthGymImg}
            alt="Editorial celebrity fitness and culinary research studio"
            className="absolute inset-0 h-full w-full"
            imgClassName="opacity-55"
            scrim
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/82 to-[#09090B]/55"
          />

          <div className="relative z-10 flex flex-col justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-end">
            <div className="max-w-3xl space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#D6B98C]">
                <BookOpen className="h-4 w-4" />
                <span>Celebrity Fitness Intelligence</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="font-mono-tabular text-[#FAF8F5]">
                  {CELEBRITY_FITNESS_LIBRARY.length} Profiles ({bollywoodCount} Bollywood · {hollywoodCount} Hollywood)
                </span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="font-mono-tabular text-[#D1D5DB]">Ages Verified Nov 2026</span>
              </div>

              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#FAF8F5] sm:text-4xl">
                Celebrity Fitness &amp; Lifestyle Intelligence
              </h1>

              <p className="max-w-2xl text-xs leading-relaxed text-[#D1D5DB] sm:text-sm">
                Explore publicly documented training philosophies, weekly workout structures, coach disclosures, daily meals, cheat foods, and recovery habits across Bollywood and Hollywood. Confirmed records are separated cleanly from editorial estimates.
              </p>
            </div>

            <div className="flex items-start gap-2.5 border-t border-white/[0.12] pt-4 text-[11px] leading-relaxed text-[#D1D5DB] lg:max-w-xs lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
              <span>
                Independent research archive. Transform AI never invents private workouts or diets and adapts recommendations safely to your personal fitness level.
              </span>
            </div>
          </div>
        </div>
      </section>

      {adoptedBanner && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#34D399]/35 bg-[#34D399]/10 px-4 py-3 text-xs text-[#A7F3D0]">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-[#34D399]" />
            <span>{adoptedBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setAdoptedBanner(null)}
            className="rounded-lg px-2 py-1 text-[11px] font-semibold hover:bg-white/10"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search, Industry, Age Group, 6 Goal Categories, Saved & Compare Controls */}
      <section className="phoenix-surface space-y-4 rounded-2xl p-4 sm:p-5" aria-label="Filter celebrity profiles">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search celebrity, trainer (Kris Gethin, Shankar Basu, Namrata Purohit), exercise, or dish..."
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#07080B] pl-10 pr-4 text-xs text-[#FAF8F5] placeholder:text-[#64748B] focus:border-[#D6B98C]/60 focus:outline-none sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#07080B] p-1">
              {INDUSTRY_FILTERS.map(item => {
                const active = industry === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setIndustry(item)}
                    className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                      active
                        ? 'bg-[#D6B98C] text-[#07080B]'
                        : 'text-[#94A3B8] hover:text-[#FAF8F5]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSavedOnly(prev => !prev)}
              aria-pressed={savedOnly}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                savedOnly
                  ? 'border-[#D6B98C]/50 bg-[#D6B98C]/15 text-[#EAD7B7]'
                  : 'border-white/10 bg-[#07080B] text-[#CBD5E1] hover:border-white/25 hover:text-white'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span className="font-mono-tabular">Saved ({savedCelebrityIds.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setCompareMode(prev => !prev)}
              aria-pressed={compareMode}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                compareMode
                  ? 'border-[#10B981] bg-[#10B981] text-[#050608]'
                  : 'border-white/10 bg-[#07080B] text-[#CBD5E1] hover:border-[#D6B98C]/50 hover:text-white'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span className="font-mono-tabular">Compare ({compareProfiles.length}/3)</span>
            </button>
          </div>
        </div>

        {/* Age Group Filter Strip */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-3">
          <span className="mr-1 text-[11px] font-medium text-[#9CA3AF]">Age group:</span>
          <button
            type="button"
            onClick={() => setAgeGroup('All')}
            className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
              ageGroup === 'All'
                ? 'bg-white/[0.12] text-[#FAF8F5]'
                : 'text-[#9CA3AF] hover:bg-white/[0.04] hover:text-[#FAF8F5]'
            }`}
          >
            All Ages
          </button>
          {CELEBRITY_AGE_GROUPS.map(group => {
            const active = ageGroup === group.key;
            return (
              <button
                key={group.key}
                type="button"
                onClick={() => setAgeGroup(group.key)}
                className={`min-h-[34px] rounded-lg px-3 py-1.5 font-mono-tabular text-xs font-medium whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-white/[0.12] text-[#FAF8F5]'
                    : 'text-[#9CA3AF] hover:bg-white/[0.04] hover:text-[#FAF8F5]'
                }`}
              >
                {group.label}
              </button>
            );
          })}
        </div>

        {/* 6 Celebrity Fitness Categories */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-3">
          <span className="mr-1 text-[11px] font-medium text-[#9CA3AF]">Fitness goal:</span>
          <button
            type="button"
            onClick={() => setCategory('All')}
            className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
              category === 'All'
                ? 'bg-white/[0.12] text-[#FAF8F5]'
                : 'text-[#9CA3AF] hover:bg-white/[0.04] hover:text-[#FAF8F5]'
            }`}
          >
            All Goals
          </button>
          {CELEBRITY_CATEGORIES.map(cat => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-[#D6B98C]/18 text-[#EAD7B7]'
                    : 'text-[#94A3B8] hover:bg-white/[0.04] hover:text-[#FAF8F5]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Side-by-Side Philosophy Comparison Matrix */}
      {compareMode && (
        <section
          aria-label="Compare celebrity training philosophies"
          className="phoenix-surface space-y-4 rounded-3xl border border-[#D6B98C]/35 p-5 sm:p-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#D6B98C]">Side-by-Side Research Matrix</p>
              <h2 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">
                Compare Publicly Documented Training Philosophies
              </h2>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Use “Compare” on any directory card below to add or swap up to 3 personalities side by side.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCompareMode(false)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#07080B] px-3.5 text-xs font-semibold text-[#CBD5E1] whitespace-nowrap shrink-0 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              <span>Close Comparison</span>
            </button>
          </div>

          {compareProfiles.length < 2 ? (
            <div className="rounded-2xl border border-white/10 bg-[#07080B]/70 p-5 text-xs text-[#CBD5E1]">
              Select at least 2 celebrity profiles using the Compare button in the directory list to populate the side-by-side matrix.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="w-40 py-3 pr-4 font-semibold text-[#94A3B8]">Dimension</th>
                    {compareProfiles.map(item => (
                      <th key={item.id} className="min-w-[220px] py-3 px-4 align-top">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#FAF8F5]">{item.name}</p>
                            <p className="mt-0.5 font-normal text-[#D6B98C]">
                              {item.industry} · Age {item.age} ({item.ageVerifiedDate})
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleCompareProfile(item.id)}
                            aria-label={`Remove ${item.name} from comparison`}
                            className="rounded-lg p-1 text-[#9CA3AF] hover:bg-white/10 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#9CA3AF]">Fitness Goal</td>
                    {compareProfiles.map(item => (
                      <td key={item.id} className="py-3 px-4 text-[#FAF8F5]">
                        {item.category}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#9CA3AF]">Trainer Disclosure</td>
                    {compareProfiles.map(item => (
                      <td key={item.id} className="py-3 px-4 text-[#D1D5DB]">
                        {item.trainerInfo.primaryTrainer} · {item.trainerInfo.disclosureStatus}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#9CA3AF]">Documented Philosophy</td>
                    {compareProfiles.map(item => (
                      <td key={item.id} className="py-3 px-4 leading-relaxed text-[#E5E7EB]">
                        {item.fitnessPhilosophy}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#9CA3AF]">Split &amp; Cadence</td>
                    {compareProfiles.map(item => (
                      <td key={item.id} className="py-3 px-4 text-[#D1D5DB]">
                        <p className="font-semibold text-[#FAF8F5]">{item.workout.splitStyle}</p>
                        <p className="mt-1 font-mono-tabular text-[11px] text-[#9CA3AF]">
                          {item.workout.weeklyFrequency} · {item.workout.sessionLength}
                        </p>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#9CA3AF]">Dietary Pattern</td>
                    {compareProfiles.map(item => (
                      <td key={item.id} className="py-3 px-4 text-[#D1D5DB]">
                        {item.nutrition.dietaryStyle}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#94A3B8]">Reported Cheat Meals</td>
                    {compareProfiles.map(item => (
                      <td key={item.id} className="py-3 px-4 text-[#CBD5E1]">
                        <p className="text-[#D6B98C]">{item.cheatMeals.cadence}</p>
                        <p className="mt-1">{item.cheatMeals.documentedFavorites[0]}</p>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#94A3B8]">Recovery &amp; Sleep</td>
                    {compareProfiles.map(item => (
                      <td key={item.id} className="py-3 px-4 text-[#CBD5E1]">
                        {item.recovery.sleepHabit}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#94A3B8]">Evidence Confidence</td>
                    {compareProfiles.map(item => (
                      <td key={item.id} className="py-3 px-4">
                        <span
                          className={
                            item.confidenceLevel.startsWith('High')
                              ? 'font-semibold text-[#34D399]'
                              : 'font-semibold text-[#D6B98C]'
                          }
                        >
                          {item.confidenceLevel}
                        </span>
                        <div className="mt-2">
                          <button
                            type="button"
                            onClick={() => setSelectedId(item.id)}
                            className="text-xs font-semibold text-[#EAD7B7] hover:underline"
                          >
                            Inspect Full Dossier
                          </button>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Empty Filter State */}
      {filteredProfiles.length === 0 ? (
        <section className="phoenix-surface rounded-3xl p-8 text-center">
          <h2 className="text-base font-bold text-[#FAF8F5]">No Matching Celebrity Profiles</h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[#9CA3AF]">
            {savedOnly
              ? 'You have not bookmarked any profiles yet, or none match the current age and category filters.'
              : 'Try clearing your search term or switching age group, industry, and fitness goal filters.'}
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="mt-4 inline-flex min-h-[40px] items-center rounded-xl bg-[#D6B98C] px-4 py-2 text-xs font-bold text-[#07080B] whitespace-nowrap shrink-0"
          >
            Reset All Filters
          </button>
        </section>
      ) : (
        /* Master-Detail Editorial Split */
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Directory List */}
          <aside className="space-y-2.5 lg:col-span-5" aria-label="Celebrity directory">
            <div className="flex items-center justify-between px-1 text-xs text-[#94A3B8]">
              <span>Documented Profiles</span>
              <span className="font-mono-tabular">{filteredProfiles.length} shown</span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              {filteredProfiles.map(profile => {
                const isSelected = activeProfile?.id === profile.id;
                const isSaved = savedCelebrityIds.includes(profile.id);
                const isCompared = compareIds.includes(profile.id);
                return (
                  <div
                    key={profile.id}
                    className={`phoenix-surface flex items-start justify-between gap-3 rounded-2xl p-4 transition ${
                      isSelected
                        ? 'border-[#D6B98C]/60 bg-[#12151E]'
                        : 'hover:border-white/20'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(profile.id)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-mono-tabular text-xs font-bold ${
                          isSelected
                            ? 'bg-[#D6B98C] text-[#07080B]'
                            : 'border border-white/10 bg-[#07080B] text-[#E2E8F0]'
                        }`}
                      >
                        {getInitials(profile.name)}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <h2 className="truncate text-sm font-bold text-[#FAF8F5]">
                          {profile.name}
                        </h2>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#94A3B8]">
                          <span>{profile.industry}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            Age {profile.age}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular text-[11px]">
                            Verified {profile.ageVerifiedDate}
                          </span>
                        </div>
                        <p className="truncate text-[11px] font-medium text-[#D6B98C]">
                          {profile.category}
                        </p>
                        <p className="truncate text-[11px] text-[#CBD5E1]">
                          Trainer: {profile.trainerInfo.primaryTrainer}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleSaveCelebrity(profile.id)}
                        aria-label={isSaved ? `Remove ${profile.name} from saved` : `Save ${profile.name}`}
                        aria-pressed={isSaved}
                        className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border transition ${
                          isSaved
                            ? 'border-[#D6B98C]/50 bg-[#D6B98C]/15 text-[#EAD7B7]'
                            : 'border-white/10 bg-[#07080B] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleCompareProfile(profile.id)}
                        aria-pressed={isCompared}
                        className={`min-h-[30px] rounded-lg border px-2 text-[11px] font-semibold whitespace-nowrap transition ${
                          isCompared
                            ? 'border-[#34D399]/50 bg-[#10B981]/15 text-[#34D399]'
                            : 'border-white/10 bg-[#07080B] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {isCompared ? 'Comparing' : 'Compare'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right Editorial Research Dossier */}
          {activeProfile && (
            <article className="phoenix-surface overflow-hidden rounded-3xl lg:col-span-7">
              {/* Visual Workout Header */}
              <div className="relative h-56 w-full sm:h-64">
                <MediaFrame
                  key={`${activeProfile.id}-${activeProfile.visualTheme}`}
                  src={WORKOUT_THEME_IMAGE[activeProfile.visualTheme]}
                  fallbackSrc={celebrityEditorialHeroImg}
                  alt={`${activeProfile.name} training atmosphere — ${activeProfile.category}`}
                  className="h-full w-full"
                  scrim
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/55 to-transparent"
                />

                <div className="absolute inset-x-5 bottom-5 z-10 sm:inset-x-8">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#D6B98C]">
                    <span className="font-semibold">{activeProfile.industry}</span>
                    <span aria-hidden="true" className="text-white/30">·</span>
                    <span className="font-mono-tabular text-[#FAF8F5]">
                      Age {activeProfile.age} (Born {activeProfile.birthYear})
                    </span>
                    <span aria-hidden="true" className="text-white/30">·</span>
                    <span className="font-mono-tabular text-[#CBD5E1]">
                      Verified {activeProfile.ageVerifiedDate}
                    </span>
                    <span aria-hidden="true" className="text-white/30">·</span>
                    <span className="font-medium text-[#E2E8F0]">{activeProfile.category}</span>
                  </div>

                  <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[#FAF8F5] sm:text-3xl">
                    {activeProfile.name}
                  </h2>
                  <p className="mt-1 text-xs text-[#CBD5E1]">
                    Notable prep: {activeProfile.knownFor}
                  </p>
                </div>
              </div>

              <div className="space-y-6 p-6 sm:p-8">
                {/* Action Bar Connecting Workouts, Nutrition, Saved & AI Coach */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleSaveCelebrity(activeProfile.id)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                      savedCelebrityIds.includes(activeProfile.id)
                        ? 'border-[#D6B98C]/50 bg-[#D6B98C]/15 text-[#EAD7B7]'
                        : 'border-white/15 bg-[#07080B] text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    <Bookmark
                      className={`h-3.5 w-3.5 ${
                        savedCelebrityIds.includes(activeProfile.id) ? 'fill-current' : ''
                      }`}
                    />
                    <span>
                      {savedCelebrityIds.includes(activeProfile.id) ? 'Saved' : 'Save Profile'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAdoptClick(activeProfile)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#07080B] px-3.5 py-2 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap shrink-0 transition hover:border-[#D6B98C]/60 hover:text-[#EAD7B7]"
                  >
                    <Dumbbell className="h-3.5 w-3.5 text-[#D6B98C]" />
                    <span>Adopt Routine to Workouts</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onExploreCelebrityNutrition(activeProfile)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#07080B] px-3.5 py-2 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap shrink-0 transition hover:border-[#34D399]/60 hover:text-[#34D399]"
                  >
                    <Utensils className="h-3.5 w-3.5 text-[#34D399]" />
                    <span>Matching Meals</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onAskCoachAboutCelebrity(activeProfile)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D6B98C] to-[#C2A06C] px-4 py-2 text-xs font-bold text-[#07080B] whitespace-nowrap shrink-0 transition hover:brightness-105"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Adapt with Aria</span>
                  </button>
                </div>

                {/* Unboxed Trainer Disclosure & Research Integrity Row */}
                <div className="grid gap-4 border-t border-white/[0.08] pt-5 text-xs sm:grid-cols-2">
                  <div>
                    <p className="text-[#94A3B8]">Trainer &amp; Coaching Disclosure</p>
                    <p className="mt-1 font-semibold text-[#FAF8F5]">
                      {activeProfile.trainerInfo.primaryTrainer} · {activeProfile.trainerInfo.disclosureStatus}
                    </p>
                    <p className="mt-1.5 leading-relaxed text-[#CBD5E1]">
                      {activeProfile.trainerInfo.trainerNotes}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Research Accuracy &amp; Confidence</p>
                    <p
                      className={`mt-1 font-semibold ${
                        activeProfile.confidenceLevel.startsWith('High')
                          ? 'text-[#34D399]'
                          : 'text-[#D6B98C]'
                      }`}
                    >
                      {activeProfile.confidenceLevel}
                    </p>
                    <p className="mt-1.5 leading-relaxed text-[#CBD5E1]">
                      {activeProfile.confidenceRationale}
                    </p>
                  </div>
                </div>

                {/* Documented Fitness Philosophy Pull-Quote */}
                <section className="border-y border-white/[0.08] py-4">
                  <p className="text-xs font-semibold text-[#D6B98C]">
                    Publicly Documented Fitness Philosophy
                  </p>
                  <p className="mt-2 font-display text-base leading-relaxed text-[#FAF8F5]">
                    “{activeProfile.fitnessPhilosophy}”
                  </p>
                </section>

                {/* Workout Routine, Weekly Schedule & Exercise Preferences */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#D6B98C]">
                      Workout Routine, Split &amp; Weekly Structure
                    </h3>
                    <span className="font-mono-tabular text-xs text-[#94A3B8]">
                      {activeProfile.workout.weeklyFrequency} · {activeProfile.workout.sessionLength}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-[#FAF8F5]">
                    {activeProfile.workout.splitStyle}
                  </p>

                  {/* Weekly Structure Table with Confirmed vs Estimate Disclosure */}
                  <div className="rounded-2xl border border-white/[0.08] bg-[#07080B]/70 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[#FAF8F5]">
                        <Calendar className="h-3.5 w-3.5 text-[#D6B98C]" />
                        <span>Weekly Training Breakdown</span>
                      </span>
                      <span className="text-[11px] text-[#94A3B8]">
                        Confirmed Records vs. Editorial Estimates
                      </span>
                    </div>

                    <div className="divide-y divide-white/[0.06]">
                      {activeProfile.workout.weeklyStructure.map(slot => (
                        <div
                          key={slot.dayLabel + slot.focus}
                          className="flex flex-col justify-between gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                        >
                          <div className="text-xs">
                            <span className="font-mono-tabular font-semibold text-[#FAF8F5]">
                              {slot.dayLabel}:
                            </span>{' '}
                            <span className="text-[#D1D5DB]">{slot.focus}</span>
                          </div>
                          <span
                            className={`shrink-0 text-[11px] font-medium ${getFactToneClass(slot.factType)}`}
                          >
                            {slot.factType}
                          </span>
                        </div>
                      ))}
                    </div>

                    <p className="mt-3 border-t border-white/[0.06] pt-2.5 text-[11px] leading-relaxed text-[#9CA3AF]">
                      {activeProfile.workout.weeklyStructureNote}
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-medium text-[#94A3B8]">How Sessions Are Structured</p>
                      <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[#CBD5E1]">
                        {activeProfile.workout.documentedRoutineNotes.map(note => (
                          <li key={note} className="flex gap-2">
                            <span className="text-[#D6B98C]" aria-hidden="true">•</span>
                            <span>{note}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-[#94A3B8]">Reported Exercise Preferences</p>
                      <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[#CBD5E1]">
                        {activeProfile.workout.exercisePreferences.map(item => (
                          <li key={item} className="flex gap-2">
                            <span className="text-[#34D399]" aria-hidden="true">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-3 text-[11px] text-[#94A3B8]">
                        Primary Focus: {activeProfile.workout.focusAreas.join(' · ')}
                      </p>
                    </div>
                  </div>

                  {/* Linked Interactive Exercise Demos */}
                  {activeProfile.workout.linkedLibraryExercises.length > 0 && (
                    <div className="pt-1">
                      <p className="text-xs font-medium text-[#94A3B8]">
                        Inspect Matching Biomechanics Demos in Transform AI
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {activeProfile.workout.linkedLibraryExercises.map(exName => {
                          const exists = Boolean(EXERCISE_BY_NAME[exName]);
                          if (!exists) return null;
                          return (
                            <button
                              key={exName}
                              type="button"
                              onClick={() => setPreviewExerciseName(exName)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#07080B] px-3 py-1.5 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap shrink-0 transition hover:border-[#34D399]/60 hover:text-[#34D399]"
                            >
                              <Play className="h-3.5 w-3.5 text-[#34D399]" />
                              <span>{exName}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>

                {/* Culinary, Diet & Cheat Meal Section with Food Photography */}
                <section className="space-y-4 border-t border-white/[0.08] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#D6B98C]">
                      Publicly Shared Diet, Daily Meals &amp; Cheat Preferences
                    </h3>
                    <button
                      type="button"
                      onClick={() => onExploreCelebrityNutrition(activeProfile)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#34D399] hover:underline"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Explore Matching Meals in Nutrition</span>
                    </button>
                  </div>

                  {/* Food Photography Strip */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="relative h-36 overflow-hidden rounded-2xl border border-white/[0.08]">
                      <MediaFrame
                        key={`${activeProfile.id}-${activeProfile.foodVisualTheme}`}
                        src={FOOD_THEME_IMAGE[activeProfile.foodVisualTheme]}
                        fallbackSrc={foodIndianThaliImg}
                        alt={`${activeProfile.name} staple nutrition visual`}
                        className="h-full w-full"
                        scrim
                      />
                      <div className="absolute inset-x-3 bottom-3 z-10">
                        <p className="text-[11px] font-semibold text-[#34D399]">Daily Fuel Style</p>
                        <p className="truncate text-xs font-bold text-[#FAF8F5]">
                          {activeProfile.nutrition.dietaryStyle}
                        </p>
                      </div>
                    </div>

                    <div className="relative h-36 overflow-hidden rounded-2xl border border-white/[0.08]">
                      <MediaFrame
                        src={celebrityGourmetCheatImg}
                        fallbackSrc={foodIndianBreakfastImg}
                        alt={`${activeProfile.name} documented refeed and cheat meals`}
                        className="h-full w-full"
                        scrim
                      />
                      <div className="absolute inset-x-3 bottom-3 z-10">
                        <p className="text-[11px] font-semibold text-[#FBBF24]">Reported Cheat Meals</p>
                        <p className="truncate text-xs font-bold text-[#FAF8F5]">
                          {activeProfile.cheatMeals.cadence}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Structured 4-Slot Daily Meals (Breakfast, Lunch, Dinner, Snacks) */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        { key: 'breakfast', label: 'Breakfast', item: activeProfile.nutrition.meals.breakfast },
                        { key: 'lunch', label: 'Lunch', item: activeProfile.nutrition.meals.lunch },
                        { key: 'dinner', label: 'Dinner', item: activeProfile.nutrition.meals.dinner },
                        { key: 'snacks', label: 'Snacks & Shakes', item: activeProfile.nutrition.meals.snacks },
                      ] as const
                    ).map(slot => (
                      <div
                        key={slot.key}
                        className="rounded-2xl border border-white/[0.08] bg-[#09090B]/65 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#FAF8F5]">{slot.label}</span>
                          <span className={`text-[10px] font-medium ${getFactToneClass(slot.item.factType)}`}>
                            {slot.item.factType}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#D1D5DB]">{slot.item.text}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-5 pt-1 sm:grid-cols-2">
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#9CA3AF]">Staple Foods &amp; Timing</p>
                      <p className="text-xs text-[#E5E7EB]">
                        {activeProfile.nutrition.stapleFoods.join(' · ')}
                      </p>
                      <p className="text-xs leading-relaxed text-[#C0C6D4]">
                        {activeProfile.nutrition.hydrationAndTiming}
                      </p>
                    </div>

                    <div className="space-y-2 border-t border-white/[0.06] pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
                      <p className="text-xs font-medium text-[#9CA3AF]">
                        Reported Cheat Favorites &amp; Mindset
                      </p>
                      <ul className="space-y-1 text-xs leading-relaxed text-[#D1D5DB]">
                        {activeProfile.cheatMeals.documentedFavorites.map(fav => (
                          <li key={fav} className="flex gap-2">
                            <span className="text-[#FBBF24]" aria-hidden="true">•</span>
                            <span>{fav}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="text-xs leading-relaxed text-[#9CA3AF]">
                        {activeProfile.cheatMeals.mindsetNote}
                      </p>
                    </div>
                  </div>
                </section>

                {/* Recovery, Sleep, Yoga & Wellness Habits */}
                <section className="space-y-3 border-t border-white/[0.08] pt-5">
                  <h3 className="text-xs font-semibold text-[#D6B98C]">
                    Recovery, Sleep, Yoga &amp; Wellness Habits
                  </h3>
                  <p className="text-xs leading-relaxed text-[#E2E8F0]">
                    <span className="font-semibold text-[#FAF8F5]">Sleep: </span>
                    {activeProfile.recovery.sleepHabit}
                  </p>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                    {activeProfile.recovery.recoveryMethods.map(method => (
                      <li key={method} className="flex gap-2">
                        <span className="text-[#34D399]" aria-hidden="true">•</span>
                        <span>{method}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs leading-relaxed text-[#94A3B8]">
                    <span className="font-semibold text-[#CBD5E1]">Mindfulness &amp; Stress Care: </span>
                    {activeProfile.recovery.stressAndMindfulness}
                  </p>
                </section>

                {/* Public Source References & Publication Dates */}
                <footer className="space-y-3 border-t border-white/[0.08] pt-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#94A3B8]">
                      Verified Public Source References
                    </h3>
                    <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      {activeProfile.sources.length} cited source
                      {activeProfile.sources.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {activeProfile.sources.map(src => (
                      <div
                        key={src.url + src.title}
                        className="flex flex-col justify-between gap-2 border-t border-white/[0.06] pt-2.5 first:border-t-0 first:pt-0 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                            <span className="font-semibold text-[#FAF8F5]">{src.publication}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">Published {src.publishedDate}</span>
                          </div>
                          <p className="text-xs font-medium text-[#CBD5E1]">{src.title}</p>
                          <p className="text-[11px] text-[#94A3B8]">{src.note}</p>
                        </div>

                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-[#07080B] px-3 py-1.5 text-xs font-semibold text-[#CBD5E1] whitespace-nowrap transition hover:border-[#D6B98C]/50 hover:text-white"
                        >
                          <span>Source</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                </footer>
              </div>
            </article>
          )}
        </div>
      )}

      {/* Interactive Exercise Demo Modal */}
      {previewSpec && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${previewSpec.name} demonstration`}
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#07080B]/92 p-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-6"
        >
          <div className="phoenix-surface max-h-[94dvh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-white/10 bg-[#0D0F14] p-4 pb-6 sm:p-7">
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <p className="text-xs text-[#D6B98C]">Linked Biomechanics Demonstration</p>
                <h2 className="text-lg font-bold text-[#FAF8F5]">{previewSpec.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewExerciseName(null)}
                aria-label="Close demonstration"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ExerciseDemoPlayer
              exerciseName={previewSpec.name}
              adminRecord={videoAdminRecords[previewSpec.name]}
              repsLabel={previewSpec.prescription}
              restLabel={previewSpec.restPeriod}
              hideHeader
            />
          </div>
        </div>
      )}
    </div>
  );
};
