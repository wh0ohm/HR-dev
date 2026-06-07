import type { ReactNode, CSSProperties } from 'react'

export interface Column<T> {
  key: string
  header: string
  width?: number | string
  align?: 'left' | 'center' | 'right'
  render: (row: T) => ReactNode
}

interface Props<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  emptyState?: ReactNode
  stickyHeader?: boolean
}

const thStyle: CSSProperties = {
  font: '500 11px/1 var(--font-sans)',
  color: 'var(--fg-2)',
  textTransform: 'uppercase',
  letterSpacing: '.06em',
  padding: '8px 12px',
  textAlign: 'left',
  borderBottom: '1px solid var(--bd)',
  background: 'var(--bg-1)',
  whiteSpace: 'nowrap',
}

const tdStyle: CSSProperties = {
  padding: '10px 12px',
  font: '400 13px/1.4 var(--font-sans)',
  color: 'var(--fg-0)',
  borderBottom: '1px solid var(--bd)',
  verticalAlign: 'middle',
}

export function Table<T>({ columns, rows, rowKey, onRowClick, emptyState, stickyHeader }: Props<T>) {
  return (
    <div style={{ overflowX: 'auto', width: '100%' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
        <thead style={stickyHeader ? { position: 'sticky', top: 0, zIndex: 1 } : {}}>
          <tr>
            {columns.map(col => (
              <th key={col.key} style={{ ...thStyle, width: col.width, textAlign: col.align ?? 'left' }}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && emptyState ? (
            <tr>
              <td colSpan={columns.length} style={{ padding: 0, border: 'none' }}>
                {emptyState}
              </td>
            </tr>
          ) : (
            rows.map(row => (
              <tr
                key={rowKey(row)}
                onClick={() => onRowClick?.(row)}
                style={{ cursor: onRowClick ? 'pointer' : 'default' }}
                onMouseEnter={e => { if (onRowClick) (e.currentTarget as HTMLElement).style.background = 'var(--bg-1)' }}
                onMouseLeave={e => { if (onRowClick) (e.currentTarget as HTMLElement).style.background = '' }}
              >
                {columns.map(col => (
                  <td key={col.key} style={{ ...tdStyle, textAlign: col.align ?? 'left' }}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
