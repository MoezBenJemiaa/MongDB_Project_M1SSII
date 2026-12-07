import {
  Hand,
  Home,
  Shirt,
  Smartphone,
  Sparkles,
  UtensilsCrossed,
  type LucideIcon
} from "lucide-react";
import { cn } from "@/lib/format";

const ICONES: Record<string, { icon: LucideIcon; classes: string }> = {
  Alimentation: { icon: UtensilsCrossed, classes: "bg-amber-100 text-amber-700" },
  Artisanat: { icon: Hand, classes: "bg-terracotta-100 text-terracotta-700" },
  Beauté: { icon: Sparkles, classes: "bg-rose-100 text-rose-700" },
  Maison: { icon: Home, classes: "bg-emerald-100 text-emerald-700" },
  Mode: { icon: Shirt, classes: "bg-indigo-100 text-indigo-700" },
  Électronique: { icon: Smartphone, classes: "bg-sky-100 text-sky-700" }
};

export function CategoryGlyph({
  categorie,
  size = "md",
  className
}: {
  categorie: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const config = ICONES[categorie] ?? {
    icon: Sparkles,
    classes: "bg-sand text-gold-700"
  };
  const Icon = config.icon;
  const dimensions = {
    sm: "h-8 w-8 rounded-xl",
    md: "h-11 w-11 rounded-2xl",
    lg: "h-14 w-14 rounded-2xl"
  }[size];
  const iconSize = { sm: "h-4 w-4", md: "h-5 w-5", lg: "h-6 w-6" }[size];

  return (
    <span className={cn("inline-flex items-center justify-center", dimensions, config.classes, className)}>
      <Icon className={iconSize} aria-hidden />
    </span>
  );
}
