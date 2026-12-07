"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  Wallet
} from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import { EmptyState, LoadingState } from "@/components/StateBlocks";
import { useCart } from "@/context/CartContext";
import { formatDT } from "@/lib/format";

export function CartView() {
  const {
    items,
    hydrated,
    nombreArticles,
    sousTotal,
    fraisLivraison,
    total,
    updateQuantite,
    removeItem,
    clearCart
  } = useCart();

  if (!hydrated) {
    return (
      <div className="container-medina py-12">
        <LoadingState label="Chargement de votre panier…" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-medina py-12">
        <nav className="text-xs text-navy-400" aria-label="Fil d’Ariane">
          <Link href="/" className="hover:text-terracotta-600">Accueil</Link>
          <span className="mx-2">/</span>
          <span className="text-navy-700">Panier</span>
        </nav>
        <div className="mt-8">
          <EmptyState
            title="Votre panier est vide"
            description="Parcourez le catalogue MEDINA et ajoutez les créations qui vous plaisent. Votre panier est conservé sur cet appareil."
            action={
              <Link href="/products" className="btn-primary">
                <ShoppingBag className="h-4 w-4" />
                Découvrir la boutique
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="container-medina py-8 sm:py-10">
      <nav className="text-xs text-navy-400" aria-label="Fil d’Ariane">
        <Link href="/" className="hover:text-terracotta-600">Accueil</Link>
        <span className="mx-2">/</span>
        <Link href="/products" className="hover:text-terracotta-600">Boutique</Link>
        <span className="mx-2">/</span>
        <span className="text-navy-700">Panier</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="section-kicker">Votre sélection</p>
          <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-navy-900 sm:text-5xl">
            Panier
          </h1>
          <p className="mt-2 text-sm text-navy-500">
            {nombreArticles} article{nombreArticles > 1 ? "s" : ""} ·{" "}
            {items.length} référence{items.length > 1 ? "s" : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Vider entièrement votre panier ?")) clearCart();
          }}
          className="btn-ghost text-xs text-rose-600 hover:bg-rose-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Vider le panier
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {items.map((item) => (
            <article key={item.key} className="surface-card flex gap-4 p-4 sm:p-5">
              <Link
                href={`/products/${item.produitId}`}
                className="shrink-0"
                aria-label={`Voir ${item.nom}`}
              >
                <ProductImage
                  src={item.image}
                  alt={item.nom}
                  categorie={item.categorie}
                  className="h-24 w-24 rounded-xl sm:h-28 sm:w-28"
                  imageClassName="object-cover"
                />
              </Link>

              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/products/${item.produitId}`}
                      className="font-display text-lg font-semibold leading-snug text-navy-900 hover:text-terracotta-700"
                    >
                      {item.nom}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-navy-400">
                      {item.categorie} · {item.sku}
                    </p>
                    {item.taille && (
                      <span className="mt-1.5 inline-flex rounded-full bg-sand px-2 py-0.5 text-[10px] font-semibold text-navy-600">
                        Taille {item.taille}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.key)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-navy-400 transition hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Retirer ${item.nom} du panier`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
                  <div className="flex items-center gap-3">
                    <div className="inline-flex h-9 items-center rounded-full border border-navy-900/15 bg-white px-1">
                      <button
                        type="button"
                        onClick={() => updateQuantite(item.key, item.quantite - 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-navy-600 transition hover:bg-sand"
                        aria-label="Diminuer la quantité"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-bold text-navy-900">
                        {item.quantite}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantite(item.key, item.quantite + 1)}
                        disabled={item.quantite >= item.stockMax}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-navy-600 transition hover:bg-sand disabled:opacity-30"
                        aria-label="Augmenter la quantité"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="text-[11px] text-navy-400">
                      {formatDT(item.prixUnitaire)} l’unité
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-navy-900">
                      {formatDT(item.prixUnitaire * item.quantite)}
                    </p>
                    {item.quantite >= item.stockMax && (
                      <p className="text-[10px] font-medium text-amber-600">
                        Maximum disponible atteint
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Link href="/products" className="btn-secondary">
              <ArrowLeft className="h-4 w-4" />
              Continuer mes achats
            </Link>
            <p className="flex items-center gap-1.5 text-xs text-navy-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Le stock est vérifié à nouveau lors de la validation.
            </p>
          </div>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="surface-card p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-navy-900">Récapitulatif</h2>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-navy-500">Sous-total</dt>
                <dd className="font-semibold text-navy-900">{formatDT(sousTotal)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-navy-500">
                  <Truck className="h-3.5 w-3.5" />
                  Livraison
                </dt>
                <dd className="font-semibold text-navy-900">{formatDT(fraisLivraison)}</dd>
              </div>
              <div className="flex items-center justify-between border-t border-linen pt-3">
                <dt className="font-display text-lg font-semibold text-navy-900">Total</dt>
                <dd className="font-display text-2xl font-semibold text-navy-900">{formatDT(total)}</dd>
              </div>
            </dl>

            <Link href="/checkout" className="btn-primary mt-5 w-full py-3">
              Passer la commande
              <ArrowRight className="h-4 w-4" />
            </Link>

            <div className="mt-5 space-y-3 border-t border-linen pt-4 text-xs text-navy-500">
              <p className="flex items-start gap-2">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
                Livraison en 24 à 48 h par nos transporteurs partenaires.
              </p>
              <p className="flex items-start gap-2">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
                Carte bancaire, virement, e-Dinar ou paiement à la livraison.
              </p>
              <p className="flex items-start gap-2">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                Aucun débit réel : projet académique sur des données de démonstration.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-linen bg-sand/50 p-4 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-navy-400">
              Paiement à la livraison
            </p>
            <p className="mt-1 text-xs text-navy-500">
              Réglez en espèces à la réception de votre colis, partout en Tunisie.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
