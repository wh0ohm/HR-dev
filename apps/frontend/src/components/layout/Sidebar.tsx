import { NavLink, useNavigate } from 'react-router-dom'
import {
  Home, Target, Users, List, UserPlus, UserMinus,
  FileText, Lock, Calendar, ArrowLeftRight, Shield, LogOut, type LucideIcon,
} from 'lucide-react'
import { useAuthStore, homePath } from '@/stores/authStore'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import api from '@/lib/api'
import { useQueryClient } from '@tanstack/react-query'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  featureKey?: string
}

const ALL_NAV: NavItem[] = [
  { to: '/__dashboard__',      label: 'Dashboard',             icon: Home,           featureKey: 'nav.dashboard' },
  { to: '/kpi',                label: 'My KPI',                icon: FileText,       featureKey: 'nav.kpi' },
  { to: '/history',            label: 'History',               icon: List,           featureKey: 'nav.history' },
  { to: '/manager/team',       label: 'My Team',               icon: Users,          featureKey: 'nav.my_team' },
  { to: '/secondary-grading',  label: 'Secondary Grading',     icon: Target,         featureKey: 'nav.secondary_grading' },
  { to: '/employees',          label: 'Employees',             icon: Users,          featureKey: 'nav.employees' },
  { to: '/admin/submissions',  label: 'All Submissions',       icon: List,           featureKey: 'nav.submissions' },
  { to: '/hr/onboarding',      label: 'Onboard',               icon: UserPlus,       featureKey: 'nav.onboarding' },
  { to: '/hr/offboarding',     label: 'Offboard',              icon: UserMinus,      featureKey: 'nav.offboarding' },
  { to: '/hr/grading',         label: 'Grade Roster',          icon: Target,         featureKey: 'nav.grading' },
  { to: '/hr/core-kpi',        label: 'Core Tasks',            icon: Lock,           featureKey: 'nav.core_kpi' },
  { to: '/admin/cycles',       label: 'KPI Cycles',            icon: Calendar,       featureKey: 'nav.cycles' },
  { to: '/admin/services',     label: 'Service Configuration', icon: ArrowLeftRight, featureKey: 'nav.services' },
  { to: '/admin/roles',        label: 'Roles & Permissions',   icon: Shield,         featureKey: 'nav.roles' },
  { to: '/admin/audit',        label: 'Audit Log',             icon: FileText,       featureKey: 'nav.audit' },
]

const ROLE_BADGE: Record<string, { label: string; tone: Parameters<typeof Badge>[0]['tone'] }> = {
  user:    { label: 'User',    tone: 'slate' },
  manager: { label: 'Manager', tone: 'blue' },
  hr:      { label: 'HR',      tone: 'purple' },
  admin:   { label: 'Admin',   tone: 'amber' },
}

export function Sidebar() {
  const { user, clearUser } = useAuthStore()
  const navigate = useNavigate()
  const qc = useQueryClient()

  if (!user) return null

  const dashboard = homePath(user.roleName)
  const features = user.features ?? []

  const items = ALL_NAV
    .map(item => item.to === '/__dashboard__' ? { ...item, to: dashboard } : item)
    .filter(item => !item.featureKey || features.includes(item.featureKey))

  const rb = ROLE_BADGE[user.roleName] ?? { label: user.roleName, tone: 'slate' as const }

  async function handleSignOut() {
    await api.post('/auth/logout').catch(() => {})
    qc.clear()
    clearUser()
    navigate('/login', { replace: true })
  }

  return (
    <aside style={{
      gridArea: 'side',
      background: 'var(--bg-1)',
      borderRight: '1px solid var(--bd)',
      display: 'flex', flexDirection: 'column',
      overflowY: 'auto',
    }}>
      {/* Brand */}
      <div style={{ padding: '14px 16px 12px', borderBottom: '1px solid var(--bd)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{
          width: 26, height: 26, borderRadius: 6,
          background: 'var(--ac)', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          font: '700 13px/1 var(--font-sans)',
        }}>K</div>
        <div>
          <div style={{ font: '600 13px/1.1 var(--font-sans)' }}>KPI Portal</div>
          <div style={{ font: '400 10.5px/1.2 var(--font-mono)', color: 'var(--fg-3)' }}>v1.0</div>
        </div>
      </div>

      {/* User card */}
      <div style={{ padding: '12px 12px 8px' }}>
        <div style={{ font: '500 10px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.08em', padding: '0 4px 8px' }}>
          Signed in as
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 6 }}>
          <Avatar name={user.name} size={28} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ font: '500 12.5px/1.2 var(--font-sans)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</div>
            <div style={{ marginTop: 2 }}><Badge tone={rb.tone} size="xs">{rb.label}</Badge></div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
        <div style={{ font: '500 10px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.08em', padding: '10px 8px 6px' }}>
          Workspace
        </div>
        {items.map(item => (
          <NavLink key={item.to} to={item.to} end={item.to === dashboard}
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: 10,
              padding: 'var(--pad-nav)', borderRadius: 5,
              background: isActive ? 'var(--bg-0)' : 'transparent',
              border: isActive ? '1px solid var(--bd)' : '1px solid transparent',
              color: isActive ? 'var(--fg-0)' : 'var(--fg-1)',
              font: '500 12.5px/1 var(--font-sans)',
              textDecoration: 'none',
              boxShadow: isActive ? '0 1px 0 rgba(0,0,0,.02)' : 'none',
            })}
          >
            {({ isActive }) => (
              <>
                <span style={{ color: isActive ? 'var(--ac)' : 'var(--fg-2)', display: 'inline-flex' }}><item.icon size={16} strokeWidth={1.6} /></span>
                <span style={{ flex: 1 }}>{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div style={{ borderTop: '1px solid var(--bd)', padding: '12px 14px' }}>
        <button onClick={handleSignOut} style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          width: '100%', height: 30,
          background: 'var(--bg-0)', border: '1px solid var(--bd-2)', borderRadius: 5,
          color: 'var(--fg-1)', font: '500 11.5px/1 var(--font-sans)',
          cursor: 'pointer', fontFamily: 'inherit',
        }}>
          <LogOut size={12} strokeWidth={2} />
          Sign out
        </button>
      </div>
    </aside>
  )
}
