/**
 * Messages statiques de l'assistant : réponses automatiques aux questions simples.
 * Elles sont traitées par l'interface, sans appeler le service IA (donc instantanées et disponibles
 * même si FastAPI / Ollama est arrêté). Elles ne sont pas enregistrées dans l'historique des conversations.
 *
 * COMMENT AJOUTER UN MESSAGE
 * Ajouter un objet à la liste STATIC_REPLIES ci-dessous :
 *   {
 *     id: 'horaires',                                   // nom unique
 *     patterns: [/horaires|heures d ouverture/],        // expressions régulières (voir la note ci-dessous)
 *     answer: "Le magasin est ouvert de 8h à 17h.",     // texte, ou fonction ({ username, role }) => texte
 *     links: [{ label: 'Ouvrir les stocks', to: '/stocks' }],   // facultatif : boutons vers une page
 *     roles: ['ADMIN', 'STOCK_MANAGER'],                // facultatif : réservé à certains rôles
 *     maxWords: 6,                                      // facultatif : ignoré si la question est plus longue
 *   }
 *
 * NOTE : la question est d'abord « normalisée » avant d'être comparée aux patterns :
 * en minuscules, sans accents, sans ponctuation (« Qu'est-ce que l'aide ? » devient « qu est ce que l aide »).
 * Écrire donc les patterns sans accents ni majuscules. Le premier message qui correspond est utilisé :
 * placer les cas les plus précis avant les plus généraux.
 */

export const WELCOME_MESSAGE =
  "Bonjour ! Je suis l'assistant Astral AI. Je peux répondre à vos questions sur les produits, les stocks, la production et les fiches techniques."

/** Suggestions cliquables affichées au début d'une conversation. */
export const SUGGESTIONS = [
  'Quels produits sont sous le seuil minimum ?',
  'Quelle est la production du mois dernier ?',
  'Quelle matière première est la plus consommée ?',
  'Résume la situation des stocks.',
  'Que peux-tu faire ?',
]

const HELP_TEXT =
  "Je peux répondre à des questions comme :\n• Quels produits sont sous le seuil minimum ?\n• Quelle est la production du mois dernier ?\n• Quelle matière première est la plus consommée ?\n• Que dit la fiche technique d'un produit ?\n\nPour agir (mouvements de stock, ordres de fabrication…), utilisez les pages dédiées du menu. Vous pouvez aussi me demander « Comment enregistrer un mouvement de stock ? »."

const STOCK_ROLES = ['ADMIN', 'STOCK_MANAGER']
const PRODUCTION_ROLES = ['ADMIN', 'PRODUCTION_MANAGER']

