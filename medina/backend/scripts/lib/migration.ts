/**
 * Outils communs aux migrations MEDINA.
 *
 *  - connexion via le Singleton (aucune autre connexion n'est ouverte) ;
 *  - sauvegarde EJSON des collections touchées AVANT toute écriture
 *    (dossier backups/<migration>_<horodatage>/, restaurable avec mongoimport) ;
 *  - registre `migrations` : date d'application, statistiques, rollback ;
 *  - journalisation des compteurs de documents modifiés.
 */
import fs from "node:fs";
import path from "node:path";
import { BSON } from "mongodb";

const { EJSON } = BSON;
import { DatabaseSingleton } from "../../src/patterns/DatabaseSingleton";

export const RACINE_PROJET = path.resolve(__dirname, "..", "..", "..");
export const DOSSIER_SAUVEGARDES = path.join(RACINE_PROJET, "backups");

export const log = (...args: unknown[]) => console.log("  ", ...args);
export const titre = (texte: string) => console.log(`\n=== ${texte} ===`);

export async function connecter() {
  const db = await DatabaseSingleton.getInstance().connect();
  return db;
}

export async function fermer() {
  await DatabaseSingleton.getInstance().close();
}

export const arguments_ = {
  rollback: process.argv.includes("--rollback"),
  force: process.argv.includes("--force"),
  dryRun: process.argv.includes("--dry-run"),
  sansSauvegarde: process.argv.includes("--no-backup")
};

/** Sauvegarde EJSON (une ligne par document) des collections indiquées. */
export async function sauvegarder(nomMigration: string, collections: string[]): Promise<string | null> {
  if (arguments_.sansSauvegarde || arguments_.dryRun) return null;
  const db = DatabaseSingleton.getInstance().getDb();
  const horodatage = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const dossier = path.join(DOSSIER_SAUVEGARDES, `${nomMigration}_${horodatage}`);
  fs.mkdirSync(dossier, { recursive: true });
  for (const nom of collections) {
    const flux = fs.createWriteStream(path.join(dossier, `${nom}.ejson`));
    let n = 0;
    for await (const doc of db.collection(nom).find({})) {
      flux.write(EJSON.stringify(doc, { relaxed: false }) + "\n");
      n += 1;
    }
    await new Promise((r) => flux.end(r));
    log(`💾 Sauvegarde ${nom} : ${n} documents`);
  }
  log(`💾 Dossier : ${path.relative(RACINE_PROJET, dossier)}`);
  return dossier;
}

export async function enregistrerMigration(nom: string, statistiques: Record<string, unknown>) {
  const db = DatabaseSingleton.getInstance().getDb();
  await db.collection<{ _id: string }>("migrations").updateOne(
    { _id: nom },
    {
      $set: { derniere_execution: new Date(), statistiques, annulee: false },
      $setOnInsert: { premiere_execution: new Date() },
      $inc: { executions: 1 }
    },
    { upsert: true }
  );
}

export async function marquerRollback(nom: string, statistiques: Record<string, unknown>) {
  const db = DatabaseSingleton.getInstance().getDb();
  await db
    .collection<{ _id: string }>("migrations")
    .updateOne({ _id: nom }, { $set: { annulee: true, rollback_le: new Date(), rollback: statistiques } }, { upsert: true });
}

export async function executer(nom: string, principal: () => Promise<void>) {
  const debut = Date.now();
  try {
    await connecter();
    await principal();
    log(`⏱️ ${nom} terminé en ${((Date.now() - debut) / 1000).toFixed(1)} s`);
    await fermer();
    process.exit(0);
  } catch (erreur) {
    console.error(`❌ ${nom} :`, erreur);
    await fermer();
    process.exit(1);
  }
}
