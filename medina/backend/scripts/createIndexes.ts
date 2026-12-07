/**
 * MIGRATION 7–8 : stockage du journal d'audit + index nécessaires.
 * Point d'entrée demandé dans backend/scripts/ ; la logique est partagée avec
 * le démarrage du serveur (src/scripts/createIndexes.ts) et reste idempotente :
 * un index déjà présent avec la même définition n'est pas recréé.
 */
import { DatabaseSingleton } from "../src/patterns/DatabaseSingleton";
import { ensureIndexes } from "../src/scripts/createIndexes";
import { enregistrerMigration, executer, log } from "./lib/migration";

void executer("003_index_et_journal_audit", async () => {
  await ensureIndexes();
  const db = DatabaseSingleton.getInstance().getDb();
  const bilan: Record<string, string[]> = {};
  for (const nom of ["produits", "avis", "commandes", "clients", "vendeurs", "comptes", "sessions", "journal_audit"]) {
    bilan[nom] = (await db.collection(nom).indexes()).map((i) => String(i.name));
    log(`${nom} : ${bilan[nom].join(", ")}`);
  }
  await enregistrerMigration("003_index_et_journal_audit", { index: bilan });
});
