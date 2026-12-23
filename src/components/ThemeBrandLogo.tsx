import { BrandLogo } from './BrandLogo';

interface ThemeBrandLogoProps {
  variant: 'horizontal' | 'stacked';
  className?: string;
}

/**
 * Renders the untouched BrandLogo on the White theme, and the crisp true-alpha
 * platinum ribbon + white wordmark cutouts on Gray and Black themes.
 */
export function ThemeBrandLogo({ variant, className = '' }: ThemeBrandLogoProps) {
  if (variant === 'stacked') {
    return (
      <span className={`block ${className || 'w-40'}`}>
        <span className="theme-logo-light block">
          <BrandLogo variant="stacked" className="w-full" />
        </span>
        <span className="theme-logo-dark hidden flex-col items-center gap-2.5">
          <img
            src="/intro-ribbon-platinum.png"
            alt=""
            draggable={false}
            className="w-[74%] h-auto select-none pointer-events-none"
          />
          <img
            src="/intro-wordmark-white.png"
            alt="Parky"
            draggable={false}
            className="w-[72%] h-auto select-none pointer-events-none"
          />
        </span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center shrink-0 ${className}`}>
      <span className="theme-logo-light inline-flex items-center">
        <BrandLogo variant="horizontal" />
      </span>
      <span className="theme-logo-dark hidden items-center gap-2 shrink-0">
        <img
          src="/intro-ribbon-platinum.png"
          alt=""
          draggable={false}
          className="h-[24px] w-auto sm:h-[26px] select-none pointer-events-none"
        />
        <img
          src="/intro-wordmark-white.png"
          alt="Parky"
          draggable={false}
          className="h-[19px] w-auto sm:h-[20px] select-none pointer-events-none"
        />
      </span>
    </span>
  );
}
