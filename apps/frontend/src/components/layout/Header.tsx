import { useState, type ReactNode } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { useNotificationStore } from '@/stores/notificationStore'
import { NotificationDropdown } from '@/components/NotificationDropdown'

interface Props {
  title: string
  subtitle?: string
  breadcrumb?: string[]
  actions?: ReactNode
}

export function Header({ title, subtitle, breadcrumb, actions }: Props) {
  const { user } = useAuthStore()
  const unreadCount = useNotificationStore(s => s.unreadCount)
  const [dropdownOpen, setDropdownOpen] = useState(false)

  return (
    <header style={{
      gridArea: 'top',
      borderBottom: '1px solid var(--bd)',
      background: 'var(--bg-0)',
      padding: 'var(--pad-top)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: 16,
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        {breadcrumb && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, font: '400 11.5px/1 var(--font-sans)', color: 'var(--fg-2)' }}>
            {breadcrumb.map((b, i) => (
              <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {i > 0 && <span style={{ color: 'var(--fg-3)' }}>/</span>}
                <span style={{ color: i === breadcrumb.length - 1 ? 'var(--fg-1)' : 'var(--fg-2)' }}>{b}</span>
              </span>
            ))}
          </div>
        )}
        <h1 style={{ font: '600 18px/1.2 var(--font-sans)', margin: 0, letterSpacing: '-.015em', color: 'var(--fg-0)' }}>{title}</h1>
        {subtitle && <p style={{ font: '400 12.5px/1.3 var(--font-sans)', color: 'var(--fg-2)', margin: '2px 0 0' }}>{subtitle}</p>}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {actions}

        {/* Notification bell */}
        <div style={{ position: 'relative' }}>
          <button
            aria-label="Notifications"
            onClick={() => setDropdownOpen(v => !v)}
            style={{
              width: 34, height: 34, borderRadius: 6,
              border: dropdownOpen ? '1px solid var(--ac)' : '1px solid var(--bd-2)',
              background: dropdownOpen ? 'var(--bg-1)' : 'var(--bg-0)',
              color: 'var(--fg-1)', cursor: 'pointer', position: 'relative',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M6 9a6 6 0 1 1 12 0v3l2 4H4l2-4z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute', top: 6, right: 6,
                minWidth: 14, height: 14,
                background: 'var(--er)', color: '#fff', borderRadius: 10,
                font: '600 9.5px/14px var(--font-sans)', textAlign: 'center', padding: '0 3px',
              }}>{unreadCount > 99 ? '99+' : unreadCount}</span>
            )}
          </button>

          {dropdownOpen && (
            <NotificationDropdown onClose={() => setDropdownOpen(false)} />
          )}
        </div>

        {/* User avatar */}
        {user && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '5px 10px',
            border: '1px solid var(--bd)', borderRadius: 6, background: 'var(--bg-0)',
          }}>
            <div style={{
              width: 22, height: 22, borderRadius: '50%',
              background: 'var(--ac)', color: '#fff',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              font: '600 9px/1 var(--font-sans)',
              flexShrink: 0,
            }}>
              {user.name.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase()}
            </div>
            <span style={{ font: '500 12.5px/1 var(--font-sans)', color: 'var(--fg-0)', whiteSpace: 'nowrap' }}>{user.name}</span>
          </div>
        )}
      </div>
    </header>
  )
}
