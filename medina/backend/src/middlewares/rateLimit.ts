import rateLimit from "express-rate-limit";
import { env } from "../config/env";

/** Limitation globale : protège l'API contre les abus et le scraping massif. */
export const apiLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.isTest ? 100_000 : env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Trop de requêtes. Veuillez réessayer dans quelques minutes."
  }
});

/** Limitation plus stricte pour les écritures (commandes, avis). */
export const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.isTest ? 10_000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Trop d'écritures en peu de temps. Patientez une minute."
  }
});

/** Limitation des tentatives de connexion / inscription (anti force brute). */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 10_000 : env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: "Trop de tentatives de connexion. Réessayez dans 15 minutes."
  }
});
