"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, Plus, ShoppingBag, Sparkles } from "lucide-react";
import { ProductImage } from "./ProductImage";
import { RatingStars } from "./RatingStars";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { cn, formatDT, prixFinal, promotionActive, remiseMontant } from "@/lib/format";
import { Product } from "@/lib/types";

export function ProductCard({ produit, compact = false }: { produit: Product; compact?: boolean }) {
  const router = useRouter();
  const { addItem } = useCart();
  const { showToast } = useToast();
  const aVariantes = Boolean(produit.variantes && produit.variantes.length > 0);
  const enPromo = promotionActive(produit.promotion);
  const prix = prixFinal(produit.prix, produit.promotion);
  const economie = remiseMontant(produit.prix, produit.promotion);
  const note = produit.evaluation?.moyenne ?? 0;
  const nbAvis = produit.evaluation?.nb_avis ?? 0;

  const ajouter = () => {
    if (aVariantes) {
      router.push(`/products/${produit._id}#choix-taille`);
      return;
    }
    const resultat = addItem(produit, 1);
    showToast(resultat.message, resultat.success ? "success" : "error");
  };

  return (
    <article className="group surface-card flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-soft">
      <div className="relative">
        <Link href={`/products/${produit._id}`} aria-label={`Voir ${produit.nom}`}>
          <ProductImage
            src={produit.images?.[0]}
            alt={produit.nom}
            categorie={produit.categorie}
            className={cn("aspect-[4/3] w-full", compact && "aspect-square")}
          />
        </Link>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <div className="flex flex-wrap gap-1.5">
            {enPromo && (
              <span className="inline-flex items-center gap-1 rounded-full bg-terracotta-500 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm">
                <Sparkles className="h-3 w-3" />
                -{produit.promotion?.pourcentage}%
              </span>
            )}
            {produit.tags?.includes("fait main") && (
              <span className="rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-terracotta-700 shadow-sm backdrop-blur">
                Fait main
              </span>
            )}
          </div>
          <span className="pointer-events-none flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-navy-400 shadow-sm backdrop-blur transition group-hover:text-terracotta-500">
            <Heart className="h-4 w-4" />
          </span>
        </div>
        {produit.stock <= 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-navy-950/45">
            <span className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-navy-900">
              Rupture de stock
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-terracotta-600">
            {produit.categorie}
          </span>
          {nbAvis > 0 ? (
            <span className="flex items-center gap-1">
              <RatingStars note={note} size="xs" />
              <span className="text-[10px] font-medium text-navy-400">({nbAvis})</span>
            </span>
          ) : (
            <span className="text-[10px] text-navy-300">Nouveau</span>
          )}
        </div>

        <Link href={`/products/${produit._id}`} className="mt-1.5">
          <h3 className="font-display text-lg font-semibold leading-snug text-navy-900 transition group-hover:text-terracotta-700 line-clamp-2">
            {produit.nom}
          </h3>
        </Link>

        <p className="mt-1 text-xs text-navy-400">{produit.sous_categorie}</p>

        <div className="mt-auto pt-3">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-lg font-bold leading-none text-navy-900">{formatDT(prix)}</p>
              {enPromo && (
                <p className="mt-1 text-[11px] text-navy-400">
                  <span className="line-through">{formatDT(produit.prix)}</span>
                  <span className="ml-1.5 font-semibold text-emerald-600">
                    −{formatDT(economie)}
                  </span>
                </p>
              )}
            </div>
            <span
              className={cn(
                "text-[10px] font-semibold",
                produit.stock <= 0
                  ? "text-rose-600"
                  : produit.stock <= 5
                    ? "text-amber-600"
                    : "text-emerald-600"
              )}
            >
              {produit.stock <= 0
                ? "Épuisé"
                : produit.stock <= 5
                  ? `Plus que ${produit.stock}`
                  : "En stock"}
            </span>
          </div>

          <button
            type="button"
            onClick={ajouter}
            disabled={produit.stock <= 0}
            className={cn(
              "mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full px-3 py-2 text-xs font-semibold transition",
              aVariantes
                ? "border border-navy-900/10 bg-white text-navy-800 hover:border-terracotta-300 hover:text-terracotta-700"
                : "bg-navy-900 text-white hover:bg-terracotta-600",
              produit.stock <= 0 && "cursor-not-allowed opacity-50"
            )}
          >
            {aVariantes ? (
              <>
                <ShoppingBag className="h-3.5 w-3.5" />
                Choisir la taille
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                Ajouter au panier
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
