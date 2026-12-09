// Roles et droits d'acces cote interface (miroir de la matrice de droits du backend, README section 3).
// Le backend reste l'autorite : ces regles servent a masquer les menus/boutons et a eviter des appels inutiles.
export const ROLES = {
  ADMIN: 'ADMIN',
  STOCK_MANAGER: 'STOCK_MANAGER',
  PRODUCTION_MANAGER: 'PRODUCTION_MANAGER',
}

export const ROLE_LABELS = {
  ADMIN: 'Administrateur',
  STOCK_MANAGER: 'Responsable de stock',
  PRODUCTION_MANAGER: 'Responsable de production',
}

export const ROLE_BADGE_CLASSES = {
  ADMIN: 'bg-violet-100 text-violet-700',
  STOCK_MANAGER: 'bg-sky-100 text-sky-700',
  PRODUCTION_MANAGER: 'bg-amber-100 text-amber-700',
}

export const PRODUCTION_ROLES = [ROLES.ADMIN, ROLES.PRODUCTION_MANAGER]
// Assistant IA : voir astral.ai.allowed-roles du backend (par defaut ADMIN et PRODUCTION_MANAGER).
export const AI_ROLES = [ROLES.ADMIN, ROLES.PRODUCTION_MANAGER]

export const CAN = {
  editCatalog: [ROLES.ADMIN], // produits, matieres premieres, documents
  moveStock: [ROLES.ADMIN, ROLES.STOCK_MANAGER], // mouvements et seuils
  produce: PRODUCTION_ROLES, // ordres, lots, consommations
  administer: [ROLES.ADMIN], // utilisateurs, journal d'audit
}
