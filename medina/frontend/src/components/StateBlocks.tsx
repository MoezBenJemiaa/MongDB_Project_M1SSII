import { AlertTriangle, Inbox, Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/format";

export function LoadingState({ label = "Chargement…", className }: { label?: string; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 py-16 text-navy-500", className)}>
      <Loader2 className="h-7 w-7 animate-spin text-terracotta-500" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  className
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-4 rounded-2xl border border-rose-200 bg-rose-50/70 px-6 py-12 text-center",
        className
      )}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100">
        <AlertTriangle className="h-6 w-6 text-rose-600" />
      </span>
      <div>
        <p className="font-semibold text-rose-900">Impossible de charger les données</p>
        <p className="mt-1 text-sm text-rose-700">{message}</p>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary">
          <RefreshCw className="h-4 w-4" />
          Réessayer
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title = "Aucun résultat",
  description = "Essayez de modifier vos critères.",
  action,
  className
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-4 rounded-2xl border border-dashed border-linen bg-sand/40 px-6 py-14 text-center",
        className
      )}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm">
        <Inbox className="h-6 w-6 text-gold-600" />
      </span>
      <div>
        <p className="font-display text-xl font-semibold text-navy-900">{title}</p>
        <p className="mt-1 max-w-md text-sm text-navy-500">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="surface-card overflow-hidden">
          <div className="aspect-[4/3] animate-pulse bg-gradient-to-br from-sand via-ivory to-linen" />
          <div className="space-y-3 p-4">
            <div className="h-3 w-24 animate-pulse rounded-full bg-linen" />
            <div className="h-5 w-full animate-pulse rounded-full bg-linen" />
            <div className="h-4 w-2/3 animate-pulse rounded-full bg-linen/80" />
            <div className="flex items-center justify-between pt-2">
              <div className="h-6 w-20 animate-pulse rounded-full bg-linen" />
              <div className="h-9 w-24 animate-pulse rounded-full bg-linen" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
