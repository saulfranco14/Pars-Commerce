import { formatPeso } from "@/lib/formatPeso";
import { weekdayOf } from "@/features/ventas/helpers/commercialCalendar";

import type { ZoneSnapshot } from "@/features/zona/interfaces/zone";
import type {
  DailyMinimum,
  ExpensesInput,
  GuideStep,
  OutsideContext,
  ReportCause,
  ReportNarrative,
  ReportTask,
  SalesNumbers,
  TaskReview,
} from "@/features/ventas/interfaces/weekReport";

const WEEKDAY = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

export function weekdayName(date: string): string {
  return WEEKDAY[weekdayOf(date)];
}

function hours(fromHour: number, toHour: number): string {
  return `de ${fromHour} a ${toHour}`;
}

/** Fixed costs over what each sale leaves, spread over the days it opens: what the business must sell a day not to lose. */
export function dailyMinimum(expenses: ExpensesInput, sales: SalesNumbers): DailyMinimum {
  const margin = Math.max(0.05, 1 - expenses.costRatio);
  const minimum = Math.ceil(expenses.monthlyFixed / margin / expenses.openDays);
  const averageDaily = sales.recordedDays ? Math.round(sales.total / sales.recordedDays) : 0;
  return { ...expenses, dailyMinimum: minimum, averageDaily, gap: Math.max(0, minimum - averageDaily) };
}

export interface DiagnosisInput {
  sales: SalesNumbers;
  zone: ZoneSnapshot | null;
  productPrices: Record<string, number>;
}

/**
 * The «por qué» in the order of the viability rules: what was registered, stock, unpaid orders,
 * people against ticket, hours and products; the outside world last and only as «coincide».
 */
