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
| `npm test` | Lance les 59 tests automatiques |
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
| Analyses | Production, consommation, taux de réalisation, export CSV | oui | oui | oui |
| Assistant IA | Chat, historique des conversations, état du service IA | oui | - | oui |
| Administration | Utilisateurs, rôles, journal d'audit | oui | - | - |

Masquer un menu ne protège rien : l'autorité reste le backend (403 si le rôle est insuffisant). Les droits de l'assistant suivent `astral.ai.allowed-roles` du backend ; adapter `AI_ROLES` dans `src/config/roles.js` si cette liste change.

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
| J21 | Tests frontend (59 tests, navigation, formulaires, erreurs API, droits) | fait |
| J35 | Interface du chatbot | fait (en attente du service FastAPI) |

## Sécurité : à savoir
- Le jeton JWT est conservé dans `localStorage` : simple et suffisant pour ce projet, mais lisible par tout script de la page (risque XSS). Pour un déploiement réel, privilégier un cookie `HttpOnly`.
- Le jeton expire (2 h par défaut) : l'utilisateur est déconnecté automatiquement.
