import type { ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';
import { ImplasverdeLogo } from './ImplasverdeLogo';
import { useTheme } from '../context/ThemeContext';

interface PortalShellProps {
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  children: ReactNode;
}

/** Casca visual das páginas públicas (magic links) no padrão Implasverde. */
export function PortalShell({ title, subtitle, badge, children }: PortalShellProps) {
  const { isDark, toggleTheme } = useTheme();
  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-[#F5F5F5] dark:bg-[#08140B] text-[#1A1A1A] dark:text-[#F2F7F3] font-[Montserrat,'Segoe UI',system-ui,sans-serif] flex flex-col">
      <header
        className="text-white shadow-md"
        style={{
          background: 'linear-gradient(135deg, #0E3801 0%, #064C26 100%)',
          paddingTop: 'env(safe-area-inset-top)',
        }}
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <ImplasverdeLogo variant="light" size="sm" iconOnlyOnMobile />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-[#99F90C] cursor-pointer shrink-0"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pb-5 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold leading-tight break-words">{title}</h1>
            {subtitle && <p className="text-xs sm:text-sm text-white/80 mt-0.5 break-words">{subtitle}</p>}
          </div>
          {badge && <div className="shrink-0">{badge}</div>}
        </div>
        <div className="h-1 bg-[#99F90C]" />
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6 min-w-0">{children}</main>

      <footer
        className="border-t border-[#E6E6E6] dark:border-[#1D3B24] bg-white dark:bg-[#0F2414]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <ImplasverdeLogo variant="dark" size="sm" />
          <p className="text-[11px] text-[#4D4D4D] dark:text-[#9DB8A3]">
            © {new Date().getFullYear()} Implasverde Embalagens • Link seguro de acesso sem login
          </p>
        </div>
      </footer>
    </div>
  );
}