export function diagnose({ sales, zone, productPrices }: DiagnosisInput): ReportCause[] {
  const causes: ReportCause[] = [];
  if (!sales.orders && !sales.previousOrders) return causes;
  const fell = sales.change != null && sales.change < 0;

  if (sales.recordedDays < sales.elapsedDays - 1) {
    causes.push({
      id: "registro", level: "probable", source: "ventas", controllable: true, amount: null,
      text: `Solo hay ventas registradas ${sales.recordedDays} de ${sales.elapsedDays} días. Si abrió los otros, esas ventas no están en Tlaco.`,
      short: "faltan días por registrar",
    });
  } else if (fell) {
    causes.push({ id: "registro", level: "descartado", source: "ventas", controllable: true, amount: null, text: `Registró ventas ${sales.recordedDays} de ${sales.elapsedDays} días.`, short: "" });
  }

  for (const product of sales.soldOut) {
    if (product.previousUnits <= product.units) continue;
    const lost = product.previousUnits - product.units;
    const price = productPrices[product.productId];
    causes.push({
      id: `agotado:${product.productId}`, level: "probable", source: "ventas", controllable: true,
      amount: price ? Math.round(lost * price) : null,
      text: `Se le acabó ${product.name} el ${weekdayName(product.date)}: vendió ${product.units} contra ${product.previousUnits} la semana anterior${price ? `, unos ${formatPeso(lost * price)} menos` : ""}.`,
      short: `se le acabó ${product.name}`,
    });
  }

  if (sales.unpaid.count) {
    causes.push({
      id: "sin-pagar", level: "probable", source: "ventas", controllable: true, amount: Math.round(sales.unpaid.total),
      text: `${sales.unpaid.count === 1 ? "1 pedido quedó" : `${sales.unpaid.count} pedidos quedaron`} sin pagar, por ${formatPeso(sales.unpaid.total)}.`,
      short: sales.unpaid.count === 1 ? "un pedido sin pagar" : `${sales.unpaid.count} pedidos sin pagar`,
    });
  }

  if (sales.previousOrders && sales.ticket != null && sales.previousTicket != null) {
    const fewer = sales.previousOrders - sales.orders;
    if (fewer > 0 && sales.ticket >= sales.previousTicket) {
      causes.push({ id: "clientes", level: "probable", source: "calculo", controllable: false, amount: null, text: `Vinieron ${fewer} clientes menos, pero cada uno gastó más (${formatPeso(sales.ticket)} contra ${formatPeso(sales.previousTicket)}): bajó la gente, no el gasto.`, short: "vino menos gente" });
    } else if (fewer <= 0 && sales.ticket < sales.previousTicket * 0.9) {
      causes.push({ id: "clientes", level: "probable", source: "calculo", controllable: false, amount: null, text: `Vinieron ${fewer < 0 ? `${-fewer} clientes más` : "los mismos clientes"}, pero cada uno gastó menos (${formatPeso(sales.ticket)} contra ${formatPeso(sales.previousTicket)}).`, short: "cada cliente gastó menos" });
    } else if (fewer < 0 && !fell) {
      causes.push({ id: "clientes", level: "probable", source: "calculo", controllable: false, amount: null, text: `Vinieron ${-fewer} clientes más que la semana anterior.`, short: "vino más gente" });
    }
  }

  const newPlace = zone?.newPlaces[0];
  if (sales.hourDrop) {
    const window = hours(sales.hourDrop.fromHour, sales.hourDrop.toHour);
    const lost = sales.hourDrop.previousOrders - sales.hourDrop.orders;
    causes.push(newPlace
      ? { id: "horario", level: "coincide", source: "maps", controllable: false, amount: null, text: `${lost} ventas menos ${window} h, justo cuando abrió ${newPlace.name} a ${newPlace.distanceM} m.`, short: `abrió ${newPlace.name} cerca` }
      : { id: "horario", level: "probable", source: "ventas", controllable: false, amount: null, text: `${lost} ventas menos ${window} h que la semana anterior.`, short: `bajaron las ventas ${window} h` });
  } else if (newPlace && fell) {
    causes.push({ id: "competencia", level: "coincide", source: "maps", controllable: false, amount: null, text: `Apareció ${newPlace.name} a ${newPlace.distanceM} m. Coincide; no sabemos si le quitó clientes.`, short: `abrió ${newPlace.name} cerca` });
  }

  const soldOutIds = new Set(sales.soldOut.map((product) => product.productId));
  const move = sales.products.find((product) => !soldOutIds.has(product.productId) && (fell ? product.units < product.previousUnits * 0.6 : product.units > product.previousUnits * 1.3));
  if (move) {
    causes.push({
      id: `producto:${move.productId}`, level: "probable", source: "ventas", controllable: false, amount: null,
      text: `${move.name} ${move.units < move.previousUnits ? "bajó" : "subió"} de ${move.previousUnits} a ${move.units} piezas.`,
      short: `${move.name} ${move.units < move.previousUnits ? "vendió menos" : "vendió más"}`,
    });
  }

  for (const day of sales.lowDays.slice(0, 2)) {
    causes.push({
      id: `dia:${day.date}`, level: "coincide", source: "ventas", controllable: false, amount: null,
      text: `El ${weekdayName(day.date)} vendió ${formatPeso(day.total)} contra ${formatPeso(day.previous)}.${day.coincides.length ? ` Coincide con ${day.coincides.join(" y ")}.` : ""}`,
      short: `el ${weekdayName(day.date)} vendió poco`,
    });
  }

  // What the business can fix goes first; within each group, the biggest amount.
  return causes.sort((a, b) => Number(b.level !== "descartado") - Number(a.level !== "descartado") || Number(b.controllable && b.level === "probable") - Number(a.controllable && a.level === "probable") || (b.amount ?? 0) - (a.amount ?? 0));
}

export interface TaskInput {
  sales: SalesNumbers;
  tenantSlug: string;
}

