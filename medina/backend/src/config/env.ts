import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

/**
 * Configuration centralisée, validée au démarrage.
 * Aucun identifiant de base n'est écrit en dur dans le code métier :
 * la chaîne de connexion provient de MONGODB_URI (.env).
 */
const schemaEnv = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z
    .string()
    .min(1)
    .default("mongodb://localhost:27017/medina"),
  MONGODB_DB: z.string().min(1).default("medina"),
  CORS_ORIGIN: z
    .string()
    .default("http://localhost:3000,http://127.0.0.1:3000"),
  SHIPPING_FEE_DT: z.coerce.number().min(0).default(8),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(1500),

  // --- Authentification ---
  // Durée d'une session standard / « se souvenir de moi ».
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(12),
  SESSION_REMEMBER_DAYS: z.coerce.number().int().positive().default(30),
  // Cookie Secure : forcé en production (HTTPS), désactivable en local (HTTP).
  COOKIE_SECURE: z
    .enum(["true", "false", "auto"])
    .default("auto"),
  SESSION_COOKIE_NAME: z.string().min(1).default("medina_session"),
  // Facteur de coût bcrypt (2^n itérations). 10–12 recommandé.
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(10),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20)
});

const parsed = schemaEnv.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error("❌ Configuration invalide :", parsed.error.flatten().fieldErrors);
  throw new Error("Variables d'environnement invalides");
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === "production",
  isTest: parsed.data.NODE_ENV === "test",
  cookieSecure:
    parsed.data.COOKIE_SECURE === "auto"
      ? parsed.data.NODE_ENV === "production"
      : parsed.data.COOKIE_SECURE === "true",
  corsOrigins: parsed.data.CORS_ORIGIN.split(",")
    .map((origine) => origine.trim())
    .filter(Boolean)
};
