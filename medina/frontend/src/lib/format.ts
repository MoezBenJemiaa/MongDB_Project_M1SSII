import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Promotion } from "./types";

export function cn(...classes: ClassValue[]): string {
  return twMerge(clsx(classes));
}

export function arrondir(valeur: number, decimales = 3): number {
  const facteur = 10 ** decimales;
  return Math.round(valeur * facteur) / facteur;
}

export function formatDT(valeur: number | null | undefined): string {
  const montant = typeof valeur === "number" && Number.isFinite(valeur) ? valeur : 0;
  return `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: montant % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 3
  }).format(montant)} DT`;
}

export function formatNombre(valeur: number | null | undefined): string {
  return new Intl.NumberFormat("fr-FR").format(valeur ?? 0);
}

export function formatDate(valeur: string | Date | null | undefined): string {
  if (!valeur) return "—";
  const date = valeur instanceof Date ? valeur : new Date(valeur);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(date);
}

export function formatDateCourte(valeur: string | Date | null | undefined): string {
  if (!valeur) return "—";
  const date = valeur instanceof Date ? valeur : new Date(valeur);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(date);
}

export function formatDateHeure(valeur: string | Date | null | undefined): string {
  if (!valeur) return "—";
  const date = valeur instanceof Date ? valeur : new Date(valeur);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

export function promotionActive(promotion?: Promotion | null): boolean {
  if (!promotion) return false;
  const fin = new Date(promotion.date_fin).getTime();
  return Number.isFinite(fin) && fin >= Date.now() && promotion.pourcentage > 0;
}

export function prixFinal(prix: number, promotion?: Promotion | null): number {
  if (!promotionActive(promotion) || !promotion) return arrondir(prix);
  return arrondir(prix * (1 - promotion.pourcentage / 100));
}

export function remiseMontant(prix: number, promotion?: Promotion | null): number {
  return arrondir(prix - prixFinal(prix, promotion));
}

export function initiales(prenom?: string, nom?: string): string {
  return `${prenom?.trim()?.[0] ?? ""}${nom?.trim()?.[0] ?? ""}`.toUpperCase() || "M";
}

export function humaniserCle(cle: string): string {
  const exceptions: Record<string, string> = {
    poids_g: "Poids (g)",
    conservation_jours: "Conservation (jours)",
    autonomie_h: "Autonomie (heures)",
    garantie_mois: "Garantie (mois)",
    taille_ecran: "Taille d’écran",
    capacite_l: "Capacité (L)",
    matiere: "Matière",
    origine: "Origine",
    marque: "Marque",
    couleur: "Couleur",
    dimensions: "Dimensions",
    bio: "Bio",
    fait_main: "Fait main",
    lavable: "Lavable",
    energie: "Énergie",
    connectivite: "Connectivité"
  };
  if (exceptions[cle]) return exceptions[cle];
  const texte = cle.replace(/_/g, " ").trim();
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

export function formatCaracteristique(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return "—";
  if (typeof valeur === "boolean") return valeur ? "Oui" : "Non";
  if (Array.isArray(valeur)) return valeur.map(formatCaracteristique).join(", ");
  if (typeof valeur === "object") return JSON.stringify(valeur);
  return String(valeur);
}

export function statutLabel(statut?: string): string {
  const labels: Record<string, string> = {
    en_attente: "En attente",
    payee: "Payée",
    expediee: "Expédiée",
    livree: "Livrée",
    annulee: "Annulée",
    retournee: "Retournée"
  };
  return statut ? labels[statut] ?? statut.replace(/_/g, " ") : "—";
}

export function statutClasses(statut?: string): string {
  const classes: Record<string, string> = {
    en_attente: "bg-amber-100 text-amber-800 border-amber-200",
    payee: "bg-sky-100 text-sky-800 border-sky-200",
    expediee: "bg-indigo-100 text-indigo-800 border-indigo-200",
    livree: "bg-emerald-100 text-emerald-800 border-emerald-200",
    annulee: "bg-rose-100 text-rose-800 border-rose-200",
    retournee: "bg-slate-200 text-slate-700 border-slate-300"
  };
  return classes[statut ?? ""] ?? "bg-sand text-navy-700 border-linen";
}

export function paiementLabel(mode?: string): string {
  const labels: Record<string, string> = {
    carte_bancaire: "Carte bancaire",
    paiement_a_la_livraison: "Paiement à la livraison",
    virement: "Virement",
    "e-dinar": "e-Dinar"
  };
  return mode ? labels[mode] ?? mode : "—";
}

export function niveauFidelite(niveau?: string): { label: string; classes: string } {
  const niveaux: Record<string, { label: string; classes: string }> = {
    bronze: { label: "Bronze", classes: "bg-amber-100 text-amber-800" },
    argent: { label: "Argent", classes: "bg-slate-200 text-slate-700" },
    or: { label: "Or", classes: "bg-gold-100 text-gold-800" }
  };
  return niveaux[(niveau ?? "").toLowerCase()] ?? { label: "Membre", classes: "bg-sand text-navy-700" };
}

export function nomComplet(prenom?: string, nom?: string): string {
  return [prenom, nom].filter(Boolean).join(" ") || "Client MEDINA";
}

export function pourcentage(nombre: number, total: number): number {
  if (!total) return 0;
  return Math.round((nombre / total) * 1000) / 10;
}

export function tronquer(texte: string, longueur = 80): string {
  if (texte.length <= longueur) return texte;
  return `${texte.slice(0, longueur).trimEnd()}…`;
}

export function telechargerCsv(nomFichier: string, lignes: Array<Array<string | number>>): void {
  const contenu = lignes
    .map((ligne) =>
      ligne
        .map((cellule) => {
          const texte = String(cellule ?? "");
          return `"${texte.replace(/"/g, '""')}"`;
        })
        .join(";")
    )
    .join("\r\n");
  const blob = new Blob([`\uFEFF${contenu}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  document.body.removeChild(lien);
  URL.revokeObjectURL(url);
}
