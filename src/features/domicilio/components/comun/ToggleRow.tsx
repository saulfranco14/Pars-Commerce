import type { ToggleRowProps } from "@/features/domicilio/interfaces/commonComponents";

export function ToggleRow({ title, description, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex min-h-11 items-center gap-3">
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="font-semibold text-foreground">{title}</span>
        {description ? <span className="text-sm text-muted-foreground">{description}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className="flex h-11 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        <span className={`relative h-7 w-12 rounded-full transition-colors ${checked ? "bg-accent" : "bg-border"}`}>
          <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? "left-5.5" : "left-0.5"}`} />
        </span>
      </button>
    </div>
  );
}
