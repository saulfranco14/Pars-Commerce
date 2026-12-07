import type { StepBarProps } from "@/features/domicilio/interfaces/commonComponents";

export function StepBar({ step, of }: StepBarProps) {
  return (
    <div className="flex gap-1.5" role="img" aria-label={`Paso ${step} de ${of}`}>
      {Array.from({ length: of }, (_, index) => (
        <span key={index} className={`h-1.5 flex-1 rounded-full ${index < step ? "bg-accent" : "bg-border"}`} />
      ))}
    </div>
  );
}
