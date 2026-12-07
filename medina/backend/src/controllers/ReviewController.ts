import { Request, Response } from "express";
import { ReviewService } from "../services/ReviewService";
import { CreateReviewInput } from "../validators/schemas";

export class ReviewController {
  private readonly service = new ReviewService();

  parProduit = async (req: Request, res: Response) => {
    const { page, limit, tri } = req.query as unknown as {
      page: number;
      limit: number;
      tri: "date_desc" | "date_asc" | "note_desc" | "utile_desc";
    };
    const resultat = await this.service.parProduit(req.params.productId, page, limit, tri);
    res.status(200).json({
      success: true,
      data: resultat.items,
      pagination: resultat.pagination
    });
  };

  creer = async (req: Request, res: Response) => {
    const resultat = await this.service.creer({ ...(req.body as CreateReviewInput), client_id: req.auth!.compte.ref_id! });
    res.status(201).json({
      success: true,
      message: "Avis publié et évaluation du produit mise à jour.",
      data: resultat
    });
  };

  derniers = async (req: Request, res: Response) => {
    const { limit } = req.query as unknown as { limit: number };
    const resultat = await this.service.derniers(limit ?? 6);
    res.status(200).json({ success: true, data: resultat });
  };
}
