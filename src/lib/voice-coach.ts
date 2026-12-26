import { useCallback, useEffect, useState } from 'react';

export type VoiceCoachLanguage = 'en-IN' | 'kn-IN' | 'ta-IN' | 'te-IN' | 'ml-IN';
export type BreathingCueType = 'inhale' | 'exhale' | 'hold' | 'steady';
export type CountdownStep = 3 | 2 | 1 | 'next';

export interface VoiceCoachLanguageOption {
  code: VoiceCoachLanguage;
  label: string;
  shortLabel: string;
  voiceKeywords: string[];
}

export const VOICE_COACH_LANGUAGES: VoiceCoachLanguageOption[] = [
  { code: 'en-IN', label: 'English (en-IN)', shortLabel: 'EN', voiceKeywords: ['english', 'india'] },
  { code: 'kn-IN', label: 'Kannada (kn-IN)', shortLabel: 'KN', voiceKeywords: ['kannada'] },
  { code: 'ta-IN', label: 'Tamil (ta-IN)', shortLabel: 'TA', voiceKeywords: ['tamil'] },
  { code: 'te-IN', label: 'Telugu (te-IN)', shortLabel: 'TE', voiceKeywords: ['telugu'] },
  { code: 'ml-IN', label: 'Malayalam (ml-IN)', shortLabel: 'ML', voiceKeywords: ['malayalam'] },
];

const ENABLED_STORAGE_KEY = 'transform_voice_coach_enabled';
const LANG_STORAGE_KEY = 'transform_voice_coach_lang';
const SYNC_EVENT_NAME = 'transform-voice-coach-sync';

function isValidVoiceLang(val: string | null): val is VoiceCoachLanguage {
  return val === 'en-IN' || val === 'kn-IN' || val === 'ta-IN' || val === 'te-IN' || val === 'ml-IN';
}

export function getStoredVoiceCoachEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ENABLED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function getStoredVoiceCoachLanguage(): VoiceCoachLanguage {
  if (typeof window === 'undefined') return 'en-IN';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return isValidVoiceLang(saved) ? saved : 'en-IN';
  } catch {
    return 'en-IN';
  }
}

function broadcastVoiceCoachSync(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(SYNC_EVENT_NAME));
  } catch {
    // Ignore event dispatch errors
  }
}

export function setStoredVoiceCoachEnabled(enabled: boolean): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
    broadcastVoiceCoachSync();
  }
}

export function setStoredVoiceCoachLanguage(lang: VoiceCoachLanguage): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
    broadcastVoiceCoachSync();
  }
}

const BREATHING_TRANSLATIONS: Record<VoiceCoachLanguage, Record<BreathingCueType, string>> = {
  'en-IN': {
    inhale: 'Inhale',
    exhale: 'Exhale',
    hold: 'Hold',
    steady: 'Steady breath',
  },
  'kn-IN': {
    inhale: 'ಉಸಿರು ಒಳಗೆ ತೆಗೆದುಕೊಳ್ಳಿ',
    exhale: 'ಉಸಿರು ಹೊರಗೆ ಬಿಡಿ',
    hold: 'ಹಿಡಿದುಕೊಳ್ಳಿ',
    steady: 'ಸಹಜವಾಗಿ ಉಸಿರಾಡಿ',
  },
  'ta-IN': {
    inhale: 'மூச்சை உள்ளே இழுக்கவும்',
    exhale: 'மூச்சை வெளியே விடவும்',
    hold: 'பிடித்துக் கொள்ளுங்கள்',
    steady: 'சீராக மூச்சு விடுங்கள்',
  },
  'te-IN': {
    inhale: 'ఊపిరి లోపలికి తీసుకోండి',
    exhale: 'ఊపిరి బయటకు వదలండి',
    hold: 'పట్టుకోండి',
    steady: 'స్థిరంగా ఊపిరి తీసుకోండి',
  },
  'ml-IN': {
    inhale: 'ശ്വാസം ഉള്ളിലേക്ക് എടുക്കുക',
    exhale: 'ശ്വാസം പുറത്തേക്ക് വിടുക',
    hold: 'പിടിച്ചു നിർത്തുക',
    steady: 'ശാന്തമായി ശ്വസിക്കുക',
  },
};

const COUNTDOWN_TRANSLATIONS: Record<
  VoiceCoachLanguage,
  { 3: string; 2: string; 1: string; next: string; fullSequence: string }
