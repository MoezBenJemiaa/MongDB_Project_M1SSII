"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  MapPin,
  RotateCcw,
  Search,
  Store,
  Users
} from "lucide-react";
import { Pagination } from "@/components/Pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateBlocks";
import { useApi } from "@/lib/useApi";
import { cn, formatNombre, initiales } from "@/lib/format";
import { Seller } from "@/lib/types";
import dynamic from "next/dynamic";
import { Hero3D } from "@/components/scenes3d/Hero3D";

// Tour de potier 3D : Three.js chargé à la demande, côté client uniquement.
const AtelierScene = dynamic(() => import("@/components/scenes3d/AtelierScene"), { ssr: false });

const LIMITE = 12;

const COULEURS_AVATAR = [
  "bg-terracotta-100 text-terracotta-700",
  "bg-gold-100 text-gold-800",
  "bg-emerald-100 text-emerald-700",
  "bg-sky-100 text-sky-700",
  "bg-indigo-100 text-indigo-700",
  "bg-rose-100 text-rose-700"
];

export function SellersExplorer() {
  const [page, setPage] = useState(1);
  const [recherche, setRecherche] = useState("");
  const [q, setQ] = useState("");
  const [categorie, setCategorie] = useState("");
  const [certifie, setCertifie] = useState(false);

  const categories = useApi<string[]>("/sellers/categories");

  const endpoint = useMemo(() => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(LIMITE));
    if (q) params.set("q", q);
    if (categorie) params.set("categorie", categorie);
    if (certifie) params.set("certifie", "true");
    return `/sellers?${params.toString()}`;
  }, [page, q, categorie, certifie]);

  const vendeurs = useApi<Seller[]>(endpoint);

  useEffect(() => {
    setPage(1);
  }, [q, categorie, certifie]);

  const soumettre = (event: FormEvent) => {
    event.preventDefault();
    setQ(recherche.trim());
  };

  const reinitialiser = () => {
    setRecherche("");
    setQ("");
    setCategorie("");
    setCertifie(false);
  };

  const filtresActifs = Boolean(q || categorie || certifie);

  return (
    <div className="container-medina py-8 sm:py-10">
      <nav className="text-xs text-navy-400" aria-label="Fil d’Ariane">
        <Link href="/" className="hover:text-terracotta-600">Accueil</Link>
        <span className="mx-2">/</span>
        <span className="text-navy-700">Artisans & boutiques</span>
      </nav>

      <section className="relative mt-5 overflow-hidden rounded-3xl bg-navy-900 px-6 pt-10 text-white sm:px-10 sm:pt-12 lg:min-h-[360px] lg:pb-12">
        <div className="zellige-pattern absolute inset-0 opacity-15" aria-hidden />
        <div className="relative max-w-2xl lg:max-w-[52%]">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-gold-300">
            <Store className="h-3.5 w-3.5" />
            60 boutiques partenaires
          </span>
          <h1 className="mt-4 font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Les artisans qui font vivre la Médina.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/60 sm:text-base">
            Tisserands, céramistes, producteurs du terroir, créateurs de mode et
            spécialistes high-tech : découvrez les boutiques vérifiées de MEDINA,
            région par région.
          </p>
        </div>

        <form onSubmit={soumettre} className="relative z-10 mt-6 flex max-w-xl gap-2 lg:max-w-[52%]" role="search">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-300" />
            <input
              type="search"
              value={recherche}
              onChange={(event) => setRecherche(event.target.value)}
              placeholder="Rechercher une boutique…"
              className="input-field h-11 border-white/15 bg-white/10 pl-10 text-white placeholder:text-white/40 focus:border-gold-300 focus:ring-gold-300/20"
              aria-label="Rechercher une boutique"
            />
          </div>
          <button type="submit" className="btn-primary h-11 shrink-0 px-5">
            <Search className="h-4 w-4" />
            Rechercher
          </button>
        </form>

        <div className="relative -mx-6 mt-4 sm:-mx-10 lg:absolute lg:inset-y-0 lg:right-0 lg:mx-0 lg:mt-0 lg:w-[44%]">
          <Hero3D
            label="Tour de potier en 3D : une motte d’argile prend forme, de la motte à la jarre"
            className="h-[260px] sm:h-[300px] lg:h-full"
            repli={<div className="flex h-full items-end justify-center pb-10"><div className="h-5 w-48 rounded-[50%] bg-black/30 blur-sm" /></div>}
            rendu={(p) => <AtelierScene {...p} />}
          />
          <p className="pointer-events-none absolute bottom-4 right-6 hidden text-[10px] font-medium uppercase tracking-[0.18em] text-white/40 sm:block">
            Glissez pour accélérer le tour
          </p>
        </div>
      </section>

      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-start">
        <aside className="lg:w-56 lg:shrink-0">
          <div className="surface-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-navy-500">
                Catégories
              </h2>
              {categorie && (
                <button
                  type="button"
                  onClick={() => setCategorie("")}
                  className="text-[10px] font-medium text-terracotta-600 hover:underline"
                >
                  Effacer
                </button>
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5 lg:flex-col lg:items-stretch">
              <button
                type="button"
                onClick={() => setCategorie("")}
                className={cn(
                  "rounded-full px-3 py-1.5 text-left text-xs font-medium transition lg:rounded-xl",
                  !categorie
                    ? "bg-navy-900 text-white"
                    : "bg-sand/60 text-navy-600 hover:bg-sand"
                )}
              >
                Toutes
              </button>
              {(categories.data ?? []).map((nom) => (
                <button
                  key={nom}
                  type="button"
                  onClick={() => setCategorie(categorie === nom ? "" : nom)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-left text-xs font-medium transition lg:rounded-xl",
                    categorie === nom
                      ? "bg-terracotta-500 text-white"
                      : "bg-sand/60 text-navy-600 hover:bg-sand"
                  )}
                >
                  {nom}
                </button>
              ))}
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-2.5 border-t border-linen/70 pt-4 text-xs text-navy-600">
              <input
                type="checkbox"
                checked={certifie}
                onChange={(event) => setCertifie(event.target.checked)}
                className="h-4 w-4 rounded border-navy-300 accent-terracotta-500"
              />
              Boutiques certifiées uniquement
            </label>

            {filtresActifs && (
              <button
                type="button"
                onClick={reinitialiser}
                className="btn-ghost mt-3 w-full justify-start px-1 text-[11px]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Réinitialiser
              </button>
            )}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-navy-500">
              {vendeurs.loading
                ? "Chargement des boutiques…"
                : vendeurs.pagination
                  ? (
                    <>
                      <span className="font-semibold text-navy-900">
                        {formatNombre(vendeurs.pagination.total)}
                      </span>{" "}
                      boutique{vendeurs.pagination.total > 1 ? "s" : ""}
                      <span className="hidden sm:inline">
                        {" "}· page {vendeurs.pagination.page} sur {vendeurs.pagination.totalPages}
                      </span>
                    </>
                  )
                  : "Boutiques"}
            </p>
            {filtresActifs && (
              <div className="flex flex-wrap items-center gap-1.5">
                {q && (
                  <button
                    type="button"
                    onClick={() => {
                      setRecherche("");
                      setQ("");
                    }}
                    className="chip hover:border-rose-300"
                  >
                    « {q} »
                  </button>
                )}
                {categorie && (
                  <button
                    type="button"
                    onClick={() => setCategorie("")}
                    className="chip hover:border-rose-300"
                  >
                    {categorie}
                  </button>
                )}
                {certifie && (
                  <button
                    type="button"
                    onClick={() => setCertifie(false)}
                    className="chip hover:border-rose-300"
                  >
                    <BadgeCheck className="h-3 w-3 text-gold-600" />
                    Certifiées
                  </button>
                )}
              </div>
            )}
          </div>

          {vendeurs.loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="h-52 animate-pulse rounded-2xl bg-sand" />
              ))}
            </div>
          ) : vendeurs.error ? (
            <ErrorState message={vendeurs.error} onRetry={vendeurs.reload} />
          ) : (vendeurs.data ?? []).length === 0 ? (
            <EmptyState
              title="Aucune boutique trouvée"
              description="Essayez un autre mot-clé ou retirez les filtres actifs."
              action={
                <button type="button" onClick={reinitialiser} className="btn-primary">
                  <RotateCcw className="h-4 w-4" />
                  Réinitialiser les filtres
                </button>
              }
            />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {(vendeurs.data ?? []).map((vendeur, index) => (
                  <Link
                    key={vendeur._id}
                    href={`/sellers/${vendeur._id}`}
                    className="group surface-card flex h-full flex-col p-5 transition duration-300 hover:-translate-y-1 hover:border-terracotta-200 hover:shadow-soft"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={cn(
                          "flex h-12 w-12 items-center justify-center rounded-2xl font-display text-lg font-semibold",
                          COULEURS_AVATAR[index % COULEURS_AVATAR.length]
                        )}
                      >
                        {initiales(vendeur.nom_boutique, "")}
                      </span>
                      {vendeur.certifie ? (
                        <span className="badge-gold">
                          <BadgeCheck className="h-3.5 w-3.5" />
                          Certifié
                        </span>
                      ) : (
                        <span className="chip text-[10px]">Boutique</span>
                      )}
                    </div>

                    <h2 className="mt-3 font-display text-lg font-semibold leading-tight text-navy-900 group-hover:text-terracotta-700">
                      {vendeur.nom_boutique}
                    </h2>
                    <p className="mt-1 flex items-center gap-1 text-xs text-navy-400">
                      <MapPin className="h-3 w-3" />
                      {vendeur.adresse?.ville}
                      {vendeur.adresse?.gouvernorat ? `, ${vendeur.adresse.gouvernorat}` : ""}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {vendeur.categories?.slice(0, 3).map((nom) => (
                        <span key={nom} className="chip text-[10px]">
                          {nom}
                        </span>
                      ))}
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-linen/60 pt-3">
                      <span className="text-[11px] text-navy-400">
                        <strong className="text-navy-700">{formatNombre(vendeur.nombre_produits ?? 0)}</strong>{" "}
                        produits actifs
                      </span>
                      <span className="flex items-center gap-1 text-[11px] font-semibold text-terracotta-600">
                        Visiter
                        <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>

              {vendeurs.pagination && (
                <Pagination
                  className="mt-8"
                  page={vendeurs.pagination.page}
                  totalPages={vendeurs.pagination.totalPages}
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

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold-200 bg-gold-50 p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-gold-700">
            <Users className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-gold-900">Vous êtes artisan ou producteur ?</p>
            <p className="text-xs text-gold-800/80">
              Rejoignez les 60 boutiques du marché MEDINA et vendez partout en Tunisie.
            </p>
          </div>
        </div>
        <a href="mailto:contact@medina-market.tn" className="btn-primary shrink-0">
          Nous contacter
          <ArrowRight className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}
