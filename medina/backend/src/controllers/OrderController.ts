import { Request, Response } from "express";
import { OrderService } from "../services/OrderService";
import { ApiError } from "../utils/ApiError";
import { CreateOrderInput } from "../validators/schemas";

export class OrderController {
  private readonly service = new OrderService();

  creer = async (req: Request, res: Response) => {
    // Le client de la commande est TOUJOURS celui de la session (jamais le body).
    const clientId = req.auth!.compte.ref_id!;
    const commande = await this.service.creer({ ...(req.body as CreateOrderInput), client_id: clientId });
    res.status(201).json({
      success: true,
      message: "Commande créée avec succès.",
      data: commande
    });
  };

  parClient = async (req: Request, res: Response) => {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const resultat = await this.service.historiqueClient(
      req.params.clientId,
      page ?? 1,
      limit ?? 10
    );
    res.status(200).json({
      success: true,
      data: resultat.items,
      pagination: resultat.pagination
    });
  };

  detail = async (req: Request, res: Response) => {
    const resultat = await this.service.detail(req.params.id);
    const compte = req.auth!.compte;
    const autorise =
      compte.role === "admin" ||
      (compte.role === "client" && resultat.commande.client_id === compte.ref_id) ||
      (compte.role === "vendeur" && resultat.commande.lignes.some((l) => l.vendeur_id === compte.ref_id));
    if (!autorise) throw ApiError.forbidden("Cette commande ne vous appartient pas.");
    res.status(200).json({ success: true, data: resultat });
  };
}
