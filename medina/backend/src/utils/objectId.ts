import { ObjectId } from "mongodb";
import { ApiError } from "./ApiError";

/** Convertit un identifiant hexadécimal en ObjectId, sinon 400. */
export const toObjectId = (valeur: string, champ = "identifiant"): ObjectId => {
  if (!ObjectId.isValid(valeur)) {
    throw ApiError.badRequest(`${champ} invalide`);
  }
  return new ObjectId(valeur);
};

/** Convertit sans jeter (utile pour les références historiques mixtes). */
export const tryObjectId = (valeur: unknown): ObjectId | null => {
  if (valeur instanceof ObjectId) return valeur;
  if (typeof valeur === "string" && ObjectId.isValid(valeur)) return new ObjectId(valeur);
  return null;
};

/** Normalise un ObjectId (ou une chaîne) en chaîne hexadécimale. */
export const idToString = (valeur: unknown): string => {
  if (valeur instanceof ObjectId) return valeur.toHexString();
  return String(valeur ?? "");
};
