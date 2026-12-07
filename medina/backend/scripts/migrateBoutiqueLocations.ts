/**
 * MIGRATION 6 : coordonnées géographiques des boutiques (`vendeurs`).
 *
 * Constat sur la base réelle : les vendeurs possèdent déjà
 * `adresse.localisation` au format GeoJSON { type: "Point", coordinates: [lon, lat] }.
 * Cette structure existante est conservée (pas de second champ dupliqué).
 *
 * Pour chaque vendeur :
 *  1. coordonnées présentes et valides (en Tunisie) → on trace leur origine
 *     (`localisation_source: "jeu_de_donnees_medina"`) sans les modifier ;
 *  2. coordonnées absentes → géocodage de l'adresse EXACTE via Nominatim
 *     (OpenStreetMap) ; source et adresse formatée enregistrées ;
 *  3. géocodage impossible → `localisation_source: "non_resolue"` et
 *     AUCUNE coordonnée (rien n'est deviné ni approximé au centre-ville).
 *  4. coordonnées présentes mais invalides / hors Tunisie → signalées et
 *     traitées comme absentes (l'ancienne valeur est sauvegardée).
 *
 * Usage : npx tsx scripts/migrateBoutiqueLocations.ts [--dry-run] [--rollback]
 */
import { Document } from "mongodb";
import { DatabaseSingleton } from "../src/patterns/DatabaseSingleton";
import { ensureIndexes } from "../src/scripts/createIndexes";
import { geocoderAdresse } from "../src/services/GeocodingService";
import { arguments_, enregistrerMigration, executer, log, marquerRollback, sauvegarder, titre } from "./lib/migration";

const NOM = "005_localisation_boutiques";
const EN_TUNISIE = (lon: number, lat: number) => lat >= 30 && lat <= 37.6 && lon >= 7.4 && lon <= 11.7;

void executer(NOM, async () => {
  const vendeurs = DatabaseSingleton.getInstance().getDb().collection<Document>("vendeurs");

  if (arguments_.rollback) {
    await sauvegarder(`${NOM}_rollback`, ["vendeurs"]);
    // On retire uniquement ce que la migration a ajouté.
    const a = await vendeurs.updateMany(
      { "adresse.localisation_migration": true, "adresse.localisation_source": "nominatim-openstreetmap" },
      { $unset: { "adresse.localisation": "" } }
    );
    const ancienne = await vendeurs.find({ "adresse.localisation_avant_migration": { $exists: true } }).toArray();
    for (const v of ancienne) {
      await vendeurs.updateOne({ _id: v._id }, { $set: { "adresse.localisation": v.adresse.localisation_avant_migration } });
    }
    const b = await vendeurs.updateMany(
      { "adresse.localisation_migration": true },
      {
        $unset: {
          "adresse.localisation_source": "",
          "adresse.localisation_migration": "",
          "adresse.adresse_formatee": "",
          "adresse.localisation_date": "",
          "adresse.localisation_avant_migration": ""
        }
      }
    );
    log(`↩️ Coordonnées géocodées retirées : ${a.modifiedCount} · métadonnées retirées : ${b.modifiedCount}`);
    await marquerRollback(NOM, { geocodes_retires: a.modifiedCount, metadonnees: b.modifiedCount });
    return;
  }

  await sauvegarder(NOM, ["vendeurs"]);
  const liste = await vendeurs.find({}).toArray();
  const stats = { total: liste.length, deja_geolocalises: 0, deja_traces: 0, geocodes: 0, non_resolus: 0, invalides: 0 };

  for (const v of liste) {
    const loc = v.adresse?.localisation;
    const coords = loc?.type === "Point" && Array.isArray(loc.coordinates) ? loc.coordinates : null;
    const valides = coords && typeof coords[0] === "number" && typeof coords[1] === "number" && EN_TUNISIE(coords[0], coords[1]);

    if (valides) {
      stats.deja_geolocalises += 1;
      if (v.adresse.localisation_source) {
        stats.deja_traces += 1;
        continue;
      }
      if (!arguments_.dryRun) {
        await vendeurs.updateOne(
          { _id: v._id },
          { $set: { "adresse.localisation_source": "jeu_de_donnees_medina", "adresse.localisation_migration": true } }
        );
      }
      continue;
    }

    if (coords) {
      stats.invalides += 1;
      log(`⚠️ ${v._id} : coordonnées invalides ou hors Tunisie (${coords.join(", ")}) → sauvegardées puis regéocodées`);
    }
    if (v.adresse?.localisation_source === "non_resolue" && !arguments_.force) {
      stats.non_resolus += 1;
      continue;
    }

    const geo = v.adresse?.ville ? await geocoderAdresse(v.adresse) : null;
    if (geo) {
      stats.geocodes += 1;
      log(`📍 ${v._id} ${v.nom_boutique} → ${geo.latitude.toFixed(5)}, ${geo.longitude.toFixed(5)}`);
      if (!arguments_.dryRun) {
        await vendeurs.updateOne(
          { _id: v._id },
          {
            $set: {
              "adresse.localisation": { type: "Point", coordinates: [geo.longitude, geo.latitude] },
              "adresse.localisation_source": geo.source,
              "adresse.adresse_formatee": geo.adresse_formatee,
              "adresse.localisation_date": new Date(),
              "adresse.localisation_migration": true,
              ...(coords ? { "adresse.localisation_avant_migration": loc } : {})
            }
          }
        );
      }
    } else {
      stats.non_resolus += 1;
      log(`❔ ${v._id} ${v.nom_boutique ?? ""} : adresse non résolue, aucune coordonnée enregistrée`);
      if (!arguments_.dryRun) {
        await vendeurs.updateOne(
          { _id: v._id },
          {
            $set: { "adresse.localisation_source": "non_resolue", "adresse.localisation_migration": true },
            ...(coords ? { $unset: { "adresse.localisation": "" } } : {})
          }
        );
      }
    }
  }

  if (!arguments_.dryRun) await ensureIndexes(); // index 2dsphere

  titre("Vérification");
  const [avecCoords, sansCoords, horsTunisie] = await Promise.all([
    vendeurs.countDocuments({ "adresse.localisation.type": "Point" }),
    vendeurs.countDocuments({ "adresse.localisation": { $exists: false } }),
    vendeurs.countDocuments({
      "adresse.localisation.type": "Point",
      $nor: [{ "adresse.localisation": { $geoWithin: { $box: [[7.4, 30], [11.7, 37.6]] } } }]
    })
  ]);
  log(`Boutiques géolocalisées : ${avecCoords} · sans coordonnées : ${sansCoords} · hors Tunisie : ${horsTunisie}`);
  log("Statistiques :", stats);
  if (!arguments_.dryRun) await enregistrerMigration(NOM, { ...stats, avecCoords, sansCoords });
});
