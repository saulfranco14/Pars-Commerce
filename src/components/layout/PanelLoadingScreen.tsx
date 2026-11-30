import { TlacoLogo } from "@/components/brand/TlacoLogo";
import { Skeleton } from "@/components/ui/Skeleton";

/** The panel's content outline; the full screen and the panel body show the same shape so nothing jumps. */
export function PanelContentSkeleton({ label }: { label: string }) {
  return (
    <div
      className="flex w-full flex-col gap-4"
      role="status"
      aria-label={label}
    >
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <Skeleton className="h-8 w-2/3 rounded-xl" />
      <Skeleton className="h-36 w-full rounded-3xl" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-48 w-full rounded-3xl" />
    </div>
  );
}

/**
 * The one screen between «Entrar» and the panel: the logo and the panel's outline, so signing in reads
 * as a single step instead of a chain of different loaders.
 */
export function PanelLoadingScreen({
  label = "Entrando a tu negocio…",
}: {
  label?: string;
}) {
  return (
    <div className="flex min-h-dvh bg-background">
      <aside className="hidden w-64 shrink-0 flex-col gap-3 border-r border-border-soft bg-surface p-5 md:flex">
        <TlacoLogo size="md" />
        <Skeleton className="mt-4 h-11 w-full rounded-xl" />
        {Array.from({ length: 7 }, (_, index) => (
          <Skeleton key={index} className="h-9 w-full rounded-xl" />
        ))}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center border-b border-border-soft bg-surface px-4 md:hidden">
          <TlacoLogo size="sm" />
        </header>
        <div className="mx-auto w-full max-w-5xl p-4 sm:p-6">
          <PanelContentSkeleton label={label} />
        </div>
      </div>
    </div>
  );
}
