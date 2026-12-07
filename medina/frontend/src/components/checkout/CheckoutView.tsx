"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Banknote,
  CheckCircle2,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Truck,
  UserRound
} from "lucide-react";
import { CustomerLoginForm } from "@/components/CustomerLoginForm";
import { ProductImage } from "@/components/ProductImage";
import { EmptyState, LoadingState } from "@/components/StateBlocks";
import { useCart } from "@/context/CartContext";
import { useCustomer } from "@/context/CustomerContext";
import { useToast } from "@/context/ToastContext";
import { apiPost, ApiError } from "@/lib/api";
import { cn, formatDT, nomComplet } from "@/lib/format";
import { Adresse, CreateOrderPayload, Order } from "@/lib/types";

const GOUVERNORATS = [
  "Ariana",
  "Béja",
  "Ben Arous",
  "Bizerte",
  "Gabès",
  "Gafsa",
  "Jendouba",
  "Kairouan",
  "Kasserine",
  "Kébili",
  "Le Kef",
  "Mahdia",
  "La Manouba",
  "Médenine",
  "Monastir",
  "Nabeul",
  "Sfax",
  "Sidi Bouzid",
  "Siliana",
  "Sousse",
  "Tataouine",
  "Tozeur",
  "Tunis",
  "Zaghouan"
];

const MODES_PAIEMENT = [
  {
    valeur: "paiement_a_la_livraison",
    label: "Paiement à la livraison",
    description: "Réglez en espèces à la réception. Disponible partout en Tunisie.",
    icon: Banknote
  },
  {
    valeur: "carte_bancaire",
    label: "Carte bancaire",
    description: "Simulation de paiement sécurisé — aucun débit réel.",
    icon: CreditCard
  },
  {
    valeur: "virement",
    label: "Virement bancaire",
    description: "Les coordonnées sont communiquées après validation.",
    icon: Landmark
  },
  {
    valeur: "e-dinar",
    label: "e-Dinar",
    description: "Paiement mobile simulé avec la monnaie électronique tunisienne.",
    icon: Smartphone
  }
] as const;

type ModePaiement = (typeof MODES_PAIEMENT)[number]["valeur"];

