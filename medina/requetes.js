/**
 * ============================================================================
 *  MEDINA — JALON 2 : REQUÊTES MONGODB (MONGODB SHELL / mongosh)
 * ============================================================================
 *
 *  Base existante : medina
 *  Connexion     : mongodb://localhost:27017/medina
 *  Collections   : vendeurs, produits, clients, commandes, avis
 *
 *  IMPORTANT — MISE À JOUR :
 *  Les requêtes U1 à U6 modifient la base. Par sécurité, elles sont en
 *  DRY-RUN par défaut : elles affichent le nombre de documents ciblés sans
 *  rien modifier.
 *
 *  Pour les exécuter réellement, deux possibilités :
 *    1) Modifier la constante ci-dessous : FORCER_UPDATES = true
 *    2) Définir la variable d'environnement APPLIQUER_UPDATES=true
 *
 *  Windows PowerShell :
 *      $env:APPLIQUER_UPDATES="true"; npx mongosh "mongodb://localhost:27017/medina" --file requetes.js
 *  Linux / macOS :
 *      APPLIQUER_UPDATES=true mongosh "mongodb://localhost:27017/medina" --file requetes.js
 *
 *  Exemples de plans d'exécution (explain) :
 *      Windows : $env:AFFICHER_EXPLAIN="true"; npx mongosh ... --file requetes.js
 *      Linux   : AFFICHER_EXPLAIN=true mongosh ... --file requetes.js
 *
 *  Sauvegarde obligatoire avant toute mise à jour :
 *      mongodump --db medina --out ./backup_medina_2026-06-30
 *  Restauration :
 *      mongorestore ./backup_medina_2026-06-30
 *
 *  Exécution simple (lectures seules, mises à jour en simulation) :
 *      npx mongosh "mongodb://localhost:27017/medina" --file requetes.js
 *
 *  Les résultats sont CALCULÉS à l'exécution. Aucun résultat n'est simulé.
 * ============================================================================
 */

const db = connect("mongodb://localhost:27017/medina");

// Sécurité : false = simulation, true = exécution réelle des U1-U6.
// Peut aussi être activé par la variable d'environnement APPLIQUER_UPDATES=true.
const FORCER_UPDATES = false;
const APPLIQUER_UPDATES =
  FORCER_UPDATES ||
  (typeof process !== "undefined" && process.env
    ? process.env.APPLIQUER_UPDATES === "true"
    : false);

// Plans d'exécution : false par défaut pour garder une sortie lisible.
const AFFICHER_EXPLAIN =
  typeof process !== "undefined" && process.env
    ? process.env.AFFICHER_EXPLAIN === "true"
    : false;

const REFERENCE_30_06_2026 = new Date("2026-06-30T23:59:59.999Z");
const LIMITE_30_JOURS = new Date("2026-05-31T00:00:00.000Z"); // 30/06/2026 - 30 jours

// ============================================================================
//  OUTILS D'AFFICHAGE
// ============================================================================

function titre(identifiant, libelle, objectif) {
  print("\n============================================================");
  print(`${identifiant} — ${libelle}`);
  print("============================================================");
  print(`Objectif : ${objectif}`);
}

function explicationOperateurs(texte) {
  print(`Opérateurs : ${texte}`);
}

function afficherResultat(label, valeur) {
  print(`\n${label}`);
  printjson(valeur);
}

/** Parcourt récursivement un plan pour lister les index réellement utilisés. */
function collecterIndex(stage, indexes) {
  const trouves = indexes || [];
  if (!stage || typeof stage !== "object") return trouves;
  if (stage.indexName && !trouves.includes(stage.indexName)) {
    trouves.push(stage.indexName);
  }
  collecterIndex(stage.inputStage, trouves);
  // MongoDB 8 encapsule parfois le plan du moteur « slot-based » dans queryPlan.
  collecterIndex(stage.queryPlan, trouves);
  if (Array.isArray(stage.inputStages)) {
    stage.inputStages.forEach((enfant) => collecterIndex(enfant, trouves));
  }
  return trouves;
}

function resumeExecution(nom, stats, planComplet, documentsFinaux) {
  const executionStages = stats?.executionStages || {};
  const indexes = collecterIndex(
    planComplet?.queryPlanner?.winningPlan || executionStages
  );
  print(`\n[explain] ${nom}`);
  printjson({
    nReturned: stats?.nReturned ?? null,
    executionTimeMillis: stats?.executionTimeMillis ?? null,
    totalKeysExamined: stats?.totalKeysExamined ?? null,
    totalDocsExamined: stats?.totalDocsExamined ?? null,
    documentsFinaux: documentsFinaux ?? null,
    indexUtilises: indexes.length > 0 ? indexes : ["AUCUN (COLLSCAN)"]
  });
}

function explainFind(nom, collection, filtre, tri, limite) {
  if (!AFFICHER_EXPLAIN) return;
  try {
    const plan = db[collection]
      .find(filtre)
      .sort(tri || {})
      .limit(limite || 10)
      .explain("executionStats");
    resumeExecution(nom, plan.executionStats, plan);
  } catch (e) {
    print(`[explain] indisponible : ${e.message}`);
  }
}

function explainAggregation(nom, collection, pipeline) {
  if (!AFFICHER_EXPLAIN) return;
  try {
    const plan = db[collection].explain("executionStats").aggregate(pipeline);
    // Deux formats possibles selon la version du serveur :
    //  - { queryPlanner, executionStats } (format moderne)
    //  - { stages: [{ $cursor: { queryPlanner, executionStats } }, ...] } (format historique)
    let curseur = plan;
    if (Array.isArray(plan.stages)) {
      const etapeCurseur = plan.stages.find((etape) => etape.$cursor);
      if (etapeCurseur) curseur = etapeCurseur.$cursor;
    }
    // Le plan d'agrégation ne fournit que les statistiques du curseur initial
    // (avant $group/$limit). On exécute le pipeline pour connaître le nombre
    // exact de documents réellement produits au final.
    const documentsFinaux = db[collection].aggregate(pipeline).toArray().length;
    resumeExecution(
      nom,
      curseur.executionStats || plan.executionStats || curseur,
      curseur,
      documentsFinaux
    );
  } catch (e) {
    print(`[explain] indisponible : ${e.message}`);
  }
}

