/**
 * MIGRATION 5 : images réelles pour tous les produits.
 *
 * Constat : les URL d'origine (`cdn.medina-market.example`) ne sont pas
 * résolvables et 387 produits n'ont aucune image.
 *
 * Étapes :
 *  1. candidats Wikimedia Commons (licences libres) récupérés par
 *     scripts/images/fetchCandidates.ts, puis revus visuellement ;
 *     les images rejetées sont listées dans scripts/images/selection.json ;
 *  2. chaque image retenue est convertie en WebP 800 px (sharp) et copiée dans
 *     frontend/public/images/produits/ : plus de dépendance à un lien externe ;
 *  3. chaque produit reçoit, selon son type (concepts.ts), une image principale
 *     et jusqu'à deux images secondaires, réparties pour éviter qu'un même
 *     visuel soit utilisé partout ;
 *  4. `images` (champ existant) reçoit les chemins locaux ; `images_meta`
 *     stocke source, auteur, licence et page d'origine (attribution) ;
 *     les URL d'origine sont conservées dans `images_origine` pour le rollback.
 *
 * Une image d'origine est CONSERVÉE si son hôte répond réellement avec une image.
 *
 * Usage : npx tsx scripts/migrateProductImages.ts [--dry-run] [--force] [--rollback]
 */
import dns from "node:dns/promises";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { DatabaseSingleton } from "../src/patterns/DatabaseSingleton";
import { Produit } from "../src/types/models";
import { conceptPour, CONCEPTS } from "./images/concepts";
import type { Candidat } from "./images/fetchCandidates";
import { arguments_, enregistrerMigration, executer, log, marquerRollback, RACINE_PROJET, sauvegarder, titre } from "./lib/migration";

const NOM = "004_images_produits";
const VERSION = "wikimedia_v1";
const DOSSIER_IMAGES = path.join(__dirname, "images");
const CACHE = path.join(DOSSIER_IMAGES, "cache");
const PUBLIC = path.join(RACINE_PROJET, "frontend", "public", "images", "produits");
const URL_PUBLIQUE = "/images/produits";

interface MetaImage {
  url: string;
  alt: string;
  source: string;
  auteur: string;
  licence: string;
  licence_url?: string;
  page_source: string;
}

type ProduitImage = Produit & {
  images_meta?: MetaImage[];
  images_origine?: string[] | null;
  image_migration?: string;
};

/** Vérifie qu'une image d'origine est réellement accessible (DNS + HEAD image/*). */
const cacheHotes = new Map<string, boolean>();
async function imageValide(url: string): Promise<boolean> {
  try {
    const hote = new URL(url).hostname;
    if (!cacheHotes.has(hote)) {
      try {
        await dns.lookup(hote);
        cacheHotes.set(hote, true);
      } catch {
        cacheHotes.set(hote, false);
      }
    }
    if (!cacheHotes.get(hote)) return false;
    const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(5000) });
    return r.ok && (r.headers.get("content-type") ?? "").startsWith("image/");
  } catch {
    return false;
  }
}

