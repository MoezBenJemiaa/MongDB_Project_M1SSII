"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { BadgeCheck, KeyRound, Loader2, Pencil, Plus, Save, Store, Trash2, UserCheck, UserX } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Pagination } from "@/components/Pagination";
import { ErrorState, LoadingState } from "@/components/StateBlocks";
import { useToast } from "@/context/ToastContext";
import { apiDelete, apiPatch, apiPost, buildQuery, messageErreur } from "@/lib/api";
import { formatDate, formatDT, formatNombre } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { Seller } from "@/lib/types";
import { AdminHeader, Badge, Champ, ConfirmDialog, Drawer, FilterSelect, SearchInput, StatCard, Table, TemporaryPasswordNotice, Toolbar } from "./ui";

const CATEGORIES = ["Alimentation", "Artisanat", "Beauté", "Maison", "Mode", "Électronique"];

type CompteResume = { actif: boolean; mustChangePassword: boolean; derniere_connexion?: string | null } | null;
type VendeurAdmin = Seller & { actif?: boolean; localisation_source?: string };
type LigneVendeur = VendeurAdmin & { compte: CompteResume; produits_total: number; produits_actifs: number; chiffre_affaires: number; commandes: number };
interface DetailVendeur {
  vendeur: VendeurAdmin;
  compte: (CompteResume & { email: string }) | null;
  statistiques: {
    chiffre_affaires: number;
    commission_plateforme: number;
    quantite_vendue: number;
    commandes_livrees: number;
    produits_total: number;
    produits_actifs: number;
    produits_rupture: number;
    stock_total: number;
    note_moyenne: number;
    nombre_avis: number;
  };
  ventes_mensuelles: Array<{ periode: string; chiffre_affaires: number; quantite?: number }>;
}

interface FormVendeur {
  nom_boutique: string;
  categories: string[];
  rue: string;
  ville: string;
  gouvernorat: string;
  code_postal: string;
  latitude: string;
  longitude: string;
  email: string;
  telephone: string;
  certifie: boolean;
  taux_commission: string;
}

const formVide: FormVendeur = {
  nom_boutique: "", categories: [], rue: "", ville: "", gouvernorat: "", code_postal: "", latitude: "", longitude: "",
  email: "", telephone: "", certifie: false, taux_commission: "10"
};

function depuisVendeur(v: VendeurAdmin): FormVendeur {
  const coords = v.adresse.localisation?.coordinates;
  return {
    nom_boutique: v.nom_boutique,
    categories: v.categories,
    rue: v.adresse.rue,
    ville: v.adresse.ville,
    gouvernorat: v.adresse.gouvernorat,
    code_postal: v.adresse.code_postal,
    latitude: coords ? String(coords[1]) : "",
    longitude: coords ? String(coords[0]) : "",
    email: v.contact.email,
    telephone: v.contact.telephone ?? "",
    certifie: v.certifie,
    taux_commission: String(Math.round(v.taux_commission * 1000) / 10)
  };
}

