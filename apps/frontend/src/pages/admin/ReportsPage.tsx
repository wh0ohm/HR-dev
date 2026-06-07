import { useQuery } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Table } from '@/components/ui/Table'
import type { Column } from '@/components/ui/Table'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { EmptyState } from '@/components/ui/EmptyState'
import api from '@/lib/api'

interface ReportData {
  cycle: { id: string; name: string; quarter: number; year: number; endDate: string } | null
  total: number
  statusCounts: Record<string, number>
  gradeCounts: Record<string, number>
  departments: { name: string; total: number; graded: number }[]
}

const GRADE_COLOR: Record<string, string> = { A: 'var(--ok)', B: '#3b82f6', C: '#f59e0b', D: 'var(--wn)', F: 'var(--er)' }

function StatCard({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <Card style={{ padding: '14px 16px' }}>
      <div style={{ font: '500 11px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>{label}</div>
      <div style={{ font: '600 22px/1 var(--font-mono)', color: 'var(--fg-0)' }}>{value}</div>
      {sub && <div style={{ font: '400 11.5px/1 var(--font-sans)', color: 'var(--fg-3)', marginTop: 4 }}>{sub}</div>}
    </Card>
  )
}

export function ReportsPage() {
  const { data, isLoading } = useQuery<ReportData>({
    queryKey: ['admin-reports'],
    queryFn: () => api.get('/admin/reports').then(r => r.data),
  })

  const s = data?.statusCounts ?? {}
  const g = data?.gradeCounts ?? {}
  const submitted = (s.submitted ?? 0) + (s.approved ?? 0) + (s.disapproved ?? 0) + (s.graded ?? 0)
  const submittedRate = data?.total ? Math.round((submitted / data.total) * 100) : 0
  const gradedRate = data?.total ? Math.round(((s.graded ?? 0) / data.total) * 100) : 0

  const deptColumns: Column<{ name: string; total: number; graded: number }>[] = [
    {
      key: 'name', header: 'Department', width: '40%',
      render: r => <span style={{ font: '500 13px/1 var(--font-sans)' }}>{r.name}</span>,
    },
    {
      key: 'total', header: 'Total', width: '20%', align: 'right',
      render: r => <span style={{ font: '400 13px/1 var(--font-mono)' }}>{r.total}</span>,
    },
    {
      key: 'graded', header: 'Graded', width: '20%', align: 'right',
      render: r => <span style={{ font: '400 13px/1 var(--font-mono)', color: r.graded > 0 ? 'var(--ok)' : 'var(--fg-2)' }}>{r.graded}</span>,
    },
    {
      key: 'rate', header: 'Completion', width: '20%', align: 'right',
      render: r => <span style={{ font: '400 12.5px/1 var(--font-sans)', color: 'var(--fg-2)' }}>{r.total ? Math.round((r.graded / r.total) * 100) : 0}%</span>,
    },
  ]

  if (isLoading) {
    return (
      <>
        <Header title="Reports" breadcrumb={['Admin', 'Reports']} />
        <main style={{ gridArea: 'main', background: 'var(--bg-1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><LoadingSpinner /></main>
      </>
    )
  }

  if (!data?.cycle) {
    return (
      <>
        <Header title="Reports" breadcrumb={['Admin', 'Reports']} />
        <main style={{ gridArea: 'main', background: 'var(--bg-1)', padding: '20px 24px' }}>
          <PageHeader title="KPI Reports" />
          <Card style={{ padding: 40 }}>
            <EmptyState title="No active cycle" description="Create and activate a KPI cycle first" />
          </Card>
        </main>
      </>
    )
  }

  return (
    <>
      <Header title="Reports" breadcrumb={['Admin', 'Reports']} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <PageHeader
          title="KPI Reports"
          subtitle={`${data.cycle.name} · Deadline: ${data.cycle.endDate}`}
        />

        {/* Status stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--gap)', marginBottom: 'var(--gap)' }}>
          <StatCard label="Total Employees" value={data.total} />
          <StatCard label="Submitted" value={submitted} sub={`${submittedRate}% rate`} />
          <StatCard label="Approved" value={s.approved ?? 0} />
          <StatCard label="Graded" value={s.graded ?? 0} sub={`${gradedRate}% complete`} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--gap)', marginBottom: 'var(--gap)' }}>
          {/* Status breakdown */}
          <Card style={{ padding: '16px 18px' }}>
            <div style={{ font: '600 13px/1 var(--font-sans)', marginBottom: 14 }}>Status Breakdown</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { label: 'Draft', key: 'draft', color: 'var(--fg-3)' },
                { label: 'Submitted', key: 'submitted', color: 'var(--ac)' },
                { label: 'Approved', key: 'approved', color: '#3b82f6' },
                { label: 'Disapproved', key: 'disapproved', color: 'var(--wn)' },
                { label: 'Graded', key: 'graded', color: 'var(--ok)' },
              ].map(({ label, key, color }) => (
                <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: color, flexShrink: 0 }} />
                  <span style={{ font: '400 12.5px/1 var(--font-sans)', color: 'var(--fg-1)', flex: 1 }}>{label}</span>
                  <span style={{ font: '600 13px/1 var(--font-mono)', color: 'var(--fg-0)' }}>{s[key] ?? 0}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Grade distribution */}
          <Card style={{ padding: '16px 18px' }}>
            <div style={{ font: '600 13px/1 var(--font-sans)', marginBottom: 14 }}>Grade Distribution</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {['A', 'B', 'C', 'D', 'F'].map(grade => {
                const count = g[grade] ?? 0
                const pct = data.total ? Math.round((count / data.total) * 100) : 0
                return (
                  <div key={grade} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 16, font: '600 13px/1 var(--font-mono)', color: GRADE_COLOR[grade] }}>{grade}</span>
                    <div style={{ flex: 1, height: 6, background: 'var(--bg-2)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: GRADE_COLOR[grade], borderRadius: 3 }} />
                    </div>
                    <span style={{ font: '600 12px/1 var(--font-mono)', color: 'var(--fg-1)', width: 24, textAlign: 'right' }}>{count}</span>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>

        {/* Dept breakdown */}
        <Card>
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--bd)', font: '600 13px/1 var(--font-sans)' }}>Department Breakdown</div>
          <Table
            columns={deptColumns}
            rows={data.departments}
            rowKey={r => r.name}
            emptyState={<EmptyState title="No data" />}
          />
        </Card>
      </main>
    </>
  )
}
