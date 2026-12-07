/** Échappe une chaîne pour l'utiliser dans une RegExp MongoDB sans injection. */
export const echapperRegex = (valeur: string): string =>
  valeur.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Construit une RegExp « exacte, insensible à la casse » encadrée. */
export const regexExacteInsensible = (valeur: string): RegExp =>
  new RegExp(`^${echapperRegex(valeur)}$`, "i");