/**
 * Exécute une mise à jour de façon sûre.
 * Affiche le nombre de documents ciblés puis, uniquement si
 * APPLIQUER_UPDATES=true, matchedCount et modifiedCount.
 */
function executerMiseAJour(nom, collection, filtre, update, options) {
  const opts = options || {};
  const cibles = db[collection].countDocuments(filtre);
  print(`\n${nom} — documents ciblés : ${cibles}`);

  if (!APPLIQUER_UPDATES) {
    print("⏸  DRY-RUN : aucune modification appliquée.");
    print("   Relancez avec APPLIQUER_UPDATES=true pour exécuter réellement.");
    return { acknowledged: true, matchedCount: 0, modifiedCount: 0, dryRun: true };
  }

  const resultat =
    opts.mode === "one"
      ? db[collection].updateOne(filtre, update, opts.options || {})
      : db[collection].updateMany(filtre, update, opts.options || {});

  printjson({
    acknowledged: resultat.acknowledged,
    matchedCount: resultat.matchedCount,
    modifiedCount: resultat.modifiedCount,
    upsertedId: resultat.upsertedId || null
  });
  return resultat;
}

print("╔══════════════════════════════════════════════════════════════╗");
print("║        MEDINA — REQUÊTES MONGODB (R1-R10, U1-U6, A1-A13)     ║");
print("╚══════════════════════════════════════════════════════════════╝");
print(`Base : ${db.getName()} | Mode mises à jour : ${APPLIQUER_UPDATES ? "RÉEL" : "DRY-RUN"}`);
print("Rappel : exécuter d'abord le script createIndexes du backend pour la recherche plein texte.");

// ============================================================================
//  SECTION A — NIVEAU 1 : REQUÊTES DE RECHERCHE
// ============================================================================

// ----------------------------------------------------------------------------
// R1 — Les 10 produits artisanaux actifs les plus chers
// ----------------------------------------------------------------------------
titre(
  "R1",
  "Top 10 des produits artisanaux actifs les plus chers",
  "Lister les 10 produits de la catégorie Artisanat, actifs, triés par prix décroissant, avec nom, sous-catégorie et prix."
);
explicationOperateurs(
  "$match (via find), $sort, $limit, projection d'inclusion {nom, sous_categorie, prix}. " +
  "Le filtre actif:true exclut les produits masqués."
);
afficherResultat(
  "Résultat R1 :",
  db.produits
    .find(
      { categorie: "Artisanat", actif: true },
      { _id: 0, nom: 1, sous_categorie: 1, prix: 1 }
    )
    .sort({ prix: -1 })
    .limit(10)
    .toArray()
);
print("Structure attendue : tableau de 10 documents { nom, sous_categorie, prix }.");
explainFind("R1", "produits", { categorie: "Artisanat", actif: true }, { prix: -1 }, 10);

// ----------------------------------------------------------------------------
// R2 — Nombre de clients ayant au moins une adresse à Sfax
// ----------------------------------------------------------------------------
titre(
  "R2",
  "Clients possédant une adresse à Sfax",
  "Compter les clients dont au moins une adresse du tableau adresses a pour ville Sfax (insensible à la casse)."
);
explicationOperateurs(
  "$elemMatch exige qu'UN élément du tableau adresses satisfasse ville:/^sfax$/i. " +
  "countDocuments évite de charger les documents."
);
const r2 = db.clients.countDocuments({
  adresses: { $elemMatch: { ville: { $regex: "^sfax$", $options: "i" } } }
});
afficherResultat("Résultat R2 (nombre de clients) :", { clients_avec_adresse_sfax: r2 });
print("Structure attendue : un objet { clients_avec_adresse_sfax: <entier> }.");

// ----------------------------------------------------------------------------
// R3 — Produits en stock, 50-150 DT, tag « fait main », tri prix croissant
// ----------------------------------------------------------------------------
titre(
  "R3",
  "Produits « fait main » entre 50 et 150 DT en stock",
  "Sélectionner les produits disponibles, dont le prix est compris entre 50 et 150 DT inclus, portant le tag « fait main », puis les trier du moins cher au plus cher."
);
explicationOperateurs(
  "$gte/$lte pour la plage de prix, égalité sur tableau tags (MongoDB matche un élément), " +
  "stock:{$gt:0} pour la disponibilité, $sort:{prix:1}."
);
afficherResultat(
  "Résultat R3 :",
  db.produits
    .find(
      {
        stock: { $gt: 0 },
        prix: { $gte: 50, $lte: 150 },
        tags: "fait main"
      },
      { _id: 0, nom: 1, prix: 1, stock: 1, sous_categorie: 1, tags: 1 }
    )
    .sort({ prix: 1 })
    .toArray()
);
print("Structure attendue : liste triée par prix croissant ; chaque prix ∈ [50,150].");
explainFind(
  "R3",
  "produits",
  { stock: { $gt: 0 }, prix: { $gte: 50, $lte: 150 }, tags: "fait main" },
  { prix: 1 },
  50
);

// ----------------------------------------------------------------------------
// R4 — Commandes livrées en décembre 2025
// ----------------------------------------------------------------------------
titre(
  "R4",
  "Commandes livrées en décembre 2025",
  "Compter les commandes au statut « livree » dont la date_commande est comprise entre le 01/12/2025 00:00 UTC et le 01/01/2026 00:00 UTC (borne haute exclue)."
);
explicationOperateurs(
  "$gte / $lt pour des bornes de date exactes, sans inclure janvier 2026. " +
  "Les dates sont stockées en BSON Date (UTC)."
);
const r4 = db.commandes.countDocuments({
  statut: "livree",
  date_commande: {
    $gte: new Date("2025-12-01T00:00:00.000Z"),
    $lt: new Date("2026-01-01T00:00:00.000Z")
  }
});
afficherResultat("Résultat R4 :", { commandes_livrees_decembre_2025: r4 });
print("Structure attendue : { commandes_livrees_decembre_2025: <entier> }.");

