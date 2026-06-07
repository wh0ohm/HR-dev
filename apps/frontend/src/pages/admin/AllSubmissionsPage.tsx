import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Avatar } from '@/components/ui/Avatar'
import { Table } from '@/components/ui/Table'
import type { Column } from '@/components/ui/Table'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import api from '@/lib/api'

interface Submission {
  id: string
  status: string
  submittedAt: string | null
  finalGrade: string | null
  finalScore: number | null
  user: { id: string; name: string; email: string; position: string | null; department: { name: string } | null }
  cycle: { id: string; name: string; quarter: number; year: number }
}

const STATUS_TONE: Record<string, 'slate' | 'blue' | 'green' | 'red' | 'amber' | 'purple'> = {
  draft: 'slate', submitted: 'blue', approved: 'green', disapproved: 'red', graded: 'purple',
}

const GRADE_COLOR: Record<string, string> = { A: 'var(--ok)', B: '#3b82f6', C: '#f59e0b', D: 'var(--wn)', F: 'var(--er)' }

const filterSelectStyle: React.CSSProperties = {
  height: 32, padding: '0 8px',
  background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 5,
  color: 'var(--fg-0)', font: '400 12.5px/1 var(--font-sans)',
}

export function AllSubmissionsPage() {
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')

  const { data: submissions = [], isLoading } = useQuery<Submission[]>({
    queryKey: ['all-submissions'],
    queryFn: () => api.get('/kpi/submissions/team').then(r => r.data),
  })

  const filtered = submissions.filter(s => {
    if (statusFilter && s.status !== statusFilter) return false
    if (search && !s.user.name.toLowerCase().includes(search.toLowerCase()) && !s.user.email.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const stats = {
    total: submissions.length,
    submitted: submissions.filter(s => s.status === 'submitted').length,
    approved: submissions.filter(s => s.status === 'approved').length,
    graded: submissions.filter(s => s.status === 'graded').length,
  }

  const columns: Column<Submission>[] = [
    {
      key: 'user', header: 'Employee', width: '28%',
      render: s => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar name={s.user.name} size={26} />
          <div>
            <div style={{ font: '500 12.5px/1.2 var(--font-sans)' }}>{s.user.name}</div>
            <div style={{ font: '400 11px/1.2 var(--font-sans)', color: 'var(--fg-3)' }}>{s.user.department?.name ?? '—'}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'cycle', header: 'Cycle', width: '15%',
      render: s => <span style={{ font: '400 12px/1 var(--font-sans)', color: 'var(--fg-1)' }}>{s.cycle.name}</span>,
    },
    {
      key: 'status', header: 'Status', width: '14%',
      render: s => <Badge tone={STATUS_TONE[s.status] ?? 'slate'} size="sm">{s.status.charAt(0).toUpperCase() + s.status.slice(1)}</Badge>,
    },
    {
      key: 'grade', header: 'Grade', width: '9%', align: 'center',
      render: s => s.finalGrade
        ? <span style={{ font: '700 14px/1 var(--font-mono)', color: GRADE_COLOR[s.finalGrade] }}>{s.finalGrade}</span>
        : <span style={{ color: 'var(--fg-3)' }}>—</span>,
    },
    {
      key: 'score', header: 'Score', width: '9%', align: 'center',
      render: s => s.finalScore != null
        ? <span style={{ font: '500 12.5px/1 var(--font-mono)', color: 'var(--fg-1)' }}>{(s.finalScore / 100).toFixed(2)}</span>
        : <span style={{ color: 'var(--fg-3)' }}>—</span>,
    },
    {
      key: 'submitted', header: 'Submitted', width: '16%',
      render: s => s.submittedAt
        ? <span style={{ font: '400 11.5px/1 var(--font-mono)', color: 'var(--fg-2)' }}>{new Date(s.submittedAt).toLocaleDateString('en-GB')}</span>
        : <span style={{ color: 'var(--fg-3)' }}>—</span>,
    },
  ]

  return (
    <>
      <Header title="All Submissions" breadcrumb={['Admin', 'All Submissions']} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <PageHeader title="All KPI Submissions" subtitle={`${filtered.length} of ${stats.total}`} />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--gap)', marginBottom: 'var(--gap)' }}>
          {[
            { label: 'Total', value: stats.total },
            { label: 'Submitted', value: stats.submitted, color: 'var(--ac)' },
            { label: 'Approved', value: stats.approved, color: '#3b82f6' },
            { label: 'Graded', value: stats.graded, color: 'var(--ok)' },
          ].map(s => (
            <Card key={s.label} style={{ padding: '14px 16px' }}>
              <div style={{ font: '500 11px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>{s.label}</div>
              <div style={{ font: '600 22px/1 var(--font-mono)', color: s.color ?? 'var(--fg-0)' }}>{s.value}</div>
            </Card>
          ))}
        </div>

        <Card style={{ padding: '12px 14px', marginBottom: 'var(--gap)' }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search employee…"
              style={{ flex: '1 1 200px', height: 32, padding: '0 10px', background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 5, color: 'var(--fg-0)', font: '400 13px/1 var(--font-sans)' }}
            />
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={filterSelectStyle}>
              <option value="">All Status</option>
              {['draft', 'submitted', 'approved', 'disapproved', 'graded'].map(s => (
                <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
              ))}
            </select>
          </div>
        </Card>

        <Card>
          {isLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><LoadingSpinner /></div>
          ) : (
            <Table
              columns={columns}
              rows={filtered}
              rowKey={s => s.id}
              emptyState={<EmptyState title="No submissions found" description="Try adjusting your filters" />}
            />
          )}
        </Card>
      </main>
    </>
  )
}
