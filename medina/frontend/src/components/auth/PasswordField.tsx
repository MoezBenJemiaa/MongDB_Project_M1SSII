"use client";

import { Eye, EyeOff, Lock } from "lucide-react";
import { useState } from "react";

export function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  erreur,
  aide
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  erreur?: string | null;
  aide?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="label-field">
        {label}
      </label>
      <div className="relative">
        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          className="input-field pl-10 pr-11"
          aria-invalid={Boolean(erreur)}
          aria-describedby={erreur ? `${id}-erreur` : aide ? `${id}-aide` : undefined}
          required
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-navy-500 transition hover:bg-sand"
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {erreur ? (
        <p id={`${id}-erreur`} className="mt-1.5 text-xs font-medium text-red-600">
          {erreur}
        </p>
      ) : aide ? (
        <p id={`${id}-aide`} className="mt-1.5 text-xs text-navy-400">
          {aide}
        </p>
      ) : null}
    </div>
  );
}

/** Indicateur de robustesse simple (longueur, lettres, chiffres, symboles). */
export function ForcePassword({ valeur }: { valeur: string }) {
  const score =
    (valeur.length >= 8 ? 1 : 0) +
    (valeur.length >= 12 ? 1 : 0) +
    (/[A-Za-z]/.test(valeur) && /\d/.test(valeur) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(valeur) ? 1 : 0);
  const libelles = ["Trop court", "Faible", "Correct", "Solide", "Excellent"];
  const couleurs = ["bg-red-400", "bg-orange-400", "bg-gold-400", "bg-emerald-500", "bg-emerald-600"];
  if (!valeur) return null;
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < score ? couleurs[score] : "bg-linen"}`} />
        ))}
      </div>
      <p className="mt-1 text-[11px] font-medium text-navy-500">Robustesse : {libelles[score]}</p>
    </div>
  );
}
