interface StickyMobileActionBarProps {
  priceLabel: string;
  primaryLabel: string;
  secondaryLabel?: string;
  disabled?: boolean;
  onPrimaryAction: () => void;
}

/**
 * Thumb-reach fixed bottom action bar shown on mobile viewports for listing detail pages.
 */
export default function StickyMobileActionBar({
  priceLabel,
  primaryLabel,
  secondaryLabel,
  disabled = false,
  onPrimaryAction,
}: StickyMobileActionBarProps) {
  return (
    <div
      role="region"
      aria-label="Quick listing action"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md md:hidden"
    >
      <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-black text-slate-900">
            {priceLabel}
          </p>
          {secondaryLabel && (
            <p className="truncate text-[11px] font-medium text-slate-500">
              {secondaryLabel}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={onPrimaryAction}
          className="shrink-0 rounded-xl bg-black px-5 py-3 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {primaryLabel}
        </button>
      </div>
    </div>
  );
}
