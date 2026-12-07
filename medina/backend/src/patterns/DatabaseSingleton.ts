import { Collection, Db, Document, MongoClient } from "mongodb";
import { env } from "../config/env";

/**
 * ============================================================
 * PATTERN CRÉATION — SINGLETON
 * ============================================================
 *
 * Intent (GoF) : garantir qu'une classe ne possède qu'une seule instance
 * et fournir un point d'accès global à cette instance.
 *
 * Pourquoi ici ?
 * Une application Express reçoit de nombreuses requêtes concurrentes.
 * Ouvrir un MongoClient par requête épuiserait le pool de connexions et
 * dégraderait les performances. Le Singleton centralise donc UN SEUL
 * MongoClient (et son pool interne) pour toute l'application.
 *
 * Garanties :
 *  - constructeur privé : impossible de faire `new DatabaseSingleton()` ailleurs ;
 *  - instance statique privée : créée à la demande ;
 *  - `getInstance()` : unique point d'accès ;
 *  - `connexionEnCours` : si deux requêtes arrivent pendant la connexion,
 *    elles attendent la même promesse au lieu d'ouvrir deux connexions.
 */
export class DatabaseSingleton {
  private static instance: DatabaseSingleton | null = null;
  private static connexionEnCours: Promise<MongoClient> | null = null;

  private client: MongoClient | null = null;
  private db: Db | null = null;

  // Constructeur privé : empêche toute instanciation externe.
  private constructor() {}

  /** Point d'accès global à l'unique instance. */
  public static getInstance(): DatabaseSingleton {
    if (!DatabaseSingleton.instance) {
      DatabaseSingleton.instance = new DatabaseSingleton();
    }
    return DatabaseSingleton.instance;
  }

  /**
   * Ouvre la connexion si nécessaire et la réutilise ensuite.
   * Les appels simultanés partagent la même promesse.
   */
  public async connect(): Promise<Db> {
    if (this.db) return this.db;

    if (!DatabaseSingleton.connexionEnCours) {
      const client = new MongoClient(env.MONGODB_URI, {
        maxPoolSize: 20,
        minPoolSize: 2,
        serverSelectionTimeoutMS: 8000,
        retryWrites: true
      });

      DatabaseSingleton.connexionEnCours = client
        .connect()
        .then((connected) => {
          this.client = connected;
          this.db = connected.db(env.MONGODB_DB);
          // eslint-disable-next-line no-console
          console.log(`✅ MongoDB connecté à la base « ${env.MONGODB_DB} »`);
          return connected;
        })
        .catch((erreur) => {
          DatabaseSingleton.connexionEnCours = null;
          this.client = null;
          this.db = null;
          // eslint-disable-next-line no-console
          console.error("❌ Échec de connexion MongoDB :", erreur);
          throw erreur;
        });
    }

    await DatabaseSingleton.connexionEnCours;
    return this.getDb();
  }

  /** Retourne la base après connexion (erreur explicite sinon). */
  public getDb(): Db {
    if (!this.db) {
      throw new Error(
        "MongoDB n'est pas connecté. Appelez DatabaseSingleton.getInstance().connect() au démarrage."
      );
    }
    return this.db;
  }

  public getClient(): MongoClient {
    if (!this.client) {
      throw new Error("Client MongoDB non initialisé.");
    }
    return this.client;
  }

  /** Raccourci typé pour accéder à une collection. */
  public collection<T>(nom: string): Collection<T & Document> {
    return this.getDb().collection(nom) as unknown as Collection<T & Document>;
  }

  /** Fermeture propre (tests, arrêt du serveur). */
  public async close(): Promise<void> {
    if (this.client) {
      await this.client.close();
      // eslint-disable-next-line no-console
      console.log("🔌 Connexion MongoDB fermée proprement");
    }
    this.client = null;
    this.db = null;
    DatabaseSingleton.connexionEnCours = null;
  }

  /** Utilisé uniquement par les tests pour vérifier l'unicité. */
  public static resetForTests(): void {
    DatabaseSingleton.instance = null;
    DatabaseSingleton.connexionEnCours = null;
  }
}

/**
 * Test simple et exécutable :
 *   const a = DatabaseSingleton.getInstance();
 *   const b = DatabaseSingleton.getInstance();
 *   console.log(a === b); // true — même référence mémoire
 *
 * Le Singleton est utilisé partout via `DatabaseSingleton.getInstance()`
 * (repositories, script d'index, tests) et jamais via `new`.
 */