// ----------------------------------------------------------------------------
// R5 — Produits Mode avec variante XL et au moins 5 pièces
// ----------------------------------------------------------------------------
titre(
  "R5",
  "Produits Mode avec variante XL en stock (≥ 5)",
  "Trouver les produits de catégorie Mode ayant une variante taille XL avec stock >= 5 et n'afficher QUE la variante correspondante."
);
explicationOperateurs(
  "$elemMatch filtre le tableau variantes ; $filter conserve uniquement la variante XL ; " +
  "$project restructure la sortie. Les deux étapes utilisent le même critère taille:'XL'."
);
afficherResultat(
  "Résultat R5 :",
  db.produits
    .aggregate([
      {
        $match: {
          categorie: "Mode",
          variantes: { $elemMatch: { taille: "XL", stock: { $gte: 5 } } }
        }
      },
      {
        $project: {
          _id: 0,
          nom: 1,
          prix: 1,
          variante_xl: {
            $first: {
              $filter: {
                input: "$variantes",
                as: "v",
                cond: { $and: [{ $eq: ["$$v.taille", "XL"] }, { $gte: ["$$v.stock", 5] }] }
              }
            }
          }
        }
      }
    ])
    .toArray()
);
print("Structure attendue : { nom, prix, variante_xl:{taille,couleur,stock} }.");
explainFind(
  "R5",
  "produits",
  { categorie: "Mode", variantes: { $elemMatch: { taille: "XL", stock: { $gte: 5 } } } },
  {},
  20
);

// ----------------------------------------------------------------------------
// R6 — Produits portant À LA FOIS les tags « fait main » et « cadeau »
// ----------------------------------------------------------------------------
titre(
  "R6",
  "Produits portant les deux tags « fait main » et « cadeau »",
  "Compter les produits dont le tableau tags contient simultanément les deux valeurs."
);
explicationOperateurs(
  "$all:[...] exige que tous les éléments indiqués soient présents dans le tableau."
);
const r6 = db.produits.countDocuments({ tags: { $all: ["fait main", "cadeau"] } });
afficherResultat("Résultat R6 :", { produits_fait_main_et_cadeau: r6 });
print("Structure attendue : { produits_fait_main_et_cadeau: <entier> }.");

// ----------------------------------------------------------------------------
// R7 — Clients sans numéro de téléphone
// ----------------------------------------------------------------------------
titre(
  "R7",
  "Clients sans téléphone",
  "Compter les clients dont telephone est absent, null ou vide."
);
explicationOperateurs(
  "$or + $exists:false + null + chaîne vide couvrent les trois représentations possibles d'un champ facultatif."
);
const r7 = db.clients.countDocuments({
  $or: [
    { telephone: { $exists: false } },
    { telephone: null },
    { telephone: "" }
  ]
});
afficherResultat("Résultat R7 :", { clients_sans_telephone: r7 });
print("Structure attendue : { clients_sans_telephone: <entier> }.");

// ----------------------------------------------------------------------------
// R8 — Produits dont le nom contient « kilim » (insensible à la casse)
// ----------------------------------------------------------------------------
titre(
  "R8",
  "Produits « kilim »",
  "Rechercher les produits dont le nom contient kilim, sans tenir compte de la casse."
);
explicationOperateurs(
  "$regex avec l'option i (case-insensitive). L'index texte n'est pas nécessaire pour une sous-chaîne simple."
);
const r8 = db.produits
  .find(
    { nom: { $regex: "kilim", $options: "i" } },
    { _id: 0, nom: 1, prix: 1, categorie: 1, sous_categorie: 1 }
  )
  .sort({ nom: 1 })
  .toArray();
afficherResultat("Résultat R8 :", r8);
print("Structure attendue : liste de produits dont le nom contient « kilim ».");
explainFind("R8", "produits", { nom: { $regex: "kilim", $options: "i" } }, { nom: 1 }, 50);

// ----------------------------------------------------------------------------
// R9 — Commandes contenant au moins 4 lignes
// ----------------------------------------------------------------------------
titre(
  "R9",
  "Commandes avec au moins 4 lignes d'articles",
  "Compter les commandes dont le tableau lignes contient 4 éléments ou plus."
);
explicationOperateurs(
  "$expr permet d'utiliser $size dans un filtre de find ($size n'est pas autorisé directement dans un filtre classique)."
);
const r9 = db.commandes.countDocuments({
  $expr: { $gte: [{ $size: "$lignes" }, 4] }
});
afficherResultat("Résultat R9 :", { commandes_avec_au_moins_4_lignes: r9 });
print("Structure attendue : { commandes_avec_au_moins_4_lignes: <entier> }.");

// ----------------------------------------------------------------------------
// R10 — Top 5 clients « or », abonnés newsletter, les plus de points
// ----------------------------------------------------------------------------
titre(
  "R10",
  "Top 5 clients fidélité Or abonnés à la newsletter",
  "Parmi les clients de niveau or et abonnés à la newsletter, retourner les 5 ayant le plus de points de fidélité."
);
explicationOperateurs(
  "$match sur champs imbriqués, $sort multi-clés points décroissants puis nom, $limit 5, $project pour la lisibilité."
);
afficherResultat(
  "Résultat R10 :",
  db.clients
    .find(
      { "fidelite.niveau": "or", "preferences.newsletter": true },
      {
        _id: 1,
        prenom: 1,
        nom: 1,
        email: 1,
        "fidelite.niveau": 1,
        "fidelite.points": 1,
        "preferences.newsletter": 1
      }
    )
    .sort({ "fidelite.points": -1, nom: 1 })
    .limit(5)
    .toArray()
);
print("Structure attendue : 5 clients { _id, prenom, nom, fidelite:{niveau:'or',points} }.");
explainFind(
  "R10",
  "clients",
  { "fidelite.niveau": "or", "preferences.newsletter": true },
  { "fidelite.points": -1, nom: 1 },
  5
);

