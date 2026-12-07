import { randomBytes } from "node:crypto";
import type { Express } from "express";
import { ObjectId } from "mongodb";
import request from "supertest";
import { DatabaseSingleton } from "../src/patterns/DatabaseSingleton";
import { hacherMotDePasse } from "../src/utils/password";

/**
 * Outils de test : comptes ÉPHÉMÈRES créés pour la durée d'un fichier de test
 * puis supprimés (avec leurs sessions et documents liés). Aucun compte réel
 * n'est modifié, aucun mot de passe existant n'est touché.
 */

export const db = () => DatabaseSingleton.getInstance().getDb();
export const CSRF = { "X-Medina-CSRF": "1" };

export interface CompteTest {
  id: ObjectId;
  email: string;
  password: string;
  refId: string | null;
}

const crees = { comptes: [] as ObjectId[], clients: [] as string[], vendeurs: [] as string[] };

export const motDePasseTest = () => `Vt-${randomBytes(9).toString("base64url")}9`;

/** Crée un compte de test (rôle admin ou vendeur) directement en base. */
export async function creerCompteTest(role: "admin" | "vendeur", refId: string | null = null): Promise<CompteTest> {
  const password = motDePasseTest();
  const email = `vitest.${role}.${randomBytes(5).toString("hex")}@medina.test`;
  const r = await db()
    .collection("comptes")
    .insertOne({
      email,
      role,
      ref_id: refId,
      password_hash: await hacherMotDePasse(password, 10),
      mustChangePassword: false,
      actif: true,
      date_creation: new Date(),
      origine: "admin",
      test_vitest: true
    });
  crees.comptes.push(r.insertedId);
  return { id: r.insertedId, email, password, refId };
}

/** Boutique éphémère (identifiant libre au-delà des 60 boutiques du jeu de données). */
export async function creerVendeurTest(): Promise<string> {
  let numero = 900;
  while (await db().collection("vendeurs").findOne({ _id: `V${numero}` } as never)) numero++;
  const id = `V${numero}`;
  await db()
    .collection("vendeurs")
    .insertOne({
      _id: id,
      nom_boutique: "Boutique de test Vitest",
      categories: ["Artisanat"],
      adresse: { rue: "Rue de test", ville: "Tunis", gouvernorat: "Tunis", code_postal: "1000" },
      contact: { email: `vitest.boutique.${id.toLowerCase()}@medina.test` },
      date_inscription: new Date(),
      certifie: false,
      taux_commission: 0.1,
      test_vitest: true
    } as never);
  crees.vendeurs.push(id);
  return id;
}

/** Inscription d'un client via l'API (crée le document client et le compte). */
export async function inscrireClientTest(app: Express) {
  const password = motDePasseTest();
  const email = `vitest.client.${randomBytes(5).toString("hex")}@medina.test`;
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/register")
    .set(CSRF)
    .send({
      prenom: "Test",
      nom: "Vitest",
      email,
      password,
      adresse: { rue: "1 rue du Test", ville: "Tunis", gouvernorat: "Tunis", code_postal: "1000" }
    });
  if (res.status !== 201) throw new Error(`Inscription de test impossible : ${res.status} ${JSON.stringify(res.body)}`);
  const refId = res.body.data.ref_id as string;
  crees.clients.push(refId);
  const compte = await db().collection("comptes").findOne({ email });
  crees.comptes.push(compte!._id);
  return { agent, email, password, refId, reponse: res };
}

/** Agent supertest connecté (cookie de session conservé entre les requêtes). */
export async function connecter(app: Express, email: string, password: string) {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/login").set(CSRF).send({ email, password });
  if (res.status !== 200) throw new Error(`Connexion de test impossible : ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}

/** Supprime tout ce que les tests ont créé (comptes, sessions, clients, boutiques, produits de test). */
export async function nettoyerDonneesTest() {
  if (crees.comptes.length) {
    await db().collection("sessions").deleteMany({ compte_id: { $in: crees.comptes } });
    // Entrées d'audit produites par les administrateurs de test uniquement.
    await db().collection("journal_audit").deleteMany({ admin_id: { $in: crees.comptes } });
    await db().collection("comptes").deleteMany({ _id: { $in: crees.comptes } });
  }
  if (crees.clients.length) await db().collection("clients").deleteMany({ _id: { $in: crees.clients } } as never);
  if (crees.vendeurs.length) {
    await db().collection("produits").deleteMany({ vendeur_id: { $in: crees.vendeurs } });
    await db().collection("vendeurs").deleteMany({ _id: { $in: crees.vendeurs } } as never);
  }
  crees.comptes = [];
  crees.clients = [];
  crees.vendeurs = [];
}
