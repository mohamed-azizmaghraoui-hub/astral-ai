export const PRODUCTION_STATUS = {
  PLANNED: { label: 'Planifié', color: 'slate' },
  IN_PROGRESS: { label: 'En cours', color: 'blue' },
  COMPLETED: { label: 'Terminé', color: 'green' },
  CANCELLED: { label: 'Annulé', color: 'red' },
}

// Transitions autorisees par le backend (ProductionService).
export const STATUS_TRANSITIONS = {
  PLANNED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
}

export const TRANSITION_LABELS = {
  IN_PROGRESS: 'Démarrer la production',
  COMPLETED: "Terminer l'ordre",
  CANCELLED: "Annuler l'ordre",
}

export const MOVEMENT_TYPES = {
  IN: { label: 'Entrée', color: 'green' },
  OUT: { label: 'Sortie', color: 'amber' },
}

export const ITEM_TYPES = {
  PRODUCT: 'Produit',
  RAW_MATERIAL: 'Matière première',
}

export const DOCUMENT_TYPES = {
  DATASHEET: 'Fiche technique',
  OTHER: 'Autre document',
}