// ============================================================================
//  SECTION B — NIVEAU 2 : REQUÊTES DE MISE À JOUR
// ============================================================================
print("\n\n╔══════════════════════════════════════════════════════════════╗");
print("║  SECTION B — MISES À JOUR (DRY-RUN PAR DÉFAUT)              ║");
print("╚══════════════════════════════════════════════════════════════╝");

// ----------------------------------------------------------------------------
// U1 — Augmenter de 5 % le prix des produits Samsung
// ----------------------------------------------------------------------------
titre(
  "U1",
  "Augmentation de 5 % des produits Samsung",
  "Multiplier par 1.05 le prix de tous les produits dont la marque réelle est Samsung (caracteristiques.marque)."
);
explicationOperateurs(
  "$mul est un opérateur de mise à jour atomique : prix = prix * 1.05. " +
  "Le filtre utilise la marque réelle, pas une simple recherche sur le nom."
);
print("\nAperçu avant modification (3 produits Samsung) :");
printjson(
  db.produits
    .find(
      { "caracteristiques.marque": { $regex: "^samsung$", $options: "i" } },
      { _id: 0, nom: 1, prix: 1, "caracteristiques.marque": 1 }
    )
    .limit(3)
    .toArray()
);
executerMiseAJour(
  "U1",
  "produits",
  { "caracteristiques.marque": { $regex: "^samsung$", $options: "i" } },
  { $mul: { prix: 1.05 } }
);
print("Après exécution réelle, vérifier : prix_apres = prix_avant × 1.05.");

// ----------------------------------------------------------------------------
// U2 — Ajouter le tag « promo-ete » aux produits en promotion ≥ 30 %
// ----------------------------------------------------------------------------
titre(
  "U2",
  "Ajout du tag « promo-ete » aux promotions ≥ 30 %",
  "Ajouter promo-ete au tableau tags des produits dont promotion.pourcentage >= 30, sans créer de doublon."
);
explicationOperateurs(
  "$addToSet ajoute une valeur uniquement si elle n'existe pas déjà (idempotent)."
);
executerMiseAJour(
  "U2",
  "produits",
  { "promotion.pourcentage": { $gte: 30 } },
  { $addToSet: { tags: "promo-ete" } }
);
print("Après exécution, le tag « promo-ete » doit apparaître une seule fois par produit.");

// ----------------------------------------------------------------------------
// U3 — Annuler les commandes en attente depuis plus de 30 jours
// ----------------------------------------------------------------------------
titre(
  "U3",
  "Annulation des commandes en attente depuis plus de 30 jours",
  "Au 30/06/2026, annuler les commandes encore « en_attente » dont la date_commande est antérieure au 31/05/2026, et ajouter l'événement dans historique_statuts."
);
explicationOperateurs(
  "$concatArrays ajoute un événement à l'historique sans écraser les précédents. " +
  "L'update pipeline permet de recalculer statut et historique en une seule opération atomique."
);
executerMiseAJour(
  "U3",
  "commandes",
  {
    statut: "en_attente",
    date_commande: { $lt: LIMITE_30_JOURS }
  },
  [
    {
      $set: {
        statut: "annulee",
        historique_statuts: {
          $concatArrays: [
            "$historique_statuts",
            [
              {
                statut: "annulee",
                date: REFERENCE_30_06_2026,
                commentaire:
                  "Annulation automatique : commande en attente depuis plus de 30 jours (référence 30/06/2026)"
              }
            ]
          ]
        }
      }
    }
  ]
);
print("Borne appliquée : date_commande < 2026-05-31T00:00:00Z.");

// ----------------------------------------------------------------------------
// U4 — Créer ou mettre à jour le vendeur V061 (upsert unique)
// ----------------------------------------------------------------------------
titre(
  "U4",
  "Upsert du vendeur V061",
  "Créer le vendeur V061 s'il n'existe pas, sinon mettre à jour sa fiche, en une seule opération upsert respectant le schéma vendeurs."
);
explicationOperateurs(
  "$set + upsert:true : si le filtre _id:'V061' ne trouve rien, MongoDB insère le document ; sinon il met à jour les champs. " +
  "Il n'existe aucun V061 dans le jeu de données source (V001 à V060) : les valeurs ci-dessous sont une fiche neutre de démonstration, à remplacer par les informations réelles du vendeur."
);
const vendeurV061 = {
  nom_boutique: "Vendeur V061",
  categories: [],
  adresse: {
    rue: "À compléter",
    ville: "Tunis",
    gouvernorat: "Tunis",
    code_postal: "1000",
    localisation: { type: "Point", coordinates: [10.1817, 36.80745] }
  },
  contact: {
    email: "v061@medina-market.tn",
    telephone: "+216 00 000 000"
  },
  date_inscription: new Date(),
  certifie: false,
  taux_commission: 0.1
};
executerMiseAJour(
  "U4",
  "vendeurs",
  { _id: "V061" },
  { $set: vendeurV061 },
  { mode: "one", options: { upsert: true } }
);
print("Après exécution réelle : matchedCount=0 + upsertedId='V061' à la première création, puis matchedCount=1.");

// ----------------------------------------------------------------------------
// U5 — Supprimer les promotions expirées au 30/06/2026
// ----------------------------------------------------------------------------
titre(
  "U5",
  "Suppression des promotions expirées au 30/06/2026",
  "Retirer le sous-document promotion lorsque sa date_fin est antérieure ou égale à la fin de journée du 30/06/2026."
);
explicationOperateurs(
  "$unset supprime le champ promotion sans toucher aux autres champs. " +
  "$lte inclut les promotions expirant exactement le 30/06/2026."
);
executerMiseAJour(
  "U5",
  "produits",
  { "promotion.date_fin": { $lte: REFERENCE_30_06_2026 } },
  { $unset: { promotion: "" } }
);
print("Les produits sans promotion ou avec une date future ne sont pas modifiés.");

