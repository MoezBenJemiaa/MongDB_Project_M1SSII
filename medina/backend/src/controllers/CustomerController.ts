import { Request, Response } from "express";
import { CustomerService } from "../services/CustomerService";

export class CustomerController {
  private readonly service = new CustomerService();

  detail = async (req: Request, res: Response) => {
    const resultat = await this.service.profil(req.params.id);
    res.status(200).json({ success: true, data: resultat });
  };

  commandes = async (req: Request, res: Response) => {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const resultat = await this.service.commandesClient(
      req.params.id,
      page ?? 1,
      limit ?? 10
    );
    res.status(200).json({
      success: true,
      data: resultat.items,
      pagination: resultat.pagination
    });
  };

  moi = async (req: Request, res: Response) => {
    const resultat = await this.service.profil(req.auth!.compte.ref_id!);
    res.status(200).json({ success: true, data: resultat });
  };

  mesCommandes = async (req: Request, res: Response) => {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const resultat = await this.service.commandesClient(req.auth!.compte.ref_id!, page ?? 1, limit ?? 10);
    res.status(200).json({ success: true, data: resultat.items, pagination: resultat.pagination });
  };

  majProfil = async (req: Request, res: Response) => {
    const client = await this.service.majProfil(req.auth!.compte.ref_id!, req.body);
    res.status(200).json({ success: true, message: "Profil mis à jour.", data: client });
  };

  majAdresses = async (req: Request, res: Response) => {
    const client = await this.service.majAdresses(req.auth!.compte.ref_id!, req.body.adresses);
    res.status(200).json({ success: true, message: "Adresses mises à jour.", data: client });
  };

  rechercher = async (req: Request, res: Response) => {
    const { q } = req.query as unknown as { q: string };
    const resultat = await this.service.rechercher(q);
    res.status(200).json({ success: true, data: resultat });
  };
}
