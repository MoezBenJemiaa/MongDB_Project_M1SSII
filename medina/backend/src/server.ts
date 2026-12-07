import { createApp } from "./app";
import { env } from "./config/env";
import { DatabaseSingleton } from "./patterns/DatabaseSingleton";
import { ensureIndexes } from "./scripts/createIndexes";

const demarrer = async () => {
  // 1) Singleton : une seule connexion MongoDB pour tout le processus.
  const database = DatabaseSingleton.getInstance();
  await database.connect();

  // 2) Index : créés au démarrage (idempotent). On ne bloque pas l'écoute
  //    plus longtemps que nécessaire si un index existe déjà.
  try {
    await ensureIndexes();
  } catch (erreur) {
    // eslint-disable-next-line no-console
    console.warn("⚠️ Création des index partielle :", (erreur as Error).message);
  }

  const app = createApp();
  const serveur = app.listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`🚀 API MEDINA disponible sur http://localhost:${env.PORT}/api`);
    // eslint-disable-next-line no-console
    console.log(`📚 Base MongoDB : ${env.MONGODB_DB}`);
  });

  const arreter = async (signal: string) => {
    // eslint-disable-next-line no-console
    console.log(`\n${signal} reçu : arrêt gracieux…`);
    serveur.close(async () => {
      await database.close();
      process.exit(0);
    });
    // Sécurité si le serveur ne se ferme pas.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => void arreter("SIGINT"));
  process.on("SIGTERM", () => void arreter("SIGTERM"));
};

demarrer().catch((erreur) => {
  // eslint-disable-next-line no-console
  console.error("❌ Démarrage impossible :", erreur);
  process.exit(1);
});
