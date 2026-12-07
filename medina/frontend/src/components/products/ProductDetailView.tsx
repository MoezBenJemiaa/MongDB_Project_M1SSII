"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronDown,
  Heart,
  Loader2,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Truck
} from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { CreditImage, ProductImage } from "@/components/ProductImage";
import { RatingStars } from "@/components/RatingStars";
import { Pagination } from "@/components/Pagination";
import { CustomerLoginForm } from "@/components/CustomerLoginForm";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  ProductGridSkeleton
} from "@/components/StateBlocks";
import { useApi } from "@/lib/useApi";
import { useCart } from "@/context/CartContext";
import { useCustomer } from "@/context/CustomerContext";
import { useToast } from "@/context/ToastContext";
import { apiPost, ApiError } from "@/lib/api";
import {
  cn,
  formatCaracteristique,
  formatDate,
  formatDT,
  formatNombre,
  humaniserCle,
  initiales,
  prixFinal,
  promotionActive,
  remiseMontant
} from "@/lib/format";
import {
  CreateReviewResponse,
  Product,
  ProductDetail,
  Review
} from "@/lib/types";

const TRIS_AVIS = [
  { valeur: "date_desc", label: "Plus récents" },
  { valeur: "note_desc", label: "Meilleures notes" },
  { valeur: "utile_desc", label: "Plus utiles" },
  { valeur: "date_asc", label: "Plus anciens" }
] as const;

const TAILLES_STOCK = 5;

function libelleStock(stock: number): string {
  if (stock <= 0) return "Rupture de stock";
  if (stock <= TAILLES_STOCK) return `Plus que ${stock} en stock`;
  return "En stock";
}

