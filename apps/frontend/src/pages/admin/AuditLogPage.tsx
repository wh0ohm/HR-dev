import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Table } from '@/components/ui/Table'
import type { Column } from '@/components/ui/Table'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import api from '@/lib/api'

interface AuditLog {
  id: string
  userId: string | null
  action: string
  entityType: string | null
  entityId: string | null
  before: unknown
  after: unknown
  ipAddress: string | null
  createdAt: string
  user: { name: string; email: string } | null
}

function exportCsv(rows: AuditLog[]) {
  const headers = ['Timestamp', 'User', 'Email', 'Action', 'Entity Type', 'Entity ID', 'IP']
  const lines = rows.map(r => [
    r.createdAt,
    r.user?.name ?? '',
    r.user?.email ?? '',
    r.action,
    r.entityType ?? '',
    r.entityId ?? '',
    r.ipAddress ?? '',
  ].map(v => JSON.stringify(v)).join(','))

  const csv = [headers.join(','), ...lines].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

const filterSelectStyle: React.CSSProperties = {
  height: 32, padding: '0 8px',
  background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 5,
  color: 'var(--fg-0)', font: '400 12.5px/1 var(--font-sans)',
}

const ACTIONS = [
  'login', 'logout', 'login_failed', 'account_locked',
  'kpi_submitted', 'kpi_approved', 'kpi_disapproved', 'kpi_graded',
  'employee_created', 'employee_updated', 'employee_transferred', 'employee_role_changed',
  'employee_deactivated', 'employee_reactivated',
  'onboarding_created', 'onboarding_approved',
  'offboarding_created', 'offboarding_approved',
  'kpi_cycle_created', 'kpi_cycle_updated', 'core_kpi_updated', 'service_owner_updated',
]

export function AuditLogPage() {
  const [actionFilter, setActionFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const params = new URLSearchParams()
  if (actionFilter) params.set('action', actionFilter)
  if (fromDate) params.set('from', fromDate)
  if (toDate) params.set('to', toDate)
  params.set('limit', '200')

  const { data: logs = [], isLoading } = useQuery<AuditLog[]>({
    queryKey: ['audit-logs', actionFilter, fromDate, toDate],
    queryFn: () => api.get(`/admin/audit-logs?${params}`).then(r => r.data),
  })

  const columns: Column<AuditLog>[] = [
    {
      key: 'time', header: 'Timestamp', width: '18%',
      render: r => <span style={{ font: '400 11.5px/1.3 var(--font-mono)', color: 'var(--fg-2)' }}>{new Date(r.createdAt).toLocaleString('en-GB', { hour12: false })}</span>,
    },
    {
      key: 'user', header: 'User', width: '20%',
      render: r => r.user
        ? <div><div style={{ font: '500 12.5px/1.2 var(--font-sans)' }}>{r.user.name}</div>
            <div style={{ font: '400 11px/1 var(--font-sans)', color: 'var(--fg-3)' }}>{r.user.email}</div></div>
        : <span style={{ color: 'var(--fg-3)', font: '400 12px/1 var(--font-sans)' }}>System</span>,
    },
    {
      key: 'action', header: 'Action', width: '22%',
      render: r => <span style={{ font: '400 12px/1 var(--font-mono)', color: 'var(--fg-0)', background: 'var(--bg-2)', padding: '2px 6px', borderRadius: 4 }}>{r.action}</span>,
    },
    {
      key: 'entity', header: 'Entity', width: '15%',
      render: r => <span style={{ font: '400 12px/1 var(--font-sans)', color: 'var(--fg-2)' }}>{r.entityType ?? '—'}</span>,
    },
    {
      key: 'ip', header: 'IP', width: '15%',
      render: r => <span style={{ font: '400 11.5px/1 var(--font-mono)', color: 'var(--fg-3)' }}>{r.ipAddress ?? '—'}</span>,
    },
  ]

  return (
    <>
      <Header title="Audit Log" breadcrumb={['Admin', 'Audit Log']}
        actions={
          <Button kind="ghost" size="sm" onClick={() => exportCsv(logs)} disabled={logs.length === 0}>
            Export CSV
          </Button>
        }
      />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <PageHeader title="Audit Log" subtitle={`${logs.length} entries`} />

        <Card style={{ padding: '12px 14px', marginBottom: 'var(--gap)' }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <select value={actionFilter} onChange={e => setActionFilter(e.target.value)} style={filterSelectStyle}>
              <option value="">All Actions</option>
              {ACTIONS.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ font: '400 12px/1 var(--font-sans)', color: 'var(--fg-2)' }}>From</span>
              <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)}
                style={{ ...filterSelectStyle, padding: '0 8px' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ font: '400 12px/1 var(--font-sans)', color: 'var(--fg-2)' }}>To</span>
              <input type="date" value={toDate} onChange={e => setToDate(e.target.value)}
                style={{ ...filterSelectStyle, padding: '0 8px' }} />
            </div>
            {(actionFilter || fromDate || toDate) && (
              <Button kind="ghost" size="sm" onClick={() => { setActionFilter(''); setFromDate(''); setToDate('') }}>Clear</Button>
            )}
          </div>
        </Card>

        <Card>
          {isLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><LoadingSpinner /></div>
          ) : (
            <Table columns={columns} rows={logs} rowKey={r => r.id}
              emptyState={<EmptyState title="No log entries" description="No audit events match your filters" />} />
          )}
        </Card>
      </main>
    </>
  )
}
