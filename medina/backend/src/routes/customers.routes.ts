import { Router } from "express";
import { CustomerController } from "../controllers/CustomerController";
import { exiger, exigerAdmin, exigerClient, proprietaireOuAdmin } from "../middlewares/auth";
import { validate } from "../middlewares/validate";
import { asyncHandler } from "../utils/asyncHandler";
import {
  clientIdParamSchema,
  customerLookupSchema,
  historyQuerySchema
} from "../validators/schemas";
import { adressesClientSchema, profilClientSchema } from "../validators/accountSchemas";

const router = Router();
const controller = new CustomerController();

// Espace du client connecté.
router.get("/me", exigerClient, asyncHandler(controller.moi));
router.patch("/me", exigerClient, validate(profilClientSchema), asyncHandler(controller.majProfil));
router.put("/me/addresses", exigerClient, validate(adressesClientSchema), asyncHandler(controller.majAdresses));
router.get("/me/orders", exigerClient, validate(historyQuerySchema, "query"), asyncHandler(controller.mesCommandes));

// Recherche d'un client : réservée à l'administration.
router.get("/lookup", exigerAdmin, validate(customerLookupSchema, "query"), asyncHandler(controller.rechercher));
router.get(
  "/:id/orders",
  exiger(),
  validate(clientIdParamSchema, "params"),
  proprietaireOuAdmin("id"),
  validate(historyQuerySchema, "query"),
  asyncHandler(controller.commandes)
);
router.get(
  "/:id",
  exiger(),
  validate(clientIdParamSchema, "params"),
  proprietaireOuAdmin("id"),
  asyncHandler(controller.detail)
);

export default router;
