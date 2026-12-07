"use client";

import Link from "next/link";
import { SellerLocation } from "@/components/map/SellerLocation";
import { useParams } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  ExternalLink,
  Globe,
  Instagram,
  Mail,
  MapPin,
  Package,
  Phone,
  Store,
  Truck
} from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { Pagination } from "@/components/Pagination";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  ProductGridSkeleton
} from "@/components/StateBlocks";
import { useApi } from "@/lib/useApi";
import { formatDateCourte, formatNombre, initiales } from "@/lib/format";
import { Product, Seller } from "@/lib/types";

function iconeReseau(cle: string) {
  const nom = cle.toLowerCase();
  if (nom.includes("instagram")) return Instagram;
  if (nom.includes("facebook")) return Globe;
  return Globe;
}

export function SellerDetailView() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const vendeur = useApi<Seller>(id ? `/sellers/${id}` : null);
  const [page, setPage] = useState(1);
  const produits = useApi<Product[]>(
    id ? `/sellers/${id}/products?page=${page}&limit=12` : null
  );

  if (vendeur.loading) {
    return (
      <div className="container-medina py-12">
        <LoadingState label="Chargement de la boutique…" />
      </div>
    );
  }

  if (vendeur.error) {
    return (
      <div className="container-medina py-16">
        <ErrorState message={vendeur.error} onRetry={vendeur.reload} />
        <div className="mt-6 text-center">
          <Link href="/sellers" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" />
            Toutes les boutiques
          </Link>
        </div>
      </div>
    );
  }

  if (!vendeur.data) {
    return (
      <div className="container-medina py-16">
        <EmptyState
          title="Boutique introuvable"
          description="Cette boutique n’existe pas ou n’est plus référencée."
          action={
            <Link href="/sellers" className="btn-primary">
              Voir les artisans
            </Link>
          }
        />
      </div>
    );
  }

  const boutique = vendeur.data;
  const localisation = boutique.adresse?.localisation;
  const lienCarte =
    localisation?.coordinates?.length === 2
      ? `https://www.google.com/maps?q=${localisation.coordinates[1]},${localisation.coordinates[0]}`
      : null;
  const reseaux = Object.entries(boutique.reseaux_sociaux ?? {}).filter(([, url]) => Boolean(url));

  return (
    <div className="container-medina py-8 sm:py-10">
      <nav className="text-xs text-navy-400" aria-label="Fil d’Ariane">
        <Link href="/" className="hover:text-terracotta-600">Accueil</Link>
        <span className="mx-2">/</span>
        <Link href="/sellers" className="hover:text-terracotta-600">Boutiques</Link>
        <span className="mx-2">/</span>
        <span className="text-navy-700">{boutique.nom_boutique}</span>
      </nav>

      <section className="relative mt-5 overflow-hidden rounded-3xl bg-navy-900 text-white shadow-soft">
        <div className="zellige-pattern absolute inset-0 opacity-15" aria-hidden />
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gold-500/10 blur-3xl" aria-hidden />
        <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex flex-wrap items-start gap-5">
            <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/10 font-display text-3xl font-semibold text-gold-300">
              {initiales(boutique.nom_boutique, "")}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-300">
                  Boutique · {boutique._id}
                </p>
                {boutique.certifie && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gold-400/15 px-2.5 py-0.5 text-[10px] font-bold text-gold-300">
                    <BadgeCheck className="h-3 w-3" />
                    Artisan certifié
                  </span>
                )}
              </div>
              <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                {boutique.nom_boutique}
              </h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/60">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  {boutique.adresse?.ville}, {boutique.adresse?.gouvernorat}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" />
                  Partenaire depuis {formatDateCourte(boutique.date_inscription)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Package className="h-3.5 w-3.5" />
                  {formatNombre(produits.pagination?.total ?? 0)} produits actifs
                </span>
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {boutique.categories?.map((categorie) => (
                  <Link
                    key={categorie}
                    href={`/products?categorie=${encodeURIComponent(categorie)}`}
                    className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-medium text-white/70 transition hover:border-gold-300/40 hover:text-gold-300"
                  >
                    {categorie}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 lg:flex-col">
            <a href={`mailto:${boutique.contact.email}`} className="btn-primary">
              <Mail className="h-4 w-4" />
              Contacter la boutique
            </a>
            {boutique.contact.telephone && (
              <a
                href={`tel:${boutique.contact.telephone.replace(/\s/g, "")}`}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-white/80 transition hover:border-white/40 hover:text-white"
              >
                <Phone className="h-4 w-4" />
                {boutique.contact.telephone}
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="mt-6">
        <SellerLocation vendeur={boutique} />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="section-kicker">La sélection</p>
              <h2 className="font-display text-2xl font-semibold text-navy-900 sm:text-3xl">
                Produits de la boutique
              </h2>
            </div>
            {produits.pagination && (
              <p className="text-sm text-navy-500">
                {formatNombre(produits.pagination.total)} produit
                {produits.pagination.total > 1 ? "s" : ""}
              </p>
            )}
          </div>

          <div className="mt-5">
            {produits.loading ? (
              <ProductGridSkeleton count={6} />
            ) : produits.error ? (
              <ErrorState message={produits.error} onRetry={produits.reload} />
            ) : (produits.data ?? []).length === 0 ? (
              <EmptyState
                title="Boutique momentanément vide"
                description="Cette boutique n’a aucun produit actif pour le moment."
                action={
                  <Link href="/products" className="btn-primary">
                    Voir tout le catalogue
                  </Link>
                }
              />
            ) : (
              <>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {(produits.data ?? []).map((produit) => (
                    <ProductCard key={produit._id} produit={produit} />
                  ))}
                </div>
                {produits.pagination && (
                  <Pagination
                    className="mt-8"
                    page={produits.pagination.page}
                    totalPages={produits.pagination.totalPages}
                    onChange={(nouvellePage) => {
                      setPage(nouvellePage);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  />
                )}
              </>
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="surface-card p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
              <Store className="h-4 w-4 text-terracotta-600" />
              Coordonnées
            </h2>
            <div className="mt-3 space-y-3 text-xs text-navy-600">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
                <span>
                  {boutique.adresse?.rue}
                  <br />
                  {boutique.adresse?.code_postal} {boutique.adresse?.ville}
                  <br />
                  {boutique.adresse?.gouvernorat}
                </span>
              </p>
              <a
                href={`mailto:${boutique.contact.email}`}
                className="flex items-start gap-2 transition hover:text-terracotta-700"
              >
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
                <span className="break-all">{boutique.contact.email}</span>
              </a>
              {boutique.contact.telephone && (
                <a
                  href={`tel:${boutique.contact.telephone.replace(/\s/g, "")}`}
                  className="flex items-start gap-2 transition hover:text-terracotta-700"
                >
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
                  <span>{boutique.contact.telephone}</span>
                </a>
              )}
              {lienCarte && (
                <a
                  href={lienCarte}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 font-semibold text-terracotta-600 transition hover:text-terracotta-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Voir sur la carte
                </a>
              )}
            </div>

            {reseaux.length > 0 && (
              <div className="mt-4 border-t border-linen/70 pt-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">
                  Réseaux sociaux
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {reseaux.map(([cle, url]) => {
                    const Icon = iconeReseau(cle);
                    return (
                      <a
                        key={cle}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="chip capitalize transition hover:border-terracotta-300 hover:text-terracotta-700"
                      >
                        <Icon className="h-3 w-3" />
                        {cle}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-gold-200 bg-gold-50 p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-gold-900">
              <BadgeCheck className="h-4 w-4" />
              Boutique de confiance
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-gold-800/80">
              {boutique.certifie
                ? "Cette boutique a été vérifiée par l’équipe MEDINA : identité, savoir-faire et qualité de service."
                : "Cette boutique fait partie du réseau MEDINA et propose des produits authentiques tunisiens."}
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-gold-800">
              <Truck className="h-3.5 w-3.5" />
              Expédition sous 24 à 48 h
            </p>
          </div>

          <div className="surface-card p-5">
            <h2 className="font-display text-lg font-semibold text-navy-900">Engagements MEDINA</h2>
            <ul className="mt-2 space-y-1.5 text-[11px] text-navy-500">
              <li>✓ Produits réellement en stock</li>
              <li>✓ Avis rattachés à des achats vérifiés</li>
              <li>✓ Paiement à la livraison disponible</li>
              <li>✓ Livraison suivie dans toute la Tunisie</li>
            </ul>
            <Link href="/products" className="btn-secondary mt-4 w-full text-xs">
              Explorer le catalogue
            </Link>
          </div>
        </aside>
      </div>

      <div className="mt-10 border-t border-linen pt-6">
        <Link href="/sellers" className="btn-secondary">
          <ArrowLeft className="h-4 w-4" />
          Toutes les boutiques
        </Link>
      </div>
    </div>
  );
}
