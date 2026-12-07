import { Star } from "lucide-react";
import { cn } from "@/lib/format";

export function RatingStars({
  note,
  size = "sm",
  showValue = false,
  className
}: {
  note: number;
  size?: "xs" | "sm" | "md" | "lg";
  showValue?: boolean;
  className?: string;
}) {
  const dimensions = {
    xs: "h-3 w-3",
    sm: "h-3.5 w-3.5",
    md: "h-4 w-4",
    lg: "h-5 w-5"
  }[size];

  const valeur = Math.max(0, Math.min(5, Number.isFinite(note) ? note : 0));

  return (
    <span className={cn("inline-flex items-center gap-1", className)} aria-label={`Note ${valeur.toFixed(1)} sur 5`}>
      <span className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((etoile) => {
          const remplissage = Math.max(0, Math.min(1, valeur - etoile + 1));
          return (
            <span key={etoile} className="relative inline-flex">
              <Star className={cn(dimensions, "text-gold-200")} fill="currentColor" strokeWidth={0} />
              {remplissage > 0 && (
                <span
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: `${remplissage * 100}%` }}
                >
                  <Star
                    className={cn(dimensions, "text-gold-400")}
                    fill="currentColor"
                    strokeWidth={0}
                  />
                </span>
              )}
            </span>
          );
        })}
      </span>
      {showValue && (
        <span className="text-xs font-semibold text-navy-600">
          {valeur > 0 ? valeur.toFixed(1) : "—"}
        </span>
      )}
    </span>
  );
}
