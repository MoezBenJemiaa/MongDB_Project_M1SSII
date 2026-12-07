"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, Loader2, ShieldAlert } from "lucide-react";
import { destinationParRole, useAuth } from "@/context/CustomerContext";
import { apiPost, messageErreur } from "@/lib/api";
import { AuthUser } from "@/lib/types";
import { useToast } from "@/context/ToastContext";
import { ForcePassword, PasswordField } from "./PasswordField";

export function ChangePasswordForm() {
  const { user, setUser, hydrated } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const [actuel, setActuel] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);

  const soumettre = async (event: FormEvent) => {
    event.preventDefault();
    setErreur(null);
    if (nouveau.length < 8 || !/[A-Za-z]/.test(nouveau) || !/\d/.test(nouveau)) {
      setErreur("Le nouveau mot de passe doit contenir au moins 8 caractères, dont une lettre et un chiffre.");
      return;
    }
    if (nouveau !== confirmation) {
      setErreur("La confirmation ne correspond pas au nouveau mot de passe.");
      return;
    }
    if (nouveau === actuel) {
      setErreur("Le nouveau mot de passe doit être différent de l'actuel.");
      return;
    }
    setChargement(true);
    try {
      const r = await apiPost<AuthUser>("/auth/change-password", { currentPassword: actuel, newPassword: nouveau });
      setUser(r.data);
      showToast("Mot de passe modifié. Vos autres sessions ont été fermées.", "success");
      router.push(destinationParRole(r.data));
      router.refresh();
    } catch (e) {
      setErreur(messageErreur(e, "Modification impossible."));
    } finally {
      setChargement(false);
    }
  };

  return (
    <form onSubmit={soumettre} className="space-y-4" noValidate>
      {hydrated && user?.mustChangePassword && (
        <div className="flex items-start gap-3 rounded-xl border border-gold-200 bg-gold-50 px-4 py-3 text-sm text-gold-900">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" />
          <p>
            Pour sécuriser votre compte, choisissez un mot de passe personnel avant d&apos;accéder à votre espace.
            Le mot de passe initial ne sera plus accepté ensuite.
          </p>
        </div>
      )}
      {erreur && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {erreur}
        </div>
      )}
      <PasswordField id="cp-actuel" label="Mot de passe actuel" value={actuel} onChange={setActuel} autoComplete="current-password" />
      <div>
        <PasswordField id="cp-nouveau" label="Nouveau mot de passe" value={nouveau} onChange={setNouveau} autoComplete="new-password" aide="8 caractères minimum, avec au moins une lettre et un chiffre." />
        <ForcePassword valeur={nouveau} />
      </div>
      <PasswordField id="cp-confirmation" label="Confirmer le nouveau mot de passe" value={confirmation} onChange={setConfirmation} autoComplete="new-password" />
      {confirmation && confirmation === nouveau && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Les mots de passe correspondent</p>
      )}
      <button type="submit" className="btn-primary w-full py-3" disabled={chargement || !actuel || !nouveau}>
        {chargement ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
        {chargement ? "Enregistrement…" : "Changer mon mot de passe"}
      </button>
    </form>
  );
}
