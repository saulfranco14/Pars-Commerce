import type { ChoiceCardProps } from "@/features/domicilio/interfaces/commonComponents";

export function ChoiceCard({ icon: Icon, title, description, selected, onSelect }: ChoiceCardProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${selected ? "border-accent bg-accent/5" : "border-border bg-surface hover:bg-border-soft/40"}`}
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${selected ? "bg-accent/10 text-accent" : "bg-border-soft text-muted-foreground"}`}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="font-semibold text-foreground">{title}</span>
        <span className="text-sm text-muted-foreground">{description}</span>
      </span>
      <span className={`h-5 w-5 shrink-0 rounded-full border-2 ${selected ? "border-accent bg-accent shadow-[inset_0_0_0_3px_white]" : "border-border"}`} aria-hidden />
    </button>
  );
}
