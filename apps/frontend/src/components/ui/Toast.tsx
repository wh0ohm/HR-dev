import { useToastStore } from '@/stores/toastStore'

const ICONS = {
  success: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12l5 5 9-11"/></svg>,
  error:   <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6L6 18"/></svg>,
  info:    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v.5M12 11v6"/></svg>,
  warning: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/></svg>,
}

const COLORS = {
  success: { bg: 'var(--ok)', border: 'var(--ok)' },
  error:   { bg: 'var(--er)', border: 'var(--er)' },
  info:    { bg: 'var(--ac)', border: 'var(--ac)' },
  warning: { bg: 'var(--wn)', border: 'var(--wn)' },
}

export function ToastContainer() {
  const { toasts, remove } = useToastStore()

  if (toasts.length === 0) return null

  return (
    <div style={{
      position: 'fixed', bottom: 24, right: 24, zIndex: 200,
      display: 'flex', flexDirection: 'column-reverse', gap: 8,
      maxWidth: 360,
    }}>
      {toasts.map(t => {
        const color = COLORS[t.kind]
        return (
          <div key={t.id} style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '10px 14px',
            background: 'var(--bg-0)',
            border: `1px solid ${color.border}`,
            borderLeft: `3px solid ${color.bg}`,
            borderRadius: 7,
            boxShadow: '0 4px 16px rgba(15,23,42,.12)',
            color: 'var(--fg-0)',
            font: '400 13px/1.4 var(--font-sans)',
          }}>
            <span style={{ color: color.bg, flexShrink: 0 }}>{ICONS[t.kind]}</span>
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              onClick={() => remove(t.id)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--fg-3)', padding: 0, flexShrink: 0,
                display: 'flex', alignItems: 'center',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
          </div>
        )
      })}
    </div>
  )
}