// ----------------------------------------------------------------------------
// U6 — Décrémenter d'une unité le stock de la variante M d'un produit Mode
// ----------------------------------------------------------------------------
titre(
  "U6",
  "Décrément d'une unité de la variante M (produit Mode)",
  "Choisir un produit Mode dont la variante M a du stock, puis décrémenter atomiquement la variante M ET le stock total d'une unité, sans jamais passer sous zéro."
);
explicationOperateurs(
  "$elemMatch + stock >= 1 garantissent qu'il reste une unité. " +
  "$inc décrémente stock et variantes.$[v].stock dans le même update. arrayFilters cible la taille M. " +
  "La condition stock:{$gte:1} empêche tout stock négatif."
);
const produitModeM = db.produits.findOne({
  categorie: "Mode",
  actif: true,
  stock: { $gte: 1 },
  variantes: { $elemMatch: { taille: "M", stock: { $gte: 1 } } }
});
if (produitModeM) {
  print(`Produit sélectionné : ${produitModeM.nom} (${produitModeM._id})`);
  printjson({
    stock_total_avant: produitModeM.stock,
    variante_M_avant: produitModeM.variantes.find((v) => v.taille === "M")
  });
  executerMiseAJour(
    "U6",
    "produits",
    {
      _id: produitModeM._id,
      stock: { $gte: 1 },
      variantes: { $elemMatch: { taille: "M", stock: { $gte: 1 } } }
    },
    {
      $inc: {
        stock: -1,
        "variantes.$[v].stock": -1
      }
    },
    { mode: "one", options: { arrayFilters: [{ "v.taille": "M" }] } }
  );
} else {
  print("Aucun produit Mode avec une variante M en stock : aucune mise à jour.");
}

// ============================================================================
//  SECTION C — NIVEAU 3 : AGRÉGATIONS
// ============================================================================
print("\n\n╔══════════════════════════════════════════════════════════════╗");
print("║  SECTION C — AGRÉGATIONS (A1 à A13)                          ║");
print("╚══════════════════════════════════════════════════════════════╝");

// ----------------------------------------------------------------------------
// A1 — Nombre de produits et prix moyen par catégorie
// ----------------------------------------------------------------------------
titre(
  "A1",
  "Nombre de produits et prix moyen par catégorie",
  "Regrouper les produits par categorie et calculer le nombre de produits ainsi que le prix moyen."
);
explicationOperateurs(
  "$group avec _id:'$categorie', $sum:1 et $avg:'$prix'. $sort ordonne par nombre décroissant."
);
const a1 = db.produits
  .aggregate([
    {
      $group: {
        _id: "$categorie",
        nombre_produits: { $sum: 1 },
        prix_moyen: { $avg: "$prix" }
      }
    },
    {
      $project: {
        _id: 0,
        categorie: "$_id",
        nombre_produits: 1,
        prix_moyen: { $round: ["$prix_moyen", 3] }
      }
    },
    { $sort: { nombre_produits: -1 } }
  ])
  .toArray();
afficherResultat("Résultat A1 :", a1);
print("Structure attendue : { categorie, nombre_produits, prix_moyen } par catégorie.");

// ----------------------------------------------------------------------------
// A2 — Chiffre d'affaires mensuel 2025 (commandes livrées uniquement)
// ----------------------------------------------------------------------------
titre(
  "A2",
  "Chiffre d'affaires mensuel 2025 (livrées)",
  "Calculer le CA et le nombre de commandes livrées par mois pour l'année 2025, en utilisant montant_total."
);
explicationOperateurs(
  "$match restreint statut:'livree' et l'année 2025, $group par mois ($month), $sum et $avg, $sort chronologique."
);
const pipelineA2 = [
  {
    $match: {
      statut: "livree",
      date_commande: {
        $gte: new Date("2025-01-01T00:00:00.000Z"),
        $lt: new Date("2026-01-01T00:00:00.000Z")
      }
    }
  },
  {
    $group: {
      _id: { mois: { $month: "$date_commande" } },
      chiffre_affaires: { $sum: "$montant_total" },
      commandes: { $sum: 1 },
      panier_moyen: { $avg: "$montant_total" }
    }
  },
  { $sort: { "_id.mois": 1 } },
  {
    $project: {
      _id: 0,
      mois: "$_id.mois",
      chiffre_affaires: { $round: ["$chiffre_affaires", 3] },
      commandes: 1,
      panier_moyen: { $round: ["$panier_moyen", 3] }
    }
  }
];
afficherResultat("Résultat A2 :", db.commandes.aggregate(pipelineA2).toArray());
print("Structure attendue : 12 lignes maximum { mois, chiffre_affaires, commandes, panier_moyen }.");
explainAggregation("A2", "commandes", pipelineA2);

// ----------------------------------------------------------------------------
// A3 — Top 10 des produits les plus vendus (quantité)
// ----------------------------------------------------------------------------
titre(
  "A3",
  "Top 10 des produits les plus vendus",
  "Dépiler les lignes des commandes livrées, sommer les quantités par produit et joindre la fiche produit pour le nom et le prix actuel."
);
explicationOperateurs(
  "$unwind:'$lignes' transforme chaque ligne en document, $group par lignes.produit_id, " +
  "$sum des quantités, $sort, $limit. $lookup + $convert joint les _id ObjectId des produits à partir de l'identifiant texte historique."
);
const pipelineA3 = [
  { $match: { statut: "livree" } },
  { $unwind: "$lignes" },
  {
    $group: {
      _id: "$lignes.produit_id",
      nom_historique: { $first: "$lignes.nom" },
      sku: { $first: "$lignes.sku" },
      quantite_vendue: { $sum: "$lignes.quantite" },
      chiffre_affaires: {
        $sum: { $multiply: ["$lignes.quantite", "$lignes.prix_unitaire"] }
      }
    }
  },
  { $sort: { quantite_vendue: -1 } },
  { $limit: 10 },
  {
    $lookup: {
      from: "produits",
      let: { pid: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: {
              $eq: [
                "$_id",
                { $convert: { input: "$$pid", to: "objectId", onError: null, onNull: null } }
              ]
            }
          }
        },
        { $project: { nom: 1, prix: 1, categorie: 1 } }
      ],
      as: "produit"
    }
  },
  { $unwind: { path: "$produit", preserveNullAndEmptyArrays: true } },
  {
    $project: {
      _id: 0,
      produit_id: "$_id",
      nom: { $ifNull: ["$produit.nom", "$nom_historique"] },
      sku: 1,
      quantite_vendue: 1,
      chiffre_affaires: { $round: ["$chiffre_affaires", 3] },
      prix_actuel: "$produit.prix"
    }
  }
];
afficherResultat("Résultat A3 :", db.commandes.aggregate(pipelineA3).toArray());
print("Structure attendue : top 10 { produit_id, nom, sku, quantite_vendue, chiffre_affaires }.");
explainAggregation("A3", "commandes", pipelineA3);

