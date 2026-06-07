import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, Area, AreaChart,
  Cell,
} from 'recharts'
import { Header } from '@/components/layout/Header'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import { useHasFeature } from '@/stores/authStore'
import type { KpiCycle, Grade } from '@/types/kpi'

type ViewMode = 'first_half' | 'second_half' | 'whole_year'

interface AnalyticsData {
  cycle: { id: string; name: string } | null
  cycles: KpiCycle[]
  departmentScores: { name: string; avg: number; count: number }[]
  submissions: { name: string; dept: string; expectedGrade: string | null; actualGrade: string | null }[]
  gradeDistribution: { grade: string; count: number }[]
  topPerformers: { name: string; dept: string; grade: string; score: number }[]
}

const GRADES: Grade[] = ['A', 'B', 'C', 'D', 'F']
const DIST_GRADE_COLOR: Record<Grade, string> = { A: '#22c55e', B: '#3b82f6', C: '#f59e0b', D: '#f97316', F: '#ef4444' }

const GRADE_VAL: Record<string, number> = { A: 4, B: 3, C: 2, D: 1, F: 0 }
const GRADE_TONE: Record<string, Parameters<typeof Badge>[0]['tone']> = {
  A: 'green', B: 'blue', C: 'amber', D: 'amber', F: 'red',
}
const DEPT_COLORS = ['#6366f1', '#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444']

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ font: '600 13px/1 var(--font-sans)', color: 'var(--fg-0)', marginBottom: 16 }}>
      {children}
    </div>
  )
}

function EmptyChart({ message = 'No graded data for this cycle' }: { message?: string }) {
  return (
    <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ font: '400 12.5px/1 var(--font-sans)', color: 'var(--fg-3)' }}>{message}</span>
    </div>
  )
}

