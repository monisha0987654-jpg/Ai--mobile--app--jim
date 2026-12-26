import type { Profile, RecoveryCheckin, WorkoutLog, NutritionLog, Meal } from '@/types/database';
import { computeRecoveryScore, getRecoveryLabel, generateWhyReasons } from '@/lib/workout-utils';
import type { Workout } from '@/types/database';

import type { SafetyScreeningEvaluation } from '@/types/safety';

export interface CoachMemoryEntry {
  id: string;
  memory_type: string;
  memory_key: string;
  memory_value: any;
}

export const SAFETY_KEYWORDS = [
  'pain', 'injury', 'injured', 'hurt', 'tear', 'torn', 'fracture', 'broken',
  'pregnant', 'pregnancy', 'postpartum', 'medical condition', 'heart', 'chest',
  'palpitations', 'dizziness', 'faint', 'syncope', 'shortness of breath', 'blood', 'swelling',
  'doctor', 'hospital', 'surgery', 'surgical', 'medication', 'medicine', 'beta blocker',
  'insulin', 'kidney', 'renal', 'eating disorder', 'anorexia', 'bulimia', 'purging',
  'diagnosed', 'diagnosis', 'chronic', 'sick', 'fever', 'nausea', 'vomiting',
];

export function isSafetyConcern(question: string): boolean {
  const q = question.toLowerCase();
  return SAFETY_KEYWORDS.some(kw => q.includes(kw));
}

export function getSafetyResponse(): string {
  return "I want to be careful here. What you're describing could involve a health concern that's beyond my scope as a fitness coach. I strongly recommend speaking with a qualified healthcare professional — a doctor, physiotherapist, or sports medicine specialist — before continuing training. They can assess your situation properly and guide you safely. Please don't push through pain or symptoms. Your health comes first, always.";
}

export function generateAriaRecommendation(
  profile: Profile | null,
  recovery: RecoveryCheckin | null,
  recentLogs: WorkoutLog[],
  workoutName: string | null,
  memories: CoachMemoryEntry[] = [],
  safetyEvaluation: SafetyScreeningEvaluation | null = null,
): string {
  if (!profile) return "Welcome to your transformation journey. Let's get started with today's mission.";

  if (safetyEvaluation?.blocksUnrestrictedTraining) {
    return `${safetyEvaluation.referralSummary} Gentle breath and light posture awareness only are unlocked until medical clearance is confirmed in your Safety Screen.`;
  }

  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const name = profile.name?.split(' ')[0] ?? 'there';

  const parts: string[] = [`${greeting}, ${name}.`];

  if (recovery) {
    const score = recovery.recovery_score || computeRecoveryScore(recovery);
    const { label } = getRecoveryLabel(score);

    if (score >= 75) {
      parts.push(`Your recovery is ${label.toLowerCase()} — you're primed for a strong session. Today's workout is calibrated for high performance.`);
    } else if (score >= 50) {
      parts.push(`Your recovery is ${label.toLowerCase()}. I've adjusted today's intensity slightly to match your current state while keeping you on track.`);
    } else {
      parts.push(`Your recovery score indicates your body needs more rest. I've selected a lower-intensity session to keep your streak alive without overtaxing your system.`);
    }
  } else {
    parts.push("Complete a recovery check-in to help me fine-tune your training intensity.");
  }

  if (recentLogs.length >= 2) {
    const lastLog = recentLogs[0];
    const daysAgo = Math.floor((Date.now() - new Date(lastLog.completed_at).getTime()) / 86400000);
    if (daysAgo <= 1) {
      parts.push(`Great work on "${lastLog.workout_name}" recently — let's build on that momentum.`);
    } else if (daysAgo >= 3) {
      parts.push(`It's been ${daysAgo} days since your last workout. Today is a great day to get back into the flow.`);
    }
  }

  // Use memories for personalized touch
  const lastFeedback = memories.find(m => m.memory_key === 'last_workout_feedback')?.memory_value;
  if (lastFeedback === 'very_hard') {
    parts.push("I remember your last session felt very hard — I've dialed things back for today.");
  } else if (lastFeedback === 'easy') {
    parts.push("Your last workout felt easy, so I've stepped up the challenge.");
  }

  if (profile.goal === 'fat_loss') {
    parts.push("Your nutrition plan supports fat loss — focus on hitting your protein target to preserve muscle while burning fat.");
  } else if (profile.goal === 'muscle_gain') {
    parts.push("For muscle gain, make sure you're in a calorie surplus and getting enough protein to fuel growth.");
  }

  return parts.join(' ');
}

