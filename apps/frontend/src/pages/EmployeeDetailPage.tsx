import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useAuthStore } from '@/stores/authStore'
import api from '@/lib/api'
import type { Employee } from '@/types/hr'

const ROLE_TONE: Record<string, 'slate' | 'blue' | 'purple' | 'amber'> = {
  user: 'slate', manager: 'blue', hr: 'purple', admin: 'amber',
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--bd)' }}>
      <div style={{ width: 140, font: '500 12px/1.4 var(--font-sans)', color: 'var(--fg-3)', flexShrink: 0 }}>{label}</div>
      <div style={{ font: '400 13px/1.4 var(--font-sans)', color: 'var(--fg-0)' }}>{value ?? '—'}</div>
    </div>
  )
}

export function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuthStore()

  const { data: emp, isLoading, isError } = useQuery<Employee>({
    queryKey: ['employee', id],
    queryFn: () => api.get(`/employees/${id}`).then(r => r.data),
    enabled: !!id,
  })

  const isHrAdmin = user?.roleName === 'hr' || user?.roleName === 'admin'

  if (isLoading) {
    return (
      <>
        <Header title="Employee" breadcrumb={['Employees', 'Detail']} />
        <main style={{ gridArea: 'main', background: 'var(--bg-1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <LoadingSpinner />
        </main>
      </>
    )
  }

  if (isError || !emp) {
    return (
      <>
        <Header title="Employee" breadcrumb={['Employees', 'Detail']} />
        <main style={{ gridArea: 'main', background: 'var(--bg-1)', padding: '20px 24px' }}>
          <p style={{ color: 'var(--er)', font: '400 13px/1.5 var(--font-sans)' }}>Employee not found.</p>
          <Button kind="ghost" onClick={() => navigate('/employees')}>Back to list</Button>
        </main>
      </>
    )
  }

  return (
    <>
      <Header title={emp.name} breadcrumb={['Employees', emp.name]} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>

        {/* Profile header */}
        <Card style={{ padding: '20px 24px', marginBottom: 'var(--gap)', display: 'flex', alignItems: 'center', gap: 20 }}>
          <Avatar name={emp.name} size={52} />
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <span style={{ font: '600 18px/1.2 var(--font-sans)' }}>{emp.name}</span>
              <Badge tone={ROLE_TONE[emp.roleName] ?? 'slate'} size="sm">
                {emp.roleName.charAt(0).toUpperCase() + emp.roleName.slice(1)}
              </Badge>
              {emp.isLocked && <Badge tone="red" size="sm">Locked</Badge>}
              {!emp.isActive && <Badge tone="slate" size="sm">Inactive</Badge>}
            </div>
            <div style={{ font: '400 13px/1 var(--font-sans)', color: 'var(--fg-2)' }}>{emp.email}</div>
          </div>
          {isHrAdmin && (
            <Button kind="ghost" size="sm" onClick={() => navigate('/employees')}>
              ← All Employees
            </Button>
          )}
        </Card>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--gap)' }}>
          {/* Personal Info */}
          <Card style={{ padding: '16px 20px' }}>
            <div style={{ font: '600 13px/1 var(--font-sans)', marginBottom: 4 }}>Personal Information</div>
            <div>
              <InfoRow label="Full Name" value={emp.name} />
              <InfoRow label="Email" value={emp.email} />
              <InfoRow label="Position" value={emp.position} />
              <InfoRow label="Phone" value={emp.phone} />
              <InfoRow label="Start Date" value={emp.startDate ? new Date(emp.startDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : null} />
            </div>
          </Card>

          {/* Organization */}
          <Card style={{ padding: '16px 20px' }}>
            <div style={{ font: '600 13px/1 var(--font-sans)', marginBottom: 4 }}>Organization</div>
            <div>
              <InfoRow label="Department" value={emp.department?.name} />
              <InfoRow label="Role" value={
                <Badge tone={ROLE_TONE[emp.roleName] ?? 'slate'} size="sm">
                  {emp.roleName.charAt(0).toUpperCase() + emp.roleName.slice(1)}
                </Badge>
              } />
              <InfoRow label="Reports To" value={emp.reportTo?.name} />
              <InfoRow label="Status" value={
                emp.isLocked ? <Badge tone="red" size="sm">Locked</Badge>
                  : emp.isActive ? <Badge tone="green" size="sm">Active</Badge>
                  : <Badge tone="slate" size="sm">Inactive</Badge>
              } />
            </div>
          </Card>
        </div>

      </main>
    </>
  )
}
