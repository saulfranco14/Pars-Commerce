"use client";
import {
  StudioHomeBanner,
  StudioHomeLink,
} from "@/features/studio/components/StudioHomeBanner";
import {
  WeekReportHomeBanner,
  WeekReportHomeLink,
} from "@/features/ventas/components/weekReport/WeekReportHomeBanner";
import { ProspectWelcomeCard } from "@/features/growth/components/welcome/ProspectWelcomeCard";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import useSWR from "swr";
import { PageHeader } from "@/components/admin/PageHeader";
import { PeriodSelector } from "@/components/admin/PeriodSelector";
import { pageHeaderCta } from "@/components/admin/actionButtonClasses";
import {
  useActiveTenant,
  useCanOpenSection,
  usePermission,
} from "@/stores/useTenantStore";
import { ORDER_PERMISSIONS } from "@/features/orders/constants/orderPermissions";
import { StatusBadge } from "@/components/orders/StatusBadge";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import {
  TableWrapper,
  tableHeaderRowClass,
  tableHeaderCellClass,
  tableHeaderCellRightClass,
  tableBodyRowClass,
  tableBodyCellClass,
  tableBodyCellMutedClass,
  tableBodyCellRightClass,
} from "@/components/ui/TableWrapper";
import { formatOrderDate } from "@/lib/formatDate";
import { publicSitePath } from "@/lib/publicSitePath";
import { swrFetcher } from "@/lib/swrFetcher";
import { mergeTicketSettings } from "@/types/ticketSettings";
import type { TicketSettings } from "@/types/ticketSettings";
import type { OrderListItem } from "@/types/orders";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Globe2,
  Plus,
  Repeat,
  ShoppingBag,
  Scissors,
  TrendingUp,
  Trophy,
  UserPlus,
  Wrench,
  X,
} from "lucide-react";
import { OrderCardMobile } from "@/components/orders/OrderCardMobile";
import { OrderFormSheet } from "@/features/orders/components/OrderFormSheet";
import { NewQuoteSheet } from "@/features/quotes/components/NewQuoteSheet";
import { ActiveTablesCard } from "@/features/qr/components/table/ActiveTablesCard";
import { useActiveTables } from "@/features/qr/hooks/useActiveTables";
import type {
  CatalogStats,
  SalesByItem,
} from "@/features/ventas/interfaces/dashboardStats";
import { getPeriodDates } from "@/features/ventas/helpers/periodDates";
import { salesByUser } from "@/features/ventas/helpers/salesByUser";
import { orderContentType } from "@/features/orders/helpers/orderContentType";
import { CatalogApprovalCard } from "@/features/catalog/components/CatalogApprovalCard";

type PaymentConnection = {
  provider: "mercadopago";
  status: "pending" | "connected" | "expired" | "revoked" | "failed";
};

const subscribeToNoBrowserEvents = () => () => {};

