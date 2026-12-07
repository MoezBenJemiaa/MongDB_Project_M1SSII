"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { Pagination } from "@/components/Pagination";
import { ProductImage } from "@/components/ProductImage";
import { ErrorState, LoadingState } from "@/components/StateBlocks";
import { useToast } from "@/context/ToastContext";
import { apiDelete, apiPatch, buildQuery, messageErreur } from "@/lib/api";
import { formatDT, formatNombre, prixFinal, promotionActive } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { Product } from "@/lib/types";
import { ProductEditor } from "./ProductEditor";
import { AdminHeader, Badge, ConfirmDialog, Drawer, FilterSelect, SearchInput, Table, Toolbar } from "./ui";

const CATEGORIES = ["Alimentation", "Artisanat", "Beauté", "Maison", "Mode", "Électronique"];

/**
 * Gestion des produits : liste filtrée, activation, création, modification,
 * suppression. Utilisée par l'admin (tous produits) et le vendeur (les siens).
 */
export function ProductsManager({ apiBase, modeVendeur = false, vendeurInitial = "" }: { apiBase: string; modeVendeur?: boolean; vendeurInitial?: string }) {
  const { showToast } = useToast();
  const [q, setQ] = useState("");
  const [categorie, setCategorie] = useState("");
  const [actif, setActif] = useState("");
  const [stock, setStock] = useState("");
  const [promotion, setPromotion] = useState("");
  const [vendeur, setVendeur] = useState(vendeurInitial);
  const [tri, setTri] = useState("date_desc");
  const [page, setPage] = useState(1);
  const [edition, setEdition] = useState<Product | "nouveau" | null>(null);
  const [suppression, setSuppression] = useState<Product | null>(null);
  const [enCours, setEnCours] = useState(false);

  const requete = buildQuery({ q, categorie, actif, stock, promotion, vendeur_id: modeVendeur ? undefined : vendeur, tri, page, limit: 20 });
  const liste = useApi<Product[]>(`${apiBase}${requete}`);
  const reset = useCallback(<T,>(setter: (v: T) => void) => (v: T) => { setter(v); setPage(1); }, []);

  const basculer = async (p: Product) => {
    try {
      await apiPatch(`${apiBase}/${p._id}`, { actif: !p.actif });
      showToast(p.actif ? "Produit désactivé." : "Produit activé.", "success");
      liste.reload();
    } catch (e) {
      showToast(messageErreur(e), "error");
    }
  };

  const supprimer = async () => {
    if (!suppression) return;
    setEnCours(true);
    try {
      await apiDelete(`${apiBase}/${suppression._id}`);
      showToast("Produit supprimé définitivement.", "success");
      setSuppression(null);
      liste.reload();
    } catch (e) {
      showToast(messageErreur(e), "error");
      setSuppression(null);
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div>
      <AdminHeader
        titre={modeVendeur ? "Mes produits" : "Produits"}
        description={liste.pagination ? `${formatNombre(liste.pagination.total)} produit(s) correspondant aux filtres.` : undefined}
        actions={<button type="button" className="btn-primary" onClick={() => setEdition("nouveau")}><Plus className="h-4 w-4" />Nouveau produit</button>}
      />
      <Toolbar>
        <SearchInput value={q} onChange={reset(setQ)} placeholder="Nom, SKU ou tag…" />
        <FilterSelect libelle="Catégorie" value={categorie} onChange={reset(setCategorie)} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
        <FilterSelect libelle="Statut" value={actif} onChange={reset(setActif)} options={[{ value: "true", label: "Actifs" }, { value: "false", label: "Inactifs" }]} />
        <FilterSelect libelle="Stock" value={stock} onChange={reset(setStock)} options={[{ value: "rupture", label: "Rupture" }, { value: "faible", label: "Faible (≤ 5)" }, { value: "disponible", label: "Disponible" }]} />
        <FilterSelect libelle="Promotion" value={promotion} onChange={reset(setPromotion)} options={[{ value: "true", label: "Avec promotion" }, { value: "false", label: "Sans promotion" }]} />
        {!modeVendeur && <input className="input-field w-28 py-2" placeholder="Vendeur V001" value={vendeur} onChange={(e) => reset(setVendeur)(e.target.value.toUpperCase())} aria-label="Filtrer par vendeur" />}
        <select className="select-field w-auto py-2" value={tri} onChange={(e) => setTri(e.target.value)} aria-label="Trier">
          <option value="date_desc">Plus récents</option>
          <option value="nom_asc">Nom A→Z</option>
          <option value="prix_asc">Prix croissant</option>
          <option value="prix_desc">Prix décroissant</option>
          <option value="stock_asc">Stock croissant</option>
          <option value="note_desc">Mieux notés</option>
        </select>
      </Toolbar>

      {liste.error ? (
        <ErrorState className="mt-4" message={liste.error} onRetry={liste.reload} />
      ) : liste.loading && !liste.data ? (
        <LoadingState />
      ) : (
        <Table entetes={["Produit", "Catégorie", ...(modeVendeur ? [] : ["Vendeur"]), "Prix", "Stock", "Note", "Statut", "Actions"]} vide={(liste.data ?? []).length === 0}>
          {(liste.data ?? []).map((p) => (
            <tr key={p._id} className="hover:bg-ivory">
              <td className="px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <ProductImage src={p.images?.[0]} alt={p.nom} categorie={p.categorie} className="h-11 w-11 shrink-0 rounded-lg" sizes="44px" />
                  <div className="min-w-0">
                    <Link href={`/products/${p._id}`} className="block max-w-[260px] truncate font-semibold text-navy-900 hover:text-terracotta-600">{p.nom}</Link>
                    <p className="text-[11px] text-navy-400">{p.sku} · {p.tags.slice(0, 2).join(", ")}</p>
                  </div>
                </div>
              </td>
              <td className="px-4 py-2.5 text-xs text-navy-600">{p.categorie}<br /><span className="text-navy-400">{p.sous_categorie}</span></td>
              {!modeVendeur && <td className="px-4 py-2.5 text-xs"><Link href={`/admin/sellers?q=${p.vendeur_id}`} className="text-terracotta-600 hover:underline">{p.vendeur_id}</Link></td>}
              <td className="px-4 py-2.5 text-xs">
                <span className="font-semibold text-navy-900">{formatDT(prixFinal(p.prix, p.promotion))}</span>
                {promotionActive(p.promotion) && <span className="ml-1"><Badge ton="alerte">-{p.promotion!.pourcentage}%</Badge></span>}
              </td>
              <td className="px-4 py-2.5 text-xs">
                {p.stock <= 0 ? <Badge ton="danger">Rupture</Badge> : p.stock <= 5 ? <Badge ton="alerte">{p.stock}</Badge> : <span className="text-navy-700">{p.stock}</span>}
              </td>
              <td className="px-4 py-2.5 text-xs text-navy-600">{p.evaluation?.nb_avis ? `${p.evaluation.moyenne.toFixed(1)} ★ (${p.evaluation.nb_avis})` : "—"}</td>
              <td className="px-4 py-2.5">{p.actif ? <Badge ton="succes">Actif</Badge> : <Badge>Inactif</Badge>}</td>
              <td className="px-4 py-2.5">
                <div className="flex gap-1">
                  <button type="button" className="rounded-lg p-1.5 text-navy-500 hover:bg-sand hover:text-navy-900" onClick={() => setEdition(p)} aria-label={`Modifier ${p.nom}`} title="Modifier"><Pencil className="h-4 w-4" /></button>
                  <button type="button" className="rounded-lg p-1.5 text-navy-500 hover:bg-sand hover:text-navy-900" onClick={() => void basculer(p)} aria-label={p.actif ? "Désactiver" : "Activer"} title={p.actif ? "Désactiver" : "Activer"}>
                    {p.actif ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                  <button type="button" className="rounded-lg p-1.5 text-navy-500 hover:bg-red-50 hover:text-red-600" onClick={() => setSuppression(p)} aria-label={`Supprimer ${p.nom}`} title="Supprimer"><Trash2 className="h-4 w-4" /></button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {liste.pagination && <Pagination className="pt-4" page={liste.pagination.page} totalPages={liste.pagination.totalPages} onChange={setPage} />}

      <Drawer ouvert={edition !== null} onClose={() => setEdition(null)} titre={edition === "nouveau" ? "Nouveau produit" : "Modifier le produit"} large>
        {edition !== null && (
          <ProductEditor
            key={edition === "nouveau" ? "nouveau" : edition._id}
            produit={edition === "nouveau" ? null : edition}
            apiBase={apiBase}
            modeVendeur={modeVendeur}
            onSaved={() => {
              setEdition(null);
              liste.reload();
            }}
          />
        )}
      </Drawer>

      <ConfirmDialog
        ouvert={suppression !== null}
        titre="Supprimer ce produit ?"
        danger
        enCours={enCours}
        libelleConfirmer="Supprimer définitivement"
        message={
          <>
            <strong>{suppression?.nom}</strong> sera supprimé de la base. Cette action est irréversible. Un produit déjà commandé ou évalué ne peut pas être
            supprimé : désactivez-le à la place.
          </>
        }
        onConfirm={() => void supprimer()}
        onCancel={() => setSuppression(null)}
      />
    </div>
  );
}
