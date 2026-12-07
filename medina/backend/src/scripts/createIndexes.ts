import { IndexDescription } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";

/**
 * Index créés pour les requêtes réelles de l'application.
 *
 * Chaque index est justifié :
 *  - produits : catalogue filtré (catégorie, prix, tag, stock, vendeur),
 *    tri par date, recherche plein texte, promotions actives ;
 *  - avis : avis d'un produit triés par date + va-et-vient client ;
 *  - commandes : historique client, suivi par statut, statistiques par mode
 *    de paiement et période ;
 *  - clients : connexion/recherche par e-mail, classement fidélité ;
 *  - vendeurs : filtre par catégorie et certification.
 */
const INDEX_A_CREER: Array<{ collection: string; indexes: IndexDescription[] }> = [
  {
    collection: "produits",
    indexes: [
      {
        key: { actif: 1, categorie: 1, prix: 1 },
        name: "produits_actif_categorie_prix",
        background: true
      },
      {
        key: { actif: 1, prix: 1 },
        name: "produits_actif_prix",
        background: true
      },
      {
        key: { tags: 1 },
        name: "produits_tags",
        background: true
      },
      {
        key: { actif: 1, stock: 1 },
        name: "produits_actif_stock",
        background: true
      },
      {
        key: { vendeur_id: 1, actif: 1 },
        name: "produits_vendeur_actif",
        background: true
      },
      {
        key: { "promotion.date_fin": 1, "promotion.pourcentage": 1 },
        name: "produits_promotion",
        background: true
      },
      {
        key: { date_ajout: -1 },
        name: "produits_date_ajout",
        background: true
      },
      {
        key: { categorie: 1, sous_categorie: 1, nom: 1 },
        name: "produits_arbre_catalogue",
        background: true
      },
      {
        key: { nom: "text", description: "text", tags: "text" },
        name: "produits_text",
        background: true,
        default_language: "french",
        weights: { nom: 10, tags: 5, description: 1 }
      }
    ]
  },
  {
    collection: "avis",
    indexes: [
      {
        key: { produit_id: 1, date: -1 },
        name: "avis_produit_date",
        background: true
      },
      {
        key: { client_id: 1, date: -1 },
        name: "avis_client_date",
        background: true
      },
      {
        key: { note: -1, date: -1 },
        name: "avis_note_date",
        background: true
      }
    ]
  },
  {
    collection: "commandes",
    indexes: [
      {
        key: { client_id: 1, date_commande: -1 },
        name: "commandes_client_date",
        background: true
      },
      {
        key: { statut: 1, date_commande: -1 },
        name: "commandes_statut_date",
        background: true
      },
      {
        key: { "paiement.mode": 1, statut: 1 },
        name: "commandes_paiement_statut",
        background: true
      },
      {
        key: { date_commande: -1 },
        name: "commandes_date",
        background: true
      },
      {
        key: { "lignes.produit_id": 1 },
        name: "commandes_ligne_produit",
        background: true
      },
      {
        key: { numero: 1 },
        name: "commandes_numero_unique",
        unique: true,
        background: true
      }
    ]
  },
  {
    collection: "clients",
    indexes: [
      {
        key: { email: 1 },
        name: "clients_email_unique",
        unique: true,
        background: true
      },
      {
        key: { "fidelite.niveau": 1, "preferences.newsletter": 1, "fidelite.points": -1 },
        name: "clients_fidelite_newsletter_points",
        background: true
      }
    ]
  },
  {
    collection: "vendeurs",
    indexes: [
      { key: { categories: 1 }, name: "vendeurs_categories", background: true },
      { key: { certifie: 1, nom_boutique: 1 }, name: "vendeurs_certifie_nom", background: true },
      // Carte des boutiques : requêtes géographiques ($near, $geoWithin).
      { key: { "adresse.localisation": "2dsphere" }, name: "vendeurs_localisation_2dsphere", background: true },
      { key: { "adresse.ville": 1 }, name: "vendeurs_ville", background: true },
      { key: { "contact.email": 1 }, name: "vendeurs_email", background: true }
    ]
  },
  {
    // Comptes d'authentification (clients, vendeurs, administrateurs).
    collection: "comptes",
    indexes: [
      { key: { email: 1 }, name: "comptes_email_unique", unique: true },
      {
        key: { role: 1, ref_id: 1 },
        name: "comptes_role_ref_unique",
        unique: true,
        partialFilterExpression: { ref_id: { $type: "string" } }
      }
    ]
  },
  {
    // Sessions serveur : purge automatique à l'expiration (index TTL).
    collection: "sessions",
    indexes: [
      { key: { expire_le: 1 }, name: "sessions_ttl", expireAfterSeconds: 0 },
      { key: { compte_id: 1 }, name: "sessions_compte" }
    ]
  },
  {
    collection: "journal_audit",
    indexes: [
      { key: { admin_id: 1, date: -1 }, name: "audit_admin_date" },
      { key: { date: -1 }, name: "audit_date" },
      { key: { type_ressource: 1, ressource_id: 1, date: -1 }, name: "audit_ressource_date" }
    ]
  }
];

