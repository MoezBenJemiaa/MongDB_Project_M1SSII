import { NextFunction, Request, RequestHandler, Response } from "express";
import { ZodError, ZodTypeAny } from "zod";
import { ApiError } from "../utils/ApiError";

type SchemaZod = ZodTypeAny;

/**
 * Valide une partie de la requête avec Zod puis remplace la valeur
 * par la version typée/coercée. Empêche notamment l'injection d'opérateurs
 * MongoDB inattendus dans les filtres.
 */
export const validate =
  (schema: SchemaZod, partie: "body" | "query" | "params" = "body"): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      const resultat = schema.parse(req[partie]);
      // req.query et req.params sont mutables dans Express 4.
      (req as unknown as Record<string, unknown>)[partie] = resultat;
      next();
    } catch (erreur) {
      if (erreur instanceof ZodError) {
        next(
          ApiError.badRequest("Données invalides", {
            champs: erreur.issues.map((issue) => ({
              chemin: issue.path.join("."),
              message: issue.message
            }))
          })
        );
        return;
      }
      next(erreur);
    }
  };
