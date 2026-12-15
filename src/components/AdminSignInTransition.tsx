import { BrandEmblem } from './BrandEmblem';

interface AdminSignInTransitionProps {
  visible: boolean;
  fadingOut: boolean;
}

export function AdminSignInTransition({
  visible,
  fadingOut,
}: AdminSignInTransitionProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="Opening Victoria Butcheries Admin"
      data-testid="admin-signin-transition"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#161212] text-white transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative flex flex-col items-center gap-4">
        <div className="relative w-28 h-28 flex items-center justify-center">
          <svg
            viewBox="0 0 120 120"
            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
            aria-hidden="true"
          >
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="rgba(201, 162, 75, 0.2)"
              strokeWidth="2"
            />
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="#C9A24B"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="admin-gold-ring-draw"
            />
          </svg>

          <BrandEmblem variant="footer" glow />
        </div>

        <div className="text-center space-y-1">
          <p className="font-display text-base font-bold tracking-wide text-[var(--brand-cream)]">
            Victoria Butcheries
          </p>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--brand-gold-light)]">
            Operations Portal
          </p>
        </div>
      </div>
    </div>
  );
}