export const STATIC_REPLIES = [
  {
    id: 'greeting',
    maxWords: 4,
    patterns: [/^(bonjour|bonsoir|salut|coucou|hello|hey|salam|ahla)\b/],
    answer: ({ username }) => `Bonjour ${username ?? ''} ! Comment puis-je vous aider ? Vous pouvez me poser une question sur les stocks, la production ou les produits.`.replace('  ', ' '),
  },
  {
    id: 'thanks',
    maxWords: 6,
    patterns: [/^(merci|thanks|thank you|shokran|chokrane)\b/],
    answer: "Avec plaisir ! N'hésitez pas si vous avez d'autres questions.",
  },
  {
    id: 'goodbye',
    maxWords: 5,
    patterns: [/^(au revoir|a bientot|a demain|bye|bonne journee|bonne soiree)\b/],
    answer: 'Au revoir et bonne journée !',
  },
  {
    id: 'identity',
    patterns: [/qui es tu|tu es qui|presente toi|c est quoi astral|qu est ce que astral/],
    answer:
      "Je suis l'assistant d'Astral AI, la plateforme de gestion des stocks et de la production de la Société Tunisienne des Peintures ASTRAL. Je réponds à partir des données de la plateforme.",
  },
  {
    id: 'help-short',
    maxWords: 2,
    patterns: [/^(aide|help|assistance)\b/],
    answer: HELP_TEXT,
  },
  {
    id: 'help',
    patterns: [/\b(que|qu est ce que) (peux|sais) tu faire|a quoi (tu )?sers|comment (tu )?(marches|fonctionnes)|tu peux m aider|besoin d aide/],
    answer: HELP_TEXT,
  },

  // ---- Comment faire ? (réponses par rôle) ----
  {
    id: 'howto-stock-movement',
    roles: STOCK_ROLES,
    patterns: [/comment .*(enregistrer|faire|ajouter|saisir|creer).*(mouvement|entree|sortie)/, /enregistrer (une |un )?(entree|sortie|mouvement)/],
    answer:
      "Pour enregistrer un mouvement de stock :\n1. Ouvrez la page Stocks.\n2. Cliquez sur « Nouveau mouvement ».\n3. Choisissez l'article, le type (Entrée ou Sortie) et la quantité.\n4. Cliquez sur « Enregistrer ».\nLe stock est mis à jour immédiatement. Une sortie supérieure au stock disponible est refusée.",
    links: [{ label: 'Ouvrir les stocks', to: '/stocks' }],
  },
  {
    id: 'howto-stock-threshold',
    roles: STOCK_ROLES,
    patterns: [/comment .*(modifier|changer|definir|regler|fixer).*seuil/],
    answer: "Pour modifier un seuil minimum : page Stocks, ligne de l'article, bouton « Seuil ». Saisissez la nouvelle valeur puis enregistrez.",
    links: [{ label: 'Ouvrir les stocks', to: '/stocks' }],
  },
  {
    id: 'howto-stock-denied',
    roles: ['PRODUCTION_MANAGER'],
    patterns: [/comment .*(enregistrer|faire|ajouter|saisir|creer|modifier|changer|definir).*(mouvement|entree|sortie|seuil)/],
    answer: "Les mouvements de stock et les seuils sont gérés par le responsable de stock et l'administrateur. Vous pouvez consulter les niveaux de stock dans la page Stocks.",
    links: [{ label: 'Consulter les stocks', to: '/stocks' }],
  },
  {
    id: 'howto-production-order',
    roles: PRODUCTION_ROLES,
    patterns: [/comment .*(creer|lancer|planifier|ajouter|demarrer).*(ordre|fabrication)/],
    answer:
      "Pour lancer une fabrication :\n1. Ouvrez la page Production et cliquez sur « Nouvel ordre ».\n2. Choisissez le produit, la quantité planifiée et les dates, puis enregistrez.\n3. Ouvrez l'ordre (« Détail ») et cliquez sur « Démarrer la production ».\n4. Enregistrez ensuite les lots produits avec leurs consommations de matières.",
    links: [{ label: 'Ouvrir la production', to: '/production' }],
  },
  {
    id: 'howto-production-batch',
    roles: PRODUCTION_ROLES,
    patterns: [/comment .*(enregistrer|ajouter|saisir|declarer).*(lot|consommation)/],
    answer:
      "Pour enregistrer un lot : ouvrez l'ordre en cours (page Production, « Détail »), cliquez sur « Enregistrer un lot », saisissez la quantité produite puis les matières premières consommées. Le stock du produit fini augmente et celui des matières diminue ; si une matière est insuffisante, rien n'est enregistré.",
    links: [{ label: 'Ouvrir la production', to: '/production' }],
  },
  {
    id: 'howto-production-denied',
    roles: ['STOCK_MANAGER'],
    patterns: [/comment .*(creer|lancer|planifier|ajouter|demarrer|enregistrer|saisir).*(ordre|fabrication|lot|consommation)/],
    answer: "Le suivi de production (ordres, lots, consommations) est réservé au responsable de production et à l'administrateur.",
  },
  {
    id: 'howto-alerts',
    patterns: [/\b(comment|ou)\b .*(voir|consulter|trouver|afficher).*(alerte|seuil|stock faible)/],
    answer: "Les articles sous leur seuil minimum sont signalés sur le tableau de bord et listés dans la page Stocks, onglet « Alertes ».",
    links: [{ label: 'Ouvrir les stocks', to: '/stocks' }],
  },
  {
    id: 'howto-export',
    roles: ['ADMIN'],
    patterns: [/comment .*(exporter|telecharger).*(csv|donnees|export|tableau)/],
    answer: "Dans la page Analyses (onglet « Vue d'ensemble »), les tableaux de production et de consommation disposent d'un bouton « CSV » qui télécharge un fichier lisible dans Excel.",
    links: [{ label: 'Ouvrir les analyses', to: '/analytics' }],
  },
]

/** Message affiché quand le service IA ne répond pas (HTTP 503). */
export function unavailableMessage(role) {
  const links = [
    { label: 'Tableau de bord', to: '/' },
    { label: 'Stocks', to: '/stocks' },
    ...(PRODUCTION_ROLES.includes(role) ? [{ label: 'Production', to: '/production' }] : []),
    { label: 'Analyses', to: '/analytics' },
  ]
  return {
    content:
      "L'assistant n'est pas disponible pour le moment (service IA arrêté ou surchargé). Votre question est conservée : réessayez dans un instant. En attendant, vous pouvez consulter directement les pages ci-dessous.",
    links,
  }
}

/** Minuscules, sans accents ni ponctuation : « Qu'est-ce que l'aide ? » -> « qu est ce que l aide ». */
export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Premier message statique correspondant à la question (selon le rôle), ou null pour interroger l'IA. */
export function matchStaticReply(text, role, replies = STATIC_REPLIES) {
  const normalized = normalize(text)
  if (!normalized) return null
  const words = normalized.split(' ').length
  for (const reply of replies) {
    if (reply.roles && !reply.roles.includes(role)) continue
    if (reply.maxWords && words > reply.maxWords) continue
    if (reply.patterns.some((pattern) => pattern.test(normalized))) return reply
  }
  return null
}

export function resolveAnswer(reply, context) {
  return typeof reply.answer === 'function' ? reply.answer(context) : reply.answer
}
