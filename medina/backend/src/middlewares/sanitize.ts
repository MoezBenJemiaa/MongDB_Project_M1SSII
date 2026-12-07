import { NextFunction, Request, Response } from "express";

/**
 * Nettoyage anti-injection NoSQL.
 * Supprime récursivement les clés commençant par « $ » ou contenant un point
 * (opérateurs MongoDB) des body/query/params contrôlés par l'utilisateur.
 * Les valeurs restent des chaînes : les repositories ne reçoivent jamais
 * un objet d'opérateur arbitraire.
 */
const nettoyer = (valeur: unknown): unknown => {
  if (Array.isArray(valeur)) return valeur.map(nettoyer);
  if (valeur && typeof valeur === "object") {
    const sortie: Record<string, unknown> = {};
    for (const [cle, val] of Object.entries(valeur as Record<string, unknown>)) {
      if (cle.startsWith("$") || cle.includes(".")) continue;
      sortie[cle] = nettoyer(val);
    }
    return sortie;
  }
  return valeur;
};

export const sanitizeRequest = (req: Request, _res: Response, next: NextFunction) => {
  if (req.body && typeof req.body === "object") req.body = nettoyer(req.body);
  if (req.query && typeof req.query === "object") req.query = nettoyer(req.query) as Request["query"];
  if (req.params && typeof req.params === "object") req.params = nettoyer(req.params) as Request["params"];
  next();
};
