import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { DatabaseSingleton } from "../src/patterns/DatabaseSingleton";
import { CSRF, connecter, creerCompteTest, creerVendeurTest, db, inscrireClientTest, motDePasseTest, nettoyerDonneesTest } from "./helpers";

const app = createApp();
const contientSecret = (corps: unknown) => /password_hash|\$2[aby]\$/.test(JSON.stringify(corps));

beforeAll(async () => {
  await DatabaseSingleton.getInstance().connect();
});

afterAll(async () => {
  await nettoyerDonneesTest();
  await DatabaseSingleton.getInstance().close();
});

describe("Authentification", () => {
  it("refuse un mot de passe invalide et un e-mail inconnu avec le même message (401)", async () => {
    const admin = await creerCompteTest("admin");
    const mauvais = await request(app).post("/api/auth/login").set(CSRF).send({ email: admin.email, password: "mauvais-mot-de-passe1" });
    const inconnu = await request(app).post("/api/auth/login").set(CSRF).send({ email: "personne.inconnue@medina.test", password: "x1234567" });
    expect(mauvais.status).toBe(401);
    expect(inconnu.status).toBe(401);
    expect(mauvais.body.message).toBe(inconnu.body.message);
    expect(mauvais.headers["set-cookie"]).toBeUndefined();
  });

  it("ouvre une session par cookie HTTP-only et n'expose jamais le hash", async () => {
    const admin = await creerCompteTest("admin");
    const res = await request(app).post("/api/auth/login").set(CSRF).send({ email: admin.email, password: admin.password });
    expect(res.status).toBe(200);
    const cookie = String(res.headers["set-cookie"]);
    expect(cookie).toMatch(/medina_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(res.body.data.role).toBe("admin");
    expect(contientSecret(res.body)).toBe(false);

    // Le jeton n'est stocké qu'en empreinte SHA-256 côté serveur.
    const jeton = cookie.match(/medina_session=([^;]+)/)![1];
    expect(await db().collection("sessions").findOne({ _id: jeton } as never)).toBeNull();
  });

  it("déconnecte et invalide la session côté serveur", async () => {
    const admin = await creerCompteTest("admin");
    const agent = await connecter(app, admin.email, admin.password);
    expect((await agent.get("/api/auth/me")).status).toBe(200);
    expect((await agent.post("/api/auth/logout").set(CSRF)).status).toBe(200);
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });

  it("inscrit un client, le connecte et crée la fiche client", async () => {
    const { agent, refId, reponse } = await inscrireClientTest(app);
    expect(reponse.body.data.role).toBe("client");
    expect(reponse.body.data.mustChangePassword).toBe(false);
    expect(refId).toMatch(/^C\d+$/);
    expect(contientSecret(reponse.body)).toBe(false);
    const moi = await agent.get("/api/customers/me");
    expect(moi.status).toBe(200);
    expect(moi.body.data._id ?? moi.body.data.client?._id).toBe(refId);
  });

  it("refuse une inscription avec un e-mail déjà utilisé (409)", async () => {
    const { email } = await inscrireClientTest(app);
    const res = await request(app)
      .post("/api/auth/register")
      .set(CSRF)
      .send({ prenom: "Autre", nom: "Personne", email, password: motDePasseTest() });
    expect(res.status).toBe(409);
  });

  it("change le mot de passe, ferme les autres sessions et rejette l'ancien", async () => {
    const { agent, email, password } = await inscrireClientTest(app);
    const autre = await connecter(app, email, password);
    const nouveau = motDePasseTest();
    const res = await agent.post("/api/auth/change-password").set(CSRF).send({ currentPassword: password, newPassword: nouveau });
    expect(res.status).toBe(200);
    expect((await agent.get("/api/auth/me")).status).toBe(200); // session courante conservée
    expect((await autre.get("/api/auth/me")).status).toBe(401); // autres sessions fermées
    const ancien = await request(app).post("/api/auth/login").set(CSRF).send({ email, password });
    expect(ancien.status).toBe(401);
    expect((await request(app).post("/api/auth/login").set(CSRF).send({ email, password: nouveau })).status).toBe(200);
  });

  it("impose le changement du mot de passe initial (403 PASSWORD_CHANGE_REQUIRED)", async () => {
    const admin = await creerCompteTest("admin");
    await db().collection("comptes").updateOne({ _id: admin.id }, { $set: { mustChangePassword: true } });
    const agent = await connecter(app, admin.email, admin.password);
    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.data.mustChangePassword).toBe(true);
    const bloque = await agent.get("/api/admin/overview");
    expect(bloque.status).toBe(403);
    expect(bloque.body.details?.code ?? bloque.body.code).toBe("PASSWORD_CHANGE_REQUIRED");
    const change = await agent.post("/api/auth/change-password").set(CSRF).send({ currentPassword: admin.password, newPassword: motDePasseTest() });
    expect(change.status).toBe(200);
    expect((await agent.get("/api/admin/overview")).status).toBe(200);
  });

  it("refuse les écritures sans en-tête CSRF (403)", async () => {
    const { agent } = await inscrireClientTest(app);
    const res = await agent.patch("/api/customers/me").send({ telephone: "+216 71 000 000" });
    expect(res.status).toBe(403);
  });

  it("refuse une origine non autorisée (403)", async () => {
    const res = await request(app).post("/api/auth/login").set(CSRF).set("Origin", "https://site-malveillant.example").send({ email: "a@b.tn", password: "x" });
    expect(res.status).toBe(403);
  });
});

