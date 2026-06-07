import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import type { Grade } from '@/types/kpi'

const GRADES: Grade[] = ['A', 'B', 'C', 'D', 'F']
const GRADE_COLOR: Record<Grade, string> = { A: 'var(--ok)', B: 'var(--ac)', C: 'var(--ac)', D: 'var(--wn)', F: 'var(--er)' }

interface GraderTask {
  id: string
  kpiType: string
  taskName: string
  description: string | null
  expectedGrade: string | null
  actualGrade: string | null
  graderGrade: string | null
  managerComment: string | null
  order: number
  weight: number
}

interface GraderSubmission {
  id: string
  status: string
  finalGrade: string | null
  user: {
    id: string
    name: string
    email: string
    position: string | null
    department: { id: string; name: string } | null
  }
  cycle: { id: string; name: string }
  tasks: GraderTask[]
}

function GradeBadge({ grade }: { grade: string | null }) {
  if (!grade) return <span style={{ font: '400 12px/1 var(--font-mono)', color: 'var(--fg-3)' }}>—</span>
  const g = grade as Grade
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 32, height: 26, borderRadius: 4,
      background: GRADE_COLOR[g] ?? 'var(--fg-2)',
      color: '#fff', font: '700 13px/1 var(--font-mono)',
    }}>{grade}</span>
  )
}

