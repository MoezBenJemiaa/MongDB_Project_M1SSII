"use client";

import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff, Star, Trash2 } from "lucide-react";
import { Pagination } from "@/components/Pagination";
import { ErrorState, LoadingState } from "@/components/StateBlocks";
import { useToast } from "@/context/ToastContext";
import { apiDelete, apiPatch, buildQuery, messageErreur } from "@/lib/api";
import { formatDate, formatNombre } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { Review } from "@/lib/types";
import { AdminHeader, Badge, Champ, ConfirmDialog, FilterSelect, SearchInput, Toolbar } from "./ui";

type AvisAdmin = Review & {
  moderation?: { masque: boolean; motif?: string; par?: string; date?: string };
  produit?: { _id: string; nom: string; categorie?: string; evaluation?: { moyenne: number; nb_avis: number } };
  client?: { prenom: string; nom: string; email?: string };
};

function Etoiles({ note }: { note: number }) {
  return (
    <span className="inline-flex" aria-label={`${note} sur 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={i <= note ? "h-3.5 w-3.5 fill-gold-500 text-gold-500" : "h-3.5 w-3.5 text-linen"} />)}
    </span>
  );
}

/**
 * Modération des avis. Masquer ou supprimer un avis recalcule côté serveur
 * l'évaluation (moyenne, nombre d'avis) du produit : les avis masqués ne comptent pas.
 */
export function ReviewsManager() {
  const { showToast } = useToast();
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [masque, setMasque] = useState("");
  const [page, setPage] = useState(1);
  const [cible, setCible] = useState<{ avis: AvisAdmin; action: "masquer" | "supprimer" } | null>(null);
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);

  const liste = useApi<AvisAdmin[]>(`/admin/reviews${buildQuery({ q, note, masque, page, limit: 20 })}`);

  const reafficher = async (a: AvisAdmin) => {
    try {
      await apiPatch(`/admin/reviews/${a._id}/moderation`, { masque: false });
      showToast("Avis de nouveau visible. Note du produit recalculée.", "success");
      liste.reload();
    } catch (e) {
      showToast(messageErreur(e), "error");
    }
  };

  const confirmer = async () => {
    if (!cible) return;
    setEnCours(true);
    try {
      if (cible.action === "masquer") {
        await apiPatch(`/admin/reviews/${cible.avis._id}/moderation`, { masque: true, ...(motif ? { motif } : {}) });
        showToast("Avis masqué. Note du produit recalculée.", "success");
      } else {
        await apiDelete(`/admin/reviews/${cible.avis._id}`);
        showToast("Avis supprimé. Note du produit recalculée.", "success");
      }
      liste.reload();
    } catch (e) {
      showToast(messageErreur(e), "error");
    } finally {
      setEnCours(false);
      setCible(null);
      setMotif("");
    }
  };

  return (
    <div>
      <AdminHeader titre="Avis clients" description={liste.pagination ? `${formatNombre(liste.pagination.total)} avis. Les avis masqués ne sont plus publics et ne comptent plus dans la note du produit.` : undefined} />
      <Toolbar>
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Titre, commentaire ou client (C00001)…" />
        <FilterSelect libelle="Note" value={note} onChange={(v) => { setNote(v); setPage(1); }} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} étoile${n > 1 ? "s" : ""}` }))} />
        <FilterSelect libelle="Visibilité" value={masque} onChange={(v) => { setMasque(v); setPage(1); }} options={[{ value: "false", label: "Visibles" }, { value: "true", label: "Masqués" }]} />
      </Toolbar>

      {liste.error ? <ErrorState className="mt-4" message={liste.error} onRetry={liste.reload} /> : liste.loading && !liste.data ? <LoadingState /> : (
        <div className="mt-4 space-y-3">
          {(liste.data ?? []).length === 0 && <p className="rounded-2xl border border-linen bg-white p-8 text-center text-sm text-navy-400">Aucun avis.</p>}
          {(liste.data ?? []).map((a) => (
            <article key={a._id} className={a.moderation?.masque ? "rounded-2xl border border-dashed border-red-200 bg-red-50/40 p-4" : "surface-card p-4"}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Etoiles note={a.note} />
                    <h3 className="font-semibold text-navy-900">{a.titre}</h3>
                    {a.achat_verifie && <Badge ton="succes">Achat vérifié</Badge>}
                    {a.moderation?.masque && <Badge ton="danger">Masqué{a.moderation.motif ? ` : ${a.moderation.motif}` : ""}</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-navy-600">{a.commentaire}</p>
                  <p className="mt-2 text-[11px] text-navy-400">
                    {a.client ? `${a.client.prenom} ${a.client.nom}` : a.client_id} ({a.client_id}) · {formatDate(a.date)} · sur{" "}
                    {a.produit ? <Link href={`/products/${a.produit._id}`} className="font-semibold text-terracotta-600 hover:underline">{a.produit.nom}</Link> : "produit supprimé"}
                    {a.produit?.evaluation ? ` (note actuelle ${a.produit.evaluation.moyenne.toFixed(1)} ★ / ${a.produit.evaluation.nb_avis} avis)` : ""}
                  </p>
                </div>
                <div className="flex gap-1">
                  {a.moderation?.masque ? (
                    <button type="button" className="btn-secondary py-1.5 text-xs" onClick={() => void reafficher(a)}><Eye className="h-3.5 w-3.5" />Réafficher</button>
                  ) : (
                    <button type="button" className="btn-secondary py-1.5 text-xs" onClick={() => setCible({ avis: a, action: "masquer" })}><EyeOff className="h-3.5 w-3.5" />Masquer</button>
                  )}
                  <button type="button" className="btn py-1.5 text-xs text-red-600 hover:bg-red-50" onClick={() => setCible({ avis: a, action: "supprimer" })}><Trash2 className="h-3.5 w-3.5" />Supprimer</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {liste.pagination && <Pagination className="pt-4" page={liste.pagination.page} totalPages={liste.pagination.totalPages} onChange={setPage} />}

      <ConfirmDialog
        ouvert={cible !== null}
        titre={cible?.action === "masquer" ? "Masquer cet avis ?" : "Supprimer cet avis ?"}
        danger={cible?.action === "supprimer"}
        enCours={enCours}
        message={cible?.action === "masquer" ? "L'avis est conservé en base mais n'est plus public. Il est réversible." : "Suppression définitive de l'avis. Préférez le masquage si vous voulez garder une trace."}
        onConfirm={() => void confirmer()}
        onCancel={() => { setCible(null); setMotif(""); }}
      >
        {cible?.action === "masquer" && (
          <Champ label="Motif (facultatif)"><input className="input-field" value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={300} placeholder="Propos injurieux, hors sujet…" /></Champ>
        )}
      </ConfirmDialog>
    </div>
  );
}
