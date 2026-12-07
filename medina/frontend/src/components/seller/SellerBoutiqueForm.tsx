"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { AdminHeader, Champ } from "@/components/admin/ui";
import { SellerLocation } from "@/components/map/SellerLocation";
import { ErrorState, LoadingState } from "@/components/StateBlocks";
import { useToast } from "@/context/ToastContext";
import { apiPatch, messageErreur } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { MaBoutique } from "./types";

/**
 * Le vendeur modifie le nom, l'adresse, le téléphone et les réseaux sociaux de
 * sa boutique. La certification, la commission et l'e-mail restent du ressort
 * de l'administration (refusés par le schéma serveur).
 */
export function SellerBoutiqueForm() {
  const { showToast } = useToast();
  const { data, error, loading, reload } = useApi<MaBoutique>("/sellers/me");
  const [f, setF] = useState<Record<string, string> | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (!data) return;
    const v = data.vendeur;
    const c = v.adresse.localisation?.coordinates;
    setF({
      nom_boutique: v.nom_boutique,
      rue: v.adresse.rue,
      ville: v.adresse.ville,
      gouvernorat: v.adresse.gouvernorat,
      code_postal: v.adresse.code_postal,
      latitude: c ? String(c[1]) : "",
      longitude: c ? String(c[0]) : "",
      telephone: v.contact.telephone ?? "",
      facebook: v.reseaux_sociaux?.facebook ?? "",
      instagram: v.reseaux_sociaux?.instagram ?? ""
    });
  }, [data]);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data || !f) return <LoadingState />;

  const maj = (k: string, val: string) => setF({ ...f, [k]: val });
  const soumettre = async (e: FormEvent) => {
    e.preventDefault();
    if ((f.latitude === "") !== (f.longitude === "")) {
      showToast("Renseignez la latitude et la longitude, ou aucune des deux.", "error");
      return;
    }
    setEnCours(true);
    try {
      const reseaux = Object.fromEntries(Object.entries({ ...(data.vendeur.reseaux_sociaux ?? {}), facebook: f.facebook, instagram: f.instagram }).filter(([, v]) => v));
      await apiPatch("/sellers/me", {
        nom_boutique: f.nom_boutique,
        adresse: {
          rue: f.rue, ville: f.ville, gouvernorat: f.gouvernorat, code_postal: f.code_postal,
          ...(f.latitude !== "" ? { latitude: Number(f.latitude), longitude: Number(f.longitude) } : {})
        },
        contact: { telephone: f.telephone },
        reseaux_sociaux: reseaux
      });
      showToast("Boutique mise à jour.", "success");
      reload();
    } catch (err) {
      showToast(messageErreur(err), "error");
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminHeader titre="Ma boutique" description="Ces informations apparaissent sur votre page publique et sur la carte des boutiques." />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <form onSubmit={soumettre} className="surface-card space-y-3 p-5">
          <Champ label="Nom de la boutique"><input className="input-field" value={f.nom_boutique} onChange={(e) => maj("nom_boutique", e.target.value)} required minLength={2} /></Champ>
          <Champ label="Rue"><input className="input-field" value={f.rue} onChange={(e) => maj("rue", e.target.value)} required /></Champ>
          <div className="grid gap-3 sm:grid-cols-3">
            <Champ label="Ville"><input className="input-field" value={f.ville} onChange={(e) => maj("ville", e.target.value)} required /></Champ>
            <Champ label="Gouvernorat"><input className="input-field" value={f.gouvernorat} onChange={(e) => maj("gouvernorat", e.target.value)} required /></Champ>
            <Champ label="Code postal"><input className="input-field" value={f.code_postal} onChange={(e) => maj("code_postal", e.target.value)} required /></Champ>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ label="Latitude" aide="Laissez vide pour géocoder l'adresse."><input className="input-field" type="number" step="any" min="30" max="38" value={f.latitude} onChange={(e) => maj("latitude", e.target.value)} /></Champ>
            <Champ label="Longitude"><input className="input-field" type="number" step="any" min="7" max="12" value={f.longitude} onChange={(e) => maj("longitude", e.target.value)} /></Champ>
          </div>
          <Champ label="Téléphone"><input className="input-field" value={f.telephone} onChange={(e) => maj("telephone", e.target.value)} /></Champ>
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ label="Facebook"><input className="input-field" value={f.facebook} onChange={(e) => maj("facebook", e.target.value)} /></Champ>
            <Champ label="Instagram"><input className="input-field" value={f.instagram} onChange={(e) => maj("instagram", e.target.value)} /></Champ>
          </div>
          <p className="text-[11px] text-navy-400">E-mail de connexion : {data.vendeur.contact.email} (modifiable par l&apos;administration).</p>
          <button type="submit" className="btn-primary" disabled={enCours}>{enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Enregistrer</button>
        </form>
        <SellerLocation vendeur={data.vendeur} />
      </div>
    </div>
  );
}
