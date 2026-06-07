import type { ReactNode } from 'react'

interface Props {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ icon, title, description, action }: Props) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: '48px 24px', textAlign: 'center', gap: 12,
    }}>
      {icon && (
        <div style={{
          width: 48, height: 48, borderRadius: 12,
          background: 'var(--bg-2)', color: 'var(--fg-3)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {icon}
        </div>
      )}
      <div>
        <p style={{ font: '500 13.5px/1.3 var(--font-sans)', color: 'var(--fg-1)', margin: 0 }}>{title}</p>
        {description && <p style={{ font: '400 12px/1.5 var(--font-sans)', color: 'var(--fg-3)', margin: '4px 0 0' }}>{description}</p>}
      </div>
      {action}
    </div>
  )
}
