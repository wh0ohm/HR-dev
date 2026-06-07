import type { ReactNode, CSSProperties } from 'react'

interface Props {
  title?: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  padding?: number
  style?: CSSProperties
}

export function Card({ title, subtitle, action, children, padding = 16, style }: Props) {
  return (
    <section style={{
      background: 'var(--bg-0)',
      border: '1px solid var(--bd)',
      borderRadius: 8,
      ...style,
    }}>
      {(title ?? action) && (
        <header style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 16px', borderBottom: '1px solid var(--bd)',
        }}>
          <div>
            {title && <h3 style={{ font: '600 13px/1.3 var(--font-sans)', margin: 0, letterSpacing: '-.005em' }}>{title}</h3>}
            {subtitle && <p style={{ font: '400 12px/1.4 var(--font-sans)', color: 'var(--fg-2)', margin: '2px 0 0' }}>{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div style={{ padding }}>{children}</div>
    </section>
  )
}
