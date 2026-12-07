"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { BadgeCheck, KeyRound, Loader2, MapPin, Pencil, Plus, Save, Star, Trash2, X } from "lucide-react";
import { apiPatch, apiPut, messageErreur } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { Adresse, Customer } from "@/lib/types";

type AdresseSaisie = Pick<Adresse, "rue" | "ville" | "gouvernorat" | "code_postal" | "libelle" | "par_defaut">;
const VIDE: AdresseSaisie = { rue: "", ville: "", gouvernorat: "", code_postal: "", libelle: "", par_defaut: false };

/** Profil, préférences et adresses du client connecté (PATCH/PUT /api/customers/me). */
export function ProfileManager({ client, onUpdated }: { client: Customer; onUpdated: (c: Customer) => void }) {
  const { showToast } = useToast();
  const [edition, setEdition] = useState(false);
  const [profil, setProfil] = useState({ prenom: client.prenom, nom: client.nom, telephone: client.telephone ?? "", newsletter: client.preferences?.newsletter ?? false });
  const [adresses, setAdresses] = useState<AdresseSaisie[]>(client.adresses ?? []);
  const [formAdresse, setFormAdresse] = useState<{ index: number | null; valeur: AdresseSaisie } | null>(null);
  const [chargement, setChargement] = useState(false);

  const enregistrerProfil = async (e: FormEvent) => {
    e.preventDefault();
    setChargement(true);
    try {
      const r = await apiPatch<Customer>("/customers/me", {
        prenom: profil.prenom.trim(),
        nom: profil.nom.trim(),
        telephone: profil.telephone.trim() || null,
        newsletter: profil.newsletter
      });
      onUpdated(r.data);
      setEdition(false);
      showToast("Profil mis à jour.", "success");
    } catch (err) {
      showToast(messageErreur(err), "error");
    } finally {
      setChargement(false);
    }
  };

  const enregistrerAdresses = async (liste: AdresseSaisie[]) => {
    setChargement(true);
    try {
      const r = await apiPut<Customer>("/customers/me/addresses", {
        adresses: liste.map((a) => ({ rue: a.rue, ville: a.ville, gouvernorat: a.gouvernorat, code_postal: a.code_postal, libelle: a.libelle || undefined, par_defaut: Boolean(a.par_defaut) }))
      });
      setAdresses(r.data.adresses);
      onUpdated(r.data);
      setFormAdresse(null);
      showToast("Adresses enregistrées.", "success");
    } catch (err) {
      showToast(messageErreur(err), "error");
    } finally {
      setChargement(false);
    }
  };

  const soumettreAdresse = (e: FormEvent) => {
    e.preventDefault();
    if (!formAdresse) return;
    const v = formAdresse.valeur;
    let liste = formAdresse.index === null ? [...adresses, v] : adresses.map((a, i) => (i === formAdresse.index ? v : a));
    if (v.par_defaut) liste = liste.map((a) => ({ ...a, par_defaut: a === v }));
    void enregistrerAdresses(liste);
  };

  return (
    <>
      <div className="surface-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
            <BadgeCheck className="h-4 w-4 text-gold-600" />
            Profil & préférences
          </h2>
          {!edition && (
            <button type="button" onClick={() => setEdition(true)} className="btn-ghost px-2 py-1 text-xs">
              <Pencil className="h-3.5 w-3.5" /> Modifier
            </button>
          )}
        </div>
        {edition ? (
          <form onSubmit={enregistrerProfil} className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input className="input-field" value={profil.prenom} onChange={(e) => setProfil({ ...profil, prenom: e.target.value })} aria-label="Prénom" required minLength={2} />
              <input className="input-field" value={profil.nom} onChange={(e) => setProfil({ ...profil, nom: e.target.value })} aria-label="Nom" required minLength={2} />
            </div>
            <input className="input-field" value={profil.telephone} onChange={(e) => setProfil({ ...profil, telephone: e.target.value })} placeholder="Téléphone" aria-label="Téléphone" />
            <label className="flex items-center gap-2 text-xs text-navy-600">
              <input type="checkbox" checked={profil.newsletter} onChange={(e) => setProfil({ ...profil, newsletter: e.target.checked })} className="h-4 w-4 rounded text-terracotta-500" />
              Recevoir la newsletter
            </label>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary flex-1 py-2 text-xs" disabled={chargement}>
                {chargement ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Enregistrer
              </button>
              <button type="button" className="btn-secondary py-2 text-xs" onClick={() => setEdition(false)}>Annuler</button>
            </div>
          </form>
        ) : (
          <dl className="mt-3 space-y-1.5 text-xs text-navy-500">
            <div className="flex justify-between"><dt>Nom</dt><dd className="font-semibold text-navy-800">{client.prenom} {client.nom}</dd></div>
            <div className="flex justify-between"><dt>Téléphone</dt><dd className="font-semibold text-navy-800">{client.telephone || "—"}</dd></div>
            <div className="flex justify-between"><dt>Newsletter</dt><dd className="font-semibold text-navy-800">{client.preferences?.newsletter ? "activée" : "désactivée"}</dd></div>
          </dl>
        )}
        <Link href="/account/change-password" className="btn-secondary mt-4 w-full py-2 text-xs">
          <KeyRound className="h-3.5 w-3.5" /> Changer mon mot de passe
        </Link>
      </div>

      <div className="surface-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
            <MapPin className="h-4 w-4 text-terracotta-600" />
            Mes adresses
          </h2>
          <button type="button" onClick={() => setFormAdresse({ index: null, valeur: { ...VIDE, par_defaut: adresses.length === 0 } })} className="btn-ghost px-2 py-1 text-xs" disabled={adresses.length >= 10}>
            <Plus className="h-3.5 w-3.5" /> Ajouter
          </button>
        </div>
        {adresses.length === 0 && !formAdresse && <p className="mt-3 text-xs text-navy-400">Aucune adresse enregistrée.</p>}
        <ul className="mt-3 space-y-3">
          {adresses.map((a, i) => (
            <li key={`${a.rue}-${i}`} className="rounded-xl border border-linen/70 bg-sand/40 p-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-navy-800">{a.libelle || `Adresse ${i + 1}`}</span>
                {a.par_defaut && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-700">Par défaut</span>}
                <span className="ml-auto flex gap-1">
                  {!a.par_defaut && (
                    <button type="button" title="Définir par défaut" aria-label="Définir par défaut" className="rounded p-1 text-navy-400 hover:bg-white hover:text-gold-600" onClick={() => void enregistrerAdresses(adresses.map((x, j) => ({ ...x, par_defaut: j === i })))}>
                      <Star className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button type="button" title="Modifier" aria-label="Modifier l'adresse" className="rounded p-1 text-navy-400 hover:bg-white hover:text-navy-800" onClick={() => setFormAdresse({ index: i, valeur: { ...a } })}>
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Supprimer"
                    aria-label="Supprimer l'adresse"
                    className="rounded p-1 text-navy-400 hover:bg-white hover:text-red-600"
                    onClick={() => {
                      if (window.confirm("Supprimer cette adresse ?")) void enregistrerAdresses(adresses.filter((_, j) => j !== i));
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-navy-500">
                {a.rue}
                <br />
                {a.code_postal} {a.ville}, {a.gouvernorat}
              </p>
            </li>
          ))}
        </ul>
        {formAdresse && (
          <form onSubmit={soumettreAdresse} className="mt-3 space-y-2 rounded-xl border border-terracotta-100 bg-terracotta-50/40 p-3">
            <div className="flex items-center justify-between text-xs font-semibold text-navy-700">
              {formAdresse.index === null ? "Nouvelle adresse" : "Modifier l'adresse"}
              <button type="button" onClick={() => setFormAdresse(null)} aria-label="Fermer"><X className="h-3.5 w-3.5" /></button>
            </div>
            {(["libelle", "rue", "ville", "gouvernorat", "code_postal"] as const).map((cle) => (
              <input
                key={cle}
                className="input-field py-2 text-xs"
                placeholder={{ libelle: "Libellé (Domicile, Travail…)", rue: "Rue", ville: "Ville", gouvernorat: "Gouvernorat", code_postal: "Code postal" }[cle]}
                value={formAdresse.valeur[cle] ?? ""}
                onChange={(e) => setFormAdresse({ ...formAdresse, valeur: { ...formAdresse.valeur, [cle]: e.target.value } })}
                required={cle !== "libelle"}
                minLength={cle === "libelle" ? undefined : 2}
              />
            ))}
            <label className="flex items-center gap-2 text-xs text-navy-600">
              <input type="checkbox" checked={Boolean(formAdresse.valeur.par_defaut)} onChange={(e) => setFormAdresse({ ...formAdresse, valeur: { ...formAdresse.valeur, par_defaut: e.target.checked } })} className="h-4 w-4 rounded text-terracotta-500" />
              Adresse par défaut
            </label>
            <button type="submit" className="btn-primary w-full py-2 text-xs" disabled={chargement}>
              {chargement ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Enregistrer l&apos;adresse
            </button>
          </form>
        )}
      </div>
    </>
  );
}