function DeptPerformanceChart({ data }: { data: AnalyticsData['departmentScores'] }) {
  if (!data.length) return <EmptyChart />
  const chartData = data.map(d => ({ ...d, avgLabel: d.avg.toFixed(2) }))
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--bd)" vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--fg-2)' }} axisLine={false} tickLine={false} />
        <YAxis
          domain={[0, 4]} ticks={[0, 1, 2, 3, 4]}
          tickFormatter={v => ['F', 'D', 'C', 'B', 'A'][v] ?? ''}
          tick={{ fontSize: 11, fill: 'var(--fg-2)' }} axisLine={false} tickLine={false}
        />
        <Tooltip
          cursor={{ fill: 'color-mix(in oklab, var(--ac) 6%, transparent)' }}
          contentStyle={{ background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 6, font: '400 12px var(--font-sans)', color: 'var(--fg-0)' }}
        />
        <Bar dataKey="avg" radius={[4, 4, 0, 0]}>
          {chartData.map((_, i) => <Cell key={i} fill={DEPT_COLORS[i % DEPT_COLORS.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

function IndividualVsTargetChart({ data }: { data: AnalyticsData['submissions'] }) {
  const pts = data
    .filter(d => d.expectedGrade && d.actualGrade)
    .map(d => ({ x: GRADE_VAL[d.expectedGrade!] ?? 0, y: GRADE_VAL[d.actualGrade!] ?? 0, name: d.name, dept: d.dept }))

  if (!pts.length) return <EmptyChart />
  const grades = [0, 1, 2, 3, 4]
  const tickLabel = (v: number) => ['F', 'D', 'C', 'B', 'A'][v] ?? ''

  return (
    <ResponsiveContainer width="100%" height={220}>
      <ScatterChart margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--bd)" />
        <XAxis type="number" dataKey="x" name="Expected" domain={[-0.5, 4.5]} ticks={grades} tickFormatter={tickLabel} tick={{ fontSize: 11, fill: 'var(--fg-2)' }} axisLine={false} tickLine={false} label={{ value: 'Expected', position: 'insideBottom', offset: -2, style: { fontSize: 10, fill: 'var(--fg-3)' } }} />
        <YAxis type="number" dataKey="y" name="Actual" domain={[-0.5, 4.5]} ticks={grades} tickFormatter={tickLabel} tick={{ fontSize: 11, fill: 'var(--fg-2)' }} axisLine={false} tickLine={false} label={{ value: 'Actual', angle: -90, position: 'insideLeft', offset: 10, style: { fontSize: 10, fill: 'var(--fg-3)' } }} />
        <Tooltip
          cursor={{ strokeDasharray: '3 3' }}
          contentStyle={{ background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 6, font: '400 12px var(--font-sans)', color: 'var(--fg-0)' }}
          content={({ payload }) => {
            if (!payload?.length) return null
            const d = payload[0]?.payload as typeof pts[0]
            return (
              <div style={{ padding: '8px 10px', background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 6 }}>
                <div style={{ font: '500 12px/1.3 var(--font-sans)', marginBottom: 4 }}>{d.name}</div>
                <div style={{ font: '400 11px/1.3 var(--font-sans)', color: 'var(--fg-2)' }}>{d.dept}</div>
                <div style={{ font: '400 11px/1.5 var(--font-mono)', color: 'var(--fg-1)', marginTop: 4 }}>
                  Expected: {tickLabel(d.x)} · Actual: {tickLabel(d.y)}
                </div>
              </div>
            )
          }}
        />
        <Scatter data={pts} fill="var(--ac)" fillOpacity={0.75} />
      </ScatterChart>
    </ResponsiveContainer>
  )
}

function BellCurveChart({ data }: { data: AnalyticsData['gradeDistribution'] }) {
  const total = data.reduce((s, d) => s + d.count, 0)
  if (!total) return <EmptyChart />
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="bellFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--ac)" stopOpacity={0.25} />
            <stop offset="95%" stopColor="var(--ac)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--bd)" vertical={false} />
        <XAxis dataKey="grade" tick={{ fontSize: 12, fill: 'var(--fg-0)' }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: 'var(--fg-2)' }} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip contentStyle={{ background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 6, font: '400 12px var(--font-sans)', color: 'var(--fg-0)' }} />
        <Area type="monotone" dataKey="count" stroke="var(--ac)" strokeWidth={2} fill="url(#bellFill)" dot={{ r: 4, fill: 'var(--ac)', strokeWidth: 0 }} activeDot={{ r: 5 }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

function TopPerformersLeaderboard({ data }: { data: AnalyticsData['topPerformers'] }) {
  if (!data.length) return <EmptyChart message="No graded submissions yet" />
  const RANK_STYLE: Record<number, React.CSSProperties> = {
    0: { color: '#f59e0b', font: '700 13px/1 var(--font-mono)' },
    1: { color: 'var(--fg-2)', font: '700 13px/1 var(--font-mono)' },
    2: { color: '#b45309', font: '700 13px/1 var(--font-mono)' },
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {data.map((p, i) => (
        <div key={i} style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '9px 12px', borderRadius: 6,
          background: i < 3 ? 'color-mix(in oklab, var(--ac) 4%, transparent)' : 'transparent',
          border: i < 3 ? '1px solid color-mix(in oklab, var(--ac) 12%, transparent)' : '1px solid transparent',
        }}>
          <span style={{ width: 22, textAlign: 'center', flexShrink: 0, ...(RANK_STYLE[i] ?? { color: 'var(--fg-3)', font: '500 12px/1 var(--font-mono)' }) }}>
            {i + 1}
          </span>
          <Avatar name={p.name} size={28} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ font: '500 12.5px/1.2 var(--font-sans)', color: 'var(--fg-0)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {p.name}
            </div>
            <div style={{ font: '400 11px/1 var(--font-sans)', color: 'var(--fg-3)', marginTop: 2 }}>{p.dept}</div>
          </div>
          <Badge tone={GRADE_TONE[p.grade] ?? 'slate'} size="sm">{p.grade}</Badge>
        </div>
      ))}
    </div>
  )
}

// ── View Toggle ───────────────────────────────────────────────────────────────
function ViewToggle({ value, onChange }: { value: ViewMode; onChange: (v: ViewMode) => void }) {
  const options: { key: ViewMode; label: string }[] = [
    { key: 'first_half', label: 'First Half' },
    { key: 'second_half', label: 'Second Half' },
    { key: 'whole_year', label: 'Whole Year' },
  ]
  return (
    <div style={{ display: 'flex', gap: 0, border: '1px solid var(--bd-2)', borderRadius: 6, overflow: 'hidden' }}>
      {options.map((o, idx) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          style={{
            padding: '6px 14px',
            font: '500 12px/1 var(--font-sans)',
            background: value === o.key ? 'var(--ac)' : 'var(--bg-0)',
            color: value === o.key ? '#fff' : 'var(--fg-1)',
            border: 'none',
            borderRight: idx < options.length - 1 ? '1px solid var(--bd-2)' : 'none',
            cursor: 'pointer',
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function HrDashboardPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('first_half')
  const [quotaInputs, setQuotaInputs] = useState<Record<Grade, string>>({ A: '', B: '', C: '', D: '', F: '' })
  const canExportCsv = useHasFeature('analytics.export_csv')
  const qc = useQueryClient()
  const currentYear = new Date().getFullYear()

  const { data: allCycles } = useQuery<KpiCycle[]>({
    queryKey: ['kpi-cycles'],
    queryFn: () => api.get('/kpi/cycles').then(r => r.data),
  })

  const resolvedParam = (() => {
    if (viewMode === 'whole_year') return { year: String(currentYear) }
    const cycle = allCycles?.find(c => c.half === viewMode && c.startDate.startsWith(String(currentYear)))
    return cycle ? { cycleId: cycle.id } : {}
  })()

  const activeCycleId = (() => {
    if (viewMode === 'whole_year') return null
    return allCycles?.find(c => c.half === viewMode && c.startDate.startsWith(String(currentYear)))?.id ?? null
  })()

  const { data, isLoading } = useQuery<AnalyticsData>({
    queryKey: ['hr-analytics', viewMode, resolvedParam],
    queryFn: () => api.get('/admin/analytics', { params: resolvedParam }).then(r => r.data),
    enabled: viewMode === 'whole_year' || Object.keys(resolvedParam).length > 0,
  })

  const { data: savedQuotas } = useQuery<{ grade: Grade; maxCount: number }[]>({
    queryKey: ['grade-quotas', activeCycleId],
    queryFn: () => api.get(`/hr/grade-quotas/${activeCycleId}`).then(r => r.data),
    enabled: activeCycleId != null,
  })

  useEffect(() => {
    if (savedQuotas) {
      const init: Record<Grade, string> = { A: '', B: '', C: '', D: '', F: '' }
      for (const q of savedQuotas) init[q.grade] = String(q.maxCount)
      setQuotaInputs(init)
    }
  }, [savedQuotas])

  const saveQuotaMutation = useMutation({
    mutationFn: () => {
      const quotas = GRADES
        .filter(g => quotaInputs[g] !== '')
        .map(g => ({ grade: g, maxCount: parseInt(quotaInputs[g], 10) }))
      return api.put(`/hr/grade-quotas/${activeCycleId}`, { quotas })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['grade-quotas', activeCycleId] })
      toast.success('Quota saved')
    },
  })

  const applyQuotaMutation = useMutation({
    mutationFn: () => api.post(`/hr/grade-quotas/${activeCycleId}/apply`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-analytics'] })
      qc.invalidateQueries({ queryKey: ['grade-quotas', activeCycleId] })
      toast.success('Grades redistributed')
    },
  })

  const viewLabel = viewMode === 'first_half' ? 'First Half' : viewMode === 'second_half' ? 'Second Half' : `Whole Year ${currentYear}`
  const cycleName = viewMode === 'whole_year'
    ? `Full Year ${currentYear}`
    : (data?.cycle?.name ?? viewLabel)

  return (
    <>
      <Header
        title="Analytics Dashboard"
        subtitle={`Showing: ${cycleName}`}
        breadcrumb={['HR', 'Dashboard']}
        actions={
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <ViewToggle value={viewMode} onChange={v => { setViewMode(v); setQuotaInputs({ A: '', B: '', C: '', D: '', F: '' }) }} />
            {canExportCsv && (
              <Button
                kind="secondary"
                size="sm"
                leftIcon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="7 10 12 15 17 10"/>
                    <line x1="12" y1="15" x2="12" y2="3"/>
                  </svg>
                }
                onClick={() => window.open('/api/admin/export', '_blank')}
              >
                Export CSV
              </Button>
            )}
          </div>
        }
      />

      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        {isLoading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
            <div style={{ width: 28, height: 28, border: '3px solid var(--bd-2)', borderTopColor: 'var(--ac)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Row 1: Dept + Bell Curve */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <Card>
                <SectionTitle>Department Performance</SectionTitle>
                <DeptPerformanceChart data={data?.departmentScores ?? []} />
              </Card>
              <Card>
                <SectionTitle>Grade Distribution</SectionTitle>
                <BellCurveChart data={data?.gradeDistribution ?? []} />
              </Card>
            </div>

            {/* Row 2: Scatter + Leaderboard */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <Card>
                <SectionTitle>Individual vs Target</SectionTitle>
                <IndividualVsTargetChart data={data?.submissions ?? []} />
              </Card>
              <Card>
                <SectionTitle>Top Performers</SectionTitle>
                <TopPerformersLeaderboard data={data?.topPerformers ?? []} />
              </Card>
            </div>

            {/* Row 3: Grade Distribution Quota Manager (single-cycle only) */}
            {viewMode !== 'whole_year' && activeCycleId && (() => {
              const gradeDist = data?.gradeDistribution ?? []
              const total = gradeDist.reduce((s, d) => s + d.count, 0)
              const distMap: Record<string, number> = {}
              for (const d of gradeDist) distMap[d.grade] = d.count
              return (
                <Card>
                  <SectionTitle>Grade Distribution & Quota</SectionTitle>
                  <p style={{ font: '400 12px/1.4 var(--font-sans)', color: 'var(--fg-2)', margin: '0 0 14px' }}>
                    Set the maximum number of people who can receive each grade. Click "Apply" to redistribute grades for all finalized submissions in this cycle, ranked by score.
                  </p>

                  {/* Current distribution bars */}
                  {total > 0 ? (
                    <div style={{ marginBottom: 16 }}>
                      <div style={{ font: '500 11px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 10 }}>
                        Current — {total} graded submission{total !== 1 ? 's' : ''}
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', height: 72 }}>
                        {GRADES.map(g => {
                          const count = distMap[g] ?? 0
                          const pct = total > 0 ? count / total : 0
                          const barH = Math.max(count > 0 ? 12 : 0, Math.round(pct * 60))
                          return (
                            <div key={g} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                              <span style={{ font: '600 11px/1 var(--font-mono)', color: count > 0 ? DIST_GRADE_COLOR[g] : 'var(--fg-3)' }}>{count}</span>
                              <div style={{ width: '100%', height: barH, background: count > 0 ? DIST_GRADE_COLOR[g] : 'var(--bd)', borderRadius: '3px 3px 0 0', opacity: count > 0 ? 1 : 0.3 }} />
                              <span style={{ font: '700 12px/1 var(--font-mono)', color: count > 0 ? DIST_GRADE_COLOR[g] : 'var(--fg-3)' }}>{g}</span>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ) : (
                    <p style={{ font: '400 12.5px/1 var(--font-sans)', color: 'var(--fg-3)', margin: '0 0 16px' }}>No graded submissions for this cycle yet.</p>
                  )}

                  {/* Quota inputs */}
                  <div style={{ borderTop: '1px solid var(--bd)', paddingTop: 14 }}>
                    <div style={{ font: '500 11px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 10 }}>
                      Max headcount per grade
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 12 }}>
                      {GRADES.map(g => (
                        <div key={g} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                          <span style={{ font: '700 13px/1 var(--font-mono)', color: DIST_GRADE_COLOR[g] }}>{g}</span>
                          <input
                            type="number"
                            min="0"
                            value={quotaInputs[g]}
                            onChange={e => setQuotaInputs(prev => ({ ...prev, [g]: e.target.value }))}
                            placeholder="—"
                            style={{ width: '100%', height: 34, textAlign: 'center', boxSizing: 'border-box', border: '1px solid var(--bd)', borderRadius: 5, background: 'var(--bg-0)', font: '500 14px/1 var(--font-mono)', color: 'var(--fg-0)', outline: 'none' }}
                          />
                        </div>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Button kind="secondary" size="sm" disabled={saveQuotaMutation.isPending} onClick={() => saveQuotaMutation.mutate()}>
                        {saveQuotaMutation.isPending ? 'Saving…' : 'Save Quota'}
                      </Button>
                      <Button kind="primary" size="sm" disabled={applyQuotaMutation.isPending || total === 0} onClick={() => applyQuotaMutation.mutate()}>
                        {applyQuotaMutation.isPending ? 'Applying…' : 'Apply & Redistribute'}
                      </Button>
                    </div>
                  </div>
                </Card>
              )
            })()}

          </div>
        )}
      </main>
    </>
  )
}
