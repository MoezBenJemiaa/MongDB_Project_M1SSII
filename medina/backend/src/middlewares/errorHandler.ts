import { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/ApiError";
import { env } from "../config/env";

/** 404 centralisé pour toute route inconnue. */
export const notFound = (req: Request, _res: Response, next: NextFunction) => {
  next(ApiError.notFound(`Route introuvable : ${req.method} ${req.originalUrl}`));
};

/** Middleware d'erreur final : réponse JSON homogène, aucun détail sensible en production. */
export const errorHandler = (
  erreur: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (erreur instanceof ApiError) {
    res.status(erreur.statusCode).json({
      success: false,
      message: erreur.message,
      ...(erreur.details ? { details: erreur.details } : {})
    });
    return;
  }

  // Erreurs MongoDB connues
  const codeMongo = (erreur as { code?: number })?.code;
  if (codeMongo === 11000) {
    res.status(409).json({
      success: false,
      message: "Un document avec ces informations existe déjà (doublon)."
    });
    return;
  }

  if ((erreur as Error)?.name === "BSONError") {
    res.status(400).json({ success: false, message: "Identifiant BSON invalide." });
    return;
  }

  // eslint-disable-next-line no-console
  console.error("💥 Erreur non gérée :", erreur);

  res.status(500).json({
    success: false,
    message: "Erreur interne du serveur.",
    ...(env.isProduction ? {} : { debug: (erreur as Error)?.message })
  });
};
