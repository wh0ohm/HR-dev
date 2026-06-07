import { create } from 'zustand'
import type { AuthUser } from '@/types/auth'

interface AuthState {
  user: AuthUser | null
  isAuthenticated: boolean
  isLoading: boolean
  setUser: (user: AuthUser) => void
  clearUser: () => void
  setLoading: (v: boolean) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  setUser: (user) => set({ user, isAuthenticated: true, isLoading: false }),
  clearUser: () => set({ user: null, isAuthenticated: false, isLoading: false }),
  setLoading: (v) => set({ isLoading: v }),
}))

export const selectRole = (s: AuthState): string | null => s.user?.roleName ?? null

export const homePath = (roleName: string): string =>
  ['hr', 'admin'].includes(roleName) ? '/hr/dashboard' : '/dashboard'

export const useHasFeature = (key: string) =>
  useAuthStore(s => s.user?.features?.includes(key) ?? false)