> = {
  'en-IN': {
    3: '3',
    2: '2',
    1: '1',
    next: 'Next',
    fullSequence: '3, 2, 1, Next',
  },
  'kn-IN': {
    3: 'ಮೂರು',
    2: 'ಎರಡು',
    1: 'ಒಂದು',
    next: 'ಮುಂದೆ',
    fullSequence: 'ಮೂರು, ಎರಡು, ಒಂದು, ಮುಂದೆ',
  },
  'ta-IN': {
    3: 'மூன்று',
    2: 'இரண்டு',
    1: 'ஒன்று',
    next: 'அடுத்து',
    fullSequence: 'மூன்று, இரண்டு, ஒன்று, அடுத்து',
  },
  'te-IN': {
    3: 'మూడు',
    2: 'రెండు',
    1: 'ఒకటి',
    next: 'తదుపరి',
    fullSequence: 'మూడు, రెండు, ఒకటి, తదుపరి',
  },
  'ml-IN': {
    3: 'മൂന്ന്',
    2: 'രണ്ട്',
    1: 'ഒന്ന്',
    next: 'അടുത്തത്',
    fullSequence: 'മൂന്ന്, രണ്ട്, ഒന്ന്, അടുത്തത്',
  },
};

const START_TRANSLATIONS: Record<VoiceCoachLanguage, string> = {
  'en-IN': 'Start',
  'kn-IN': 'ಪ್ರಾರಂಭಿಸಿ',
  'ta-IN': 'தொடங்குங்கள்',
  'te-IN': 'ప్రారంభించండి',
  'ml-IN': 'ആരംഭിക്കുക',
};

const EXERCISE_INTRO_PREFIX: Record<VoiceCoachLanguage, string> = {
  'en-IN': 'Exercise',
  'kn-IN': 'ವ್ಯಾಯಾಮ',
  'ta-IN': 'பயிற்சி',
  'te-IN': 'వ్యాయామం',
  'ml-IN': 'വ്യായാമം',
};

