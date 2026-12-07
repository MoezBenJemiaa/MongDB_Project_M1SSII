"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/format";

function pagesVisibles(page: number, total: number): Array<number | "ellipse"> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, page, page - 1, page + 1]);
  const triees = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const resultat: Array<number | "ellipse"> = [];
  triees.forEach((valeur, index) => {
    if (index > 0 && valeur - triees[index - 1] > 1) resultat.push("ellipse");
    resultat.push(valeur);
  });
  return resultat;
}

export function Pagination({
  page,
  totalPages,
  onChange,
  className
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  className?: string;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav
      className={cn("flex flex-wrap items-center justify-center gap-1.5", className)}
      aria-label="Pagination"
    >
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className="inline-flex h-9 items-center gap-1 rounded-full border border-navy-900/10 bg-white px-3 text-xs font-semibold text-navy-700 transition hover:border-navy-900/25 disabled:opacity-40"
        aria-label="Page précédente"
      >
        <ChevronLeft className="h-4 w-4" />
        Précédent
      </button>

      {pagesVisibles(page, totalPages).map((valeur, index) =>
        valeur === "ellipse" ? (
          <span key={`ellipse-${index}`} className="px-1 text-navy-400">
            …
          </span>
        ) : (
          <button
            key={valeur}
            type="button"
            onClick={() => onChange(valeur)}
            aria-current={valeur === page ? "page" : undefined}
            className={cn(
              "inline-flex h-9 min-w-9 items-center justify-center rounded-full border px-2 text-xs font-semibold transition",
              valeur === page
                ? "border-terracotta-500 bg-terracotta-500 text-white"
                : "border-navy-900/10 bg-white text-navy-700 hover:border-navy-900/25"
            )}
          >
            {valeur}
          </button>
        )
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className="inline-flex h-9 items-center gap-1 rounded-full border border-navy-900/10 bg-white px-3 text-xs font-semibold text-navy-700 transition hover:border-navy-900/25 disabled:opacity-40"
        aria-label="Page suivante"
      >
        Suivant
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
