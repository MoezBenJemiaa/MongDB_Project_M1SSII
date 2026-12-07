import { RequestHandler } from "express";
import { env } from "../config/env";
import { ApiError } from "../utils/ApiError";

const METHODES_SURES = new Set(["GET", "HEAD", "OPTIONS"]);
export const ENTETE_CSRF = "x-medina-csrf";

/**
 * Protection CSRF (défense en profondeur, en plus du cookie SameSite=Lax) :
 *  1. toute requête modifiante doit porter l'en-tête personnalisé X-Medina-CSRF.
 *     Un site tiers ne peut pas l'ajouter sans pré-requête CORS, refusée
 *     pour les origines non autorisées ;
 *  2. si le navigateur envoie un en-tête Origin, il doit appartenir à CORS_ORIGIN.
 */
export const protectionCsrf: RequestHandler = (req, _res, next) => {
  if (METHODES_SURES.has(req.method)) return next();

  const origine = req.headers.origin;
  if (origine && !env.corsOrigins.includes(origine)) {
    return next(ApiError.forbidden("Origine de la requête non autorisée."));
  }
  if (req.headers[ENTETE_CSRF] !== "1") {
    return next(ApiError.forbidden("En-tête anti-CSRF manquant."));
  }
  next();
};