/** One task per week, aimed at the first thing the business controls. */
export function proposeTask({ sales, tenantSlug }: TaskInput): ReportTask | null {
  const base = `/dashboard/${encodeURIComponent(tenantSlug)}`;
  if (!sales.orders && !sales.previousOrders) {
    return {
      id: "registrar", text: "Registre cada venta en Tlaco esta semana", criterion: "El lunes revisamos si quedaron ventas registradas cada día que abrió.",
      steps: ["Cobre con Tlaco o registre la venta al momento.", "Así el reporte puede compararla con la semana siguiente."],
      action: { label: "Vender", href: `${base}/ordenes` }, metric: { kind: "orders", target: 1 },
    };
  }
  const soldOut = sales.soldOut.find((product) => product.previousUnits > product.units);
  if (soldOut) {
    return {
      id: `stock:${soldOut.productId}`, text: `Tenga ${soldOut.name} todos los días`, criterion: `El lunes revisamos si volvió a vender ${soldOut.previousUnits} o más.`,
      steps: [`Suba la existencia de ${soldOut.name} en Productos.`, "Avise en su Estado que ya lo tiene."],
      action: { label: "Productos", href: `${base}/productos` }, metric: { kind: "product_units", productId: soldOut.productId, name: soldOut.name, target: soldOut.previousUnits },
    };
  }
  if (sales.unpaid.count) {
    return {
      id: "cobrar", text: `Cobre ${sales.unpaid.count === 1 ? "el pedido pendiente" : `los ${sales.unpaid.count} pedidos pendientes`}`, criterion: "El lunes revisamos si quedaron pedidos sin pagar.",
      steps: ["Abra Pedidos y escriba a cada cliente.", "Mándele otra vez su link de pago."],
      action: { label: "Pedidos", href: `${base}/ordenes` }, metric: { kind: "unpaid", target: 0 },
    };
  }
  if (sales.recordedDays < sales.elapsedDays - 1) {
    return {
      id: "registro", text: "Registre todas sus ventas, también las de efectivo", criterion: `El lunes revisamos si hay ventas registradas los días que abrió.`,
      steps: ["Cobre con Tlaco o registre cada venta al momento."],
      action: { label: "Vender", href: `${base}/ordenes` }, metric: { kind: "orders", target: Math.max(sales.orders, sales.previousOrders) },
    };
  }
  if (sales.hourDrop) {
    const window = hours(sales.hourDrop.fromHour, sales.hourDrop.toHour);
    return {
      id: "horario", text: `Haga una promoción ${window} h`, criterion: `El lunes revisamos si volvió a ${sales.hourDrop.previousOrders} ventas en ese horario.`,
      steps: [`Arme un combo o descuento solo ${window} h.`, "Súbalo a su Estado un día antes."],
      action: { label: "Anuncio", href: `${base}/studio` }, metric: { kind: "orders", target: sales.previousOrders },
    };
  }
  if (sales.upcoming && sales.upcoming.inDays <= 14) {
    const target = Math.round(Math.max(sales.total, sales.previousTotal) * 1.1);
    return {
      id: `fecha:${sales.upcoming.start}`, text: `Prepare su promoción de ${sales.upcoming.label}`, criterion: `El lunes revisamos si vendió más de ${formatPeso(target)}.`,
      steps: ["Elija el producto que más vende.", "Haga su anuncio y súbalo unos días antes."],
      action: { label: "Anuncio", href: `${base}/studio` }, metric: { kind: "total", target },
    };
  }
  const target = Math.round(Math.max(sales.total, sales.previousTotal) * 1.1);
  const star = sales.products.find((product) => product.units >= product.previousUnits);
  return {
    id: "crecer", text: star ? `Anuncie ${star.name}, lo que más le crece` : "Anuncie su producto estrella", criterion: `El lunes revisamos si vendió más de ${formatPeso(target)}.`,
    steps: ["Haga un anuncio con su precio.", "Compártalo en su Estado dos veces en la semana."],
    action: { label: "Anuncio", href: `${base}/studio` }, metric: { kind: "total", target },
  };
}

/** Last week's task against this week's numbers. It coincides; it never proves the task did it. */
export function reviewTask(task: ReportTask | null, sales: SalesNumbers): TaskReview | null {
  if (!task) return null;
  const metric = task.metric;
  let result: string, met: boolean;
  if (metric.kind === "product_units") {
    const units = sales.products.find((product) => product.productId === metric.productId)?.units
      ?? sales.soldOut.find((product) => product.productId === metric.productId)?.units ?? 0;
    met = units >= metric.target;
    result = `Vendió ${units} de ${metric.name}; la meta era ${metric.target}.`;
  } else if (metric.kind === "orders") {
    met = sales.orders >= metric.target;
    result = `Tuvo ${sales.orders} ventas; la meta era ${metric.target}.`;
  } else if (metric.kind === "total") {
    met = sales.total >= metric.target;
    result = `Vendió ${formatPeso(sales.total)}; la meta era ${formatPeso(metric.target)}.`;
  } else {
    met = sales.unpaid.count === 0;
    result = met ? "No quedaron pedidos sin pagar." : `Quedan ${sales.unpaid.count} pedidos sin pagar.`;
  }
  return { text: `La semana pasada: ${task.text.charAt(0).toLowerCase()}${task.text.slice(1)}.`, result: met ? `${result} Coincide con la tarea; no prueba que fue por ella.` : result, met };
}

function percent(sales: SalesNumbers): string {
  if (sales.change == null) return "";
  return sales.change < 0 ? `, un ${Math.abs(sales.change)}% menos` : sales.change > 0 ? `, un ${sales.change}% más` : ", igual que la semana anterior";
}