const EXERCISE_NAME_TRANSLATIONS: Record<string, Partial<Record<VoiceCoachLanguage, string>>> = {
  'Goblet Squat': {
    'kn-IN': 'ಗಾಬ್ಲೆಟ್ ಸ್ಕ್ವಾಟ್',
    'ta-IN': 'காப்லெட் ஸ்குவாட்',
    'te-IN': 'గాబ్లెట్ స్క్వాట్',
    'ml-IN': 'ഗോബ്ലെറ്റ് സ്ക്വാട്ട്',
  },
  'Barbell Squat': {
    'kn-IN': 'ಬಾರ್ಬೆಲ್ ಸ್ಕ್ವಾಟ್',
    'ta-IN': 'பார்பெல் ஸ்குவாட்',
    'te-IN': 'బార్బెల్ స్క్వాట్',
    'ml-IN': 'ബാർബെൽ സ്ക്വാട്ട്',
  },
  'Bodyweight Squats': {
    'kn-IN': 'ಬಾಡಿವೇಟ್ ಸ್ಕ್ವಾಟ್ಸ್',
    'ta-IN': 'பாடிவெயிட் ஸ்குவாட்ஸ்',
    'te-IN': 'బాడీవెయిట్ స్క్వాట్స్',
    'ml-IN': 'ബോഡിവെയ്റ്റ് സ്ക്വാട്ട്സ്',
  },
  'Bulgarian Split Squats': {
    'kn-IN': 'ಬಲ್ಗೇರಿಯನ್ ಸ್ಪ್ಲಿಟ್ ಸ್ಕ್ವಾಟ್ಸ್',
    'ta-IN': 'பல்கேரியன் ஸ்ப்ளிட் ஸ்குவாட்ஸ்',
    'te-IN': 'బల్గేరియన్ స్ప్లిట్ స్క్వాట్స్',
    'ml-IN': 'ബൾഗേറിയൻ സ്പ്ലിറ്റ് സ്ക്വാട്ട്സ്',
  },
  'Reverse Lunges': {
    'kn-IN': 'ರಿವರ್ಸ್ ಲಂಜಸ್',
    'ta-IN': 'ரிவர்ஸ் லஞ்சஸ்',
    'te-IN': 'రివర్స్ లంజెస్',
    'ml-IN': 'റിവേഴ്സ് ലഞ്ചസ്',
  },
  'Walking Lunges': {
    'kn-IN': 'ವಾಕಿಂಗ್ ಲಂಜಸ್',
    'ta-IN': 'வாக்கிங் லஞ்சஸ்',
    'te-IN': 'వాకింగ్ లంజెస్',
    'ml-IN': 'വാക്കിംഗ് ലഞ്ചസ്',
  },
  'Jump Squats': {
    'kn-IN': 'ಜಂಪ್ ಸ್ಕ್ವಾಟ್ಸ್',
    'ta-IN': 'ஜம்ப் ஸ்குவாட்ஸ்',
    'te-IN': 'జంప్ స్క్వాట్స్',
    'ml-IN': 'ജമ്പ് സ്ക്വാട്ട്സ്',
  },
  'Squat Jumps': {
    'kn-IN': 'ಸ್ಕ್ವಾಟ್ ಜಂಪ್ಸ್',
    'ta-IN': 'ஸ்குவாட் ஜம்ப்ஸ்',
    'te-IN': 'స్క్వాట్ జంప్స్',
    'ml-IN': 'സ്ക്വാട്ട് ജമ്പ്സ്',
  },
  'Romanian Deadlift': {
    'kn-IN': 'ರೊಮೇನಿಯನ್ ಡೆಡ್‌ಲಿಫ್ಟ್',
    'ta-IN': 'ரொமேனியன் டெட்லிஃப்ட்',
    'te-IN': 'రొమేనియన్ డెడ్‌లిఫ్ట్',
    'ml-IN': 'റൊമാനിയൻ ഡെഡ്‌ലിഫ്റ്റ്',
  },
  'Kettlebell Swing': {
    'kn-IN': 'ಕೆಟಲ್‌ಬೆಲ್ ಸ್ವಿಂಗ್',
    'ta-IN': 'கெட்டில்பெல் ஸ்விங்',
    'te-IN': 'కెటిల్‌బెల్ స్వింగ్',
    'ml-IN': 'കെറ്റിൽബെൽ സ്വിങ്',
  },
  'Glute Bridge': {
    'kn-IN': 'ಗ್ಲೂಟ್ ಬ್ರಿಡ್ಜ್',
    'ta-IN': 'குளூட் பிரிட்ஜ்',
    'te-IN': 'గ్లూట్ బ్రిడ్జ్',
    'ml-IN': 'ഗ്ലൂട്ട് ബ്രിഡ്ജ്',
  },
  'Calf Raises': {
    'kn-IN': 'ಕಾಫ್ ರೈಸಸ್',
    'ta-IN': 'காஃப் ரைசஸ்',
    'te-IN': 'కాఫ్ రైజెస్',
    'ml-IN': 'കാഫ് റൈസസ്',
  },
  'Push-Ups': {
    'kn-IN': 'ಪುಷ್ ಅಪ್ಸ್',
    'ta-IN': 'புஷ் அப்ஸ்',
    'te-IN': 'పుష్ అప్స్',
    'ml-IN': 'പുഷ് അപ്സ്',
  },
  'Decline Push-Ups': {
    'kn-IN': 'ಡಿಕ್ಲೈನ್ ಪುಷ್ ಅಪ್ಸ್',
    'ta-IN': 'டிக்லைன் புஷ் அப்ஸ்',
    'te-IN': 'డిక్లైన్ పుష్ అప్స్',
    'ml-IN': 'ഡിക്ലൈൻ പുഷ് അപ്സ്',
  },
  'Pike Push-Ups': {
    'kn-IN': 'ಪೈಕ್ ಪುಷ್ ಅಪ್ಸ್',
    'ta-IN': 'பைக் புஷ் அப்ஸ்',
    'te-IN': 'పైక్ పుష్ అప్స్',
    'ml-IN': 'പൈക്ക് പുഷ് അപ്സ്',
  },
  'Bench Press': {
    'kn-IN': 'ಬೆಂಚ್ ಪ್ರೆಸ್',
    'ta-IN': 'பெஞ்ச் பிரஸ்',
    'te-IN': 'బెంచ్ ప్రెస్',
    'ml-IN': 'ബെഞ്ച് പ്രസ്സ്',
  },
  'Overhead Press': {
    'kn-IN': 'ಓವರ್‌ಹೆಡ್ ಪ್ರೆಸ್',
    'ta-IN': 'ஓவர்ஹெட் பிரஸ்',
    'te-IN': 'ఓవర్‌హెడ్ ప్రెస్',
    'ml-IN': 'ഓവർഹെഡ് പ്രസ്സ്',
  },
  'Dumbbell Rows': {
    'kn-IN': 'ಡಂಬೆಲ್ ರೋಸ್',
    'ta-IN': 'டம்பெல் ரோஸ்',
    'te-IN': 'డంబెల్ రోస్',
    'ml-IN': 'ഡംബെൽ റോസ്',
  },
  'Dumbbell Bicep Curls': {
    'kn-IN': 'ಡಂಬೆಲ್ ಬೈಸೆಪ್ ಕರ್ಲ್ಸ್',
    'ta-IN': 'டம்பெல் பைசெப் கர்ல்ஸ்',
    'te-IN': 'డంబెల్ బైసెప్ కర్ల్స్',
    'ml-IN': 'ഡംബെൽ ബൈസെപ് കേൾസ്',
  },
  'Plank Hold': {
    'kn-IN': 'ಪ್ಲ್ಯಾಂಕ್ ಹೋಲ್ಡ್',
    'ta-IN': 'பிளாங்க் ஹோல்ட்',
    'te-IN': 'ప్లాంక్ హోల్డ్',
    'ml-IN': 'പ്ലാങ്ക് ഹോൾഡ്',
  },
  'Plank to Push-Up': {
    'kn-IN': 'ಪ್ಲ್ಯಾಂಕ್ ಟು ಪುಷ್ ಅಪ್',
    'ta-IN': 'பிளாங்க் டு புஷ் அப்',
    'te-IN': 'ప్లాంక్ టు పుష్ అప్',
    'ml-IN': 'പ്ലാങ്ക് ടു പുഷ് അപ്',
  },
  'Bicycle Crunches': {
    'kn-IN': 'ಬೈಸಿಕಲ್ ಕ್ರಂಚಸ್',
    'ta-IN': 'பைசைக்கிள் கிரஞ்சஸ்',
    'te-IN': 'బైసికిల్ క్రంచెస్',
    'ml-IN': 'ബൈസിക്കിൾ ക്രഞ്ചസ്',
  },
  'Russian Twists': {
    'kn-IN': 'ರಷ್ಯನ್ ಟ್ವಿಸ್ಟ್ಸ್',
    'ta-IN': 'ரஷ்யன் ட்விஸ்ட்ஸ்',
    'te-IN': 'రష్యన్ ట్విస్ట్స్',
    'ml-IN': 'റഷ്യൻ ട്വിസ്റ്റ്സ്',
  },
  'Mountain Climbers': {
    'kn-IN': 'ಮೌಂಟೇನ್ ಕ್ಲೈಂಬರ್ಸ್',
    'ta-IN': 'மவுண்டைன் கிளைம்பர்ஸ்',
    'te-IN': 'మౌంటైన్ క్లైంబర్స్',
    'ml-IN': 'മൗണ്ടൻ ക്ലൈംബേഴ്സ്',
  },
  'High Knees': {
    'kn-IN': 'ಹೈ ನೀಸ್',
    'ta-IN': 'ஹை நீஸ்',
    'te-IN': 'హై నీస్',
    'ml-IN': 'ഹൈ നീസ്',
  },
  'Jumping Jacks': {
    'kn-IN': 'ಜಂಪಿಂಗ್ ಜ್ಯಾಕ್ಸ್',
    'ta-IN': 'ஜம்பிங் ஜாக்ஸ்',
    'te-IN': 'జంపింగ్ జాక్స్',
    'ml-IN': 'ജമ്പിംഗ് ജാക്ക്സ്',
  },
  Burpees: {
    'kn-IN': 'ಬರ್ಪೀಸ್',
    'ta-IN': 'பர்பீஸ்',
    'te-IN': 'బర్పీస్',
    'ml-IN': 'ബർപീസ്',
  },
};

