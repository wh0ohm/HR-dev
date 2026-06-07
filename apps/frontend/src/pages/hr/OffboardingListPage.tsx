import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Header } from '@/components/layout/Header'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/Badge'
import { Avatar } from '@/components/ui/Avatar'
import { Modal } from '@/components/ui/Modal'
import { Select, Field } from '@/components/ui/Input'
import { EmptyState } from '@/components/ui/EmptyState'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'
import type { OffboardingRecord, EmployeeSummary, DispositionType, ForwardDuration } from '@/types/hr'

const STATUS_LABELS: Record<string, string> = {
  pending_disposition: 'Pending Disposition',
  disposition_done: 'Disposition Done',
  approved: 'Approved',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

const DURATION_OPTIONS = [
  { value: '30_days', label: '30 days' },
  { value: '60_days', label: '60 days' },
  { value: '90_days', label: '90 days' },
  { value: 'until_stopped', label: 'Until stopped' },
]

export function OffboardingListPage() {
  const qc = useQueryClient()
  const user = useAuthStore(s => s.user)
  const isManager = user?.roleName === 'manager'
  const [dispositionModal, setDispositionModal] = useState<OffboardingRecord | null>(null)
  const [dispForm, setDispForm] = useState<{ type: DispositionType; forwardToId: string; forwardDuration: ForwardDuration | ''; note: string }>({
    type: 'delete_all', forwardToId: '', forwardDuration: '', note: '',
  })

  const { data: allRecords = [], isLoading } = useQuery<OffboardingRecord[]>({
    queryKey: ['offboarding-list'],
    queryFn: () => api.get('/hr/offboarding').then(r => r.data),
  })

  // Managers only see offboardings for their direct reports
  const records = isManager
    ? allRecords.filter(r => r.user?.reportToId === user?.id)
    : allRecords

  const { data: employees = [] } = useQuery<EmployeeSummary[]>({
    queryKey: ['employees-list'],
    queryFn: () => api.get('/hr/employees').then(r => r.data),
  })

  const dispositionMutation = useMutation({
    mutationFn: (id: string) => api.post(`/hr/offboarding/${id}/disposition`, {
      dispositionType: dispForm.type,
      forwardToId: dispForm.type === 'forward_to' ? dispForm.forwardToId || null : null,
      forwardDuration: dispForm.type === 'forward_to' ? dispForm.forwardDuration || null : null,
      managerNote: dispForm.note || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['offboarding-list'] })
      toast.success('Disposition submitted')
      setDispositionModal(null)
    },
    onError: () => toast.error('Failed to submit disposition'),
  })

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/hr/offboarding/${id}/approve`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['offboarding-list'] })
      toast.success('Offboarding approved')
    },
    onError: () => toast.error('Failed to approve'),
  })

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/hr/offboarding/${id}/cancel`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['offboarding-list'] })
      toast.success('Offboarding cancelled')
    },
    onError: () => toast.error('Failed to cancel'),
  })

  return (
    <>
      <Header
        title="Offboarding"
        breadcrumb={[isManager ? 'Workspace' : 'HR', 'Offboarding']}
        actions={
          !isManager ? (
            <Link to="/hr/offboarding/new">
              <Button kind="primary" size="sm" leftIcon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>}>
                Offboard employee
              </Button>
            </Link>
          ) : undefined
        }
      />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <Card padding={0}>
          {isLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
              <div style={{ width: 24, height: 24, border: '3px solid var(--bd-2)', borderTopColor: 'var(--ac)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
            </div>
          ) : records.length === 0 ? (
            <EmptyState
              title="No offboarding requests"
              description={isManager ? 'No pending offboarding for your direct reports' : undefined}
            />
          ) : (
            records.map((rec, i) => (
              <div key={rec.id} style={{
                padding: '14px 16px', borderBottom: i < records.length - 1 ? '1px solid var(--bd)' : 'none',
                display: 'flex', alignItems: 'center', gap: 14,
              }}>
                <Avatar name={rec.user?.name ?? '?'} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ font: '500 13.5px/1.2 var(--font-sans)', color: 'var(--fg-0)' }}>{rec.user?.name}</div>
                  <div style={{ font: '400 11.5px/1.3 var(--font-mono)', color: 'var(--fg-3)', marginTop: 2 }}>
                    Last day: {new Date(rec.lastWorkingDate).toLocaleDateString('th-TH')}
                  </div>
                  {rec.emailDisposition && (
                    <div style={{ font: '400 11px/1 var(--font-sans)', color: 'var(--fg-2)', marginTop: 4 }}>
                      Disposition: {rec.emailDisposition.dispositionType === 'delete_all' ? 'Delete all' : `Forward (${rec.emailDisposition.forwardDuration?.replace('_', ' ')})`}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                  <StatusBadge status={rec.status} />
                  <span style={{ font: '400 10.5px/1 var(--font-mono)', color: 'var(--fg-3)' }}>
                    {STATUS_LABELS[rec.status]}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {rec.status === 'pending_disposition' && isManager && (
                    <Button size="sm" kind="secondary" onClick={() => {
                      setDispositionModal(rec)
                      setDispForm({ type: 'delete_all', forwardToId: '', forwardDuration: '', note: '' })
                    }}>
                      Email Disposition
                    </Button>
                  )}
                  {rec.status === 'disposition_done' && isManager && (
                    <Button size="sm" kind="primary" disabled={approveMutation.isPending} onClick={() => approveMutation.mutate(rec.id)}>
                      Approve
                    </Button>
                  )}
                  {['pending_disposition', 'disposition_done'].includes(rec.status) && !isManager && (
                    <Button
                      size="sm" kind="danger"
                      disabled={cancelMutation.isPending}
                      onClick={() => { if (window.confirm(`Cancel offboarding for ${rec.user?.name}?`)) cancelMutation.mutate(rec.id) }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </Card>

        {/* Disposition Modal */}
        <Modal
          open={dispositionModal !== null}
          onClose={() => setDispositionModal(null)}
          title={`Email Disposition — ${dispositionModal?.user?.name}`}
          width={520}
          footer={
            <>
              <Button kind="secondary" size="sm" onClick={() => setDispositionModal(null)}>Cancel</Button>
              <Button
                kind="primary" size="sm"
                disabled={dispositionMutation.isPending || (dispForm.type === 'forward_to' && !dispForm.forwardToId)}
                onClick={() => dispositionModal && dispositionMutation.mutate(dispositionModal.id)}
              >
                {dispositionMutation.isPending ? 'Submitting…' : 'Submit disposition'}
              </Button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <p style={{ font: '500 12px/1 var(--font-sans)', color: 'var(--fg-1)', marginBottom: 10 }}>What should happen to this employee's email?</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(['delete_all', 'forward_to'] as DispositionType[]).map(opt => (
                  <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '10px 12px', border: `1px solid ${dispForm.type === opt ? 'var(--ac)' : 'var(--bd)'}`, borderRadius: 6, background: dispForm.type === opt ? 'color-mix(in oklab, var(--ac) 5%, transparent)' : 'var(--bg-0)' }}>
                    <input type="radio" checked={dispForm.type === opt} onChange={() => setDispForm(f => ({ ...f, type: opt }))} style={{ display: 'none' }} />
                    <div style={{ width: 14, height: 14, borderRadius: '50%', border: `2px solid ${dispForm.type === opt ? 'var(--ac)' : 'var(--bd-2)'}`, background: dispForm.type === opt ? 'var(--ac)' : 'var(--bg-0)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {dispForm.type === opt && <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#fff' }} />}
                    </div>
                    <div>
                      <div style={{ font: '500 13px/1.2 var(--font-sans)', color: 'var(--fg-0)' }}>{opt === 'delete_all' ? 'Delete all emails' : 'Forward to another employee'}</div>
                      <div style={{ font: '400 11.5px/1.3 var(--font-sans)', color: 'var(--fg-2)', marginTop: 2 }}>
                        {opt === 'delete_all' ? 'All emails will be deleted on last working day' : 'Redirect incoming emails to a colleague'}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {dispForm.type === 'forward_to' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <Field label="Forward to" required>
                  <Select
                    value={dispForm.forwardToId}
                    onChange={e => setDispForm(f => ({ ...f, forwardToId: e.target.value }))}
                    options={employees.filter(e => e.id !== dispositionModal?.userId && e.isActive).map(e => ({ value: e.id, label: e.name }))}
                    placeholder="Select employee"
                  />
                </Field>
                <Field label="Duration">
                  <Select
                    value={dispForm.forwardDuration}
                    onChange={e => setDispForm(f => ({ ...f, forwardDuration: e.target.value as ForwardDuration }))}
                    options={DURATION_OPTIONS}
                    placeholder="Select duration"
                  />
                </Field>
              </div>
            )}

            <Field label="Manager note (optional)">
              <textarea
                value={dispForm.note}
                onChange={e => setDispForm(f => ({ ...f, note: e.target.value }))}
                placeholder="Additional notes…"
                rows={2}
                style={{ width: '100%', padding: '8px 10px', border: '1px solid var(--bd-2)', borderRadius: 5, font: '400 13px/1.5 var(--font-sans)', fontFamily: 'inherit', background: 'var(--bg-0)', color: 'var(--fg-0)', outline: 'none', resize: 'vertical' }}
              />
            </Field>
          </div>
        </Modal>
      </main>
    </>
  )
}
