import { ObjectId } from "mongodb";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { DatabaseSingleton } from "../src/patterns/DatabaseSingleton";
import { CSRF, connecter, creerCompteTest, inscrireClientTest, nettoyerDonneesTest } from "./helpers";

const app = createApp();
const commandesCreees: string[] = [];
// Sessions de test : un client inscrit pour l'occasion et un administrateur éphémère.
let client: request.Agent;
let clientId: string;
let admin: request.Agent;

const db = () => DatabaseSingleton.getInstance().getDb();

async function nettoyerCommande(id: string): Promise<void> {
  const commande = await db()
    .collection("commandes")
    .findOne({ _id: new ObjectId(id) });
  if (!commande) return;

  for (const ligne of commande.lignes as Array<{
    produit_id: string;
    quantite: number;
    taille?: string;
  }>) {
    const produitId = new ObjectId(ligne.produit_id);
    if (ligne.taille) {
      await db()
        .collection("produits")
        .updateOne(
          { _id: produitId },
          { $inc: { stock: ligne.quantite, "variantes.$[v].stock": ligne.quantite } },
          { arrayFilters: [{ "v.taille": ligne.taille }] }
        );
    } else {
      await db()
        .collection("produits")
        .updateOne({ _id: produitId }, { $inc: { stock: ligne.quantite } });
    }
  }

  await db().collection("commandes").deleteOne({ _id: new ObjectId(id) });
}

beforeAll(async () => {
  await DatabaseSingleton.getInstance().connect();
  const inscrit = await inscrireClientTest(app);
  client = inscrit.agent;
  clientId = inscrit.refId;
  const compteAdmin = await creerCompteTest("admin");
  admin = await connecter(app, compteAdmin.email, compteAdmin.password);
});

afterAll(async () => {
  for (const id of commandesCreees) await nettoyerCommande(id);
  await nettoyerDonneesTest();
  await DatabaseSingleton.getInstance().close();
});