function FirstDashboardLaunch({
  tenantId,
  tenantSlug,
  sitePath,
  businessName,
  onCreateOrder,
}: {
  tenantId: string;
  tenantSlug: string;
  sitePath: string;
  businessName: string;
  onCreateOrder: () => void;
}) {
  const [dismissedInSession, setDismissedInSession] = useState(false);
  const [activeAction, setActiveAction] = useState(0);
  const storageKey = `tlaco:first-dashboard:${tenantId}`;
  const dismissedPreviously = useSyncExternalStore(
    subscribeToNoBrowserEvents,
    () => {
      try {
        return window.localStorage.getItem(storageKey) === "dismissed";
      } catch {
        return false;
      }
    },
    () => true,
  );

  function dismiss() {
    setDismissedInSession(true);
    try {
      window.localStorage.setItem(storageKey, "dismissed");
    } catch {
      // El recorrido sólo se oculta durante esta sesión si storage no está disponible.
    }
  }

  async function copyStore() {
    await navigator.clipboard.writeText(`${window.location.origin}${sitePath}`);
    setActiveAction(1);
  }

  if (dismissedPreviously || dismissedInSession) return null;

  const actionClass = (index: number) =>
    `group flex min-h-24 items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
      activeAction === index
        ? "border-accent bg-accent/5 shadow-sm"
        : "border-border bg-surface hover:border-accent/40"
    }`;

  return (
    <section
      className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5"
      aria-labelledby="negocio-listo-title"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Sitio publicado · pedidos activos
          </p>
          <h2
            id="negocio-listo-title"
            className="mt-1 text-xl font-bold tracking-tight text-foreground"
          >
            {businessName} ya está funcionando
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Estas son las cuatro acciones que usarás todos los días. Empieza por
            la resaltada.
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Cerrar recorrido inicial"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-border-soft hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onFocus={() => setActiveAction(0)}
          onClick={() => void copyStore()}
          className={actionClass(0)}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-white">
            <Globe2 className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-xs font-semibold text-muted-foreground">
              1. COMPARTIR
            </span>
            <span className="mt-1 block text-sm font-bold text-foreground">
              Copiar enlace de mi tienda
            </span>
          </span>
        </button>
        <Link
          href={`/dashboard/${tenantSlug}/ordenes`}
          onFocus={() => setActiveAction(1)}
          className={actionClass(1)}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <ClipboardList className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-xs font-semibold text-muted-foreground">
              2. ATENDER
            </span>
            <span className="mt-1 block text-sm font-bold text-foreground">
              Ver pedidos
            </span>
          </span>
        </Link>
        <button
          type="button"
          onFocus={() => setActiveAction(2)}
          onClick={onCreateOrder}
          className={actionClass(2)}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <CreditCard className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-xs font-semibold text-muted-foreground">
              3. COBRAR
            </span>
            <span className="mt-1 block text-sm font-bold text-foreground">
              Registrar una venta
            </span>
          </span>
        </button>
        <Link
          href={`/dashboard/${tenantSlug}/productos`}
          onFocus={() => setActiveAction(3)}
          className={actionClass(3)}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <ShoppingBag className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-xs font-semibold text-muted-foreground">
              4. EDITAR
            </span>
            <span className="mt-1 block text-sm font-bold text-foreground">
              Cambiar productos
            </span>
          </span>
        </Link>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-soft pt-4">
        <span className="text-xs font-medium text-muted-foreground">
          Acción {activeAction + 1} de 4
        </span>
        <button
          type="button"
          onClick={() =>
            activeAction === 3
              ? dismiss()
              : setActiveAction((current) => current + 1)
          }
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-accent hover:bg-accent/5"
        >
          {activeAction === 3 ? "Terminar recorrido" : "Ver siguiente"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}

function FirstSaleGuide({
  tenantSlug,
  catalogReady,
  catalogLoading,
  orderCreated,
  paymentsConnected,
  storePublished,
  onCreateOrder,
}: {
  tenantSlug: string;
  catalogReady: boolean;
  catalogLoading: boolean;
  orderCreated: boolean;
  paymentsConnected: boolean;
  storePublished: boolean;
  onCreateOrder: () => void;
}) {
  const completedSteps = [
    catalogReady,
    orderCreated,
    paymentsConnected,
    storePublished,
  ].filter(Boolean).length;
  const currentStep = !catalogReady
    ? 1
    : !orderCreated
      ? 2
      : !paymentsConnected
        ? 3
        : 4;
  const catalogLabel = catalogLoading
    ? "Revisando tu catálogo…"
    : catalogReady
      ? "Catálogo listo"
      : "Agrega lo que vendes";

  function stepClass(completed: boolean, active: boolean) {
    if (completed)
      return "border-emerald-200 bg-emerald-50 hover:border-emerald-300";
    if (active) return "border-accent bg-surface-raised shadow-sm";
    return "border-border bg-surface-raised hover:border-accent/40 hover:bg-surface";
  }

  function iconClass(completed: boolean, active: boolean) {
    if (completed) return "bg-emerald-500/10 text-emerald-700";
    if (active) return "bg-accent text-accent-foreground";
    return "bg-border-soft text-muted";
  }

  return (
    <section
      aria-labelledby="ruta-primera-venta"
      className="rounded-2xl border border-accent/20 bg-accent/5 p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Primeros pasos
          </p>
          <h2
            id="ruta-primera-venta"
            className="mt-1 text-lg font-bold tracking-tight text-foreground"
          >
            Tu ruta a la primera venta
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Configura lo esencial una vez y después opera todo desde Tlaco.
          </p>
        </div>
        <span className="inline-flex w-fit rounded-full border border-border bg-surface-raised px-2.5 py-1 text-xs font-medium text-muted-foreground">
          {completedSteps} de 4 listos
        </span>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Link
          href={`/dashboard/${tenantSlug}/productos`}
          className={`group flex min-h-25 items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 ${stepClass(catalogReady, currentStep === 1)}`}
        >
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconClass(catalogReady, currentStep === 1)}`}
          >
            {catalogReady ? (
              <CheckCircle2 className="h-5 w-5" aria-hidden />
            ) : (
              <ShoppingBag className="h-5 w-5" aria-hidden />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-muted-foreground">
              1. Catálogo
            </span>
            <span className="mt-0.5 block text-sm font-semibold text-foreground">
              {catalogLabel}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {catalogReady
                ? "Productos y servicios con precio e imagen."
                : "Crea o revisa lo que vas a vender."}
            </span>
          </span>
          <ArrowRight
            className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>

        <button
          type="button"
          onClick={onCreateOrder}
          className={`group flex min-h-25 items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${stepClass(orderCreated, currentStep === 2)}`}
        >
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconClass(orderCreated, currentStep === 2)}`}
          >
            {orderCreated ? (
              <CheckCircle2 className="h-5 w-5" aria-hidden />
            ) : (
              <ClipboardList className="h-5 w-5" aria-hidden />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-muted-foreground">
              2. Primera orden
            </span>
            <span className="mt-0.5 block text-sm font-semibold text-foreground">
              {orderCreated
                ? "Primera orden registrada"
                : "Registra una venta de prueba"}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {orderCreated
                ? "Ya conoces el flujo de venta."
                : "Agrega lo que vendes y conoce el flujo completo."}
            </span>
          </span>
          {orderCreated ? (
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden
            />
          ) : (
            <Plus className="h-4 w-4 shrink-0 text-accent" aria-hidden />
          )}
        </button>

        <Link
          href={`/dashboard/${tenantSlug}/configuracion?tab=cobros`}
          className={`group flex min-h-25 items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 ${stepClass(paymentsConnected, currentStep === 3)}`}
        >
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconClass(paymentsConnected, currentStep === 3)}`}
          >
            {paymentsConnected ? (
              <CheckCircle2 className="h-5 w-5" aria-hidden />
            ) : (
              <CreditCard className="h-5 w-5" aria-hidden />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-muted-foreground">
              3. Cobros digitales
            </span>
            <span className="mt-0.5 block text-sm font-semibold text-foreground">
              {paymentsConnected
                ? "Mercado Pago conectado"
                : "Conecta tu cuenta de Mercado Pago"}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {paymentsConnected
                ? "Las ventas web llegarán directo a la cuenta del negocio."
                : "Acepta el anexo y autoriza tu propia cuenta; Tlaco no recibe esos fondos."}
            </span>
          </span>
          <ArrowRight
            className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>

        <Link
          href={`/dashboard/${tenantSlug}/sitio-web`}
          className={`group flex min-h-25 items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 ${stepClass(storePublished, currentStep === 4)}`}
        >
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconClass(storePublished, currentStep === 4)}`}
          >
            {storePublished ? (
              <CheckCircle2 className="h-5 w-5" aria-hidden />
            ) : (
              <Globe2 className="h-5 w-5" aria-hidden />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-muted-foreground">
              4. Tienda web
            </span>
            <span className="mt-0.5 block text-sm font-semibold text-foreground">
              {storePublished
                ? "Tu tienda ya está publicada"
                : "Activa y comparte tu enlace"}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {storePublished
                ? "Configura su apariencia o abre tu sitio público."
                : "Actívala desde Sitio web cuando esté lista."}
            </span>
          </span>
          <ArrowRight
            className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </div>
    </section>
  );
}

function AssistedSetupGuide({
  tenantSlug,
  paymentsConnected,
}: {
  tenantSlug: string;
  paymentsConnected: boolean;
}) {
  return (
    <section
      className="rounded-2xl border border-accent/20 bg-accent/5 p-4 shadow-sm sm:p-5"
      aria-labelledby="alta-asistida"
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-accent">
        Alta asistida
      </p>
      <h2 id="alta-asistida" className="mt-1 text-lg font-bold text-foreground">
        Termina de activar tu negocio
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Puedes preparar todo con calma. Los cobros y pedidos reales se habilitan
        cuando completes esta revisión.
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <Link
          href={`/dashboard/${tenantSlug}/configuracion`}
          className="min-h-24 rounded-xl border border-border bg-surface p-3 transition-colors hover:border-accent/40"
        >
          <p className="text-xs font-semibold text-accent">
            1. Datos del negocio
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            Revisa contacto y horarios
          </p>
        </Link>
        <Link
          href={`/dashboard/${tenantSlug}/productos`}
          className="min-h-24 rounded-xl border border-border bg-surface p-3 transition-colors hover:border-accent/40"
        >
          <p className="text-xs font-semibold text-accent">2. Catálogo</p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            Confirma precios e inventario
          </p>
        </Link>
        <Link
          href={`/dashboard/${tenantSlug}/configuracion?tab=cobros`}
          className={`min-h-24 rounded-xl border p-3 transition-colors ${paymentsConnected ? "border-emerald-200 bg-emerald-50 hover:border-emerald-300" : "border-border bg-surface hover:border-accent/40"}`}
        >
          <p
            className={`text-xs font-semibold ${paymentsConnected ? "text-emerald-700" : "text-accent"}`}
          >
            3. Cobros del negocio
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {paymentsConnected
              ? "Mercado Pago ya está conectado"
              : "Conecta tu cuenta de Mercado Pago"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {paymentsConnected
              ? "Las ventas digitales se acreditarán directamente en tu cuenta."
              : "El dinero de tus ventas llega a tu cuenta, no a Tlaco."}
          </p>
        </Link>
      </div>
    </section>
  );
}

export default function DashboardPage() {
  const activeTenant = useActiveTenant();
  // Home is the first screen every role lands on: each block shows only to who can act on it.
  const can = usePermission();
  const canOpen = useCanOpenSection();
  const canSetup = can("settings.write");
  const canSeeMoney = can("money.read");
  const canSeeTables = can("qr.read");
  const canAssign = can(ORDER_PERMISSIONS.assign);
  const canTakeOrders = can(ORDER_PERMISSIONS.take);
  const canSeeCatalog = canOpen("productos");
  const canSeeSubscriptions = canOpen("suscripciones");
  const [period, setPeriod] = useState<
    "today" | "week" | "fortnight" | "month" | "cutoff"
  >("week");
  const [createOrderOpen, setCreateOrderOpen] = useState(false);
  const [createQuoteOpen, setCreateQuoteOpen] = useState(false);
  const [quoteMessage, setQuoteMessage] = useState<string | null>(null);
  const [ordersCreatedByTenant, setOrdersCreatedByTenant] = useState<
    Record<string, boolean>
  >({});

  // Fetch the last cutoff to use as date_from when period === "cutoff"
  const cutoffsKey =
    activeTenant?.id != null
      ? `/api/sales-cutoffs?tenant_id=${encodeURIComponent(activeTenant.id)}`
      : null;
  const { data: cutoffsData } = useSWR<{ period_end: string }[]>(
    cutoffsKey,
    swrFetcher,
    { fallbackData: [] },
  );
  const lastCutoffEnd =
    Array.isArray(cutoffsData) && cutoffsData.length > 0
      ? cutoffsData[0].period_end.slice(0, 10)
      : null;

  const { dateFrom, dateTo } =
    period === "cutoff" && lastCutoffEnd
      ? {
          dateFrom: lastCutoffEnd,
          dateTo: new Date().toISOString().slice(0, 10),
        }
      : getPeriodDates(period === "cutoff" ? "month" : period);

  const ordersKey =
    activeTenant?.id != null
      ? `/api/orders?tenant_id=${encodeURIComponent(activeTenant.id)}&date_from=${dateFrom}&date_to=${dateTo}`
      : null;
  const { data: ordersData, isLoading: salesLoading } = useSWR<OrderListItem[]>(
    ordersKey,
    swrFetcher,
    { fallbackData: [] },
  );
  const orders = Array.isArray(ordersData) ? ordersData : [];

  const salesByItemKey =
    activeTenant?.id != null
      ? `/api/dashboard-sales-by-item?tenant_id=${encodeURIComponent(activeTenant.id)}&date_from=${dateFrom}&date_to=${dateTo}`
      : null;
  const { data: salesByItemData, isLoading: salesByItemLoading } =
    useSWR<SalesByItem>(salesByItemKey, swrFetcher, {
      fallbackData: { products: [], services: [] },
    });
  const salesByItem =
    salesByItemData &&
    Array.isArray(salesByItemData.products) &&
    Array.isArray(salesByItemData.services)
      ? salesByItemData
      : { products: [], services: [] };

  const statsKey =
    activeTenant?.id != null
      ? `/api/dashboard-stats?tenant_id=${encodeURIComponent(activeTenant.id)}`
      : null;
  const { data: catalogStats, isLoading: catalogLoading } =
    useSWR<CatalogStats | null>(statsKey, swrFetcher);

  const subsKey =
    activeTenant?.id != null
      ? `/api/subscriptions?tenant_id=${encodeURIComponent(activeTenant.id)}&status=active`
      : null;
  const { data: activeSubs } = useSWR<
    {
      id: string;
      charge_amount: number;
      type: string;
      frequency: number;
      frequency_type: string;
    }[]
  >(subsKey, swrFetcher, { fallbackData: [], revalidateOnFocus: false });
  const activeSubsList = Array.isArray(activeSubs) ? activeSubs : [];
  const activeSubsCount = activeSubsList.length;
  const mrr = activeSubsList.reduce((sum, s) => {
    const monthlyAmount =
      s.frequency_type === "weeks"
        ? (s.charge_amount * 4) / s.frequency
        : s.charge_amount / s.frequency;
    return sum + monthlyAmount;
  }, 0);

  const activeTables = useActiveTables(activeTenant?.id ?? null);

  useEffect(() => {
    if (!activeTenant?.id || orders.length === 0) return;
    setOrdersCreatedByTenant((current) => {
      if (current[activeTenant.id]) return current;
      const next = { ...current, [activeTenant.id]: true };
      try {
        window.localStorage.setItem(
          `tlaco:onboarding:first-order:${activeTenant.id}`,
          "true",
        );
      } catch {
        // La guía sigue funcionando en esta sesión si el navegador bloquea storage.
      }
      return next;
    });
  }, [activeTenant?.id, orders.length]);

  useEffect(() => {
    if (!activeTenant?.id || ordersCreatedByTenant[activeTenant.id]) return;
    try {
      if (
        window.localStorage.getItem(
          `tlaco:onboarding:first-order:${activeTenant.id}`,
        ) === "true"
      ) {
        setOrdersCreatedByTenant((current) => ({
          ...current,
          [activeTenant.id]: true,
        }));
      }
    } catch {
      // No impedir la experiencia si storage no está disponible.
    }
  }, [activeTenant?.id, ordersCreatedByTenant]);

  const paymentConnectionsKey = activeTenant
    ? `/api/payment-providers/connections?tenant_id=${encodeURIComponent(activeTenant.id)}`
    : null;
  const { data: paymentConnections = [] } = useSWR<PaymentConnection[]>(
    paymentConnectionsKey,
    swrFetcher,
    { fallbackData: [] },
  );
  const paymentsConnected = paymentConnections.some(
    (connection) =>
      connection.provider === "mercadopago" &&
      connection.status === "connected",
  );

  if (!activeTenant) {
    return null;
  }

  const ticketOptions = mergeTicketSettings(
    (activeTenant.settings as Record<string, unknown>)?.ticket as
      | TicketSettings
      | undefined,
  );
  const logoUrl = activeTenant.logo_url ?? null;

  const recent = orders.slice(0, 5);
  const byStatus = orders.reduce<Record<string, number>>((acc, o) => {
    acc[o.status] = (acc[o.status] ?? 0) + 1;
    return acc;
  }, {});

  const totalSold = orders
    .filter((o) => o.status === "paid" || o.status === "completed")
    .reduce((sum, o) => sum + Number(o.total), 0);

  const activeOrders = orders.filter((o) =>
    ["assigned", "in_progress"].includes(o.status),
  ).length;

  const unassignedCount = orders.filter(
    (o) => ["draft", "assigned"].includes(o.status) && !o.assigned_to,
  ).length;

  const userSales = salesByUser(orders);

  const periodLabel =
    period === "today"
      ? "Hoy"
      : period === "week"
        ? "Últimos 7 días"
        : period === "fortnight"
          ? "Últimos 15 días"
          : period === "cutoff"
            ? lastCutoffEnd
              ? `Desde corte ${lastCutoffEnd}`
              : "Últimos 30 días"
            : "Últimos 30 días";
  const needsAttention = unassignedCount > 0 || activeOrders > 0;
  const catalogReady =
    (catalogStats?.products_count ?? 0) + (catalogStats?.services_count ?? 0) >
    0;
  const orderCreated =
    orders.length > 0 || ordersCreatedByTenant[activeTenant.id] === true;
  const storePublished = activeTenant.public_store_enabled === true;
  const assistedSettings = activeTenant.settings as
    | Record<string, unknown>
    | null
    | undefined;
  const onboardingSettings =
    (assistedSettings?.onboarding as Record<string, unknown> | null) ?? {};
  const preparationComplete = onboardingSettings.status === "active";
  const showFirstSaleGuide =
    !preparationComplete &&
    (!catalogReady || !orderCreated || !paymentsConnected || !storePublished);
  const isAssistedOnboarding = assistedSettings?.assisted_onboarding === true;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-auto">
      <div className="space-y-5 pb-8 sm:pb-10">
        <ProspectWelcomeCard />
        <StudioHomeBanner />
        <WeekReportHomeBanner />
        <div className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
          <PageHeader title={activeTenant.name} description={periodLabel} />
          <StudioHomeLink />
          <WeekReportHomeLink />

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <PeriodSelector
              value={period}
              onChange={(v) => setPeriod(v as typeof period)}
              options={[
                { value: "today", label: "Hoy" },
                { value: "week", label: "Semana" },
                { value: "fortnight", label: "Quincena" },
                { value: "month", label: "Mes" },
                {
                  value: "cutoff",
                  label: lastCutoffEnd ? "Último corte" : "Sin cortes",
                  disabled: !lastCutoffEnd,
                },
              ]}
            />
            {canTakeOrders && (
              <>
                <button
                  type="button"
                  onClick={() => setCreateOrderOpen(true)}
                  className={`${pageHeaderCta} whitespace-nowrap`}
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden />
                  Nueva Orden
                </button>
                <button
                  type="button"
                  onClick={() => setCreateQuoteOpen(true)}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-bold text-foreground transition-colors hover:border-accent/40 hover:bg-accent/5 sm:w-auto"
                >
                  <ClipboardList
                    className="h-4 w-4 shrink-0 text-accent"
                    aria-hidden
                  />
                  Nueva cotización
                </button>
              </>
            )}
          </div>
        </div>

        {quoteMessage && (
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {quoteMessage}
          </p>
        )}

        {canSetup && preparationComplete && (
          <FirstDashboardLaunch
            tenantId={activeTenant.id}
            tenantSlug={activeTenant.slug}
            sitePath={publicSitePath(activeTenant)}
            businessName={activeTenant.name}
            onCreateOrder={() => setCreateOrderOpen(true)}
          />
        )}

        {canSetup && activeTenant.catalog_review_status === "pending" && (
          <CatalogApprovalCard
            tenantId={activeTenant.id}
            tenantSlug={activeTenant.slug}
            businessName={activeTenant.name}
            productCount={catalogStats?.products_count ?? 0}
            serviceCount={catalogStats?.services_count ?? 0}
          />
        )}

        {canSeeMoney && period === "cutoff" && lastCutoffEnd && (
          <div className="flex items-start gap-3 rounded-xl border border-accent/30 bg-accent/5 px-4 py-3">
            <Scissors className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                Viendo desde el último corte
              </p>
              <p className="text-xs text-muted-foreground">
                Datos desde el{" "}
                {new Date(lastCutoffEnd).toLocaleDateString("es-MX", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
                . Todo lo anterior ya fue contabilizado en ese corte.
              </p>
            </div>
          </div>
        )}

        {canSetup && isAssistedOnboarding && (
          <AssistedSetupGuide
            tenantSlug={activeTenant.slug}
            paymentsConnected={paymentsConnected}
          />
        )}

        {canSetup && showFirstSaleGuide && !isAssistedOnboarding && (
          <FirstSaleGuide
            tenantSlug={activeTenant.slug}
            catalogReady={catalogReady}
            catalogLoading={catalogLoading}
            orderCreated={orderCreated}
            paymentsConnected={paymentsConnected}
            storePublished={storePublished}
            onCreateOrder={() => setCreateOrderOpen(true)}
          />
        )}

        {needsAttention && (
          <section aria-labelledby="atender-ahora">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2
                id="atender-ahora"
                className="text-sm font-semibold uppercase tracking-wider text-muted"
              >
                Atiende ahora
              </h2>
              <Link
                href={`/dashboard/${activeTenant.slug}/ordenes`}
                className="text-xs font-medium text-muted hover:text-foreground"
              >
                Ver órdenes <ArrowRight className="inline h-3 w-3" />
              </Link>
            </div>
            <Link
              href={`/dashboard/${activeTenant.slug}/ordenes`}
              className="flex cursor-pointer items-center gap-3 rounded-2xl border border-border bg-surface p-3 shadow-sm transition-colors duration-200 hover:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2"
            >
              <div
                className={`grid flex-1 gap-2 ${
                  activeOrders > 0 && unassignedCount > 0
                    ? "grid-cols-2"
                    : "grid-cols-1"
                }`}
              >
                {activeOrders > 0 && (
                  <div className="flex items-center gap-2.5 rounded-xl bg-amber-50 px-3 py-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                      <Clock className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-lg font-bold leading-none tabular-nums text-amber-800">
                        {activeOrders}
                      </p>
                      <p className="text-[11px] font-medium text-amber-700">
                        en progreso
                      </p>
                    </div>
                  </div>
                )}
                {canAssign && unassignedCount > 0 && (
                  <div className="flex items-center gap-2.5 rounded-xl bg-border-soft/60 px-3 py-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-border-soft text-muted-foreground">
                      <UserPlus className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-lg font-bold leading-none tabular-nums text-foreground">
                        {unassignedCount}
                      </p>
                      <p className="text-[11px] font-medium text-muted-foreground">
                        sin asignar
                      </p>
                    </div>
                  </div>
                )}
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
            </Link>
          </section>
        )}

        {/* Hidden entirely when no table has a customer connected right now —
            an idle dashboard has no business showing an empty section. */}
        {canSeeTables && activeTables.tables.length > 0 && (
          <ActiveTablesCard
            tables={activeTables.tables}
            tenantSlug={activeTenant.slug}
          />
        )}

        {canSeeMoney && (
          <section>
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
                Ventas
              </h2>
              <span className="text-xs text-muted">{periodLabel}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Link
                href={`/dashboard/${activeTenant.slug}/ordenes`}
                className="block cursor-pointer rounded-xl border border-border bg-surface-raised p-4 transition-colors duration-200 hover:bg-border-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted">
                    Total vendido
                  </p>
                  <TrendingUp className="h-4 w-4 text-accent" />
                </div>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
                  ${totalSold.toFixed(2)}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Cobrado · Ver órdenes{" "}
                  <ArrowRight className="inline h-3 w-3" />
                </p>
              </Link>
              <Link
                href={`/dashboard/${activeTenant.slug}/ordenes?status=in_progress`}
                className="block cursor-pointer rounded-xl border border-border bg-surface-raised p-4 transition-colors duration-200 hover:bg-border-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted">Activas</p>
                  <Clock className="h-4 w-4 text-amber-500" />
                </div>
                <p className="mt-1.5 text-xl font-bold tabular-nums text-foreground">
                  {activeOrders}
                </p>
                <p className="mt-0.5 text-xs text-muted">En progreso</p>
              </Link>
              <Link
                href={`/dashboard/${activeTenant.slug}/ordenes?status=completed`}
                className="block cursor-pointer rounded-xl border border-border bg-surface-raised p-4 transition-colors duration-200 hover:bg-border-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted">Completadas</p>
                  <div className="h-2 w-2 rounded-full bg-accent" />
                </div>
                <p className="mt-1.5 text-xl font-bold tabular-nums text-foreground">
                  {byStatus.completed ?? 0}
                </p>
                <p className="mt-0.5 text-xs text-muted">Para cobro</p>
              </Link>
              <Link
                href={`/dashboard/${activeTenant.slug}/ordenes`}
                className="block cursor-pointer rounded-xl border border-border bg-surface-raised p-4 transition-colors duration-200 hover:bg-border-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted">
                    Total órdenes
                  </p>
                  <ClipboardList className="h-4 w-4 text-muted" />
                </div>
                <p className="mt-1.5 text-xl font-bold tabular-nums text-foreground">
                  {orders.length}
                </p>
                <p className="mt-0.5 text-xs text-muted">En el período</p>
              </Link>
            </div>
          </section>
        )}

        {canSeeCatalog && (
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">
              Catálogo
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4">
              <Link
                href={`/dashboard/${activeTenant.slug}/productos`}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface-raised p-4 transition-colors duration-200 hover:bg-border-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-border-soft text-muted">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-muted">Productos</p>
                  <p className="text-lg font-bold tabular-nums text-foreground">
                    {catalogLoading ? "—" : (catalogStats?.products_count ?? 0)}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
              <Link
                href={`/dashboard/${activeTenant.slug}/servicios`}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface-raised p-4 transition-colors duration-200 hover:bg-border-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-border-soft text-accent">
                  <Wrench className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-muted">Servicios</p>
                  <p className="text-lg font-bold tabular-nums text-foreground">
                    {catalogLoading ? "—" : (catalogStats?.services_count ?? 0)}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
            </div>
          </section>
        )}

        {canSeeSubscriptions && activeSubsCount > 0 && (
          <section>
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
                Suscripciones activas
              </h2>
              <Link
                href={`/dashboard/${activeTenant.slug}/suscripciones`}
                className="text-xs font-medium text-muted hover:text-foreground"
              >
                Ver todas <ArrowRight className="inline h-3 w-3" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Link
                href={`/dashboard/${activeTenant.slug}/suscripciones`}
                className="block cursor-pointer rounded-xl border border-border bg-surface-raised p-4 transition-colors duration-200 hover:bg-border-soft/40"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted">MRR estimado</p>
                  <TrendingUp className="h-4 w-4 text-accent" />
                </div>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
                  ${mrr.toFixed(2)}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Ingreso recurrente mensual
                </p>
              </Link>
              <Link
                href={`/dashboard/${activeTenant.slug}/suscripciones`}
                className="block cursor-pointer rounded-xl border border-border bg-surface-raised p-4 transition-colors duration-200 hover:bg-border-soft/40"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted">Activas</p>
                  <Repeat className="h-4 w-4 text-accent" />
                </div>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
                  {activeSubsCount}
                </p>
                <p className="mt-0.5 text-xs text-muted">Suscripciones</p>
              </Link>
            </div>
          </section>
        )}

        {canAssign && unassignedCount > 0 && (
          <Link
            href={`/dashboard/${activeTenant.slug}/ordenes`}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-amber-200/80 bg-amber-50/80 p-4 text-amber-900 transition-colors duration-200 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 sm:p-4"
          >
            <UserPlus className="h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-medium">
                {unassignedCount} orden{unassignedCount !== 1 ? "es" : ""} sin
                asignar
              </p>
              <p className="text-sm text-amber-800/90">
                Asigna a un miembro del equipo para dar seguimiento.
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-amber-600" />
          </Link>
        )}

        {canSeeMoney && userSales.length > 0 && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted">
              <Trophy className="h-4 w-4 text-amber-500" />
              Ventas por usuario
            </h2>
            <TableWrapper>
              <table className="w-full text-sm">
                <thead>
                  <tr className={tableHeaderRowClass}>
                    <th className={tableHeaderCellClass}>#</th>
                    <th className={tableHeaderCellClass}>Usuario</th>
                    <th className={tableHeaderCellRightClass}>Órdenes</th>
                    <th className={tableHeaderCellRightClass}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {userSales.slice(0, 8).map((u, i) => (
                    <tr
                      key={u.id}
                      className={
                        i === 0
                          ? "bg-amber-50/40 font-medium"
                          : tableBodyRowClass
                      }
                    >
                      <td className={tableBodyCellClass}>
                        <span
                          className={
                            i === 0
                              ? "inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-200/80 text-xs font-bold text-amber-900"
                              : "text-muted"
                          }
                        >
                          {i + 1}
                        </span>
                      </td>
                      <td className={tableBodyCellClass}>{u.name}</td>
                      <td className={`${tableBodyCellMutedClass} text-right`}>
                        {u.count}
                      </td>
                      <td className={tableBodyCellRightClass}>
                        ${u.total.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {totalSold > 0 && userSales.length > 0 && (
                <div className="border-t border-border-soft px-4 py-2 text-xs text-muted sm:px-6">
                  El líder del período es{" "}
                  <strong className="text-muted-foreground">
                    {userSales[0].name}
                  </strong>{" "}
                  con {((userSales[0].total / totalSold) * 100).toFixed(0)}% del
                  total.
                </div>
              )}
            </TableWrapper>
          </section>
        )}

        {canSeeMoney && (
          <section
            className={
              salesByItem.products.length > 0 && salesByItem.services.length > 0
                ? "grid gap-4 lg:grid-cols-2"
                : ""
            }
          >
            {!salesByItemLoading &&
            salesByItem.products.length === 0 &&
            salesByItem.services.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface-raised px-4 py-3 text-center text-sm text-muted">
                Sin ventas de productos ni servicios en el período.
              </div>
            ) : (
              <>
                {(salesByItem.products.length > 0 || salesByItemLoading) && (
                  <div
                    className={
                      salesByItem.products.length === 0 &&
                      salesByItem.services.length > 0
                        ? "hidden"
                        : ""
                    }
                  >
                    <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted">
                      <ShoppingBag className="h-4 w-4" />
                      Lo más vendido: Productos
                    </h2>
                    <TableWrapper>
                      {salesByItemLoading ? (
                        <LoadingBlock message="Cargando productos…" />
                      ) : salesByItem.products.length === 0 ? (
                        <div className="p-4 text-center text-sm text-muted">
                          Sin ventas de productos en el período.
                        </div>
                      ) : (
                        <table className="min-w-full">
                          <thead>
                            <tr className={tableHeaderRowClass}>
                              <th className={tableHeaderCellClass}>Producto</th>
                              <th className={tableHeaderCellRightClass}>
                                Cant.
                              </th>
                              <th className={tableHeaderCellRightClass}>
                                Total
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {salesByItem.products.map((row, i) => (
                              <tr
                                key={row.id}
                                className={
                                  i === 0
                                    ? "bg-border-soft/60"
                                    : tableBodyRowClass
                                }
                              >
                                <td className={tableBodyCellClass}>
                                  {row.name}
                                </td>
                                <td
                                  className={`${tableBodyCellMutedClass} text-right`}
                                >
                                  {row.quantity}
                                </td>
                                <td className={tableBodyCellRightClass}>
                                  ${row.total.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </TableWrapper>
                  </div>
                )}
                {(salesByItem.services.length > 0 || salesByItemLoading) && (
                  <div
                    className={
                      salesByItem.services.length === 0 &&
                      salesByItem.products.length > 0
                        ? "hidden"
                        : ""
                    }
                  >
                    <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted">
                      <Wrench className="h-4 w-4" />
                      Lo más vendido: Servicios
                    </h2>
                    <TableWrapper>
                      {salesByItemLoading ? (
                        <LoadingBlock message="Cargando servicios…" />
                      ) : salesByItem.services.length === 0 ? (
                        <div className="p-4 text-center text-sm text-muted">
                          Sin ventas de servicios en el período.
                        </div>
                      ) : (
                        <table className="min-w-full">
                          <thead>
                            <tr className={tableHeaderRowClass}>
                              <th className={tableHeaderCellClass}>Servicio</th>
                              <th className={tableHeaderCellRightClass}>
                                Cant.
                              </th>
                              <th className={tableHeaderCellRightClass}>
                                Total
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {salesByItem.services.map((row, i) => (
                              <tr
                                key={row.id}
                                className={
                                  i === 0
                                    ? "bg-border-soft/60"
                                    : tableBodyRowClass
                                }
                              >
                                <td className={tableBodyCellClass}>
                                  {row.name}
                                </td>
                                <td
                                  className={`${tableBodyCellMutedClass} text-right`}
                                >
                                  {row.quantity}
                                </td>
                                <td className={tableBodyCellRightClass}>
                                  ${row.total.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </TableWrapper>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        <section>
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
              Actividad reciente
            </h2>
            <Link
              href={`/dashboard/${activeTenant.slug}/ordenes`}
              className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted hover:text-foreground sm:min-h-0"
            >
              Ver todas <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {salesLoading ? (
            <LoadingBlock message="Cargando actividad…" />
          ) : recent.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface-raised p-6 text-center text-sm text-muted">
              No hay actividad reciente.
            </div>
          ) : (
            <>
              <TableWrapper>
                <div className="hidden md:block">
                  <table className="min-w-full">
                    <thead>
                      <tr className={tableHeaderRowClass}>
                        <th className={tableHeaderCellClass}>Fecha</th>
                        <th className={tableHeaderCellClass}>Cliente</th>
                        <th className={tableHeaderCellClass}>Contenido</th>
                        <th className={tableHeaderCellClass}>Asignado</th>
                        <th className={tableHeaderCellClass}>Estado</th>
                        <th className={tableHeaderCellRightClass}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recent.map((o) => {
                        const tipo = orderContentType(o);
                        return (
                          <tr
                            key={o.id}
                            className={`group ${tableBodyRowClass}`}
                          >
                            <td
                              className={`whitespace-nowrap ${tableBodyCellMutedClass}`}
                            >
                              {formatOrderDate(o.created_at)}
                            </td>
                            <td className={tableBodyCellClass}>
                              <Link
                                href={`/dashboard/${activeTenant.slug}/ordenes/${o.id}`}
                                className="font-medium text-foreground group-hover:underline"
                              >
                                {o.customer_name || "Sin nombre"}
                              </Link>
                              <span className="ml-1 font-mono text-[10px] text-muted">
                                {o.id.slice(0, 8)}
                              </span>
                            </td>
                            <td className={tableBodyCellClass}>
                              {tipo === "productos" && (
                                <span className="inline-flex rounded-md bg-border-soft px-2 py-0.5 text-xs font-medium text-muted-foreground">
                                  Productos
                                </span>
                              )}
                              {tipo === "servicios" && (
                                <span className="inline-flex rounded-md bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-700">
                                  Servicios
                                </span>
                              )}
                              {tipo === "mixto" && (
                                <span className="inline-flex rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                                  Mixto
                                </span>
                              )}
                            </td>
                            <td className={tableBodyCellClass}>
                              {o.assigned_user ? (
                                <span className="text-muted-foreground">
                                  {o.assigned_user.display_name ||
                                    o.assigned_user.email?.split("@")[0]}
                                </span>
                              ) : (
                                <span className="italic text-muted">
                                  Pendiente
                                </span>
                              )}
                            </td>
                            <td className={tableBodyCellClass}>
                              <StatusBadge
                                status={o.status}
                                cancelledFrom={o.cancelled_from}
                              />
                            </td>
                            <td className={tableBodyCellRightClass}>
                              ${Number(o.total).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </TableWrapper>

              <div className="space-y-3 md:hidden">
                {recent.map((o) => (
                  <OrderCardMobile
                    key={o.id}
                    order={o as OrderListItem}
                    tenantSlug={activeTenant.slug}
                    businessName={activeTenant.name ?? "Negocio"}
                    businessAddress={activeTenant.address ?? null}
                    ticketOptions={ticketOptions}
                    logoUrl={logoUrl}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <OrderFormSheet
        isOpen={createOrderOpen}
        onClose={() => setCreateOrderOpen(false)}
        tenantId={activeTenant.id}
        tenantSlug={activeTenant.slug}
      />
      <NewQuoteSheet
        isOpen={createQuoteOpen}
        onClose={() => setCreateQuoteOpen(false)}
        tenantId={activeTenant.id}
        onCreated={(quote) => {
          setQuoteMessage(
            `${quote.quote_number} quedó lista para compartir. Puedes revisarla desde Cotizaciones.`,
          );
        }}
      />
    </div>
  );
}
