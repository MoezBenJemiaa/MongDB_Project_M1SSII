import { Request, Response } from "express";
import { DashboardService } from "../services/DashboardService";

export class DashboardController {
  private readonly service = new DashboardService();

  vueEnsemble = async (_req: Request, res: Response) => {
    const resultat = await this.service.vueEnsemble();
    res.status(200).json({ success: true, data: resultat });
  };

  chiffreAffaires = async (req: Request, res: Response) => {
    const { year } = req.query as unknown as { year: number };
    const resultat = await this.service.chiffreAffaires(year);
    res.status(200).json({ success: true, data: resultat });
  };

  meilleursProduits = async (req: Request, res: Response) => {
    const { limit } = req.query as unknown as { limit: number };
    const resultat = await this.service.meilleursProduits(limit);
    res.status(200).json({ success: true, data: resultat });
  };

  meilleursVendeurs = async (req: Request, res: Response) => {
    const { limit } = req.query as unknown as { limit: number };
    const resultat = await this.service.meilleursVendeurs(limit);
    res.status(200).json({ success: true, data: resultat });
  };

  avis = async (_req: Request, res: Response) => {
    const resultat = await this.service.avis();
    res.status(200).json({ success: true, data: resultat });
  };

  commandes = async (_req: Request, res: Response) => {
    const resultat = await this.service.commandes();
    res.status(200).json({ success: true, data: resultat });
  };
}
