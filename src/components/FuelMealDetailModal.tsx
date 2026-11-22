import React, { useEffect } from 'react';
import { ArrowLeft, Check, Clock, Flame, X } from 'lucide-react';
import {
  FOOD_BY_ID,
  FOOD_CATEGORIES,
  type Food,
  type MealSlot,
} from '@/lib/food-catalog';
import { getFoodImage, getFoodRecipeDetails } from '@/lib/fuel-recipes';
import {
  formatWeight,
  MEAL_CATEGORIES,
  type UnitSystem,
} from '@/lib/nutrition-data';
import type { Meal } from '@/types/database';
import { MediaFrame } from '@/components/MediaFrame';

export type FuelDetailTarget =
  | { kind: 'food'; food: Food }
  | { kind: 'meal'; meal: Meal; slotIdx: number };

interface FuelMealDetailModalProps {
  target: FuelDetailTarget | null;
  selectedSlot: MealSlot;
  portion: number;
  unitSystem: UnitSystem;
  onChangeSlot: (slot: MealSlot) => void;
  onChangePortion: (qty: number) => void;
  onAddToDiary: () => void;
  onClose: () => void;
}

const PORTION_OPTIONS = [0.5, 1, 1.5, 2] as const;

export const FuelMealDetailModal: React.FC<FuelMealDetailModalProps> = ({
  target,
  selectedSlot,
  portion,
  unitSystem,
  onChangeSlot,
  onChangePortion,
  onAddToDiary,
  onClose,
}) => {
  useEffect(() => {
    if (!target) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [target, onClose]);

  if (!target) return null;

  const item = target.kind === 'food' ? target.food : target.meal;
  const sourceFood =
    target.kind === 'food'
      ? target.food
      : target.meal.food_id
      ? FOOD_BY_ID[target.meal.food_id]
      : undefined;

  const recipe = getFoodRecipeDetails(item);
  const imgUrl = getFoodImage(item);

  const scaledCalories = Math.round(item.calories * portion);
  const scaledProtein = Math.round(item.protein_g * portion * 10) / 10;
  const scaledCarbs = Math.round((item.carbs_g ?? 0) * portion * 10) / 10;
  const scaledFat = Math.round((item.fat_g ?? 0) * portion * 10) / 10;

  const proteinKcal = scaledProtein * 4;
  const carbsKcal = scaledCarbs * 4;
  const fatKcal = scaledFat * 9;
  const totalMacroKcal = Math.max(1, proteinKcal + carbsKcal + fatKcal);

  const proteinPct = Math.round((proteinKcal / totalMacroKcal) * 100);
  const carbsPct = Math.round((carbsKcal / totalMacroKcal) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  const categoryKey = sourceFood?.category ?? ('category' in item ? item.category : item.image_query);
  const categoryLabel =
    FOOD_CATEGORIES.find(c => c.key === categoryKey)?.label ??
    MEAL_CATEGORIES.find(c => c.key === selectedSlot)?.label ??
    'Curated Dish';

  const servingLabel =
    'serving_label' in item ? item.serving_label : item.serving_size ?? '1 serving';

  const scaledGrams = sourceFood
    ? Math.round(sourceFood.serving_grams * portion)
    : null;

  const dietaryNotes: string[] = [];
  if (sourceFood) {
    if (sourceFood.vegan) dietaryNotes.push('Vegan');
    else if (sourceFood.vegetarian) dietaryNotes.push('Vegetarian');
    else dietaryNotes.push('Non-Vegetarian');

    const allergens: string[] = [];
    if (sourceFood.contains_dairy) allergens.push('Dairy');
    if (sourceFood.contains_gluten) allergens.push('Gluten');
    if (sourceFood.contains_nuts) allergens.push('Nuts');
    dietaryNotes.push(allergens.length > 0 ? `Contains ${allergens.join(', ')}` : 'Allergen-light');
  }

  const slotLabel = MEAL_CATEGORIES.find(s => s.key === selectedSlot)?.label ?? selectedSlot;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fuel-meal-modal-title"
      className="fixed inset-0 z-50 flex flex-col bg-[#09090B] text-[#FAF8F5] animate-enter lg:grid lg:grid-cols-12"
    >
      {/* Hero Photography Column / Top Banner */}
      <div className="relative h-[38vh] min-h-[250px] w-full shrink-0 overflow-hidden bg-[#121318] sm:h-[42vh] lg:col-span-6 lg:h-full">
        <MediaFrame
          key={imgUrl}
          src={imgUrl}
          alt={item.name}
          className="h-full w-full"
          imgClassName="object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/35 to-black/45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-transparent via-transparent to-[#09090B]/90 lg:block"
        />

        {/* Top Navigation Controls inside Hero */}
        <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between p-4 sm:p-6">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#09090B]/70 px-4 text-xs font-semibold text-[#FAF8F5] backdrop-blur-md transition hover:bg-[#09090B]"
          >
            <ArrowLeft className="h-4 w-4 text-[#F43F8E]" />
            <span>Back to Fuel</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close meal details"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#09090B]/70 text-[#FAF8F5] backdrop-blur-md transition hover:bg-[#09090B] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Editorial Display Title Overlay */}
        <div className="absolute inset-x-0 bottom-0 z-10 p-5 sm:p-8 lg:p-12">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#F43F8E]">
            <span>{categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[#FAF8F5]">
              <Clock className="h-3.5 w-3.5 text-[#F43F8E]" />
              {recipe.prepTimeMin} min prep
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#D1D5DB]">
              {servingLabel}
              {scaledGrams ? ` (${scaledGrams}g)` : ''}
            </span>
          </div>

          <h2
            id="fuel-meal-modal-title"
            className="mt-2 max-w-xl text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl"
          >
            {item.name}
          </h2>
        </div>
      </div>

      {/* Right / Bottom Scrollable Editorial Dossier + Fixed Bottom Action */}
      <div className="flex min-h-0 flex-1 flex-col bg-[#09090B] lg:col-span-6 lg:h-full">
        {/* Desktop top close bar */}
        <div className="hidden items-center justify-between border-b border-white/[0.08] px-10 py-5 lg:flex">
          <div className="flex items-center gap-2 text-xs font-medium text-[#9CA3AF]">
            <span>Culinary Nutrition Dossier</span>
            {dietaryNotes.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#D1D5DB]">{dietaryNotes.join(' · ')}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close meal details"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/10 bg-[#121318] text-[#FAF8F5] transition hover:border-white/25 hover:bg-[#1A1B22]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-7 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-8">
          {/* Dish Story & Mobile Dietary Notes */}
          <div className="space-y-2.5">
            {dietaryNotes.length > 0 && (
              <p className="text-xs font-medium text-[#9CA3AF] lg:hidden">
                {dietaryNotes.join(' · ')}
              </p>
            )}
            <p className="max-w-2xl text-[15px] leading-relaxed text-[#D1D5DB]">
              {item.description}
            </p>
          </div>

          {/* Detailed Macros Showcase */}
          <section aria-label="Detailed Macronutrients" className="space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="text-xs font-bold tracking-wider text-[#9CA3AF] uppercase">
                Nutritional Breakdown · {portion}x Serving
              </h3>
              <span className="font-mono-tabular text-xs font-semibold text-[#34D399]">
                {proteinPct}% kcal from protein
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/[0.08] bg-[#121318] p-4">
                <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                  <Flame className="h-3.5 w-3.5 text-[#F43F8E]" />
                  <span>Calories</span>
                </div>
                <div className="font-mono-tabular mt-2 text-2xl font-extrabold text-[#FAF8F5]">
                  {scaledCalories}
                </div>
                <div className="text-[11px] text-[#6B7280]">kcal energy</div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#121318] p-4">
                <div className="text-xs font-medium text-[#34D399]">Protein</div>
                <div className="font-mono-tabular mt-2 text-2xl font-extrabold text-[#FAF8F5]">
                  {formatWeight(scaledProtein, unitSystem)}
                </div>
                <div className="font-mono-tabular text-[11px] text-[#9CA3AF]">
                  {proteinPct}% energy share
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#121318] p-4">
                <div className="text-xs font-medium text-[#F59E0B]">Carbohydrates</div>
                <div className="font-mono-tabular mt-2 text-2xl font-extrabold text-[#FAF8F5]">
                  {formatWeight(scaledCarbs, unitSystem)}
                </div>
                <div className="font-mono-tabular text-[11px] text-[#9CA3AF]">
                  {carbsPct}% energy share
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#121318] p-4">
                <div className="text-xs font-medium text-[#60A5FA]">Healthy Fats</div>
                <div className="font-mono-tabular mt-2 text-2xl font-extrabold text-[#FAF8F5]">
                  {formatWeight(scaledFat, unitSystem)}
                </div>
                <div className="font-mono-tabular text-[11px] text-[#9CA3AF]">
                  {fatPct}% energy share
                </div>
              </div>
            </div>

            {/* Proportional Energy Split Bar */}
            <div className="space-y-1.5">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  style={{ width: `${proteinPct}%` }}
                  className="bg-[#34D399] transition-all duration-300"
                />
                <div
                  style={{ width: `${carbsPct}%` }}
                  className="bg-[#F59E0B] transition-all duration-300"
                />
                <div
                  style={{ width: `${fatPct}%` }}
                  className="bg-[#60A5FA] transition-all duration-300"
                />
              </div>
            </div>
          </section>

          {/* Diary Slot & Portion Multiplier Controls */}
          <section className="space-y-4 border-t border-white/[0.08] pt-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#9CA3AF]">
                  Assign Meal Slot
                </span>
                <div className="flex flex-wrap gap-2">
                  {MEAL_CATEGORIES.map(slot => (
                    <button
                      key={slot.key}
                      type="button"
                      onClick={() => onChangeSlot(slot.key)}
                      className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition ${
                        selectedSlot === slot.key
                          ? 'bg-[#E11D74] text-white'
                          : 'border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#9CA3AF]">
                  Portion Size
                </span>
                <div className="flex items-center gap-1.5">
                  {PORTION_OPTIONS.map(qty => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => onChangePortion(qty)}
                      className={`min-h-[42px] min-w-[48px] rounded-xl px-3 font-mono-tabular text-xs font-bold whitespace-nowrap transition ${
                        portion === qty
                          ? 'bg-[#FAF8F5] text-[#09090B]'
                          : 'border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {qty}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Ingredients & Preparation Steps */}
          <section className="grid gap-8 border-t border-white/[0.08] pt-6 sm:grid-cols-2">
            <div>
              <h3 className="text-xs font-bold tracking-wider text-[#F43F8E] uppercase">
                Ingredients
              </h3>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#D1D5DB]">
                {recipe.ingredients.map((ing, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#F43F8E]" aria-hidden="true" />
                    <span>{ing}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold tracking-wider text-[#F43F8E] uppercase">
                Preparation Steps
              </h3>
              <ol className="mt-3 space-y-3 text-sm leading-relaxed text-[#9CA3AF]">
                {recipe.instructions.map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono-tabular shrink-0 text-xs font-bold text-[#FAF8F5] pt-0.5">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>

        {/* Sticky Thumb-Zone Primary Action Footer */}
        <div className="shrink-0 border-t border-white/[0.08] bg-[#09090B]/95 px-5 py-4 backdrop-blur-md sm:px-8 lg:px-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="font-mono-tabular hidden text-xs text-[#9CA3AF] sm:block">
              Logging to <span className="font-sans font-semibold text-[#FAF8F5]">{slotLabel}</span> ·{' '}
              <span className="text-white">{scaledCalories} kcal</span> ·{' '}
              <span className="text-[#34D399]">{formatWeight(scaledProtein, unitSystem)} P</span>
            </div>

            <button
              type="button"
              onClick={onAddToDiary}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-7 py-3 text-sm font-bold text-white shadow-lg shadow-[#E11D74]/25 transition hover:brightness-110 active:scale-[0.99] sm:w-auto"
            >
              <Check className="h-4 w-4" />
              <span>Add to Today&apos;s Diary</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
