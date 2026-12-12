import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../lib/utils';

type ThemeToggleProps = {
  withLabel?: boolean;
  /** Esconde o texto em telas menores que 1024px para não apertar o cabeçalho. */
  hideLabelBelowLg?: boolean;
  className?: string;
};

export function ThemeToggle({
  withLabel = true,
  hideLabelBelowLg = false,
  className,
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const nextLabel = isDark ? 'Claro' : 'Escuro';
  const label = `Trocar tema: ativar tema ${nextLabel.toLowerCase()}`;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex min-h-[44px] h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 sm:gap-2 sm:text-sm',
        withLabel ? 'w-auto' : 'w-11 px-0',
        className,
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      {withLabel && (
        <span className={hideLabelBelowLg ? 'hidden lg:inline' : undefined}>{nextLabel}</span>
      )}
    </button>
  );
}