/**
 * Collection du journal d'audit avec validation de schéma : champs obligatoires
 * et interdiction structurelle de champs de mot de passe ou de jeton.
 */
export const ensureAuditCollection = async (): Promise<void> => {
  const db = DatabaseSingleton.getInstance().getDb();
  const validator = {
    $jsonSchema: {
      bsonType: "object",
      required: ["admin_id", "action", "type_ressource", "ressource_id", "date"],
      properties: {
        admin_id: { bsonType: "objectId" },
        admin_email: { bsonType: "string" },
        action: { bsonType: "string", maxLength: 80 },
        type_ressource: { bsonType: "string", maxLength: 40 },
        ressource_id: { bsonType: "string", maxLength: 120 },
        date: { bsonType: "date" },
        resume: { bsonType: "object" },
        password: { not: {} },
        password_hash: { not: {} },
        token: { not: {} }
      }
    }
  };
  const existe = await db.listCollections({ name: "journal_audit" }).hasNext();
  if (!existe) {
    await db.createCollection("journal_audit", { validator, validationLevel: "strict", validationAction: "error" });
    // eslint-disable-next-line no-console
    console.log("✅ Collection « journal_audit » créée avec validation de schéma");
  } else {
    await db.command({ collMod: "journal_audit", validator, validationLevel: "strict", validationAction: "error" });
  }
};

export const ensureIndexes = async (): Promise<void> => {
  const database = DatabaseSingleton.getInstance();
  await database.connect();
  await ensureAuditCollection();

  for (const groupe of INDEX_A_CREER) {
    const collection = database.getDb().collection(groupe.collection);
    for (const index of groupe.indexes) {
      try {
        const { key, ...options } = index;
        await collection.createIndex(key, options);
        // eslint-disable-next-line no-console
        if (process.env.INDEX_VERBOSE !== "false") console.log(`✅ Index « ${String(index.name)} » sur ${groupe.collection}`);
      } catch (erreur) {
        // Un index unique peut échouer si des doublons existent déjà :
        // on signale sans interrompre les autres index.
        // eslint-disable-next-line no-console
        console.warn(
          `⚠️ Index « ${String(index.name)} » non créé sur ${groupe.collection} :`,
          (erreur as Error).message
        );
      }
    }
  }
};

// Exécution directe : npm run indexes
if (require.main === module) {
  ensureIndexes()
    .then(async () => {
      await DatabaseSingleton.getInstance().close();
      process.exit(0);
    })
    .catch(async (erreur) => {
      // eslint-disable-next-line no-console
      console.error("❌ Échec de création des index :", erreur);
      await DatabaseSingleton.getInstance().close();
      process.exit(1);
    });
}
