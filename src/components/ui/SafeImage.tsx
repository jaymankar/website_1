import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackLabel?: string;
  wrapperClassName?: string;
}

/**
 * Resilient image component with graceful fallback on missing/corrupted assets
 * and async decoding to reduce main-thread jank on mid-range mobile devices.
 */
export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt = '',
  fallbackLabel = 'Memory unavailable',
  className = '',
  decoding = 'async',
  loading = 'eager',
  referrerPolicy = 'no-referrer',
  onError,
  ...rest
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackLabel}
        className={`flex flex-col items-center justify-center gap-1.5 bg-[#efe6d6] text-ink-muted p-3 text-center ${className}`}
      >
        <ImageOff className="w-5 h-5 opacity-55 shrink-0" aria-hidden="true" />
        <span className="font-hand text-sm leading-tight">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      referrerPolicy={referrerPolicy}
      className={className}
      onError={(e) => {
        setFailed(true);
        onError?.(e);
      }}
      {...rest}
    />
  );
};
