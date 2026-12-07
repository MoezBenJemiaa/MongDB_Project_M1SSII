/**
 * Étape 1 de l'enrichissement des images produits.
 *
 * Interroge l'API publique de Wikimedia Commons pour chaque concept défini
 * dans concepts.ts, conserve uniquement les fichiers sous licence libre
 * (CC0, domaine public, CC BY, CC BY-SA), puis télécharge une miniature
 * dans scripts/images/cache/<concept>/ pour revue visuelle.
 *
 * Résultat : scripts/images/candidates.json (URL source, auteur, licence…).
 * Aucune écriture en base ici : la base n'est modifiée que par
 * migrateProductImages.ts, après revue de la sélection.
 *
 * Usage : npx tsx scripts/images/fetchCandidates.ts [conceptId…]
 */
import fs from "node:fs";
import path from "node:path";
import { CONCEPTS, ConceptImage } from "./concepts";

const API = "https://commons.wikimedia.org/w/api.php";
const USER_AGENT = "MedinaMarketStudentProject/1.0 (projet universitaire; usage pedagogique)";
const DOSSIER = path.join(__dirname);
const CACHE = path.join(DOSSIER, "cache");
const SORTIE = path.join(DOSSIER, "candidates.json");
const MAX_PAR_CONCEPT = 10;

export interface Candidat {
  concept: string;
  fichier: string; // titre Commons « File:… »
  page: string; // page de description Commons
  url_originale: string;
  url_miniature: string;
  largeur: number;
  hauteur: number;
  auteur: string;
  licence: string;
  licence_url?: string;
  local: string; // chemin relatif dans cache/
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

const nettoyerHtml = (texte = ""): string =>
  texte
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

const LICENCES_OK = /^(cc0|public domain|pd|cc by(-sa)? ?\d|cc-by(-sa)?-?\d|attribution)/i;

async function rechercher(requete: string) {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrnamespace: "6",
    gsrsearch: `${requete} filetype:bitmap`,
    gsrlimit: "40",
    prop: "imageinfo",
    iiprop: "url|extmetadata|mime|size",
    iiurlwidth: "960",
    origin: "*"
  });
  let reponse = await fetch(`${API}?${params}`, { headers: { "User-Agent": USER_AGENT } });
  // Limitation de débit de Commons : attente croissante avant d'abandonner la requête.
  for (let essai = 1; reponse.status === 429 && essai <= 4; essai += 1) {
    await pause(15000 * essai);
    reponse = await fetch(`${API}?${params}`, { headers: { "User-Agent": USER_AGENT } });
  }
  if (!reponse.ok) throw new Error(`Commons HTTP ${reponse.status}`);
  const json = (await reponse.json()) as {
    query?: { pages?: Record<string, { title: string; index: number; imageinfo?: Array<Record<string, unknown>> }> };
  };
  return Object.values(json.query?.pages ?? {}).sort((a, b) => a.index - b.index);
}

async function telecharger(url: string, destination: string) {
  for (let essai = 0; essai < 5; essai += 1) {
    const reponse = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (reponse.status === 429) {
      await pause(10000 * (essai + 1));
      continue;
    }
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    const type = reponse.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) throw new Error(`Type inattendu ${type}`);
    fs.writeFileSync(destination, Buffer.from(await reponse.arrayBuffer()));
    return;
  }
  throw new Error("HTTP 429 persistant");
}

async function traiterConcept(concept: ConceptImage, dejaVus: Set<string>): Promise<Candidat[]> {
  const retenus: Candidat[] = [];
  const dossier = path.join(CACHE, concept.id);
  fs.mkdirSync(dossier, { recursive: true });

  for (const requete of concept.recherches) {
    if (retenus.length >= MAX_PAR_CONCEPT) break;
    let pages;
    try {
      pages = await rechercher(requete);
    } catch (erreur) {
      console.warn(`  ⚠️ ${concept.id} « ${requete} » : ${(erreur as Error).message}`);
      continue;
    }
    await pause(3000);

    for (const page of pages) {
      if (retenus.length >= MAX_PAR_CONCEPT) break;
      const info = page.imageinfo?.[0] as
        | { mime: string; width: number; height: number; url: string; thumburl: string; descriptionurl: string; extmetadata: Record<string, { value: string }> }
        | undefined;
      if (!info || dejaVus.has(page.title)) continue;
      if (!/image\/(jpeg|png|webp)/.test(info.mime)) continue;
      if (info.width < 500 || info.height < 400) continue;
      const ratio = info.width / info.height;
      if (ratio > 2.2 || ratio < 0.45) continue;

      const meta = info.extmetadata ?? {};
      const licence = nettoyerHtml(meta.LicenseShortName?.value);
      if (!LICENCES_OK.test(licence)) continue;

      const texte = `${page.title} ${nettoyerHtml(meta.ImageDescription?.value)} ${nettoyerHtml(meta.ObjectName?.value)}`.toLowerCase();
      if (!concept.motsCles.some((mot) => texte.includes(mot.toLowerCase()))) continue;
      if (concept.exclus?.some((mot) => texte.includes(mot.toLowerCase()))) continue;

      const local = path.join(concept.id, `${String(retenus.length + 1).padStart(2, "0")}.jpg`);
      try {
        await telecharger(info.thumburl, path.join(CACHE, local));
        await pause(2500);
      } catch (erreur) {
        console.warn(`  ⚠️ téléchargement ${page.title} : ${(erreur as Error).message}`);
        continue;
      }

      dejaVus.add(page.title);
      retenus.push({
        concept: concept.id,
        fichier: page.title,
        page: info.descriptionurl,
        url_originale: info.url,
        url_miniature: info.thumburl,
        largeur: info.width,
        hauteur: info.height,
        auteur: nettoyerHtml(meta.Artist?.value) || "Auteur inconnu (voir page Commons)",
        licence,
        licence_url: meta.LicenseUrl?.value,
        local: local.replace(/\\/g, "/")
      });
    }
  }
  return retenus;
}

async function main() {
  const filtre = process.argv.slice(2);
  const existants: Candidat[] = fs.existsSync(SORTIE) ? JSON.parse(fs.readFileSync(SORTIE, "utf8")) : [];
  const concepts = filtre.length ? CONCEPTS.filter((c) => filtre.includes(c.id)) : CONCEPTS;

  // Les concepts relancés repartent de zéro, les autres sont conservés.
  const conserves = existants.filter((c) => !concepts.some((k) => k.id === c.concept));
  const dejaVus = new Set(conserves.map((c) => c.fichier));
  const resultat = [...conserves];

  for (const concept of concepts) {
    fs.rmSync(path.join(CACHE, concept.id), { recursive: true, force: true });
    const candidats = await traiterConcept(concept, dejaVus);
    resultat.push(...candidats);
    console.log(`${candidats.length >= 3 ? "✅" : "⚠️"} ${concept.id} : ${candidats.length} image(s)`);
    fs.writeFileSync(SORTIE, JSON.stringify(resultat, null, 2));
  }
  console.log(`Terminé : ${resultat.length} candidats → ${SORTIE}`);
}

main().catch((erreur) => {
  console.error(erreur);
  process.exit(1);
});
