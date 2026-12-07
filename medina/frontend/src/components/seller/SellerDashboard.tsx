"use client";

import Link from "next/link";
import { AlertTriangle, BadgeCheck, Coins, Package, ShoppingBag, Star } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AdminHeader, StatCard } from "@/components/admin/ui";
import { ErrorState, LoadingState } from "@/components/StateBlocks";
import { formatDT, formatNombre } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { MaBoutique } from "./types";

/** Tableau de bord du vendeur connecté : chiffres calculés uniquement sur SA boutique (côté serveur). */
export function SellerDashboard() {
  const { data, error, loading, reload } = useApi<MaBoutique>("/sellers/me");
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data) return <LoadingState />;
  const { vendeur, statistiques: s } = data;
  return (
    <div className="space-y-6">
      <AdminHeader
        titre={vendeur.nom_boutique}
        description={`${vendeur._id} · ${vendeur.adresse.ville} · commission plateforme ${(vendeur.taux_commission * 100).toFixed(1)} %`}
        actions={
          <>
            <Link href={`/sellers/${vendeur._id}`} className="btn-secondary">Voir ma page publique</Link>
            <Link href="/seller/products" className="btn-primary">Gérer mes produits</Link>
          </>
        }
      />
      {vendeur.certifie && <p className="inline-flex items-center gap-1 rounded-full bg-gold-50 px-3 py-1 text-xs font-semibold text-gold-800"><BadgeCheck className="h-4 w-4" />Artisan certifié MEDINA</p>}
      {vendeur.actif === false && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">Votre boutique est désactivée par l&apos;administration : elle n&apos;apparaît plus dans le catalogue.</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard libelle="CA livré" valeur={formatDT(s.chiffre_affaires)} icone={<Coins className="h-4 w-4" />} ton="terracotta" detail={`Commission : ${formatDT(s.commission_plateforme)}`} />
        <StatCard libelle="Commandes livrées" valeur={formatNombre(s.commandes_livrees)} icone={<ShoppingBag className="h-4 w-4" />} detail={`${formatNombre(s.quantite_vendue)} articles vendus`} />
        <StatCard libelle="Produits actifs" valeur={`${s.produits_actifs} / ${s.produits_total}`} icone={<Package className="h-4 w-4" />} ton="emerald" detail={`Stock total : ${formatNombre(s.stock_total)}`} />
        <StatCard libelle="Note moyenne" valeur={s.nombre_avis ? `${s.note_moyenne.toFixed(2)} ★` : "—"} icone={<Star className="h-4 w-4" />} ton="gold" detail={`${formatNombre(s.nombre_avis)} avis`} />
      </div>
      {s.produits_rupture > 0 && (
        <Link href="/seller/products" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 hover:bg-amber-100">
          <AlertTriangle className="h-4 w-4" />{s.produits_rupture} produit(s) en rupture de stock. Mettez-les à jour →
        </Link>
      )}
      <div className="surface-card p-5">
        <h2 className="font-display text-2xl font-semibold text-navy-900">Chiffre d&apos;affaires livré par mois</h2>
        {data.ventes_mensuelles.length === 0 ? (
          <p className="mt-3 text-sm text-navy-400">Aucune vente livrée pour le moment.</p>
        ) : (
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.ventes_mensuelles}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eadfcd" vertical={false} />
                <XAxis dataKey="periode" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={60} />
                <Tooltip formatter={(v: number) => formatDT(v)} />
                <Bar dataKey="chiffre_affaires" name="CA livré" fill="#c2603d" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