export function CheckoutView() {
  const { items, hydrated: cartHydrate, sousTotal, fraisLivraison, total, clearCart } = useCart();
  const { customer, hydrated: clientHydrate } = useCustomer();
  const { showToast } = useToast();

  const [rue, setRue] = useState("");
  const [ville, setVille] = useState("");
  const [gouvernorat, setGouvernorat] = useState("");
  const [codePostal, setCodePostal] = useState("");
  const [modePaiement, setModePaiement] = useState<ModePaiement>("paiement_a_la_livraison");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [commande, setCommande] = useState<Order | null>(null);

  useEffect(() => {
    if (!customer) return;
    const adresse = customer.adresses?.find((a) => a.par_defaut) ?? customer.adresses?.[0];
    if (!adresse) return;
    setRue((valeur) => valeur || adresse.rue || "");
    setVille((valeur) => valeur || adresse.ville || "");
    setGouvernorat((valeur) => valeur || adresse.gouvernorat || "");
    setCodePostal((valeur) => valeur || adresse.code_postal || "");
  }, [customer]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [commande]);

  const soumettre = async (event: FormEvent) => {
    event.preventDefault();
    if (!customer) return;
    if (items.length === 0) {
      setErreur("Votre panier est vide.");
      return;
    }

    setErreur(null);
    setEnvoi(true);

    const adresse: Adresse = {
      rue: rue.trim(),
      ville: ville.trim(),
      gouvernorat: gouvernorat.trim(),
      code_postal: codePostal.trim()
    };

    const payload: CreateOrderPayload = {
      client_id: customer._id,
      lignes: items.map((item) => ({
        produit_id: item.produitId,
        quantite: item.quantite,
        ...(item.taille ? { taille: item.taille } : {})
      })),
      adresse,
      mode_paiement: modePaiement
    };

    try {
      const reponse = await apiPost<Order>("/orders", payload);
      setCommande(reponse.data);
      clearCart();
      showToast("Votre commande a bien été enregistrée.", "success");
    } catch (error) {
      const details = error instanceof ApiError ? error.details : undefined;
      const stockInfo = details as
        | { stock_disponible?: number; quantite_demandee?: number }
        | undefined;
      const suffixe =
        stockInfo?.stock_disponible !== undefined
          ? ` Stock disponible : ${stockInfo.stock_disponible}, quantité demandée : ${stockInfo.quantite_demandee}.`
          : "";
      setErreur(
        error instanceof ApiError
          ? `${error.message}${suffixe}`
          : "La commande n’a pas pu être enregistrée. Réessayez dans un instant."
      );
    } finally {
      setEnvoi(false);
    }
  };

  if (!cartHydrate || !clientHydrate) {
    return (
      <div className="container-medina py-12">
        <LoadingState label="Préparation de votre commande…" />
      </div>
    );
  }

  if (commande) {
    return (
      <div className="container-medina py-12 sm:py-16">
        <div className="mx-auto max-w-2xl">
          <div className="surface-card overflow-hidden">
            <div className="relative overflow-hidden bg-gradient-to-br from-emerald-50 via-ivory to-gold-50 p-8 text-center sm:p-10">
              <div className="zellige-pattern absolute inset-0 opacity-40" aria-hidden />
              <span className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </span>
              <p className="relative mt-5 section-kicker text-emerald-700">Commande confirmée</p>
              <h1 className="relative mt-2 font-display text-3xl font-semibold text-navy-900 sm:text-4xl">
                Merci pour votre confiance !
              </h1>
              <p className="relative mx-auto mt-2 max-w-md text-sm leading-relaxed text-navy-500">
                Votre commande <strong className="text-navy-800">{commande.numero}</strong> a été
                enregistrée. Le stock a été réservé automatiquement et votre commande
                apparaît désormais dans votre espace client.
              </p>
            </div>

            <div className="p-6 sm:p-8">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div className="surface-muted p-4">
                  <dt className="text-[11px] uppercase tracking-wider text-navy-400">Montant total</dt>
                  <dd className="mt-1 font-display text-2xl font-semibold text-navy-900">
                    {formatDT(commande.montant_total)}
                  </dd>
                </div>
                <div className="surface-muted p-4">
                  <dt className="text-[11px] uppercase tracking-wider text-navy-400">Paiement</dt>
                  <dd className="mt-1 text-sm font-semibold text-navy-900">
                    {MODES_PAIEMENT.find((mode) => mode.valeur === commande.paiement.mode)?.label ??
                      commande.paiement.mode}
                  </dd>
                </div>
                <div className="surface-muted p-4 sm:col-span-2">
                  <dt className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-navy-400">
                    <MapPin className="h-3.5 w-3.5" />
                    Adresse de livraison
                  </dt>
                  <dd className="mt-1 text-sm text-navy-800">
                    {commande.livraison.adresse.rue}, {commande.livraison.adresse.ville}{" "}
                    {commande.livraison.adresse.code_postal},{" "}
                    {commande.livraison.adresse.gouvernorat}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link href={`/account/orders/${commande._id}`} className="btn-primary flex-1">
                  Suivre ma commande
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/products" className="btn-secondary flex-1">
                  Continuer mes achats
                </Link>
              </div>

              <p className="mt-4 text-center text-[11px] leading-relaxed text-navy-400">
                Démonstration académique : aucun paiement réel n’a été effectué. Les données
                sont enregistrées dans la base MongoDB locale MEDINA.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-medina py-12">
        <EmptyState
          title="Aucun article à commander"
          description="Ajoutez des produits à votre panier avant de passer commande."
          action={
            <Link href="/products" className="btn-primary">
              <ShoppingBag className="h-4 w-4" />
              Voir la boutique
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-medina py-8 sm:py-10">
      <nav className="text-xs text-navy-400" aria-label="Fil d’Ariane">
        <Link href="/" className="hover:text-terracotta-600">Accueil</Link>
        <span className="mx-2">/</span>
        <Link href="/cart" className="hover:text-terracotta-600">Panier</Link>
        <span className="mx-2">/</span>
        <span className="text-navy-700">Commande</span>
      </nav>

      <div className="mt-4">
        <p className="section-kicker">Dernière étape</p>
        <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-navy-900 sm:text-5xl">
          Finaliser ma commande
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-navy-500">
          Vérifiez votre adresse, choisissez votre mode de paiement et validez. Le stock
          est réservé de façon atomique au moment de la confirmation.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {!customer ? (
            <div>
              <CustomerLoginForm />
              <p className="mt-3 flex items-start gap-2 rounded-2xl border border-linen bg-sand/50 p-4 text-xs leading-relaxed text-navy-500">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
                Une identification est nécessaire pour rattacher la commande à un client
                réel de la base. Le jeu de données ne contient pas de mot de passe : la
                connexion se fait par identifiant client ou e-mail.
              </p>
            </div>
          ) : (
            <form onSubmit={soumettre} className="space-y-5">
              <section className="surface-card p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-terracotta-100 text-terracotta-700">
                    <UserRound className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-xl font-semibold text-navy-900">Client</h2>
                    <p className="text-xs text-navy-400">
                      {nomComplet(customer.prenom, customer.nom)} · {customer.email}
                    </p>
                  </div>
                  <Link href="/account" className="ml-auto text-xs font-semibold text-terracotta-600 hover:underline">
                    Changer
                  </Link>
                </div>
              </section>

              <section className="surface-card p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold-100 text-gold-800">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-xl font-semibold text-navy-900">
                      Adresse de livraison
                    </h2>
                    <p className="text-xs text-navy-400">
                      Pré-remplie depuis votre adresse par défaut, modifiable.
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="rue" className="label-field">Rue et numéro</label>
                    <input
                      id="rue"
                      type="text"
                      value={rue}
                      onChange={(event) => setRue(event.target.value)}
                      required
                      minLength={2}
                      maxLength={160}
                      className="input-field"
                      placeholder="12, rue de la Médina"
                      autoComplete="street-address"
                    />
                  </div>
                  <div>
                    <label htmlFor="ville" className="label-field">Ville</label>
                    <input
                      id="ville"
                      type="text"
                      value={ville}
                      onChange={(event) => setVille(event.target.value)}
                      required
                      minLength={2}
                      maxLength={80}
                      className="input-field"
                      placeholder="Tunis"
                      autoComplete="address-level2"
                    />
                  </div>
                  <div>
                    <label htmlFor="gouvernorat" className="label-field">Gouvernorat</label>
                    <input
                      id="gouvernorat"
                      type="text"
                      list="gouvernorats"
                      value={gouvernorat}
                      onChange={(event) => setGouvernorat(event.target.value)}
                      required
                      minLength={2}
                      maxLength={80}
                      className="input-field"
                      placeholder="Tunis"
                      autoComplete="address-level1"
                    />
                    <datalist id="gouvernorats">
                      {GOUVERNORATS.map((nom) => (
                        <option key={nom} value={nom} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label htmlFor="code-postal" className="label-field">Code postal</label>
                    <input
                      id="code-postal"
                      type="text"
                      value={codePostal}
                      onChange={(event) => setCodePostal(event.target.value)}
                      required
                      minLength={2}
                      maxLength={10}
                      className="input-field"
                      placeholder="1000"
                      autoComplete="postal-code"
                      inputMode="numeric"
                    />
                  </div>
                </div>
              </section>

              <section className="surface-card p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <CreditCard className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-xl font-semibold text-navy-900">
                      Mode de paiement
                    </h2>
                    <p className="text-xs text-navy-400">
                      Aucun débit réel : démonstration académique.
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {MODES_PAIEMENT.map((mode) => {
                    const Icon = mode.icon;
                    const selectionne = modePaiement === mode.valeur;
                    return (
                      <label
                        key={mode.valeur}
                        className={cn(
                          "flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition",
                          selectionne
                            ? "border-terracotta-400 bg-terracotta-50/60 ring-2 ring-terracotta-100"
                            : "border-navy-900/10 bg-white hover:border-terracotta-200"
                        )}
                      >
                        <input
                          type="radio"
                          name="mode-paiement"
                          value={mode.valeur}
                          checked={selectionne}
                          onChange={() => setModePaiement(mode.valeur)}
                          className="sr-only"
                        />
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                            selectionne
                              ? "bg-terracotta-500 text-white"
                              : "bg-sand text-navy-600"
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span>
                          <span className="block text-sm font-semibold text-navy-900">{mode.label}</span>
                          <span className="mt-0.5 block text-[11px] leading-relaxed text-navy-400">
                            {mode.description}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>

              {erreur && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-relaxed text-rose-700">
                  {erreur}
                </div>
              )}

              <button type="submit" disabled={envoi} className="btn-primary w-full py-3.5 text-base lg:hidden">
                {envoi ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Validation en cours…
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Confirmer la commande · {formatDT(total)}
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="surface-card p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-navy-900">
              Votre commande
            </h2>
            <ul className="mt-4 space-y-3">
              {items.map((item) => (
                <li key={item.key} className="flex items-center gap-3">
                  <ProductImage
                    src={item.image}
                    alt={item.nom}
                    categorie={item.categorie}
                    className="h-14 w-14 shrink-0 rounded-xl"
                    imageClassName="object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-navy-900">{item.nom}</p>
                    <p className="text-[10px] text-navy-400">
                      {item.quantite} × {formatDT(item.prixUnitaire)}
                      {item.taille ? ` · ${item.taille}` : ""}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-navy-800">
                    {formatDT(item.prixUnitaire * item.quantite)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t border-linen pt-3 text-sm">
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
              <div className="flex items-end justify-between border-t border-linen pt-3">
                <dt className="font-display text-lg font-semibold text-navy-900">Total</dt>
                <dd className="font-display text-2xl font-semibold text-navy-900">{formatDT(total)}</dd>
              </div>
            </dl>

            {customer && (
              <button
                type="button"
                onClick={() => {
                  const formulaire = document.querySelector("form");
                  formulaire?.requestSubmit();
                }}
                disabled={envoi}
                className="btn-primary mt-5 hidden w-full py-3 lg:inline-flex"
              >
                {envoi ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Validation…
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Confirmer la commande
                  </>
                )}
              </button>
            )}

            <Link href="/cart" className="btn-ghost mt-2 w-full text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              Modifier le panier
            </Link>

            <div className="mt-4 space-y-2 border-t border-linen pt-4 text-[11px] text-navy-500">
              <p className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Stock réservé atomiquement, sans survente.
              </p>
              <p className="flex items-center gap-2">
                <PackageCheck className="h-3.5 w-3.5 text-gold-700" />
                Expédition soignée sous 24 à 48 h.
              </p>
              <p className="flex items-center gap-2">
                <BadgeCheck className="h-3.5 w-3.5 text-terracotta-600" />
                Commande rattachée à votre compte client.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
