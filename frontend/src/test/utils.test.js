import { describe, expect, it } from 'vitest'
import { isTokenExpired, parseJwt } from '../utils/jwt'
import { fmtDate, fmtDateTime, fmtNumber, fmtPercent, toIsoDate } from '../utils/format'
import { STATUS_TRANSITIONS } from '../utils/status'
import { normalizeLines } from '../components/ConsumptionLines'
import { getErrorMessage } from '../services/api'
import { apiError } from './fixtures'

const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const token = (exp) => `${b64({ alg: 'HS256' })}.${b64({ sub: 'admin', roles: ['ADMIN'], exp })}.sig`
const now = () => Math.floor(Date.now() / 1000)
const flat = (text) => text.replace(/\s/g, ' ')

describe('jwt', () => {
  it('lit le contenu du jeton', () => {
    expect(parseJwt(token(now() + 60)).sub).toBe('admin')
  })
  it('détecte un jeton expiré, absent ou illisible', () => {
    expect(isTokenExpired(token(now() + 3600))).toBe(false)
    expect(isTokenExpired(token(now() - 5))).toBe(true)
    expect(isTokenExpired(null)).toBe(true)
    expect(isTokenExpired('pas-un-jeton')).toBe(true)
  })
})

describe('formatage', () => {
  it('formate les nombres à la française', () => {
    expect(fmtNumber(85)).toBe('85')
    expect(flat(fmtNumber(1234.5))).toBe('1 234,5')
    expect(fmtNumber(null)).toBe('—')
  })
  it('formate les pourcentages', () => {
    expect(flat(fmtPercent(40))).toBe('40,0 %')
    expect(fmtPercent(null)).toBe('—')
  })
  it('formate les dates, y compris les microsecondes Java', () => {
    expect(fmtDate('2026-12-07')).toBe('07/12/2026')
    expect(fmtDateTime('2026-12-07T11:24:52.378694')).toContain('07/12/2026')
    expect(fmtDate(null)).toBe('—')
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})

describe('transitions de statut (miroir du backend)', () => {
  it('autorise uniquement les transitions prévues', () => {
    expect(STATUS_TRANSITIONS.PLANNED).toEqual(['IN_PROGRESS', 'CANCELLED'])
    expect(STATUS_TRANSITIONS.IN_PROGRESS).toEqual(['COMPLETED', 'CANCELLED'])
    expect(STATUS_TRANSITIONS.COMPLETED).toEqual([])
    expect(STATUS_TRANSITIONS.CANCELLED).toEqual([])
  })
})

describe('lignes de consommation', () => {
  it('ignore les lignes vides et convertit les valeurs', () => {
    const result = normalizeLines([{ rawMaterialId: '1', quantityConsumed: '20' }, { rawMaterialId: '', quantityConsumed: '' }])
    expect(result.lines).toEqual([{ rawMaterialId: 1, quantityConsumed: 20 }])
  })
  it('refuse une matière manquante ou une quantité non positive', () => {
    expect(normalizeLines([{ rawMaterialId: '', quantityConsumed: '5' }]).error).toMatch(/matière/i)
    expect(normalizeLines([{ rawMaterialId: '1', quantityConsumed: '0' }]).error).toMatch(/positive/i)
  })
})

describe('messages d’erreur API', () => {
  it('utilise le message du backend', () => {
    expect(getErrorMessage(apiError(409, 'Stock insuffisant'))).toBe('Stock insuffisant')
  })
  it('concatène les erreurs de champs', () => {
    expect(getErrorMessage(apiError(400, 'Données invalides', { name: 'Le nom est obligatoire' }))).toBe('Le nom est obligatoire')
  })
  it('signale un backend injoignable', () => {
    expect(getErrorMessage({ code: 'ERR_NETWORK' })).toMatch(/joindre le serveur/i)
  })
})