// ----------------------------------------------------------------------------
// A4 — CA et commission des 5 meilleurs vendeurs
// ----------------------------------------------------------------------------
titre(
  "A4",
  "CA et commission des 5 meilleurs vendeurs",
  "Calculer le CA des lignes livrées par vendeur, joindre la fiche vendeur pour le nom de boutique et le taux de commission, puis calculer la commission plateforme."
);
explicationOperateurs(
  "$unwind des lignes, $group par vendeur_id, $lookup vers vendeurs, $multiply CA × taux_commission, $sort et $limit 5."
);
const a4 = db.commandes
  .aggregate([
    { $match: { statut: "livree" } },
    { $unwind: "$lignes" },
    {
      $group: {
        _id: "$lignes.vendeur_id",
        chiffre_affaires: {
          $sum: { $multiply: ["$lignes.quantite", "$lignes.prix_unitaire"] }
        },
        quantite_vendue: { $sum: "$lignes.quantite" },
        commandes: { $addToSet: "$_id" }
      }
    },
    {
      $lookup: {
        from: "vendeurs",
        localField: "_id",
        foreignField: "_id",
        as: "vendeur"
      }
    },
    { $unwind: { path: "$vendeur", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        vendeur_id: "$_id",
        nom_boutique: { $ifNull: ["$vendeur.nom_boutique", "$_id"] },
        certifie: { $ifNull: ["$vendeur.certifie", false] },
        taux_commission: { $ifNull: ["$vendeur.taux_commission", 0] },
        chiffre_affaires: { $round: ["$chiffre_affaires", 3] },
        commission_plateforme: {
          $round: [
            { $multiply: ["$chiffre_affaires", { $ifNull: ["$vendeur.taux_commission", 0] }] },
            3
          ]
        },
        quantite_vendue: 1,
        nombre_commandes: { $size: "$commandes" }
      }
    },
    { $sort: { chiffre_affaires: -1 } },
    { $limit: 5 }
  ])
  .toArray();
afficherResultat("Résultat A4 :", a4);
print("Structure attendue : 5 vendeurs { nom_boutique, chiffre_affaires, commission_plateforme, ... }.");

// ----------------------------------------------------------------------------
// A5 — Panier moyen par niveau de fidélité
// ----------------------------------------------------------------------------
titre(
  "A5",
  "Panier moyen par niveau de fidélité",
  "Joindre chaque commande à son client, regrouper par fidelite.niveau et calculer le montant moyen des commandes."
);
explicationOperateurs(
  "$lookup clients + $unwind, $group par '$client.fidelite.niveau', $avg du montant_total. " +
  "Les commandes de tous statuts sont prises en compte ; le nombre de commandes est affiché pour contextualiser."
);
const a5 = db.commandes
  .aggregate([
    {
      $lookup: {
        from: "clients",
        localField: "client_id",
        foreignField: "_id",
        as: "client"
      }
    },
    { $unwind: "$client" },
    {
      $group: {
        _id: "$client.fidelite.niveau",
        nombre_commandes: { $sum: 1 },
        panier_moyen: { $avg: "$montant_total" },
        total_depense: { $sum: "$montant_total" }
      }
    },
    {
      $project: {
        _id: 0,
        niveau_fidelite: "$_id",
        nombre_commandes: 1,
        panier_moyen: { $round: ["$panier_moyen", 3] },
        total_depense: { $round: ["$total_depense", 3] }
      }
    },
    { $sort: { panier_moyen: -1 } }
  ])
  .toArray();
afficherResultat("Résultat A5 :", a5);
print("Structure attendue : { niveau_fidelite, nombre_commandes, panier_moyen, total_depense }.");

// ----------------------------------------------------------------------------
// A6 — Note moyenne et nombre d'avis par catégorie de produit
// ----------------------------------------------------------------------------
titre(
  "A6",
  "Note moyenne et nombre d'avis par catégorie",
  "Joindre les avis aux produits, regrouper par catégorie de produit et calculer la note moyenne et le nombre d'avis."
);
explicationOperateurs(
  "$lookup avis → produits (produit_id vers _id), $unwind, $group par produit.categorie, $avg note et $sum 1."
);
const a6 = db.avis
  .aggregate([
    {
      $lookup: {
        from: "produits",
        localField: "produit_id",
        foreignField: "_id",
        as: "produit"
      }
    },
    { $unwind: "$produit" },
    {
      $group: {
        _id: "$produit.categorie",
        nombre_avis: { $sum: 1 },
        note_moyenne: { $avg: "$note" }
      }
    },
    {
      $project: {
        _id: 0,
        categorie: "$_id",
        nombre_avis: 1,
        note_moyenne: { $round: ["$note_moyenne", 2] }
      }
    },
    { $sort: { note_moyenne: -1 } }
  ])
  .toArray();
afficherResultat("Résultat A6 :", a6);
print("Structure attendue : { categorie, nombre_avis, note_moyenne }.");

