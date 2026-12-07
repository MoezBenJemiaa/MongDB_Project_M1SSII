import { ComptePublic } from "./models";

declare global {
  namespace Express {
    interface Request {
      /** Renseigné par le middleware `authentifier` quand une session valide existe. */
      auth?: {
        compte: ComptePublic;
        sessionId: string;
      };
    }
  }
}

export {};
