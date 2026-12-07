"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { AlertCircle, Loader2, UserPlus } from "lucide-react";
import { useAuth } from "@/context/CustomerContext";
import { messageErreur } from "@/lib/api";
import { ForcePassword, PasswordField } from "./PasswordField";

const GOUVERNORATS = [
  "Ariana", "Béja", "Ben Arous", "Bizerte", "Gabès", "Gafsa", "Jendouba", "Kairouan", "Kasserine", "Kébili",
  "Le Kef", "Mahdia", "La Manouba", "Médenine", "Monastir", "Nabeul", "Sfax", "Sidi Bouzid", "Siliana",
  "Sousse", "Tataouine", "Tozeur", "Tunis", "Zaghouan"
];

export function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();
  const [f, setF] = useState({
    prenom: "", nom: "", email: "", telephone: "", date_naissance: "", password: "", confirmation: "",
    rue: "", ville: "", gouvernorat: "Tunis", code_postal: "", newsletter: false, cgu: false
  });
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);
  const maj = (cle: keyof typeof f) => (v: string | boolean) => setF((x) => ({ ...x, [cle]: v }));

  const valider = () => {
    const e: Record<string, string> = {};
    if (f.prenom.trim().length < 2) e.prenom = "Prénom requis (2 caractères min.)";
    if (f.nom.trim().length < 2) e.nom = "Nom requis (2 caractères min.)";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) e.email = "Adresse e-mail invalide";
    if (f.telephone && !/^\+?[0-9 ]{8,20}$/.test(f.telephone)) e.telephone = "Numéro invalide";
    if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) {
      e.password = "8 caractères minimum, avec au moins une lettre et un chiffre";
    }
    if (f.password !== f.confirmation) e.confirmation = "Les mots de passe ne correspondent pas";
    const adresseCommencee = f.rue || f.ville || f.code_postal;
    if (adresseCommencee && (!f.rue || !f.ville || !f.code_postal)) e.rue = "Complétez l'adresse (rue, ville, code postal) ou laissez-la vide";
    if (!f.cgu) e.cgu = "Vous devez accepter les conditions d'utilisation";
    setErreurs(e);
    return Object.keys(e).length === 0;
  };

  const soumettre = async (event: FormEvent) => {
    event.preventDefault();
    setErreur(null);
    if (!valider()) return;
    setChargement(true);
    try {
      await register({
        prenom: f.prenom.trim(),
        nom: f.nom.trim(),
        email: f.email.trim(),
        password: f.password,
        telephone: f.telephone.trim() || undefined,
        date_naissance: f.date_naissance || undefined,
        newsletter: f.newsletter,
        adresse: f.rue ? { rue: f.rue.trim(), ville: f.ville.trim(), gouvernorat: f.gouvernorat, code_postal: f.code_postal.trim() } : undefined
      });
      router.push("/account");
      router.refresh();
    } catch (e) {
      setErreur(messageErreur(e, "Inscription impossible."));
    } finally {
      setChargement(false);
    }
  };

  const champ = (cle: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`reg-${cle}`} className="label-field">{label}</label>
      <input
        id={`reg-${cle}`}
        value={f[cle] as string}
        onChange={(e) => maj(cle)(e.target.value)}
        className="input-field"
        aria-invalid={Boolean(erreurs[cle])}
        {...props}
      />
      {erreurs[cle] && <p className="mt-1.5 text-xs font-medium text-red-600">{erreurs[cle]}</p>}
    </div>
  );

  return (
    <form onSubmit={soumettre} className="space-y-5" noValidate>
      {erreur && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {erreur}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {champ("prenom", "Prénom", { autoComplete: "given-name", required: true })}
        {champ("nom", "Nom", { autoComplete: "family-name", required: true })}
      </div>
      {champ("email", "Adresse e-mail", { type: "email", autoComplete: "email", required: true })}
      <div className="grid gap-4 sm:grid-cols-2">
        {champ("telephone", "Téléphone (facultatif)", { type: "tel", autoComplete: "tel", placeholder: "+216 …" })}
        {champ("date_naissance", "Date de naissance (facultatif)", { type: "date", max: new Date().toISOString().slice(0, 10) })}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <PasswordField id="reg-password" label="Mot de passe" value={f.password} onChange={maj("password")} autoComplete="new-password" erreur={erreurs.password} />
          <ForcePassword valeur={f.password} />
        </div>
        <PasswordField id="reg-confirmation" label="Confirmation" value={f.confirmation} onChange={maj("confirmation")} autoComplete="new-password" erreur={erreurs.confirmation} />
      </div>

      <fieldset className="surface-muted space-y-4 p-4">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-navy-500">Adresse de livraison (facultatif)</legend>
        {champ("rue", "Rue", { autoComplete: "street-address" })}
        <div className="grid gap-4 sm:grid-cols-3">
          {champ("ville", "Ville", { autoComplete: "address-level2" })}
          <div>
            <label htmlFor="reg-gouvernorat" className="label-field">Gouvernorat</label>
            <select id="reg-gouvernorat" value={f.gouvernorat} onChange={(e) => maj("gouvernorat")(e.target.value)} className="select-field">
              {GOUVERNORATS.map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
          {champ("code_postal", "Code postal", { inputMode: "numeric", autoComplete: "postal-code" })}
        </div>
      </fieldset>

      <div className="space-y-2 text-sm text-navy-600">
        <label className="flex cursor-pointer items-start gap-2">
          <input type="checkbox" checked={f.newsletter} onChange={(e) => maj("newsletter")(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-navy-300 text-terracotta-500" />
          Recevoir la newsletter MEDINA (nouveautés et promotions)
        </label>
        <label className="flex cursor-pointer items-start gap-2">
          <input type="checkbox" checked={f.cgu} onChange={(e) => maj("cgu")(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-navy-300 text-terracotta-500" />
          J&apos;accepte les conditions d&apos;utilisation et la politique de confidentialité de MEDINA
        </label>
        {erreurs.cgu && <p className="text-xs font-medium text-red-600">{erreurs.cgu}</p>}
      </div>

      <button type="submit" className="btn-primary w-full py-3" disabled={chargement}>
        {chargement ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
        {chargement ? "Création du compte…" : "Créer mon compte"}
      </button>
    </form>
  );
}
