import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Header } from '@/components/layout/Header'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/Badge'
import { Avatar } from '@/components/ui/Avatar'
import { EmptyState } from '@/components/ui/EmptyState'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import type { OnboardingRecord } from '@/types/hr'

const SERVICE_LABELS: Record<string, string> = {
  company_email: 'Email', hr_system: 'HR System', flow: 'Flow', webex: 'Webex',
}

export function OnboardingListPage() {
  const qc = useQueryClient()

  const { data: records = [], isLoading } = useQuery<OnboardingRecord[]>({
    queryKey: ['onboarding-list'],
    queryFn: () => api.get('/hr/onboarding').then(r => r.data),
  })

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/hr/onboarding/${id}/approve`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['onboarding-list'] })
      toast.success('Onboarding approved')
    },
    onError: () => toast.error('Failed to approve'),
  })

  return (
    <>
      <Header
        title="Onboarding"
        breadcrumb={['HR', 'Onboarding']}
        actions={
          <Link to="/hr/onboarding/new">
            <Button kind="primary" size="sm" leftIcon={
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>
            }>
              Onboard employee
            </Button>
          </Link>
        }
      />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <Card padding={0}>
          {isLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
              <div style={{ width: 24, height: 24, border: '3px solid var(--bd-2)', borderTopColor: 'var(--ac)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
            </div>
          ) : records.length === 0 ? (
            <EmptyState title="No onboarding requests" description="คลิก 'Onboard employee' เพื่อเริ่ม" />
          ) : (
            records.map((rec, i) => (
              <div key={rec.id} style={{
                padding: '14px 16px', borderBottom: i < records.length - 1 ? '1px solid var(--bd)' : 'none',
                display: 'flex', alignItems: 'center', gap: 14,
              }}>
                <Avatar name={rec.newUserName} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ font: '500 13.5px/1.2 var(--font-sans)', color: 'var(--fg-0)' }}>{rec.newUserName}</div>
                  <div style={{ font: '400 11.5px/1.3 var(--font-mono)', color: 'var(--fg-3)', marginTop: 2 }}>
                    {rec.newUserEmail} · {rec.position}
                  </div>
                  <div style={{ font: '400 11px/1 var(--font-sans)', color: 'var(--fg-3)', marginTop: 4 }}>
                    Services: {rec.services.map(s => SERVICE_LABELS[s]).join(', ')}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                  <StatusBadge status={rec.status} />
                  <span style={{ font: '400 10.5px/1 var(--font-mono)', color: 'var(--fg-3)' }}>
                    Start: {new Date(rec.startDate).toLocaleDateString('th-TH')}
                  </span>
                </div>
                {rec.status === 'pending' && (
                  <Button
                    kind="primary" size="sm"
                    disabled={approveMutation.isPending}
                    onClick={() => approveMutation.mutate(rec.id)}
                  >
                    Approve
                  </Button>
                )}
              </div>
            ))
          )}
        </Card>
      </main>
    </>
  )
}
