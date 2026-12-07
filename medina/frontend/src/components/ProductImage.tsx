"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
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

interface ThemeCategorie {
  gradient: string;
  icon: LucideIcon;
  accent: string;
}

const THEMES: Record<string, ThemeCategorie> = {
  Alimentation: { gradient: "from-amber-100 via-orange-50 to-rose-100", icon: UtensilsCrossed, accent: "text-amber-700" },
  Artisanat: { gradient: "from-terracotta-100 via-amber-50 to-gold-100", icon: Hand, accent: "text-terracotta-700" },
  Beauté: { gradient: "from-rose-100 via-pink-50 to-terracotta-50", icon: Sparkles, accent: "text-rose-700" },
  Maison: { gradient: "from-emerald-50 via-lime-50 to-sand", icon: Home, accent: "text-emerald-700" },
  Mode: { gradient: "from-indigo-50 via-sky-50 to-slate-100", icon: Shirt, accent: "text-indigo-700" },
  Électronique: { gradient: "from-slate-100 via-cyan-50 to-navy-100", icon: Smartphone, accent: "text-navy-700" }
};

const THEME_DEFAUT: ThemeCategorie = { gradient: "from-sand via-ivory to-linen", icon: Sparkles, accent: "text-gold-700" };

// Domaines optimisés par next/image (voir next.config.ts) ; les autres URL
// https saisies par un administrateur sont affichées sans optimisation.
const HOTES_OPTIMISES = ["upload.wikimedia.org", "images.unsplash.com", "images.pexels.com"];

const estOptimisable = (src: string) => {
  if (src.startsWith("/")) return true;
  try {
    return HOTES_OPTIMISES.includes(new URL(src).hostname);
  } catch {
    return false;
  }
};

/**
 * Image produit unifiée (accueil, catalogue, fiche, panier, checkout, vendeur, admin) :
 *  - next/image : tailles responsives (`sizes`), chargement différé, WebP local ;
 *  - squelette animé pendant le chargement puis fondu à l'apparition ;
 *  - repli visuel thématisé par catégorie si l'image est absente ou en erreur.
 * Le conteneur fixe le ratio (classe `aspect-*` passée par l'appelant).
 */
export function ProductImage({
  src,
  alt,
  categorie,
  className,
  imageClassName,
  sizes = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw",
  priority = false
}: {
  src?: string | null;
  alt: string;
  categorie?: string;
  className?: string;
  imageClassName?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const [erreur, setErreur] = useState(false);
  const [charge, setCharge] = useState(false);
  const theme = THEMES[categorie ?? ""] ?? THEME_DEFAUT;
  const Icon = theme.icon;

  useEffect(() => {
    setErreur(false);
    setCharge(false);
  }, [src]);

  const valide = Boolean(src) && (src!.startsWith("/") || src!.startsWith("https://"));
  const afficherFallback = !valide || erreur;

  return (
    <div className={cn("relative isolate overflow-hidden bg-gradient-to-br", theme.gradient, className)}>
      {afficherFallback ? (
        <div className="absolute inset-0">
          <div className="zellige-pattern absolute inset-0 opacity-70" />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/70 shadow-sm backdrop-blur">
              <Icon className={cn("h-6 w-6", theme.accent)} aria-hidden />
            </span>
            <span className="max-w-[85%] font-display text-lg font-semibold leading-tight text-navy-900/80 line-clamp-2">{alt}</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-navy-500/80">MEDINA MARKET</span>
          </div>
        </div>
      ) : (
        <>
          {!charge && <div className="absolute inset-0 animate-shimmer bg-[linear-gradient(110deg,rgba(255,255,255,0)_30%,rgba(255,255,255,0.55)_50%,rgba(255,255,255,0)_70%)] bg-[length:200%_100%]" aria-hidden />}
          <Image
            src={src!}
            alt={alt}
            fill
            sizes={sizes}
            priority={priority}
            unoptimized={!estOptimisable(src!)}
            onLoad={() => setCharge(true)}
            onError={() => setErreur(true)}
            className={cn(
              "object-cover transition duration-700 ease-out group-hover:scale-[1.04]",
              charge ? "opacity-100 blur-0" : "opacity-0 blur-sm",
              imageClassName
            )}
          />
        </>
      )}
    </div>
  );
}

/** Crédit photographique (licence libre) affiché sous une image produit. */
export function CreditImage({ meta }: { meta?: { auteur?: string; licence?: string; source?: string; page_source?: string } | null }) {
  if (!meta?.source) return null;
  const auteur = meta.auteur && meta.auteur.length > 60 ? `${meta.auteur.slice(0, 60)}…` : meta.auteur;
  return (
    <p className="mt-2 text-[10px] leading-relaxed text-navy-400">
      Photo représentative : {auteur ? `${auteur} · ` : ""}
      {meta.licence ? `${meta.licence} · ` : ""}
      {meta.page_source ? (
        <a href={meta.page_source} target="_blank" rel="noopener noreferrer" className="underline hover:text-terracotta-600">
          {meta.source}
        </a>
      ) : (
        meta.source
      )}
    </p>
  );
}