export function generateWhyExplanation(
  profile: Profile | null,
  recovery: RecoveryCheckin | null,
  workout: { name: string; type: string; difficulty: string; duration_min: number } | null,
  recentLogs: WorkoutLog[] = []
): string[] {
  if (!profile || !workout) return ["Today's workout was selected to match your profile and current recovery state."];
  const w: Workout = {
    id: '',
    name: workout.name,
    type: workout.type,
    description: null,
    duration_min: workout.duration_min,
    difficulty: workout.difficulty,
    equipment: [],
    location: profile.training_location,
    goal_category: profile.goal,
    exercises: [],
    is_rescue: false,
    rescue_duration_min: null,
    created_at: '',
  };
  return generateWhyReasons(profile, recovery, w, recentLogs);
}

function getMemoryContext(memories: CoachMemoryEntry[]): string[] {
  const ctx: string[] = [];
  const prefDuration = memories.find(m => m.memory_key === 'preferred_duration')?.memory_value;
  if (prefDuration) ctx.push(`You've previously preferred ${prefDuration}-minute sessions.`);
  const disliked = memories.find(m => m.memory_key === 'disliked_exercises')?.memory_value;
  if (disliked && Array.isArray(disliked) && disliked.length > 0) {
    ctx.push(`You've mentioned disliking: ${disliked.join(', ')}. I avoid those when possible.`);
  }
  const prefStyle = memories.find(m => m.memory_key === 'preferred_training_style')?.memory_value;
  if (prefStyle) ctx.push(`Your preferred training style is ${prefStyle}.`);
  return ctx;
}

