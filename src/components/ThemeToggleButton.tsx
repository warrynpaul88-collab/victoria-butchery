import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface ThemeToggleButtonProps {
  className?: string;
  testId?: string;
  size?: 'default' | 'touch';
}

export function ThemeToggleButton({
  className = '',
  testId = 'theme-toggle-button',
  size = 'default',
}: ThemeToggleButtonProps) {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  const sizeClass =
    size === 'touch'
      ? 'w-11 h-11 min-w-[44px] min-h-[44px]'
      : 'w-9 h-9 sm:w-10 sm:h-10';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      data-testid={testId}
      className={`inline-flex items-center justify-center ${sizeClass} rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white border border-[var(--brand-gold)]/70 hover:border-[var(--brand-gold-light)] shadow-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] cursor-pointer shrink-0 active:scale-95 ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 sm:w-[18px] sm:h-[18px]" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" aria-hidden="true" />
      )}
    </button>
  );
}