export interface ResolvedVoiceMatch {
  voice: SpeechSynthesisVoice | null;
  effectiveLang: VoiceCoachLanguage;
  fellBackToEnglish: boolean;
  voicesLoaded: boolean;
}

export function getLocalizedExerciseName(
  exerciseName: string,
  lang: VoiceCoachLanguage,
): string {
  if (lang === 'en-IN') return exerciseName;
  return EXERCISE_NAME_TRANSLATIONS[exerciseName]?.[lang] ?? exerciseName;
}

export function getTranslatedBreathingCue(
  cue: BreathingCueType,
  lang: VoiceCoachLanguage,
): string {
  return BREATHING_TRANSLATIONS[lang][cue];
}

export function getTranslatedCountdownCue(
  step: CountdownStep,
  lang: VoiceCoachLanguage,
  nextExerciseName?: string,
): string {
  if (step === 'next') {
    const base = COUNTDOWN_TRANSLATIONS[lang].next;
    if (!nextExerciseName) return base;
    return `${base}: ${getLocalizedExerciseName(nextExerciseName, lang)}`;
  }
  return COUNTDOWN_TRANSLATIONS[lang][step];
}

export function getTranslatedFullCountdownCue(
  lang: VoiceCoachLanguage,
  nextExerciseName?: string,
): string {
  const seq = COUNTDOWN_TRANSLATIONS[lang].fullSequence;
  if (!nextExerciseName) return seq;
  return `${seq}: ${getLocalizedExerciseName(nextExerciseName, lang)}`;
}

