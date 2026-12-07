import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";

import { IF_MISSING_LABEL } from "@/features/domicilio/constants/delivery";
import { neighborCard } from "@/features/domicilio/constants/neighborClasses";
import { lineDetail } from "@/features/domicilio/helpers/listLine";
import { formatPesos } from "@/features/qr/helpers/format";

import type { TrackingSectionProps } from "@/features/domicilio/interfaces/trackingComponents";

/** V19: what each business sends; what was missing is crossed out and not paid. */
export function OrderBreakdown({ request }: TrackingSectionProps) {
  const missing = request.stops.flatMap((stop) => stop.items).filter((item) => item.status === "falta");
  return (
    <section className={`${neighborCard} grid gap-3 p-4`} aria-label="Tu pedido">
      {request.stops.map((stop) => (
        <div key={stop.id} className="grid gap-1">
          <div className="flex items-center gap-2">
            <BusinessLogo name={stop.name} logoUrl={stop.logoUrl} color={stop.color} className="h-7 w-7 text-[9px]" />
            <span className="flex-1 truncate text-sm font-bold text-foreground">{stop.name}</span>
            <span className="text-sm font-bold tabular-nums">{formatPesos(stop.subtotal)}</span>
          </div>
          <ul className="grid gap-0.5 pl-9">
            {stop.items.map((item) => {
              const gone = item.status === "falta" || item.status === "cancelado";
              const detail = lineDetail(item);
              return (
                <li key={item.id} className={`flex justify-between gap-2 text-sm ${gone ? "text-muted-foreground" : "text-foreground"}`}>
                  <span className={gone ? "line-through" : ""}>
                    {item.quantity > 1 ? `${item.quantity} × ` : ""}
                    {item.name}
                    {detail ? `, ${detail}` : ""}
                  </span>
                  <span className="shrink-0 tabular-nums">{item.status === "falta" ? "No hubo" : formatPesos(item.total)}</span>
                </li>
              );
            })}
          </ul>
          {stop.seals.length ? <p className="pl-9 text-xs text-muted-foreground">Sello {stop.seals.join(", ")}</p> : null}
        </div>
      ))}
      {request.total !== request.placedTotal ? (
        <div className="border-t border-border-soft pt-3">
          <p className="flex justify-between font-bold">
            <span>Ahora pagas</span>
            <span className="tabular-nums">{formatPesos(request.total)}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            Antes {formatPesos(request.placedTotal)}.{request.change ? ` Con ${formatPesos(request.cashWith ?? 0)} te dan ${formatPesos(request.change)} de cambio.` : ""}
          </p>
        </div>
      ) : null}
      {missing.length ? <p className="text-xs text-muted-foreground">Elegiste «{IF_MISSING_LABEL[missing[0].ifMissing]}» si algo no había.</p> : null}
    </section>
  );
}
