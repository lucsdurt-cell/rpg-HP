import { cn } from '@/utils/cn';

/**
 * Cenário atmosférico original (SVG + CSS): céu noturno, lua velada, névoa e
 * silhueta de um castelo gótico com janelas iluminadas por velas.
 * Puramente decorativo; não depende de imagens externas.
 */
export function CastleBackdrop({ className }: { className?: string }) {
  const windows: Array<[number, number]> = [
    [338, 318], [352, 352], [470, 268], [482, 300], [612, 240], [626, 282], [612, 330],
    [760, 300], [772, 336], [900, 330], [540, 380], [700, 392], [420, 400],
  ];
  const stars: Array<[number, number, number]> = [
    [80, 60, 1.1], [210, 120, 0.8], [330, 40, 1], [520, 90, 0.7], [690, 50, 1.2], [880, 110, 0.8],
    [1040, 70, 1], [1150, 150, 0.7], [140, 200, 0.6], [980, 220, 0.6], [610, 160, 0.5], [1230, 40, 0.9],
  ];
  return (
    <div aria-hidden className={cn('ww-backdrop pointer-events-none absolute inset-0 overflow-hidden', className)}>
      <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id="ww-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--ww-bg)" />
            <stop offset="55%" stopColor="var(--ww-bg-secondary)" />
            <stop offset="100%" stopColor="var(--ww-surface)" />
          </linearGradient>
          <radialGradient id="ww-moon" cx="0.78" cy="0.2" r="0.32">
            <stop offset="0%" stopColor="var(--ww-gold-light)" stopOpacity="0.28" />
            <stop offset="35%" stopColor="var(--ww-arcane)" stopOpacity="0.08" />
            <stop offset="100%" stopColor="var(--ww-bg)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ww-fog" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--ww-bg)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--ww-bg)" stopOpacity="1" />
          </linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#ww-sky)" />
        <rect width="1280" height="720" fill="url(#ww-moon)" />
        <circle cx="998" cy="144" r="34" fill="var(--ww-gold-light)" opacity="0.16" />
        {stars.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="var(--ww-text)" opacity="0.55" />
        ))}
        {/* Montanhas distantes */}
        <path d="M0 520 L140 440 L260 500 L400 420 L560 500 L720 430 L880 495 L1040 425 L1180 480 L1280 450 L1280 720 L0 720Z" fill="var(--ww-bg-secondary)" opacity="0.9" />
        {/* Castelo */}
        <g fill="#07090f">
          <path d="M300 560 V340 l20-40 20 40 V560Z" />
          <path d="M330 560 V380 h60 V560Z" />
          <path d="M455 560 V290 l25-70 25 70 V560Z" />
          <path d="M390 560 V420 h70 V560Z" />
          <path d="M505 560 V360 h80 V560Z" />
          <path d="M590 560 V260 l30-110 30 110 V560Z" />
          <path d="M650 560 V370 h90 V560Z" />
          <path d="M745 560 V310 l22-60 22 60 V560Z" />
          <path d="M790 560 V400 h90 V560Z" />
          <path d="M880 560 V340 l20-48 20 48 V560Z" />
          <path d="M920 560 V430 h80 V560Z" />
          <path d="M250 560 h800 v40 H250Z" />
        </g>
        <g className="ww-candle" fill="var(--ww-gold-light)">
          {windows.map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="5" height="9" rx="2.5" opacity="0.75" />
          ))}
        </g>
        {/* Lago e névoa */}
        <rect y="600" width="1280" height="120" fill="var(--ww-bg)" />
        <rect y="420" width="1280" height="300" fill="url(#ww-fog)" />
      </svg>
      <div className="ww-texture absolute inset-0 opacity-60" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,var(--ww-bg)_100%)]" />
    </div>
  );
}
