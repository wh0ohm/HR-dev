import { useEffect, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  width?: number
  footer?: ReactNode
}

export function Modal({ open, onClose, title, children, width = 480, footer }: Props) {
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(15,23,42,.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--bg-0)',
          border: '1px solid var(--bd)',
          borderRadius: 10,
          boxShadow: '0 16px 48px rgba(15,23,42,.18)',
          width: '100%', maxWidth: width,
          display: 'flex', flexDirection: 'column',
          maxHeight: 'calc(100vh - 64px)',
          overflow: 'hidden',
        }}
      >
        {title && (
          <header style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '14px 16px', borderBottom: '1px solid var(--bd)',
          }}>
            <h2 style={{ font: '600 14px/1.2 var(--font-sans)', margin: 0 }}>{title}</h2>
            <button
              onClick={onClose}
              style={{
                width: 28, height: 28, borderRadius: 5,
                border: '1px solid var(--bd)', background: 'var(--bg-0)',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--fg-2)',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
          </header>
        )}
        <div style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>{children}</div>
        {footer && (
          <footer style={{ padding: '12px 16px', borderTop: '1px solid var(--bd)', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            {footer}
          </footer>
        )}
      </div>
    </div>
  )
}