// ----------------------------------------------------------------------------
// A7 — Délai moyen de livraison par transporteur
// ----------------------------------------------------------------------------
titre(
  "A7",
  "Délai moyen de livraison par transporteur",
  "Pour les commandes livrées disposant des deux dates, calculer la différence date_livraison - date_commande en jours et moyenner par transporteur."
);
explicationOperateurs(
  "$subtract de deux dates renvoie des millisecondes ; division par 86 400 000 pour obtenir des jours. " +
  "$ifNull gère les transporteurs absents sans perdre les commandes."
);
const a7 = db.commandes
  .aggregate([
    {
      $match: {
        statut: "livree",
        "livraison.date_livraison": { $type: "date" },
        date_commande: { $type: "date" }
      }
    },
    {
      $project: {
        transporteur: { $ifNull: ["$livraison.transporteur", "Non renseigné"] },
        delai_jours: {
          $divide: [
            { $subtract: ["$livraison.date_livraison", "$date_commande"] },
            86400000
          ]
        }
      }
    },
    {
      $group: {
        _id: "$transporteur",
        nombre_livraisons: { $sum: 1 },
        delai_moyen_jours: { $avg: "$delai_jours" },
        delai_max_jours: { $max: "$delai_jours" },
        delai_min_jours: { $min: "$delai_jours" }
      }
    },
    {
      $project: {
        _id: 0,
        transporteur: "$_id",
        nombre_livraisons: 1,
        delai_moyen_jours: { $round: ["$delai_moyen_jours", 2] },
        delai_min_jours: { $round: ["$delai_min_jours", 2] },
        delai_max_jours: { $round: ["$delai_max_jours", 2] }
      }
    },
    { $sort: { delai_moyen_jours: 1 } }
  ])
  .toArray();
afficherResultat("Résultat A7 :", a7);
print("Structure attendue : { transporteur, nombre_livraisons, delai_moyen_jours, min, max }.");

// ----------------------------------------------------------------------------
// A8 — Répartition des produits par tranche de prix
// ----------------------------------------------------------------------------
titre(
  "A8",
  "Distribution des produits par tranche de prix",
  "Classer les produits dans les tranches 0-50, 50-100, 100-250, 250-500, 500-1000 et 1000+ DT."
);
explicationOperateurs(
  "$bucket découpe selon des bornes numériques (borne basse incluse, borne haute exclue) ; default capture 1000+. " +
  "$sum et $avg complètent la distribution."
);
const a8 = db.produits
  .aggregate([
    {
      $bucket: {
        groupBy: "$prix",
        boundaries: [0, 50, 100, 250, 500, 1000],
        default: "1000+",
        output: {
          nombre_produits: { $sum: 1 },
          prix_moyen: { $avg: "$prix" },
          stock_total: { $sum: "$stock" }
        }
      }
    },
    {
      $project: {
        _id: 0,
        tranche: {
          $switch: {
            branches: [
              { case: { $eq: ["$_id", 0] }, then: "0-50 DT" },
              { case: { $eq: ["$_id", 50] }, then: "50-100 DT" },
              { case: { $eq: ["$_id", 100] }, then: "100-250 DT" },
              { case: { $eq: ["$_id", 250] }, then: "250-500 DT" },
              { case: { $eq: ["$_id", 500] }, then: "500-1000 DT" }
            ],
            default: "1000 DT et +"
          }
        },
        nombre_produits: 1,
        prix_moyen: { $round: ["$prix_moyen", 3] },
        stock_total: 1
      }
    }
  ])
  .toArray();
afficherResultat("Résultat A8 :", a8);
print("Convention : [borne basse, borne haute[ ; 1000 DT inclus dans la dernière tranche.");

// ----------------------------------------------------------------------------
// A9 — Produits actifs tagués « cadeau » : total + catégories + tranches
// ----------------------------------------------------------------------------
titre(
  "A9",
  "Analyse des produits actifs « cadeau » en une agrégation",
  "Pour les produits actifs portant le tag cadeau, retourner le total, la répartition par catégorie et la répartition par tranche de prix."
);
explicationOperateurs(
  "$match puis $facet exécute plusieurs sous-pipelines sur le même flux : " +
  "un $count global, un $group par catégorie et un $bucket par prix."
);
const a9 = db.produits
  .aggregate([
    { $match: { actif: true, tags: "cadeau" } },
    {
      $facet: {
        total: [{ $count: "nombre_produits" }],
        par_categorie: [
          { $group: { _id: "$categorie", nombre_produits: { $sum: 1 } } },
          { $sort: { nombre_produits: -1 } },
          { $project: { _id: 0, categorie: "$_id", nombre_produits: 1 } }
        ],
        par_tranche_prix: [
          {
            $bucket: {
              groupBy: "$prix",
              boundaries: [0, 50, 100, 250, 500, 1000],
              default: "1000+",
              output: { nombre_produits: { $sum: 1 } }
            }
          },
          { $project: { _id: 0, tranche: "$_id", nombre_produits: 1 } }
        ]
      }
    },
    {
      $project: {
        total: { $ifNull: [{ $first: "$total.nombre_produits" }, 0] },
        par_categorie: 1,
        par_tranche_prix: 1
      }
    }
  ])
  .toArray();
afficherResultat("Résultat A9 :", a9);
print("Structure attendue : [{ total, par_categorie:[...], par_tranche_prix:[...] }].");

// ----------------------------------------------------------------------------
// A10 — Clients n'ayant jamais passé de commande
// ----------------------------------------------------------------------------
titre(
  "A10",
  "Clients n'ayant jamais commandé",
  "Compter les clients sans aucune commande associée dans la collection commandes."
);
explicationOperateurs(
  "$lookup avec localField _id / foreignField client_id, puis $match sur tableau vide ($size:0), $count."
);
const a10 = db.clients
  .aggregate([
    {
      $lookup: {
        from: "commandes",
        localField: "_id",
        foreignField: "client_id",
        as: "commandes_client"
      }
    },
    { $match: { commandes_client: { $size: 0 } } },
    { $count: "clients_sans_commande" }
  ])
  .toArray();
afficherResultat("Résultat A10 :", a10);
print("Structure attendue : [{ clients_sans_commande: <entier> }] (tableau vide si aucun).");