export function SecondaryGradingPage() {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<GraderSubmission | null>(null)
  const [taskGrades, setTaskGrades] = useState<Record<string, Grade>>({})

  const { data: submissions = [], isLoading } = useQuery<GraderSubmission[]>({
    queryKey: ['secondary-grading-list'],
    queryFn: () => api.get('/hr/secondary-grading').then(r => r.data),
  })

  const gradeMutation = useMutation({
    mutationFn: () => api.patch(`/hr/secondary-grade2/${selected!.id}`, {
      taskGrades: Object.entries(taskGrades).map(([taskId, grade]) => ({ taskId, grade })),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['secondary-grading-list'] })
      toast.success('Grades saved successfully')
      setSelected(null)
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      toast.error(msg ?? 'Failed to save grades')
    },
  })

  function openGrading(sub: GraderSubmission) {
    setSelected(sub)
    const existing: Record<string, Grade> = {}
    sub.tasks.forEach(t => {
      if (t.graderGrade) existing[t.id] = t.graderGrade as Grade
    })
    setTaskGrades(existing)
  }

  const allTasksGraded = selected
    ? selected.tasks.length > 0 && selected.tasks.every(t => taskGrades[t.id])
    : false

  return (
    <>
      <Header
        title="Secondary Grading"
        subtitle="Submissions assigned to you for independent evaluation"
        breadcrumb={['Workspace', 'Secondary Grading']}
      />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>

        <Card title="Assigned submissions" subtitle="Grade each task independently — HR will finalize using your grades" padding={0}>
          {isLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
              <div style={{ width: 24, height: 24, border: '3px solid var(--bd-2)', borderTopColor: 'var(--ac)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
            </div>
          ) : submissions.length === 0 ? (
            <EmptyState
              title="No assigned submissions"
              description="You have not been assigned as secondary grader for any submission yet"
            />
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--bd)' }}>
                  {['Employee', 'Department', 'Cycle', 'Your Grade Status', 'Action'].map(h => (
                    <th key={h} style={{ padding: '8px 14px', font: '500 11px/1 var(--font-sans)', color: 'var(--fg-2)', textTransform: 'uppercase', letterSpacing: '.06em', textAlign: 'left', background: 'var(--bg-1)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {submissions.map(sub => {
                  const gradedCount = sub.tasks.filter(t => t.graderGrade).length
                  const allGraded = gradedCount === sub.tasks.length && sub.tasks.length > 0

                  return (
                    <tr key={sub.id} style={{ borderBottom: '1px solid var(--bd)', cursor: 'pointer' }} onClick={() => openGrading(sub)}>
                      <td style={{ padding: '12px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Avatar name={sub.user.name} size={28} />
                          <div>
                            <div style={{ font: '500 13px/1.2 var(--font-sans)', color: 'var(--fg-0)' }}>{sub.user.name}</div>
                            <div style={{ font: '400 11px/1.2 var(--font-mono)', color: 'var(--fg-3)' }}>{sub.user.position ?? sub.user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '12px 14px', font: '400 12.5px/1 var(--font-sans)', color: 'var(--fg-1)' }}>
                        {sub.user.department?.name ?? '—'}
                      </td>
                      <td style={{ padding: '12px 14px', font: '400 12px/1 var(--font-mono)', color: 'var(--fg-2)' }}>
                        {sub.cycle.name}
                      </td>
                      <td style={{ padding: '12px 14px' }}>
                        {allGraded ? (
                          <span style={{ font: '500 12px/1 var(--font-sans)', color: 'var(--ok)', display: 'flex', alignItems: 'center', gap: 5 }}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>
                            Graded ({gradedCount}/{sub.tasks.length})
                          </span>
                        ) : (
                          <span style={{ font: '500 12px/1 var(--font-sans)', color: 'var(--wn)' }}>
                            Pending ({gradedCount}/{sub.tasks.length})
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '12px 14px' }}>
                        <Button size="sm" kind={allGraded ? 'secondary' : 'primary'} onClick={e => { e.stopPropagation(); openGrading(sub) }}>
                          {allGraded ? 'Edit grades' : 'Grade now'}
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </Card>

        {/* Grading Modal */}
        {selected && (
          <Modal
            open
            onClose={() => setSelected(null)}
            title={`Independent Grading — ${selected.user.name}`}
            width={640}
            footer={
              <>
                <Button kind="secondary" size="sm" onClick={() => setSelected(null)}>Cancel</Button>
                <Button
                  kind="primary" size="sm"
                  disabled={!allTasksGraded || gradeMutation.isPending}
                  onClick={() => gradeMutation.mutate()}
                >
                  {gradeMutation.isPending ? 'Saving…' : 'Submit grades'}
                </Button>
              </>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ padding: '8px 12px', background: 'var(--bg-1)', border: '1px solid var(--bd)', borderRadius: 6, font: '400 12px/1.4 var(--font-sans)', color: 'var(--fg-2)' }}>
                {selected.cycle.name} · {selected.user.department?.name ?? 'No department'}
              </div>

              <p style={{ font: '400 12px/1.5 var(--font-sans)', color: 'var(--fg-2)', margin: 0 }}>
                Grade each task independently. The manager's grade is shown for reference — your grade will be averaged with the manager's to compute the final task grade.
              </p>

              {/* All tasks */}
              {(['main', 'secondary', 'core'] as const).map(type => {
                const tasks = selected.tasks.filter(t => t.kpiType === type)
                if (tasks.length === 0) return null
                return (
                  <div key={type}>
                    <div style={{ font: '500 10.5px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>
                      {type} KPI
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px 120px', gap: 8, padding: '4px 12px 6px', font: '500 10px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                      <span>Task</span>
                      <span style={{ textAlign: 'center' }}>Manager</span>
                      <span style={{ textAlign: 'center' }}>Your Grade</span>
                    </div>
                    <div style={{ border: '1px solid var(--bd)', borderRadius: 6, overflow: 'hidden' }}>
                      {tasks.map((task, i) => (
                        <div key={task.id} style={{
                          display: 'grid', gridTemplateColumns: '1fr 80px 120px',
                          alignItems: 'center', gap: 8, padding: '10px 12px',
                          borderBottom: i < tasks.length - 1 ? '1px solid var(--bd)' : 'none',
                          background: 'var(--bg-0)',
                        }}>
                          <div>
                            <div style={{ font: '400 12.5px/1.3 var(--font-sans)', color: 'var(--fg-0)' }}>{task.taskName}</div>
                            {task.weight > 0 && (
                              <span style={{ marginTop: 3, display: 'inline-block', font: '400 10.5px/1 var(--font-mono)', color: 'var(--fg-3)', background: 'var(--bg-1)', border: '1px solid var(--bd)', borderRadius: 3, padding: '1px 5px' }}>
                                {task.weight}%
                              </span>
                            )}
                          </div>

                          {/* Manager grade (read-only reference) */}
                          <div style={{ display: 'flex', justifyContent: 'center' }}>
                            <GradeBadge grade={task.actualGrade} />
                          </div>

                          {/* Grader's grade input */}
                          <div style={{ display: 'flex', justifyContent: 'center' }}>
                            <div style={{ display: 'flex', gap: 3 }}>
                              {GRADES.map(g => (
                                <button key={g} type="button"
                                  onClick={() => setTaskGrades(prev => ({ ...prev, [task.id]: g }))}
                                  style={{
                                    width: 22, height: 20,
                                    background: taskGrades[task.id] === g ? GRADE_COLOR[g] : 'var(--bg-1)',
                                    color: taskGrades[task.id] === g ? '#fff' : 'var(--fg-2)',
                                    border: `1px solid ${taskGrades[task.id] === g ? GRADE_COLOR[g] : 'var(--bd)'}`,
                                    borderRadius: 3, cursor: 'pointer',
                                    font: '600 10px/1 var(--font-sans)', fontFamily: 'inherit',
                                  }}>{g}</button>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}

              {!allTasksGraded && (
                <p style={{ font: '400 11.5px/1.3 var(--font-sans)', color: 'var(--wn)', margin: 0 }}>
                  Please grade all tasks before submitting.
                </p>
              )}
            </div>
          </Modal>
        )}
      </main>
    </>
  )
}