describe("Contrôle d'accès par rôle (vérifié côté serveur)", () => {
  it("401 sans session, 403 pour un client, 200 pour un administrateur", async () => {
    const { agent: client } = await inscrireClientTest(app);
    const admin = await creerCompteTest("admin");
    const agentAdmin = await connecter(app, admin.email, admin.password);
    expect((await request(app).get("/api/admin/overview")).status).toBe(401);
    expect((await client.get("/api/admin/overview")).status).toBe(403);
    expect((await client.get("/api/dashboard/overview")).status).toBe(403);
    expect((await agentAdmin.get("/api/admin/overview")).status).toBe(200);
  });

  it("ignore un rôle envoyé par le client", async () => {
    const { agent } = await inscrireClientTest(app);
    const res = await agent.get("/api/admin/customers").set("X-Role", "admin").query({ role: "admin" });
    expect(res.status).toBe(403);
  });

  it("un client ne voit pas les commandes d'un autre client", async () => {
    const { agent } = await inscrireClientTest(app);
    const autre = await db().collection("commandes").findOne({});
    expect((await agent.get(`/api/orders/${autre!._id.toString()}`)).status).toBe(403);
    expect((await agent.get(`/api/orders/customer/${autre!.client_id}`)).status).toBe(403);
    expect((await agent.get(`/api/customers/${autre!.client_id}`)).status).toBe(403);
  });

  it("l'administration liste les clients sans aucun secret", async () => {
    const admin = await creerCompteTest("admin");
    const agent = await connecter(app, admin.email, admin.password);
    const res = await agent.get("/api/admin/customers?limit=5");
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(5);
    expect(contientSecret(res.body)).toBe(false);
  });

  it("refuse une transition de statut de commande invalide (409)", async () => {
    const admin = await creerCompteTest("admin");
    const agent = await connecter(app, admin.email, admin.password);
    const livree = await db().collection("commandes").findOne({ statut: "livree" });
    const res = await agent.patch(`/api/admin/orders/${livree!._id.toString()}/status`).set(CSRF).send({ statut: "payee" });
    expect(res.status).toBe(409);
    const apres = await db().collection("commandes").findOne({ _id: livree!._id });
    expect(apres!.statut).toBe("livree");
  });
});

describe("Gestion des produits (admin et espace vendeur)", () => {
  it("un vendeur gère uniquement ses produits ; l'admin journalise sans secret", async () => {
    const boutique = await creerVendeurTest();
    const vendeur = await creerCompteTest("vendeur", boutique);
    const agentVendeur = await connecter(app, vendeur.email, vendeur.password);

    const creation = await agentVendeur
      .post("/api/sellers/me/products")
      .set(CSRF)
      .send({
        nom: "Produit de test Vitest",
        description: "Produit créé par la suite de tests, supprimé ensuite.",
        categorie: "Artisanat",
        sous_categorie: "Décoration",
        prix: 42,
        stock: 3,
        tags: ["test"],
        vendeur_id: "V001" // ignoré : la boutique vient de la session
      });
    expect(creation.status).toBe(201);
    expect(creation.body.data.vendeur_id).toBe(boutique);
    expect(creation.body.data.sku).toMatch(/^ART-\d{5}$/);
    const id = creation.body.data._id as string;

    const mesProduits = await agentVendeur.get("/api/sellers/me/products?limit=50");
    expect(mesProduits.status).toBe(200);
    expect(mesProduits.body.data.every((p: { vendeur_id: string }) => p.vendeur_id === boutique)).toBe(true);

    // Produit d'une autre boutique : invisible et non modifiable.
    const autre = await db().collection("produits").findOne({ vendeur_id: "V001" });
    expect((await agentVendeur.patch(`/api/sellers/me/products/${autre!._id.toString()}`).set(CSRF).send({ prix: 1 })).status).toBe(404);
    expect((await agentVendeur.get("/api/admin/products")).status).toBe(403);

    // L'administrateur modifie le produit de test : action journalisée.
    const admin = await creerCompteTest("admin");
    const agentAdmin = await connecter(app, admin.email, admin.password);
    const maj = await agentAdmin.patch(`/api/admin/products/${id}`).set(CSRF).send({ actif: false, prix: 45 });
    expect(maj.status).toBe(200);
    expect(maj.body.data.actif).toBe(false);
    const journal = await db().collection("journal_audit").findOne({ admin_id: admin.id, ressource_id: id });
    expect(journal).toBeTruthy();
    expect(contientSecret(journal)).toBe(false);

    expect((await agentVendeur.delete(`/api/sellers/me/products/${id}`).set(CSRF)).status).toBe(200);
  });
});
