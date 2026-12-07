"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/format";

/** En-tête de page d'administration. */
export function AdminHeader({ titre, description, actions }: { titre: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-semibold text-navy-900 sm:text-4xl">{titre}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-navy-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Champ de recherche avec temporisation (300 ms) pour limiter les appels API. */
export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [local, setLocal] = useState(value);
  useEffect(() => setLocal(value), [value]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (local !== value) onChange(local);
    }, 300);
    return () => clearTimeout(t);
  }, [local, value, onChange]);
  return (
    <div className="relative min-w-[220px] flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
      <input value={local} onChange={(e) => setLocal(e.target.value)} placeholder={placeholder} className="input-field py-2 pl-9" aria-label={placeholder} />
    </div>
  );
}

export function FilterSelect({
  value,
  onChange,
  options,
  libelle
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
  libelle: string;
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="select-field w-auto min-w-[150px] py-2" aria-label={libelle}>
      <option value="">{libelle}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Toolbar({ children }: { children: React.ReactNode }) {
  return <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-linen bg-white/80 p-3">{children}</div>;
}

/** Tableau simple et responsive (défilement horizontal sur mobile). */
export function Table({ entetes, children, vide }: { entetes: React.ReactNode[]; children: React.ReactNode; vide?: boolean }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-linen bg-white">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-sand/60 text-[11px] uppercase tracking-wider text-navy-500">
          <tr>
            {entetes.map((e, i) => (
              <th key={i} className="whitespace-nowrap px-4 py-3 font-semibold">
                {e}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-linen/70">{children}</tbody>
      </table>
      {vide && <p className="p-8 text-center text-sm text-navy-400">Aucun résultat.</p>}
    </div>
  );
}

export function Badge({ children, ton = "neutre" }: { children: React.ReactNode; ton?: "neutre" | "succes" | "alerte" | "danger" | "or" | "info" }) {
  const tons = {
    neutre: "bg-sand text-navy-600 border-linen",
    succes: "bg-emerald-50 text-emerald-700 border-emerald-200",
    alerte: "bg-amber-50 text-amber-700 border-amber-200",
    danger: "bg-red-50 text-red-700 border-red-200",
    or: "bg-gold-50 text-gold-800 border-gold-200",
    info: "bg-navy-50 text-navy-700 border-navy-100"
  };
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold", tons[ton])}>{children}</span>;
}

/** Panneau latéral (détail / édition). Fermeture : Échap, clic sur le fond, bouton. */
export function Drawer({ ouvert, onClose, titre, children, large = false }: { ouvert: boolean; onClose: () => void; titre: string; children: React.ReactNode; large?: boolean }) {
  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", touche);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", touche);
      document.body.style.overflow = "";
    };
  }, [ouvert, onClose]);
  if (!ouvert) return null;
  return (
    <div className="fixed inset-0 z-[80] flex justify-end" role="dialog" aria-modal="true" aria-label={titre}>
      <button type="button" className="absolute inset-0 bg-navy-950/40 backdrop-blur-[2px]" onClick={onClose} aria-label="Fermer le panneau" />
      <div className={cn("relative flex h-full w-full flex-col bg-ivory shadow-2xl animate-fade-up", large ? "max-w-3xl" : "max-w-xl")}>
        <div className="flex items-center justify-between border-b border-linen bg-white px-5 py-4">
          <h2 className="font-display text-2xl font-semibold text-navy-900">{titre}</h2>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-sand" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

/** Boîte de confirmation pour les actions sensibles ou irréversibles. */
export function ConfirmDialog({
  ouvert,
  titre,
  message,
  libelleConfirmer = "Confirmer",
  danger = false,
  enCours = false,
  onConfirm,
  onCancel,
  children
}: {
  ouvert: boolean;
  titre: string;
  message: React.ReactNode;
  libelleConfirmer?: string;
  danger?: boolean;
  enCours?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ouvert) bouton.current?.focus();
  }, [ouvert]);
  if (!ouvert) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-label={titre}>
      <button type="button" className="absolute inset-0 bg-navy-950/50" onClick={onCancel} aria-label="Annuler" />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-fade-up">
        <div className="flex items-start gap-3">
          <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", danger ? "bg-red-50 text-red-600" : "bg-gold-50 text-gold-700")}>
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-xl font-semibold text-navy-900">{titre}</h3>
            <div className="mt-1 text-sm text-navy-600">{message}</div>
          </div>
        </div>
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={enCours}>
            Annuler
          </button>
          <button ref={bouton} type="button" className={danger ? "btn bg-red-600 text-white hover:bg-red-700" : "btn-primary"} onClick={onConfirm} disabled={enCours}>
            {enCours && <Loader2 className="h-4 w-4 animate-spin" />}
            {libelleConfirmer}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Carte d'indicateur (KPI). */
export function StatCard({ libelle, valeur, icone, detail, ton = "navy" }: { libelle: string; valeur: React.ReactNode; icone?: React.ReactNode; detail?: React.ReactNode; ton?: "navy" | "terracotta" | "gold" | "emerald" | "red" }) {
  const tons = {
    navy: "bg-navy-50 text-navy-700",
    terracotta: "bg-terracotta-50 text-terracotta-600",
    gold: "bg-gold-50 text-gold-700",
    emerald: "bg-emerald-50 text-emerald-700",
    red: "bg-red-50 text-red-600"
  };
  return (
    <div className="surface-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-navy-500">{libelle}</p>
        {icone && <span className={cn("flex h-8 w-8 items-center justify-center rounded-xl", tons[ton])}>{icone}</span>}
      </div>
      <p className="mt-2 font-display text-2xl font-semibold text-navy-900">{valeur}</p>
      {detail && <p className="mt-0.5 text-[11px] text-navy-400">{detail}</p>}
    </div>
  );
}

export function Champ({ label, children, aide }: { label: string; children: React.ReactNode; aide?: string }) {
  return (
    <label className="block">
      <span className="label-field">{label}</span>
      {children}
      {aide && <span className="mt-1 block text-[11px] text-navy-400">{aide}</span>}
    </label>
  );
}

/** Affichage unique d'un mot de passe temporaire (réinitialisation / création). */
export function TemporaryPasswordNotice({ email, motDePasse, onClose }: { email: string; motDePasse: string; onClose: () => void }) {
  const [copie, setCopie] = useState(false);
  return (
    <div className="rounded-2xl border border-gold-200 bg-gold-50 p-4 text-sm text-gold-900">
      <p className="font-semibold">Mot de passe temporaire pour {email}</p>
      <p className="mt-1 text-xs">Transmettez-le par un canal sûr. Il ne sera plus jamais affiché ; l&apos;utilisateur devra le changer à sa connexion.</p>
      <div className="mt-3 flex items-center gap-2">
        <code className="flex-1 rounded-lg bg-white px-3 py-2 font-mono text-sm">{motDePasse}</code>
        <button
          type="button"
          className="btn-secondary py-2 text-xs"
          onClick={() => {
            void navigator.clipboard?.writeText(motDePasse);
            setCopie(true);
          }}
        >
          {copie ? "Copié" : "Copier"}
        </button>
        <button type="button" className="btn-dark py-2 text-xs" onClick={onClose}>
          J&apos;ai noté
        </button>
      </div>
    </div>
  );
}
