import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/Badge'
import { Avatar } from '@/components/ui/Avatar'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import type { KpiSubmission, KpiCycle, Grade } from '@/types/kpi'

interface TeamMember { name: string; email: string; position: string | null; department: { name: string } | null }
interface TeamSubmission extends KpiSubmission {
  user: TeamMember
  cycle: KpiCycle
}

const GRADES: Grade[] = ['A', 'B', 'C', 'D', 'F']
const GRADE_COLOR: Record<Grade, string> = { A: 'var(--ok)', B: 'var(--ac)', C: 'var(--ac)', D: 'var(--wn)', F: 'var(--er)' }

function GradePicker({ value, onChange }: { value: Grade | null; onChange: (g: Grade) => void }) {
  return (
    <div style={{ display: 'flex', gap: 3 }}>
      {GRADES.map(g => (
        <button
          key={g}
          type="button"
          onClick={() => onChange(g)}
          style={{
            width: 30, height: 26,
            background: value === g ? GRADE_COLOR[g] : 'var(--bg-0)',
            color: value === g ? '#fff' : 'var(--fg-2)',
            border: `1px solid ${value === g ? GRADE_COLOR[g] : 'var(--bd-2)'}`,
            borderRadius: 4, cursor: 'pointer',
            font: '600 11px/1 var(--font-sans)', fontFamily: 'inherit',
            transition: 'background 100ms, color 100ms',
          }}
        >{g}</button>
      ))}
    </div>
  )
}

