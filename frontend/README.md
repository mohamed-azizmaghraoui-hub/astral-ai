# Astral AI - Frontend React

Interface web de la plateforme Astral AI (React 19, Vite, React Router, Axios, Tailwind CSS).

## Prérequis
- Node.js **20.19+** ou 22.12+ (`node -v`)
- Le backend Spring Boot démarré sur `http://localhost:8081`

## Démarrage
```bash
cd frontend
npm install
npm run dev
```
Ouvrir http://localhost:5173 (le port est fixé car le backend n'autorise CORS que pour cette adresse).

Variable optionnelle (fichier `.env`, copie de `.env.example`) :

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:8081` | Adresse du backend |

## Comptes de démonstration
`admin`, `stock_manager`, `production_manager` - mot de passe `Demo@1234`.
En mode développement, la page de connexion propose des boutons de pré-remplissage.

## Structure
```
src/
  main.jsx            point d'entrée (Router + AuthProvider)
  App.jsx             routes publiques / protégées / par rôle
  config/roles.js     rôles, libellés, groupes de rôles autorisés
  context/            AuthContext : session, login, logout, expiration du jeton
  services/           api.js (Axios + jeton + gestion du 401), authService.js
  components/         Layout, Sidebar, Navbar, ProtectedRoute, ...
  pages/              Login, Dashboard, et pages à compléter selon le plan
  utils/jwt.js        lecture de l'expiration du jeton
```

## Avancement (plan de 45 jours)
| Jour | Contenu | État |
| --- | --- | --- |
| J13 | Initialisation, routes, layout | fait |
| J14 | Connexion et session JWT | fait |
| J15 | Dashboard (indicateurs) | à faire |
| J16-J20 | Produits, matières, stocks, production, consommations | à faire |
| J21 | Tests frontend | à faire |

## Sécurité : à savoir
- Le jeton JWT est conservé dans `localStorage` : simple et suffisant pour ce projet, mais lisible par tout script de la page (risque XSS). Pour un déploiement réel, privilégier un cookie `HttpOnly`.
- Masquer un menu ne protège rien : l'autorité reste le backend (403 si le rôle est insuffisant).
