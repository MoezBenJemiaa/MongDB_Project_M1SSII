"use client";

import Link from "next/link";
import { Ban, Clock3, MessageSquareText, Star } from "lucide-react";
import { RatingStars } from "@/components/RatingStars";
import { useApi } from "@/lib/useApi";
import { formatDateCourte, formatNombre, tronquer } from "@/lib/format";
import { StatCard } from "./ui";

interface Overview {
  kpi: { commandes_en_attente: number; commandes_annulees: number; note_moyenne: number; avis_total: number; commandes_total: number };
  avis_recents: Array<{ _id: string; note: number; titre: string; commentaire: string; date: string; produit?: { _id: string; nom: string }; client?: { prenom: string; nom: string } }>;
}

/** Indicateurs complémentaires (GET /api/admin/overview) affichés au-dessus du tableau de bord. */
export function AdminOverviewPanel() {
  const { data } = useApi<Overview>("/admin/overview");
  const k = data?.kpi;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard libelle="Commandes en attente" valeur={k ? formatNombre(k.commandes_en_attente) : "—"} icone={<Clock3 className="h-4 w-4" />} ton="gold"
          detail={<Link href="/admin/orders?statut=en_attente" className="text-terracotta-600 hover:underline">Traiter les commandes →</Link>} />
        <StatCard libelle="Commandes annulées" valeur={k ? formatNombre(k.commandes_annulees) : "—"} icone={<Ban className="h-4 w-4" />} ton="red"
          detail={k ? `${((k.commandes_annulees / Math.max(1, k.commandes_total)) * 100).toFixed(1)} % des commandes` : undefined} />
        <StatCard libelle="Note moyenne" valeur={k ? `${k.note_moyenne.toFixed(2)} / 5` : "—"} icone={<Star className="h-4 w-4" />} ton="terracotta" detail={k ? `${formatNombre(k.avis_total)} avis` : undefined} />
        <StatCard libelle="Avis à modérer" valeur={<Link href="/admin/reviews?note=1" className="hover:underline">Notes 1★</Link>} icone={<MessageSquareText className="h-4 w-4" />} ton="navy" detail="Accès direct à la modération" />
      </div>
      {data?.avis_recents?.length ? (
        <div className="surface-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-navy-900">Avis récents</h2>
            <Link href="/admin/reviews" className="text-xs font-semibold text-terracotta-600 hover:underline">Tous les avis →</Link>
          </div>
          <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.avis_recents.map((a) => (
              <li key={a._id} className="rounded-xl border border-linen bg-ivory p-3">
                <div className="flex items-center justify-between gap-2">
                  <RatingStars note={a.note} />
                  <span className="text-[10px] text-navy-400">{formatDateCourte(a.date)}</span>
                </div>
                <p className="mt-1 text-sm font-semibold text-navy-900">{a.titre}</p>
                <p className="text-xs text-navy-500">{tronquer(a.commentaire, 90)}</p>
                <p className="mt-1 text-[11px] text-navy-400">
                  {a.client ? `${a.client.prenom} ${a.client.nom}` : "Client"} ·{" "}
                  {a.produit && <Link href={`/products/${a.produit._id}`} className="text-terracotta-600 hover:underline">{tronquer(a.produit.nom, 40)}</Link>}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