async function preparerBibliotheque(): Promise<Map<string, MetaImage[]>> {
  const candidats: Candidat[] = JSON.parse(fs.readFileSync(path.join(DOSSIER_IMAGES, "candidates.json"), "utf8"));
  const selection = JSON.parse(fs.readFileSync(path.join(DOSSIER_IMAGES, "selection.json"), "utf8")) as { exclus: string[] };
  const exclus = new Set(selection.exclus);
  fs.mkdirSync(PUBLIC, { recursive: true });

  const bibliotheque = new Map<string, MetaImage[]>();
  for (const c of candidats) {
    if (exclus.has(c.local)) continue;
    const source = path.join(CACHE, c.local);
    if (!fs.existsSync(source)) continue;
    const nomFichier = c.local.replace("/", "-").replace(/\.\w+$/, ".webp");
    const destination = path.join(PUBLIC, nomFichier);
    // Régénère le WebP si le candidat en cache a changé depuis (concept relancé).
    const perime = !fs.existsSync(destination) || fs.statSync(destination).mtimeMs < fs.statSync(source).mtimeMs;
    if (perime && !arguments_.dryRun) {
      await sharp(source).rotate().resize({ width: 800, height: 800, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toFile(destination);
    }
    const concept = CONCEPTS.find((k) => k.id === c.concept)!;
    const liste = bibliotheque.get(c.concept) ?? [];
    liste.push({
      url: `${URL_PUBLIQUE}/${nomFichier}`,
      alt: concept.alt,
      source: "Wikimedia Commons",
      auteur: c.auteur.slice(0, 300),
      licence: c.licence,
      ...(c.licence_url ? { licence_url: c.licence_url } : {}),
      page_source: c.page
    });
    bibliotheque.set(c.concept, liste);
  }
  return bibliotheque;
}

async function rollback() {
  const produits = DatabaseSingleton.getInstance().getDb().collection<ProduitImage>("produits");
  await sauvegarder(`${NOM}_rollback`, ["produits"]);
  const avecOrigine = await produits.updateMany({ image_migration: VERSION, images_origine: { $type: "array" } }, [
    { $set: { images: "$images_origine" } },
    { $unset: ["images_origine", "images_meta", "image_migration"] }
  ]);
  const sansOrigine = await produits.updateMany(
    { image_migration: VERSION },
    { $unset: { images: "", images_origine: "", images_meta: "", image_migration: "" } }
  );
  log(`↩️ Produits restaurés : ${avecOrigine.modifiedCount} (images d'origine) + ${sansOrigine.modifiedCount} (sans image à l'origine)`);
  await marquerRollback(NOM, { restaures: avecOrigine.modifiedCount + sansOrigine.modifiedCount });
}

async function appliquer() {
  const produits = DatabaseSingleton.getInstance().getDb().collection<ProduitImage>("produits");
  titre("Préparation de la bibliothèque d'images");
  const bibliotheque = await preparerBibliotheque();
  for (const concept of CONCEPTS) {
    const n = bibliotheque.get(concept.id)?.length ?? 0;
    if (n < 2) log(`⚠️ concept « ${concept.id} » : ${n} image(s) seulement`);
  }
  log(`${[...bibliotheque.values()].reduce((s, l) => s + l.length, 0)} images retenues pour ${bibliotheque.size} concepts`);

  await sauvegarder(NOM, ["produits"]);
  const filtre = arguments_.force ? {} : { image_migration: { $ne: VERSION } };
  const liste = await produits.find(filtre).sort({ sku: 1 }).toArray();
  titre(`${liste.length} produit(s) à traiter`);

  const rang = new Map<string, number>();
  const stats = { traites: 0, images_origine_conservees: 0, sans_concept: 0, sans_image_disponible: 0 };

  for (const p of liste) {
    const concept = conceptPour(p.nom);
    const images = concept ? bibliotheque.get(concept.id) ?? [] : [];
    if (!concept) stats.sans_concept += 1;
    if (images.length === 0) {
      stats.sans_image_disponible += 1;
      // Produit migré auparavant dont les images ont depuis été écartées : on restaure l'état d'origine.
      if (p.image_migration === VERSION && !arguments_.dryRun) {
        const origine = p.images_origine;
        await produits.updateOne(
          { _id: p._id },
          Array.isArray(origine)
            ? { $set: { images: origine }, $unset: { images_origine: "", images_meta: "", image_migration: "" } }
            : { $unset: { images: "", images_origine: "", images_meta: "", image_migration: "" } }
        );
      }
      log(`❔ ${p.sku} « ${p.nom} » : aucune image correspondante (repli visuel côté frontend)`);
      continue;
    }

    // Répartition : produits successifs d'un même type → visuels différents.
    const i = rang.get(concept!.id) ?? 0;
    rang.set(concept!.id, i + 1);
    const choisies = [0, 1, 2].map((k) => images[(i + k) % images.length]).filter((v, idx, arr) => arr.findIndex((x) => x.url === v.url) === idx);
    const metas = choisies.map((m) => ({ ...m, alt: `${p.nom} — ${m.alt.toLowerCase()} (photo représentative)` }));

    const origine = p.image_migration === VERSION ? p.images_origine ?? null : p.images ?? null;
    const originesValides: string[] = [];
    for (const url of origine ?? []) if (await imageValide(url)) originesValides.push(url);
    if (originesValides.length) stats.images_origine_conservees += 1;

    const urls = [...originesValides, ...metas.map((m) => m.url)].slice(0, 4);
    if (!arguments_.dryRun) {
      await produits.updateOne(
        { _id: p._id },
        {
          $set: {
            images: urls,
            images_meta: metas,
            images_origine: origine,
            image_migration: VERSION
          }
        }
      );
    }
    stats.traites += 1;
  }

  titre("Vérification");
  const [total, avecImages, locales] = await Promise.all([
    produits.countDocuments(),
    produits.countDocuments({ "images.0": { $exists: true } }),
    produits.countDocuments({ "images.0": { $regex: /^\/images\/produits\// } })
  ]);
  // Chaque chemin local référencé doit exister sur disque.
  const chemins = (await produits.distinct("images")) as string[];
  const manquants = chemins.filter((u) => u.startsWith(URL_PUBLIQUE) && !fs.existsSync(path.join(PUBLIC, path.basename(u))));
  log(`Produits : ${total} · avec image : ${avecImages} · image locale principale : ${locales}`);
  log(`Fichiers distincts référencés : ${chemins.length} · fichiers manquants : ${manquants.length}`);
  log("Statistiques :", stats);
  if (manquants.length && !arguments_.dryRun) throw new Error(`Fichiers manquants : ${manquants.slice(0, 5).join(", ")}`);
  if (!arguments_.dryRun) await enregistrerMigration(NOM, { ...stats, total, avecImages, fichiers: chemins.length });
}

void executer(NOM, arguments_.rollback ? rollback : appliquer);
