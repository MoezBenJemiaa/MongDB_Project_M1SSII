"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Heart,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Star,
  UserRound
} from "lucide-react";
import { CustomerLoginForm } from "@/components/CustomerLoginForm";
import { ProfileManager } from "@/components/account/ProfileManager";
import { Pagination } from "@/components/Pagination";
import {
  EmptyState,
  ErrorState,
  LoadingState
} from "@/components/StateBlocks";
import { useApi } from "@/lib/useApi";
import { useCustomer } from "@/context/CustomerContext";
import {
  cn,
  formatDate,
  formatDateCourte,
  formatDT,
  formatNombre,
  initiales,
  niveauFidelite,
  nomComplet,
  statutClasses,
  statutLabel
} from "@/lib/format";
import { CustomerProfile, Order } from "@/lib/types";

export function AccountView() {
  const { customer, hydrated, logout, updateCustomer } = useCustomer();
  const [page, setPage] = useState(1);

  const profil = useApi<CustomerProfile>(customer ? `/customers/${customer._id}` : null);
  const commandes = useApi<Order[]>(
    customer ? `/customers/${customer._id}/orders?page=${page}&limit=8` : null
  );

  if (!hydrated) {
    return (
      <div className="container-medina py-12">
        <LoadingState label="Ouverture de votre espace client…" />
      </div>
    );
  }

  if (!customer) {
    // La page est protégée par le middleware : ce cas ne survient que si la session expire.
    return (
      <div className="container-medina py-12">
        <div className="mx-auto max-w-md">
          <CustomerLoginForm />
        </div>
      </div>
    );
  }

  const client = profil.data?.client ?? customer;
  const statistiques = profil.data?.statistiques;
  const niveau = niveauFidelite(client.fidelite?.niveau);
  const commandesListe = commandes.data ?? [];

  return (
    <div className="container-medina py-8 sm:py-10">
      <nav className="text-xs text-navy-400" aria-label="Fil d’Ariane">
        <Link href="/" className="hover:text-terracotta-600">Accueil</Link>
        <span className="mx-2">/</span>
        <span className="text-navy-700">Mon compte</span>
      </nav>

      <div className="mt-5 overflow-hidden rounded-3xl bg-navy-900 text-white shadow-soft">
        <div className="relative p-6 sm:p-8">
          <div className="zellige-pattern absolute inset-0 opacity-15" aria-hidden />
          <div className="relative flex flex-wrap items-start gap-5">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 font-display text-2xl font-semibold text-gold-300">
              {initiales(client.prenom, client.nom)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-300">
                Espace client · {client._id}
              </p>
              <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Bonjour {client.prenom}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/60">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" />
                  {client.email}
                </span>
                {client.telephone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" />
                    {client.telephone}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" />
                  Membre depuis {formatDateCourte(client.date_inscription)}
                </span>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <span className={cn("rounded-full px-3 py-1 text-xs font-bold", niveau.classes)}>
                <Sparkles className="mr-1 inline h-3.5 w-3.5" />
                {niveau.label} · {formatNombre(client.fidelite?.points)} pts
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white/70 transition hover:border-white/30 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Se déconnecter
              </button>
            </div>
          </div>

          <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                label: "Commandes",
                valeur: statistiques ? formatNombre(statistiques.nombre_commandes) : "—"
              },
              {
                label: "Total dépensé",
                valeur: statistiques ? formatDT(statistiques.total_depense) : "—"
              },
              {
                label: "Dernière commande",
                valeur: statistiques?.derniere_commande
                  ? formatDateCourte(statistiques.derniere_commande)
                  : "—"
              },
              {
                label: "Points fidélité",
                valeur: formatNombre(client.fidelite?.points)
              }
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                <p className="text-[10px] uppercase tracking-wider text-white/45">{item.label}</p>
                <p className="mt-0.5 text-sm font-bold text-white">{item.valeur}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="section-kicker">Historique</p>
              <h2 className="font-display text-2xl font-semibold text-navy-900 sm:text-3xl">
                Mes commandes
              </h2>
            </div>
            <button type="button" onClick={commandes.reload} className="btn-ghost text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              Actualiser
            </button>
          </div>

          <div className="mt-5">
            {commandes.loading ? (
              <LoadingState label="Chargement de vos commandes…" />
            ) : commandes.error ? (
              <ErrorState message={commandes.error} onRetry={commandes.reload} />
            ) : commandesListe.length === 0 ? (
              <EmptyState
                title="Aucune commande pour l’instant"
                description="Votre historique apparaîtra ici dès votre première commande MEDINA."
                action={
                  <Link href="/products" className="btn-primary">
                    <ShoppingBag className="h-4 w-4" />
                    Découvrir la boutique
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {commandesListe.map((commande) => {
                  const articles = commande.lignes.reduce((total, ligne) => total + ligne.quantite, 0);
                  return (
                    <Link
                      key={commande._id}
                      href={`/account/orders/${commande._id}`}
                      className="group surface-card block p-4 transition hover:-translate-y-0.5 hover:border-terracotta-200 hover:shadow-soft sm:p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-display text-lg font-semibold text-navy-900">
                              {commande.numero}
                            </p>
                            <span
                              className={cn(
                                "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                                statutClasses(commande.statut)
                              )}
                            >
                              {statutLabel(commande.statut)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-navy-400">
                            {formatDate(commande.date_commande)} · {articles} article{articles > 1 ? "s" : ""}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-display text-xl font-semibold text-navy-900">
                            {formatDT(commande.montant_total)}
                          </p>
                          <p className="text-[10px] text-navy-400">
                            {commande.lignes.length} référence{commande.lignes.length > 1 ? "s" : ""}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2 border-t border-linen/70 pt-3">
                        {commande.lignes.slice(0, 3).map((ligne) => (
                          <span
                            key={`${commande._id}-${ligne.sku}-${ligne.taille ?? ""}`}
                            className="chip text-[10px]"
                          >
                            {ligne.quantite} × {ligne.nom}
                          </span>
                        ))}
                        {commande.lignes.length > 3 && (
                          <span className="chip text-[10px]">
                            +{commande.lignes.length - 3} autre{commande.lignes.length - 3 > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-end gap-1 text-xs font-semibold text-terracotta-600">
                        Voir le détail
                        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                      </div>
                    </Link>
                  );
                })}

                {commandes.pagination && (
                  <Pagination
                    className="pt-3"
                    page={commandes.pagination.page}
                    totalPages={commandes.pagination.totalPages}
                    onChange={(nouvellePage) => {
                      setPage(nouvellePage);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  />
                )}
              </div>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <ProfileManager key={client._id} client={client} onUpdated={(c) => { updateCustomer(c); profil.reload(); }} />

          <div className="rounded-2xl border border-gold-200 bg-gold-50 p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-gold-900">
              <Sparkles className="h-4 w-4" />
              Programme fidélité
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-gold-800/80">
              Vous êtes au niveau <strong>{niveau.label}</strong> avec{" "}
              {formatNombre(client.fidelite?.points)} points cumulés. Chaque commande
              livrée alimente votre historique et vos points.
            </p>
          </div>

          {profil.error && (
            <ErrorState message={profil.error} onRetry={profil.reload} className="text-left" />
          )}
        </aside>
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-linen pt-6">
        <Link href="/products" className="btn-secondary">
          <ShoppingBag className="h-4 w-4" />
          Continuer mes achats
        </Link>
        <p className="flex items-center gap-1.5 text-xs text-navy-400">
          <UserRound className="h-3.5 w-3.5" />
          {nomComplet(client.prenom, client.nom)} · {client.email}
        </p>
      </div>
    </div>
  );
}