describe("API produits", () => {
  it("pagine le catalogue avec les métadonnées", async () => {
    const res = await request(app).get("/api/products?page=2&limit=3");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeLessThanOrEqual(3);
    expect(res.body.pagination.page).toBe(2);
    expect(res.body.pagination.total).toBeGreaterThan(0);
  });

  it("filtre par catégorie, prix, tag et stock", async () => {
    const res = await request(app).get(
      "/api/products?categorie=Artisanat&prix_min=50&prix_max=500&tag=fait%20main&stock=true&tri=prix_asc&limit=5"
    );
    expect(res.status).toBe(200);
    for (const produit of res.body.data) {
      expect(produit.categorie).toBe("Artisanat");
      expect(produit.prix).toBeGreaterThanOrEqual(50);
      expect(produit.prix).toBeLessThanOrEqual(500);
      expect(produit.tags).toContain("fait main");
      expect(produit.stock).toBeGreaterThan(0);
    }
  });

  it("recherche en plein texte et trie par pertinence", async () => {
    const res = await request(app).get("/api/products/search?q=kilim&limit=5");
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(
      res.body.data.some((p: { nom: string }) => /kilim/i.test(p.nom))
    ).toBe(true);
  });

  it("retourne le détail, le vendeur et les derniers avis", async () => {
    const liste = await request(app).get("/api/products?limit=1");
    const id = liste.body.data[0]._id;
    const res = await request(app).get(`/api/products/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.produit._id).toBe(id);
    expect(res.body.data.vendeur).toBeTruthy();
    expect(Array.isArray(res.body.data.derniers_avis)).toBe(true);
  });

  it("retourne les avis paginés d'un produit", async () => {
    const liste = await request(app).get("/api/products?limit=20");
    let produitId = "";
    for (const p of liste.body.data) {
      if (p.evaluation?.nb_avis > 0) {
        produitId = p._id;
        break;
      }
    }
    expect(produitId).not.toBe("");
    const res = await request(app).get(`/api/products/${produitId}/reviews?limit=2`);
    expect(res.status).toBe(200);
    expect(res.body.pagination.limit).toBe(2);
    expect(res.body.data.length).toBeLessThanOrEqual(2);
  });

  it("renvoie 404 pour un produit inexistant et 400 pour un id invalide", async () => {
    const inconnu = await request(app).get("/api/products/000000000000000000000000");
    expect(inconnu.status).toBe(404);
    const invalide = await request(app).get("/api/products/invalide");
    expect(invalide.status).toBe(400);
  });

  it("retourne l'arbre du catalogue construit par le Composite", async () => {
    const res = await request(app).get("/api/catalog/tree");
    expect(res.status).toBe(200);
    expect(res.body.data.type).toBe("categorie");
    expect(res.body.data.nombre_produits).toBeGreaterThan(0);
    expect(res.body.data.enfants.length).toBeGreaterThan(0);
  });
});

describe("API commandes, stock et dashboard", () => {
  it("crée une commande et décrémente le stock", async () => {
    const produit = await db()
      .collection("produits")
      .findOne(
        { actif: true, stock: { $gte: 3, $lte: 20 }, variantes: { $exists: false } },
        { sort: { stock: 1 } }
      );
    expect(produit).toBeTruthy();
    const stockAvant = produit!.stock as number;

    const res = await client
      .post("/api/orders")
      .set(CSRF)
      .send({
        client_id: "C00001", // ignoré : le client est celui de la session
        lignes: [{ produit_id: produit!._id.toString(), quantite: 1 }],
        adresse: { rue: "1 rue du Test", ville: "Tunis", gouvernorat: "Tunis", code_postal: "1000" },
        mode_paiement: "paiement_a_la_livraison"
      });

    expect(res.status).toBe(201);
    commandesCreees.push(res.body.data._id);
    expect(res.body.data.client_id).toBe(clientId);

    const apres = await db()
      .collection("produits")
      .findOne({ _id: produit!._id });
    expect(apres!.stock).toBe(stockAvant - 1);
    expect(res.body.data.lignes[0].nom).toBe(produit!.nom);
    expect(res.body.data.montant_total).toBeGreaterThan(0);
  });

  it("refuse une commande si le stock est insuffisant (409)", async () => {
    const produit = await db()
      .collection("produits")
      .findOne({ actif: true, stock: 0, variantes: { $exists: false } });
    expect(produit).toBeTruthy();

    const res = await client
      .post("/api/orders")
      .set(CSRF)
      .send({
        lignes: [{ produit_id: produit!._id.toString(), quantite: 1 }],
        adresse: { rue: "1 rue du Test", ville: "Tunis", gouvernorat: "Tunis", code_postal: "1000" },
        mode_paiement: "paiement_a_la_livraison"
      });

    expect(res.status).toBe(409);
    const apres = await db()
      .collection("produits")
      .findOne({ _id: produit!._id });
    expect(apres!.stock).toBe(0);
  });

  it("empêche la survente lors de deux commandes concurrentes", async () => {
    const produit = await db()
      .collection("produits")
      .findOne(
        { actif: true, stock: { $gte: 2, $lte: 20 }, variantes: { $exists: false } },
        { sort: { stock: 1 } }
      );
    expect(produit).toBeTruthy();
    const stockInitial = produit!.stock as number;
    const charge = {
      adresse: { rue: "1 rue du Test", ville: "Tunis", gouvernorat: "Tunis", code_postal: "1000" },
      lignes: [{ produit_id: produit!._id.toString(), quantite: stockInitial }],
      mode_paiement: "paiement_a_la_livraison"
    };

    const [a, b] = await Promise.all([
      client.post("/api/orders").set(CSRF).send(charge),
      client.post("/api/orders").set(CSRF).send(charge)
    ]);

    const succes = [a, b].filter((r) => r.status === 201);
    const conflits = [a, b].filter((r) => r.status === 409);
    expect(succes.length).toBe(1);
    expect(conflits.length).toBe(1);

    for (const reponse of succes) commandesCreees.push(reponse.body.data._id);
  });

  it("ne réserve rien si une ligne est invalide (rollback / validation globale)", async () => {
    const valide = await db()
      .collection("produits")
      .findOne({ actif: true, stock: { $gte: 1 }, variantes: { $exists: false } });
    const epuise = await db()
      .collection("produits")
      .findOne({ actif: true, stock: 0, variantes: { $exists: false } });
    expect(valide).toBeTruthy();
    expect(epuise).toBeTruthy();

    const stockAvant = valide!.stock as number;
    const res = await client
      .post("/api/orders")
      .set(CSRF)
      .send({
        adresse: { rue: "1 rue du Test", ville: "Tunis", gouvernorat: "Tunis", code_postal: "1000" },
        lignes: [
          { produit_id: valide!._id.toString(), quantite: 1 },
          { produit_id: epuise!._id.toString(), quantite: 1 }
        ],
        mode_paiement: "paiement_a_la_livraison"
      });

    expect(res.status).toBe(409);
    const apres = await db().collection("produits").findOne({ _id: valide!._id });
    expect(apres!.stock).toBe(stockAvant);
  });

  it("retourne l'historique et le détail d'une commande existante", async () => {
    const commande = await db().collection("commandes").findOne({});
    const detail = await admin.get(`/api/orders/${commande!._id.toString()}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.commande.numero).toBe(commande!.numero);
    expect(Array.isArray(detail.body.data.commande.historique_statuts)).toBe(true);

    const historique = await admin.get(`/api/orders/customer/${commande!.client_id}?limit=2`);
    expect(historique.status).toBe(200);
    expect(historique.body.pagination.limit).toBe(2);
  });

  it("expose des statistiques dashboard calculées (administrateur)", async () => {
    expect((await request(app).get("/api/dashboard/overview")).status).toBe(401);
    const overview = await admin.get("/api/dashboard/overview");
    expect(overview.status).toBe(200);
    expect(overview.body.data.produits_total).toBeGreaterThan(0);
    expect(overview.body.data.commandes_total).toBeGreaterThan(0);

    const revenue = await admin.get("/api/dashboard/revenue?year=2025");
    expect(revenue.status).toBe(200);
    expect(revenue.body.data.mensuel.length).toBe(12);
    expect(revenue.body.data.total).toBeGreaterThan(0);

    const tops = await admin.get("/api/dashboard/top-products?limit=3");
    expect(tops.status).toBe(200);
    expect(tops.body.data.length).toBeGreaterThan(0);
  });

  it("retourne les clients, vendeurs et avis publics", async () => {
    expect((await request(app).get("/api/customers/C00001")).status).toBe(401);
    const fiche = await admin.get("/api/customers/C00001");
    expect(fiche.status).toBe(200);
    expect(fiche.body.data.client._id).toBe("C00001");

    const vendeurs = await request(app).get("/api/sellers?limit=2");
    expect(vendeurs.status).toBe(200);
    expect(vendeurs.body.data.length).toBe(2);

    const avis = await request(app).get("/api/reviews/latest?limit=3");
    expect(avis.status).toBe(200);
    expect(avis.body.data.length).toBeLessThanOrEqual(3);
  });
});
