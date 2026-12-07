import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="container-medina flex min-h-[55vh] flex-col items-center justify-center gap-4 py-20 text-navy-500">
      <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900">
        <span className="font-display text-2xl font-semibold text-gold-300">M</span>
        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-ivory bg-terracotta-500" />
      </span>
      <div className="flex items-center gap-2 text-sm font-medium">
        <Loader2 className="h-4 w-4 animate-spin text-terracotta-500" />
        Chargement MEDINA…
      </div>
    </div>
  );
}