export function getTranslatedStartCue(
  lang: VoiceCoachLanguage,
  exerciseName?: string,
): string {
  const startWord = START_TRANSLATIONS[lang];
  if (!exerciseName) return startWord;
  return `${startWord}: ${getLocalizedExerciseName(exerciseName, lang)}`;
}

export function getTranslatedExerciseCue(
  exerciseName: string,
  lang: VoiceCoachLanguage,
): string {
  const localized = getLocalizedExerciseName(exerciseName, lang);
  if (lang === 'en-IN') return localized;
  return `${EXERCISE_INTRO_PREFIX[lang]}: ${localized}`;
}

export function resolveSpeechVoice(
  targetLang: VoiceCoachLanguage,
  voicesInput?: SpeechSynthesisVoice[],
): ResolvedVoiceMatch {
  const voices =
    voicesInput ??
    (typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis.getVoices()
      : []);

  const voicesLoaded = voices.length > 0;
  const pickEnglishVoice = (): SpeechSynthesisVoice | null => {
    return (
      voices.find(v => v.lang.toLowerCase().replace('_', '-') === 'en-in') ??
      voices.find(v => v.lang.toLowerCase().startsWith('en-')) ??
      voices.find(v => v.lang.toLowerCase() === 'en') ??
      null
    );
  };

  if (targetLang === 'en-IN') {
    return {
      voice: pickEnglishVoice(),
      effectiveLang: 'en-IN',
      fellBackToEnglish: false,
      voicesLoaded,
    };
  }

  const base = targetLang.split('-')[0].toLowerCase();
  const meta = VOICE_COACH_LANGUAGES.find(l => l.code === targetLang);
  const keywords = meta?.voiceKeywords ?? [];

  const regionalVoice =
    voices.find(v => v.lang.toLowerCase().replace('_', '-') === targetLang.toLowerCase()) ??
    voices.find(v => {
      const n = v.lang.toLowerCase().replace('_', '-');
      return n === base || n.startsWith(`${base}-`);
    }) ??
    voices.find(v => keywords.some(k => v.name.toLowerCase().includes(k))) ??
    null;

  if (regionalVoice) {
    return {
      voice: regionalVoice,
      effectiveLang: targetLang,
      fellBackToEnglish: false,
      voicesLoaded,
    };
  }

  // Regional voice pack is not installed on this device -> automatically fall back to English
  return {
    voice: pickEnglishVoice(),
    effectiveLang: 'en-IN',
    fellBackToEnglish: true,
    voicesLoaded,
  };
}

export function cancelSpeechSynthesis(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech synthesis cancel errors
  }
}

export interface SpeakWorkoutCueOptions {
  targetLang: VoiceCoachLanguage;
  buildText: (effectiveLang: VoiceCoachLanguage) => string;
  interrupt?: boolean;
  rate?: number;
}

