import { Request, Response } from "express";
import { CatalogService } from "../patterns/composite/CatalogService";
import { MarketplaceService } from "../services/admin/MarketplaceService";

export class CatalogController {
  private readonly service = new CatalogService();
  private readonly marketplace = new MarketplaceService();

  /** Vitrine de l'accueil : produits et boutiques mis en avant par l'administration. */
  vitrine = async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: await this.marketplace.vitrine() });
  };

  arbre = async (_req: Request, res: Response) => {
    const catalogue = await this.service.construireCatalogue(false);
    res.status(200).json({
      success: true,
      data: catalogue.toJSON()
    });
  };
}
