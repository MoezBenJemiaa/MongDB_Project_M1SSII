"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  ChevronDown,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X
} from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { Pagination } from "@/components/Pagination";
import {
  EmptyState,
  ErrorState,
  ProductGridSkeleton
} from "@/components/StateBlocks";
import { useApi } from "@/lib/useApi";
import { FiltersMeta, Product } from "@/lib/types";
import dynamic from "next/dynamic";
import { Hero3D } from "@/components/scenes3d/Hero3D";

// Présentoir 3D : Three.js chargé à la demande, côté client uniquement.
const VitrineScene = dynamic(() => import("@/components/scenes3d/VitrineScene"), { ssr: false });
import { cn, formatDT, formatNombre } from "@/lib/format";

const TRIS = [
  { valeur: "date_desc", label: "Nouveautés" },
  { valeur: "popularite", label: "Popularité" },
  { valeur: "note_desc", label: "Mieux notés" },
  { valeur: "prix_asc", label: "Prix croissant" },
  { valeur: "prix_desc", label: "Prix décroissant" },
  { valeur: "nom_asc", label: "Nom (A–Z)" }
] as const;

const LIMITE = 12;

interface Filtres {
  q: string;
  categorie: string;
  sousCategorie: string;
  tag: string;
  prixMin: string;
  prixMax: string;
  stock: boolean;
  promotion: boolean;
  tri: string;
  page: number;
}

function lireFiltres(params: URLSearchParams): Filtres {
  return {
    q: params.get("q")?.trim() ?? "",
    categorie: params.get("categorie") ?? "",
    sousCategorie: params.get("sous_categorie") ?? "",
    tag: params.get("tag") ?? "",
    prixMin: params.get("prix_min") ?? "",
    prixMax: params.get("prix_max") ?? "",
    stock: params.get("stock") === "true",
    promotion: params.get("promotion") === "true",
    tri: params.get("tri") ?? "date_desc",
    page: Math.max(1, Number(params.get("page") ?? 1) || 1)
  };
}

