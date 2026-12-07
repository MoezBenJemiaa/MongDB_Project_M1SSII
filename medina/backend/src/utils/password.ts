import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { env } from "../config/env";

/**
 * Hachage des mots de passe avec bcrypt (sel aléatoire intégré au hash,
 * facteur de coût configurable via BCRYPT_ROUNDS).
 * Aucun mot de passe n'est jamais stocké ni journalisé en clair.
 */
export const hacherMotDePasse = (motDePasse: string, rounds = env.BCRYPT_ROUNDS) =>
  bcrypt.hash(motDePasse, rounds);

export const verifierMotDePasse = (motDePasse: string, hash: string) =>
  bcrypt.compare(motDePasse, hash);

// Hash factice : utilisé quand l'e-mail n'existe pas pour garder un temps de
// réponse comparable et ne pas révéler l'existence d'un compte.
let hashFactice: string | null = null;
export const comparaisonFactice = async (motDePasse: string) => {
  hashFactice ??= await bcrypt.hash(crypto.randomBytes(16).toString("hex"), env.BCRYPT_ROUNDS);
  await bcrypt.compare(motDePasse, hashFactice);
};

/** Règles minimales pour un nouveau mot de passe choisi par l'utilisateur. */
export const politiqueMotDePasse = (motDePasse: string): string | null => {
  if (motDePasse.length < 8) return "Le mot de passe doit contenir au moins 8 caractères.";
  if (motDePasse.length > 128) return "Le mot de passe est trop long (128 caractères maximum).";
  if (!/[A-Za-zÀ-ÿ]/.test(motDePasse) || !/\d/.test(motDePasse)) {
    return "Le mot de passe doit contenir au moins une lettre et un chiffre.";
  }
  return null;
};

/** Mot de passe temporaire robuste (réinitialisation par un administrateur). */
export const motDePasseTemporaire = (): string => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const octets = crypto.randomBytes(14);
  let resultat = "";
  for (const octet of octets) resultat += alphabet[octet % alphabet.length];
  return `${resultat.slice(0, 7)}-${resultat.slice(7)}9`;
};

/** Jeton de session opaque (256 bits) et son empreinte stockée en base. */
export const nouveauJetonSession = () => {
  const jeton = crypto.randomBytes(32).toString("base64url");
  return { jeton, empreinte: empreinteJeton(jeton) };
};

export const empreinteJeton = (jeton: string) =>
  crypto.createHash("sha256").update(jeton).digest("hex");
