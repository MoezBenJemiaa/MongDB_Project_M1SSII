import { Request, Response } from "express";
import { ProductService } from "../services/ProductService";
import { ProductQuery, ProductSearchQuery } from "../validators/schemas";

export class ProductController {
  private readonly service = new ProductService();

  lister = async (req: Request, res: Response) => {
    const resultat = await this.service.lister(req.query as unknown as ProductQuery);
    res.status(200).json({
      success: true,
      data: resultat.items,
      pagination: resultat.pagination
    });
  };

  rechercher = async (req: Request, res: Response) => {
    const resultat = await this.service.rechercher(
      req.query as unknown as ProductSearchQuery
    );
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

  avis = async (req: Request, res: Response) => {
    const { page, limit, tri } = req.query as unknown as {
      page: number;
      limit: number;
      tri: "date_desc" | "date_asc" | "note_desc" | "utile_desc";
    };
    const resultat = await this.service.avisProduit(req.params.id, page, limit, tri);
    res.status(200).json({
      success: true,
      data: resultat.items,
      pagination: resultat.pagination
    });
  };

  metadonnees = async (_req: Request, res: Response) => {
    const resultat = await this.service.metadonnees();
    res.status(200).json({ success: true, data: resultat });
  };
}
