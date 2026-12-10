import { describe, expect, it } from 'vitest'
import { STATIC_REPLIES, SUGGESTIONS, matchStaticReply, normalize, resolveAnswer, unavailableMessage } from '../config/staticReplies'

const id = (text, role = 'ADMIN') => matchStaticReply(text, role)?.id ?? null

describe('normalisation', () => {
  it('met en minuscules, retire les accents et la ponctuation', () => {
    expect(normalize("Qu'est-ce que l'AIDE ?")).toBe('qu est ce que l aide')
    expect(normalize('  Où voir   les alertes ! ')).toBe('ou voir les alertes')
    expect(normalize(null)).toBe('')
  })
})

describe('messages statiques', () => {
  it('répond aux salutations courtes, avec ou sans accent et ponctuation', () => {
    expect(id('Bonjour !')).toBe('greeting')
    expect(id('salut')).toBe('greeting')
    expect(id('Bonsoir assistant')).toBe('greeting')
    expect(id('HELLO')).toBe('greeting')
  })

  it("ne détourne jamais une vraie question vers une réponse automatique", () => {
    expect(id('Bonjour, quels produits sont sous le seuil minimum ?')).toBeNull()
    expect(id("Aide-moi à trouver les produits en alerte")).toBeNull()
    expect(id('Merci de me donner la production de novembre pour Aquastral Mat')).toBeNull()
    for (const question of SUGGESTIONS.filter((s) => s !== 'Que peux-tu faire ?')) {
      expect(id(question), question).toBeNull()
    }
  })

  it("répond à « aide » et « que peux-tu faire ? »", () => {
    expect(id('Aide')).toBe('help-short')
    expect(id('Que peux-tu faire ?')).toBe('help')
    expect(id("A quoi tu sers ?")).toBe('help')
  })

  it('répond aux remerciements, au revoir et « qui es-tu »', () => {
    expect(id('Merci beaucoup')).toBe('thanks')
    expect(id('Au revoir')).toBe('goodbye')
    expect(id('Qui es-tu ?')).toBe('identity')
  })

  it('adapte « comment enregistrer un mouvement » au rôle', () => {
    const q = 'Comment enregistrer un mouvement de stock ?'
    expect(id(q, 'STOCK_MANAGER')).toBe('howto-stock-movement')
    expect(id(q, 'ADMIN')).toBe('howto-stock-movement')
    expect(id(q, 'PRODUCTION_MANAGER')).toBe('howto-stock-denied')
  })

  it('adapte « comment créer un ordre » au rôle', () => {
    const q = 'Comment créer un ordre de fabrication ?'
    expect(id(q, 'PRODUCTION_MANAGER')).toBe('howto-production-order')
    expect(id(q, 'ADMIN')).toBe('howto-production-order')
    expect(id(q, 'STOCK_MANAGER')).toBe('howto-production-denied')
  })

  it("explique où voir les alertes et comment exporter (administrateur seulement)", () => {
    expect(id('Où voir les alertes de stock ?', 'STOCK_MANAGER')).toBe('howto-alerts')
    expect(id('Comment exporter les données en CSV ?', 'ADMIN')).toBe('howto-export')
    expect(id('Comment exporter les données en CSV ?', 'STOCK_MANAGER')).toBeNull()
  })

  it("personnalise la salutation avec le nom d'utilisateur", () => {
    const reply = matchStaticReply('bonjour', 'ADMIN')
    expect(resolveAnswer(reply, { username: 'admin' })).toContain('Bonjour admin')
    expect(resolveAnswer(reply, {})).not.toContain('undefined')
  })

  it('accepte une liste personnalisée de messages (ajout par l’utilisateur)', () => {
    const custom = [{ id: 'horaires', patterns: [/horaires|heures d ouverture/], answer: 'Le magasin ouvre à 8h.' }]
    expect(matchStaticReply("Quels sont les horaires d'ouverture ?", 'ADMIN', custom)?.answer).toBe('Le magasin ouvre à 8h.')
  })

  it('la configuration est cohérente : ids uniques, patterns et réponses renseignés', () => {
    const ids = STATIC_REPLIES.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const reply of STATIC_REPLIES) {
      expect(reply.patterns.length, reply.id).toBeGreaterThan(0)
      expect(reply.answer, reply.id).toBeTruthy()
      for (const link of reply.links ?? []) expect(link.to.startsWith('/'), reply.id).toBe(true)
    }
  })
})

describe('message de repli (service IA indisponible)', () => {
  it('propose des pages selon le rôle', () => {
    const labels = (role) => unavailableMessage(role).links.map((l) => l.label)
    expect(labels('PRODUCTION_MANAGER')).toContain('Production')
    expect(labels('ADMIN')).toContain('Production')
    expect(labels('STOCK_MANAGER')).not.toContain('Production')
    expect(labels('STOCK_MANAGER')).toContain('Stocks')
  })
})
