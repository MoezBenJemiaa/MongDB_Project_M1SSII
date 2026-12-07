/**
 * MIGRATION 4 : compte administrateur désigné.
 *
 * Lit ADMIN_EMAIL et ADMIN_INITIAL_PASSWORD dans l'environnement (backend/.env).
 * Aucun identifiant n'est écrit dans le code source.
 *  - si un compte existe déjà avec cet e-mail : RIEN n'est modifié
 *    (son mot de passe n'est jamais écrasé) ;
 *  - sinon : création avec mot de passe haché et mustChangePassword = true.
 *
 * Usage : npx tsx scripts/seedAdmin.ts   (ou npm run seed:admin)
 */
import { ObjectId } from "mongodb";
import { DatabaseSingleton } from "../src/patterns/DatabaseSingleton";
import { ensureIndexes } from "../src/scripts/createIndexes";
import { Compte } from "../src/types/models";
import { hacherMotDePasse } from "../src/utils/password";
import { arguments_, enregistrerMigration, executer, log, marquerRollback } from "./lib/migration";

const NOM = "002_compte_administrateur";

void executer(NOM, async () => {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const motDePasse = process.env.ADMIN_INITIAL_PASSWORD;
  if (!email || !/^[^@\s]+@[^@\s]+$/.test(email)) throw new Error("ADMIN_EMAIL manquant ou invalide dans backend/.env");

  const comptes = DatabaseSingleton.getInstance().getDb().collection<Compte>("comptes");

  if (arguments_.rollback) {
    const r = await comptes.deleteOne({ email, role: "admin", origine: "seed_admin", derniere_connexion: null });
    log(r.deletedCount ? "↩️ Compte administrateur jamais utilisé supprimé." : "ℹ️ Rien à annuler (compte absent ou déjà utilisé).");
    await marquerRollback(NOM, { supprime: r.deletedCount });
    return;
  }

  if (!motDePasse || motDePasse.length < 12 || !/[A-Za-z]/.test(motDePasse) || !/\d/.test(motDePasse)) {
    throw new Error("ADMIN_INITIAL_PASSWORD doit contenir au moins 12 caractères, dont des lettres et des chiffres.");
  }
  await ensureIndexes();

  const existant = await comptes.findOne({ email }, { projection: { password_hash: 0 } });
  if (existant) {
    if (existant.role !== "admin") throw new Error(`L'e-mail ${email} appartient déjà à un compte « ${existant.role} ».`);
    log(`ℹ️ Administrateur ${email} déjà présent : aucune modification (mot de passe conservé).`);
    await enregistrerMigration(NOM, { cree: false });
    return;
  }

  await comptes.insertOne({
    _id: new ObjectId(),
    email,
    role: "admin",
    ref_id: null,
    password_hash: await hacherMotDePasse(motDePasse),
    mustChangePassword: true,
    actif: true,
    date_creation: new Date(),
    derniere_connexion: null,
    mot_de_passe_modifie_le: null,
    origine: "seed_admin"
  });
  const total = await comptes.countDocuments({ role: "admin" });
  log(`✅ Administrateur ${email} créé (changement de mot de passe exigé à la première connexion).`);
  log(`Comptes administrateurs en base : ${total}`);
  await enregistrerMigration(NOM, { cree: true });
});
