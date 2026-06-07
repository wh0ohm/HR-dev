import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore, homePath } from '@/stores/authStore'
import api from '@/lib/api'
import type { AuthUser } from '@/types/auth'

export function AuthCallbackPage() {
  const navigate = useNavigate()
  const { setUser } = useAuthStore()

  useEffect(() => {
    api.get<AuthUser>('/auth/me')
      .then(({ data }) => {
        setUser(data)
        navigate(homePath(data.roleName), { replace: true })
      })
      .catch(() => {
        navigate('/login?error=oauth_failed', { replace: true })
      })
  }, [navigate, setUser])

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-gray-500 text-sm">กำลังเข้าสู่ระบบ...</p>
      </div>
    </div>
  )
}
