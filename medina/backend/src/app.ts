import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env";
import { ApiError } from "./utils/ApiError";
import routes from "./routes";
import { errorHandler, notFound } from "./middlewares/errorHandler";
import { sanitizeRequest } from "./middlewares/sanitize";
import { apiLimiter } from "./middlewares/rateLimit";
import { authentifier } from "./middlewares/auth";
import { protectionCsrf } from "./middlewares/csrf";

export const createApp = () => {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

  // CORS : seules les origines configurées peuvent appeler l'API depuis un navigateur.
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true); // curl, tests, same-origin
        if (env.corsOrigins.includes(origin)) return callback(null, true);
        // 403 explicite (et non 500) pour une origine inconnue.
        return callback(ApiError.forbidden(`Origine non autorisée : ${origin}`));
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "X-Medina-CSRF"],
      // Cookies de session HTTP-only envoyés par le navigateur.
      credentials: true,
      maxAge: 86400
    })
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));

  if (!env.isTest) {
    app.use(morgan(env.isProduction ? "combined" : "dev"));
  }

  // Nettoyage anti-injection NoSQL avant toute validation.
  app.use(sanitizeRequest);
  app.use("/api", apiLimiter);
  // CSRF sur les écritures, puis lecture de la session (cookie HTTP-only).
  app.use("/api", protectionCsrf);
  app.use("/api", authentifier);

  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      success: true,
      service: "MEDINA API",
      version: "2.0.0",
      environnement: env.NODE_ENV,
      horodatage: new Date().toISOString()
    });
  });

  app.use("/api", routes);
  app.use(notFound);
  app.use(errorHandler);

  return app;
};
