import { z } from "zod";
import { adresseSchema } from "./schemas";

const email = z.string().trim().toLowerCase().email("Adresse e-mail invalide").max(160);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Mot de passe requis").max(128),
  remember: z.boolean().optional().default(false)
});

export const registerSchema = z.object({
  prenom: z.string().trim().min(2).max(60),
  nom: z.string().trim().min(2).max(60),
  email,
  password: z.string().min(8, "8 caractères minimum").max(128),
  telephone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{8,20}$/, "Numéro de téléphone invalide")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  date_naissance: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date au format AAAA-MM-JJ")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  adresse: adresseSchema.omit({ libelle: true, par_defaut: true }).optional(),
  newsletter: z.boolean().optional()
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8, "8 caractères minimum").max(128)
});

export type RegisterInput = z.infer<typeof registerSchema>;
