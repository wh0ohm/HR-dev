import type { ReactNode } from 'react'

interface Props {
  title: string
  subtitle?: string
  breadcrumb?: string[]
  actions?: ReactNode
}

export function PageHeader({ title, subtitle, breadcrumb, actions }: Props) {
  return (
    <div style={{ marginBottom: 20 }}>
      {breadcrumb && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, font: '400 11.5px/1 var(--font-sans)', color: 'var(--fg-2)', marginBottom: 6 }}>
          {breadcrumb.map((b, i) => (
            <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {i > 0 && <span style={{ color: 'var(--fg-3)' }}>/</span>}
              <span style={{ color: i === breadcrumb.length - 1 ? 'var(--fg-1)' : 'var(--fg-2)' }}>{b}</span>
            </span>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <h2 style={{ font: '600 17px/1.2 var(--font-sans)', margin: 0, letterSpacing: '-.01em', color: 'var(--fg-0)' }}>{title}</h2>
          {subtitle && <p style={{ font: '400 12.5px/1.4 var(--font-sans)', color: 'var(--fg-2)', margin: '4px 0 0' }}>{subtitle}</p>}
        </div>
        {actions && <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>{actions}</div>}
      </div>
    </div>
  )
}
