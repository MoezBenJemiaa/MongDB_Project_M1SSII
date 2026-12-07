"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { KeyRound, Loader2, Pencil, Save, Trash2, UserCheck, UserX } from "lucide-react";
import { Pagination } from "@/components/Pagination";
import { ErrorState, LoadingState } from "@/components/StateBlocks";
import { useToast } from "@/context/ToastContext";
import { apiDelete, apiPatch, apiPost, buildQuery, messageErreur } from "@/lib/api";
import { cn, formatDate, formatDT, formatNombre, niveauFidelite, statutClasses, statutLabel } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { Customer, Order } from "@/lib/types";
import { AdminHeader, Badge, Champ, ConfirmDialog, Drawer, FilterSelect, SearchInput, Table, TemporaryPasswordNotice, Toolbar } from "./ui";

type CompteResume = { actif: boolean; mustChangePassword: boolean; derniere_connexion?: string | null } | null;
type LigneClient = Customer & { compte?: CompteResume; nombre_commandes: number; total_depense: number };
interface DetailClient {
  client: Customer;
  compte: (CompteResume & { email: string }) | null;
  commandes_recentes: Order[];
  commandes_par_statut: Array<{ _id: string; n: number; montant: number }>;
  nombre_avis: number;
}

function EditionClient({ detail, onSaved }: { detail: DetailClient; onSaved: () => void }) {
  const { showToast } = useToast();
  const c = detail.client;
  const [f, setF] = useState({
    prenom: c.prenom, nom: c.nom, email: c.email, telephone: c.telephone ?? "",
    niveau: c.fidelite?.niveau ?? "bronze", points: String(c.fidelite?.points ?? 0), newsletter: c.preferences?.newsletter ?? false
  });
  const [enCours, setEnCours] = useState(false);
  const soumettre = async (e: FormEvent) => {
    e.preventDefault();
    setEnCours(true);
    try {
      await apiPatch(`/admin/customers/${c._id}`, {
        prenom: f.prenom, nom: f.nom, email: f.email, telephone: f.telephone || null,
        fidelite: { niveau: f.niveau, points: Number(f.points) }, newsletter: f.newsletter
      });
      showToast("Client mis à jour.", "success");
      onSaved();
    } catch (err) {
      showToast(messageErreur(err), "error");
    } finally {
      setEnCours(false);
    }
  };
  return (
    <form onSubmit={soumettre} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Champ label="Prénom"><input className="input-field" value={f.prenom} onChange={(e) => setF({ ...f, prenom: e.target.value })} required minLength={2} /></Champ>
        <Champ label="Nom"><input className="input-field" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} required minLength={2} /></Champ>
      </div>
      <Champ label="E-mail (identifiant de connexion)"><input className="input-field" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></Champ>
      <Champ label="Téléphone"><input className="input-field" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} /></Champ>
      <div className="grid grid-cols-2 gap-3">
        <Champ label="Niveau de fidélité">
          <select className="select-field" value={f.niveau} onChange={(e) => setF({ ...f, niveau: e.target.value })}>
            {["bronze", "argent", "or", "platine"].map((n) => <option key={n} value={n}>{niveauFidelite(n).label}</option>)}
          </select>
        </Champ>
        <Champ label="Points"><input className="input-field" type="number" min="0" value={f.points} onChange={(e) => setF({ ...f, points: e.target.value })} /></Champ>
      </div>
      <label className="flex items-center gap-2 text-sm text-navy-700"><input type="checkbox" checked={f.newsletter} onChange={(e) => setF({ ...f, newsletter: e.target.checked })} className="h-4 w-4 rounded text-terracotta-500" />Abonné à la newsletter</label>
      <button type="submit" className="btn-primary w-full" disabled={enCours}>{enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Enregistrer</button>
    </form>
  );
}