/** Formulaire création / édition d'un vendeur. Les coordonnées sont facultatives : sans elles, le serveur géocode l'adresse exacte (Nominatim) ou laisse la boutique hors carte. */
function FormulaireVendeur({ vendeur, onSaved }: { vendeur: VendeurAdmin | null; onSaved: (r?: { email: string; motDePasseTemporaire: string }) => void }) {
  const { showToast } = useToast();
  const [f, setF] = useState<FormVendeur>(vendeur ? depuisVendeur(vendeur) : formVide);
  const [enCours, setEnCours] = useState(false);
  const maj = (champ: keyof FormVendeur, valeur: FormVendeur[keyof FormVendeur]) => setF((x) => ({ ...x, [champ]: valeur }));

  const soumettre = async (e: FormEvent) => {
    e.preventDefault();
    if (f.categories.length === 0) {
      showToast("Choisissez au moins une catégorie.", "error");
      return;
    }
    if ((f.latitude === "") !== (f.longitude === "")) {
      showToast("Renseignez la latitude et la longitude, ou aucune des deux.", "error");
      return;
    }
    const corps = {
      nom_boutique: f.nom_boutique,
      categories: f.categories,
      adresse: {
        rue: f.rue, ville: f.ville, gouvernorat: f.gouvernorat, code_postal: f.code_postal,
        ...(f.latitude !== "" ? { latitude: Number(f.latitude), longitude: Number(f.longitude) } : {})
      },
      contact: { email: f.email, ...(f.telephone ? { telephone: f.telephone } : {}) },
      certifie: f.certifie,
      taux_commission: Number(f.taux_commission) / 100
    };
    setEnCours(true);
    try {
      if (vendeur) {
        await apiPatch(`/admin/sellers/${vendeur._id}`, corps);
        showToast("Vendeur mis à jour.", "success");
        onSaved();
      } else {
        const r = await apiPost<{ vendeur: Seller; motDePasseTemporaire: string }>("/admin/sellers", corps);
        showToast(`Boutique ${r.data.vendeur._id} créée.`, "success");
        onSaved({ email: f.email, motDePasseTemporaire: r.data.motDePasseTemporaire });
      }
    } catch (err) {
      showToast(messageErreur(err), "error");
    } finally {
      setEnCours(false);
    }
  };

  return (
    <form onSubmit={soumettre} className="space-y-3">
      <Champ label="Nom de la boutique"><input className="input-field" value={f.nom_boutique} onChange={(e) => maj("nom_boutique", e.target.value)} required minLength={2} /></Champ>
      <div>
        <span className="label-field">Catégories</span>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <label key={c} className="flex items-center gap-1.5 rounded-full border border-linen bg-white px-3 py-1 text-xs">
              <input type="checkbox" checked={f.categories.includes(c)} onChange={(e) => maj("categories", e.target.checked ? [...f.categories, c] : f.categories.filter((x) => x !== c))} />
              {c}
            </label>
          ))}
        </div>
      </div>
      <Champ label="Rue"><input className="input-field" value={f.rue} onChange={(e) => maj("rue", e.target.value)} required /></Champ>
      <div className="grid grid-cols-3 gap-3">
        <Champ label="Ville"><input className="input-field" value={f.ville} onChange={(e) => maj("ville", e.target.value)} required /></Champ>
        <Champ label="Gouvernorat"><input className="input-field" value={f.gouvernorat} onChange={(e) => maj("gouvernorat", e.target.value)} required /></Champ>
        <Champ label="Code postal"><input className="input-field" value={f.code_postal} onChange={(e) => maj("code_postal", e.target.value)} required /></Champ>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Champ label="Latitude (facultatif)" aide="Entre 30 et 38 (Tunisie)."><input className="input-field" type="number" step="any" min="30" max="38" value={f.latitude} onChange={(e) => maj("latitude", e.target.value)} /></Champ>
        <Champ label="Longitude (facultatif)" aide="Entre 7 et 12. Vide : géocodage de l'adresse."><input className="input-field" type="number" step="any" min="7" max="12" value={f.longitude} onChange={(e) => maj("longitude", e.target.value)} /></Champ>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Champ label="E-mail (identifiant de connexion)"><input className="input-field" type="email" value={f.email} onChange={(e) => maj("email", e.target.value)} required /></Champ>
        <Champ label="Téléphone"><input className="input-field" value={f.telephone} onChange={(e) => maj("telephone", e.target.value)} /></Champ>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Champ label="Commission (%)"><input className="input-field" type="number" min="0" max="50" step="0.5" value={f.taux_commission} onChange={(e) => maj("taux_commission", e.target.value)} required /></Champ>
        <label className="mt-6 flex items-center gap-2 text-sm text-navy-700"><input type="checkbox" checked={f.certifie} onChange={(e) => maj("certifie", e.target.checked)} className="h-4 w-4" />Artisan certifié</label>
      </div>
      <button type="submit" className="btn-primary w-full" disabled={enCours}>{enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{vendeur ? "Enregistrer" : "Créer la boutique et le compte"}</button>
    </form>
  );
}

