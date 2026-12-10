# Astral AI - Frontend React

Interface web de la plateforme Astral AI : stocks, production, analyses et assistant IA.
Stack : React 19, Vite, React Router, Axios, Tailwind CSS, Recharts. Tests : Vitest + Testing Library.

## Prérequis
- Node.js **20.19+** ou 22.12+ (`node -v`)
- Le backend Spring Boot démarré (par défaut sur `http://localhost:8081`)

## Démarrage
```bash
cd frontend
npm install
npm run dev
```
Ouvrir http://localhost:5173 (le port est fixé : le backend n'autorise CORS que pour cette adresse).

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm test` | Lance les 92 tests automatiques |
| `npm run build` | Version de production dans `dist/` |

Variable optionnelle (fichier `.env`, copie de `.env.example`) :

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:8081` | Adresse du backend |

## Comptes de démonstration
`admin`, `stock_manager`, `production_manager` - mot de passe `Demo@1234`.
La connexion se fait avec le **nom d'utilisateur** (pas l'e-mail). En mode développement, la page de connexion propose des boutons de pré-remplissage.

## Pages et droits (miroir de la matrice du backend)
| Page | Contenu | Administrateur | Resp. stock | Resp. production |
| --- | --- | :-: | :-: | :-: |
| Tableau de bord | Indicateurs, alertes, graphiques, dernières opérations | oui | oui | oui |
| Produits | Liste, filtres, détail, stock, fiches techniques, création / modification / désactivation | écriture | lecture | lecture |
| Matières premières | Liste, niveau de stock, création / modification / suppression | écriture | lecture | lecture |
| Stocks | Stocks, alertes, historique, mouvements, seuils | oui | oui | lecture |
| Production | Ordres, statuts, lots, consommations, suivi des consommations | oui | - | oui |
| Analyses | Tableau de bord propre à chaque rôle (voir ci-dessous) | 3 onglets | stocks | production |
| Assistant IA | Chat, historique des conversations, état du service IA | oui | - | oui |
| Administration | Utilisateurs, rôles, journal d'audit | oui | - | - |

Masquer un menu ne protège rien : l'autorité reste le backend (403 si le rôle est insuffisant). Les droits de l'assistant suivent `astral.ai.allowed-roles` du backend ; adapter `AI_ROLES` dans `src/config/roles.js` si cette liste change.

## Analyses : un tableau de bord par rôle
| Rôle | Ce qu'il voit | Indicateurs |
| --- | --- | --- |
| Responsable de stock | Analyses des stocks | Articles suivis et en alerte, mouvements de la période, matière la moins couverte, niveau de chaque article en % de son seuil, entrées/sorties par mois, articles à réapprovisionner (manque et couverture en mois), articles les plus mouvementés |
| Responsable de production | Analyses de production | Quantité produite et tendance, taux de réalisation, ordres en cours et en retard, planifié vs produit par ordre, ordres par statut, production par produit, consommation par matière, matières en alerte |
| Administrateur | Trois onglets : Vue d'ensemble, Stocks, Production | Vue d'ensemble (production, consommation, stock, filtres catégorie/produit, export CSV) et les deux tableaux de bord ci-dessus |

Tous les tableaux de bord disposent d'un filtre de période (mois en cours, 3, 6, 12 mois, tout, dates personnalisées). La couverture d'une matière = stock actuel / consommation mensuelle moyenne observée sur la période. Les calculs sont dans `src/pages/analytics/metrics.js` (testés).

## Structure
```
src/
  main.jsx, App.jsx        point d'entrée, routes publiques / protégées / par rôle (pages chargées à la demande)
  config/roles.js          rôles, libellés, groupes de droits
  context/                 AuthContext (session JWT, expiration), ToastContext (notifications)
  services/                api.js (Axios, jeton, 401, messages d'erreur) + un service par module
  hooks/                   useAsync (chargement / erreur / rechargement), useDebounce
  components/              Layout, Sidebar, Navbar, ProtectedRoute, ConsumptionLines, ...
  components/ui/           Button, Modal, DataTable (tri + pagination), Tabs, StatCard, ChartCard, ...
  pages/                   Dashboard, Products, RawMaterials, Stocks, Production, Analytics, Assistant, Admin, Login
  pages/analytics/         Overview, StockDashboard, ProductionDashboard, metrics.js, usePeriod.jsx
  utils/                   format (nombres/dates fr-FR), status, jwt, csv
  test/                    fixtures et tests
```

## Règles métier relayées par l'interface
- Mouvement de stock : aperçu du stock après opération, sortie supérieure au stock signalée avant l'envoi, refus 409 du backend affiché.
- Production : seules les transitions valides sont proposées (PLANNED → IN_PROGRESS → COMPLETED, annulation possible) ; un lot n'est proposé que pour un ordre en cours ; si une matière est insuffisante, rien n'est enregistré.
- Assistant : erreur 503 expliquée clairement avec bouton « Réessayer » ; l'historique est rechargé depuis le backend.

## Avancement (plan de 45 jours)
| Jour | Contenu | État |
| --- | --- | --- |
| J13 | Initialisation, routes, layout | fait |
| J14 | Connexion et session JWT | fait |
| J15 | Tableau de bord (indicateurs et graphiques) | fait |
| J16 | Produits | fait |
| J17 | Matières premières | fait |
| J18 | Stocks et mouvements | fait |
| J19 | Ordres de fabrication | fait |
| J20 | Lots et consommations | fait |
| J21 | Tests frontend (92 tests, navigation, formulaires, erreurs API, droits, calculs des analyses) | fait |
| J35 | Interface du chatbot | fait (en attente du service FastAPI) |

## Messages statiques de l'assistant
Les questions simples reçoivent une **réponse automatique instantanée**, sans appeler le service IA (elles marchent donc même si FastAPI/Ollama est arrêté) : salutations, remerciements, « aide », « que peux-tu faire ? », et des « Comment… ? » adaptés au rôle (enregistrer un mouvement, créer un ordre, enregistrer un lot, où voir les alertes, exporter en CSV). Elles sont étiquetées « Réponse automatique », peuvent contenir des liens vers les pages, et ne sont pas enregistrées dans l'historique des conversations.

Tout est dans **`src/config/staticReplies.js`** : message de bienvenue, suggestions cliquables, liste des réponses, message de repli quand le service IA est indisponible. Pour ajouter un message, copier un objet de la liste `STATIC_REPLIES` et adapter `id`, `patterns`, `answer` (et éventuellement `links`, `roles`, `maxWords`) ; les instructions détaillées sont en tête du fichier. Les questions plus complexes (données, fiches techniques) sont toujours envoyées au service IA.

## Sécurité : à savoir
- Le jeton JWT est conservé dans `localStorage` : simple et suffisant pour ce projet, mais lisible par tout script de la page (risque XSS). Pour un déploiement réel, privilégier un cookie `HttpOnly`.
- Le jeton expire (2 h par défaut) : l'utilisateur est déconnecté automatiquement.
