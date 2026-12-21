const LOGO_SRC = '/assets/aistudio/file_00000000c560821286d17fff9ace89b8_98d71747.png';
const IMG_W = 1536;
const IMG_H = 1024;

interface CropBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Exact measured pixel bounding boxes of the untouched source logo PNG
// (with a 4px anti-aliasing safety bleed on each edge).
const RIBBON_CROP: CropBounds = { x: 460, y: 211, w: 616, h: 348 };
const WORDMARK_CROP: CropBounds = { x: 466, y: 592, w: 606, h: 207 };
const STACKED_CROP: CropBounds = { x: 460, y: 211, w: 616, h: 588 };

function LogoCrop({
  crop,
  className = '',
  alt = '',
}: {
  crop: CropBounds;
  className?: string;
  alt?: string;
}) {
  return (
    <span
      className={`relative block overflow-hidden select-none shrink-0 ${className}`}
      style={{ aspectRatio: `${crop.w} / ${crop.h}` }}
    >
      <img
        src={LOGO_SRC}
        alt={alt}
        draggable={false}
        className="pointer-events-none absolute max-w-none mix-blend-multiply"
        style={{
          width: `${(IMG_W / crop.w) * 100}%`,
          height: `${(IMG_H / crop.h) * 100}%`,
          left: `${-(crop.x / crop.w) * 100}%`,
          top: `${-(crop.y / crop.h) * 100}%`,
        }}
      />
    </span>
  );
}

interface BrandLogoProps {
  variant: 'horizontal' | 'stacked';
  className?: string;
}

export function BrandLogo({ variant, className = '' }: BrandLogoProps) {
  if (variant === 'stacked') {
    return (
      <LogoCrop
        crop={STACKED_CROP}
        alt="Parky"
        className={className || 'w-40'}
      />
    );
  }

  return (
    <span className={`inline-flex items-center gap-2 shrink-0 ${className}`}>
      <LogoCrop crop={RIBBON_CROP} alt="" className="h-[26px] sm:h-[28px]" />
      <LogoCrop crop={WORDMARK_CROP} alt="Parky" className="h-[20px] sm:h-[21px]" />
    </span>
  );
}
