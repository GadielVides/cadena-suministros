import { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'

export interface Column<T> {
  key: keyof T | string
  label: string
  render?: (row: T) => ReactNode
  className?: string
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[]
  isLoading?: boolean
  error?: string | null
  actions?: (row: T) => ReactNode
  keyExtractor: (row: T) => string | number
  emptyMessage?: string
  rowClassName?: (row: T) => string
}

export function DataTable<T>({
  columns,
  data,
  isLoading,
  error,
  actions,
  keyExtractor,
  emptyMessage = 'Sin registros',
  rowClassName,
}: DataTableProps<T>) {
  const firstRow = data[0] as Record<string, unknown> | undefined
  const hasCodigo = Boolean(firstRow && typeof firstRow.codigo !== 'undefined')
  const visibleColumns = columns.filter((col) => !String(col.key).startsWith('id_'))
  const mergedColumns = hasCodigo && !visibleColumns.some((col) => String(col.key) === 'codigo')
    ? [{ key: 'codigo', label: 'Codigo', className: 'w-28 text-[#A29BFE] font-mono' }, ...visibleColumns]
    : visibleColumns

  if (isLoading) {
    return (
      <div className="glass-card flex items-center justify-center py-16">
        <Loader2 size={28} strokeWidth={1.5} className="text-[#A29BFE] animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="glass-card text-center py-12">
        <p className="text-red-400 text-sm">{error}</p>
      </div>
    )
  }

  return (
    <div className="glass-card !p-0 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-white/10">
              {mergedColumns.map((col) => (
                <th
                  key={String(col.key)}
                  className={`px-4 py-3 text-left text-white/50 font-medium text-xs uppercase tracking-wider ${col.className ?? ''}`}
                >
                  {col.label}
                </th>
              ))}
              {actions && (
                <th className="px-4 py-3 text-right text-white/50 font-medium text-xs uppercase tracking-wider w-24">
                  Acciones
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={mergedColumns.length + (actions ? 1 : 0)}
                  className="px-4 py-12 text-center text-white/30 text-sm"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <motion.tr
                  key={keyExtractor(row)}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: idx * 0.03 }}
                  className={`border-b border-white/5 hover:bg-white/[0.03] transition-colors ${rowClassName ? rowClassName(row) : ''}`}
                >
                  {mergedColumns.map((col) => (
                    <td key={String(col.key)} className={`px-4 py-3 text-white/80 align-top ${col.className ?? ''}`}>
                      {col.render
                        ? col.render(row)
                        : String((row as Record<string, unknown>)[col.key as string] ?? '—')}
                    </td>
                  ))}
                  {actions && (
                    <td className="px-4 py-3 text-right">
                      {actions(row)}
                    </td>
                  )}
                </motion.tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}