/** The one-line verdict without the model, from the two first causes. */
export function fallbackNarrative(sales: SalesNumbers, causes: ReportCause[], zone: ZoneSnapshot | null): ReportNarrative {
  const reasons = causes.filter((cause) => cause.level !== "descartado" && cause.short).slice(0, 2).map((cause) => cause.short);
  if (!sales.orders && !sales.previousOrders) {
    return { verdict: "Todavía no hay ventas registradas para comparar.", sub: "Registre cada venta y el próximo lunes le decimos cómo le fue y por qué.", source: "reglas" };
  }
  const head = sales.change == null ? `Vendió ${formatPeso(sales.total)}` : sales.change < 0 ? `Bajó ${Math.abs(sales.change)}%` : sales.change > 0 ? `Subió ${sales.change}%` : "Vendió lo mismo";
  const newPlace = zone?.newPlaces[0];
  return {
    verdict: reasons.length ? `${head}: ${reasons.join(" y ")}.` : `${head} que la semana anterior.`,
    sub: newPlace && !reasons.some((reason) => reason.includes(newPlace.name)) ? `Además apareció ${newPlace.name} a ${newPlace.distanceM} m.` : "Su tarea de la semana está al final.",
    source: "reglas",
  };
}

/** The four screens of the guided reading. */
export function buildGuide(input: { sales: SalesNumbers; causes: ReportCause[]; task: ReportTask | null; zone: ZoneSnapshot | null; outside: OutsideContext | null }): GuideStep[] {
  const { sales, causes, task, zone, outside } = input;
  const steps: GuideStep[] = [];
  const top = causes.filter((cause) => cause.level !== "descartado");
  const people = causes.find((cause) => cause.id === "clientes");

  steps.push({
    key: "como", label: "Cómo le fue",
    title: sales.orders || sales.previousOrders ? `Vendió ${formatPeso(sales.total)}${percent(sales)}` : "Todavía no hay ventas registradas",
    line: people?.text ?? (sales.orders ? `Fueron ${sales.orders} ventas${sales.ticket ? ` de ${formatPeso(sales.ticket)} en promedio` : ""}.` : "Registre cada venta para poder compararla."),
    so: top[0] ? `Lo que más pesó: ${top[0].short}. Siga para ver por qué.` : "Siga para ver qué pasó en su zona.",
  });

  const newPlace = zone?.newPlaces[0];
  const outsideItem = outside?.items[0];
  if (newPlace) {
    steps.push({
      key: "afuera", label: "Qué cambió afuera", title: `Apareció ${newPlace.name} a ${newPlace.distanceM} m`,
      line: [newPlace.hours ? `Abre ${newPlace.hours}.` : null, newPlace.rating ? `${newPlace.rating} estrellas con ${newPlace.reviews ?? 0} opiniones.` : null, "Salió en Google Maps esta semana."].filter(Boolean).join(" "),
      so: "Compare su precio y su horario con los suyos.",
    });
  } else if (outsideItem) {
    steps.push({ key: "afuera", label: "Qué cambió afuera", title: outsideItem.title, line: outsideItem.detail, so: "Coincide con su semana; no sabemos si fue la causa." });
  } else if (sales.upcoming) {
    steps.push({ key: "afuera", label: "Qué viene", title: `Viene ${sales.upcoming.label} en ${sales.upcoming.inDays} días`, line: "Es buen momento para preparar una promoción.", so: "Súbala a su Estado unos días antes." });
  } else {
    steps.push({ key: "afuera", label: "Qué cambió afuera", title: "Su zona sigue igual", line: zone?.summary ? `${zone.summary.same1000} negocios de su giro a 1 km, igual que antes.` : "No encontramos cambios cerca de su negocio.", so: "Concéntrese en lo que sí controla." });
  }

  const controllable = top.filter((cause) => cause.controllable && cause.level === "probable");
  steps.push({
    key: "porque", label: "Por qué",
    title: controllable.length ? (controllable.length === 1 ? "Una cosa que usted controla" : `${Math.min(controllable.length, 3)} cosas que usted controla`) : top.length ? "Lo que pasó esta semana" : "Sin datos suficientes",
    line: top.length ? "" : "Registre sus ventas para que el próximo lunes podamos decirle por qué.",
    points: top.slice(0, 3).map((cause) => cause.text),
    so: controllable.length ? "Empiece por lo que usted controla. Lo demás lo vigilamos el próximo lunes." : "Lo que coincide no siempre es la causa: lo seguimos viendo cada lunes.",
  });

  if (task) steps.push({ key: "tarea", label: "Su tarea", title: task.text, line: task.criterion, so: task.steps.join(" ") });
  return steps;
}