export function ProductsExplorer() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filtres = useMemo(() => lireFiltres(new URLSearchParams(searchParams.toString())), [searchParams]);

  const meta = useApi<FiltersMeta>("/products/filters/meta");
  const [filtresMobilesOuverts, setFiltresMobilesOuverts] = useState(false);
  const [prixMinLocal, setPrixMinLocal] = useState(filtres.prixMin);
  const [prixMaxLocal, setPrixMaxLocal] = useState(filtres.prixMax);

  useEffect(() => {
    setPrixMinLocal(filtres.prixMin);
    setPrixMaxLocal(filtres.prixMax);
  }, [filtres.prixMin, filtres.prixMax]);

  const rechercheValide = !filtres.q || filtres.q.length >= 2;

  const endpoint = useMemo(() => {
    if (!rechercheValide) return null;
    const params = new URLSearchParams();
    params.set("page", String(filtres.page));
    params.set("limit", String(LIMITE));
    params.set("tri", filtres.tri);
    if (filtres.categorie) params.set("categorie", filtres.categorie);
    if (filtres.sousCategorie) params.set("sous_categorie", filtres.sousCategorie);
    if (filtres.tag) params.set("tag", filtres.tag);
    if (filtres.prixMin) params.set("prix_min", filtres.prixMin);
    if (filtres.prixMax) params.set("prix_max", filtres.prixMax);
    if (filtres.stock) params.set("stock", "true");
    if (filtres.promotion) params.set("promotion", "true");

    if (filtres.q) {
      params.set("q", filtres.q);
      return `/products/search?${params.toString()}`;
    }
    return `/products?${params.toString()}`;
  }, [filtres, rechercheValide]);

  const resultat = useApi<Product[]>(endpoint);

  const modifier = (patch: Record<string, string | number | boolean | undefined>) => {
    const suivant = new URLSearchParams(searchParams.toString());
    const changePage = !("page" in patch);
    for (const [cle, valeur] of Object.entries(patch)) {
      if (valeur === undefined || valeur === "" || valeur === false) suivant.delete(cle);
      else suivant.set(cle, String(valeur));
    }
    if (changePage) suivant.delete("page");
    const query = suivant.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const reinitialiser = () => {
    router.push(pathname, { scroll: false });
    setFiltresMobilesOuverts(false);
  };

  const appliquerPrix = (event: FormEvent) => {
    event.preventDefault();
    modifier({
      prix_min: prixMinLocal || undefined,
      prix_max: prixMaxLocal || undefined
    });
  };

  const sousCategoriesDisponibles = useMemo(() => {
    const liste = meta.data?.sous_categories ?? [];
    return filtres.categorie
      ? liste.filter((item) => item._id.categorie === filtres.categorie)
      : liste;
  }, [meta.data, filtres.categorie]);

  const nombreFiltresActifs = [
    filtres.categorie,
    filtres.sousCategorie,
    filtres.tag,
    filtres.prixMin,
    filtres.prixMax,
    filtres.stock ? "stock" : "",
    filtres.promotion ? "promo" : ""
  ].filter(Boolean).length;

  const panneauFiltres = (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-navy-500">Catégories</h2>
          <button
            type="button"
            onClick={() => modifier({ categorie: undefined, sous_categorie: undefined })}
            className="text-[11px] font-medium text-terracotta-600 hover:underline"
          >
            Effacer
          </button>
        </div>
        <div className="mt-3 space-y-1">
          <button
            type="button"
            onClick={() => modifier({ categorie: undefined, sous_categorie: undefined })}
            className={cn(
              "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition",
              !filtres.categorie
                ? "bg-navy-900 text-white"
                : "text-navy-600 hover:bg-sand/70"
            )}
          >
            <span>Toutes les catégories</span>
            {meta.data && <span className="text-[10px] opacity-70">{formatNombre(meta.data.produits_en_stock)}</span>}
          </button>
          {(meta.data?.categories ?? []).map((categorie) => (
            <button
              key={categorie._id}
              type="button"
              onClick={() =>
                modifier({
                  categorie: categorie._id,
                  sous_categorie: undefined
                })
              }
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition",
                filtres.categorie === categorie._id
                  ? "bg-terracotta-50 font-semibold text-terracotta-800"
                  : "text-navy-600 hover:bg-sand/70"
              )}
            >
              <span>{categorie._id}</span>
              <span className="text-[10px] text-navy-400">{categorie.nombre}</span>
            </button>
          ))}
        </div>
      </div>

      {filtres.categorie && sousCategoriesDisponibles.length > 0 && (
        <div>
          <label htmlFor="sous-categorie" className="label-field">
            Sous-catégorie
          </label>
          <div className="relative">
            <select
              id="sous-categorie"
              value={filtres.sousCategorie}
              onChange={(event) => modifier({ sous_categorie: event.target.value || undefined })}
              className="select-field"
            >
              <option value="">Toutes</option>
              {sousCategoriesDisponibles.map((sousCategorie) => (
                <option key={sousCategorie._id.sous_categorie} value={sousCategorie._id.sous_categorie}>
                  {sousCategorie._id.sous_categorie} ({sousCategorie.nombre})
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
          </div>
        </div>
      )}

      <div>
        <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-navy-500">Prix</h2>
        <form onSubmit={appliquerPrix} className="mt-3">
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              step="1"
              value={prixMinLocal}
              onChange={(event) => setPrixMinLocal(event.target.value)}
              placeholder={meta.data ? String(Math.floor(meta.data.prix.min)) : "Min"}
              className="input-field px-2.5 text-xs"
              aria-label="Prix minimum"
            />
            <span className="text-navy-300">—</span>
            <input
              type="number"
              min={0}
              step="1"
              value={prixMaxLocal}
              onChange={(event) => setPrixMaxLocal(event.target.value)}
              placeholder={meta.data ? String(Math.ceil(meta.data.prix.max)) : "Max"}
              className="input-field px-2.5 text-xs"
              aria-label="Prix maximum"
            />
          </div>
          <button type="submit" className="btn-secondary mt-2.5 w-full py-2 text-xs">
            Appliquer le prix
          </button>
          {meta.data && (
            <p className="mt-1.5 text-[10px] text-navy-400">
              Catalogue de {formatDT(meta.data.prix.min)} à {formatDT(meta.data.prix.max)}
            </p>
          )}
        </form>
      </div>

      <div>
        <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-navy-500">Disponibilité</h2>
        <div className="mt-3 space-y-2">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl px-1 py-1.5 text-sm text-navy-600">
            <input
              type="checkbox"
              checked={filtres.stock}
              onChange={(event) => modifier({ stock: event.target.checked })}
              className="h-4 w-4 rounded border-navy-300 accent-terracotta-500"
            />
            En stock uniquement
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl px-1 py-1.5 text-sm text-navy-600">
            <input
              type="checkbox"
              checked={filtres.promotion}
              onChange={(event) => modifier({ promotion: event.target.checked })}
              className="h-4 w-4 rounded border-navy-300 accent-terracotta-500"
            />
            En promotion
          </label>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-navy-500">Tags</h2>
          {filtres.tag && (
            <button
              type="button"
              onClick={() => modifier({ tag: undefined })}
              className="text-[11px] font-medium text-terracotta-600 hover:underline"
            >
              Effacer
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(meta.data?.tags ?? []).slice(0, 18).map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => modifier({ tag: filtres.tag === tag ? undefined : tag })}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                filtres.tag === tag
                  ? "border-terracotta-500 bg-terracotta-500 text-white"
                  : "border-navy-900/10 bg-white text-navy-600 hover:border-terracotta-300 hover:text-terracotta-700"
              )}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      <button type="button" onClick={reinitialiser} className="btn-ghost w-full justify-start px-2 text-xs">
        <RotateCcw className="h-3.5 w-3.5" />
        Réinitialiser tous les filtres
      </button>
    </div>
  );

  return (
    <div className="container-medina py-10">
      <nav className="text-xs text-navy-400" aria-label="Fil d’Ariane">
        <Link href="/" className="hover:text-terracotta-600">Accueil</Link>
        <span className="mx-2">/</span>
        <span className="text-navy-700">Boutique</span>
      </nav>

      <section className="relative mt-4 grid items-center gap-2 overflow-hidden rounded-3xl border border-linen bg-gradient-to-br from-white via-ivory to-sand/70 px-6 pt-6 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:py-2">
        <div className="zellige-pattern pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <div className="relative flex flex-wrap items-end justify-between gap-4 lg:py-6">
        <div>
          <p className="section-kicker">Catalogue</p>
          <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-navy-900 sm:text-5xl">
            {filtres.q ? `Recherche « ${filtres.q} »` : filtres.categorie || "Tous les produits"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-navy-500">
            {filtres.tag && (
              <span className="mr-2 inline-flex items-center gap-1 rounded-full bg-gold-100 px-2.5 py-1 text-[11px] font-semibold text-gold-800">
                #{filtres.tag}
              </span>
            )}
            Des produits authentiques, sélectionnés auprès de 60 boutiques tunisiennes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFiltresMobilesOuverts(true)}
            className="btn-secondary lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filtres
            {nombreFiltresActifs > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-terracotta-500 px-1 text-[10px] text-white">
                {nombreFiltresActifs}
              </span>
            )}
          </button>
        </div>
      </div>
        <div className="relative -mx-6 sm:-mx-8 lg:mx-0">
          <Hero3D
            label="Présentoir 3D tournant : tajine, lanterne en laiton, foutas, huile d’olive et assiette de Nabeul"
            className="h-[240px] sm:h-[300px] lg:h-[320px]"
            repli={<PresentoirRepli />}
            rendu={(p) => <VitrineScene {...p} />}
          />
          <p className="pointer-events-none absolute bottom-3 right-4 hidden text-[10px] font-medium uppercase tracking-[0.18em] text-navy-400 sm:block">
            Glissez pour faire tourner le présentoir
          </p>
        </div>
      </section>

      {filtres.q && !rechercheValide && (
        <EmptyState
          className="mt-8"
          title="Recherche trop courte"
          description="Saisissez au moins 2 caractères pour lancer la recherche."
          action={
            <button type="button" onClick={reinitialiser} className="btn-secondary">
              Voir tous les produits
            </button>
          }
        />
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block">
          <div className="surface-card sticky top-28 p-5">{panneauFiltres}</div>
        </aside>

        <div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-navy-500">
              {resultat.loading ? (
                "Chargement du catalogue…"
              ) : resultat.pagination ? (
                <>
                  <span className="font-semibold text-navy-900">{formatNombre(resultat.pagination.total)}</span>{" "}
                  produit{resultat.pagination.total > 1 ? "s" : ""}
                  <span className="hidden sm:inline">
                    {" "}· page {resultat.pagination.page} sur {resultat.pagination.totalPages}
                  </span>
                </>
              ) : (
                "Catalogue"
              )}
            </p>
            <div className="flex items-center gap-2">
              <ArrowUpDown className="h-4 w-4 text-navy-400" />
              <label htmlFor="tri" className="sr-only">Trier par</label>
              <div className="relative">
                <select
                  id="tri"
                  value={filtres.tri}
                  onChange={(event) => modifier({ tri: event.target.value })}
                  className="select-field h-9 w-44 py-1.5 text-xs"
                >
                  {TRIS.map((tri) => (
                    <option key={tri.valeur} value={tri.valeur}>{tri.label}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
              </div>
            </div>
          </div>

          {nombreFiltresActifs > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {filtres.q && (
                <button type="button" onClick={() => modifier({ q: undefined })} className="chip hover:border-rose-300">
                  Recherche : {filtres.q}
                  <X className="h-3 w-3" />
                </button>
              )}
              {filtres.categorie && (
                <button type="button" onClick={() => modifier({ categorie: undefined, sous_categorie: undefined })} className="chip hover:border-rose-300">
                  {filtres.categorie}
                  <X className="h-3 w-3" />
                </button>
              )}
              {filtres.sousCategorie && (
                <button type="button" onClick={() => modifier({ sous_categorie: undefined })} className="chip hover:border-rose-300">
                  {filtres.sousCategorie}
                  <X className="h-3 w-3" />
                </button>
              )}
              {filtres.tag && (
                <button type="button" onClick={() => modifier({ tag: undefined })} className="chip hover:border-rose-300">
                  #{filtres.tag}
                  <X className="h-3 w-3" />
                </button>
              )}
              {(filtres.prixMin || filtres.prixMax) && (
                <button
                  type="button"
                  onClick={() => modifier({ prix_min: undefined, prix_max: undefined })}
                  className="chip hover:border-rose-300"
                >
                  {filtres.prixMin ? `${filtres.prixMin} DT` : "0 DT"} — {filtres.prixMax ? `${filtres.prixMax} DT` : "max"}
                  <X className="h-3 w-3" />
                </button>
              )}
              {filtres.stock && (
                <button type="button" onClick={() => modifier({ stock: undefined })} className="chip hover:border-rose-300">
                  En stock
                  <X className="h-3 w-3" />
                </button>
              )}
              {filtres.promotion && (
                <button type="button" onClick={() => modifier({ promotion: undefined })} className="chip hover:border-rose-300">
                  <Sparkles className="h-3 w-3" />
                  Promotions
                  <X className="h-3 w-3" />
                </button>
              )}
              <button type="button" onClick={reinitialiser} className="text-xs font-semibold text-terracotta-600 hover:underline">
                Tout effacer
              </button>
            </div>
          )}

          {resultat.loading ? (
            <ProductGridSkeleton count={9} />
          ) : resultat.error ? (
            <ErrorState message={resultat.error} onRetry={resultat.reload} />
          ) : (resultat.data ?? []).length === 0 ? (
            <EmptyState
              title="Aucun produit ne correspond"
              description="Essayez un autre mot-clé, une autre catégorie ou élargissez la fourchette de prix."
              action={
                <button type="button" onClick={reinitialiser} className="btn-primary">
                  <RotateCcw className="h-4 w-4" />
                  Réinitialiser les filtres
                </button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {(resultat.data ?? []).map((produit) => (
                  <ProductCard key={produit._id} produit={produit} />
                ))}
              </div>
              {resultat.pagination && (
                <Pagination
                  className="mt-10"
                  page={resultat.pagination.page}
                  totalPages={resultat.pagination.totalPages}
                  onChange={(page) => {
                    modifier({ page });
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Drawer mobile */}
      {filtresMobilesOuverts && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm"
            onClick={() => setFiltresMobilesOuverts(false)}
            aria-label="Fermer les filtres"
          />
          <div className="absolute inset-y-0 right-0 w-full max-w-sm overflow-y-auto bg-ivory p-5 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-navy-900">
                <Filter className="h-4 w-4" />
                Filtres
              </h2>
              <button
                type="button"
                onClick={() => setFiltresMobilesOuverts(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-sand text-navy-700"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {panneauFiltres}
            <button
              type="button"
              onClick={() => setFiltresMobilesOuverts(false)}
              className="btn-primary mt-6 w-full"
            >
              <Search className="h-4 w-4" />
              Voir les résultats
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Visuel affiché pendant le chargement de la scène (ou sans WebGL). */
function PresentoirRepli() {
  return (
    <div className="flex h-full items-end justify-center pb-8">
      <div className="h-6 w-3/4 max-w-sm rounded-[50%] bg-[#7b4a2a]/25 blur-[2px]" />
    </div>
  );
}
