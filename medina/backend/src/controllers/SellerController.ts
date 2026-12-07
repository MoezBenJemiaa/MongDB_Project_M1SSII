import { Request, Response } from "express";
import { SellerService } from "../services/SellerService";

export class SellerController {
  private readonly service = new SellerService();

  lister = async (req: Request, res: Response) => {
    const { page, limit, categorie, certifie, q } = req.query as unknown as {
      page: number;
      limit: number;
      categorie?: string;
      certifie?: boolean;
      q?: string;
    };
    const resultat = await this.service.lister({ categorie, certifie, q }, page, limit);
    res.status(200).json({
      success: true,
      data: resultat.items,
      pagination: resultat.pagination
    });
  };

  detail = async (req: Request, res: Response) => {
    const resultat = await this.service.detail(req.params.id);
    res.status(200).json({ success: true, data: resultat });
  };

  produits = async (req: Request, res: Response) => {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const resultat = await this.service.produitsDuVendeur(req.params.id, page ?? 1, limit ?? 12);
    res.status(200).json({
      success: true,
      data: resultat.items,
      vendeur: resultat.vendeur,
      pagination: resultat.pagination
    });
  };

  categories = async (_req: Request, res: Response) => {
    const resultat = await this.service.toutesCategories();
    res.status(200).json({ success: true, data: resultat.sort() });
  };
}
