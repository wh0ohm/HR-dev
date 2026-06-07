import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore, homePath } from '@/stores/authStore'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/Badge'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import type { MyKpiResponse, TaskDraft, Grade } from '@/types/kpi'

const GRADES: Grade[] = ['A', 'B', 'C', 'D', 'F']
const GRADE_COLOR: Record<Grade, string> = {
  A: 'var(--ok)', B: 'var(--ac)', C: 'var(--ac)', D: 'var(--wn)', F: 'var(--er)',
}

const GRADE_VAL: Record<string, number> = { A: 4, B: 3, C: 2, D: 1, F: 0 }

function calcWeightedGrade(tasks: Array<{ expectedGrade: Grade | null; weight: number }>): Grade | null {
  const graded = tasks.filter(t => t.expectedGrade && t.weight > 0)
  if (graded.length === 0) {
    // Fall back to equal weight
    const gradedAll = tasks.filter(t => t.expectedGrade)
    if (gradedAll.length === 0) return null
    const score = gradedAll.reduce((s, t) => s + GRADE_VAL[t.expectedGrade!], 0) / gradedAll.length
    return scoreToGrade(score)
  }
  const totalWeight = graded.reduce((s, t) => s + t.weight, 0)
  const score = graded.reduce((s, t) => s + GRADE_VAL[t.expectedGrade!] * t.weight, 0) / totalWeight
  return scoreToGrade(score)
}

function scoreToGrade(score: number): Grade {
  if (score >= 3.5) return 'A'
  if (score >= 2.5) return 'B'
  if (score >= 1.5) return 'C'
  if (score >= 0.5) return 'D'
  return 'F'
}

function GradeBadge({ grade }: { grade: Grade | null }) {
  if (!grade) return <span style={{ font: '500 12px/1 var(--font-mono)', color: 'var(--fg-3)' }}>—</span>
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 26, height: 22, borderRadius: 4,
      background: GRADE_COLOR[grade],
      color: '#fff',
      font: '700 13px/1 var(--font-mono)',
    }}>{grade}</span>
  )
}

function GradePicker({ value, onChange, disabled }: { value: Grade | null; onChange: (g: Grade | null) => void; disabled?: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 4 }}>
      {GRADES.map(g => (
        <button
          key={g}
          type="button"
          disabled={disabled}
          onClick={() => onChange(value === g ? null : g)}
          style={{
            width: 32, height: 28,
            background: value === g ? GRADE_COLOR[g] : 'var(--bg-0)',
            color: value === g ? '#fff' : 'var(--fg-2)',
            border: `1px solid ${value === g ? GRADE_COLOR[g] : 'var(--bd-2)'}`,
            borderRadius: 4, cursor: disabled ? 'not-allowed' : 'pointer',
            font: '600 12px/1 var(--font-sans)', fontFamily: 'inherit',
            opacity: disabled ? 0.5 : 1,
            transition: 'background 100ms, color 100ms',
          }}
        >
          {g}
        </button>
      ))}
    </div>
  )
}

interface TaskRowProps {
  task: TaskDraft
  index: number
  onUpdate: (patch: Partial<TaskDraft>) => void
  onRemove: () => void
  disabled: boolean
  locked?: boolean
  showWeight?: boolean
}

