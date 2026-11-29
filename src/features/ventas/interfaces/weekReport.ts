import type { ZoneSnapshot } from "@/features/zona/interfaces/zone";

export interface CalendarDate {
  /** YYYY-MM-DD */
  date: string;
  label: string;
  /** Dates that move customers but are not a holiday (quincena) never become «lo que viene». */
  upcoming: boolean;
}

export interface WeekDay {
  date: string;
  total: number;
  /** Same weekday one week earlier, for the comparison. */
  previous: number;
}

export interface LowDay extends WeekDay {
  /** What the calendar had that day: it coincides, it is not the cause. */
  coincides: string[];
}

export interface UpcomingDate {
  label: string;
  start: string;
  end: string;
  /** Days from today until it starts. */
  inDays: number;
}

export interface WeekReport {
  /** The last 14 days, oldest first; the second half is «this week». */
  days: WeekDay[];
  total: number;
  previousTotal: number;
  /** Percent change against the previous 7 days; null without sales to compare. */
  change: number | null;
  lowDays: LowDay[];
  upcoming: UpcomingDate | null;
  giroLabel: string;
  place: string | null;
}

export interface OutsideItem {
  title: string;
  detail: string;
}

export interface OutsideSource {
  title: string;
  url: string;
}

/** What Gemini found outside the business that week, with the pages it read. */
export interface OutsideContext {
  items: OutsideItem[];
  sources: OutsideSource[];
  weekStart: string;
}

/** A product whose sales moved between the two weeks. */
export interface ProductMove {
  productId: string;
  name: string;
  units: number;
  previousUnits: number;
}

/** A tracked product that reached zero stock during the week. */
export interface SoldOutProduct {
  productId: string;
  name: string;
  /** First day it reached zero. */
  date: string;
  units: number;
  previousUnits: number;
}

/** The two-hour window where the number of sales fell the most. */
export interface HourDrop {
  fromHour: number;
  toHour: number;
  orders: number;
  previousOrders: number;
}

/** Everything the report says about the business's own sales, computed from its orders. */
export interface SalesNumbers extends WeekReport {
  orders: number;
  previousOrders: number;
  /** Average sale; null without sales. */
  ticket: number | null;
  previousTicket: number | null;
  bestDay: { date: string; total: number } | null;
  bestHours: { fromHour: number; toHour: number } | null;
  hourDrop: HourDrop | null;
  /** Days of the week with at least one sale registered. */
  recordedDays: number;
  /** Days of the week that are over (today counts once it is a refresh). */
  elapsedDays: number;
  products: ProductMove[];
  soldOut: SoldOutProduct[];
  unpaid: { count: number; total: number };
}

export interface ExpensesInput {
  monthlyFixed: number;
  /** Share of each sale that goes to the product itself, 0 to 0.95. */
  costRatio: number;
  openDays: number;
}

/** What the business needs to sell a day to cover its fixed costs. */
export interface DailyMinimum extends ExpensesInput {
  dailyMinimum: number;
  averageDaily: number;
  /** Positive when the week fell short of the minimum. */
  gap: number;
}

export type CauseLevel = "probable" | "coincide" | "descartado";
export type CauseSource = "ventas" | "calculo" | "maps" | "ia" | "inegi";

export interface ReportCause {
  id: string;
  level: CauseLevel;
  source: CauseSource;
  text: string;
  /** A few words for the one-line verdict («se le acabó el jugo verde»). */
  short: string;
  /** Pesos the cause roughly explains, when it can be measured. */
  amount: number | null;
  /** Something the business can fix itself (stock, unpaid orders), shown first. */
  controllable: boolean;
}

export interface ReportAction {
  label: string;
  href: string;
}

/** One measurable thing to do this week, reviewed next Monday. */
export interface ReportTask {
  id: string;
  text: string;
  criterion: string;
  steps: string[];
  action: ReportAction | null;
  metric: TaskMetric;
}

export type TaskMetric =
  | { kind: "product_units"; productId: string; name: string; target: number }
  | { kind: "orders"; target: number }
  | { kind: "total"; target: number }
  | { kind: "unpaid"; target: 0 };

export interface TaskReview {
  text: string;
  result: string;
  met: boolean;
}

/** One screen of the guided reading. */
export interface GuideStep {
  key: "como" | "afuera" | "porque" | "tarea";
  label: string;
  title: string;
  line: string;
  /** Numbered points under the line (the «por qué» screen). */
  points?: string[];
  so: string;
}

export interface ReportNarrative {
  verdict: string;
  sub: string;
  /** "ia" when the text came from the model and passed the number check. */
  source: "ia" | "reglas";
}

export interface ReportSource {
  label: string;
  detail: string;
}

export interface WeekReportPayload {
  version: 1;
  kind: "complete" | "numbers";
  period: { from: string; to: string };
  generatedAt: string;
  sales: SalesNumbers;
  minimum: DailyMinimum | null;
  zone: ZoneSnapshot | null;
  outside: OutsideContext | null;
  causes: ReportCause[];
  task: ReportTask | null;
  review: TaskReview | null;
  narrative: ReportNarrative;
  guide: GuideStep[];
  sources: ReportSource[];
  /** Sources that did not answer this time; never shown as zero. */
  failures: string[];
  /** For a numbers-only refresh: when the zone, causes and task were last built. */
  reusedFrom: string | null;
}

export interface WeekReportRow {
  id: string;
  weekStart: string;
  run: number;
  kind: "complete" | "numbers";
  createdAt: string;
  taskDoneAt: string | null;
  payload: WeekReportPayload;
}

/** What the Ventas screen loads: the newest ready report, the week's refreshes left and older Mondays. */
export interface WeekReportView {
  report: WeekReportRow | null;
  refreshesLeft: number;
  /** True while the next refresh brings a new «por qué». */
  nextIsComplete: boolean;
  building: boolean;
  history: Array<{ id: string; weekStart: string; period: { from: string; to: string }; total: number }>;
  located: boolean;
  hasExpenses: boolean;
}
