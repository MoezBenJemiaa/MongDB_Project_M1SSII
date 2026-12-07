"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { AlertCircle, Loader2, LogIn, Mail } from "lucide-react";
import { destinationParRole, useAuth } from "@/context/CustomerContext";
import { messageErreur } from "@/lib/api";
import { PasswordField } from "./PasswordField";

/** N'accepte qu'un chemin interne (évite les redirections ouvertes). */
const cheminInterne = (valeur: string | null) =>
  valeur && valeur.startsWith("/") && !valeur.startsWith("//") && !valeur.startsWith("/login") ? valeur : null;

export function LoginForm({ compact = false, onSuccess }: { compact?: boolean; onSuccess?: () => void }) {
  const { login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurEmail, setErreurEmail] = useState<string | null>(null);

  const soumettre = async (event: FormEvent) => {
    event.preventDefault();
    setErreur(null);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setErreurEmail("Saisissez une adresse e-mail valide.");
      return;
    }
    setErreurEmail(null);
    setChargement(true);
    try {
      const user = await login(email, password, remember);
      if (onSuccess && !user.mustChangePassword) {
        onSuccess();
        return;
      }
      const suivant = cheminInterne(params.get("next"));
      router.push(user.mustChangePassword ? "/account/change-password" : suivant ?? destinationParRole(user));
      router.refresh();
    } catch (e) {
      setErreur(messageErreur(e, "Connexion impossible."));
    } finally {
      setChargement(false);
    }
  };

  return (
    <form onSubmit={soumettre} className="space-y-4" noValidate>
      {erreur && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {erreur}
        </div>
      )}
      <div>
        <label htmlFor="login-email" className="label-field">
          Adresse e-mail
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="vous@exemple.tn"
            className="input-field pl-10"
            aria-invalid={Boolean(erreurEmail)}
            required
          />
        </div>
        {erreurEmail && <p className="mt-1.5 text-xs font-medium text-red-600">{erreurEmail}</p>}
      </div>
      <PasswordField id="login-password" label="Mot de passe" value={password} onChange={setPassword} autoComplete="current-password" />
      <div className="flex items-center justify-between gap-3 text-sm">
        <label className="flex cursor-pointer items-center gap-2 text-navy-600">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-navy-300 text-terracotta-500 focus:ring-terracotta-300"
          />
          Se souvenir de moi
        </label>
        {!compact && <span className="text-xs text-navy-400">Session sécurisée (cookie HTTP-only)</span>}
      </div>
      <button type="submit" className="btn-primary w-full py-3" disabled={chargement || !password}>
        {chargement ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
        {chargement ? "Connexion…" : "Se connecter"}
      </button>
      <p className="text-center text-sm text-navy-500">
        Pas encore de compte ?{" "}
        <Link href="/register" className="font-semibold text-terracotta-600 hover:underline">
          Créer un compte client
        </Link>
      </p>
    </form>
  );
}
