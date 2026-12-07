"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Package, ShoppingBag } from "lucide-react";
import { Pagination } from "@/components/Pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateBlocks";
import { useApi } from "@/lib/useApi";
import { cn, formatDate, formatDT, statutClasses, statutLabel } from "@/lib/format";
import { Order } from "@/lib/types";

const FILTRES = ["", "en_attente", "payee", "expediee", "livree", "annulee", "retournee"];

/** Historique complet des commandes du client connecté (GET /api/customers/me/orders). */
export function OrdersHistory() {
  const [page, setPage] = useState(1);
  const [statut, setStatut] = useState("");
  const commandes = useApi<Order[]>(`/customers/me/orders?page=${page}&limit=10`);
  const liste = (commandes.data ?? []).filter((c) => !statut || c.statut === statut);

  return (
    <div className="container-medina py-8 sm:py-10">
      <nav className="text-xs text-navy-400" aria-label="Fil d’Ariane">
        <Link href="/" className="hover:text-terracotta-600">Accueil</Link>
        <span className="mx-2">/</span>
        <Link href="/account" className="hover:text-terracotta-600">Mon compte</Link>
        <span className="mx-2">/</span>
        <span className="text-navy-700">Mes commandes</span>
      </nav>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="section-kicker">Suivi</p>
          <h1 className="font-display text-4xl font-semibold text-navy-900">Mes commandes</h1>
          {commandes.pagination && <p className="mt-1 text-sm text-navy-500">{commandes.pagination.total} commande(s) au total</p>}
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par statut (page courante)">
          {FILTRES.map((f) => (
            <button
              key={f || "tous"}
              type="button"
              onClick={() => setStatut(f)}
              className={cn("chip", statut === f && "border-terracotta-300 bg-terracotta-50 text-terracotta-700")}
            >
              {f ? statutLabel(f) : "Tous"}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {commandes.loading ? (
          <LoadingState label="Chargement de vos commandes…" />
        ) : commandes.error ? (
          <ErrorState message={commandes.error} onRetry={commandes.reload} />
        ) : liste.length === 0 ? (
          <EmptyState
            title="Aucune commande"
            description={statut ? "Aucune commande avec ce statut sur cette page." : "Votre historique apparaîtra ici dès votre première commande."}
            action={<Link href="/products" className="btn-primary"><ShoppingBag className="h-4 w-4" />Découvrir la boutique</Link>}
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-linen bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-sand/60 text-[11px] uppercase tracking-wider text-navy-500">
                <tr>
                  <th className="px-4 py-3">Commande</th>
                  <th className="hidden px-4 py-3 sm:table-cell">Date</th>
                  <th className="hidden px-4 py-3 md:table-cell">Articles</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-linen/70">
                {liste.map((c) => (
                  <tr key={c._id} className="transition hover:bg-ivory">
                    <td className="px-4 py-3 font-semibold text-navy-900">
                      <span className="flex items-center gap-2"><Package className="h-4 w-4 text-gold-600" />{c.numero}</span>
                    </td>
                    <td className="hidden px-4 py-3 text-navy-500 sm:table-cell">{formatDate(c.date_commande)}</td>
                    <td className="hidden px-4 py-3 text-navy-500 md:table-cell">{c.lignes.reduce((s, l) => s + l.quantite, 0)}</td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded-full border px-2.5 py-0.5 text-[10px] font-semibold", statutClasses(c.statut))}>{statutLabel(c.statut)}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-navy-900">{formatDT(c.montant_total)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/account/orders/${c._id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta-600 hover:underline">
                        Suivre <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {commandes.pagination && commandes.pagination.totalPages > 1 && (
          <Pagination className="pt-5" page={commandes.pagination.page} totalPages={commandes.pagination.totalPages} onChange={setPage} />
        )}
      </div>
    </div>
  );
}
