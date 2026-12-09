import { Plus, Trash2 } from 'lucide-react'
import { fmtNumber } from '../utils/format'
import Button from './ui/Button'
import { inputClass } from './ui/FormField'

export const EMPTY_LINE = { rawMaterialId: '', quantityConsumed: '' }

/** Lignes « matière première + quantité consommée » (saisie des consommations d'un lot). */
export default function ConsumptionLines({ lines, onChange, materials, stockByMaterial }) {
  const used = new Set(lines.map((l) => String(l.rawMaterialId)).filter(Boolean))

  const update = (index, patch) => onChange(lines.map((line, i) => (i === index ? { ...line, ...patch } : line)))
  const remove = (index) => onChange(lines.filter((_, i) => i !== index))

  return (
    <div className="space-y-2">
      {lines.length === 0 && <p className="text-sm text-slate-400">Aucune consommation saisie.</p>}
      {lines.map((line, index) => {
        const material = materials.find((m) => String(m.id) === String(line.rawMaterialId))
        const stock = material ? stockByMaterial[material.id] : null
        const qty = Number(line.quantityConsumed)
        const insufficient = stock && qty > Number(stock.quantity)
        return (
          <div key={index} className="grid gap-2 rounded-lg bg-slate-50 p-2 sm:grid-cols-[1fr_9rem_auto]">
            <div>
              <select
                aria-label={`Matière première ${index + 1}`}
                className={inputClass}
                value={line.rawMaterialId}
                onChange={(e) => update(index, { rawMaterialId: e.target.value })}
              >
                <option value="">Choisir une matière…</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id} disabled={used.has(String(m.id)) && String(m.id) !== String(line.rawMaterialId)}>
                    {m.reference} · {m.name}
                  </option>
                ))}
              </select>
              {stock && (
                <p className={`mt-1 text-xs ${insufficient ? 'text-red-600' : 'text-slate-400'}`}>
                  Stock disponible : {fmtNumber(stock.quantity)} {stock.unit}
                  {insufficient && ' — insuffisant'}
                </p>
              )}
            </div>
            <div>
              <input
                aria-label={`Quantité consommée ${index + 1}`}
                type="number"
                min="0"
                step="any"
                placeholder={material ? `Quantité (${material.unit})` : 'Quantité'}
                className={inputClass}
                value={line.quantityConsumed}
                onChange={(e) => update(index, { quantityConsumed: e.target.value })}
              />
            </div>
            <button type="button" onClick={() => remove(index)} className="self-start rounded p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Retirer la ligne ${index + 1}`}>
              <Trash2 size={16} />
            </button>
          </div>
        )
      })}
      <Button variant="secondary" size="sm" onClick={() => onChange([...lines, { ...EMPTY_LINE }])}>
        <Plus size={14} /> Ajouter une matière
      </Button>
    </div>
  )
}

/** Valide les lignes ; renvoie { lines: [{rawMaterialId, quantityConsumed}], error } */
export function normalizeLines(lines) {
  const cleaned = lines.filter((l) => l.rawMaterialId || l.quantityConsumed)
  for (const line of cleaned) {
    if (!line.rawMaterialId) return { error: 'Choisissez une matière première pour chaque ligne.' }
    if (!(Number(line.quantityConsumed) > 0)) return { error: 'Chaque quantité consommée doit être strictement positive.' }
  }
  return { lines: cleaned.map((l) => ({ rawMaterialId: Number(l.rawMaterialId), quantityConsumed: Number(l.quantityConsumed) })) }
}