export function speakWorkoutCue({
  targetLang,
  buildText,
  interrupt = true,
  rate = 1.0,
}: SpeakWorkoutCueOptions): { spokenText: string; effectiveLang: VoiceCoachLanguage; fellBackToEnglish: boolean } | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }

  const resolved = resolveSpeechVoice(targetLang);
  const effectiveLang = resolved.effectiveLang;
  const spokenText = buildText(effectiveLang);
  if (!spokenText.trim()) return null;

  try {
    if (interrupt) {
      window.speechSynthesis.cancel();
    }
    const utterance = new SpeechSynthesisUtterance(spokenText);
    if (resolved.voice) {
      utterance.voice = resolved.voice;
      utterance.lang = resolved.voice.lang || effectiveLang;
    } else {
      utterance.lang = effectiveLang;
    }
    utterance.rate = rate;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore browser speech synthesis playback blocks
  }

  return {
    spokenText,
    effectiveLang,
    fellBackToEnglish: resolved.fellBackToEnglish,
  };
}

export function mapPhaseMetaToBreathingCue(
  phaseLabel: string,
  breathingLabel: string,
): BreathingCueType {
  const phaseLower = phaseLabel.toLowerCase();
  const breathLower = breathingLabel.toLowerCase();
  if (phaseLower.includes('hold') || phaseLower.includes('peak')) {
    return 'hold';
  }
  if (breathLower.includes('inhale')) {
    return 'inhale';
  }
  if (breathLower.includes('exhale')) {
    return 'exhale';
  }
  return 'steady';
}

export function useVoiceCoach() {
  const [enabled, setEnabledState] = useState<boolean>(() => getStoredVoiceCoachEnabled());
  const [language, setLanguageState] = useState<VoiceCoachLanguage>(() =>
    getStoredVoiceCoachLanguage(),
  );
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    try {
      return window.speechSynthesis.getVoices();
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const syncFromStorage = () => {
      setEnabledState(getStoredVoiceCoachEnabled());
      setLanguageState(getStoredVoiceCoachLanguage());
    };
    window.addEventListener(SYNC_EVENT_NAME, syncFromStorage);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.removeEventListener(SYNC_EVENT_NAME, syncFromStorage);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const refreshVoices = () => {
      try {
        setVoices(synth.getVoices());
      } catch {
        // Ignore getVoices error
      }
    };
    refreshVoices();
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', refreshVoices);
      return () => synth.removeEventListener('voiceschanged', refreshVoices);
    }
    return undefined;
  }, []);

  const voiceMatch = resolveSpeechVoice(language, voices);
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next);
    setStoredVoiceCoachEnabled(next);
    if (!next) {
      cancelSpeechSynthesis();
    }
  }, []);

  const setLanguage = useCallback((nextLang: VoiceCoachLanguage) => {
    setLanguageState(nextLang);
    setStoredVoiceCoachLanguage(nextLang);
  }, []);

  const speakStart = useCallback(
    (exerciseName?: string, interrupt = true) => {
      return speakWorkoutCue({
        targetLang: language,
        interrupt,
        rate: 1.0,
        buildText: eff => getTranslatedStartCue(eff, exerciseName),
      });
    },
    [language],
  );

  const speakExerciseName = useCallback(
    (exerciseName: string, interrupt = true) => {
      return speakWorkoutCue({
        targetLang: language,
        interrupt,
        buildText: eff => getTranslatedExerciseCue(exerciseName, eff),
      });
    },
    [language],
  );

  const speakBreathing = useCallback(
    (cue: BreathingCueType, interrupt = true) => {
      return speakWorkoutCue({
        targetLang: language,
        interrupt,
        rate: 1.04,
        buildText: eff => getTranslatedBreathingCue(cue, eff),
      });
    },
    [language],
  );

  const speakCountdown = useCallback(
    (step: CountdownStep, nextExerciseName?: string, interrupt = true) => {
      return speakWorkoutCue({
        targetLang: language,
        interrupt,
        rate: 1.05,
        buildText: eff => getTranslatedCountdownCue(step, eff, nextExerciseName),
      });
    },
    [language],
  );

  const speakFullCountdown = useCallback(
    (nextExerciseName?: string, interrupt = true) => {
      return speakWorkoutCue({
        targetLang: language,
        interrupt,
        rate: 0.96,
        buildText: eff => getTranslatedFullCountdownCue(eff, nextExerciseName),
      });
    },
    [language],
  );

  return {
    enabled,
    setEnabled,
    language,
    setLanguage,
    speechSupported,
    isEnglishFallback:
      language !== 'en-IN' && voiceMatch.voicesLoaded && voiceMatch.fellBackToEnglish,
    speakStart,
    speakExerciseName,
    speakBreathing,
    speakCountdown,
    speakFullCountdown,
    cancel: cancelSpeechSynthesis,
  };
}
