import { NextFunction, Request, RequestHandler, Response } from "express";
import { env } from "../config/env";
import { AuthService } from "../services/AuthService";
import { Role } from "../types/models";
import { ApiError } from "../utils/ApiError";

const authService = new AuthService();

/**
 * Lit le cookie de session (HTTP-only) et attache `req.auth` si la session
 * est valide. N'échoue jamais : les routes publiques restent accessibles.
 */
export const authentifier: RequestHandler = async (req, _res, next) => {
  try {
    const jeton = (req.cookies as Record<string, string> | undefined)?.[env.SESSION_COOKIE_NAME];
    if (jeton) {
      const session = await authService.sessionDepuisJeton(jeton);
      if (session) req.auth = session;
    }
    next();
  } catch (erreur) {
    next(erreur);
  }
};

/**
 * Exige une session valide et, si fourni, l'un des rôles autorisés.
 * Le rôle provient du compte en base, jamais d'une donnée envoyée par le client.
 * Un compte qui doit changer son mot de passe initial n'accède qu'aux routes
 * marquées `autoriserMotDePasseInitial`.
 */
export const exiger =
  (roles: Role[] = [], options: { autoriserMotDePasseInitial?: boolean } = {}): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(ApiError.unauthorized("Authentification requise."));
    const { compte } = req.auth;
    if (compte.mustChangePassword && !options.autoriserMotDePasseInitial) {
      return next(
        ApiError.forbidden("Vous devez changer votre mot de passe initial avant de continuer.", {
          code: "PASSWORD_CHANGE_REQUIRED"
        })
      );
    }
    if (roles.length > 0 && !roles.includes(compte.role)) {
      return next(ApiError.forbidden("Vous n'avez pas les droits nécessaires pour cette action."));
    }
    next();
  };

export const exigerClient = exiger(["client"]);
export const exigerVendeur = exiger(["vendeur"]);
export const exigerAdmin = exiger(["admin"]);

/** Le client connecté ne peut accéder qu'à ses propres données ; l'admin à toutes. */
export const proprietaireOuAdmin =
  (param: string): RequestHandler =>
  (req, _res, next) => {
    const compte = req.auth?.compte;
    if (!compte) return next(ApiError.unauthorized("Authentification requise."));
    if (compte.role === "admin") return next();
    if (compte.role === "client" && compte.ref_id === req.params[param]) return next();
    return next(ApiError.forbidden("Accès limité à votre propre compte."));
  };
