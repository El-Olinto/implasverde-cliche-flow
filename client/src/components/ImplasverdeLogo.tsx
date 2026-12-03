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
  const isLight = variant === 'light';
  const isStacked = layout === 'stacked';

  const emblemClass = isLight ? 'text-white' : 'text-[#009C3B] dark:text-[#00A63C]';
  const titleColor = isLight ? 'text-white' : 'text-[#0E3801] dark:text-[#F2F7F3]';
  const subColor = isLight ? 'text-white/90' : 'text-[#009C3B] dark:text-[#99F90C]';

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
    size === 'sm' ? 'text-[7.5px]' : size === 'lg' ? 'text-[10.5px]' : 'text-[8.5px]';

  return (
    <div
      className={`inline-flex select-none ${
        isStacked ? 'flex-col items-center gap-1.5' : 'items-center gap-2.5'
      }`}
    >
      {/* Official two-droplet curved U-shape SVG emblem */}
      <svg
        viewBox="0 0 84 72"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0 ${emblemClass}`}
        aria-hidden="true"
      >
        {/* Smaller left rounded droplet */}
        <path
          d="M25 23C33 22 39 29 38 38C37 46 31 51 24 51C17 51 12 45 13 37C14 28 18 24 25 23Z"
          fill="currentColor"
        />
        {/* Larger right droplet curving down to a point at bottom-left */}
        <path
          d="M58 8C69 8 76 18 75 32C74 49 62 63 42 65C29 66 19 61 13 54C22 57 34 57 43 52C51 47 52 38 50 30C48 21 49 9 58 8Z"
          fill="currentColor"
        />
      </svg>

      <div className={`${iconOnlyOnMobile ? 'hidden sm:inline-flex' : 'inline-flex'} flex-col leading-none`}>
        <div
          className={`${titleSize} font-extrabold italic tracking-tight lowercase leading-[0.9] ${titleColor}`}
        >
          implasverde
        </div>
        <div
          className={`${subSize} font-semibold tracking-[0.06em] uppercase text-right mt-1 ${subColor}`}
        >
          INDÚSTRIA DE PLÁSTICO BAIXA VERDE
        </div>
      </div>
    </div>
  );
}
