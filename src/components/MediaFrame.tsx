import React, { useState } from 'react';
import { Dumbbell } from 'lucide-react';

interface MediaFrameProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  scrim?: boolean;
}

export const MediaFrame: React.FC<MediaFrameProps> = ({
  src,
  fallbackSrc,
  alt,
  className = '',
  imgClassName = '',
  scrim = false,
}) => {
  const [failedPrimary, setFailedPrimary] = useState(false);
  const [failedFallback, setFailedFallback] = useState(false);

  const activeSrc = !failedPrimary && src ? src : !failedFallback && fallbackSrc ? fallbackSrc : undefined;

  const handleError = () => {
    if (!failedPrimary && src) {
      setFailedPrimary(true);
    } else {
      setFailedFallback(true);
    }
  };

  return (
    <div className={`relative overflow-hidden bg-[#16171D] ${className}`}>
      {activeSrc ? (
        <img
          src={activeSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={handleError}
          className={`h-full w-full object-cover ${imgClassName}`}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#16171D] to-[#0E0F13] p-4 text-center">
          <Dumbbell className="h-6 w-6 text-[#E11D74]/75" />
          <span className="text-xs font-medium text-[#9CA3AF]">{alt}</span>
        </div>
      )}
      {scrim && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-[#09090B]/40 to-transparent"
        />
      )}
    </div>
  );
};