export function CustomersManager() {
  const { showToast } = useToast();
  const [q, setQ] = useState("");
  const [niveau, setNiveau] = useState("");
  const [statut, setStatut] = useState("");
  const [newsletter, setNewsletter] = useState("");
  const [page, setPage] = useState(1);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [modeEdition, setModeEdition] = useState(false);
  const [action, setAction] = useState<null | "supprimer" | "reinitialiser" | "desactiver" | "activer">(null);
  const [enCours, setEnCours] = useState(false);
  const [temporaire, setTemporaire] = useState<{ email: string; motDePasseTemporaire: string } | null>(null);

  const liste = useApi<LigneClient[]>(`/admin/customers${buildQuery({ q, niveau, statut, newsletter, page, limit: 20 })}`);
  const detail = useApi<DetailClient>(ouvert ? `/admin/customers/${ouvert}` : null);
  const niveaux = useApi<string[]>("/admin/customers/loyalty-levels");

  const executer = async () => {
    if (!ouvert || !action) return;
    setEnCours(true);
    try {
      if (action === "supprimer") {
        await apiDelete(`/admin/customers/${ouvert}`);
        showToast("Client supprimé.", "success");
        setOuvert(null);
      } else if (action === "reinitialiser") {
        const r = await apiPost<{ email: string; motDePasseTemporaire: string }>(`/admin/customers/${ouvert}/reset-password`, {});
        setTemporaire(r.data);
      } else {
        await apiPatch(`/admin/customers/${ouvert}`, { actif: action === "activer" });
        showToast(action === "activer" ? "Compte réactivé." : "Compte désactivé et sessions fermées.", "success");
        detail.reload();
      }
      liste.reload();
    } catch (e) {
      showToast(messageErreur(e), "error");
    } finally {
      setEnCours(false);
      setAction(null);
    }
  };

  const d = detail.data;
  return (
    <div>
      <AdminHeader titre="Clients" description={liste.pagination ? `${formatNombre(liste.pagination.total)} client(s). Les mots de passe ne sont jamais affichés.` : undefined} />
      <Toolbar>
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Nom, e-mail ou identifiant (C00001)…" />
        <FilterSelect libelle="Niveau" value={niveau} onChange={(v) => { setNiveau(v); setPage(1); }} options={(niveaux.data ?? []).map((n) => ({ value: n, label: niveauFidelite(n).label }))} />
        <FilterSelect libelle="Statut du compte" value={statut} onChange={(v) => { setStatut(v); setPage(1); }} options={[{ value: "actif", label: "Actifs" }, { value: "inactif", label: "Désactivés" }, { value: "mot_de_passe_initial", label: "Mot de passe initial" }]} />
        <FilterSelect libelle="Newsletter" value={newsletter} onChange={(v) => { setNewsletter(v); setPage(1); }} options={[{ value: "true", label: "Abonnés" }, { value: "false", label: "Non abonnés" }]} />
      </Toolbar>

      {liste.error ? <ErrorState className="mt-4" message={liste.error} onRetry={liste.reload} /> : liste.loading && !liste.data ? <LoadingState /> : (
        <Table entetes={["Client", "Ville", "Fidélité", "Commandes", "Dépensé (livré)", "Compte", ""]} vide={(liste.data ?? []).length === 0}>
          {(liste.data ?? []).map((c) => (
            <tr key={c._id} className="cursor-pointer hover:bg-ivory" onClick={() => { setOuvert(c._id); setModeEdition(false); }}>
              <td className="px-4 py-2.5">
                <p className="font-semibold text-navy-900">{c.prenom} {c.nom}</p>
                <p className="text-[11px] text-navy-400">{c._id} · {c.email}</p>
              </td>
              <td className="px-4 py-2.5 text-xs text-navy-600">{c.adresses?.find((a) => a.par_defaut)?.ville ?? c.adresses?.[0]?.ville ?? "—"}</td>
              <td className="px-4 py-2.5"><span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", niveauFidelite(c.fidelite?.niveau).classes)}>{niveauFidelite(c.fidelite?.niveau).label}</span> <span className="text-[11px] text-navy-400">{formatNombre(c.fidelite?.points)} pts</span></td>
              <td className="px-4 py-2.5 text-xs">{c.nombre_commandes}</td>
              <td className="px-4 py-2.5 text-xs font-semibold">{formatDT(c.total_depense)}</td>
              <td className="px-4 py-2.5">
                {!c.compte ? <Badge>Sans compte</Badge> : !c.compte.actif ? <Badge ton="danger">Désactivé</Badge> : c.compte.mustChangePassword ? <Badge ton="alerte">Mot de passe initial</Badge> : <Badge ton="succes">Actif</Badge>}
              </td>
              <td className="px-4 py-2.5 text-right text-xs font-semibold text-terracotta-600">Détails →</td>
            </tr>
          ))}
        </Table>
      )}
      {liste.pagination && <Pagination className="pt-4" page={liste.pagination.page} totalPages={liste.pagination.totalPages} onChange={setPage} />}

      <Drawer ouvert={ouvert !== null} onClose={() => { setOuvert(null); setTemporaire(null); }} titre={d ? `${d.client.prenom} ${d.client.nom}` : "Client"} large>
        {detail.loading && !d ? <LoadingState /> : detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : d && (
          <div className="space-y-5">
            {temporaire && <TemporaryPasswordNotice email={temporaire.email} motDePasse={temporaire.motDePasseTemporaire} onClose={() => setTemporaire(null)} />}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary py-2 text-xs" onClick={() => setModeEdition((v) => !v)}><Pencil className="h-3.5 w-3.5" />{modeEdition ? "Fermer l'édition" : "Modifier"}</button>
              <button type="button" className="btn-secondary py-2 text-xs" onClick={() => setAction("reinitialiser")}><KeyRound className="h-3.5 w-3.5" />Réinitialiser le mot de passe</button>
              {d.compte?.actif === false ? (
                <button type="button" className="btn-secondary py-2 text-xs" onClick={() => setAction("activer")}><UserCheck className="h-3.5 w-3.5" />Réactiver</button>
              ) : (
                <button type="button" className="btn-secondary py-2 text-xs" onClick={() => setAction("desactiver")}><UserX className="h-3.5 w-3.5" />Désactiver</button>
              )}
              <button type="button" className="btn py-2 text-xs text-red-600 hover:bg-red-50" onClick={() => setAction("supprimer")}><Trash2 className="h-3.5 w-3.5" />Supprimer</button>
            </div>

            {modeEdition ? (
              <EditionClient detail={d} onSaved={() => { setModeEdition(false); detail.reload(); liste.reload(); }} />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="surface-card p-4 text-xs text-navy-600">
                  <p className="font-semibold text-navy-900">Coordonnées</p>
                  <p className="mt-1">{d.client._id} · {d.client.email}</p>
                  <p>{d.client.telephone ?? "Pas de téléphone"}</p>
                  <p>Inscrit le {formatDate(d.client.date_inscription)}</p>
                  <p className="mt-2 font-semibold text-navy-900">Compte</p>
                  <p>{d.compte ? `${d.compte.actif ? "Actif" : "Désactivé"} · ${d.compte.mustChangePassword ? "mot de passe initial" : "mot de passe personnel"}` : "Aucun compte"}</p>
                  <p>Dernière connexion : {d.compte?.derniere_connexion ? formatDate(d.compte.derniere_connexion) : "jamais"}</p>
                </div>
                <div className="surface-card p-4 text-xs text-navy-600">
                  <p className="font-semibold text-navy-900">Fidélité</p>
                  <p className="mt-1">{niveauFidelite(d.client.fidelite?.niveau).label} · {formatNombre(d.client.fidelite?.points)} points</p>
                  <p>Newsletter : {d.client.preferences?.newsletter ? "oui" : "non"}</p>
                  <p>Avis publiés : {d.nombre_avis}</p>
                  <p className="mt-2 font-semibold text-navy-900">Commandes par statut</p>
                  <div className="mt-1 flex flex-wrap gap-1">{d.commandes_par_statut.map((s) => <Badge key={s._id}>{statutLabel(s._id)} : {s.n}</Badge>)}</div>
                </div>
                <div className="surface-card p-4 text-xs text-navy-600 sm:col-span-2">
                  <p className="font-semibold text-navy-900">Adresses</p>
                  <ul className="mt-1 space-y-1">{d.client.adresses.map((a, i) => <li key={i}>{a.libelle ?? `Adresse ${i + 1}`}{a.par_defaut ? " (défaut)" : ""} : {a.rue}, {a.code_postal} {a.ville}</li>)}</ul>
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-semibold text-navy-900">Commandes récentes</h3>
                <Link href={`/admin/orders?client_id=${d.client._id}`} className="text-xs font-semibold text-terracotta-600 hover:underline">Toutes ses commandes →</Link>
              </div>
              <ul className="mt-2 divide-y divide-linen rounded-xl border border-linen bg-white">
                {d.commandes_recentes.map((o) => (
                  <li key={o._id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                    <span className="font-semibold text-navy-900">{o.numero}</span>
                    <span className="text-navy-400">{formatDate(o.date_commande)}</span>
                    <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", statutClasses(o.statut))}>{statutLabel(o.statut)}</span>
                    <span className="font-semibold">{formatDT(o.montant_total)}</span>
                  </li>
                ))}
                {d.commandes_recentes.length === 0 && <li className="p-3 text-xs text-navy-400">Aucune commande.</li>}
              </ul>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        ouvert={action !== null}
        titre={{ supprimer: "Supprimer ce client ?", reinitialiser: "Réinitialiser le mot de passe ?", desactiver: "Désactiver ce compte ?", activer: "Réactiver ce compte ?" }[action ?? "activer"]}
        danger={action === "supprimer" || action === "desactiver"}
        enCours={enCours}
        message={{
          supprimer: "Suppression définitive du client et de son compte. Refusée par le serveur si le client a des commandes ou des avis (désactivez-le alors).",
          reinitialiser: "Un mot de passe temporaire sera généré et affiché une seule fois. Toutes les sessions du client seront fermées.",
          desactiver: "Le client ne pourra plus se connecter ; ses sessions en cours sont fermées. Ses données sont conservées.",
          activer: "Le client pourra de nouveau se connecter."
        }[action ?? "activer"]}
        onConfirm={() => void executer()}
        onCancel={() => setAction(null)}
      />
    </div>
  );
}