function TaskRow({ task, index, onUpdate, onRemove, disabled, locked, showWeight = true }: TaskRowProps) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div style={{
      border: '1px solid var(--bd)',
      borderRadius: 6,
      background: 'var(--bg-0)',
      overflow: 'hidden',
    }}>
      <div style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ font: '500 11px/1 var(--font-mono)', color: 'var(--fg-3)', width: 20, textAlign: 'right', flexShrink: 0 }}>{index + 1}</span>

        {locked ? (
          <span style={{ flex: 1, font: '500 13px/1.3 var(--font-sans)', color: 'var(--fg-0)' }}>{task.taskName}</span>
        ) : (
          <input
            type="text"
            value={task.taskName}
            onChange={e => onUpdate({ taskName: e.target.value })}
            placeholder="Task name"
            disabled={disabled}
            style={{
              flex: 1, border: 'none', outline: 'none',
              font: '500 13px/1.3 var(--font-sans)', color: 'var(--fg-0)',
              background: 'transparent', fontFamily: 'inherit',
            }}
          />
        )}

        {showWeight && !locked && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
            <input
              type="number"
              min={0}
              max={100}
              value={task.weight === 0 ? '' : task.weight}
              onChange={e => onUpdate({ weight: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
              disabled={disabled}
              placeholder="0"
              style={{
                width: 44, textAlign: 'right',
                border: '1px solid var(--bd)', borderRadius: 4,
                background: 'var(--bg-1)', padding: '3px 6px',
                font: '400 12px/1 var(--font-mono)', color: 'var(--fg-0)',
                outline: 'none', fontFamily: 'inherit',
              }}
            />
            <span style={{ font: '400 11px/1 var(--font-sans)', color: 'var(--fg-3)' }}>%</span>
          </div>
        )}

        <GradePicker value={task.expectedGrade} onChange={g => onUpdate({ expectedGrade: g })} disabled={disabled} />

        {!locked && (
          <button
            type="button"
            onClick={() => setExpanded(e => !e)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-3)', padding: 2, display: 'flex' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d={expanded ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
            </svg>
          </button>
        )}

        {!locked && !disabled && (
          <button
            type="button"
            onClick={onRemove}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-3)', padding: 2, display: 'flex' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        )}
      </div>

      {expanded && !locked && (
        <div style={{ padding: '0 12px 12px 42px', borderTop: '1px solid var(--bd)' }}>
          <textarea
            value={task.description}
            onChange={e => onUpdate({ description: e.target.value })}
            placeholder="Description (optional)"
            disabled={disabled}
            rows={2}
            style={{
              width: '100%', border: 'none', outline: 'none', resize: 'vertical',
              font: '400 12.5px/1.5 var(--font-sans)', color: 'var(--fg-1)',
              background: 'transparent', fontFamily: 'inherit', marginTop: 8,
            }}
          />
        </div>
      )}
    </div>
  )
}

export function KpiFormPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const roleName = useAuthStore(s => s.user?.roleName ?? '')

  const { data, isLoading } = useQuery<MyKpiResponse>({
    queryKey: ['my-kpi'],
    queryFn: () => api.get('/kpi/submissions').then(r => r.data),
  })

  const [mainTasks, setMainTasks] = useState<TaskDraft[]>([])
  const [secTasks, setSecTasks] = useState<TaskDraft[]>([])
  const [coreTasks, setCoreTasks] = useState<TaskDraft[]>([])

  useEffect(() => {
    if (!data) return
    const sub = data.submission
    if (sub) {
      setMainTasks(sub.tasks.filter(t => t.kpiType === 'main').map(t => ({
        id: t.id, taskName: t.taskName, description: t.description ?? '', expectedGrade: t.expectedGrade, order: t.order, weight: t.weight ?? 0,
      })))
      setSecTasks(sub.tasks.filter(t => t.kpiType === 'secondary').map(t => ({
        id: t.id, taskName: t.taskName, description: t.description ?? '', expectedGrade: t.expectedGrade, order: t.order, weight: t.weight ?? 0,
      })))
      setCoreTasks(sub.tasks.filter(t => t.kpiType === 'core').map(t => ({
        id: t.id, taskName: t.taskName, description: t.description ?? '', expectedGrade: t.expectedGrade, order: t.order, weight: 0,
      })))
    } else if (data.coreTemplates) {
      setCoreTasks(data.coreTemplates.map((t, i) => ({
        taskName: t.taskName, description: t.description ?? '', expectedGrade: null, order: i, weight: 0,
      })))
    }
  }, [data])

  const cycle = data?.cycle
  const submission = data?.submission
  const isClosed = cycle ? new Date() > new Date(cycle.endDate) : false
  const isReadOnly = isClosed || (submission?.status === 'submitted') || (submission?.status === 'approved') || (submission?.status === 'graded')

  const saveMutation = useMutation({
    mutationFn: () => api.post('/kpi/submissions', {
      mainTasks: mainTasks.map(t => ({ id: t.id, taskName: t.taskName, description: t.description || null, expectedGrade: t.expectedGrade ?? null, order: t.order, weight: t.weight })),
      secondaryTasks: secTasks.map(t => ({ id: t.id, taskName: t.taskName, description: t.description || null, expectedGrade: t.expectedGrade ?? null, order: t.order, weight: t.weight })),
      coreTasks: coreTasks.map(t => ({ id: t.id ?? undefined, order: t.order, expectedGrade: t.expectedGrade ?? null })),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-kpi'] })
      toast.success('Draft saved')
    },
    onError: () => toast.error('Failed to save draft'),
  })

  const submitMutation = useMutation({
    mutationFn: () => {
      if (!submission?.id) throw new Error('No submission to submit')
      return api.post(`/kpi/submissions/${submission.id}/submit`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-kpi'] })
      toast.success('KPI submitted successfully!')
      navigate(homePath(roleName))
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      toast.error(msg ?? 'Failed to submit')
    },
  })

  const allGraded = [...mainTasks, ...secTasks, ...coreTasks].every(t => t.expectedGrade != null)
  const hasMain = mainTasks.length > 0
  const canSubmit = allGraded && hasMain && !isReadOnly && !saveMutation.isPending

  function addTask(list: TaskDraft[], setList: (t: TaskDraft[]) => void) {
    setList([...list, { taskName: '', description: '', expectedGrade: null, order: list.length, weight: 0 }])
  }

  function updateTask(list: TaskDraft[], setList: (t: TaskDraft[]) => void, i: number, patch: Partial<TaskDraft>) {
    setList(list.map((t, idx) => idx === i ? { ...t, ...patch } : t))
  }

  function removeTask(list: TaskDraft[], setList: (t: TaskDraft[]) => void, i: number) {
    setList(list.filter((_, idx) => idx !== i).map((t, idx) => ({ ...t, order: idx })))
  }

  if (isLoading) {
    return (
      <>
        <Header title="My KPI" breadcrumb={['Workspace', 'My KPI']} />
        <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: 28, height: 28, border: '3px solid var(--bd-2)', borderTopColor: 'var(--ac)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
        </main>
      </>
    )
  }

  if (!cycle) {
    return (
      <>
        <Header title="My KPI" breadcrumb={['Workspace', 'My KPI']} />
        <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
          <div style={{ textAlign: 'center', padding: '64px 24px', color: 'var(--fg-3)', font: '400 14px/1.6 var(--font-sans)' }}>
            ไม่มี KPI Cycle ที่เปิดอยู่ในขณะนี้
          </div>
        </main>
      </>
    )
  }

  return (
    <>
      <Header
        title="My KPI"
        subtitle={cycle.name}
        breadcrumb={['Workspace', 'My KPI']}
        actions={
          <div style={{ display: 'flex', gap: 8 }}>
            {submission && <StatusBadge status={submission.status} />}
            {!isReadOnly && (
              <Button kind="secondary" size="sm" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
                {saveMutation.isPending ? 'Saving…' : 'Save Draft'}
              </Button>
            )}
            {(submission?.status === 'draft' || submission?.status === 'disapproved') && (
              <Button kind="primary" size="sm" disabled={!canSubmit || submitMutation.isPending} onClick={() => submitMutation.mutate()}>
                {submitMutation.isPending ? 'Submitting…' : 'Submit'}
              </Button>
            )}
          </div>
        }
      />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>

        {isClosed && (
          <div style={{ marginBottom: 16, padding: '10px 14px', background: 'color-mix(in oklab, var(--er) 8%, transparent)', border: '1px solid color-mix(in oklab, var(--er) 25%, transparent)', borderRadius: 7, font: '500 12.5px/1.4 var(--font-sans)', color: 'var(--er)' }}>
            Submission period has closed. No further changes are allowed.
          </div>
        )}

        {submission?.managerComment && submission.status === 'disapproved' && (
          <div style={{ marginBottom: 16, padding: '10px 14px', background: 'color-mix(in oklab, var(--wn) 8%, transparent)', border: '1px solid color-mix(in oklab, var(--wn) 25%, transparent)', borderRadius: 7 }}>
            <p style={{ font: '600 12px/1 var(--font-sans)', color: 'var(--wn)', margin: '0 0 4px' }}>Manager's Comment</p>
            <p style={{ font: '400 13px/1.5 var(--font-sans)', color: 'var(--fg-1)', margin: 0 }}>{submission.managerComment}</p>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Main KPI */}
          <KpiSection
            title="Main KPI"
            subtitle="สูงสุด 10 tasks — กำหนด expected grade ทุก task (Weight รวม = 100%)"
            tasks={mainTasks}
            maxTasks={10}
            disabled={isReadOnly}
            showWeight
            onAdd={() => addTask(mainTasks, setMainTasks)}
            onUpdate={(i, p) => updateTask(mainTasks, setMainTasks, i, p)}
            onRemove={i => removeTask(mainTasks, setMainTasks, i)}
          />

          {/* Secondary KPI */}
          <KpiSection
            title="Secondary KPI"
            subtitle="สูงสุด 5 tasks (Weight รวม = 100%)"
            tasks={secTasks}
            maxTasks={5}
            disabled={isReadOnly}
            showWeight
            onAdd={() => addTask(secTasks, setSecTasks)}
            onUpdate={(i, p) => updateTask(secTasks, setSecTasks, i, p)}
            onRemove={i => removeTask(secTasks, setSecTasks, i)}
          />

          {/* Secondary Grade */}
          <Card title="Secondary Grade" subtitle="6 tasks กำหนดโดย HR — เลือก expected grade ของคุณ">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {coreTasks.map((task, i) => (
                <TaskRow
                  key={i}
                  task={task}
                  index={i}
                  onUpdate={p => updateTask(coreTasks, setCoreTasks, i, p)}
                  onRemove={() => {}}
                  disabled={isReadOnly}
                  locked
                  showWeight={false}
                />
              ))}
              {coreTasks.length === 0 && (
                <p style={{ font: '400 12.5px/1.5 var(--font-sans)', color: 'var(--fg-3)', margin: 0 }}>
                  Core tasks จะปรากฏเมื่อ HR กำหนด
                </p>
              )}
            </div>
          </Card>
        </div>

        {!isReadOnly && (
          <div style={{ marginTop: 20, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, padding: '14px 0', borderTop: '1px solid var(--bd)' }}>
            {!allGraded && (
              <span style={{ font: '400 12px/1.4 var(--font-sans)', color: 'var(--fg-3)' }}>
                กรุณากรอก Expected Grade ให้ครบทุก task
              </span>
            )}
            <Button kind="secondary" size="md" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
              {saveMutation.isPending ? 'Saving…' : 'Save Draft'}
            </Button>
            {(submission?.status === 'draft' || submission?.status === 'disapproved' || !submission) && (
              <Button kind="primary" size="md" disabled={!canSubmit || submitMutation.isPending} onClick={async () => {
                await saveMutation.mutateAsync()
                submitMutation.mutate()
              }}>
                {submitMutation.isPending ? 'Submitting…' : 'Submit KPI'}
              </Button>
            )}
          </div>
        )}
      </main>
    </>
  )
}

interface KpiSectionProps {
  title: string
  subtitle: string
  tasks: TaskDraft[]
  maxTasks: number
  disabled: boolean
  showWeight?: boolean
  onAdd: () => void
  onUpdate: (i: number, patch: Partial<TaskDraft>) => void
  onRemove: (i: number) => void
}

function KpiSection({ title, subtitle, tasks, maxTasks, disabled, showWeight, onAdd, onUpdate, onRemove }: KpiSectionProps) {
  const totalWeight = tasks.reduce((s, t) => s + (t.weight ?? 0), 0)
  const calcGrade = calcWeightedGrade(tasks)
  const weightOver = totalWeight > 100

  return (
    <Card
      title={title}
      subtitle={subtitle}
      action={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {showWeight && (
            <span style={{
              font: '500 11px/1 var(--font-mono)',
              color: weightOver ? 'var(--er)' : totalWeight === 100 ? 'var(--ok)' : 'var(--fg-3)',
              background: weightOver ? 'color-mix(in oklab, var(--er) 10%, transparent)' : 'var(--bg-1)',
              border: `1px solid ${weightOver ? 'color-mix(in oklab, var(--er) 30%, transparent)' : 'var(--bd)'}`,
              borderRadius: 4, padding: '2px 7px',
            }}>
              {totalWeight} / 100%
            </span>
          )}
          {calcGrade && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ font: '400 11px/1 var(--font-sans)', color: 'var(--fg-3)' }}>Expected:</span>
              <GradeBadge grade={calcGrade} />
            </div>
          )}
          {!disabled && tasks.length < maxTasks && (
            <Button size="sm" kind="ghost" onClick={onAdd} leftIcon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>}>
              Add task
            </Button>
          )}
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {tasks.map((task, i) => (
          <TaskRow
            key={i}
            task={task}
            index={i}
            onUpdate={p => onUpdate(i, p)}
            onRemove={() => onRemove(i)}
            disabled={disabled}
            showWeight={showWeight}
          />
        ))}
        {tasks.length === 0 && (
          <p style={{ font: '400 12.5px/1.5 var(--font-sans)', color: 'var(--fg-3)', margin: 0 }}>
            ยังไม่มี task — คลิก "Add task" เพื่อเพิ่ม
          </p>
        )}
      </div>
    </Card>
  )
}
