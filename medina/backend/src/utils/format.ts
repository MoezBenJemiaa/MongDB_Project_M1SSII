/** Arrondi monétaire à 3 décimales (précision du jeu de données tunisien). */
export const arrondirMontant = (valeur: number): number =>
  Math.round((valeur + Number.EPSILON) * 1000) / 1000;

export const prixEffectif = (prix: number, pourcentage?: number): number => {
  if (!pourcentage || pourcentage <= 0) return prix;
  return arrondirMontant(prix * (1 - Math.min(pourcentage, 100) / 100));
};

export const dateDebutMois = (annee: number, mois: number): Date =>
  new Date(Date.UTC(annee, mois - 1, 1, 0, 0, 0, 0));

export const dateFinMoisExclue = (annee: number, mois: number): Date =>
  new Date(Date.UTC(annee, mois, 1, 0, 0, 0, 0));
