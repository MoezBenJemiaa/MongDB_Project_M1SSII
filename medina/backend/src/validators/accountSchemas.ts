import { z } from "zod";
import { adresseSchema } from "./schemas";

export const profilClientSchema = z.object({
  prenom: z.string().trim().min(2).max(60).optional(),
  nom: z.string().trim().min(2).max(60).optional(),
  telephone: z
    .string()
    .trim()
    .regex(/^(\+?[0-9 ]{8,20})?$/, "Numéro de téléphone invalide")
    .nullable()
    .optional(),
  newsletter: z.boolean().optional(),
  categories: z.array(z.string().trim().min(1).max(60)).max(10).optional()
});

export const adressesClientSchema = z.object({
  adresses: z.array(adresseSchema).max(10)
});
