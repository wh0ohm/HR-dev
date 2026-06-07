import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import api from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'
import type { KpiSubmission } from '@/types/kpi'

interface HistoryItem extends Omit<KpiSubmission, 'cycle'> {
  user: { name: string; email: string; department: { name: string } | null }
  cycle: { id: string; name: string; quarter: number; year: number; startDate: string; endDate: string; isActive: boolean; createdAt: string; updatedAt: string }
}

export function KpiHistoryPage() {
  const user = useAuthStore(s => s.user)
  const isAdminLike = user?.roleName === 'admin' || user?.roleName === 'hr'
  const [quarter, setQuarter] = useState('')
  const [year, setYear] = useState('')
  const [status, setStatus] = useState('')

  const { data = [], isLoading } = useQuery<HistoryItem[]>({
    queryKey: ['kpi-history', quarter, year, status],
    queryFn: () => {
      const params = new URLSearchParams()
      if (quarter) params.set('quarter', quarter)
      if (year) params.set('year', year)
      if (status) params.set('status', status)
      return api.get(`/kpi/history?${params}`).then(r => r.data)
    },
  })

  const yearOptions = Array.from({ length: 5 }, (_, i) => {
    const y = new Date().getFullYear() - i
    return { value: String(y), label: String(y) }
  })

  return (
    <>
      <Header title="KPI History" breadcrumb={['Workspace', 'History']} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <PageHeader title="KPI History" subtitle="ประวัติการส่ง KPI" />

        <Card style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ font: '500 11px/1 var(--font-sans)', color: 'var(--fg-2)' }}>Quarter</label>
              <Select value={quarter} onChange={e => setQuarter(e.target.value)} options={[
                { value: '1', label: 'Q1' }, { value: '2', label: 'Q2' },
                { value: '3', label: 'Q3' }, { value: '4', label: 'Q4' },
              ]} placeholder="All quarters" style={{ width: 120 }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ font: '500 11px/1 var(--font-sans)', color: 'var(--fg-2)' }}>Year</label>
              <Select value={year} onChange={e => setYear(e.target.value)} options={yearOptions} placeholder="All years" style={{ width: 100 }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ font: '500 11px/1 var(--font-sans)', color: 'var(--fg-2)' }}>Status</label>
              <Select value={status} onChange={e => setStatus(e.target.value)} options={[
                { value: 'draft', label: 'Draft' }, { value: 'submitted', label: 'Submitted' },
                { value: 'approved', label: 'Approved' }, { value: 'disapproved', label: 'Disapproved' },
                { value: 'graded', label: 'Graded' },
              ]} placeholder="All statuses" style={{ width: 140 }} />
            </div>
          </div>
        </Card>

        <Card padding={0}>
          {isLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
              <div style={{ width: 24, height: 24, border: '3px solid var(--bd-2)', borderTopColor: 'var(--ac)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
            </div>
          ) : data.length === 0 ? (
            <EmptyState title="No submissions found" description="ลองเปลี่ยน filter หรือยังไม่มีประวัติการส่ง KPI" />
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--bd)' }}>
                  {[...(isAdminLike ? ['Employee'] : []), 'Period', 'Status', 'Submitted', 'Manager Comment', 'Final Grade'].map(h => (
                    <th key={h} style={{ padding: '8px 14px', font: '500 11px/1 var(--font-sans)', color: 'var(--fg-2)', textTransform: 'uppercase', letterSpacing: '.06em', textAlign: 'left', background: 'var(--bg-1)' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map(item => (
                  <tr key={item.id} style={{ borderBottom: '1px solid var(--bd)' }}>
                    {isAdminLike && (
                      <td style={{ padding: '12px 14px', font: '500 13px/1 var(--font-sans)', color: 'var(--fg-0)' }}>
                        {item.user.name}
                        <div style={{ font: '400 11px/1 var(--font-mono)', color: 'var(--fg-3)', marginTop: 3 }}>{item.user.email}</div>
                      </td>
                    )}
                    <td style={{ padding: '12px 14px', font: '500 13px/1 var(--font-sans)', color: 'var(--fg-0)' }}>
                      {item.cycle.name}
                      <div style={{ font: '400 11px/1 var(--font-mono)', color: 'var(--fg-3)', marginTop: 3 }}>Q{item.cycle.quarter} / {item.cycle.year}</div>
                    </td>
                    <td style={{ padding: '12px 14px' }}><StatusBadge status={item.status} /></td>
                    <td style={{ padding: '12px 14px', font: '400 12px/1 var(--font-mono)', color: 'var(--fg-2)' }}>
                      {item.submittedAt ? new Date(item.submittedAt).toLocaleDateString('th-TH') : '—'}
                    </td>
                    <td style={{ padding: '12px 14px', font: '400 12.5px/1.5 var(--font-sans)', color: 'var(--fg-1)', maxWidth: 280 }}>
                      {item.managerComment ?? '—'}
                    </td>
                    <td style={{ padding: '12px 14px', font: '600 14px/1 var(--font-mono)', color: 'var(--fg-0)' }}>
                      {item.finalGrade ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </main>
    </>
  )
}
