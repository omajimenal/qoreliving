import React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

interface QoreLogoProps {
  className?: string;
  variant?: 'dark' | 'light'; // dark = dark text for light background; light = white text for dark background
  size?: 'sm' | 'md' | 'lg' | 'xl';
  layout?: 'horizontal' | 'vertical' | 'icon';
}

export function QoreLogo({
  className,
  variant = 'dark',
  size = 'md',
  layout = 'vertical',
}: QoreLogoProps) {
  const isLight = variant === 'light';

  // Icon dimensions
  const iconDimensions = {
    sm: { width: 36, height: 46 },
    md: { width: 52, height: 66 },
    lg: { width: 72, height: 92 },
    xl: { width: 88, height: 112 },
  };

  if (layout === 'icon') {
    const dim = iconDimensions[size];
    return (
      <div className={cn('relative inline-flex items-center justify-center select-none', className)}>
        <Image
          src="/images/logo/qore-icon.png"
          alt="Qore Living"
          width={dim.width}
          height={dim.height}
          priority
          className="object-contain"
        />
      </div>
    );
  }

  if (layout === 'horizontal') {
    if (isLight) {
      return (
        <div className={cn('flex items-center gap-3 select-none', className)}>
          <Image
            src="/images/logo/qore-icon.png"
            alt="Qore Living"
            width={38}
            height={48}
            priority
            className="object-contain shrink-0 drop-shadow-sm"
          />
          <div className="flex flex-col leading-none">
            <span className="text-xl font-bold tracking-tight text-white drop-shadow-sm">
              Qore
            </span>
            <span className="text-[10px] font-bold tracking-[0.24em] text-emerald-400 mt-1 uppercase">
              LIVING
            </span>
          </div>
        </div>
      );
    }

    return (
      <div className={cn('relative inline-flex items-center select-none', className)}>
        <Image
          src="/images/logo/qore-living-horizontal.png"
          alt="Qore Living"
          width={180}
          height={109}
          priority
          className="object-contain h-full w-auto max-h-12"
        />
      </div>
    );
  }

  // Vertical Layout (Default)
  if (isLight) {
    return (
      <div className={cn('flex flex-col items-center justify-center text-center select-none', className)}>
        <Image
          src="/images/logo/qore-icon.png"
          alt="Qore Living"
          width={iconDimensions[size].width}
          height={iconDimensions[size].height}
          priority
          className="object-contain drop-shadow-md"
        />
        <div className="flex flex-col items-center mt-2 leading-none">
          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white drop-shadow-md">
            Qore
          </span>
          <span className="text-xs font-bold tracking-[0.28em] text-emerald-400 uppercase mt-1">
            LIVING
          </span>
        </div>
      </div>
    );
  }

  // Vertical dark (on white card)
  const verticalSizes = {
    sm: { width: 110, height: 102 },
    md: { width: 140, height: 130 },
    lg: { width: 170, height: 158 },
    xl: { width: 200, height: 186 },
  };

  const dim = verticalSizes[size];

  return (
    <div className={cn('relative flex flex-col items-center justify-center select-none', className)}>
      <Image
        src="/images/logo/qore-living-vertical.png"
        alt="Qore Living"
        width={dim.width}
        height={dim.height}
        priority
        className="object-contain"
      />
    </div>
  );
}
