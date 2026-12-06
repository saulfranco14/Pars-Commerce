import { clockLabel } from "@/features/domicilio/helpers/deliveryTime";
import { stopLine } from "@/features/domicilio/helpers/trackingCopy";

import type { TrackingStepsProps } from "@/features/domicilio/interfaces/trackingComponents";

const dot = (state: "done" | "now" | "next") =>
  `mt-1 h-3 w-3 shrink-0 rounded-full ${state === "done" ? "bg-accent" : state === "now" ? "bg-accent ring-4 ring-accent/20" : "border-2 border-border bg-surface"}`;

/** V15–V17: each step with its time; while buying, each business on its own line. */
export function TrackingSteps({ request }: TrackingStepsProps) {
  const reached = request.steps.reduce((last, step, index) => (step.at ? index : last), -1);
  return (
    <ol className="grid gap-3">
      {request.steps.map((step, index) => {
        const state = index < reached || (index === reached && step.key === "entregado") ? "done" : index === reached ? "now" : "next";
        return (
          <li key={step.key} className="grid gap-2">
            <div className="flex items-start gap-3">
              <span className={dot(state)} aria-hidden />
              <span className={`flex-1 text-sm ${state === "next" ? "text-muted-foreground" : "font-semibold text-foreground"}`}>{step.label}</span>
              {step.at ? <span className="text-xs tabular-nums text-muted-foreground">{clockLabel(step.at)}</span> : null}
            </div>
            {step.key === "comprando" && request.status === "comprando" ? (
              <ul className="ml-1.5 grid gap-2 border-l-2 border-border-soft pl-4">
                {request.stops.map((stop) => (
                  <li key={stop.id} className="flex items-center gap-2 text-sm">
                    <span className={`flex-1 ${stop.closedAt ? "text-foreground" : "text-muted-foreground"}`}>{stopLine(stop)}</span>
                    {stop.closedAt ? <span className="text-xs tabular-nums text-muted-foreground">{clockLabel(stop.closedAt)}</span> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