export function SellersManager() {
  const { showToast } = useToast();
  const [q, setQ] = useState(() => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("q") ?? "" : ""));
  const [categorie, setCategorie] = useState("");
  const [certifie, setCertifie] = useState("");
  const [statut, setStatut] = useState("");
  const [page, setPage] = useState(1);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [creation, setCreation] = useState(false);
  const [edition, setEdition] = useState(false);
  const [action, setAction] = useState<null | "supprimer" | "reinitialiser" | "desactiver" | "activer">(null);
  const [enCours, setEnCours] = useState(false);
  const [temporaire, setTemporaire] = useState<{ email: string; motDePasseTemporaire: string } | null>(null);

  const liste = useApi<LigneVendeur[]>(`/admin/sellers${buildQuery({ q, categorie, certifie, statut, page, limit: 20 })}`);
  const detail = useApi<DetailVendeur>(ouvert ? `/admin/sellers/${ouvert}` : null);
  const d = detail.data;

  const executer = async () => {
    if (!ouvert || !action) return;
    setEnCours(true);
    try {
      if (action === "supprimer") {
        await apiDelete(`/admin/sellers/${ouvert}`);
        showToast("Vendeur supprimé.", "success");
        setOuvert(null);
      } else if (action === "reinitialiser") {
        const r = await apiPost<{ email: string; motDePasseTemporaire: string }>(`/admin/sellers/${ouvert}/reset-password`, {});
        setTemporaire(r.data);
      } else {
        await apiPatch(`/admin/sellers/${ouvert}`, { actif: action === "activer" });
        showToast(action === "activer" ? "Boutique réactivée." : "Boutique désactivée : produits masqués, sessions fermées.", "success");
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

  return (
    <div>
      <AdminHeader
        titre="Vendeurs"
        description={liste.pagination ? `${formatNombre(liste.pagination.total)} boutique(s).` : undefined}
        actions={<button type="button" className="btn-primary" onClick={() => setCreation(true)}><Plus className="h-4 w-4" />Nouvelle boutique</button>}
      />
      {temporaire && !ouvert && <div className="mt-4"><TemporaryPasswordNotice email={temporaire.email} motDePasse={temporaire.motDePasseTemporaire} onClose={() => setTemporaire(null)} /></div>}
      <Toolbar>
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Boutique, e-mail ou identifiant (V001)…" />
        <FilterSelect libelle="Catégorie" value={categorie} onChange={(v) => { setCategorie(v); setPage(1); }} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
        <FilterSelect libelle="Certification" value={certifie} onChange={(v) => { setCertifie(v); setPage(1); }} options={[{ value: "true", label: "Certifiés" }, { value: "false", label: "Non certifiés" }]} />
        <FilterSelect libelle="Statut" value={statut} onChange={(v) => { setStatut(v); setPage(1); }} options={[{ value: "actif", label: "Actives" }, { value: "inactif", label: "Désactivées" }]} />
      </Toolbar>

      {liste.error ? <ErrorState className="mt-4" message={liste.error} onRetry={liste.reload} /> : liste.loading && !liste.data ? <LoadingState /> : (
        <Table entetes={["Boutique", "Ville", "Catégories", "Produits", "CA livré", "Commission", "Statut", ""]} vide={(liste.data ?? []).length === 0}>
          {(liste.data ?? []).map((v) => (
            <tr key={v._id} className="cursor-pointer hover:bg-ivory" onClick={() => { setOuvert(v._id); setEdition(false); setTemporaire(null); }}>
              <td className="px-4 py-2.5">
                <p className="flex items-center gap-1 font-semibold text-navy-900">{v.nom_boutique}{v.certifie && <BadgeCheck className="h-4 w-4 text-gold-600" aria-label="Certifié" />}</p>
                <p className="text-[11px] text-navy-400">{v._id} · {v.contact.email}</p>
              </td>
              <td className="px-4 py-2.5 text-xs text-navy-600">{v.adresse.ville}</td>
              <td className="px-4 py-2.5 text-xs text-navy-600">{v.categories.join(", ")}</td>
              <td className="px-4 py-2.5 text-xs">{v.produits_actifs} / {v.produits_total}</td>
              <td className="px-4 py-2.5 text-xs font-semibold">{formatDT(v.chiffre_affaires)}</td>
              <td className="px-4 py-2.5 text-xs">{(v.taux_commission * 100).toFixed(1)} %</td>
              <td className="px-4 py-2.5">{v.actif === false ? <Badge ton="danger">Désactivée</Badge> : v.compte?.mustChangePassword ? <Badge ton="alerte">Mot de passe initial</Badge> : <Badge ton="succes">Active</Badge>}</td>
              <td className="px-4 py-2.5 text-right text-xs font-semibold text-terracotta-600">Détails →</td>
            </tr>
          ))}
        </Table>
      )}
      {liste.pagination && <Pagination className="pt-4" page={liste.pagination.page} totalPages={liste.pagination.totalPages} onChange={setPage} />}

      <Drawer ouvert={creation} onClose={() => setCreation(false)} titre="Nouvelle boutique">
        {creation && (
          <FormulaireVendeur
            vendeur={null}
            onSaved={(r) => {
              setCreation(false);
              if (r) setTemporaire(r);
              liste.reload();
            }}
          />
        )}
      </Drawer>

      <Drawer ouvert={ouvert !== null} onClose={() => { setOuvert(null); setTemporaire(null); }} titre={d?.vendeur.nom_boutique ?? "Boutique"} large>
        {detail.loading && !d ? <LoadingState /> : detail.error ? <ErrorState message={detail.error} onRetry={detail.reload} /> : d && (
          <div className="space-y-5">
            {temporaire && <TemporaryPasswordNotice email={temporaire.email} motDePasse={temporaire.motDePasseTemporaire} onClose={() => setTemporaire(null)} />}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary py-2 text-xs" onClick={() => setEdition((x) => !x)}><Pencil className="h-3.5 w-3.5" />{edition ? "Fermer l'édition" : "Modifier"}</button>
              <Link href={`/sellers/${d.vendeur._id}`} className="btn-secondary py-2 text-xs"><Store className="h-3.5 w-3.5" />Page publique</Link>
              <Link href={`/admin/products?vendeur=${d.vendeur._id}`} className="btn-secondary py-2 text-xs">Produits</Link>
              <button type="button" className="btn-secondary py-2 text-xs" onClick={() => setAction("reinitialiser")}><KeyRound className="h-3.5 w-3.5" />Réinitialiser le mot de passe</button>
              {d.vendeur.actif === false ? (
                <button type="button" className="btn-secondary py-2 text-xs" onClick={() => setAction("activer")}><UserCheck className="h-3.5 w-3.5" />Réactiver</button>
              ) : (
                <button type="button" className="btn-secondary py-2 text-xs" onClick={() => setAction("desactiver")}><UserX className="h-3.5 w-3.5" />Désactiver</button>
              )}
              <button type="button" className="btn py-2 text-xs text-red-600 hover:bg-red-50" onClick={() => setAction("supprimer")}><Trash2 className="h-3.5 w-3.5" />Supprimer</button>
            </div>

            {edition ? (
              <FormulaireVendeur vendeur={d.vendeur} onSaved={() => { setEdition(false); detail.reload(); liste.reload(); }} />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <StatCard libelle="CA livré" valeur={formatDT(d.statistiques.chiffre_affaires)} />
                  <StatCard libelle="Commission" valeur={formatDT(d.statistiques.commission_plateforme)} detail={`${(d.vendeur.taux_commission * 100).toFixed(1)} %`} />
                  <StatCard libelle="Produits actifs" valeur={`${d.statistiques.produits_actifs} / ${d.statistiques.produits_total}`} detail={`${d.statistiques.produits_rupture} en rupture`} />
                  <StatCard libelle="Note moyenne" valeur={d.statistiques.nombre_avis ? `${d.statistiques.note_moyenne.toFixed(2)} ★` : "—"} detail={`${formatNombre(d.statistiques.nombre_avis)} avis`} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="surface-card p-4 text-xs text-navy-600">
                    <p className="font-semibold text-navy-900">Coordonnées</p>
                    <p className="mt-1">{d.vendeur.adresse.rue}, {d.vendeur.adresse.code_postal} {d.vendeur.adresse.ville} ({d.vendeur.adresse.gouvernorat})</p>
                    <p>{d.vendeur.contact.email} · {d.vendeur.contact.telephone ?? "—"}</p>
                    <p>Inscrite le {formatDate(d.vendeur.date_inscription)}</p>
                    <p>
                      Position :{" "}
                      {d.vendeur.adresse.localisation?.coordinates
                        ? `${d.vendeur.adresse.localisation.coordinates[1].toFixed(4)}, ${d.vendeur.adresse.localisation.coordinates[0].toFixed(4)}`
                        : "non localisée"}
                      {d.vendeur.localisation_source ? ` (${d.vendeur.localisation_source})` : ""}
                    </p>
                  </div>
                  <div className="surface-card p-4 text-xs text-navy-600">
                    <p className="font-semibold text-navy-900">Compte</p>
                    <p className="mt-1">{d.compte ? `${d.compte.email} · ${d.compte.actif ? "actif" : "désactivé"}` : "Aucun compte"}</p>
                    <p>{d.compte?.mustChangePassword ? "Mot de passe initial à changer" : "Mot de passe personnel"}</p>
                    <p>Dernière connexion : {d.compte?.derniere_connexion ? formatDate(d.compte.derniere_connexion) : "jamais"}</p>
                    <p className="mt-2 font-semibold text-navy-900">Ventes</p>
                    <p>{formatNombre(d.statistiques.commandes_livrees)} commandes livrées · {formatNombre(d.statistiques.quantite_vendue)} articles</p>
                  </div>
                </div>
                {d.ventes_mensuelles.length > 0 && (
                  <div className="surface-card p-4">
                    <p className="text-sm font-semibold text-navy-900">CA livré par mois</p>
                    <div className="mt-3 h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={d.ventes_mensuelles}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#eadfcd" vertical={false} />
                          <XAxis dataKey="periode" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} width={50} />
                          <Tooltip formatter={(v: number) => formatDT(v)} />
                          <Bar dataKey="chiffre_affaires" name="CA" fill="#c2603d" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        ouvert={action !== null}
        titre={{ supprimer: "Supprimer cette boutique ?", reinitialiser: "Réinitialiser le mot de passe ?", desactiver: "Désactiver cette boutique ?", activer: "Réactiver cette boutique ?" }[action ?? "activer"]}
        danger={action === "supprimer" || action === "desactiver"}
        enCours={enCours}
        message={{
          supprimer: "Suppression définitive. Refusée par le serveur si la boutique a encore des produits ou des ventes : désactivez-la alors.",
          reinitialiser: "Un mot de passe temporaire sera généré et affiché une seule fois. Les sessions du vendeur seront fermées.",
          desactiver: "La boutique disparaît du catalogue et de la carte, ses produits actifs sont masqués et le vendeur ne peut plus se connecter.",
          activer: "La boutique et les produits masqués lors de la désactivation redeviennent visibles."
        }[action ?? "activer"]}
        onConfirm={() => void executer()}
        onCancel={() => setAction(null)}
      />
    </div>
  );
}
