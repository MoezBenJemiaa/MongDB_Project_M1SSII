# MEDINA Market — plateforme e-commerce complète (Jalon 3)


#lINK : **https://mongodbprojectm1ssii.moezbj.live/**

Marketplace tunisienne **MEDINA** construite au-dessus de la base MongoDB existante
`medina` : catalogue, panier, commandes, comptes sécurisés, espace vendeur,
back-office d'administration, carte des boutiques et page d'accueil 3D.

> **Aucune donnée n'est simulée.** La base existante n'est ni recréée, ni vidée,
> ni réimportée. Toutes les modifications passent par des migrations
> sauvegardées, idempotentes et réversibles (section 8).

Sommaire :

1. [Contenu du livrable](#1-contenu-du-livrable)
2. [Stack technique](#2-stack-technique)
3. [Arborescence](#3-arborescence)
4. [Prérequis](#4-prérequis)
5. [Installation](#5-installation)
6. [Configuration](#6-configuration)
7. [Base de données existante](#7-base-de-données-existante)
8. [Migrations sûres](#8-migrations-sûres)
9. [Comptes, mot de passe initial et administrateur](#9-comptes-mot-de-passe-initial-et-administrateur)
10. [Démarrage](#10-démarrage)
11. [Scripts npm](#11-scripts-npm)
12. [`requetes.js` (R1–R10, U1–U6, A1–A13)](#12-requetesjs)
13. [API REST](#13-api-rest)
14. [Sécurité](#14-sécurité)
15. [Patterns de conception](#15-patterns-de-conception)
16. [Page d'accueil 3D](#16-page-daccueil-3d)
17. [Images produits](#17-images-produits)
18. [Carte des boutiques](#18-carte-des-boutiques)
19. [Back-office administrateur](#19-back-office-administrateur)
20. [Espace vendeur](#20-espace-vendeur)
21. [Pages frontend](#21-pages-frontend)
22. [Index MongoDB](#22-index-mongodb)
23. [Tests](#23-tests)
24. [Limites connues](#24-limites-connues)
25. [Scénario de démonstration](#25-scénario-de-démonstration)
26. [Dépannage](#26-dépannage)

---

## 1. Contenu du livrable

| Partie | Livrable | Emplacement |
| --- | --- | --- |
| Requêtes | 29 requêtes commentées en français, `explain("executionStats")`, mises à jour en dry-run | `requetes.js`, résultats réels : `resultats_requetes.txt` |
| Singleton | Connexion MongoDB unique | `backend/src/patterns/DatabaseSingleton.ts` |
| Composite | Arbre catégories → sous-catégories → produits | `backend/src/patterns/composite/`, `GET /api/catalog/tree` |
| Accueil 3D | Jarre de Nabeul procédurale pilotée par le défilement | `frontend/src/components/home3d/` |
| Images | Photos sous licence libre, stockées localement, attribution en base | `backend/scripts/migrateProductImages.ts`, `frontend/public/images/produits/` |
| Carte | Leaflet + OpenStreetMap, filtres, mini-carte par boutique | `/boutiques`, `/sellers/[id]` |
| Authentification | Sessions HTTP-only, bcrypt, CSRF, rôles client / vendeur / admin | `backend/src/services/AuthService.ts`, `middlewares/auth.ts` |
| Administration | Tableau de bord, clients, vendeurs, produits, commandes, avis, catalogue, audit | `/admin/*`, `GET|POST|PATCH|PUT|DELETE /api/admin/*` |
| Espace vendeur | Statistiques, produits, commandes, boutique | `/seller/*`, `/api/sellers/me/*` |
| Migrations | Sauvegarde, idempotence, rollback, journal | `backend/scripts/`, collection `migrations` |
| Tests | 34 tests Vitest + Supertest (4 fichiers) | `backend/tests/` |

---

## 2. Stack technique

| Couche | Technologies |
| --- | --- |
| Base | MongoDB locale existante `medina`, driver `mongodb` v6 |
| API | Node.js ≥ 20, Express 4, TypeScript 5, Zod, Helmet, CORS, express-rate-limit, cookie-parser, bcryptjs, morgan |
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 3, Lucide, Recharts |
| 3D | Three.js 0.170, React Three Fiber 9, Drei 10 (chargés à la demande, `next/dynamic`) |
| Carte | Leaflet 1.9, React Leaflet 5, tuiles OpenStreetMap |
| Images | sharp (conversion WebP), API Wikimedia Commons, `next/image` |
| Tests | Vitest 2, Supertest 7 |
| Outillage | npm workspaces, tsx, concurrently, mongosh (`npx`) |

---

## 3. Arborescence

```text
medina/
├── package.json                    # workspaces + scripts racine
├── requetes.js                     # 29 requêtes MongoDB (R/U/A)
├── resultats_requetes.txt          # sortie réelle de requetes.js (dry-run + explain)
├── backups/                        # sauvegardes mongodump / EJSON (migrations)
├── backend/
│   ├── .env.example
│   ├── scripts/                    # migrations (voir section 8)
│   │   ├── lib/migration.ts        # sauvegarde EJSON, registre, rollback
│   │   ├── migratePasswords.ts     # 001 comptes + mot de passe initial
│   │   ├── seedAdmin.ts            # 002 administrateur depuis l'environnement
│   │   ├── createIndexes.ts        # 003 index + journal d'audit
│   │   ├── migrateProductImages.ts # 004 images produits
│   │   ├── migrateBoutiqueLocations.ts # 005 localisation des boutiques
│   │   └── images/                 # concepts, recherche Commons, sélection revue
│   ├── src/
│   │   ├── config/env.ts           # configuration validée par Zod
│   │   ├── patterns/               # Singleton + Composite
│   │   ├── repositories/           # accès MongoDB
│   │   ├── services/               # règles métier (dont services/admin/)
│   │   ├── controllers/            # adaptation HTTP
│   │   ├── routes/                 # /api/*
│   │   ├── middlewares/            # auth, csrf, validation, erreurs, sanitize, rate limit
│   │   ├── validators/             # schémas Zod
│   │   ├── app.ts / server.ts
│   └── tests/                      # singleton, composite, api, auth
└── frontend/
    ├── public/images/produits/     # images WebP locales
    └── src/
        ├── app/                    # pages (accueil, catalogue, compte, admin, vendeur…)
        ├── components/             # home3d, map, admin, seller, auth, produits…
        ├── context/                # panier, authentification, toasts
        ├── middleware.ts           # protection des routes par rôle
        └── lib/                    # client API (cookies + CSRF), types, formatage
```

---

## 4. Prérequis

- **Node.js 20 ou supérieur** et npm 10+ ;
- **MongoDB** démarré sur `localhost:27017` avec la base **`medina`** et ses
  collections `vendeurs`, `produits`, `clients`, `commandes`, `avis` ;
- **MongoDB Database Tools** (`mongodump`, `mongorestore`) pour les sauvegardes ;
- `mongosh` (ou `npx --yes mongosh`, sans installation globale).

```powershell
node --version
npm --version
npx --yes mongosh --quiet --eval "db.getSiblingDB('medina').produits.countDocuments()"
```

```bash
node --version
npm --version
npx --yes mongosh --quiet --eval "db.getSiblingDB('medina').produits.countDocuments()"
```

---

## 5. Installation

Depuis le dossier `medina/` :

```powershell
npm install
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

```bash
npm install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Puis **éditer `backend/.env`** : choisir `ADMIN_EMAIL` et un
`ADMIN_INITIAL_PASSWORD` fort (12 caractères minimum, jamais celui de l'exemple).

---

## 6. Configuration

### Backend — `backend/.env`

| Variable | Rôle | Défaut |
| --- | --- | --- |
| `MONGODB_URI` / `MONGODB_DB` | Base existante (seule source de connexion) | `mongodb://localhost:27017/medina` / `medina` |
| `PORT`, `NODE_ENV` | Serveur HTTP | `5000`, `development` |
| `CORS_ORIGIN` | Origines autorisées (virgules) ; sert aussi au contrôle d'origine CSRF | `http://localhost:3000,http://127.0.0.1:3000` |
| `SHIPPING_FEE_DT` | Frais de livraison | `8` |
| `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX` | Limitation globale | `900000`, `1500` |
| `AUTH_RATE_LIMIT_MAX` | Tentatives de connexion / inscription par fenêtre | `20` |
| `SESSION_TTL_HOURS` | Durée d'une session normale | `12` |
| `SESSION_REMEMBER_DAYS` | Durée avec « Se souvenir de moi » | `30` |
| `COOKIE_SECURE` | `auto` (Secure en production), `true`, `false` | `auto` |
| `BCRYPT_ROUNDS` | Coût bcrypt (minimum 10) | `10` |
| `INITIAL_ACCOUNT_PASSWORD` | Mot de passe initial des comptes existants (migration 001) | `12345678` |
| `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD` | Administrateur créé par la migration 002 | à définir |
| `APPLIQUER_UPDATES` | Lu par `requetes.js` uniquement | `false` |

`backend/.env` contient des secrets : il est exclu de Git (`.gitignore`).

### Frontend — `frontend/.env.local`

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

Le frontend appelle l'API avec `credentials: "include"` : le cookie de session
HTTP-only est envoyé automatiquement, il n'est jamais lisible en JavaScript.

---

## 7. Base de données existante

État constaté (et vérifié après les migrations et les tests) :

| Collection | Documents |
| --- | ---: |
| `vendeurs` | 60 |
| `produits` | 800 (756 actifs) |
| `clients` | 2 000 |
| `commandes` | 10 000 |
| `avis` | 5 000 |

Particularités respectées :

- `produits._id`, `commandes._id`, `avis._id` : **ObjectId** ; `vendeurs._id`,
  `clients._id` : **chaînes** (`V001`, `C00001`) ;
- `lignes.produit_id` des commandes : ObjectId (les nouvelles commandes suivent
  le même type) ; les lignes utilisent `taille` ;
- les vendeurs possèdent déjà `adresse.localisation` (GeoJSON `Point`, `[lon, lat]`) ;
- noms de champs français conservés.

Collections **ajoutées** (aucune collection existante supprimée) :

| Collection | Contenu |
| --- | --- |
| `comptes` | e-mail, rôle, `ref_id` (client / vendeur), `password_hash` bcrypt, `mustChangePassword`, `actif` |
| `sessions` | empreinte SHA-256 du jeton, compte, expiration (index TTL) |
| `journal_audit` | actions administrateur (sans secret), validateur `$jsonSchema` |
| `migrations` | registre des migrations appliquées |
| `configuration` | vitrine de l'accueil (produits / boutiques mis en avant, bandeau) |

Champs **ajoutés** aux documents existants : `produits.images_meta`,
`produits.images_origine`, `produits.image_migration`,
`vendeurs.localisation_source`, `vendeurs.actif` / `produits.desactive_avec_vendeur`
(uniquement après une désactivation par l'administrateur),
`avis.moderation` (uniquement après modération).

---

## 8. Migrations sûres

Chaque migration :

1. se connecte via le **Singleton** ;
2. **sauvegarde** en EJSON les collections qu'elle touche
   (`backups/<migration>_<horodatage>/`) avant toute écriture ;
3. est **idempotente** (relancée, elle ne refait rien) ;
4. **ne supprime aucun document existant** ;
5. s'inscrit dans la collection `migrations` (date, statistiques) ;
6. propose `--dry-run` (simulation) et `--rollback` (annulation).

Sauvegarde complète recommandée avant la première exécution :

```powershell
& "C:\Program Files\MongoDB\Tools\100\bin\mongodump.exe" --db medina --out ".\backups\medina_$(Get-Date -Format yyyy-MM-dd_HHmmss)"
```

```bash
mongodump --db medina --out "./backups/medina_$(date +%Y-%m-%d_%H%M%S)"
```

Restauration intégrale (en cas de besoin) : `mongorestore --drop <dossier>`.

| N° | Commande | Effet | Rollback |
| --- | --- | --- | --- |
| 001 | `npm run migrate:passwords -w backend` | Crée un compte par client et vendeur existant, mot de passe initial haché, `mustChangePassword: true`. Ne modifie jamais un compte existant. | `--rollback` supprime uniquement les comptes initiaux jamais utilisés |
| 002 | `npm run seed:admin -w backend` | Crée l'administrateur depuis `ADMIN_EMAIL` / `ADMIN_INITIAL_PASSWORD`. Si le compte existe : aucune modification. | `--rollback` supprime l'admin seedé jamais connecté |
| 003 | `npm run indexes -w backend` | Index (dont TTL des sessions, 2dsphere) + collection `journal_audit` | sans objet (index) |
| 004 | `npm run migrate:images -w backend` | Images produits locales + attribution | `--rollback` restaure `images` d'origine depuis `images_origine` |
| 005 | `npm run migrate:locations -w backend` | Trace l'origine des coordonnées des boutiques ; géocode seulement si absentes | `--rollback` |

Tout appliquer dans l'ordre :

```powershell
npm run migrate:all -w backend
```

Simulation d'une migration :

```powershell
npx -w backend tsx scripts/migratePasswords.ts --dry-run
```

```bash
npx -w backend tsx scripts/migratePasswords.ts --dry-run
```

Résultats obtenus sur la base réelle :

- 001 : **2 060 comptes** créés (2 000 clients + 60 vendeurs), 0 hash invalide,
  0 mot de passe en clair ; seconde exécution : 0 création ;
- 002 : 1 administrateur créé ; seconde exécution : aucune modification ;
- 005 : 60 / 60 boutiques déjà géolocalisées par le jeu de données, toutes en
  Tunisie : aucune coordonnée inventée ni géocodée.

---

## 9. Comptes, mot de passe initial et administrateur

### Clients et vendeurs existants

- Identifiant : **l'e-mail** du client (`clients.email`) ou de la boutique
  (`vendeurs.contact.email`), en minuscules.
- Mot de passe initial : **`12345678`** (valeur de `INITIAL_ACCOUNT_PASSWORD`),
  stocké uniquement sous forme de **hash bcrypt** (sel aléatoire par compte).
- À la première connexion, `mustChangePassword` impose le passage par
  `/account/change-password` ; tant que le mot de passe n'est pas changé, l'API
  répond `403` (`details.code = "PASSWORD_CHANGE_REQUIRED"`) sur toutes les
  routes protégées.
- Le nouveau mot de passe doit faire 8 caractères minimum, contenir une lettre
  et un chiffre, et différer de l'ancien. Les autres sessions sont fermées.
- Redémarrer le serveur ou relancer la migration **ne réinitialise jamais** un
  mot de passe déjà changé.

> Tester la connexion avec un compte réel change son mot de passe pour de bon.
> Pour une démonstration, préférez créer un compte via `/register`, ou utilisez
> le rollback de la migration 001 sur une copie de la base.

### Nouveaux clients

`/register` crée le document `clients` (identifiant `C…` suivant) et le compte
associé, puis ouvre la session.

### Administrateur

- Créé par la migration 002 à partir de `ADMIN_EMAIL` et `ADMIN_INITIAL_PASSWORD`
  lus dans `backend/.env` (aucun identifiant dans le code source).
- Changement du mot de passe obligatoire à la première connexion.
- Un administrateur existant n'est **jamais** écrasé.
- Dans ce dépôt, `backend/.env` contient déjà un `ADMIN_INITIAL_PASSWORD` aléatoire
  généré lors de l'installation : consultez ce fichier (non versionné) pour la
  première connexion.

### Sessions

- jeton opaque de 256 bits dans un cookie `medina_session` **HTTP-only**,
  `SameSite=Lax`, `Secure` en production ;
- seule l'**empreinte SHA-256** du jeton est stockée (`sessions`), expiration
  automatique par index TTL ;
- « Se souvenir de moi » : 30 jours, sinon cookie de session de navigateur (12 h côté serveur) ;
- déconnexion : suppression de la session côté serveur.

### Redirection après connexion

| Rôle | Destination |
| --- | --- |
| `client` | `/account` (ou la page demandée, si interne) |
| `vendeur` | `/seller/dashboard` |
| `admin` | `/admin/dashboard` |
| mot de passe initial | `/account/change-password` |

---

## 10. Démarrage

```powershell
npm run dev
```

```bash
npm run dev
```

- Frontend : <http://localhost:3000>
- API : <http://localhost:5000/api> — santé : <http://localhost:5000/api/health>

Séparément : `npm run dev:backend` et `npm run dev:frontend`.
Production locale : `npm run build` puis `npm run start`.

---

## 11. Scripts npm

| Commande | Effet |
| --- | --- |
| `npm run dev` | API (tsx watch) + frontend (Next dev) |
| `npm run build` / `npm run start` | Build puis démarrage des deux serveurs |
| `npm run test` | Tests backend (Vitest + Supertest) |
| `npm run typecheck -w backend` / `-w frontend` | Vérification TypeScript |
| `npm run indexes` | Index MongoDB (idempotent) |
| `npm run migrate:all -w backend` | Migrations 003 → 001 → 002 → 004 → 005 |
| `npm run migrate:passwords -w backend` | Migration 001 |
| `npm run seed:admin -w backend` | Migration 002 |
| `npm run migrate:images -w backend` | Migration 004 |
| `npm run migrate:locations -w backend` | Migration 005 |
| `npm run images:fetch -w backend` | Recherche des images candidates (Wikimedia Commons) |

---

## 12. `requetes.js`

29 requêtes commentées en français : objectif, opérateurs utilisés et leur rôle,
affichage `print` / `printjson`, structure attendue du résultat.

Exécution (lectures + **mises à jour en simulation**) :

```powershell
npx --yes mongosh --quiet "mongodb://localhost:27017/medina" --file requetes.js
```

```bash
npx --yes mongosh --quiet "mongodb://localhost:27017/medina" --file requetes.js
```

Avec les plans d'exécution (`explain("executionStats")`) :

```powershell
$env:AFFICHER_EXPLAIN="true"; npx --yes mongosh --quiet "mongodb://localhost:27017/medina" --file requetes.js; Remove-Item Env:AFFICHER_EXPLAIN
```

```bash
AFFICHER_EXPLAIN=true npx --yes mongosh --quiet "mongodb://localhost:27017/medina" --file requetes.js
```

**Sortie réelle** de cette commande (exécutée sur la base) : `resultats_requetes.txt`
(R1 à A13, U1–U6 en dry-run avec le nombre de documents ciblés : U1 13, U2 72,
U3 335, U4 0, U5 81, U6 1 ; A12 confirme la cohérence des évaluations).

### Appliquer réellement U1–U6

Les mises à jour modifient des données réelles : **sauvegarde obligatoire**
(section 8), puis :

```powershell
$env:APPLIQUER_UPDATES="true"; npx --yes mongosh --quiet "mongodb://localhost:27017/medina" --file requetes.js; Remove-Item Env:APPLIQUER_UPDATES
```

```bash
APPLIQUER_UPDATES=true npx --yes mongosh --quiet "mongodb://localhost:27017/medina" --file requetes.js
```

| ID | Requête |
| --- | --- |
| R1–R10 | Top 10 artisanat, clients à Sfax, « fait main » 50–150 DT, livrées en déc. 2025, variantes XL, double tag, clients sans téléphone, « kilim », commandes ≥ 4 lignes, top 5 Or + newsletter |
| U1–U6 | +5 % Samsung, tag « promo-ete », annulation des attentes > 30 j, upsert V061, purge des promotions expirées, décrément variante M |
| A1–A13 | Prix moyen par catégorie, CA mensuel 2025, top ventes, CA/commission vendeurs, panier moyen par fidélité, notes par catégorie, délais par transporteur, tranches de prix, analyse « cadeau », clients sans commande, annulations par paiement, cohérence des évaluations, mois les plus actifs |

---

## 13. API REST

Base : `http://localhost:5000/api`. Réponses : `{ success, data, pagination? }`,
erreurs : `{ success: false, message, details? }` avec les codes 400, 401, 403,
404, 409, 429 et 500.

Les requêtes d'écriture (POST, PUT, PATCH, DELETE) doivent envoyer
l'en-tête `X-Medina-CSRF: 1` (fait automatiquement par le frontend).

### Public

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/health` | Santé |
| GET | `/products` | Catalogue paginé, filtres (`categorie`, `sous_categorie`, `prix_min`, `prix_max`, `tag`, `stock`, `promotion`) et tri |
| GET | `/products/search?q=kilim` | Recherche plein texte |
| GET | `/products/filters/meta` | Métadonnées de filtres |
| GET | `/products/:id`, `/products/:id/reviews` | Fiche produit, avis paginés (avis masqués exclus) |
| GET | `/catalog/tree` | Arbre Composite |
| GET | `/catalog/featured` | Vitrine de l'accueil + chiffres publics |
| GET | `/sellers`, `/sellers/:id`, `/sellers/:id/products`, `/sellers/categories` | Annuaire des boutiques actives |
| GET | `/boutiques`, `/boutiques/filters` | Boutiques géolocalisées pour la carte, filtres ville / catégorie |
| GET | `/reviews/latest`, `/reviews/product/:id` | Avis publics |

### Authentification

| Méthode | Route | Description |
| --- | --- | --- |
| POST | `/auth/login` | `{ email, password, remember }` → cookie de session |
| POST | `/auth/register` | Inscription client + connexion |
| POST | `/auth/logout` | Fermeture de la session |
| GET | `/auth/me` | Utilisateur connecté (jamais de hash) |
| POST | `/auth/change-password` | `{ currentPassword, newPassword }` |

### Client connecté

| Méthode | Route | Description |
| --- | --- | --- |
| GET / PATCH | `/customers/me` | Profil |
| PUT | `/customers/me/addresses` | Carnet d'adresses |
| GET | `/customers/me/orders` | Historique |
| POST | `/orders` | Commande (le client est **celui de la session**, jamais celui du corps) |
| GET | `/orders/:id` | Détail (propriétaire, vendeur concerné ou admin) |
| POST | `/reviews` | Avis lié à un achat réel |

### Vendeur connecté

| Méthode | Route | Description |
| --- | --- | --- |
| GET / PATCH | `/sellers/me` | Boutique et statistiques (sans certification ni commission modifiables) |
| GET / POST | `/sellers/me/products` | Ses produits |
| GET / PATCH / DELETE | `/sellers/me/products/:id` | Uniquement ses produits (sinon 404) |
| GET | `/sellers/me/orders` | Commandes contenant ses articles (ses lignes seulement) |

### Administrateur (`/admin`, rôle vérifié en base à chaque requête)

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/admin/overview` | KPI, alertes stock, meilleurs produits / vendeurs |
| GET | `/dashboard/*` | Agrégations du tableau de bord (CA, tops, avis, commandes) |
| GET / PATCH / DELETE | `/admin/customers[/:id]` | Liste filtrée, détail, modification, (dés)activation, suppression si aucune commande / aucun avis |
| POST | `/admin/customers/:id/reset-password` | Mot de passe temporaire affiché une fois |
| GET / POST / PATCH / DELETE | `/admin/sellers[/:id]` | Boutiques, création avec compte, certification, commission, adresse (géocodage), désactivation en cascade |
| POST | `/admin/sellers/:id/reset-password` | Mot de passe temporaire |
| GET / POST / PATCH / DELETE | `/admin/products[/:id]` | Produits, images, variantes, promotions ; suppression refusée (409) si le produit a des commandes ou des avis |
| GET | `/admin/orders[/:id]` | Commandes filtrées et détail |
| PATCH | `/admin/orders/:id/status` | Transition contrôlée + `historique_statuts` + remise en stock si annulée / retournée |
| GET / PATCH / DELETE | `/admin/reviews[/:id/moderation]` | Modération (masquer / réafficher / supprimer) avec recalcul de l'évaluation |
| GET / POST | `/admin/categories`, `/admin/categories/rename` | Catégories et sous-catégories |
| GET / POST | `/admin/tags`, `/admin/tags/rename`, `/admin/tags/remove` | Tags |
| GET / POST | `/admin/promotions`, `/admin/promotions/bulk` | Promotions en masse |
| GET / PUT | `/admin/config` | Vitrine de l'accueil |
| GET | `/admin/audit-logs` | Journal d'audit |

Transitions de commande autorisées : `en_attente → payee | annulee`,
`payee → expediee | annulee`, `expediee → livree | retournee`,
`livree → retournee`. Toute autre transition renvoie `409`.

Exemple (PowerShell, session conservée) :

```powershell
$s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/auth/login -WebSession $s -Headers @{ "X-Medina-CSRF" = "1" } -ContentType "application/json" -Body '{"email":"vous@exemple.tn","password":"..."}'
Invoke-RestMethod -Uri http://localhost:5000/api/auth/me -WebSession $s
```

```bash
curl -c cookies.txt -H "X-Medina-CSRF: 1" -H "Content-Type: application/json" \
  -d '{"email":"vous@exemple.tn","password":"..."}' http://localhost:5000/api/auth/login
curl -b cookies.txt http://localhost:5000/api/auth/me
```

---

## 14. Sécurité

- **Mots de passe** : bcrypt (coût ≥ 10), jamais en clair, jamais renvoyés :
  les comptes sont dans une collection dédiée, lue avec une projection qui
  exclut `password_hash` ; comparaison factice pour les e-mails inconnus
  (même message, même temps de réponse).
- **Rôles** : lus en base à chaque requête depuis la session ; un rôle envoyé
  par le frontend est ignoré. Le middleware Next (`middleware.ts`) n'est qu'un
  confort de navigation : l'autorisation réelle est faite par l'API.
- **CSRF** : cookie `SameSite=Lax` + en-tête `X-Medina-CSRF` obligatoire sur les
  écritures + vérification de l'origine (`403` sinon).
- **Entrées** : validation Zod de chaque query / params / body, rejet des clés
  `$…` et des clés pointées (injection NoSQL), expressions régulières échappées.
- **HTTP** : Helmet, CORS restreint avec `credentials`, limitation de débit
  globale, renforcée sur les écritures et sur la connexion.
- **Audit** : toute action administrateur est journalisée (`journal_audit`) ; les
  clés sensibles (`password`, `token`, `hash`, `secret`…) sont retirées avant écriture.
- **Erreurs** : gestion centralisée, aucune trace technique renvoyée en production.

---

## 15. Patterns de conception

### Singleton — `backend/src/patterns/DatabaseSingleton.ts`

Constructeur privé, instance statique, `getInstance()` comme unique point
d'accès, promesse de connexion partagée (deux appels simultanés attendent la
même connexion), `close()` pour l'arrêt propre. Utilisé par l'API, les
migrations et les tests.

### Composite — `backend/src/patterns/composite/`

`CatalogComponent` (interface commune), `CategoryComposite` (catégorie ou
sous-catégorie), `ProductLeaf` (produit), `CatalogService` (construction depuis
les catégories réelles). Exposé par `GET /api/catalog/tree`, testé dans
`tests/composite.test.ts`.

---

## 16. Page d'accueil 3D

Fichiers : `frontend/src/components/home3d/`.

- **Objet** : jarre de Nabeul **procédurale** (`LatheGeometry` sur un profil
  spline, anses en `TubeGeometry`, lèvre dorée), émail généré sur un canvas
  (crème, bleu de cobalt, vert, jaune : étoiles à huit branches, poissons, dents
  de loup), matériau `MeshPhysicalMaterial` avec vernis (clearcoat), éclairage
  chaud / froid et environnement de reflets généré localement (aucun fichier
  HDR téléchargé). Dix carreaux de zellige en étoile gravitent autour.
- **Récit en six sections** : hero (« Découvrez l'authenticité de la Medina. »),
  catégories, produits vedettes, savoir-faire, boutiques à la une, appel final.
  Les contenus existants (promotions, avis, avantages) sont conservés entre elles.
- **Défilement** : chaque section porte `data-scene` ; à chacune correspond une
  image clé (position, rotation, échelle, distance caméra, écartement des
  carreaux). Quand la section contient une zone `data-vase-zone`, la position
  et l'échelle sont **calculées depuis la position réelle de cette zone** : la
  jarre vient s'y loger quelle que soit la taille d'écran. L'état est une
  fonction pure du défilement (interpolation *smoothstep* entre deux images
  clés), lissée image par image (`damp`) : remonter la page rejoue le chemin
  inverse, sans saut.
- **Interactions** : suivi de souris (inclinaison + parallaxe caméra), rotation
  au glisser (souris ou doigt) avec **inertie**. Les zones ont
  `touch-action: pan-y` : le défilement vertical tactile reste natif. Le canvas
  ne capte aucun événement (`pointer-events: none`).
- **Performance** : Three.js est chargé via `next/dynamic` (`ssr: false`) quand
  le navigateur est inactif ; DPR limité (1 à 1,75, abaissé automatiquement par
  `PerformanceMonitor`) ; ombre précalculée ; état partagé hors React (aucun
  re-rendu pendant le défilement) ; calque confiné à la page (jamais sur le pied
  de page).
- **Accessibilité / repli** : `prefers-reduced-motion` ou absence de WebGL →
  illustration SVG statique de la même jarre ; l'illustration est aussi affichée
  pendant le chargement puis s'efface en fondu. Le rendu serveur n'est pas affecté.

### Scènes 3D des pages Boutique, Artisans et Carte

Chaque page a sa propre scène (`frontend/src/components/scenes3d/`), dans un
bandeau commun `Hero3D` (chargement différé côté client, rendu suspendu hors
écran, image fixe en mouvement réduit, repli sans WebGL, glisser avec inertie,
progression liée au défilement) :

| Page | Scène | Interactions |
| --- | --- | --- |
| `/products` (Boutique) | `VitrineScene` : présentoir tournant de souk, cinq objets procéduraux (tajine, lanterne ajourée éclairée, foutas, huile d'olive, assiette de Nabeul) | le défilement fait tourner le plateau et rapproche la caméra ; l'objet de face se soulève ; glisser = rotation |
| `/sellers` (Artisans) | `AtelierScene` : tour de potier, l'argile se façonne en temps réel (motte → cylindre → bol → vase → jarre), éclats de barbotine | le défilement fait avancer (ou reculer) le façonnage ; glisser accélère le tour |
| `/boutiques` (Carte) | `CarteScene` : plateau en relief, épingles placées aux coordonnées réelles de la base (hauteur = nombre de produits, or = certifiée), graticule des degrés | suit les filtres de la page ; la boutique choisie dans la liste s'illumine et la caméra s'y dirige ; glisser = pivoter |

---

## 17. Images produits

Constat initial : 413 produits avaient des URL vers `cdn.medina-market.example`
(domaine non résolvable), 387 n'avaient aucune image.

Démarche (migration 004) :

1. **58 concepts** de produits (`backend/scripts/images/concepts.ts`) : chaque
   produit est associé à un concept par son nom (100 % des 800 produits couverts) ;
2. **recherche** sur Wikimedia Commons (`npm run images:fetch -w backend`) :
   licences libres uniquement (CC0, CC BY, CC BY-SA, domaine public), taille et
   format minimaux, mots-clés obligatoires et mots exclus par concept ;
3. **revue visuelle** de chaque candidat sur planches contact : les images sans
   rapport, avec personnes identifiables, marques visibles, objets d'une autre
   culture ou pièces archéologiques sont exclues dans
   `backend/scripts/images/selection.json` ;
4. **stockage local** : conversion WebP 800 px (sharp) dans
   `frontend/public/images/produits/` (plus aucune dépendance à un lien externe) ;
5. **attribution** : `images_meta` (source, auteur, licence, page d'origine),
   affichée sous l'image sur la fiche produit ;
6. **rollback** : les URL d'origine sont conservées dans `images_origine`.

<!-- STATS_IMAGES -->

Affichage : composant `ProductImage` (`next/image`, tailles responsives,
chargement différé, squelette animé, fondu, repli thématisé par catégorie si une
image manque ou échoue), utilisé sur l'accueil, le catalogue, la fiche, le panier,
le checkout, le compte, l'espace vendeur et l'administration.

---

## 18. Carte des boutiques

- Page **`/boutiques`** : Leaflet + tuiles OpenStreetMap (attribution affichée),
  marqueurs distincts pour les artisans certifiés, popup (nom, ville, catégories,
  lien vers la boutique), recherche, filtres par ville et catégorie, liste
  synchronisée avec la carte.
- **Mini-carte** sur chaque fiche boutique (`/sellers/[id]`) et dans l'espace vendeur.
- Coordonnées **lues en base** (`vendeurs.adresse.localisation`) ; une nouvelle
  adresse est géocodée via Nominatim (adresse exacte, 1 requête/s, résultat
  limité à la Tunisie) ; si le géocodage échoue, la boutique n'est **pas**
  placée sur la carte (aucune coordonnée inventée).
- Leaflet est chargé uniquement côté client (`next/dynamic`, `ssr: false`).

---

## 19. Back-office administrateur

Accès : compte `admin` → `/admin/dashboard`.

| Page | Fonctions |
| --- | --- |
| `/admin/dashboard` | KPI (CA livré, commandes, panier moyen, clients, produits, alertes stock), CA mensuel, répartition des statuts, meilleurs produits et vendeurs, commandes et avis récents, export CSV |
| `/admin/products` | Recherche, filtres (catégorie, statut, stock, promotion, vendeur), tri, création / modification complète (caractéristiques, variantes, promotion, tags, images avec réordonnancement), activation, suppression protégée |
| `/admin/orders` | Filtres (statut, paiement, période, client), détail (articles avec images, client, livraison, paiement), changement de statut contrôlé, historique |
| `/admin/customers` | Recherche, filtres (fidélité, statut du compte, newsletter), détail, modification, (dés)activation, réinitialisation du mot de passe, suppression protégée |
| `/admin/sellers` | Recherche, filtres, création de boutique + compte, certification, commission, adresse / coordonnées, statistiques et CA mensuel, désactivation en cascade, suppression protégée |
| `/admin/reviews` | Filtres (note, visibilité), masquage avec motif, réaffichage, suppression ; l'évaluation du produit est recalculée à chaque action |
| `/admin/catalog` | Renommage de catégories / sous-catégories / tags, retrait de tag, promotions en masse, vitrine de l'accueil |
| `/admin/audit` | Journal d'audit filtrable |

Les mots de passe temporaires (réinitialisation, création de boutique) sont
affichés **une seule fois** à l'administrateur et ne sont jamais journalisés.

---

## 20. Espace vendeur

Accès : compte `vendeur` → `/seller/dashboard`.

- tableau de bord : CA livré, commission, commandes, stock, note moyenne, CA mensuel ;
- `/seller/products` : gestion de **ses** produits (même éditeur que l'admin) ;
- `/seller/orders` : commandes contenant ses articles (ses lignes uniquement) ;
- `/seller/boutique` : nom, adresse (géocodage), téléphone, réseaux sociaux.

---

## 21. Pages frontend

| Route | Accès | Contenu |
| --- | --- | --- |
| `/` | public | Accueil 3D |
| `/products`, `/products/[id]` | public | Catalogue filtrable, fiche produit |
| `/sellers`, `/sellers/[id]` | public | Annuaire, fiche boutique + mini-carte |
| `/boutiques` | public | Carte des boutiques |
| `/cart` | public | Panier |
| `/login`, `/register` | public | Connexion (afficher / masquer, se souvenir de moi, validation, erreurs, redirection par rôle), inscription |
| `/checkout` | client | Adresse, paiement, confirmation |
| `/account`, `/account/orders`, `/account/orders/[id]` | client | Profil, adresses, newsletter, commandes, suivi |
| `/account/change-password` | connecté | Changement de mot de passe (obligatoire au premier accès) |
| `/seller/*` | vendeur | Espace vendeur |
| `/admin/*` | admin | Back-office |
| `/acces-refuse` | — | Rôle insuffisant |

Interface en français, palette ivoire / bleu nuit / anthracite / terre cuite / or,
états de chargement, d'erreur et de liste vide sur chaque écran.

---

## 22. Index MongoDB

Créés par `npm run indexes` (idempotent), en plus des index du Jalon 2
(catalogue, recherche plein texte `produits_text`, commandes par client / statut /
date, avis par produit / client, fidélité clients) :

| Collection | Index ajoutés |
| --- | --- |
| `comptes` | `email` unique, `role + ref_id` unique (partiel) |
| `sessions` | TTL sur `expire_le`, `compte_id` |
| `journal_audit` | date, type de ressource, administrateur |
| `vendeurs` | `adresse.localisation` 2dsphere, ville, e-mail de contact |

---

## 23. Tests

```powershell
npm run test
```

```bash
npm run test
```

Dernière exécution : **34 tests, 4 fichiers, tous réussis**.

| Fichier | Tests | Couverture |
| --- | ---: | --- |
| `singleton.test.ts` | 2 | même instance, même connexion |
| `composite.test.ts` | 3 | interface commune, somme récursive, arbre réel |
| `api.test.ts` | 14 | catalogue, filtres, recherche, fiche, avis, 404/400, commande + stock, 409, survente concurrente, rollback, historique, tableau de bord (admin), accès aux fiches clients |
| `auth.test.ts` | 15 | 401 identifiants invalides (message identique), cookie HTTP-only / SameSite, jeton stocké haché, déconnexion, inscription, e-mail en double (409), changement de mot de passe et fermeture des autres sessions, `PASSWORD_CHANGE_REQUIRED`, CSRF, origine refusée, 401/403/200 selon le rôle, rôle envoyé par le client ignoré, isolement des commandes entre clients, aucune fuite de hash, transition de statut invalide (409), périmètre vendeur, journal d'audit sans secret |

Les tests utilisent la base réelle mais créent leurs **propres comptes
éphémères** (administrateur, client inscrit, boutique de test) supprimés à la fin,
avec leurs sessions, commandes et entrées d'audit : aucun compte existant n'est
modifié.

Autres vérifications :

```powershell
npm run typecheck -w backend
npm run typecheck -w frontend
npm run build -w frontend
```

---

## 24. Limites connues

- **Images** : photos *représentatives* du type de produit (pas la photo de
  l'article exact du vendeur), sous licence libre et créditées.
- **Paiement** : simulé (mode enregistré dans la commande), aucune passerelle bancaire.
- **MongoDB standalone** : pas de transactions multi-documents ; cohérence des
  commandes assurée par réservation conditionnelle du stock + compensation.
- **Géocodage** : Nominatim (service public, 1 requête/s) ; une adresse introuvable
  laisse la boutique hors carte.
- **Livraison** : forfait fixe (`SHIPPING_FEE_DT`).
- **E-mail** : pas d'envoi réel (réinitialisation par l'administrateur, mot de
  passe temporaire affiché une fois).

---

## 25. Scénario de démonstration

1. `npm run dev`, ouvrir <http://localhost:3000> : faire défiler l'accueil (la
   jarre suit les sections, remonter rejoue le mouvement), la faire tourner au glisser.
2. Catalogue : filtrer, rechercher « kilim », ouvrir une fiche (image + crédit).
3. `/boutiques` : filtrer par ville, ouvrir une popup, aller sur la boutique (mini-carte).
4. `/register` : créer un compte, commander depuis le panier, suivre la commande.
5. Se connecter en administrateur (identifiants dans `backend/.env`) : changer le
   mot de passe initial, parcourir le tableau de bord, faire passer une commande
   `payee` → `expediee`, masquer un avis, consulter le journal d'audit.
6. Requêtes : `npx --yes mongosh ... --file requetes.js`, puis avec `AFFICHER_EXPLAIN=true`.
7. Tests : `npm run test`.

---

## 26. Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| `ECONNREFUSED 127.0.0.1:27017` | MongoDB arrêté | Démarrer le service MongoDB |
| `401` partout après connexion | cookie bloqué (origine différente) | Utiliser `localhost` des deux côtés, vérifier `CORS_ORIGIN` |
| `403 Origine non autorisée` | frontend sur un autre port | Ajouter l'origine dans `CORS_ORIGIN` puis redémarrer l'API |
| `403 PASSWORD_CHANGE_REQUIRED` | mot de passe initial | Aller sur `/account/change-password` |
| `429 Too Many Requests` | limitation de débit | Attendre ou ajuster `RATE_LIMIT_MAX` / `AUTH_RATE_LIMIT_MAX` |
| Admin absent | migration 002 non exécutée ou `.env` incomplet | Renseigner `ADMIN_EMAIL` / `ADMIN_INITIAL_PASSWORD`, `npm run seed:admin -w backend` |
| Accueil sans 3D | mouvement réduit activé ou WebGL indisponible | Comportement voulu : illustration statique |
| Carte grise | pas d'accès aux tuiles OSM | Vérifier la connexion Internet |
| `mongosh` introuvable | non installé | `npx --yes mongosh` |
| Build frontend en échec | cache Next corrompu | Supprimer `frontend/.next`, relancer `npm run build -w frontend` |
