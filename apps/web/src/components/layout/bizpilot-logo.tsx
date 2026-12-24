export function BizPilotLogo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="3" y="5" width="7" height="14" rx="1.5" fill="currentColor" opacity="0.55" />
          <rect x="12" y="5" width="9" height="6" rx="1.5" fill="currentColor" />
          <rect x="12" y="13" width="6" height="6" rx="1.5" fill="currentColor" opacity="0.8" />
        </svg>
      </span>
      <span
        translate="no"
        className={`whitespace-nowrap text-base font-semibold tracking-tight ${
          inverted ? "text-white" : "text-foreground"
        }`}
      >
        BizPilot
      </span>
    </span>
  );
}
