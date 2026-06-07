import { useRef, useEffect } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useNotificationStore } from '@/stores/notificationStore'
import type { AppNotification } from '@/stores/notificationStore'
import api from '@/lib/api'
import {
  ClipboardList, CheckCircle, RotateCcw, GraduationCap, Clock,
  LogOut, UserCheck, UserPlus, Lock, Bell,
} from 'lucide-react'

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

const TYPE_ICON: Record<string, React.ReactNode> = {
  kpi_submitted:          <ClipboardList size={15} />,
  kpi_approved:           <CheckCircle size={15} />,
  kpi_disapproved:        <RotateCcw size={15} />,
  kpi_graded:             <GraduationCap size={15} />,
  kpi_deadline_reminder:  <Clock size={15} />,
  offboarding_request:    <LogOut size={15} />,
  offboarding_approved:   <UserCheck size={15} />,
  offboarding_cancelled:  <RotateCcw size={15} />,
  onboarding_approved:    <UserPlus size={15} />,
  account_locked:         <Lock size={15} />,
  general:                <Bell size={15} />,
}

interface Props {
  onClose: () => void
}

export function NotificationDropdown({ onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const { notifications, markReadLocal, markAllReadLocal } = useNotificationStore()

  const readMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onMutate: (id) => markReadLocal(id),
  })

  const readAllMutation = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onMutate: () => markAllReadLocal(),
  })

  const clearMutation = useMutation({
    mutationFn: () => api.delete('/notifications/clear'),
    onSuccess: () => {
      const store = useNotificationStore.getState()
      useNotificationStore.setState({
        notifications: store.notifications.filter(n => !n.isRead),
      })
    },
  })

  useEffect(() => {
    function onMouseDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [onClose])

  function handleNotificationClick(n: AppNotification) {
    if (!n.isRead) readMutation.mutate(n.id)
  }

  return (
    <div
      ref={ref}
      style={{
        position: 'absolute', top: 'calc(100% + 8px)', right: 0, zIndex: 200,
        width: 360, maxHeight: 480,
        background: 'var(--bg-0)', border: '1px solid var(--bd)',
        borderRadius: 10, boxShadow: '0 16px 48px rgba(15,23,42,.18)',
        display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 14px', borderBottom: '1px solid var(--bd)',
      }}>
        <span style={{ font: '600 13px/1 var(--font-sans)' }}>Notifications</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={() => readAllMutation.mutate()}
            style={{ font: '400 11.5px/1 var(--font-sans)', color: 'var(--ac)', background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px' }}
          >Mark all read</button>
          <button
            onClick={() => clearMutation.mutate()}
            style={{ font: '400 11.5px/1 var(--font-sans)', color: 'var(--fg-3)', background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px' }}
          >Clear read</button>
        </div>
      </div>

      {/* List */}
      <div style={{ overflowY: 'auto', flex: 1 }}>
        {notifications.length === 0 ? (
          <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--fg-3)', font: '400 13px/1.5 var(--font-sans)' }}>
            No notifications
          </div>
        ) : (
          notifications.map(n => (
            <div
              key={n.id}
              onClick={() => handleNotificationClick(n)}
              style={{
                display: 'flex', alignItems: 'flex-start', gap: 10,
                padding: '11px 14px', borderBottom: '1px solid var(--bd)',
                cursor: 'pointer',
                background: n.isRead ? 'transparent' : 'var(--bg-1)',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-1)')}
              onMouseLeave={e => (e.currentTarget.style.background = n.isRead ? 'transparent' : 'var(--bg-1)')}
            >
              <span style={{
                width: 28, height: 28, borderRadius: 7, flexShrink: 0,
                background: 'var(--bg-2)', border: '1px solid var(--bd)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--fg-2)',
              }}>
                {TYPE_ICON[n.type] ?? <Bell size={15} />}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ font: `${n.isRead ? '400' : '500'} 12.5px/1.3 var(--font-sans)`, color: 'var(--fg-0)', marginBottom: 2 }}>
                  {n.title}
                </div>
                <div style={{ font: '400 11.5px/1.4 var(--font-sans)', color: 'var(--fg-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {n.message}
                </div>
                <div style={{ font: '400 11px/1 var(--font-mono)', color: 'var(--fg-3)', marginTop: 4 }}>
                  {timeAgo(n.createdAt)}
                </div>
              </div>
              {!n.isRead && (
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--ac)', flexShrink: 0, marginTop: 4 }} />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
