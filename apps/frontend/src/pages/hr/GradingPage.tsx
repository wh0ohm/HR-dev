import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import type { GradingSubmission, Employee } from '@/types/hr'
import type { Grade } from '@/types/kpi'

const GRADE_COLOR: Record<Grade, string> = { A: 'var(--ok)', B: 'var(--ac)', C: 'var(--ac)', D: 'var(--wn)', F: 'var(--er)' }

function GradeBadge({ grade, size = 'md' }: { grade: string | null; size?: 'sm' | 'md' | 'lg' }) {
  if (!grade) return <span style={{ font: '400 12px/1 var(--font-mono)', color: 'var(--fg-3)' }}>—</span>
  const g = grade as Grade
  const dims = size === 'lg' ? { width: 44, height: 38, fontSize: 20 } : size === 'sm' ? { width: 22, height: 18, fontSize: 11 } : { width: 28, height: 24, fontSize: 14 }
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: dims.width, height: dims.height, borderRadius: 4,
      background: GRADE_COLOR[g] ?? 'var(--fg-2)',
      color: '#fff', font: `700 ${dims.fontSize}px/1 var(--font-mono)`,
    }}>{grade}</span>
  )
}

type ModalTab = 'tasks' | 'grader'

export function GradingPage() {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<GradingSubmission | null>(null)
  const [activeTab, setActiveTab] = useState<ModalTab>('tasks')
  const [assigneeId, setAssigneeId] = useState('')
  const [reopenTarget, setReopenTarget] = useState<GradingSubmission | null>(null)

  const { data: submissions = [], isLoading } = useQuery<GradingSubmission[]>({
    queryKey: ['grading-list'],
    queryFn: () => api.get('/hr/grading').then(r => r.data),
  })

  const { data: employees = [] } = useQuery<Employee[]>({
    queryKey: ['employees'],
    queryFn: () => api.get('/hr/employees').then(r => r.data),
  })

  function openView(sub: GradingSubmission) {
    setSelected(sub)
    setAssigneeId(sub.secondaryGraderAssignedTo ?? '')
    setActiveTab('tasks')
  }

  function openAssignGrader(sub: GradingSubmission) {
    setSelected(sub)
    setAssigneeId(sub.secondaryGraderAssignedTo ?? '')
    setActiveTab('grader')
  }

  const assignMutation = useMutation({
    mutationFn: () => api.patch(`/hr/grade/${selected!.id}/secondary-grader`, { assigneeId: assigneeId || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['grading-list'] })
      toast.success('Secondary grader assigned')
      setSelected(prev => prev ? { ...prev, secondaryGraderAssignedTo: assigneeId || null } : null)
    },
    onError: () => toast.error('Failed to assign grader'),
  })

  const finalizeMutation = useMutation({
    mutationFn: (id: string) => api.post(`/hr/submissions/${id}/finalize`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['grading-list'] })
      toast.success('Submission finalized and graded')
      setSelected(null)
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      toast.error(msg ?? 'Failed to finalize submission')
    },
  })

  const reopenMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/hr/submissions/${id}/reopen`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['grading-list'] })
      toast.success('Submission reopened')
      setReopenTarget(null)
    },
    onError: () => toast.error('Failed to reopen submission'),
  })

  const allManagerGraded = (sub: GradingSubmission) => sub.tasks.every(t => t.actualGrade != null)

  const stats = {
    pending: submissions.filter(s => !s.finalGrade).length,
    graded: submissions.filter(s => s.finalGrade).length,
    total: submissions.length,
  }

  const tabStyle = (active: boolean): React.CSSProperties => ({
    padding: '7px 16px',
    border: 'none',
    background: 'none',
    cursor: 'pointer',
    font: `${active ? 600 : 400} 13px/1 var(--font-sans)`,
    color: active ? 'var(--ac)' : 'var(--fg-2)',
    borderBottom: active ? '2px solid var(--ac)' : '2px solid transparent',
    fontFamily: 'inherit',
    transition: 'color 100ms',
  })

  return (
    <>
      <Header title="Grade Roster" breadcrumb={['HR', 'Grade Roster']}
        subtitle={`${stats.pending} pending finalization`} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--gap)', marginBottom: 'var(--gap)' }}>
          {[
            { label: 'Pending finalization', value: stats.pending, color: 'var(--wn)' },
            { label: 'Finalized', value: stats.graded, color: 'var(--ok)' },
            { label: 'Total approved', value: stats.total, color: 'var(--fg-0)' },
          ].map(s => (
            <div key={s.label} style={{ background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 8, padding: '14px 16px' }}>
              <div style={{ font: '500 10.5px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>{s.label}</div>
              <div style={{ font: '600 24px/1 var(--font-sans)', color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>

        <Card title="Approved submissions" subtitle="Review manager grades, assign secondary grader, then finalize" padding={0}>
          {isLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
              <div style={{ width: 24, height: 24, border: '3px solid var(--bd-2)', borderTopColor: 'var(--ac)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
            </div>
          ) : submissions.length === 0 ? (
            <EmptyState title="No approved submissions" description="Submissions must be manager-approved before appearing here" />
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--bd)' }}>
                  {['Employee', 'Department', 'Cycle', 'Manager Graded', 'Secondary Grader', 'Final Grade', 'Actions'].map(h => (
                    <th key={h} style={{ padding: '8px 14px', font: '500 11px/1 var(--font-sans)', color: 'var(--fg-2)', textTransform: 'uppercase', letterSpacing: '.06em', textAlign: 'left', background: 'var(--bg-1)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {submissions.map(sub => (
                  <tr key={sub.id} style={{ borderBottom: '1px solid var(--bd)' }}>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Avatar name={sub.user.name} size={28} />
                        <div>
                          <div style={{ font: '500 13px/1.2 var(--font-sans)' }}>{sub.user.name}</div>
                          <div style={{ font: '400 11px/1.2 var(--font-mono)', color: 'var(--fg-3)' }}>{sub.user.position}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px', font: '400 12.5px/1 var(--font-sans)', color: 'var(--fg-1)' }}>{sub.user.department?.name ?? '—'}</td>
                    <td style={{ padding: '12px 14px', font: '400 12px/1 var(--font-mono)', color: 'var(--fg-2)' }}>{sub.cycle.name}</td>
                    <td style={{ padding: '12px 14px' }}>
                      {allManagerGraded(sub)
                        ? <Badge tone="green" size="sm">All graded</Badge>
                        : <Badge tone="amber" size="sm">{sub.tasks.filter(t => t.actualGrade).length}/{sub.tasks.length} tasks</Badge>
                      }
                    </td>
                    <td style={{ padding: '12px 14px', font: '400 12px/1 var(--font-sans)', color: 'var(--fg-2)' }}>
                      {sub.secondaryGrader ? (
                        <button
                          onClick={() => !sub.finalGrade && openAssignGrader(sub)}
                          style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: sub.finalGrade ? 'default' : 'pointer', padding: 0, fontFamily: 'inherit', color: 'var(--fg-1)' }}
                        >
                          <Avatar name={sub.secondaryGrader.name} size={20} />
                          <span style={{ font: '400 12px/1 var(--font-sans)' }}>{sub.secondaryGrader.name}</span>
                        </button>
                      ) : (
                        !sub.finalGrade ? (
                          <button
                            onClick={() => openAssignGrader(sub)}
                            style={{ background: 'none', border: '1px dashed var(--bd-2)', borderRadius: 4, padding: '3px 8px', cursor: 'pointer', font: '400 11.5px/1 var(--font-sans)', color: 'var(--fg-3)', fontFamily: 'inherit' }}
                          >
                            + Assign
                          </button>
                        ) : (
                          <span style={{ color: 'var(--fg-3)' }}>—</span>
                        )
                      )}
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <GradeBadge grade={sub.finalGrade} size="md" />
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Button size="sm" kind="secondary" onClick={() => openView(sub)}>View</Button>
                        {!sub.finalGrade && (
                          <Button size="sm" kind="primary"
                            disabled={!allManagerGraded(sub)}
                            onClick={() => finalizeMutation.mutate(sub.id)}
                          >
                            Finalize
                          </Button>
                        )}
                        {!sub.finalGrade && (
                          <Button size="sm" kind="ghost" onClick={() => setReopenTarget(sub)}>Reopen</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        {/* Submission detail modal with tabs */}
        {selected && (
          <Modal
            open
            onClose={() => setSelected(null)}
            title={`${selected.user.name} — ${selected.cycle.name}`}
            width={640}
            footer={
              <>
                <Button kind="secondary" size="sm" onClick={() => setSelected(null)}>Close</Button>
                {activeTab === 'grader' && (
                  <Button kind="primary" size="sm" disabled={assignMutation.isPending} onClick={() => assignMutation.mutate()}>
                    {assignMutation.isPending ? 'Saving…' : 'Save Grader'}
                  </Button>
                )}
                {activeTab === 'tasks' && !selected.finalGrade && allManagerGraded(selected) && (
                  <Button kind="primary" size="sm"
                    disabled={finalizeMutation.isPending}
                    onClick={() => finalizeMutation.mutate(selected.id)}
                  >
                    {finalizeMutation.isPending ? 'Finalizing…' : 'Finalize Grade'}
                  </Button>
                )}
              </>
            }
          >
            {/* Tabs */}
            <div style={{ display: 'flex', borderBottom: '1px solid var(--bd)', marginBottom: 16, gap: 0 }}>
              <button style={tabStyle(activeTab === 'tasks')} onClick={() => setActiveTab('tasks')}>Tasks</button>
              <button style={tabStyle(activeTab === 'grader')} onClick={() => setActiveTab('grader')}>Assign Grader</button>
            </div>

            {activeTab === 'tasks' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {!allManagerGraded(selected) && (
                  <p style={{ font: '400 11.5px/1.3 var(--font-sans)', color: 'var(--wn)', margin: 0 }}>
                    Manager has not graded all tasks yet. Finalization requires all tasks to have a manager grade.
                  </p>
                )}
                {(['main', 'secondary', 'core'] as const).map(type => {
                  const tasks = selected.tasks.filter(t => t.kpiType === type)
                  if (tasks.length === 0) return null
                  return (
                    <div key={type}>
                      <div style={{ font: '500 10.5px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>
                        {type} KPI
                      </div>
                      <div style={{ border: '1px solid var(--bd)', borderRadius: 6, overflow: 'hidden' }}>
                        {tasks.map((task, i) => (
                          <div key={task.id} style={{
                            display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px',
                            borderBottom: i < tasks.length - 1 ? '1px solid var(--bd)' : 'none',
                            background: 'var(--bg-0)',
                          }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <span style={{ font: '400 12.5px/1.3 var(--font-sans)', color: 'var(--fg-1)' }}>{task.taskName}</span>
                              {task.weight > 0 && (
                                <span style={{ marginLeft: 8, font: '400 11px/1 var(--font-mono)', color: 'var(--fg-3)', background: 'var(--bg-1)', border: '1px solid var(--bd)', borderRadius: 3, padding: '1px 5px' }}>
                                  {task.weight}%
                                </span>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                                <span style={{ font: '400 9.5px/1 var(--font-sans)', color: 'var(--fg-3)' }}>Expected</span>
                                <GradeBadge grade={task.expectedGrade} size="sm" />
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                                <span style={{ font: '400 9.5px/1 var(--font-sans)', color: 'var(--fg-3)' }}>Manager</span>
                                <GradeBadge grade={task.actualGrade} size="sm" />
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                                <span style={{ font: '400 9.5px/1 var(--font-sans)', color: 'var(--fg-3)' }}>Grader</span>
                                <GradeBadge grade={task.graderGrade} size="sm" />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {activeTab === 'grader' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <p style={{ font: '400 13px/1.5 var(--font-sans)', color: 'var(--fg-1)', margin: 0 }}>
                  Assign an employee to independently grade <strong>{selected.user.name}</strong>'s KPI submission.
                </p>
                {selected.secondaryGraderAssignedTo && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: 'color-mix(in oklab, var(--ac) 8%, transparent)', border: '1px solid color-mix(in oklab, var(--ac) 25%, transparent)', borderRadius: 6 }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ac)" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                    <span style={{ font: '400 12.5px/1 var(--font-sans)', color: 'var(--ac)' }}>
                      Currently assigned: <strong>{employees.find(e => e.id === selected.secondaryGraderAssignedTo)?.name ?? selected.secondaryGraderAssignedTo}</strong>
                    </span>
                  </div>
                )}
                <div>
                  <label style={{ display: 'block', font: '500 12px/1 var(--font-sans)', color: 'var(--fg-1)', marginBottom: 6 }}>Assignee</label>
                  <select
                    value={assigneeId}
                    onChange={e => setAssigneeId(e.target.value)}
                    style={{ width: '100%', border: '1px solid var(--bd)', borderRadius: 6, background: 'var(--bg-0)', padding: '7px 10px', font: '400 13px/1 var(--font-sans)', color: 'var(--fg-0)', outline: 'none', fontFamily: 'inherit' }}
                  >
                    <option value="">— No secondary grader —</option>
                    {employees.map(e => (
                      <option key={e.id} value={e.id}>{e.name} ({e.position ?? e.roleName})</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </Modal>
        )}

        {/* Reopen Confirmation */}
        {reopenTarget && (
          <Modal open onClose={() => setReopenTarget(null)} title="Reopen Submission?" width={400}
            footer={
              <>
                <Button kind="secondary" size="sm" onClick={() => setReopenTarget(null)}>Cancel</Button>
                <Button kind="primary" size="sm" disabled={reopenMutation.isPending} onClick={() => reopenMutation.mutate(reopenTarget.id)}>
                  {reopenMutation.isPending ? 'Reopening…' : 'Yes, reopen'}
                </Button>
              </>
            }
          >
            <p style={{ font: '400 13px/1.6 var(--font-sans)', color: 'var(--fg-1)', margin: 0 }}>
              This will reset <strong>{reopenTarget.user.name}</strong>'s submission back to draft. All entered tasks will be deleted and they will need to resubmit.
            </p>
          </Modal>
        )}
      </main>
    </>
  )
}
