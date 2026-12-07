"use client";

import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  Gift,
  HeartHandshake,
  MapPin,
  PackageCheck,
  Flame,
  Hand,
  Map as MapIcon,
  Mountain,
  Paintbrush,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  Users
} from "lucide-react";
import { CategoryGlyph } from "@/components/CategoryGlyph";
import { HomeScene, VaseStatique } from "@/components/home3d/HomeScene";
import { ProductCard } from "@/components/ProductCard";
import { ProductGridSkeleton, ErrorState } from "@/components/StateBlocks";
import { RatingStars } from "@/components/RatingStars";
import { useApi } from "@/lib/useApi";
import { CatalogNode, Product, Review, Seller } from "@/lib/types";
import { formatNombre, initiales, nomComplet } from "@/lib/format";

/** Réponse de GET /api/catalog/featured (vitrine configurée par l'administration). */
interface Vitrine {
  produits: Product[];
  boutiques: Seller[];
  chiffres: { produits_actifs: number; boutiques: number; villes: number; note_moyenne: number; avis_total: number };
  bandeau: string | null;
}

const ETAPES = [
  { icon: Mountain, titre: "L’argile", texte: "Une terre locale, lavée, tamisée puis pétrie longuement pour chasser l’air." },
  { icon: Hand, titre: "Le tournage", texte: "Monté au tour par le potier, chaque pièce garde la trace de la main qui l’a façonnée." },
  { icon: Paintbrush, titre: "Le décor", texte: "Cobalt, vert et jaune posés au pinceau : étoiles, poissons et motifs transmis de génération en génération." },
  { icon: Flame, titre: "La cuisson", texte: "Un passage au four fixe l’émail et donne à la céramique son éclat et sa solidité." }
];

const AVANTAGES = [
  {
    icon: Truck,
    titre: "Livraison suivie",
    texte: "8 DT partout en Tunisie, expédition sous 24 à 48 h par nos transporteurs partenaires."
  },
  {
    icon: ShieldCheck,
    titre: "Paiement flexible",
    texte: "Carte bancaire, virement, e-Dinar ou paiement à la livraison selon votre préférence."
  },
  {
    icon: HeartHandshake,
    titre: "Artisans vérifiés",
    texte: "60 boutiques partenaires, dont des artisans certifiés dans toutes les régions."
  }
];

