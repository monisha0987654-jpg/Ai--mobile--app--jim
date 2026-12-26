import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  VOICE_COACH_LANGUAGES,
  type VoiceCoachLanguage,
} from '@/lib/voice-coach';

interface VoiceCoachControlProps {
  enabled: boolean;
  language: VoiceCoachLanguage;
  isEnglishFallback?: boolean;
  speechSupported?: boolean;
  onToggle: (nextEnabled: boolean) => void;
  onChangeLanguage: (nextLang: VoiceCoachLanguage) => void;
  compact?: boolean;
  className?: string;
}

export const VoiceCoachControl: React.FC<VoiceCoachControlProps> = ({
  enabled,
  language,
  isEnglishFallback = false,
  speechSupported = true,
  onToggle,
  onChangeLanguage,
  compact = false,
  className = '',
}) => {
  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#121216] p-1 ${className}`}
    >
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        disabled={!speechSupported}
        onClick={() => onToggle(!enabled)}
        title={
          speechSupported
            ? enabled
              ? 'Turn off Voice Coach'
              : 'Turn on Voice Coach'
            : 'Browser speech synthesis unavailable'
        }
        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap transition ${
          compact ? 'min-h-[32px] text-[11px]' : 'min-h-[36px]'
        } ${
          enabled
            ? 'bg-[#10B981]/20 text-[#34D399] ring-1 ring-[#10B981]/60'
            : 'bg-[#09090b] text-white/80 hover:text-white'
        } disabled:opacity-50`}
      >
        {enabled ? (
          <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
        ) : (
          <VolumeX className="h-3.5 w-3.5 shrink-0 text-white/55" />
        )}
        <span>Voice Coach</span>
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
            enabled ? 'bg-[#10B981] text-[#09090b]' : 'bg-white/10 text-white/60'
          }`}
        >
          {enabled ? 'ON' : 'OFF'}
        </span>
      </button>

      <select
        aria-label="Voice Coach language"
        value={language}
        disabled={!speechSupported}
        onChange={e => onChangeLanguage(e.target.value as VoiceCoachLanguage)}
        className={`rounded-lg border border-white/10 bg-[#09090b] px-2 font-medium text-white outline-none transition focus:border-[#10B981] disabled:opacity-50 ${
          compact ? 'min-h-[32px] text-[11px]' : 'min-h-[36px] text-xs'
        }`}
      >
        {VOICE_COACH_LANGUAGES.map(opt => (
          <option key={opt.code} value={opt.code} className="bg-[#121216] text-white">
            {opt.label}
          </option>
        ))}
      </select>

      {enabled && isEnglishFallback && (
        <span
          title="Regional voice pack not installed on this device; speaking in English automatically."
          className="rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#34D399]"
        >
          EN fallback
        </span>
      )}
    </div>
  );
};