export function generateChatResponse(
  question: string,
  profile: Profile | null,
  recovery: RecoveryCheckin | null,
  recentLogs: WorkoutLog[],
  nutritionLog: NutritionLog | null = null,
  memories: CoachMemoryEntry[] = [],
  safetyEvaluation: SafetyScreeningEvaluation | null = null,
  allergies: string[] = [],
): string {
  // Safety check first
  if (isSafetyConcern(question)) {
    return getSafetyResponse();
  }

  if (safetyEvaluation?.blocksUnrestrictedTraining) {
    return `Important clinical note: ${safetyEvaluation.referralSummary} While unrestricted exercise and weight-loss deficits remain paused for safety, ask a licensed physician or physiotherapist what daily movements are cleared for you.`;
  }

  const name = profile?.name?.split(' ')[0] ?? 'there';
  const q = question.toLowerCase();
  const memCtx = getMemoryContext(memories);

  if (q.includes('workout change') || q.includes('plan change') || q.includes('why did')) {
    if (recovery) {
      const score = recovery.recovery_score || computeRecoveryScore(recovery);
      return `I adapted today's plan based on your recovery score of ${score}%. ${score < 50 ? "Your body signaled it needed rest, so I selected a lighter session." : score < 75 ? "I adjusted the intensity to match your moderate recovery state." : "You're well-recovered, so I kept the intensity high for maximum gains."} ${memCtx.join(' ')} This is what makes TRANSFORM AI different — your plan changes as you change.`;
    }
    return `I adjust your plan daily based on your recovery check-ins, recent workout performance, and progress data. ${memCtx.join(' ')} The more consistently you check in, the better I can calibrate each session.`;
  }

  if (q.includes('eat') || q.includes('food') || q.includes('nutrition') || q.includes('meal')) {
    const pref = profile?.dietary_preference ?? 'balanced';
    const completedMeals = nutritionLog?.meals?.filter((m: Meal) => m.completed).length ?? 0;
    const proteinPct = nutritionLog && nutritionLog.protein_target_g > 0
      ? Math.round((nutritionLog.protein_consumed_g / nutritionLog.protein_target_g) * 100)
      : 0;
    const proteinInfo = nutritionLog
      ? `You've hit ${nutritionLog.protein_consumed_g}g of ${nutritionLog.protein_target_g}g protein (${proteinPct}%) and completed ${completedMeals}/${nutritionLog.meals?.length ?? 0} meals today.`
      : '';
    const allergyNote = allergies.length > 0 ? ` All meal suggestions strictly exclude: ${allergies.join(', ')}.` : '';
    return `Check the Fuel tab for today's ICMR-NIN validated meal plan. ${proteinInfo} Meals match your ${pref} preference.${allergyNote} Focus on hitting your protein and fibre range for your ${profile?.goal?.replace(/_/g, ' ') ?? 'fitness'} goal.`;
  }

  if (q.includes('20 minute') || q.includes('only have') || q.includes('no time') || q.includes('short')) {
    return `No problem! Tap Rescue Mode on the Today screen and select 20 minutes. I'll generate an adapted workout that fits your time constraint while keeping you on track. ${memCtx.join(' ')} Consistency beats perfection — even 20 minutes moves you forward.`;
  }

  if (q.includes('tired') || q.includes('fatigue') || q.includes('low energy')) {
    return `Listen to your body. If you're feeling tired, try Rescue Mode with the "Low Energy" option — I'll give you a gentle mobility session to keep your streak alive without overtaxing yourself. Or take a rest day and do a recovery check-in so I can adjust tomorrow's plan.`;
  }

  if (q.includes('missed') || q.includes('yesterday') || q.includes('skip')) {
    return `Missing a day happens to everyone — what matters is what you do next. I've already adjusted today's plan to account for the missed session. Don't try to make up for it with extra intensity; just get back into your rhythm. One missed day won't undo your progress.`;
  }

  if (q.includes('progress') || q.includes('result') || q.includes('how am i')) {
    const logCount = recentLogs.length;
    return `You've completed ${logCount} workout${logCount !== 1 ? 's' : ''} so far. Check the Progress tab for your full transformation timeline, weight tracking, and consistency metrics. Every workout you log helps me understand what works for you.`;
  }

  if (q.includes('water') || q.includes('hydrat')) {
    const waterConsumed = nutritionLog?.water_consumed_ml ?? 0;
    const waterTarget = nutritionLog?.water_target_ml ?? 3000;
    return `Hydration is crucial for performance and recovery. You're at ${(waterConsumed / 1000).toFixed(1)}L of ${(waterTarget / 1000).toFixed(1)}L today. Aim to sip consistently throughout the day rather than chugging. You can log your water intake in the Fuel tab.`;
  }

  if (q.includes('sleep') || q.includes('rest')) {
    return `Sleep is when your body actually transforms — that's when muscle repair and recovery happen. Based on your profile, you're targeting ${profile?.sleep_duration ?? '7-8'} hours. If you're struggling with sleep, check the Recover tab for relaxation techniques.`;
  }

  if (q.includes('protein')) {
    const consumed = nutritionLog?.protein_consumed_g ?? 0;
    const target = nutritionLog?.protein_target_g ?? 120;
    return `Your protein target is ${target}g and you've consumed ${consumed}g today. For your goal of ${profile?.goal?.replace('_', ' ') ?? 'fitness'}, protein is essential — it repairs muscle after training and keeps you satiated. Try to spread intake across all 4 meals.`;
  }

  if (q.includes('remember') || q.includes('preference') || q.includes('dislike') || q.includes('don\'t like')) {
    if (memCtx.length > 0) {
      return `Here's what I remember about your preferences: ${memCtx.join(' ')} These shape your workout recommendations and meal selections.`;
    }
    return `I'm still learning your preferences, ${name}. As you complete workouts and give feedback, I'll remember things like your preferred workout duration, exercises you dislike, and your training style. The more you use TRANSFORM AI, the more personalized my recommendations become.`;
  }

  return `That's a great question, ${name}. I'm here to help with your training, nutrition, recovery, and overall transformation. Try asking me about your workout plan, what to eat, or how to handle a busy day. ${memCtx.length > 0 ? `I'm also keeping track of what you've told me — ${memCtx.join(' ')}` : 'As you use the app more, I\'ll learn your preferences and give increasingly personalized guidance.'}`;
}

export const QUICK_QUESTIONS = [
  'Why did my workout change?',
  "What should I eat today?",
  'I only have 20 minutes.',
  'I feel tired today.',
  'How is my protein?',
];