// ----------------------------------------------------------------------------
// A11 — Taux d'annulation par mode de paiement
// ----------------------------------------------------------------------------
titre(
  "A11",
  "Taux d'annulation par mode de paiement",
  "Pour chaque mode de paiement, calculer le nombre total de commandes, le nombre annulé et le taux d'annulation en pourcentage."
);
explicationOperateurs(
  "$group par paiement.mode, $sum conditionnel avec $cond pour compter les annulées, " +
  "$divide × 100 puis $round. $sort met en évidence les risques."
);
const a11 = db.commandes
  .aggregate([
    {
      $group: {
        _id: "$paiement.mode",
        nombre_commandes: { $sum: 1 },
        commandes_annulees: {
          $sum: { $cond: [{ $eq: ["$statut", "annulee"] }, 1, 0] }
        }
      }
    },
    {
      $project: {
        _id: 0,
        mode_paiement: "$_id",
        nombre_commandes: 1,
        commandes_annulees: 1,
        taux_annulation_pct: {
          $round: [
            {
              $multiply: [
                { $divide: ["$commandes_annulees", "$nombre_commandes"] },
                100
              ]
            },
            2
          ]
        }
      }
    },
    { $sort: { taux_annulation_pct: -1 } }
  ])
  .toArray();
afficherResultat("Résultat A11 :", a11);
print(
  "Lecture : un taux élevé pour paiement_a_la_livraison est attendu (pas de prépaiement, " +
  "annulation au moment de la réception). Le prépaiement (carte, e-dinar, virement) réduit l'engagement."
);

// ----------------------------------------------------------------------------
// A12 — Vérifier la cohérence evaluation produit ↔ avis réels
// ----------------------------------------------------------------------------
titre(
  "A12",
  "Contrôle de cohérence des évaluations dénormalisées",
  "Comparer evaluation.moyenne / evaluation.nb_avis stockés dans produits avec la moyenne et le nombre réels d'avis de la collection avis."
);
explicationOperateurs(
  "$lookup produits → avis, $avg et $size, $round à 2 décimales, $match sur écart > 0.01. " +
  "Un tableau vide signifie que la dénormalisation est cohérente."
);
const a12 = db.produits
  .aggregate([
    {
      $lookup: {
        from: "avis",
        localField: "_id",
        foreignField: "produit_id",
        as: "avis_reels"
      }
    },
    {
      $addFields: {
        moyenne_reelle: { $round: [{ $avg: "$avis_reels.note" }, 2] },
        nombre_reel: { $size: "$avis_reels" },
        moyenne_stockee: { $round: [{ $ifNull: ["$evaluation.moyenne", 0] }, 2] },
        nombre_stocke: { $ifNull: ["$evaluation.nb_avis", 0] }
      }
    },
    {
      $addFields: {
        ecart_moyenne: {
          $abs: [{ $subtract: ["$moyenne_stockee", { $ifNull: ["$moyenne_reelle", 0] }] }]
        },
        ecart_nombre: { $abs: [{ $subtract: ["$nombre_stocke", "$nombre_reel"] }] }
      }
    },
    {
      $match: {
        $or: [
          { ecart_moyenne: { $gt: 0.01 } },
          { ecart_nombre: { $gt: 0 } }
        ]
      }
    },
    {
      $project: {
        _id: 0,
        produit_id: "$_id",
        nom: 1,
        evaluation_stockee: {
          moyenne: "$moyenne_stockee",
          nb_avis: "$nombre_stocke"
        },
        evaluation_reelle: {
          moyenne: { $ifNull: ["$moyenne_reelle", 0] },
          nb_avis: "$nombre_reel"
        },
        ecart_moyenne: 1,
        ecart_nombre: 1
      }
    },
    { $sort: { ecart_moyenne: -1 } }
  ])
  .toArray();
afficherResultat("Résultat A12 (incohérences) :", a12);
print(
  a12.length === 0
    ? "✅ Aucune incohérence : la moyenne et le nombre d'avis stockés correspondent aux avis réels."
    : `⚠️ ${a12.length} produit(s) présentent un écart de dénormalisation.`
);

// ----------------------------------------------------------------------------
// A13 — Les trois mois les plus actifs, toutes années confondues
// ----------------------------------------------------------------------------
titre(
  "A13",
  "Les trois mois les plus actifs (toutes années)",
  "Compter les commandes par année et mois, puis identifier les trois combinaisons année/mois les plus actives et le CA associé."
);
explicationOperateurs(
  "$group par {annee:$year, mois:$month}, $sum, $sort sur le nombre de commandes, $limit 3, $project lisible."
);
const a13 = db.commandes
  .aggregate([
    {
      $group: {
        _id: {
          annee: { $year: "$date_commande" },
          mois: { $month: "$date_commande" }
        },
        nombre_commandes: { $sum: 1 },
        chiffre_affaires: {
          $sum: {
            $cond: [{ $eq: ["$statut", "livree"] }, "$montant_total", 0]
          }
        }
      }
    },
    { $sort: { nombre_commandes: -1 } },
    { $limit: 3 },
    {
      $project: {
        _id: 0,
        annee: "$_id.annee",
        mois: "$_id.mois",
        nombre_commandes: 1,
        chiffre_affaires_livrees: { $round: ["$chiffre_affaires", 3] }
      }
    }
  ])
  .toArray();
afficherResultat("Résultat A13 :", a13);
print("Structure attendue : 3 lignes { annee, mois, nombre_commandes, chiffre_affaires_livrees }.");

// ============================================================================
//  FIN DU SCRIPT
// ============================================================================
print("\n\n============================================================");
print("FIN — Toutes les requêtes R1-R10, U1-U6 et A1-A13 ont été exécutées.");
print(`Mises à jour : ${APPLIQUER_UPDATES ? "APPLIQUÉES" : "NON APPLIQUÉES (DRY-RUN)"}.`);
print("Pour appliquer réellement : modifier FORCER_UPDATES=true dans ce fichier");
print("ou définir APPLIQUER_UPDATES=true dans l'environnement avant de lancer mongosh.");
print("============================================================");
