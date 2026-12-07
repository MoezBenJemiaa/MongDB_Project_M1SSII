/**
 * MIGRATION 1–3 : comptes d'authentification des clients et vendeurs existants.
 *
 * Pour chaque document `clients` et `vendeurs` SANS compte :
 *   - crée un document dans `comptes` (rôle client / vendeur, ref_id = _id métier) ;
 *   - mot de passe initial lu dans INITIAL_ACCOUNT_PASSWORD, haché avec bcrypt
 *     (sel aléatoire propre à chaque compte) ;
 *   - mustChangePassword = true → changement obligatoire à la première connexion.
 *
 * Idempotente : un compte existant n'est JAMAIS modifié (pas de réinitialisation
 * au redémarrage ni en relançant le script). Les documents clients/vendeurs
 * ne sont pas modifiés. Le mot de passe en clair n'est jamais affiché ni stocké.
 *
 * Usage :
 *   npx tsx scripts/migratePasswords.ts             # applique
 *   npx tsx scripts/migratePasswords.ts --dry-run   # simule
 *   npx tsx scripts/migratePasswords.ts --rollback  # supprime les comptes initiaux jamais utilisés
 */
import { ObjectId } from "mongodb";
import { env } from "../src/config/env";
import { DatabaseSingleton } from "../src/patterns/DatabaseSingleton";
import { ensureIndexes } from "../src/scripts/createIndexes";
import { Compte } from "../src/types/models";
import { hacherMotDePasse } from "../src/utils/password";
import { arguments_, enregistrerMigration, executer, log, marquerRollback, sauvegarder, titre } from "./lib/migration";

const NOM = "001_comptes_mots_de_passe_initiaux";

async function rollback() {
  const db = DatabaseSingleton.getInstance().getDb();
  await sauvegarder(`${NOM}_rollback`, ["comptes"]);
  const filtre = arguments_.force
    ? { origine: "migration_initiale" }
    : { origine: "migration_initiale", mustChangePassword: true, derniere_connexion: null };
  const comptes = await db.collection("comptes").find(filtre, { projection: { _id: 1 } }).toArray();
  const ids = comptes.map((c) => c._id);
  const s = await db.collection("sessions").deleteMany({ compte_id: { $in: ids } });
  const r = await db.collection("comptes").deleteMany({ _id: { $in: ids } });
  log(`↩️ Comptes supprimés : ${r.deletedCount} (sessions : ${s.deletedCount})`);
  if (!arguments_.force) log("ℹ️ Les comptes déjà utilisés sont conservés (--force pour tout supprimer).");
  await marquerRollback(NOM, { comptes_supprimes: r.deletedCount });
}

async function appliquer() {
  const motDePasse = process.env.INITIAL_ACCOUNT_PASSWORD;
  if (!motDePasse || motDePasse.length < 8) {
    throw new Error("INITIAL_ACCOUNT_PASSWORD doit être défini dans backend/.env (8 caractères minimum).");
  }
  const db = DatabaseSingleton.getInstance().getDb();
  await ensureIndexes(); // index uniques comptes.email / (role, ref_id) avant insertion
  await sauvegarder(NOM, ["clients", "vendeurs", "comptes"]);

  const existants = await db
    .collection<Compte>("comptes")
    .find({ role: { $in: ["client", "vendeur"] } }, { projection: { role: 1, ref_id: 1, email: 1 } })
    .toArray();
  const dejaLies = new Set(existants.map((c) => `${c.role}:${c.ref_id}`));
  const emailsPris = new Set((await db.collection("comptes").distinct("email")) as string[]);

  const clients = await db.collection("clients").find({}, { projection: { _id: 1, email: 1 } }).toArray();
  const vendeurs = await db.collection("vendeurs").find({}, { projection: { _id: 1, "contact.email": 1 } }).toArray();
  const aCreer = [
    ...clients.map((c) => ({ role: "client" as const, ref: String(c._id), email: String(c.email ?? "") })),
    ...vendeurs.map((v) => ({ role: "vendeur" as const, ref: String(v._id), email: String(v.contact?.email ?? "") }))
  ].filter((x) => !dejaLies.has(`${x.role}:${x.ref}`));

  titre(`${aCreer.length} compte(s) à créer (${existants.length} déjà existant(s))`);
  const stats = { crees: 0, ignores_sans_email: 0, ignores_email_duplique: 0, deja_existants: existants.length };
  const lot: Compte[] = [];
  const maintenant = new Date();

  for (const [i, item] of aCreer.entries()) {
    const email = item.email.trim().toLowerCase();
    if (!email) {
      stats.ignores_sans_email += 1;
      continue;
    }
    if (emailsPris.has(email)) {
      stats.ignores_email_duplique += 1;
      log(`⚠️ E-mail déjà utilisé, compte non créé : ${item.role} ${item.ref}`);
      continue;
    }
    emailsPris.add(email);
    // Hachage individuel : chaque compte a son propre sel bcrypt.
    const hash = arguments_.dryRun ? "dry-run" : await hacherMotDePasse(motDePasse, env.BCRYPT_ROUNDS);
    lot.push({
      _id: new ObjectId(),
      email,
      role: item.role,
      ref_id: item.ref,
      password_hash: hash,
      mustChangePassword: true,
      actif: true,
      date_creation: maintenant,
      derniere_connexion: null,
      mot_de_passe_modifie_le: null,
      origine: "migration_initiale"
    });
    if (lot.length === 100 || i === aCreer.length - 1) {
      if (!arguments_.dryRun) {
        const r = await db.collection<Compte>("comptes").insertMany(lot, { ordered: false });
        stats.crees += r.insertedCount;
      } else stats.crees += lot.length;
      lot.length = 0;
      log(`… ${stats.crees} compte(s) créé(s)`);
    }
  }
  if (lot.length && !arguments_.dryRun) stats.crees += (await db.collection<Compte>("comptes").insertMany(lot)).insertedCount;

  // Vérification
  titre("Vérification");
  const [nbClients, nbVendeurs, sansHash, enClair] = await Promise.all([
    db.collection("comptes").countDocuments({ role: "client" }),
    db.collection("comptes").countDocuments({ role: "vendeur" }),
    db.collection("comptes").countDocuments({ password_hash: { $not: /^\$2[aby]\$\d{2}\$/ } }),
    db.collection("comptes").countDocuments({ password_hash: motDePasse })
  ]);
  log(`Comptes clients : ${nbClients} / ${clients.length} clients`);
  log(`Comptes vendeurs : ${nbVendeurs} / ${vendeurs.length} vendeurs`);
  log(`Hash bcrypt invalides : ${sansHash} · mots de passe en clair : ${enClair}`);
  if (!arguments_.dryRun && (sansHash > 0 || enClair > 0)) throw new Error("Vérification échouée : hash invalide détecté.");
  log("Statistiques :", stats);
  if (!arguments_.dryRun) await enregistrerMigration(NOM, stats);
}

void executer(NOM, arguments_.rollback ? rollback : appliquer);
