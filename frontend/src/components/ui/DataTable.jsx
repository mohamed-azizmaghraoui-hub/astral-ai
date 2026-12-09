import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react'

function compare(a, b) {
  if (a === null || a === undefined || a === '') return 1
  if (b === null || b === undefined || b === '') return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'fr', { numeric: true, sensitivity: 'base' })
}

/**
 * Tableau avec tri par colonne et pagination cote client.
 * columns : [{ key, header, render?(row), sortValue?(row), sortable?, align?, className? }]
 */
export default function DataTable({ columns, rows, rowKey = 'id', pageSize = 10, emptyMessage = 'Aucune donnée à afficher.', initialSort = null, onRowClick }) {
  const [sort, setSort] = useState(initialSort)
  const [page, setPage] = useState(1)

  useEffect(() => {
    setPage(1)
  }, [rows])

  const sorted = useMemo(() => {
    if (!sort) return rows
    const column = columns.find((c) => c.key === sort.key)
    if (!column) return rows
    const value = (row) => (column.sortValue ? column.sortValue(row) : row[column.key])
    const factor = sort.dir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      const va = value(a)
      const vb = value(b)
      const aEmpty = va === null || va === undefined || va === ''
      const bEmpty = vb === null || vb === undefined || vb === ''
      if (aEmpty || bEmpty) return compare(va, vb) // les valeurs vides restent a la fin
      return compare(va, vb) * factor
    })
  }, [rows, sort, columns])

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const current = Math.min(page, pageCount)
  const start = (current - 1) * pageSize
  const pageRows = sorted.slice(start, start + pageSize)

  function toggleSort(column) {
    if (column.sortable === false) return
    setSort((s) => (s?.key === column.key ? { key: column.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: column.key, dir: 'asc' }))
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              {columns.map((column) => {
                const sortable = column.sortable !== false && column.header
                const active = sort?.key === column.key
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${column.align === 'right' ? 'text-right' : 'text-left'} ${column.className ?? ''}`}
                  >
                    {sortable ? (
                      <button type="button" onClick={() => toggleSort(column)} className="inline-flex items-center gap-1 uppercase hover:text-slate-800">
                        {column.header}
                        {active && (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pageRows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-slate-500">
                  {emptyMessage}
                </td>
              </tr>
            )}
            {pageRows.map((row) => (
              <tr
                key={row[rowKey]}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={onRowClick ? 'cursor-pointer hover:bg-slate-50' : 'hover:bg-slate-50/60'}
              >
                {columns.map((column) => (
                  <td key={column.key} className={`px-4 py-3 align-middle ${column.align === 'right' ? 'text-right' : ''} ${column.className ?? ''}`}>
                    {column.render ? column.render(row) : (row[column.key] ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sorted.length > pageSize && (
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
          <span>
            {start + 1}–{Math.min(start + pageSize, sorted.length)} sur {sorted.length}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPage(current - 1)} disabled={current === 1} className="rounded p-1 hover:bg-slate-200 disabled:opacity-40" aria-label="Page précédente">
              <ChevronLeft size={16} />
            </button>
            <span>
              Page {current} / {pageCount}
            </span>
            <button type="button" onClick={() => setPage(current + 1)} disabled={current === pageCount} className="rounded p-1 hover:bg-slate-200 disabled:opacity-40" aria-label="Page suivante">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
