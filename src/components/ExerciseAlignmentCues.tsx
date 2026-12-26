import React from 'react';
import { getExerciseAlignmentCues } from '@/lib/exercise-database';

interface ExerciseAlignmentCuesProps {
  exerciseName: string;
  category?: string;
  variant?: 'compact' | 'full';
  className?: string;
}

export const ExerciseAlignmentCues: React.FC<ExerciseAlignmentCuesProps> = ({
  exerciseName,
  category,
  variant = 'compact',
  className = '',
}) => {
  const cues = getExerciseAlignmentCues(exerciseName, category);

  if (variant === 'full') {
    return (
      <div
        className={`rounded-xl border border-[#10B981]/20 bg-[#07080B]/85 p-3.5 ${className}`}
        aria-label={`Joint alignment and setup cues for ${exerciseName}`}
      >
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#34D399]">
            Joint Alignment &amp; Setup Cues
          </span>
          <span className="text-[10px] font-medium text-[#94A3B8]">Form Checklist</span>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg border border-white/[0.06] bg-[#0D0F14]/90 p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
              Spine Neutrality
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#E2E8F0]">
              {cues.spineNeutrality}
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-[#0D0F14]/90 p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
              Joint Tracking
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#E2E8F0]">
              {cues.jointTracking}
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-[#0D0F14]/90 p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#EAD7B7]">
              Breathing &amp; Tempo
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#E2E8F0]">
              {cues.breathingTempo}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`mt-2.5 rounded-lg border border-[#10B981]/18 bg-[#07080B]/80 px-3 py-2 ${className}`}
      aria-label={`Alignment cues for ${exerciseName}`}
    >
      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#34D399]">
        Joint Alignment &amp; Setup Cues
      </div>
      <div className="grid gap-1.5 text-[11px] leading-snug text-[#CBD5E1] sm:grid-cols-3 sm:gap-2.5">
        <div>
          <span className="font-semibold text-[#6EE7B7]">Spine: </span>
          <span>{cues.spineNeutrality}</span>
        </div>
        <div>
          <span className="font-semibold text-[#6EE7B7]">Tracking: </span>
          <span>{cues.jointTracking}</span>
        </div>
        <div>
          <span className="font-semibold text-[#EAD7B7]">Breath/Tempo: </span>
          <span>{cues.breathingTempo}</span>
        </div>
      </div>
    </div>
  );
};