export function ManagerTeamPage() {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<TeamSubmission | null>(null)
  const [comment, setComment] = useState('')
  const [modalMode, setModalMode] = useState<'approve' | 'disapprove' | null>(null)
  const [taskGrades, setTaskGrades] = useState<Record<string, Grade>>({})

  const { data: submissions = [], isLoading } = useQuery<TeamSubmission[]>({
    queryKey: ['team-submissions'],
    queryFn: () => api.get('/kpi/submissions/team').then(r => r.data),
  })

  function openApprove(sub: TeamSubmission) {
    setSelected(sub)
    setComment('')
    const grades: Record<string, Grade> = {}
    for (const t of sub.tasks) {
      if (t.actualGrade) grades[t.id] = t.actualGrade as Grade
    }
    setTaskGrades(grades)
    setModalMode('approve')
  }

  function openDisapprove(sub: TeamSubmission) {
    setSelected(sub)
    setComment('')
    setModalMode('disapprove')
  }

  const allGraded = selected
    ? selected.tasks.every(t => taskGrades[t.id] != null)
    : false

  const approveMutation = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) =>
      api.patch(`/kpi/submissions/${id}/approve`, {
        comment: comment || null,
        taskGrades: Object.entries(taskGrades).map(([taskId, grade]) => ({ taskId, grade })),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-submissions'] })
      toast.success('Submission approved')
      setModalMode(null)
      setSelected(null)
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error
      toast.error(msg ?? 'Failed to approve')
    },
  })

  const disapproveMutation = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment: string }) =>
      api.patch(`/kpi/submissions/${id}/disapprove`, { comment }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-submissions'] })
      toast.success('Returned for revision')
      setModalMode(null)
      setSelected(null)
    },
    onError: () => toast.error('Failed to return submission'),
  })

  const summary = {
    total: submissions.length,
    submitted: submissions.filter(s => s.status === 'submitted').length,
    approved: submissions.filter(s => s.status === 'approved').length,
    pending: submissions.filter(s => s.status === 'draft').length,
  }

  return (
    <>
      <Header title="My Team" breadcrumb={['Workspace', 'My Team']} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <PageHeader title="Team KPI" subtitle="รายการ KPI ของทีม" />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--gap)', marginBottom: 'var(--gap)' }}>
          {[
            { label: 'Total', value: summary.total },
            { label: 'Submitted', value: summary.submitted, tone: 'blue' },
            { label: 'Approved', value: summary.approved, tone: 'green' },
            { label: 'Draft', value: summary.pending, tone: 'amber' },
          ].map(s => (
            <div key={s.label} style={{ background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 8, padding: '14px 16px' }}>
              <div style={{ font: '500 10.5px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>{s.label}</div>
              <div style={{ font: '600 24px/1 var(--font-sans)', color: s.tone === 'blue' ? 'var(--ac)' : s.tone === 'green' ? 'var(--ok)' : s.tone === 'amber' ? 'var(--wn)' : 'var(--fg-0)' }}>{s.value}</div>
            </div>
          ))}
        </div>

        <Card padding={0}>
          {isLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
              <div style={{ width: 24, height: 24, border: '3px solid var(--bd-2)', borderTopColor: 'var(--ac)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
            </div>
          ) : submissions.length === 0 ? (
            <EmptyState title="No team submissions" description="ไม่มี direct report ที่ส่ง KPI ในรอบนี้" />
          ) : (
            <div>
              {submissions.map(sub => (
                <div key={sub.id} style={{ padding: '14px 16px', borderBottom: '1px solid var(--bd)', display: 'flex', alignItems: 'center', gap: 14 }}>
                  <Avatar name={sub.user.name} size={36} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ font: '500 13.5px/1.2 var(--font-sans)', color: 'var(--fg-0)' }}>{sub.user.name}</div>
                    <div style={{ font: '400 11.5px/1.3 var(--font-mono)', color: 'var(--fg-3)', marginTop: 2 }}>{sub.user.position ?? sub.user.email}</div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-end' }}>
                    <StatusBadge status={sub.status} />
                    {sub.submittedAt && (
                      <span style={{ font: '400 10.5px/1 var(--font-mono)', color: 'var(--fg-3)' }}>
                        {new Date(sub.submittedAt).toLocaleDateString('th-TH')}
                      </span>
                    )}
                  </div>
                  {sub.status === 'submitted' && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button size="sm" kind="success" onClick={() => openApprove(sub)}>Approve & Grade</Button>
                      <Button size="sm" kind="danger" onClick={() => openDisapprove(sub)}>Return</Button>
                    </div>
                  )}
                  {sub.status === 'approved' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--ok)' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12l5 5 9-11"/></svg>
                      <span style={{ font: '500 12px/1 var(--font-sans)' }}>Approved</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {selected && modalMode === 'approve' && (
          <Modal
            open
            onClose={() => { setModalMode(null); setSelected(null) }}
            title={`Approve & Grade — ${selected.user.name}`}
            width={600}
            footer={
              <>
                <Button kind="secondary" size="sm" onClick={() => { setModalMode(null); setSelected(null) }}>Cancel</Button>
                <Button
                  kind="success" size="sm"
                  disabled={!allGraded || approveMutation.isPending}
                  onClick={() => approveMutation.mutate({ id: selected.id, comment: comment || undefined })}
                >
                  {approveMutation.isPending ? 'Approving…' : 'Confirm Approve'}
                </Button>
              </>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'var(--bg-1)', borderRadius: 6 }}>
                <Avatar name={selected.user.name} size={32} />
                <div>
                  <div style={{ font: '500 13px/1.2 var(--font-sans)' }}>{selected.user.name}</div>
                  <div style={{ font: '400 11.5px/1 var(--font-mono)', color: 'var(--fg-3)', marginTop: 2 }}>{selected.cycle.name}</div>
                </div>
              </div>

              {!allGraded && (
                <div style={{ padding: '8px 12px', background: 'color-mix(in oklab, var(--wn) 8%, transparent)', border: '1px solid color-mix(in oklab, var(--wn) 25%, transparent)', borderRadius: 6, font: '400 12px/1.4 var(--font-sans)', color: 'var(--wn)' }}>
                  กรุณาให้ grade ทุก task ก่อนกด Approve
                </div>
              )}

              {(['main', 'secondary', 'core'] as const).map(type => {
                const tasks = selected.tasks.filter(t => t.kpiType === type)
                if (tasks.length === 0) return null
                return (
                  <div key={type}>
                    <div style={{ font: '500 10.5px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>
                      {type} KPI ({tasks.length})
                    </div>
                    <div style={{ border: '1px solid var(--bd)', borderRadius: 6, overflow: 'hidden' }}>
                      {tasks.map((t, i) => (
                        <div key={t.id} style={{
                          display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px',
                          borderBottom: i < tasks.length - 1 ? '1px solid var(--bd)' : 'none',
                          background: 'var(--bg-0)',
                        }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ font: '400 13px/1.3 var(--font-sans)', color: 'var(--fg-1)' }}>{t.taskName}</div>
                            {t.weight > 0 && (
                              <span style={{ font: '400 10.5px/1 var(--font-mono)', color: 'var(--fg-3)' }}>{t.weight}%</span>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                              <span style={{ font: '400 9.5px/1 var(--font-sans)', color: 'var(--fg-3)' }}>Expected</span>
                              <span style={{ font: '600 12px/1 var(--font-mono)', color: t.expectedGrade ? GRADE_COLOR[t.expectedGrade as Grade] : 'var(--fg-3)' }}>
                                {t.expectedGrade ?? '—'}
                              </span>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                              <span style={{ font: '400 9.5px/1 var(--font-sans)', color: 'var(--fg-3)' }}>Grade</span>
                              <GradePicker
                                value={taskGrades[t.id] ?? null}
                                onChange={g => setTaskGrades(prev => ({ ...prev, [t.id]: g }))}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}

              <div>
                <label style={{ font: '500 12px/1 var(--font-sans)', color: 'var(--fg-1)', display: 'block', marginBottom: 6 }}>
                  Comment (optional)
                </label>
                <textarea
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  placeholder="Add a comment for the employee…"
                  rows={3}
                  style={{
                    width: '100%', padding: '8px 10px',
                    border: '1px solid var(--bd-2)', borderRadius: 5,
                    font: '400 13px/1.5 var(--font-sans)', fontFamily: 'inherit',
                    background: 'var(--bg-0)', color: 'var(--fg-0)',
                    resize: 'vertical', outline: 'none',
                  }}
                />
              </div>
            </div>
          </Modal>
        )}

        {selected && modalMode === 'disapprove' && (
          <Modal
            open
            onClose={() => { setModalMode(null); setSelected(null) }}
            title={`Return for Revision — ${selected.user.name}`}
            footer={
              <>
                <Button kind="secondary" size="sm" onClick={() => { setModalMode(null); setSelected(null) }}>Cancel</Button>
                <Button
                  kind="danger" size="sm"
                  disabled={!comment.trim() || disapproveMutation.isPending}
                  onClick={() => disapproveMutation.mutate({ id: selected.id, comment })}
                >
                  {disapproveMutation.isPending ? 'Returning…' : 'Return for Revision'}
                </Button>
              </>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'var(--bg-1)', borderRadius: 6 }}>
                <Avatar name={selected.user.name} size={32} />
                <div>
                  <div style={{ font: '500 13px/1.2 var(--font-sans)' }}>{selected.user.name}</div>
                  <div style={{ font: '400 11.5px/1 var(--font-mono)', color: 'var(--fg-3)', marginTop: 2 }}>{selected.cycle.name}</div>
                </div>
              </div>
              <div>
                <label style={{ font: '500 12px/1 var(--font-sans)', color: 'var(--fg-1)', display: 'block', marginBottom: 6 }}>
                  Reason for return *
                </label>
                <textarea
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  placeholder="กรุณาระบุเหตุผลที่ส่งกลับ (required)"
                  rows={3}
                  style={{
                    width: '100%', padding: '8px 10px',
                    border: '1px solid var(--bd-2)', borderRadius: 5,
                    font: '400 13px/1.5 var(--font-sans)', fontFamily: 'inherit',
                    background: 'var(--bg-0)', color: 'var(--fg-0)',
                    resize: 'vertical', outline: 'none',
                  }}
                />
              </div>
            </div>
          </Modal>
        )}
      </main>
    </>
  )
}
