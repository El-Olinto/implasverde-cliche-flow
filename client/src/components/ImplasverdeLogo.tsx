import { useId } from 'react';

interface ImplasverdeLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  layout?: 'horizontal' | 'stacked';
  iconOnlyOnMobile?: boolean;
}

export function ImplasverdeLogo({
  variant = 'dark',
  size = 'md',
  layout = 'horizontal',
  iconOnlyOnMobile = false,
}: ImplasverdeLogoProps) {
  const uid = useId().replace(/:/g, '');
  const isLight = variant === 'light';
  const isStacked = layout === 'stacked';

  const titleColor = isLight ? 'text-white' : 'text-[#1D4A0F] dark:text-[#F2F7F3]';
  const subColor = isLight ? 'text-white/90' : 'text-[#1D4A0F]/85 dark:text-[#99F90C]';

  const iconSize = isStacked
    ? size === 'lg'
      ? 'w-20 h-16'
      : size === 'sm'
      ? 'w-12 h-10'
      : 'w-16 h-13'
    : size === 'sm'
    ? 'w-10 h-9'
    : size === 'lg'
    ? 'w-14 h-12'
    : 'w-12 h-10';

  const titleSize =
    size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-4xl' : 'text-2xl';
  const subSize =
    size === 'sm' ? 'text-[7px]' : size === 'lg' ? 'text-[10px]' : 'text-[8px]';

  const leftGradId = `imp-left-${uid}`;
  const rightGradId = `imp-right-${uid}`;

  return (
    <div
      className={`inline-flex select-none ${
        isStacked ? 'flex-col items-center gap-1.5' : 'items-center gap-2.5'
      }`}
    >
      {/* Official Implasverde glossy two-droplet SVG emblem */}
      <svg
        viewBox="0 0 92 78"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={leftGradId} x1="12" y1="56" x2="36" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isLight ? '#E6FFE9' : '#0B4A1B'} />
            <stop offset="55%" stopColor={isLight ? '#FFFFFF' : '#008B36'} />
            <stop offset="100%" stopColor={isLight ? '#FFFFFF' : '#19B24F'} />
          </linearGradient>
          <linearGradient id={rightGradId} x1="58" y1="6" x2="40" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isLight ? '#FFFFFF' : '#89CC1C'} />
            <stop offset="55%" stopColor={isLight ? '#F3FFE8' : '#4EA317'} />
            <stop offset="100%" stopColor={isLight ? '#DCFCE7' : '#3A8713'} />
          </linearGradient>
        </defs>

        {/* Left smaller droplet */}
        <path
          d="M21 22C13 22.5 8 29.5 8.5 39.5C9 49.5 16 57 28 58.5C24.5 53 24.5 47 27.5 41.5C30.8 35.5 32.5 29.5 29.5 25C27.5 22.5 24.2 21.8 21 22Z"
          fill={`url(#${leftGradId})`}
        />
        {/* Left droplet subtle highlight */}
        <path
          d="M23.5 25.5C27.5 26 29 30.5 27 35.5C25.5 39 22.8 41 21.5 38.5C20 35.5 21 27.5 23.5 25.5Z"
          fill={isLight ? 'rgba(0, 156, 59, 0.14)' : 'rgba(255, 255, 255, 0.22)'}
        />

        {/* Right larger sweeping droplet */}
        <path
          d="M61 6C73 6 81 16 79.5 31.5C77.8 50.5 63.5 67 40.5 69.5C27.5 71 17 66.5 11.5 60.5C21 63 34 62.5 43.5 56.5C52 51 54.5 41.5 51.5 32C48.8 23.5 49.5 6.5 61 6Z"
          fill={`url(#${rightGradId})`}
        />
        {/* Right droplet subtle glossy highlight */}
        <path
          d="M62.5 11.5C70 12 75 18.5 74 28C73 34 69 36.5 65.5 33.5C61.5 30 60 19.5 62.5 11.5Z"
          fill={isLight ? 'rgba(0, 156, 59, 0.12)' : 'rgba(255, 255, 255, 0.28)'}
        />
      </svg>

      <div className={`${iconOnlyOnMobile ? 'hidden sm:inline-flex' : 'inline-flex'} flex-col leading-none`}>
        <div
          className={`${titleSize} font-extrabold italic tracking-tight lowercase leading-[0.9] ${titleColor}`}
        >
          implasverde
        </div>
        <div
          className={`${subSize} font-bold tracking-[0.05em] uppercase text-right mt-1 ${subColor}`}
        >
          INDÚSTRIA DE PLÁSTICOS BAIXA VERDE
        </div>
      </div>
    </div>
  );
}
