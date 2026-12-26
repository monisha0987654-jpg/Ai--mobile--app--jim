import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Check, Clock, Flame, X } from 'lucide-react';
import {
  FOOD_BY_ID,
  FOOD_CATEGORIES,
  type Food,
  type MealSlot,
} from '@/lib/food-catalog';
import { getFoodImage, getFoodRecipeDetails } from '@/lib/fuel-recipes';
import {
  clampPortionScale,
  formatWeight,
  getMealNutritionSource,
  MEAL_CATEGORIES,
  type UnitSystem,
} from '@/lib/nutrition-data';
import type { Meal } from '@/types/database';
import { MediaFrame } from '@/components/MediaFrame';
import { DepthCard } from '@/components/Phoenix3D';
import {
  AnimatedCollapse,
  AnimatedNumber,
  GPUProgressBar,
  TactileButton,
} from '@/components/MotionPrimitives';
import { useMotionPreferences } from '@/lib/motion';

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
  /** Returns false if logging was intercepted (e.g. free-tier limit), otherwise logs immediately. */
  onAddToDiary: () => boolean | void;
  onClose: () => void;
}

const PORTION_OPTIONS = [0.5, 1, 1.5, 2, 2.5] as const;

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
  const { canAnimate } = useMotionPreferences();
  const [closing, setClosing] = useState(false);
  const [logConfirmed, setLogConfirmed] = useState(false);
  const [prepSectionOpen, setPrepSectionOpen] = useState(true);
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [portionFlash, setPortionFlash] = useState(false);
  const [photoDepth, setPhotoDepth] = useState<{ x: number; y: number; pressed: boolean }>({
    x: 0.5,
    y: 0.4,
    pressed: false,
  });

  const closeTimerRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);
  const portionTimerRef = useRef<number | null>(null);
  const prevPortionRef = useRef<number>(portion);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      if (confirmTimerRef.current !== null) window.clearTimeout(confirmTimerRef.current);
      if (portionTimerRef.current !== null) window.clearTimeout(portionTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (target) {
      setClosing(false);
      setLogConfirmed(false);
      setPrepSectionOpen(true);
      setCheckedSteps([]);
      setPortionFlash(false);
      setPhotoDepth({ x: 0.5, y: 0.4, pressed: false });
      prevPortionRef.current = portion;
    }
  }, [target]);

  useEffect(() => {
    if (!target) return;
    if (prevPortionRef.current !== portion) {
      prevPortionRef.current = portion;
      if (canAnimate) {
        setPortionFlash(true);
        if (portionTimerRef.current !== null) window.clearTimeout(portionTimerRef.current);
        portionTimerRef.current = window.setTimeout(() => setPortionFlash(false), 440);
      }
    }
  }, [portion, target, canAnimate]);

  const requestClose = useCallback(() => {
    if (!canAnimate) {
      onClose();
      return;
    }
    if (closing) return;
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setClosing(false);
      onClose();
    }, 185);
  }, [canAnimate, closing, onClose]);

  const handleConfirmAddToDiary = useCallback(() => {
    if (logConfirmed || closing) return;
    const outcome = onAddToDiary();
    if (outcome === false) return;

    if (!canAnimate) {
      onClose();
      return;
    }

    setLogConfirmed(true);
    confirmTimerRef.current = window.setTimeout(() => {
      setClosing(true);
      closeTimerRef.current = window.setTimeout(() => {
        setLogConfirmed(false);
        setClosing(false);
        onClose();
      }, 160);
    }, 340);
  }, [logConfirmed, closing, onAddToDiary, canAnimate, onClose]);

  useEffect(() => {
    if (!target) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [target, requestClose]);

  if (!target) return null;

  const item = target.kind === 'food' ? target.food : target.meal;
  const sourceFood =
    target.kind === 'food'
      ? target.food
      : target.meal.food_id
      ? FOOD_BY_ID[target.meal.food_id]
      : undefined;

  const recipe = getFoodRecipeDetails(item, portion);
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
  const activePortionIdx = PORTION_OPTIONS.findIndex(q => q === portion);
  const nutritionSource =
    target.kind === 'meal' ? getMealNutritionSource(target.meal) : 'verified_catalog';
  const sourceBadge =
    nutritionSource === 'ai_photo_estimate'
      ? {
          label: 'AI Photo Estimate (±15–20%)',
          cls: 'border-[#FBBF24]/40 bg-[#FBBF24]/12 text-[#FDE68A]',
        }
      : nutritionSource === 'manual_entry'
      ? {
          label: 'Manual Entry (Unverified)',
          cls: 'border-white/20 bg-white/[0.06] text-[#D1D5DB]',
        }
      : {
          label: 'Verified Catalog Recipe',
          cls: 'border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]',
        };

  const updateHeroPhotoPointer = (clientX: number, clientY: number, el: HTMLElement, pressed: boolean) => {
    if (!canAnimate) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    setPhotoDepth({ x, y, pressed });
  };

  const photoShiftX = (photoDepth.x - 0.5) * -10;
  const photoShiftY = (photoDepth.y - 0.5) * -8;
  const photoScale = photoDepth.pressed ? 0.992 : 1.035;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fuel-meal-modal-title"
      className={`${
        closing ? 'motion-modal-panel-exit' : 'motion-modal-panel'
      } fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#07080B] text-[#FAF8F5] lg:grid lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)]`}
    >
      {/* Hero Photography Column / Top Banner with Depth & Subtle Studio Lighting */}
      <div
        onPointerDown={e =>
          updateHeroPhotoPointer(e.clientX, e.clientY, e.currentTarget, true)
        }
        onPointerMove={e => {
          if (photoDepth.pressed || e.pointerType === 'mouse') {
            updateHeroPhotoPointer(e.clientX, e.clientY, e.currentTarget, photoDepth.pressed);
          }
        }}
        onPointerUp={() => setPhotoDepth({ x: 0.5, y: 0.4, pressed: false })}
        onPointerCancel={() => setPhotoDepth({ x: 0.5, y: 0.4, pressed: false })}
        onMouseLeave={() => setPhotoDepth({ x: 0.5, y: 0.4, pressed: false })}
        className="relative h-[38vh] min-h-[250px] w-full shrink-0 overflow-hidden bg-[#0D0F14] touch-pan-y sm:h-[42vh] lg:col-span-6 lg:h-full lg:min-h-0"
      >
        <div
          className="meal-photo-depth h-full w-full"
          style={
            canAnimate
              ? {
                  transform: `translate3d(${photoShiftX.toFixed(1)}px, ${photoShiftY.toFixed(1)}px, 0) scale(${photoScale})`,
                }
              : undefined
          }
        >
          <MediaFrame
            key={imgUrl}
            src={imgUrl}
            alt={item.name}
            className="h-full w-full"
            imgClassName="object-cover motion-hero-media-reveal"
          />
        </div>

        {/* Rich obsidian studio depth vignette & pointer-responsive plate catchlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            background: `radial-gradient(420px circle at ${(photoDepth.x * 100).toFixed(1)}% ${(photoDepth.y * 100).toFixed(1)}%, rgba(234, 215, 183, 0.14), rgba(16, 185, 129, 0.06) 45%, transparent 72%)`,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07080B] via-[#07080B]/35 to-black/45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-transparent via-transparent to-[#07080B]/92 lg:block"
        />

        {/* Emerald confirmation light sweep on meal add */}
        {logConfirmed && canAnimate && (
          <div
            aria-hidden="true"
            className="motion-meal-log-sweep pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 bg-gradient-to-r from-transparent via-[#34D399]/32 to-transparent"
          />
        )}

        {/* Top Navigation Controls inside Hero */}
        <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between p-4 sm:p-6">
          <TactileButton
            glow="subtle"
            onClick={requestClose}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#07080B]/75 px-4 text-xs font-semibold text-[#FAF8F5] backdrop-blur-md hover:bg-[#07080B]"
          >
            <ArrowLeft className="h-4 w-4 text-[#D6B98C]" />
            <span>Back to Fuel</span>
          </TactileButton>

          <TactileButton
            glow="subtle"
            onClick={requestClose}
            aria-label="Close meal details"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#07080B]/75 text-[#FAF8F5] backdrop-blur-md hover:bg-[#07080B] lg:hidden"
          >
            <X className="h-5 w-5" />
          </TactileButton>
        </div>

        {/* Editorial Display Title Overlay */}
        <div
          style={{ '--stagger': 0 } as React.CSSProperties}
          className="motion-detail-enter absolute inset-x-0 bottom-0 z-10 p-5 sm:p-8 lg:p-12"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#EAD7B7]">
            <span>{categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[#FAF8F5]">
              <Clock className="h-3.5 w-3.5 text-[#D6B98C]" />
              {recipe.prepTimeMin} min prep
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#D1D5DB]">
              {servingLabel}
              {scaledGrams !== null && (
                <>
                  {' '}
                  (
                  <AnimatedNumber value={scaledGrams} durationMs={300} format={v => `${v}g`} />
                  )
                </>
              )}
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
      <div className="flex min-h-0 flex-1 flex-col bg-[#07080B] lg:col-span-6 lg:h-full">
        {/* Desktop top close bar */}
        <div className="hidden shrink-0 items-center justify-between border-b border-white/[0.08] px-10 py-5 lg:flex">
          <div className="flex items-center gap-2 text-xs font-medium text-[#9CA3AF]">
            <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${sourceBadge.cls}`}>
              {sourceBadge.label}
            </span>
            {dietaryNotes.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#D1D5DB]">{dietaryNotes.join(' · ')}</span>
              </>
            )}
          </div>
          <TactileButton
            glow="subtle"
            onClick={requestClose}
            aria-label="Close meal details"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/10 bg-[#0D0F14] text-[#FAF8F5] hover:border-[#D6B98C]/40 hover:bg-[#13161E]"
          >
            <X className="h-5 w-5" />
          </TactileButton>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-7 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-8">
          {/* Dish Story & Mobile Dietary Notes */}
          <div
            style={{ '--stagger': 1 } as React.CSSProperties}
            className="motion-detail-enter space-y-2.5"
          >
            <div className="flex flex-wrap items-center gap-2 lg:hidden">
              <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${sourceBadge.cls}`}>
                {sourceBadge.label}
              </span>
              {dietaryNotes.length > 0 && (
                <p className="text-xs font-medium text-[#9CA3AF]">
                  {dietaryNotes.join(' · ')}
                </p>
              )}
            </div>
            <p className="max-w-2xl text-[15px] leading-relaxed text-[#D1D5DB]">
              {item.description}
            </p>
          </div>

          {/* Detailed Macros Showcase */}
          <section
            aria-label="Detailed Macronutrients"
            style={{ '--stagger': 2 } as React.CSSProperties}
            className="motion-detail-enter space-y-4"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-xs font-bold tracking-wider text-[#9CA3AF] uppercase">
                Nutritional Breakdown ·{' '}
                <span key={portion} className={canAnimate ? 'motion-portion-tick text-[#FAF8F5]' : 'text-[#FAF8F5]'}>
                  {portion}x
                </span>{' '}
                Serving
              </h3>
              <span className="font-mono-tabular text-xs font-semibold text-[#34D399]">
                <AnimatedNumber value={proteinPct} durationMs={320} format={v => `${v}%`} /> kcal from protein
              </span>
            </div>

            <div
              className={`phoenix-perspective grid grid-cols-2 gap-3 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:grid-cols-4 ${
                portionFlash && canAnimate ? 'scale-[1.012]' : 'scale-100'
              }`}
            >
              <DepthCard
                intensity={3.6}
                lightSweep={false}
                style={{ '--stagger': 0 } as React.CSSProperties}
                className={`motion-card-enter rounded-2xl p-4 transition-colors duration-300 ${
                  portionFlash ? 'border-[#D6B98C]/50' : ''
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                  <Flame className="h-3.5 w-3.5 text-[#D6B98C]" />
                  <span>Calories</span>
                </div>
                <div className="font-mono-tabular mt-2 text-2xl font-extrabold text-[#FAF8F5]">
                  <AnimatedNumber value={scaledCalories} durationMs={340} />
                </div>
                <div className="text-[11px] text-[#6B7280]">kcal energy</div>
              </DepthCard>

              <DepthCard
                intensity={3.6}
                lightSweep={false}
                style={{ '--stagger': 1 } as React.CSSProperties}
                className={`motion-card-enter rounded-2xl p-4 transition-colors duration-300 ${
                  portionFlash ? 'border-[#34D399]/75' : 'border-[#34D399]/35'
                }`}
              >
                <div className="text-xs font-medium text-[#34D399]">Protein</div>
                <div className="font-mono-tabular mt-2 text-2xl font-extrabold text-[#FAF8F5]">
                  <AnimatedNumber
                    value={scaledProtein}
                    decimals={1}
                    durationMs={340}
                    format={v => formatWeight(v, unitSystem)}
                  />
                </div>
                <div className="font-mono-tabular text-[11px] text-[#9CA3AF]">
                  <AnimatedNumber value={proteinPct} durationMs={320} format={v => `${v}%`} /> energy share
                </div>
              </DepthCard>

              <DepthCard
                intensity={3.6}
                lightSweep={false}
                style={{ '--stagger': 2 } as React.CSSProperties}
                className={`motion-card-enter rounded-2xl p-4 transition-colors duration-300 ${
                  portionFlash ? 'border-[#D6B98C]/45' : ''
                }`}
              >
                <div className="text-xs font-medium text-[#D6B98C]">Carbohydrates</div>
                <div className="font-mono-tabular mt-2 text-2xl font-extrabold text-[#FAF8F5]">
                  <AnimatedNumber
                    value={scaledCarbs}
                    decimals={1}
                    durationMs={340}
                    format={v => formatWeight(v, unitSystem)}
                  />
                </div>
                <div className="font-mono-tabular text-[11px] text-[#9CA3AF]">
                  <AnimatedNumber value={carbsPct} durationMs={320} format={v => `${v}%`} /> energy share
                </div>
              </DepthCard>

              <DepthCard
                intensity={3.6}
                lightSweep={false}
                style={{ '--stagger': 3 } as React.CSSProperties}
                className={`motion-card-enter rounded-2xl p-4 transition-colors duration-300 ${
                  portionFlash ? 'border-white/25' : ''
                }`}
              >
                <div className="text-xs font-medium text-[#94A3B8]">Healthy Fats</div>
                <div className="font-mono-tabular mt-2 text-2xl font-extrabold text-[#FAF8F5]">
                  <AnimatedNumber
                    value={scaledFat}
                    decimals={1}
                    durationMs={340}
                    format={v => formatWeight(v, unitSystem)}
                  />
                </div>
                <div className="font-mono-tabular text-[11px] text-[#9CA3AF]">
                  <AnimatedNumber value={fatPct} durationMs={320} format={v => `${v}%`} /> energy share
                </div>
              </DepthCard>
            </div>

            {/* Proportional Energy Split Bar */}
            <div className="space-y-1.5">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  style={{ width: `${proteinPct}%` }}
                  className="bg-[#34D399] transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)]"
                />
                <div
                  style={{ width: `${carbsPct}%` }}
                  className="bg-[#D6B98C] transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)]"
                />
                <div
                  style={{ width: `${fatPct}%` }}
                  className="bg-[#94A3B8] transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)]"
                />
              </div>
            </div>
          </section>

          {/* Diary Slot & Portion Multiplier Controls with Smooth Sliding Portion Pill */}
          <section
            style={{ '--stagger': 3 } as React.CSSProperties}
            className="motion-detail-enter space-y-4 border-t border-white/[0.08] pt-6"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#9CA3AF]">
                  Assign Meal Slot
                </span>
                <div className="flex flex-wrap gap-2">
                  {MEAL_CATEGORIES.map(slot => (
                    <TactileButton
                      key={slot.key}
                      glow={selectedSlot === slot.key ? 'subtle' : 'none'}
                      onClick={() => onChangeSlot(slot.key)}
                      className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap ${
                        selectedSlot === slot.key
                          ? 'bg-[#D6B98C] text-[#07080B]'
                          : 'border border-white/10 bg-[#0D0F14] text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {slot.label}
                    </TactileButton>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-xs font-semibold text-[#9CA3AF]">
                    Portion Size (0.5x–2.5x)
                  </span>
                  <div className="flex items-center gap-1">
                    <TactileButton
                      glow="none"
                      onClick={() => onChangePortion(clampPortionScale(portion - 0.25))}
                      aria-label="Decrease portion by 0.25x"
                      className="min-h-[28px] rounded-lg border border-white/10 bg-[#0D0F14] px-2 font-mono-tabular text-[11px] font-semibold text-[#9CA3AF] hover:text-white"
                    >
                      -0.25×
                    </TactileButton>
                    <TactileButton
                      glow="none"
                      onClick={() => onChangePortion(clampPortionScale(portion + 0.25))}
                      aria-label="Increase portion by 0.25x"
                      className="min-h-[28px] rounded-lg border border-white/10 bg-[#0D0F14] px-2 font-mono-tabular text-[11px] font-semibold text-[#9CA3AF] hover:text-white"
                    >
                      +0.25×
                    </TactileButton>
                  </div>
                </div>
                <div className="relative inline-grid grid-cols-5 rounded-xl border border-white/10 bg-[#0D0F14] p-1">
                  {activePortionIdx >= 0 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/5)] rounded-lg bg-[#FAF8F5] shadow-[0_4px_14px_rgba(255,255,255,0.2)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                      style={{
                        transform: `translate3d(${activePortionIdx * 100}%, 0, 0)`,
                      }}
                    />
                  )}
                  {PORTION_OPTIONS.map(qty => (
                    <TactileButton
                      key={qty}
                      glow="none"
                      onClick={() => onChangePortion(qty)}
                      className={`relative z-10 min-h-[40px] min-w-[44px] rounded-lg px-2.5 font-mono-tabular text-xs font-bold whitespace-nowrap transition-colors duration-200 ${
                        portion === qty
                          ? 'text-[#07080B]'
                          : 'text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {qty}x
                    </TactileButton>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Ingredients & Preparation Steps with Staggered Reveal */}
          <section
            style={{ '--stagger': 4 } as React.CSSProperties}
            className="motion-detail-enter space-y-4 border-t border-white/[0.08] pt-6"
            data-testid="fuel-prep-section"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold tracking-wider text-[#D6B98C] uppercase">
                  Ingredients &amp; Meal Preparation
                </h3>
                <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                  {recipe.ingredients.length} ingredients · {recipe.instructions.length} guided steps
                </p>
              </div>
              <TactileButton
                glow="subtle"
                onClick={() => setPrepSectionOpen(prev => !prev)}
                aria-expanded={prepSectionOpen}
                className="min-h-[34px] rounded-lg border border-white/10 bg-[#0D0F14] px-3 text-[11px] font-semibold text-[#D6B98C] hover:border-[#34D399]/50"
              >
                {prepSectionOpen ? 'Hide Prep Guide' : 'Reveal Prep Guide'}
              </TactileButton>
            </div>

            <AnimatedCollapse open={prepSectionOpen} unmountAfterClose={false}>
              <div key={`${item.name}-prep`} className="space-y-4 pt-1">
                {recipe.instructions.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-white/[0.06] bg-[#0D0F14]/65 px-3.5 py-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#9CA3AF]">Prep Progress</span>
                      <span className="font-mono-tabular font-bold text-[#34D399]">
                        {checkedSteps.length}/{recipe.instructions.length} steps
                      </span>
                    </div>
                    <GPUProgressBar
                      pct={Math.round((checkedSteps.length / Math.max(1, recipe.instructions.length)) * 100)}
                      heightClass="h-1.5"
                    />
                  </div>
                )}

                <div className="grid gap-8 sm:grid-cols-2">
                  <div>
                    <h4 className="text-xs font-bold tracking-wider text-[#34D399] uppercase">
                      Ingredients
                    </h4>
                    <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#D1D5DB]">
                      {recipe.ingredients.map((ing, i) => (
                        <li
                          key={i}
                          style={{ '--stagger': Math.min(i, 6) } as React.CSSProperties}
                          className="motion-card-enter flex items-start gap-2.5 rounded-xl border border-white/[0.05] bg-[#0D0F14]/70 px-3 py-2"
                        >
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]" aria-hidden="true" />
                          <span>{ing}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold tracking-wider text-[#D6B98C] uppercase">
                      Preparation Steps
                    </h4>
                    <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#9CA3AF]">
                      {recipe.instructions.map((step, i) => {
                        const done = checkedSteps.includes(i);
                        return (
                          <li
                            key={i}
                            style={{ '--stagger': Math.min(i + 1, 7) } as React.CSSProperties}
                            className="motion-card-enter"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setCheckedSteps(prev =>
                                  prev.includes(i) ? prev.filter(s => s !== i) : [...prev, i],
                                )
                              }
                              className={`motion-btn-tactile flex w-full gap-3 rounded-xl border p-3 text-left transition ${
                                done
                                  ? 'border-[#34D399]/40 bg-[#34D399]/10 text-[#D1FAE5]'
                                  : 'border-white/[0.06] bg-[#0D0F14]/70 hover:border-[#D6B98C]/40'
                              }`}
                            >
                              <span
                                className={`font-mono-tabular shrink-0 pt-0.5 text-xs font-bold ${
                                  done ? 'text-[#34D399]' : 'text-[#FAF8F5]'
                                }`}
                              >
                                {done ? '✓' : String(i + 1).padStart(2, '0')}
                              </span>
                              <span className={done ? 'line-through opacity-80' : ''}>{step}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </div>
              </div>
            </AnimatedCollapse>
          </section>
        </div>

        {/* Sticky Thumb-Zone Primary Action Footer with Refined Emerald Confirmation */}
        <div
          className={`shrink-0 border-t px-5 py-4 backdrop-blur-md transition-colors duration-300 sm:px-8 lg:px-10 ${
            logConfirmed
              ? 'border-[#34D399]/45 bg-[#091511]/95'
              : 'border-white/[0.08] bg-[#07080B]/95'
          }`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="font-mono-tabular hidden text-xs text-[#9CA3AF] sm:block">
              Logging to <span className="font-sans font-semibold text-[#FAF8F5]">{slotLabel}</span> ·{' '}
              <span className="text-white">
                <AnimatedNumber value={scaledCalories} durationMs={320} format={v => `${v} kcal`} />
              </span>{' '}
              ·{' '}
              <span className="text-[#34D399]">
                <AnimatedNumber
                  value={scaledProtein}
                  decimals={1}
                  durationMs={320}
                  format={v => `${formatWeight(v, unitSystem)} P`}
                />
              </span>
            </div>

            <TactileButton
              glow="emerald"
              onClick={handleConfirmAddToDiary}
              disabled={logConfirmed}
              className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-7 py-3 text-sm font-bold transition-all duration-300 sm:w-auto ${
                logConfirmed
                  ? 'scale-[1.02] bg-[#34D399] text-[#05120D] shadow-[0_0_28px_rgba(52,211,153,0.75)]'
                  : 'bg-gradient-to-r from-[#34D399] to-[#10B981] text-[#07080B] hover:brightness-105'
              }`}
            >
              <Check className={`h-4 w-4 transition-transform duration-300 ${logConfirmed ? 'scale-125' : ''}`} />
              <span>{logConfirmed ? 'Added to Diary' : "Add to Today's Diary"}</span>
            </TactileButton>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }

  return modalContent;
};
