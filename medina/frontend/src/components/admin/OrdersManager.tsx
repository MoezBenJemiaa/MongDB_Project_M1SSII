"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Loader2, Truck } from "lucide-react";
import { Pagination } from "@/components/Pagination";
import { ProductImage } from "@/components/ProductImage";
import { ErrorState, LoadingState } from "@/components/StateBlocks";
import { useToast } from "@/context/ToastContext";
import { apiPatch, buildQuery, messageErreur } from "@/lib/api";
import { cn, formatDateHeure, formatDT, formatNombre, paiementLabel, statutClasses, statutLabel } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { Order } from "@/lib/types";
import { AdminHeader, Champ, FilterSelect, SearchInput, Table, Toolbar, Drawer } from "./ui";

const STATUTS = ["en_attente", "payee", "expediee", "livree", "annulee", "retournee"];
const PAIEMENTS = ["carte_bancaire", "e-dinar", "paiement_a_la_livraison", "virement"];

/** Transitions autorisées (miroir de la règle serveur, qui reste la seule source de vérité). */
const TRANSITIONS: Record<string, string[]> = {
  en_attente: ["payee", "annulee"],
  payee: ["expediee", "annulee"],
  expediee: ["livree", "retournee"],
  livree: ["retournee"],
  annulee: [],
  retournee: []
};

type LigneCommande = Order & { client?: { prenom: string; nom: string; email: string }; nombre_articles: number };
type Evenement = Order["historique_statuts"][number] & { par?: string };
interface DetailCommande {
  commande: Order & { historique_statuts: Evenement[] };
  client: { _id: string; prenom: string; nom: string; email: string; telephone?: string } | null;
  images: Record<string, string | null>;
  vendeurs: Record<string, string>;
}

const parametre = (cle: string) => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get(cle) ?? "" : "");

function ChangementStatut({ commande, onDone }: { commande: Order; onDone: () => void }) {
  const { showToast } = useToast();
  const possibles = TRANSITIONS[commande.statut] ?? [];
  const [statut, setStatut] = useState(possibles[0] ?? "");
  const [commentaire, setCommentaire] = useState("");
  const [transporteur, setTransporteur] = useState(commande.livraison.transporteur ?? "");
  const [enCours, setEnCours] = useState(false);

  if (possibles.length === 0) {
    return <p className="rounded-xl bg-sand p-3 text-xs text-navy-500">Statut final : aucune transition possible depuis « {statutLabel(commande.statut)} ».</p>;
  }
  const valider = async () => {
    setEnCours(true);
    try {
      await apiPatch(`/admin/orders/${commande._id}/status`, {
        statut,
        ...(commentaire ? { commentaire } : {}),
        ...(statut === "expediee" && transporteur ? { transporteur } : {})
      });
      showToast(`Commande passée à « ${statutLabel(statut)} ».`, "success");
      setCommentaire("");
      onDone();
    } catch (e) {
      showToast(messageErreur(e), "error");
    } finally {
      setEnCours(false);
    }
  };
  return (
    <div className="surface-card space-y-3 p-4">
      <p className="text-sm font-semibold text-navy-900">Changer le statut</p>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={cn("rounded-full border px-2 py-0.5 font-semibold", statutClasses(commande.statut))}>{statutLabel(commande.statut)}</span>
        <ArrowRight className="h-4 w-4 text-navy-400" />
        {possibles.map((s) => (
          <button key={s} type="button" onClick={() => setStatut(s)} className={cn("rounded-full border px-3 py-1 font-semibold transition", statut === s ? statutClasses(s) + " ring-2 ring-offset-1 ring-terracotta-300" : "border-linen bg-white text-navy-500 hover:bg-sand")}>
            {statutLabel(s)}
          </button>
        ))}
      </div>
      {statut === "expediee" && (
        <Champ label="Transporteur"><input className="input-field" value={transporteur} onChange={(e) => setTransporteur(e.target.value)} placeholder="Aramex, Rapid-Poste…" maxLength={60} /></Champ>
      )}
      <Champ label="Commentaire (historique)"><input className="input-field" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} maxLength={300} placeholder="Facultatif" /></Champ>
      {(statut === "annulee" || statut === "retournee") && <p className="text-[11px] text-amber-700">Les quantités commandées seront remises en stock.</p>}
      <button type="button" className="btn-primary w-full" onClick={() => void valider()} disabled={enCours || !statut}>
        {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Truck className="h-4 w-4" />}Appliquer
      </button>
    </div>
  );
}

