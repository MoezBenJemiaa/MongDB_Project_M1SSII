import { Router } from "express";
import { z } from "zod";
import { BoutiqueController } from "../controllers/BoutiqueController";
import { validate } from "../middlewares/validate";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();
const controller = new BoutiqueController();

const vide = (v: unknown) => (v === "" || v === undefined || v === null ? undefined : v);
const query = z.object({
  ville: z.preprocess(vide, z.string().trim().max(60).optional()),
  categorie: z.preprocess(vide, z.string().trim().max(80).optional()),
  q: z.preprocess(vide, z.string().trim().max(120).optional()),
  certifie: z.preprocess((v) => (v === "true" ? true : v === "false" ? false : undefined), z.boolean().optional())
});

router.get("/filters", asyncHandler(controller.filtres));
router.get("/", validate(query, "query"), asyncHandler(controller.lister));

export default router;