export default function HomePage() {
  const catalogue = useApi<CatalogNode>("/catalog/tree");
  const vitrine = useApi<Vitrine>("/catalog/featured");
  const promotions = useApi<Product[]>("/products?promotion=true&limit=4&tri=date_desc");
  const avis = useApi<Review[]>("/reviews/latest?limit=6");

  const categories = catalogue.data?.enfants ?? [];
  const produitsVedettes = vitrine.data?.produits ?? [];
  const produitsPromo = promotions.data ?? [];
  const derniersAvis = avis.data ?? [];
  const meilleursVendeurs = (vitrine.data?.boutiques ?? []).slice(0, 4);
  const stats = vitrine.data?.chiffres;

  return (
    <div className="relative">
      {/* Calque 3D collant derrière toute l'histoire de la page (voir components/home3d). */}
      <HomeScene />

      {/* 1. HERO */}
      <section data-scene="hero" className="relative z-10 overflow-hidden">
        <div className="absolute inset-0 zellige-pattern opacity-50" aria-hidden />
        <div className="absolute -left-32 top-20 h-80 w-80 rounded-full bg-gold-200/30 blur-3xl" aria-hidden />
        <div className="absolute -right-24 top-0 h-96 w-96 rounded-full bg-terracotta-200/30 blur-3xl" aria-hidden />

        <div className="container-medina relative grid items-center gap-6 py-10 lg:min-h-[calc(100svh-7rem)] lg:grid-cols-2 lg:gap-12 lg:py-16">
          <div className="animate-fade-up lg:order-1">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold-200 bg-white/70 px-3.5 py-1.5 text-xs font-semibold text-gold-800 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              {vitrine.data?.bandeau || "Le marché des artisans tunisiens"}
            </span>

            <h1 className="mt-5 max-w-2xl font-display text-5xl font-semibold leading-[1.03] tracking-tight text-navy-900 sm:text-6xl xl:text-7xl">
              Découvrez l’authenticité de la{" "}
              <span className="relative inline-block text-terracotta-600">
                Medina
                <svg className="absolute -bottom-1 left-0 w-full text-gold-300" viewBox="0 0 220 12" fill="none" aria-hidden>
                  <path d="M2 9C60 3 138 2 218 6" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span>
              .
            </h1>
            <p className="mt-5 font-display text-2xl text-navy-700 sm:text-3xl">L’artisanat tunisien, entre tradition et modernité.</p>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-navy-600">
              Tapis tissés main, huile d’olive de Testour, cosmétiques au jasmin, céramiques de Nabeul… Découvrez une sélection
              authentique de produits tunisiens, directement auprès de leurs créateurs.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/products" className="btn-primary px-7 py-3.5 text-base">
                Explorer la boutique
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/sellers" className="btn-secondary px-6 py-3.5 text-base">
                <Users className="h-4 w-4" />
                Rencontrer les artisans
              </Link>
            </div>

            <div className="mt-10 grid max-w-lg grid-cols-3 gap-4">
              {[
                { valeur: stats ? formatNombre(stats.produits_actifs) : "—", label: "produits actifs" },
                { valeur: stats ? formatNombre(stats.boutiques) : "—", label: "boutiques" },
                { valeur: stats ? `${stats.note_moyenne.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}/5` : "—", label: "note moyenne" }
              ].map((item) => (
                <div key={item.label}>
                  <p className="font-display text-2xl font-semibold text-navy-900 sm:text-3xl">{item.valeur}</p>
                  <p className="mt-0.5 text-[11px] uppercase tracking-wider text-navy-400">{item.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Zone de la jarre : la scène 3D s'y place ; on peut la faire tourner en la glissant. */}
          <div data-vase-zone className="relative order-first h-[300px] select-none sm:h-[360px] lg:order-2 lg:h-[560px]">
            <VaseStatique className="medina-vase-fallback absolute inset-0 m-auto h-full w-auto max-w-full p-4 lg:p-10" />
            <p className="absolute bottom-2 left-1/2 hidden -translate-x-1/2 rounded-full bg-white/70 px-3 py-1 text-[11px] font-medium text-navy-500 backdrop-blur lg:block">
              Faites glisser pour tourner la jarre
            </p>
            <div className="absolute -bottom-2 right-0 hidden items-center gap-3 rounded-2xl border border-linen bg-white/95 p-3 shadow-card backdrop-blur sm:flex">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <PackageCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold text-navy-900">Livraison 24–48 h</p>
                <p className="text-[10px] text-navy-400">Partout en Tunisie</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CATÉGORIES */}
      <section data-scene="categories" className="relative z-10 py-16">
        <div className="container-medina grid items-center gap-8 lg:grid-cols-[0.85fr_1.15fr]">
          <div data-vase-zone className="hidden h-[460px] lg:block" aria-hidden />
          <div>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="section-kicker">Parcourir</p>
                <h2 className="section-title mt-1.5">Nos univers</h2>
                <p className="mt-2 max-w-md text-sm text-navy-500">Six univers, du terroir à la maison, réunis par le même goût du travail bien fait.</p>
              </div>
              <Link href="/products" className="link-underline hidden text-sm font-semibold text-terracotta-700 sm:block">
                Voir tout le catalogue
              </Link>
            </div>

            {catalogue.loading ? (
              <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-36 animate-pulse rounded-2xl bg-sand" />
                ))}
              </div>
            ) : catalogue.error ? (
              <ErrorState className="mt-7" message={catalogue.error} onRetry={catalogue.reload} />
            ) : (
              <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {categories.map((categorie) => (
                  <Link
                    key={categorie.nom}
                    href={`/products?categorie=${encodeURIComponent(categorie.nom)}`}
                    className="group relative overflow-hidden rounded-2xl border border-linen/80 bg-white/90 p-4 shadow-sm backdrop-blur transition duration-300 hover:-translate-y-1 hover:border-terracotta-200 hover:shadow-card"
                  >
                    <div className="absolute -right-5 -top-5 h-16 w-16 rounded-full bg-sand/70 transition group-hover:bg-terracotta-50" />
                    <CategoryGlyph categorie={categorie.nom} size="md" />
                    <p className="relative mt-4 font-display text-lg font-semibold leading-tight text-navy-900">{categorie.nom}</p>
                    <p className="mt-1 text-[11px] text-navy-400">{formatNombre(categorie.nombre_produits)} produits</p>
                    <ChevronRight className="absolute bottom-4 right-4 h-4 w-4 text-navy-300 transition group-hover:translate-x-0.5 group-hover:text-terracotta-500" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. PRODUITS VEDETTES */}
      <section data-scene="vedettes" className="relative z-10 border-y border-linen/70 bg-sand/35 py-16">
        <div className="container-medina">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="section-kicker">Les préférés</p>
              <h2 className="section-title mt-1.5">Coups de cœur</h2>
              <p className="mt-2 max-w-xl text-sm text-navy-500">
                Sélection de la vitrine MEDINA : produits mis en avant par l’équipe ou, à défaut, les mieux notés par la communauté.
              </p>
            </div>
            <Link href="/products?tri=popularite" className="btn-secondary">
              Tout explorer
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8">
            {vitrine.loading ? (
              <ProductGridSkeleton count={8} />
            ) : vitrine.error ? (
              <ErrorState message={vitrine.error} onRetry={vitrine.reload} />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {produitsVedettes.map((produit) => (
                  <ProductCard key={produit._id} produit={produit} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* PROMOTIONS */}
      {(produitsPromo.length > 0 || promotions.loading) && (
        <section data-scene="retrait" className="container-medina relative z-10 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="section-kicker">Bonnes affaires</p>
              <h2 className="section-title mt-1.5">Promotions du moment</h2>
            </div>
            <Link href="/products?promotion=true" className="link-underline text-sm font-semibold text-terracotta-700">
              Toutes les promotions
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {produitsPromo.map((produit) => (
              <ProductCard key={produit._id} produit={produit} compact />
            ))}
          </div>
        </section>
      )}

      {/* 4. SAVOIR-FAIRE */}
      <section data-scene="savoirfaire" className="relative z-10 py-20">
        <div className="container-medina">
          <div className="mx-auto max-w-2xl text-center">
            <p className="section-kicker">Savoir-faire</p>
            <h2 className="section-title mt-1.5">De la terre à vos mains</h2>
            <p className="mt-3 text-sm leading-relaxed text-navy-500">
              Derrière chaque pièce, des gestes appris lentement. La jarre de Nabeul en est l’emblème : une terre façonnée, peinte et
              cuite par des artisans qui perpétuent un art séculaire.
            </p>
          </div>
          <div className="mt-12 grid items-center gap-6 lg:grid-cols-[1fr_1.1fr_1fr]">
            <div className="space-y-6">
              {ETAPES.slice(0, 2).map((e, i) => (
                <Etape key={e.titre} numero={i + 1} {...e} />
              ))}
            </div>
            <div data-vase-zone className="hidden h-[520px] lg:block" aria-hidden />
            <div className="space-y-6">
              {ETAPES.slice(2).map((e, i) => (
                <Etape key={e.titre} numero={i + 3} {...e} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. BOUTIQUES À LA UNE */}
      <section data-scene="boutiques" className="relative z-10 border-y border-linen/70 py-16">
        <div className="container-medina grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="section-kicker">Ils créent MEDINA</p>
                <h2 className="section-title mt-1.5">Boutiques à la une</h2>
                <p className="mt-2 max-w-xl text-sm text-navy-500">Des boutiques vérifiées, ancrées dans leur région et engagées sur la qualité.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/boutiques" className="btn-secondary">
                  <MapIcon className="h-4 w-4" />
                  Carte des boutiques
                </Link>
                <Link href="/sellers" className="btn-secondary">
                  Toutes les boutiques
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="mt-8">
              {vitrine.loading ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div key={index} className="h-44 animate-pulse rounded-2xl bg-sand" />
                  ))}
                </div>
              ) : vitrine.error ? (
                <ErrorState message={vitrine.error} onRetry={vitrine.reload} />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {meilleursVendeurs.map((vendeur) => (
                    <Link key={vendeur._id} href={`/sellers/${vendeur._id}`} className="group surface-card p-5 transition hover:-translate-y-1 hover:shadow-soft">
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 font-display text-lg font-semibold text-gold-300">
                          {initiales(vendeur.nom_boutique, "")}
                        </span>
                        {vendeur.certifie && (
                          <span className="badge-gold">
                            <BadgeCheck className="h-3.5 w-3.5" />
                            Certifié
                          </span>
                        )}
                      </div>
                      <h3 className="mt-3 font-display text-lg font-semibold leading-tight text-navy-900 group-hover:text-terracotta-700">{vendeur.nom_boutique}</h3>
                      <p className="mt-1 flex items-center gap-1 text-xs text-navy-400">
                        <MapPin className="h-3 w-3" />
                        {vendeur.adresse?.ville ?? "Tunisie"}
                      </p>
                      <p className="mt-3 text-[11px] font-medium text-navy-500">{vendeur.categories?.slice(0, 2).join(", ")}</p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div data-vase-zone className="hidden h-[460px] lg:block" aria-hidden />
        </div>
      </section>

      {/* AVIS */}
      <section data-scene="retrait2" className="container-medina relative z-10 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-kicker">Confiance</p>
            <h2 className="section-title mt-1.5">Ils ont acheté sur MEDINA</h2>
          </div>
          {stats && (
            <div className="flex items-center gap-2 rounded-full border border-gold-200 bg-gold-50 px-4 py-2">
              <RatingStars note={stats.note_moyenne} size="sm" />
              <span className="text-sm font-semibold text-gold-900">
                {stats.note_moyenne.toFixed(2)}/5
              </span>
              <span className="text-xs text-gold-700">· {formatNombre(stats.avis_total)} avis</span>
            </div>
          )}
        </div>

        <div className="mt-8">
          {avis.loading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-48 animate-pulse rounded-2xl bg-sand" />
              ))}
            </div>
          ) : avis.error ? (
            <ErrorState message={avis.error} onRetry={avis.reload} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {derniersAvis.slice(0, 6).map((avisItem) => (
                <article key={avisItem._id} className="surface-card flex flex-col p-5">
                  <div className="flex items-center justify-between gap-3">
                    <RatingStars note={avisItem.note} size="sm" />
                    {avisItem.achat_verifie && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
                        <BadgeCheck className="h-3 w-3" />
                        Achat vérifié
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 font-display text-lg font-semibold text-navy-900">
                    {avisItem.titre}
                  </h3>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-navy-500 line-clamp-4">
                    « {avisItem.commentaire} »
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-linen/70 pt-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-terracotta-100 text-[11px] font-bold text-terracotta-700">
                        {initiales(avisItem.client?.prenom, avisItem.client?.nom)}
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-navy-800">
                          {nomComplet(avisItem.client?.prenom, avisItem.client?.nom)}
                        </p>
                        {avisItem.produit && (
                          <Link
                            href={`/products/${avisItem.produit._id}`}
                            className="text-[10px] text-terracotta-600 hover:underline"
                          >
                            {avisItem.produit.nom}
                          </Link>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] text-navy-300">
                      {new Date(avisItem.date).toLocaleDateString("fr-FR")}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* AVANTAGES */}
      <section className="container-medina relative z-10 pb-6">
        <div className="overflow-hidden rounded-3xl bg-navy-900 text-white shadow-soft">
          <div className="grid gap-0 md:grid-cols-3">
            {AVANTAGES.map((avantage, index) => {
              const Icon = avantage.icon;
              return (
                <div
                  key={avantage.titre}
                  className={`relative p-7 sm:p-8 ${
                    index < AVANTAGES.length - 1 ? "border-b border-white/10 md:border-b-0 md:border-r" : ""
                  }`}
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-gold-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-xl font-semibold">{avantage.titre}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/60">{avantage.texte}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. APPEL À L'ACTION FINAL */}
      <section data-scene="final" className="container-medina relative z-10 py-16">
        <div className="relative overflow-hidden rounded-3xl border border-gold-200 bg-gradient-to-r from-terracotta-50/95 via-ivory/70 to-transparent p-8 sm:p-12">
          <div className="zellige-pattern absolute inset-0 opacity-30 [mask-image:linear-gradient(90deg,#000_40%,transparent_75%)]" aria-hidden />
          <div className="relative grid items-center gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="max-w-2xl">
              <span className="badge-gold">
                <Gift className="h-3.5 w-3.5" />
                Une idée cadeau ?
              </span>
              <h2 className="mt-3 font-display text-3xl font-semibold text-navy-900 sm:text-4xl">Offrez un morceau de Tunisie.</h2>
              <p className="mt-2 text-sm leading-relaxed text-navy-600">
                Objets faits main, coffrets gourmands et créations uniques : trouvez le cadeau qui raconte une histoire, avec la livraison
                MEDINA.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/products?tag=cadeau" className="btn-primary px-7 py-3.5">
                  Voir les idées cadeaux
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/register" className="btn-secondary px-6 py-3.5">
                  Créer mon compte
                </Link>
              </div>
            </div>
            <div data-vase-zone className="hidden h-[320px] lg:block" aria-hidden />
          </div>
        </div>
      </section>
    </div>
  );
}

function Etape({ numero, icon: Icon, titre, texte }: { numero: number; icon: typeof Hand; titre: string; texte: string }) {
  return (
    <div className="surface-card bg-white/90 p-5 backdrop-blur">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-terracotta-50 text-terracotta-600">
          <Icon className="h-5 w-5" />
        </span>
        <span className="font-display text-sm font-semibold text-gold-700">0{numero}</span>
      </div>
      <h3 className="mt-3 font-display text-xl font-semibold text-navy-900">{titre}</h3>
      <p className="mt-1 text-sm leading-relaxed text-navy-500">{texte}</p>
    </div>
  );
}