export function OrdersManager() {
  const [q, setQ] = useState("");
  const [statut, setStatut] = useState(() => parametre("statut"));
  const [paiement, setPaiement] = useState("");
  const [clientId] = useState(() => parametre("client_id"));
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const [page, setPage] = useState(1);
  const [ouvert, setOuvert] = useState<string | null>(null);

  const liste = useApi<LigneCommande[]>(`/admin/orders${buildQuery({ q, statut, paiement, client_id: clientId, du, au: au ? `${au}T23:59:59` : "", page, limit: 20 })}`);
  const detail = useApi<DetailCommande>(ouvert ? `/admin/orders/${ouvert}` : null);
  const d = detail.data;

  return (
    <div>
      <AdminHeader
        titre="Commandes"
        description={liste.pagination ? `${formatNombre(liste.pagination.total)} commande(s)${clientId ? ` du client ${clientId}` : ""}.` : undefined}
        actions={clientId ? <Link href="/admin/orders" className="btn-secondary">Toutes les commandes</Link> : undefined}
      />
      <Toolbar>
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Numéro, client (C00001) ou produit…" />
        <FilterSelect libelle="Statut" value={statut} onChange={(v) => { setStatut(v); setPage(1); }} options={STATUTS.map((s) => ({ value: s, label: statutLabel(s) }))} />
        <FilterSelect libelle="Paiement" value={paiement} onChange={(v) => { setPaiement(v); setPage(1); }} options={PAIEMENTS.map((p) => ({ value: p, label: paiementLabel(p) }))} />
        <label className="flex items-center gap-1 text-xs text-navy-500">Du <input type="date" className="input-field w-auto py-2" value={du} onChange={(e) => { setDu(e.target.value); setPage(1); }} /></label>
        <label className="flex items-center gap-1 text-xs text-navy-500">au <input type="date" className="input-field w-auto py-2" value={au} onChange={(e) => { setAu(e.target.value); setPage(1); }} /></label>
      </Toolbar>

      {liste.error ? <ErrorState className="mt-4" message={liste.error} onRetry={liste.reload} /> : liste.loading && !liste.data ? <LoadingState /> : (
        <Table entetes={["Commande", "Date", "Client", "Articles", "Paiement", "Montant", "Statut"]} vide={(liste.data ?? []).length === 0}>
          {(liste.data ?? []).map((o) => (
            <tr key={o._id} className="cursor-pointer hover:bg-ivory" onClick={() => setOuvert(o._id)}>
              <td className="px-4 py-2.5 font-semibold text-navy-900">{o.numero}</td>
              <td className="px-4 py-2.5 text-xs text-navy-600">{formatDateHeure(o.date_commande)}</td>
              <td className="px-4 py-2.5 text-xs">
                <p className="font-semibold text-navy-800">{o.client ? `${o.client.prenom} ${o.client.nom}` : o.client_id}</p>
                <p className="text-navy-400">{o.client_id}</p>
              </td>
              <td className="px-4 py-2.5 text-xs">{o.nombre_articles}</td>
              <td className="px-4 py-2.5 text-xs text-navy-600">{paiementLabel(o.paiement?.mode)}</td>
              <td className="px-4 py-2.5 text-xs font-semibold">{formatDT(o.montant_total)}</td>
              <td className="px-4 py-2.5"><span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", statutClasses(o.statut))}>{statutLabel(o.statut)}</span></td>
            </tr>
          ))}
        </Table>
      )}
      {liste.pagination && <Pagination className="pt-4" page={liste.pagination.page} totalPages={liste.pagination.totalPages} onChange={setPage} />}

      <Drawer ouvert={ouvert !== null} onClose={() => setOuvert(null)} titre={d ? `Commande ${d.commande.numero}` : "Commande"} large>
        {detail.loading && !d ? <LoadingState /> : detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : d && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="surface-card p-4 text-xs text-navy-600">
                <p className="font-semibold text-navy-900">Client</p>
                {d.client ? (
                  <>
                    <p className="mt-1">{d.client.prenom} {d.client.nom} ({d.client._id})</p>
                    <p>{d.client.email}</p>
                    <p>{d.client.telephone ?? ""}</p>
                  </>
                ) : <p className="mt-1">{d.commande.client_id} (introuvable)</p>}
                <p className="mt-2 font-semibold text-navy-900">Livraison</p>
                <p>{d.commande.livraison.adresse.rue}, {d.commande.livraison.adresse.code_postal} {d.commande.livraison.adresse.ville}</p>
                <p>Transporteur : {d.commande.livraison.transporteur ?? "—"}</p>
              </div>
              <div className="surface-card p-4 text-xs text-navy-600">
                <p className="font-semibold text-navy-900">Paiement</p>
                <p className="mt-1">{paiementLabel(d.commande.paiement?.mode)}{d.commande.paiement?.date ? ` · ${formatDateHeure(d.commande.paiement.date)}` : ""}</p>
                <p className="mt-2">Sous-total : {formatDT(d.commande.sous_total)}</p>
                <p>Livraison : {formatDT(d.commande.frais_livraison)}</p>
                {d.commande.remise ? <p>Remise : -{formatDT(d.commande.remise)}{d.commande.code_promo ? ` (${d.commande.code_promo})` : ""}</p> : null}
                <p className="mt-1 text-sm font-semibold text-navy-900">Total : {formatDT(d.commande.montant_total)}</p>
              </div>
            </div>

            <ChangementStatut key={d.commande.statut} commande={d.commande} onDone={() => { detail.reload(); liste.reload(); }} />

            <div>
              <h3 className="font-display text-xl font-semibold text-navy-900">Articles</h3>
              <ul className="mt-2 divide-y divide-linen rounded-xl border border-linen bg-white">
                {d.commande.lignes.map((l, i) => (
                  <li key={i} className="flex items-center gap-3 p-3 text-xs">
                    <ProductImage src={d.images[String(l.produit_id)]} alt={l.nom} className="h-12 w-12 shrink-0 rounded-lg" sizes="48px" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/products/${l.produit_id}`} className="font-semibold text-navy-900 hover:text-terracotta-600">{l.nom}</Link>
                      <p className="text-navy-400">{l.sku} · {d.vendeurs[l.vendeur_id] ?? l.vendeur_id}</p>
                    </div>
                    <span>{l.quantite} × {formatDT(l.prix_unitaire)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-display text-xl font-semibold text-navy-900">Historique des statuts</h3>
              <ol className="mt-3 space-y-3 border-l-2 border-linen pl-4">
                {[...d.commande.historique_statuts].reverse().map((h, i) => (
                  <li key={i} className="relative text-xs">
                    <span className="absolute -left-[21px] top-1 h-3 w-3 rounded-full border-2 border-white bg-terracotta-500" />
                    <span className={cn("rounded-full border px-2 py-0.5 font-semibold", statutClasses(h.statut))}>{statutLabel(h.statut)}</span>
                    <span className="ml-2 text-navy-400">{formatDateHeure(h.date)}</span>
                    {h.par && <span className="ml-2 text-navy-400">par {h.par}</span>}
                    {h.commentaire && <p className="mt-1 text-navy-600">{h.commentaire}</p>}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
