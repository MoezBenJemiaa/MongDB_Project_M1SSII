"use client";

import { FormEvent, useState } from "react";
import { Loader2, Percent, Save, Tag, X } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/StateBlocks";
import { useToast } from "@/context/ToastContext";
import { apiPost, apiPut, messageErreur } from "@/lib/api";
import { formatDT, formatNombre } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { AdminHeader, Badge, Champ, ConfirmDialog, StatCard } from "./ui";

interface NoeudCategorie {
  _id: string;
  produits: number;
  actifs: number;
  sous_categories: Array<{ nom: string; produits: number; actifs: number; prix_moyen: number }>;
}
interface TagStat { _id: string; produits: number; actifs: number }
interface Promotions { actives: number; expirees: number; par_categorie: Array<{ _id: string; actives: number; expirees: number; remise_moyenne: number }> }
interface Configuration { produits_vedettes: string[]; boutiques_vedettes: string[]; bandeau?: string; frais_livraison_affiches?: number; maj_le?: string; maj_par?: string }

type Renommage = { type: "categorie" | "sous_categorie" | "tag"; ancien: string; categorie?: string };

function Section({ titre, description, children }: { titre: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="surface-card p-5">
      <h2 className="font-display text-2xl font-semibold text-navy-900">{titre}</h2>
      {description && <p className="mt-1 text-xs text-navy-500">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const versListe = (texte: string) => texte.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);

/** Catégories, tags, promotions en masse et mise en avant de la vitrine. */
export function CatalogManager() {
  const { showToast } = useToast();
  const categories = useApi<NoeudCategorie[]>("/admin/categories");
  const tags = useApi<TagStat[]>("/admin/tags");
  const promos = useApi<Promotions>("/admin/promotions");
  const config = useApi<Configuration>("/admin/config");

  const [renommage, setRenommage] = useState<Renommage | null>(null);
  const [nouveauNom, setNouveauNom] = useState("");
  const [tagASupprimer, setTagASupprimer] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [filtreTags, setFiltreTags] = useState("");

  const [promo, setPromo] = useState({ categorie: "", sous_categorie: "", vendeur_id: "", pourcentage: "10", date_fin: "", retirer: false });
  const [promoConfirm, setPromoConfirm] = useState(false);

  const [vitrine, setVitrine] = useState<{ produits: string; boutiques: string; bandeau: string; frais: string } | null>(null);
  const valeursVitrine = vitrine ?? {
    produits: (config.data?.produits_vedettes ?? []).join("\n"),
    boutiques: (config.data?.boutiques_vedettes ?? []).join(", "),
    bandeau: config.data?.bandeau ?? "",
    frais: config.data?.frais_livraison_affiches !== undefined ? String(config.data.frais_livraison_affiches) : ""
  };

  const renommer = async () => {
    if (!renommage || !nouveauNom.trim()) return;
    setEnCours(true);
    try {
      const r = renommage.type === "tag"
        ? await apiPost<{ produits_modifies: number }>("/admin/tags/rename", { ancien: renommage.ancien, nouveau: nouveauNom.trim() })
        : await apiPost<{ produits_modifies: number }>("/admin/categories/rename", { ancien: renommage.ancien, nouveau: nouveauNom.trim(), ...(renommage.categorie ? { categorie: renommage.categorie } : {}) });
      showToast(`Renommage effectué : ${r.data.produits_modifies} produit(s) modifié(s).`, "success");
      categories.reload();
      tags.reload();
    } catch (e) {
      showToast(messageErreur(e), "error");
    } finally {
      setEnCours(false);
      setRenommage(null);
      setNouveauNom("");
    }
  };

  const supprimerTag = async () => {
    if (!tagASupprimer) return;
    setEnCours(true);
    try {
      const r = await apiPost<{ produits_modifies: number }>("/admin/tags/remove", { tag: tagASupprimer });
      showToast(`Tag retiré de ${r.data.produits_modifies} produit(s).`, "success");
      tags.reload();
    } catch (e) {
      showToast(messageErreur(e), "error");
    } finally {
      setEnCours(false);
      setTagASupprimer(null);
    }
  };

  const appliquerPromo = async () => {
    setEnCours(true);
    try {
      const r = await apiPost<{ produits_cibles: number; produits_modifies: number }>("/admin/promotions/bulk", {
        ...(promo.categorie ? { categorie: promo.categorie } : {}),
        ...(promo.sous_categorie ? { sous_categorie: promo.sous_categorie } : {}),
        ...(promo.vendeur_id ? { vendeur_id: promo.vendeur_id.toUpperCase() } : {}),
        promotion: promo.retirer ? null : { pourcentage: Number(promo.pourcentage), date_fin: `${promo.date_fin}T23:59:59` }
      });
      showToast(`${r.data.produits_modifies} produit(s) modifié(s) sur ${r.data.produits_cibles} ciblé(s).`, "success");
      promos.reload();
    } catch (e) {
      showToast(messageErreur(e), "error");
    } finally {
      setEnCours(false);
      setPromoConfirm(false);
    }
  };

  const enregistrerVitrine = async (e: FormEvent) => {
    e.preventDefault();
    setEnCours(true);
    try {
      await apiPut("/admin/config", {
        produits_vedettes: versListe(valeursVitrine.produits),
        boutiques_vedettes: versListe(valeursVitrine.boutiques).map((x) => x.toUpperCase()),
        bandeau: valeursVitrine.bandeau,
        ...(valeursVitrine.frais !== "" ? { frais_livraison_affiches: Number(valeursVitrine.frais) } : {})
      });
      showToast("Vitrine mise à jour.", "success");
      setVitrine(null);
      config.reload();
    } catch (err) {
      showToast(messageErreur(err), "error");
    } finally {
      setEnCours(false);
    }
  };

  const cibleValide = Boolean(promo.categorie || promo.vendeur_id);
  const sousCategories = categories.data?.find((c) => c._id === promo.categorie)?.sous_categories ?? [];

  return (
    <div className="space-y-6">
      <AdminHeader titre="Catalogue et vitrine" description="Les catégories sont dérivées des produits existants : un renommage met à jour les produits (et les catégories des vendeurs) sans modifier la structure des documents. Chaque action est journalisée." />

      <Section titre="Catégories et sous-catégories">
        {categories.error ? <ErrorState message={categories.error} onRetry={categories.reload} /> : !categories.data ? <LoadingState /> : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {categories.data.map((c) => (
              <div key={c._id} className="rounded-xl border border-linen bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-navy-900">{c._id}</p>
                  <button type="button" className="text-[11px] font-semibold text-terracotta-600 hover:underline" onClick={() => { setRenommage({ type: "categorie", ancien: c._id }); setNouveauNom(c._id); }}>Renommer</button>
                </div>
                <p className="text-[11px] text-navy-400">{c.actifs} actifs / {c.produits} produits</p>
                <ul className="mt-2 space-y-1">
                  {c.sous_categories.map((s) => (
                    <li key={s.nom} className="flex items-center justify-between gap-2 text-xs text-navy-600">
                      <span>{s.nom} <span className="text-navy-400">({s.produits} · moy. {formatDT(s.prix_moyen)})</span></span>
                      <button type="button" className="text-[11px] text-navy-400 hover:text-terracotta-600" onClick={() => { setRenommage({ type: "sous_categorie", ancien: s.nom, categorie: c._id }); setNouveauNom(s.nom); }}>Renommer</button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section titre="Tags" description="Renommer fusionne sans doublon ; retirer supprime le tag des produits (les produits sont conservés).">
        {tags.error ? <ErrorState message={tags.error} onRetry={tags.reload} /> : !tags.data ? <LoadingState /> : (
          <>
            <input className="input-field mb-3 max-w-xs py-2" placeholder="Filtrer les tags…" value={filtreTags} onChange={(e) => setFiltreTags(e.target.value)} aria-label="Filtrer les tags" />
            <div className="flex max-h-72 flex-wrap gap-2 overflow-y-auto">
              {tags.data.filter((t) => t._id.toLowerCase().includes(filtreTags.toLowerCase())).map((t) => (
                <span key={t._id} className="inline-flex items-center gap-1 rounded-full border border-linen bg-white py-1 pl-3 pr-1 text-xs text-navy-700">
                  <Tag className="h-3 w-3 text-navy-400" />
                  <button type="button" className="hover:text-terracotta-600" onClick={() => { setRenommage({ type: "tag", ancien: t._id }); setNouveauNom(t._id); }} title="Renommer">{t._id}</button>
                  <span className="text-navy-400">{t.produits}</span>
                  <button type="button" className="rounded-full p-0.5 text-navy-400 hover:bg-red-50 hover:text-red-600" onClick={() => setTagASupprimer(t._id)} aria-label={`Retirer le tag ${t._id}`}><X className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
          </>
        )}
      </Section>

      <Section titre="Promotions">
        {promos.data && (
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard libelle="Promotions actives" valeur={formatNombre(promos.data.actives)} ton="terracotta" icone={<Percent className="h-4 w-4" />} />
            <StatCard libelle="Promotions expirées" valeur={formatNombre(promos.data.expirees)} />
            {promos.data.par_categorie.slice(0, 2).map((p) => <StatCard key={p._id} libelle={p._id} valeur={`${p.actives} actives`} detail={`Remise moyenne ${Math.round(p.remise_moyenne)} %`} />)}
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-3">
          <Champ label="Catégorie ciblée">
            <select className="select-field" value={promo.categorie} onChange={(e) => setPromo({ ...promo, categorie: e.target.value, sous_categorie: "" })}>
              <option value="">—</option>
              {(categories.data ?? []).map((c) => <option key={c._id} value={c._id}>{c._id}</option>)}
            </select>
          </Champ>
          <Champ label="Sous-catégorie (facultatif)">
            <select className="select-field" value={promo.sous_categorie} onChange={(e) => setPromo({ ...promo, sous_categorie: e.target.value })} disabled={!promo.categorie}>
              <option value="">Toutes</option>
              {sousCategories.map((s) => <option key={s.nom} value={s.nom}>{s.nom}</option>)}
            </select>
          </Champ>
          <Champ label="Vendeur (facultatif)"><input className="input-field" placeholder="V001" value={promo.vendeur_id} onChange={(e) => setPromo({ ...promo, vendeur_id: e.target.value })} /></Champ>
          <Champ label="Remise (%)"><input className="input-field" type="number" min="1" max="90" value={promo.pourcentage} onChange={(e) => setPromo({ ...promo, pourcentage: e.target.value })} disabled={promo.retirer} /></Champ>
          <Champ label="Date de fin"><input className="input-field" type="date" value={promo.date_fin} onChange={(e) => setPromo({ ...promo, date_fin: e.target.value })} disabled={promo.retirer} /></Champ>
          <label className="mt-6 flex items-center gap-2 text-sm text-navy-700"><input type="checkbox" checked={promo.retirer} onChange={(e) => setPromo({ ...promo, retirer: e.target.checked })} />Retirer les promotions de la cible</label>
        </div>
        <button type="button" className="btn-primary mt-4" disabled={!cibleValide || (!promo.retirer && !promo.date_fin)} onClick={() => setPromoConfirm(true)}>
          <Percent className="h-4 w-4" />{promo.retirer ? "Retirer les promotions" : "Appliquer la promotion"}
        </button>
        {!cibleValide && <p className="mt-2 text-[11px] text-navy-400">Choisissez au moins une catégorie ou un vendeur.</p>}
      </Section>

      <Section titre="Vitrine de l'accueil" description="Produits et boutiques mis en avant sur la page d'accueil. Laissez vide pour une sélection automatique (mieux notés / certifiés).">
        {config.error ? <ErrorState message={config.error} onRetry={config.reload} /> : !config.data ? <LoadingState /> : (
          <form onSubmit={enregistrerVitrine} className="space-y-3">
            <Champ label="Produits vedettes (identifiants, un par ligne, 24 max)">
              <textarea className="input-field min-h-[90px] font-mono text-xs" value={valeursVitrine.produits} onChange={(e) => setVitrine({ ...valeursVitrine, produits: e.target.value })} />
            </Champ>
            <Champ label="Boutiques vedettes (V001, V002…, 12 max)">
              <input className="input-field" value={valeursVitrine.boutiques} onChange={(e) => setVitrine({ ...valeursVitrine, boutiques: e.target.value })} />
            </Champ>
            <div className="grid gap-3 md:grid-cols-2">
              <Champ label="Bandeau d'annonce"><input className="input-field" maxLength={160} value={valeursVitrine.bandeau} onChange={(e) => setVitrine({ ...valeursVitrine, bandeau: e.target.value })} /></Champ>
              <Champ label="Frais de livraison affichés (DT)"><input className="input-field" type="number" min="0" max="100" step="0.5" value={valeursVitrine.frais} onChange={(e) => setVitrine({ ...valeursVitrine, frais: e.target.value })} /></Champ>
            </div>
            {config.data.maj_le && <p className="text-[11px] text-navy-400">Dernière modification par {config.data.maj_par}.</p>}
            <button type="submit" className="btn-primary" disabled={enCours}>{enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Enregistrer la vitrine</button>
          </form>
        )}
      </Section>

      <ConfirmDialog
        ouvert={renommage !== null}
        titre={renommage?.type === "tag" ? "Renommer le tag" : renommage?.type === "sous_categorie" ? "Renommer la sous-catégorie" : "Renommer la catégorie"}
        message={<>Tous les produits portant <Badge>{renommage?.ancien}</Badge> seront mis à jour.</>}
        enCours={enCours}
        libelleConfirmer="Renommer"
        onConfirm={() => void renommer()}
        onCancel={() => setRenommage(null)}
      >
        <Champ label="Nouveau nom"><input className="input-field" value={nouveauNom} onChange={(e) => setNouveauNom(e.target.value)} maxLength={80} /></Champ>
      </ConfirmDialog>

      <ConfirmDialog
        ouvert={tagASupprimer !== null}
        titre="Retirer ce tag ?"
        danger
        enCours={enCours}
        message={<>Le tag <Badge>{tagASupprimer}</Badge> sera retiré de tous les produits.</>}
        onConfirm={() => void supprimerTag()}
        onCancel={() => setTagASupprimer(null)}
      />

      <ConfirmDialog
        ouvert={promoConfirm}
        titre={promo.retirer ? "Retirer les promotions ?" : "Appliquer la promotion ?"}
        enCours={enCours}
        message={`Cible : ${[promo.categorie, promo.sous_categorie, promo.vendeur_id.toUpperCase()].filter(Boolean).join(" / ")}${promo.retirer ? "" : ` · ${promo.pourcentage} % jusqu'au ${promo.date_fin}`}. Les promotions existantes de ces produits seront remplacées.`}
        onConfirm={() => void appliquerPromo()}
        onCancel={() => setPromoConfirm(false)}
      />
    </div>
  );
}
