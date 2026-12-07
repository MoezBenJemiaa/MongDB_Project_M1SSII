/**
 * Géocodage d'adresses de boutiques via Nominatim (OpenStreetMap).
 *
 * Utilisé uniquement quand une boutique n'a PAS de coordonnées (création ou
 * changement d'adresse sans latitude/longitude saisies). Aucune coordonnée
 * n'est inventée : en cas d'échec ou de résultat hors Tunisie, on renvoie null.
 * Politique Nominatim respectée : 1 requête/seconde, User-Agent identifié.
 */
const USER_AGENT = "MedinaMarketStudentProject/1.0 (projet universitaire)";
let derniereRequete = 0;

export interface ResultatGeocodage {
  latitude: number;
  longitude: number;
  adresse_formatee: string;
  precision: "adresse" | "ville";
  source: "nominatim-openstreetmap";
}

const DANS_TUNISIE = (lat: number, lon: number) => lat >= 30 && lat <= 37.6 && lon >= 7.4 && lon <= 11.7;

async function interroger(q: string): Promise<{ lat: string; lon: string; display_name: string } | null> {
  const attente = derniereRequete + 1100 - Date.now();
  if (attente > 0) await new Promise((r) => setTimeout(r, attente));
  derniereRequete = Date.now();

  const params = new URLSearchParams({ q, format: "jsonv2", limit: "1", countrycodes: "tn" });
  const controleur = new AbortController();
  const minuterie = setTimeout(() => controleur.abort(), 8000);
  try {
    const reponse = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "fr" },
      signal: controleur.signal
    });
    if (!reponse.ok) return null;
    const json = (await reponse.json()) as Array<{ lat: string; lon: string; display_name: string }>;
    return json[0] ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(minuterie);
  }
}

export async function geocoderAdresse(adresse: {
  rue?: string;
  ville: string;
  code_postal?: string;
  gouvernorat?: string;
}): Promise<ResultatGeocodage | null> {
  if (process.env.NODE_ENV === "test" || process.env.GEOCODAGE_DESACTIVE === "true") return null;

  const complete = [adresse.rue, adresse.code_postal, adresse.ville, "Tunisie"].filter(Boolean).join(", ");
  const exact = await interroger(complete);
  if (exact) {
    const lat = Number(exact.lat);
    const lon = Number(exact.lon);
    if (DANS_TUNISIE(lat, lon)) {
      return { latitude: lat, longitude: lon, adresse_formatee: exact.display_name, precision: "adresse", source: "nominatim-openstreetmap" };
    }
  }
  return null;
}
