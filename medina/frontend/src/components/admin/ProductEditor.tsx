"use client";

import { FormEvent, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import { apiPatch, apiPost, messageErreur } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { useApi } from "@/lib/useApi";
import { ImageMeta, Product, Seller } from "@/lib/types";
import { Champ } from "./ui";

interface CategorieArbre {
  _id: string;
  sous_categories: Array<{ nom: string }>;
}

type Ligne = { cle: string; valeur: string };

const enLignes = (c: Record<string, unknown> = {}): Ligne[] => Object.entries(c).map(([cle, v]) => ({ cle, valeur: String(v) }));
const depuisLignes = (lignes: Ligne[]) =>
  Object.fromEntries(
    lignes
      .filter((l) => l.cle.trim())
      .map((l) => {
        const v = l.valeur.trim();
        if (v === "true" || v === "false") return [l.cle.trim(), v === "true"];
        if (v !== "" && !Number.isNaN(Number(v))) return [l.cle.trim(), Number(v)];
        return [l.cle.trim(), v];
      })
  );

/**
 * Formulaire produit complet (création / modification), utilisé par
 * l'administration (`/admin/products`) et l'espace vendeur (`/sellers/me/products`).
 * En mode vendeur, l'attribution à une autre boutique n'est pas proposée
 * (et serait de toute façon refusée par l'API).
 */
export function ProductEditor({
  produit,
  apiBase,
  modeVendeur = false,
  onSaved
}: {
  produit: Product | null;
  apiBase: string;
  modeVendeur?: boolean;
  onSaved: (p: Product) => void;
}) {
  const { showToast } = useToast();
  const categories = useApi<CategorieArbre[]>(modeVendeur ? null : "/admin/categories");
  const metaPublic = useApi<{ sous_categories: Array<{ _id: { categorie: string; sous_categorie: string } }> }>(modeVendeur ? "/products/filters/meta" : null);
  const vendeurs = useApi<Seller[]>(modeVendeur ? null : "/admin/sellers?limit=100");

  const [f, setF] = useState({
    nom: produit?.nom ?? "",
    description: produit?.description ?? "",
    categorie: produit?.categorie ?? "",
    sous_categorie: produit?.sous_categorie ?? "",
    prix: produit?.prix?.toString() ?? "",
    stock: produit?.stock?.toString() ?? "0",
    vendeur_id: produit?.vendeur_id ?? "",
    actif: produit?.actif ?? true,
    tags: (produit?.tags ?? []).join(", "),
    promo: Boolean(produit?.promotion),
    pourcentage: produit?.promotion?.pourcentage?.toString() ?? "10",
    date_fin: produit?.promotion?.date_fin?.slice(0, 10) ?? new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  });
  const [caracs, setCaracs] = useState<Ligne[]>(enLignes(produit?.caracteristiques));
  const [variantes, setVariantes] = useState(produit?.variantes ?? []);
  const [images, setImages] = useState<string[]>(produit?.images ?? []);
  const [metas] = useState<ImageMeta[]>(produit?.images_meta ?? []);
  const [nouvelleImage, setNouvelleImage] = useState("");
  const [enCours, setEnCours] = useState(false);

  const optionsCategories = useMemo(() => {
    if (modeVendeur) {
      const m = new Map<string, Set<string>>();
      for (const s of metaPublic.data?.sous_categories ?? []) {
        if (!m.has(s._id.categorie)) m.set(s._id.categorie, new Set());
        m.get(s._id.categorie)!.add(s._id.sous_categorie);
      }
      return [...m.entries()].map(([c, ss]) => ({ categorie: c, sous: [...ss] }));
    }
    return (categories.data ?? []).map((c) => ({ categorie: c._id, sous: c.sous_categories.map((s) => s.nom) }));
  }, [modeVendeur, metaPublic.data, categories.data]);
  const sousOptions = optionsCategories.find((c) => c.categorie === f.categorie)?.sous ?? [];
  const stockTotalVariantes = variantes.reduce((s, v) => s + (Number(v.stock) || 0), 0);

  const ajouterImage = () => {
    const url = nouvelleImage.trim();
    if (!/^https:\/\/\S+$/.test(url) && !/^\/images\/[\w\-/.]+$/.test(url)) {
      showToast("URL invalide : https://… ou /images/…", "error");
      return;
    }
    setImages((l) => [...l, url].slice(0, 10));
    setNouvelleImage("");
  };
  const deplacer = (i: number, d: -1 | 1) =>
    setImages((l) => {
      const c = [...l];
      const j = i + d;
      if (j < 0 || j >= c.length) return l;
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  const soumettre = async (e: FormEvent) => {
    e.preventDefault();
    if (!modeVendeur && !produit && !f.vendeur_id) {
      showToast("Choisissez la boutique du produit.", "error");
      return;
    }
    const corps: Record<string, unknown> = {
      nom: f.nom.trim(),
      description: f.description.trim(),
      categorie: f.categorie.trim(),
      sous_categorie: f.sous_categorie.trim(),
      prix: Number(f.prix),
      actif: f.actif,
      tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean),
      caracteristiques: depuisLignes(caracs),
      images,
      // Les métadonnées d'attribution sont conservées pour les images toujours présentes.
      images_meta: metas.filter((m) => images.includes(m.url)),
      promotion: f.promo ? { pourcentage: Number(f.pourcentage), date_fin: new Date(`${f.date_fin}T23:59:59`).toISOString() } : null
    };
    if (variantes.length) corps.variantes = variantes.map((v) => ({ taille: v.taille, couleur: v.couleur || undefined, stock: Number(v.stock) }));
    else {
      corps.stock = Number(f.stock);
      if (produit?.variantes?.length) corps.variantes = null;
    }
    if (!modeVendeur && f.vendeur_id) corps.vendeur_id = f.vendeur_id;
    if (!produit && variantes.length) corps.stock = stockTotalVariantes;

    setEnCours(true);
    try {
      const r = produit ? await apiPatch<Product>(`${apiBase}/${produit._id}`, corps) : await apiPost<Product>(apiBase, corps);
      showToast(produit ? "Produit mis à jour." : "Produit créé.", "success");
      onSaved(r.data);
    } catch (err) {
      showToast(messageErreur(err), "error");
    } finally {
      setEnCours(false);
    }
  };

  const maj = (cle: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((x) => ({ ...x, [cle]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  return (
    <form onSubmit={soumettre} className="space-y-6">
      {produit && <p className="text-xs text-navy-400">SKU {produit.sku} · ajouté le {new Date(produit.date_ajout).toLocaleDateString("fr-FR")}</p>}

      <section className="space-y-4">
        <Champ label="Nom"><input className="input-field" value={f.nom} onChange={maj("nom")} required minLength={2} maxLength={160} /></Champ>
        <Champ label="Description"><textarea className="input-field min-h-[100px]" value={f.description} onChange={maj("description")} required minLength={5} maxLength={4000} /></Champ>
        <div className="grid gap-3 sm:grid-cols-2">
          <Champ label="Catégorie">
            <input className="input-field" list="liste-categories" value={f.categorie} onChange={maj("categorie")} required />
            <datalist id="liste-categories">{optionsCategories.map((c) => <option key={c.categorie} value={c.categorie} />)}</datalist>
          </Champ>
          <Champ label="Sous-catégorie">
            <input className="input-field" list="liste-sous" value={f.sous_categorie} onChange={maj("sous_categorie")} required />
            <datalist id="liste-sous">{sousOptions.map((s) => <option key={s} value={s} />)}</datalist>
          </Champ>
        </div>
        {!modeVendeur && (
          <Champ label="Boutique (vendeur)">
            <select className="select-field" value={f.vendeur_id} onChange={maj("vendeur_id")} required={!produit}>
              <option value="">— Choisir —</option>
              {(vendeurs.data ?? []).map((v) => <option key={v._id} value={v._id}>{v._id} · {v.nom_boutique}</option>)}
            </select>
          </Champ>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <Champ label="Prix (DT)"><input className="input-field" type="number" min="0.001" step="0.001" value={f.prix} onChange={maj("prix")} required /></Champ>
          <Champ label="Stock" aide={variantes.length ? `Somme des variantes : ${stockTotalVariantes}` : undefined}>
            <input className="input-field" type="number" min="0" step="1" value={variantes.length ? stockTotalVariantes : f.stock} onChange={maj("stock")} disabled={variantes.length > 0} />
          </Champ>
          <label className="flex items-end gap-2 pb-2.5 text-sm text-navy-700">
            <input type="checkbox" checked={f.actif} onChange={maj("actif")} className="h-4 w-4 rounded text-terracotta-500" /> Produit actif (visible)
          </label>
        </div>
        <Champ label="Tags (séparés par des virgules)"><input className="input-field" value={f.tags} onChange={maj("tags")} placeholder="fait main, cadeau, traditionnel" /></Champ>
      </section>

      <section className="surface-muted space-y-3 p-4">
        <label className="flex items-center gap-2 text-sm font-semibold text-navy-800">
          <input type="checkbox" checked={f.promo} onChange={maj("promo")} className="h-4 w-4 rounded text-terracotta-500" /> Promotion
        </label>
        {f.promo && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ label="Remise (%)"><input className="input-field" type="number" min="1" max="90" value={f.pourcentage} onChange={maj("pourcentage")} /></Champ>
            <Champ label="Date de fin"><input className="input-field" type="date" value={f.date_fin} onChange={maj("date_fin")} /></Champ>
          </div>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-navy-800">Caractéristiques</h3>
          <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => setCaracs((l) => [...l, { cle: "", valeur: "" }])}><Plus className="h-3.5 w-3.5" />Ajouter</button>
        </div>
        <div className="mt-2 space-y-2">
          {caracs.map((c, i) => (
            <div key={i} className="flex gap-2">
              <input className="input-field py-2" placeholder="clé (ex. matiere)" value={c.cle} onChange={(e) => setCaracs((l) => l.map((x, j) => (j === i ? { ...x, cle: e.target.value } : x)))} />
              <input className="input-field py-2" placeholder="valeur" value={c.valeur} onChange={(e) => setCaracs((l) => l.map((x, j) => (j === i ? { ...x, valeur: e.target.value } : x)))} />
              <button type="button" className="rounded-lg px-2 text-navy-400 hover:text-red-600" onClick={() => setCaracs((l) => l.filter((_, j) => j !== i))} aria-label="Retirer la caractéristique"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {caracs.length === 0 && <p className="text-xs text-navy-400">Aucune caractéristique.</p>}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-navy-800">Variantes (tailles)</h3>
          <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => setVariantes((l) => [...l, { taille: "", couleur: "", stock: 0 }])}><Plus className="h-3.5 w-3.5" />Ajouter</button>
        </div>
        <div className="mt-2 space-y-2">
          {variantes.map((v, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_100px_auto] gap-2">
              <input className="input-field py-2" placeholder="Taille" value={v.taille} required onChange={(e) => setVariantes((l) => l.map((x, j) => (j === i ? { ...x, taille: e.target.value } : x)))} />
              <input className="input-field py-2" placeholder="Couleur" value={v.couleur ?? ""} onChange={(e) => setVariantes((l) => l.map((x, j) => (j === i ? { ...x, couleur: e.target.value } : x)))} />
              <input className="input-field py-2" type="number" min="0" value={v.stock} onChange={(e) => setVariantes((l) => l.map((x, j) => (j === i ? { ...x, stock: Number(e.target.value) } : x)))} aria-label="Stock de la variante" />
              <button type="button" className="rounded-lg px-2 text-navy-400 hover:text-red-600" onClick={() => setVariantes((l) => l.filter((_, j) => j !== i))} aria-label="Retirer la variante"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-navy-800">Images ({images.length}/10)</h3>
        <p className="text-[11px] text-navy-400">La première image est l&apos;image principale. Chemin local (/images/…) ou URL https.</p>
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((url, i) => (
            <div key={`${url}-${i}`} className="group relative overflow-hidden rounded-xl border border-linen">
              <ProductImage src={url} alt={`Image ${i + 1}`} categorie={f.categorie} className="aspect-square w-full" sizes="120px" />
              {i === 0 && <span className="absolute left-1 top-1 rounded bg-navy-900/80 px-1.5 py-0.5 text-[9px] font-bold text-white">Principale</span>}
              <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-navy-950/60 p-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                <button type="button" onClick={() => deplacer(i, -1)} className="rounded p-1 text-white hover:bg-white/20" aria-label="Avancer l'image"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => deplacer(i, 1)} className="rounded p-1 text-white hover:bg-white/20" aria-label="Reculer l'image"><ArrowDown className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setImages((l) => l.filter((_, j) => j !== i))} className="rounded p-1 text-white hover:bg-red-500" aria-label="Retirer l'image"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <input className="input-field py-2" placeholder="https://… ou /images/produits/…" value={nouvelleImage} onChange={(e) => setNouvelleImage(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ajouterImage(); } }} />
          <button type="button" className="btn-secondary py-2" onClick={ajouterImage}><ImagePlus className="h-4 w-4" />Ajouter</button>
        </div>
      </section>

      <div className="sticky bottom-0 -mx-5 border-t border-linen bg-ivory/95 px-5 py-3 backdrop-blur">
        <button type="submit" className="btn-primary w-full" disabled={enCours}>
          {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {produit ? "Enregistrer les modifications" : "Créer le produit"}
        </button>
      </div>
    </form>
  );
}
