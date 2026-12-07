import { CookieOptions, Request, Response } from "express";
import { env } from "../config/env";
import { AuthService } from "../services/AuthService";
import { ApiError } from "../utils/ApiError";

const optionsCookie = (expireLe?: Date): CookieOptions => ({
  httpOnly: true, // inaccessible au JavaScript du navigateur
  secure: env.cookieSecure, // HTTPS obligatoire en production
  sameSite: "lax",
  path: "/",
  ...(expireLe ? { expires: expireLe } : {})
});

export class AuthController {
  private readonly service = new AuthService();

  connexion = async (req: Request, res: Response) => {
    const { email, password, remember } = req.body as { email: string; password: string; remember: boolean };
    const resultat = await this.service.connexion(email, password, remember, req.headers["user-agent"]);
    // Cookie de session de navigateur si « se souvenir de moi » n'est pas coché.
    res.cookie(env.SESSION_COOKIE_NAME, resultat.jeton, optionsCookie(resultat.persistant ? resultat.expireLe : undefined));
    res.status(200).json({ success: true, message: "Connexion réussie.", data: resultat.utilisateur });
  };

  deconnexion = async (req: Request, res: Response) => {
    if (req.auth) await this.service.deconnexion(req.auth.sessionId);
    res.clearCookie(env.SESSION_COOKIE_NAME, optionsCookie());
    res.status(200).json({ success: true, message: "Déconnexion effectuée." });
  };

  moi = async (req: Request, res: Response) => {
    if (!req.auth) throw ApiError.unauthorized("Non connecté.");
    res.status(200).json({ success: true, data: await this.service.profil(req.auth.compte) });
  };

  inscription = async (req: Request, res: Response) => {
    const cree = await this.service.inscription(req.body);
    // Connexion automatique après inscription.
    const resultat = await this.service.connexion(cree.email, req.body.password, false, req.headers["user-agent"]);
    res.cookie(env.SESSION_COOKIE_NAME, resultat.jeton, optionsCookie());
    res.status(201).json({ success: true, message: "Compte créé avec succès.", data: resultat.utilisateur });
  };

  changerMotDePasse = async (req: Request, res: Response) => {
    if (!req.auth) throw ApiError.unauthorized("Non connecté.");
    const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };
    const profil = await this.service.changerMotDePasse(
      req.auth.compte._id,
      req.auth.sessionId,
      currentPassword,
      newPassword
    );
    res.status(200).json({ success: true, message: "Mot de passe modifié.", data: profil });
  };
}
