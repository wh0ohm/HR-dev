import { create } from 'zustand'
import api from '@/lib/api'

export interface AppNotification {
  id: string
  type: string
  title: string
  message: string
  isRead: boolean
  createdAt: string
  relatedEntityType: string | null
  relatedEntityId: string | null
}

interface NotificationState {
  notifications: AppNotification[]
  unreadCount: number
  ws: WebSocket | null
  connect: () => Promise<void>
  disconnect: () => void
  addNotification: (n: AppNotification) => void
  markReadLocal: (id: string) => void
  markAllReadLocal: () => void
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  ws: null,

  connect: async () => {
    try {
      const { data } = await api.get<AppNotification[]>('/notifications')
      set({ notifications: data, unreadCount: data.filter(n => !n.isRead).length })
    } catch {
      // Not authenticated yet — ignore
    }

    const { ws: existing } = get()
    if (existing?.readyState === WebSocket.OPEN || existing?.readyState === WebSocket.CONNECTING) return

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`)

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data as string) as { type: string; payload: AppNotification }
        if (msg.type === 'notification') get().addNotification(msg.payload)
      } catch {
        // ignore malformed messages
      }
    }

    ws.onclose = () => {
      set({ ws: null })
      const state = get()
      if (state.notifications.length > 0 || state.unreadCount > 0) {
        setTimeout(() => get().connect(), 5000)
      }
    }

    ws.onerror = () => ws.close()

    set({ ws })
  },

  disconnect: () => {
    const { ws } = get()
    if (ws) ws.close(1000, 'Logout')
    set({ ws: null, notifications: [], unreadCount: 0 })
  },

  addNotification: (n) =>
    set(s => ({
      notifications: [n, ...s.notifications],
      unreadCount: n.isRead ? s.unreadCount : s.unreadCount + 1,
    })),

  markReadLocal: (id) =>
    set(s => {
      const target = s.notifications.find(n => n.id === id)
      return {
        notifications: s.notifications.map(n => n.id === id ? { ...n, isRead: true } : n),
        unreadCount: target && !target.isRead ? Math.max(0, s.unreadCount - 1) : s.unreadCount,
      }
    }),

  markAllReadLocal: () =>
    set(s => ({
      notifications: s.notifications.map(n => ({ ...n, isRead: true })),
      unreadCount: 0,
    })),
}))