export function ProductDetailView() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const produitId = params?.id ?? "";
  const { addItem } = useCart();
  const { customer, hydrated } = useCustomer();
  const { showToast } = useToast();

  const detail = useApi<ProductDetail>(produitId ? `/products/${produitId}` : null);

  const [imageActive, setImageActive] = useState(0);
  const [taille, setTaille] = useState<string | null>(null);
  const [quantite, setQuantite] = useState(1);
  const [triAvis, setTriAvis] = useState<(typeof TRIS_AVIS)[number]["valeur"]>("date_desc");
  const [pageAvis, setPageAvis] = useState(1);

  const avis = useApi<Review[]>(
    produitId
      ? `/products/${produitId}/reviews?page=${pageAvis}&limit=5&tri=${triAvis}`
      : null
  );

  const produit = detail.data?.produit;
  const vendeur = detail.data?.vendeur;
  const images = produit?.images?.filter(Boolean) ?? [];

  const sousCategorie = produit?.sous_categorie;
  const categorie = produit?.categorie;

  const similaires = useApi<Product[]>(
    categorie
      ? `/products?categorie=${encodeURIComponent(categorie)}&limit=4&tri=popularite&stock=true`
      : null
  );

  useEffect(() => {
    setImageActive(0);
    setQuantite(1);
    setPageAvis(1);
    setTaille(null);
  }, [produitId]);

  useEffect(() => {
    if (!produit?.variantes?.length) return;
    const disponible = produit.variantes.find((v) => v.stock > 0) ?? produit.variantes[0];
    setTaille((actuelle) => actuelle ?? disponible.taille);
  }, [produit]);

  const variante = useMemo(() => {
    if (!produit?.variantes?.length) return null;
    return produit.variantes.find((v) => v.taille === taille) ?? produit.variantes[0];
  }, [produit, taille]);

  const stockDisponible = produit
    ? produit.variantes?.length
      ? Math.min(produit.stock, variante?.stock ?? 0)
      : produit.stock
    : 0;

  const enPromo = promotionActive(produit?.promotion);
  const prix = produit ? prixFinal(produit.prix, produit.promotion) : 0;
  const economie = produit ? remiseMontant(produit.prix, produit.promotion) : 0;
  const note = produit?.evaluation?.moyenne ?? 0;
  const nbAvis = produit?.evaluation?.nb_avis ?? 0;
  const caracteristiques = Object.entries(produit?.caracteristiques ?? {}).filter(
    ([, valeur]) => valeur !== null && valeur !== undefined && valeur !== ""
  );

  const ajouterAuPanier = (rediriger: boolean) => {
    if (!produit) return;
    const resultat = addItem(produit, quantite, variante?.taille);
    showToast(resultat.message, resultat.success ? "success" : "error");
    if (resultat.success && rediriger) router.push("/checkout");
  };

  const partager = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: produit?.nom ?? "MEDINA Market", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      showToast("Lien du produit copié dans le presse-papiers.", "info");
    } catch {
      showToast("Le partage a été annulé.", "info");
    }
  };

  if (detail.loading) {
    return (
      <div className="container-medina py-12">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="aspect-square animate-pulse rounded-3xl bg-sand" />
          <div className="space-y-4">
            <div className="h-4 w-32 animate-pulse rounded-full bg-linen" />
            <div className="h-12 w-full animate-pulse rounded-2xl bg-linen" />
            <div className="h-6 w-2/3 animate-pulse rounded-full bg-linen/80" />
            <div className="h-10 w-40 animate-pulse rounded-full bg-linen" />
            <div className="h-28 w-full animate-pulse rounded-2xl bg-sand" />
          </div>
        </div>
      </div>
    );
  }

  if (detail.error) {
    return (
      <div className="container-medina py-16">
        <ErrorState message={detail.error} onRetry={detail.reload} />
        <div className="mt-6 text-center">
          <Link href="/products" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" />
            Retour à la boutique
          </Link>
        </div>
      </div>
    );
  }

  if (!produit) {
    return (
      <div className="container-medina py-16">
        <EmptyState
          title="Produit introuvable"
          description="Ce produit n’existe plus ou n’est pas publié."
          action={
            <Link href="/products" className="btn-primary">
              Voir le catalogue
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-medina py-8 sm:py-10">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-navy-400" aria-label="Fil d’Ariane">
        <Link href="/" className="hover:text-terracotta-600">Accueil</Link>
        <span>/</span>
        <Link href="/products" className="hover:text-terracotta-600">Boutique</Link>
        {categorie && (
          <>
            <span>/</span>
            <Link
              href={`/products?categorie=${encodeURIComponent(categorie)}`}
              className="hover:text-terracotta-600"
            >
              {categorie}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-navy-700 line-clamp-1">{produit.nom}</span>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.02fr_0.98fr] xl:gap-12">
        {/* GALERIE */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="relative">
            <ProductImage
              key={images[imageActive] ?? "fallback"}
              src={images[imageActive]}
              alt={produit.nom}
              categorie={produit.categorie}
              className="aspect-square w-full rounded-3xl border border-linen/80 shadow-card"
              imageClassName="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
              priority
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-4">
              <div className="flex flex-wrap gap-1.5">
                {enPromo && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-terracotta-500 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm">
                    <Sparkles className="h-3.5 w-3.5" />
                    -{produit.promotion?.pourcentage}%
                  </span>
                )}
                {produit.tags?.includes("fait main") && (
                  <span className="rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-terracotta-700 shadow-sm backdrop-blur">
                    Fait main
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={partager}
                className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-navy-600 shadow-sm backdrop-blur transition hover:text-terracotta-600"
                aria-label="Partager ce produit"
              >
                <Share2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <CreditImage meta={produit.images_meta?.find((m) => m.url === images[imageActive])} />

          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
              {images.map((image, index) => (
                <button
                  key={`${image}-${index}`}
                  type="button"
                  onClick={() => setImageActive(index)}
                  className={cn(
                    "relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition",
                    index === imageActive
                      ? "border-terracotta-500 ring-2 ring-terracotta-100"
                      : "border-transparent opacity-75 hover:opacity-100"
                  )}
                  aria-label={`Voir l’image ${index + 1}`}
                >
                  <ProductImage
                    src={image}
                    alt={`${produit.nom} — vue ${index + 1}`}
                    categorie={produit.categorie}
                    className="h-full w-full"
                    imageClassName="object-cover"
                    sizes="80px"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              { icon: Truck, titre: "Livraison 8 DT", texte: "Toute la Tunisie" },
              { icon: ShieldCheck, titre: "Paiement sûr", texte: "4 modes disponibles" },
              { icon: PackageCheck, titre: "Expédié 24–48 h", texte: "Suivi inclus" }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.titre} className="surface-muted p-3 text-center">
                  <Icon className="mx-auto h-4 w-4 text-gold-700" />
                  <p className="mt-1.5 text-[11px] font-semibold text-navy-800">{item.titre}</p>
                  <p className="text-[10px] text-navy-400">{item.texte}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* INFORMATIONS */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {categorie && (
              <Link
                href={`/products?categorie=${encodeURIComponent(categorie)}`}
                className="text-[11px] font-semibold uppercase tracking-[0.16em] text-terracotta-600 hover:underline"
              >
                {categorie}
              </Link>
            )}
            {sousCategorie && (
              <>
                <span className="text-navy-300">·</span>
                <span className="text-[11px] uppercase tracking-[0.16em] text-navy-400">
                  {sousCategorie}
                </span>
              </>
            )}
            <span className="ml-auto text-[10px] font-medium uppercase tracking-wider text-navy-300">
              {produit.sku}
            </span>
          </div>

          <h1 className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight text-navy-900 sm:text-4xl xl:text-5xl">
            {produit.nom}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <RatingStars note={note} size="md" showValue />
            <span className="text-xs text-navy-400">
              {nbAvis > 0 ? `${formatNombre(nbAvis)} avis client${nbAvis > 1 ? "s" : ""}` : "Aucun avis pour le moment"}
            </span>
            {enPromo && (
              <span className="badge-terracotta">
                <Sparkles className="h-3.5 w-3.5" />
                Promotion jusqu’au {formatDate(produit.promotion?.date_fin)}
              </span>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-3">
            <p className="font-display text-4xl font-semibold text-navy-900">{formatDT(prix)}</p>
            {enPromo && (
              <>
                <p className="pb-1 text-lg text-navy-400 line-through">{formatDT(produit.prix)}</p>
                <span className="mb-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
                  Économisez {formatDT(economie)}
                </span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-navy-400">Prix TTC · livraison de 8 DT ajoutée au panier</p>

          <span
            className={cn(
              "mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
              stockDisponible <= 0
                ? "bg-rose-100 text-rose-700"
                : stockDisponible <= TAILLES_STOCK
                  ? "bg-amber-100 text-amber-800"
                  : "bg-emerald-100 text-emerald-700"
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                stockDisponible <= 0
                  ? "bg-rose-500"
                  : stockDisponible <= TAILLES_STOCK
                    ? "bg-amber-500"
                    : "bg-emerald-500"
              )}
            />
            {libelleStock(stockDisponible)}
          </span>

          <p className="mt-5 text-sm leading-relaxed text-navy-600">{produit.description}</p>

          {produit.variantes && produit.variantes.length > 0 && (
            <div id="choix-taille" className="mt-6">
              <div className="flex items-center justify-between">
                <p className="label-field mb-0">Choisir la taille</p>
                {taille && (
                  <span className="text-[11px] text-navy-400">
                    Taille sélectionnée : <strong className="text-navy-700">{taille}</strong>
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {produit.variantes.map((option) => {
                  const disponibleOption = option.stock > 0 && produit.stock > 0;
                  const selectionnee = (variante?.taille ?? taille) === option.taille;
                  return (
                    <button
                      key={`${option.taille}-${option.couleur ?? ""}`}
                      type="button"
                      disabled={!disponibleOption}
                      onClick={() => {
                        setTaille(option.taille);
                        setQuantite(1);
                      }}
                      className={cn(
                        "group min-w-14 rounded-xl border px-3.5 py-2.5 text-left transition",
                        selectionnee
                          ? "border-terracotta-500 bg-terracotta-50 ring-2 ring-terracotta-100"
                          : "border-navy-900/10 bg-white hover:border-terracotta-300",
                        !disponibleOption && "cursor-not-allowed opacity-40 line-through"
                      )}
                      aria-pressed={selectionnee}
                    >
                      <span className="block text-sm font-bold text-navy-900">{option.taille}</span>
                      <span className="mt-0.5 block text-[10px] text-navy-400">
                        {option.couleur ? `${option.couleur} · ` : ""}
                        {option.stock > 0 ? `${option.stock} dispo.` : "épuisé"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="inline-flex h-12 items-center rounded-full border border-navy-900/15 bg-white px-1.5">
              <button
                type="button"
                onClick={() => setQuantite((q) => Math.max(1, q - 1))}
                disabled={quantite <= 1 || stockDisponible <= 0}
                className="flex h-9 w-9 items-center justify-center rounded-full text-navy-600 transition hover:bg-sand disabled:opacity-30"
                aria-label="Diminuer la quantité"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-bold text-navy-900">{quantite}</span>
              <button
                type="button"
                onClick={() => setQuantite((q) => Math.min(stockDisponible, q + 1))}
                disabled={quantite >= stockDisponible || stockDisponible <= 0}
                className="flex h-9 w-9 items-center justify-center rounded-full text-navy-600 transition hover:bg-sand disabled:opacity-30"
                aria-label="Augmenter la quantité"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => ajouterAuPanier(false)}
              disabled={stockDisponible <= 0}
              className="btn-primary h-12 flex-1 px-6"
            >
              <ShoppingBag className="h-4 w-4" />
              Ajouter au panier
            </button>
            <button
              type="button"
              onClick={() => ajouterAuPanier(true)}
              disabled={stockDisponible <= 0}
              className="btn-dark h-12 px-5"
            >
              Acheter maintenant
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {produit.tags?.map((tag) => (
              <Link
                key={tag}
                href={`/products?tag=${encodeURIComponent(tag)}`}
                className="chip transition hover:border-terracotta-300 hover:text-terracotta-700"
              >
                #{tag}
              </Link>
            ))}
          </div>

          {/* VENDEUR */}
          {vendeur && (
            <div className="surface-card mt-6 flex flex-wrap items-center gap-4 p-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 font-display text-lg font-semibold text-gold-300">
                {initiales(vendeur.nom_boutique, "")}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-navy-400">
                  Vendu par
                </p>
                <Link
                  href={`/sellers/${vendeur._id}`}
                  className="flex items-center gap-1.5 font-display text-lg font-semibold text-navy-900 hover:text-terracotta-700"
                >
                  {vendeur.nom_boutique}
                  {vendeur.certifie && <BadgeCheck className="h-4 w-4 text-gold-600" />}
                </Link>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-navy-400">
                  <MapPin className="h-3 w-3" />
                  {vendeur.adresse?.ville}
                  {vendeur.adresse?.gouvernorat ? `, ${vendeur.adresse.gouvernorat}` : ""}
                </p>
              </div>
              <Link href={`/sellers/${vendeur._id}`} className="btn-secondary h-9 px-4 text-xs">
                <Store className="h-3.5 w-3.5" />
                La boutique
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* CARACTÉRISTIQUES */}
      {caracteristiques.length > 0 && (
        <section className="mt-12">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-2xl font-semibold text-navy-900">Caractéristiques</h2>
            <span className="h-px flex-1 bg-linen" />
          </div>
          <div className="mt-4 overflow-hidden rounded-2xl border border-linen/80 bg-white">
            <dl className="grid sm:grid-cols-2">
              {caracteristiques.map(([cle, valeur], index) => (
                <div
                  key={cle}
                  className={cn(
                    "flex items-start justify-between gap-4 px-4 py-3 text-sm",
                    index < caracteristiques.length - 1 && "border-b border-linen/60",
                    index % 2 === 0 && "sm:border-r sm:border-linen/60"
                  )}
                >
                  <dt className="text-navy-400">{humaniserCle(cle)}</dt>
                  <dd className="text-right font-medium text-navy-800">
                    {formatCaracteristique(valeur)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {/* AVIS */}
      <section className="mt-12" id="avis">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-kicker">Retours clients</p>
            <h2 className="font-display text-2xl font-semibold text-navy-900 sm:text-3xl">
              Avis vérifiés
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <RatingStars note={note} size="md" showValue />
              <span className="text-sm text-navy-500">
                {nbAvis > 0
                  ? `${formatNombre(nbAvis)} avis · moyenne ${note.toFixed(2)}/5`
                  : "Soyez le premier à donner votre avis"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ChevronDown className="h-4 w-4 text-navy-400" />
            <label htmlFor="tri-avis" className="sr-only">Trier les avis</label>
            <select
              id="tri-avis"
              value={triAvis}
              onChange={(event) => {
                setTriAvis(event.target.value as typeof triAvis);
                setPageAvis(1);
              }}
              className="select-field h-9 w-44 py-1.5 text-xs"
            >
              {TRIS_AVIS.map((option) => (
                <option key={option.valeur} value={option.valeur}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div>
            {avis.loading ? (
              <LoadingState label="Chargement des avis…" />
            ) : avis.error ? (
              <ErrorState message={avis.error} onRetry={avis.reload} />
            ) : (avis.data ?? []).length === 0 ? (
              <EmptyState
                title="Aucun avis publié"
                description="Les avis MEDINA sont rédigés par des clients ayant réellement acheté le produit."
              />
            ) : (
              <div className="space-y-3">
                {(avis.data ?? []).map((item) => (
                  <article key={item._id} className="surface-card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-terracotta-100 text-xs font-bold text-terracotta-700">
                          {initiales(item.client?.prenom, item.client?.nom)}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-navy-900">
                            {[item.client?.prenom, item.client?.nom].filter(Boolean).join(" ") || "Client MEDINA"}
                          </p>
                          <p className="text-[11px] text-navy-400">{formatDate(item.date)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <RatingStars note={item.note} size="sm" />
                        {item.achat_verifie && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
                            <BadgeCheck className="h-3 w-3" />
                            Achat vérifié
                          </span>
                        )}
                      </div>
                    </div>
                    <h3 className="mt-3 font-display text-lg font-semibold text-navy-900">{item.titre}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-navy-600">{item.commentaire}</p>
                    <div className="mt-3 flex items-center gap-3 border-t border-linen/60 pt-2.5 text-[11px] text-navy-400">
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3 text-gold-500" />
                        {item.votes_utiles} vote{item.votes_utiles > 1 ? "s" : ""} utile{item.votes_utiles > 1 ? "s" : ""}
                      </span>
                      {item.reponse_vendeur && (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <Check className="h-3 w-3" />
                          Réponse du vendeur
                        </span>
                      )}
                    </div>
                  </article>
                ))}
                {avis.pagination && (
                  <Pagination
                    className="pt-3"
                    page={avis.pagination.page}
                    totalPages={avis.pagination.totalPages}
                    onChange={setPageAvis}
                  />
                )}
              </div>
            )}
          </div>

          <div className="space-y-4">
            {!hydrated ? (
              <div className="surface-card h-48 animate-pulse bg-sand" />
            ) : customer ? (
              <ReviewForm
                produitId={produit._id}
                clientId={customer._id}
                clientPrenom={customer.prenom}
                onPublished={() => {
                  avis.reload();
                  detail.reload();
                }}
              />
            ) : (
              <div>
                <CustomerLoginForm compact />
                <p className="mt-3 text-center text-xs leading-relaxed text-navy-400">
                  La publication d’un avis est réservée aux clients possédant une commande
                  contenant ce produit.
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-gold-200 bg-gold-50 p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-gold-900">
                <ShieldCheck className="h-4 w-4" />
                Des avis authentiques
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-gold-800/80">
                Chaque avis est rattaché à une commande réelle de la base MEDINA. Un client
                ne peut publier qu’un seul avis par produit et par commande.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SIMILAIRES */}
      <section className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="section-kicker">Dans le même univers</p>
            <h2 className="font-display text-2xl font-semibold text-navy-900 sm:text-3xl">
              Vous aimerez aussi
            </h2>
          </div>
          <Link
            href={`/products?categorie=${encodeURIComponent(categorie ?? "")}`}
            className="link-underline text-sm font-semibold text-terracotta-700"
          >
            Tout voir
          </Link>
        </div>
        <div className="mt-5">
          {similaires.loading ? (
            <ProductGridSkeleton count={4} />
          ) : similaires.error ? (
            <ErrorState message={similaires.error} onRetry={similaires.reload} />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {(similaires.data ?? [])
                .filter((item) => item._id !== produit._id)
                .slice(0, 4)
                .map((item) => (
                  <ProductCard key={item._id} produit={item} compact />
                ))}
            </div>
          )}
        </div>
      </section>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-linen pt-6">
        <Link href="/products" className="btn-secondary">
          <ArrowLeft className="h-4 w-4" />
          Continuer mes achats
        </Link>
        <button type="button" onClick={detail.reload} className="btn-ghost text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Actualiser la fiche
        </button>
      </div>
    </div>
  );
}

function ReviewForm({
  produitId,
  clientId,
  clientPrenom,
  onPublished
}: {
  produitId: string;
  clientId: string;
  clientPrenom: string;
  onPublished: () => void;
}) {
  const { showToast } = useToast();
  const [note, setNote] = useState(5);
  const [titre, setTitre] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const soumettre = async (event: FormEvent) => {
    event.preventDefault();
    setErreur(null);
    setEnvoi(true);
    try {
      await apiPost<CreateReviewResponse>("/reviews", {
        produit_id: produitId,
        client_id: clientId,
        note,
        titre: titre.trim(),
        commentaire: commentaire.trim()
      });
      showToast("Merci ! Votre avis a été publié et la note du produit actualisée.", "success");
      setTitre("");
      setCommentaire("");
      setNote(5);
      onPublished();
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : "Impossible de publier votre avis.";
      setErreur(message);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <form onSubmit={soumettre} className="surface-card p-5">
      <span className="badge-gold">
        <Heart className="h-3.5 w-3.5" />
        Votre avis
      </span>
      <h2 className="mt-3 font-display text-xl font-semibold text-navy-900">
        Partagez votre expérience
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-navy-400">
        Connecté en tant que <strong className="text-navy-600">{clientPrenom}</strong>.
        L’avis sera rattaché automatiquement à l’une de vos commandes contenant ce produit.
      </p>

      <div className="mt-4">
        <span className="label-field">Votre note</span>
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((etoile) => (
            <button
              key={etoile}
              type="button"
              onClick={() => setNote(etoile)}
              className="rounded-full p-0.5 transition hover:scale-110"
              aria-label={`Donner ${etoile} étoile${etoile > 1 ? "s" : ""}`}
              aria-pressed={note === etoile}
            >
              <Star
                className={cn(
                  "h-6 w-6 transition",
                  etoile <= note ? "text-gold-400" : "text-navy-200"
                )}
                fill={etoile <= note ? "currentColor" : "none"}
                strokeWidth={etoile <= note ? 0 : 1.8}
              />
            </button>
          ))}
          <span className="ml-1 text-sm font-semibold text-navy-700">{note}/5</span>
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="avis-titre" className="label-field">Titre de l’avis</label>
        <input
          id="avis-titre"
          type="text"
          value={titre}
          onChange={(event) => setTitre(event.target.value)}
          minLength={2}
          maxLength={120}
          required
          className="input-field"
          placeholder="Qualité, livraison, conformité…"
        />
      </div>

      <div className="mt-3">
        <label htmlFor="avis-commentaire" className="label-field">Commentaire</label>
        <textarea
          id="avis-commentaire"
          value={commentaire}
          onChange={(event) => setCommentaire(event.target.value)}
          minLength={5}
          maxLength={2000}
          required
          rows={4}
          className="input-field resize-none"
          placeholder="Décrivez votre expérience d’achat…"
        />
      </div>

      {erreur && (
        <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-700">
          {erreur}
        </p>
      )}

      <button type="submit" disabled={envoi} className="btn-primary mt-4 w-full">
        {envoi ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Publication…
          </>
        ) : (
          <>
            <Star className="h-4 w-4" />
            Publier mon avis
          </>
        )}
      </button>
    </form>
  );
}
