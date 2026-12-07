"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminHeader, FilterSelect, Table, Toolbar } from "@/components/admin/ui";
import { Pagination } from "@/components/Pagination";
import { ErrorState, LoadingState } from "@/components/StateBlocks";
import { buildQuery } from "@/lib/api";
import { cn, formatDateHeure, formatDT, formatNombre, statutClasses, statutLabel } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { OrderLine } from "@/lib/types";

const STATUTS = ["en_attente", "payee", "expediee", "livree", "annulee", "retournee"];

interface CommandeVendeur {
  _id: string;
  numero: string;
  date_commande: string;
  statut: string;
  livraison?: { adresse?: { ville?: string }; transporteur?: string };
  lignes: OrderLine[];
  montant_vendeur: number;
}

/** Commandes contenant des articles du vendeur : seules ses lignes sont renvoyées par l'API. */
export function SellerOrders() {
  const [statut, setStatut] = useState("");
  const [page, setPage] = useState(1);
  const liste = useApi<CommandeVendeur[]>(`/sellers/me/orders${buildQuery({ statut, page, limit: 20 })}`);
  return (
    <div>
      <AdminHeader titre="Mes commandes" description={liste.pagination ? `${formatNombre(liste.pagination.total)} commande(s) contenant vos articles. Les autres articles et les coordonnées complètes du client ne vous sont pas communiqués.` : undefined} />
      <Toolbar>
        <FilterSelect libelle="Statut" value={statut} onChange={(v) => { setStatut(v); setPage(1); }} options={STATUTS.map((s) => ({ value: s, label: statutLabel(s) }))} />
      </Toolbar>
      {liste.error ? <ErrorState className="mt-4" message={liste.error} onRetry={liste.reload} /> : liste.loading && !liste.data ? <LoadingState /> : (
        <Table entetes={["Commande", "Date", "Vos articles", "Ville", "Votre part", "Statut"]} vide={(liste.data ?? []).length === 0}>
          {(liste.data ?? []).map((o) => (
            <tr key={o._id} className="align-top">
              <td className="px-4 py-2.5 font-semibold text-navy-900">{o.numero}</td>
              <td className="px-4 py-2.5 text-xs text-navy-600">{formatDateHeure(o.date_commande)}</td>
              <td className="px-4 py-2.5 text-xs">
                <ul className="space-y-0.5">
                  {o.lignes.map((l, i) => (
                    <li key={i}><Link href={`/products/${l.produit_id}`} className="hover:text-terracotta-600">{l.quantite} × {l.nom}</Link></li>
                  ))}
                </ul>
              </td>
              <td className="px-4 py-2.5 text-xs text-navy-600">{o.livraison?.adresse?.ville ?? "—"}</td>
              <td className="px-4 py-2.5 text-xs font-semibold">{formatDT(o.montant_vendeur)}</td>
              <td className="px-4 py-2.5"><span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", statutClasses(o.statut))}>{statutLabel(o.statut)}</span></td>
            </tr>
          ))}
        </Table>
      )}
      {liste.pagination && <Pagination className="pt-4" page={liste.pagination.page} totalPages={liste.pagination.totalPages} onChange={setPage} />}
    </div>
  );
}
