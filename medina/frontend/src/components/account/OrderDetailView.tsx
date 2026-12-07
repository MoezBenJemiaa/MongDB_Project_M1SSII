"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  CreditCard,
  MapPin,
  Package,
  PackageCheck,
  Printer,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Truck,
  XCircle
} from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateBlocks";
import { useApi } from "@/lib/useApi";
import { useCustomer } from "@/context/CustomerContext";
import {
  cn,
  formatDate,
  formatDateHeure,
  formatDT,
  nomComplet,
  paiementLabel,
  statutClasses,
  statutLabel
} from "@/lib/format";
import { OrderResponse } from "@/lib/types";

const ICONES_STATUT: Record<string, typeof Clock> = {
  en_attente: Clock,
  payee: CreditCard,
  expediee: Truck,
  livree: PackageCheck,
  annulee: XCircle,
  retournee: RotateCcw
};

function afficherPaiement(mode?: string): string {
  return paiementLabel(mode);
}

export function OrderDetailView() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const { customer, hydrated } = useCustomer();
  const resultat = useApi<OrderResponse>(id ? `/orders/${id}` : null);

  if (resultat.loading) {
    return (
      <div className="container-medina py-12">
        <LoadingState label="Chargement de la commande…" />
      </div>
    );
  }

  if (resultat.error) {
    return (
      <div className="container-medina py-16">
        <ErrorState message={resultat.error} onRetry={resultat.reload} />
        <div className="mt-6 text-center">
          <Link href="/account" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" />
            Retour à mon compte
          </Link>
        </div>
      </div>
    );
  }

  const commande = resultat.data?.commande;
  const client = resultat.data?.client ?? null;

  if (!commande) {
    return (
      <div className="container-medina py-16">
        <EmptyState
          title="Commande introuvable"
          description="Cette commande n’existe pas dans la base MEDINA."
          action={
            <Link href="/account" className="btn-primary">
              Voir mon compte
            </Link>
          }
        />
      </div>
    );
  }

  const proprietaireDifferent =
    hydrated && customer && client && customer._id !== client._id;

  const historique = [...(commande.historique_statuts ?? [])].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  const StatutIcone = ICONES_STATUT[commande.statut] ?? Package;
  const totalArticles = commande.lignes.reduce((somme, ligne) => somme + ligne.quantite, 0);

  return (
    <div className="container-medina py-8 sm:py-10">
      <nav className="text-xs text-navy-400" aria-label="Fil d’Ariane">
        <Link href="/" className="hover:text-terracotta-600">Accueil</Link>
        <span className="mx-2">/</span>
        <Link href="/account" className="hover:text-terracotta-600">Mon compte</Link>
        <span className="mx-2">/</span>
        <span className="text-navy-700">{commande.numero}</span>
      </nav>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
              {commande.numero}
            </h1>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                statutClasses(commande.statut)
              )}
            >
              <StatutIcone className="h-3.5 w-3.5" />
              {statutLabel(commande.statut)}
            </span>
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-navy-400">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              Passée le {formatDateHeure(commande.date_commande)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShoppingBag className="h-3.5 w-3.5" />
              {totalArticles} article{totalArticles > 1 ? "s" : ""}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={resultat.reload} className="btn-ghost text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Actualiser
          </button>
          <button type="button" onClick={() => window.print()} className="btn-secondary text-xs">
            <Printer className="h-3.5 w-3.5" />
            Imprimer
          </button>
          <Link href="/account" className="btn-secondary text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            Mes commandes
          </Link>
        </div>
      </div>

      {proprietaireDifferent && (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Cette commande est rattachée à un autre compte client. Vous consultez actuellement
          un détail de démonstration.
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <section className="surface-card overflow-hidden">
            <div className="border-b border-linen/70 px-5 py-4">
              <h2 className="font-display text-xl font-semibold text-navy-900">
                Articles commandés
              </h2>
              <p className="mt-0.5 text-xs text-navy-400">
                Les prix affichés sont ceux appliqués au moment de la commande.
              </p>
            </div>
            <ul className="divide-y divide-linen/60">
              {commande.lignes.map((ligne, index) => (
                <li
                  key={`${ligne.sku}-${ligne.taille ?? ""}-${index}`}
                  className="flex flex-wrap items-center gap-4 px-5 py-4"
                >
                  <Link href={`/products/${ligne.produit_id}`} className="shrink-0">
                    <ProductImage
                      src={resultat.data?.images?.[String(ligne.produit_id)]}
                      sizes="64px"
                      alt={ligne.nom}
                      categorie={ligne.categorie}
                      className="h-16 w-16 rounded-xl"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/products/${ligne.produit_id}`}
                      className="font-semibold text-navy-900 hover:text-terracotta-700"
                    >
                      {ligne.nom}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-navy-400">
                      {ligne.categorie} · {ligne.sku}
                      {ligne.taille ? ` · Taille ${ligne.taille}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-navy-900">
                      {formatDT(ligne.prix_unitaire * ligne.quantite)}
                    </p>
                    <p className="text-[11px] text-navy-400">
                      {ligne.quantite} × {formatDT(ligne.prix_unitaire)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="surface-card p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-navy-900">Suivi de la commande</h2>
            {historique.length === 0 ? (
              <p className="mt-2 text-sm text-navy-400">Aucun historique de statut enregistré.</p>
            ) : (
              <ol className="mt-5 space-y-0">
                {historique.map((etape, index) => {
                  const Icone = ICONES_STATUT[etape.statut] ?? Clock;
                  const dernier = index === historique.length - 1;
                  return (
                    <li key={`${etape.statut}-${etape.date}-${index}`} className="relative flex gap-4 pb-6 last:pb-0">
                      {!dernier && (
                        <span
                          className="absolute left-[17px] top-9 h-[calc(100%-1.5rem)] w-px bg-linen"
                          aria-hidden
                        />
                      )}
                      <span
                        className={cn(
                          "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                          dernier
                            ? "bg-terracotta-500 text-white"
                            : "bg-sand text-navy-500"
                        )}
                      >
                        <Icone className="h-4 w-4" />
                      </span>
                      <div className="pt-1">
                        <p className="text-sm font-semibold text-navy-900">
                          {statutLabel(etape.statut)}
                        </p>
                        <p className="text-[11px] text-navy-400">{formatDateHeure(etape.date)}</p>
                        {etape.commentaire && (
                          <p className="mt-1 text-xs text-navy-500">{etape.commentaire}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="surface-card p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
              <CircleDollarSign className="h-4 w-4 text-gold-700" />
              Récapitulatif
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-navy-500">Sous-total</dt>
                <dd className="font-semibold text-navy-900">{formatDT(commande.sous_total)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-navy-500">Livraison</dt>
                <dd className="font-semibold text-navy-900">{formatDT(commande.frais_livraison)}</dd>
              </div>
              {typeof commande.remise === "number" && commande.remise > 0 && (
                <div className="flex items-center justify-between">
                  <dt className="text-navy-500">Remise</dt>
                  <dd className="font-semibold text-emerald-600">−{formatDT(commande.remise)}</dd>
                </div>
              )}
              <div className="flex items-end justify-between border-t border-linen pt-3">
                <dt className="font-display text-lg font-semibold text-navy-900">Total</dt>
                <dd className="font-display text-2xl font-semibold text-navy-900">
                  {formatDT(commande.montant_total)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="surface-card p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
              <CreditCard className="h-4 w-4 text-terracotta-600" />
              Paiement
            </h2>
            <p className="mt-2 text-sm font-semibold text-navy-900">
              {afficherPaiement(commande.paiement?.mode)}
            </p>
            <p className="mt-1 text-xs text-navy-400">
              {commande.paiement?.date
                ? `Enregistré le ${formatDateHeure(commande.paiement.date)}`
                : "Paiement à effectuer à la livraison"}
            </p>
            {commande.statut === "annulee" && (
              <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
                Cette commande a été annulée.
              </p>
            )}
          </div>

          <div className="surface-card p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
              <MapPin className="h-4 w-4 text-emerald-600" />
              Livraison
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-navy-600">
              {commande.livraison?.adresse?.rue}
              <br />
              {commande.livraison?.adresse?.code_postal}{" "}
              {commande.livraison?.adresse?.ville}
              <br />
              {commande.livraison?.adresse?.gouvernorat}
            </p>
            <dl className="mt-3 space-y-1.5 border-t border-linen/70 pt-3 text-[11px]">
              {commande.livraison?.transporteur && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-navy-400">Transporteur</dt>
                  <dd className="font-semibold text-navy-700">{commande.livraison.transporteur}</dd>
                </div>
              )}
              {commande.livraison?.date_expedition && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-navy-400">Expédition</dt>
                  <dd className="font-semibold text-navy-700">
                    {formatDate(commande.livraison.date_expedition)}
                  </dd>
                </div>
              )}
              {commande.livraison?.date_livraison && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-navy-400">Livraison</dt>
                  <dd className="font-semibold text-emerald-700">
                    {formatDate(commande.livraison.date_livraison)}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {client && (
            <div className="surface-card p-5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
                <BadgeCheck className="h-4 w-4 text-gold-600" />
                Client
              </h2>
              <p className="mt-2 text-sm font-semibold text-navy-900">
                {nomComplet(client.prenom, client.nom)}
              </p>
              <p className="text-xs text-navy-400">{client.email}</p>
              {client.telephone && <p className="text-xs text-navy-400">{client.telephone}</p>}
              <p className="mt-2 text-[10px] text-navy-300">Identifiant : {client._id}</p>
            </div>
          )}

          {commande.statut === "livree" && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                Commande livrée
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-emerald-700">
                Vous pouvez publier un avis vérifié depuis la fiche de chaque produit reçu.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
