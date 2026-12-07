import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DatabaseSingleton } from "../src/patterns/DatabaseSingleton";
import { CategoryComposite } from "../src/patterns/composite/CategoryComposite";
import { CatalogComponent } from "../src/patterns/composite/CatalogComponent";
import { CatalogService } from "../src/patterns/composite/CatalogService";
import { ProductLeaf } from "../src/patterns/composite/ProductLeaf";

describe("Composite (catalogue)", () => {
  beforeAll(async () => {
    await DatabaseSingleton.getInstance().connect();
  });

  afterAll(async () => {
    await DatabaseSingleton.getInstance().close();
  });

  it("traite une catégorie et un produit via la même interface", () => {
    const produit = new ProductLeaf({
      id: "p1",
      nom: "Tapis kilim",
      sku: "ART-1",
      prix: 120,
      stock: 4
    });
    const sousCategorie = new CategoryComposite("Tapis et kilims").add(produit);
    const categorie = new CategoryComposite("Artisanat").add(sousCategorie);

    const composants: CatalogComponent[] = [produit, sousCategorie, categorie];
    expect(composants.map((c) => c.countProducts())).toEqual([1, 1, 1]);
    expect(categorie.getChildren().length).toBe(1);
    expect(produit.getChildren()).toEqual([]);
    expect(categorie.display()).toContain("Artisanat");
    expect(produit.display()).toContain("Tapis kilim");
  });

  it("additionne récursivement les produits de l'arbre", () => {
    const categorie = new CategoryComposite("Artisanat");
    const deco = new CategoryComposite("Décoration");
    deco.add(new ProductLeaf({ id: "a", nom: "A", sku: "A", prix: 1, stock: 1 }));
    deco.add(new ProductLeaf({ id: "b", nom: "B", sku: "B", prix: 2, stock: 1 }));
    categorie.add(deco);
    categorie.add(new ProductLeaf({ id: "c", nom: "C", sku: "C", prix: 3, stock: 1 }));

    expect(categorie.countProducts()).toBe(3);
    expect(categorie.find("Décoration")?.countProducts()).toBe(2);
    expect(categorie.remove("Inconnue")).toBe(false);
  });

  it("construit l'arbre réel depuis MongoDB", async () => {
    const service = new CatalogService();
    const racine = await service.construireCatalogue(false);
    expect(racine.countProducts()).toBeGreaterThan(0);

    const json = racine.toJSON();
    expect(Array.isArray(json.enfants)).toBe(true);
    expect((json.enfants as unknown[]).length).toBeGreaterThanOrEqual(6);
    expect(racine.display()).toContain("Catalogue MEDINA");
  });
});
