export function StepBar({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex gap-1.5" aria-hidden>
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={`h-1.25 flex-1 rounded-full transition-colors ${index <= current ? "bg-accent" : "bg-border"}`} />
      ))}
    </div>
  );
}
