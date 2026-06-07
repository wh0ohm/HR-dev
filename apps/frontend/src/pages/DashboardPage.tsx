import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Header } from '@/components/layout/Header'
import { Card } from '@/components/ui/Card'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/stores/authStore'
import api from '@/lib/api'
import type { MyKpiResponse } from '@/types/kpi'

function DeadlineCountdown({ endDate }: { endDate: string }) {
  const end = new Date(endDate)
  const now = new Date()
  const diff = end.getTime() - now.getTime()
  const days = Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)))
  const closed = diff <= 0

  return (
    <div style={{
      padding: '12px 16px', background: closed ? 'color-mix(in oklab, var(--er) 8%, transparent)' : days < 7 ? 'color-mix(in oklab, var(--wn) 8%, transparent)' : 'color-mix(in oklab, var(--ac) 8%, transparent)',
      border: `1px solid ${closed ? 'color-mix(in oklab, var(--er) 25%, transparent)' : days < 7 ? 'color-mix(in oklab, var(--wn) 25%, transparent)' : 'color-mix(in oklab, var(--ac) 25%, transparent)'}`,
      borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
    }}>
      <div>
        <div style={{ font: '500 11px/1 var(--font-sans)', textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--fg-2)', marginBottom: 4 }}>Submission Deadline</div>
        <div style={{ font: '600 15px/1 var(--font-sans)', color: closed ? 'var(--er)' : 'var(--fg-0)' }}>
          {closed ? 'Closed' : `${days} day${days !== 1 ? 's' : ''} remaining`}
        </div>
        <div style={{ font: '400 11px/1 var(--font-mono)', color: 'var(--fg-3)', marginTop: 3 }}>
          {end.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}
        </div>
      </div>
      {!closed && (
        <div style={{ font: '600 28px/1 var(--font-mono)', color: days < 7 ? 'var(--wn)' : 'var(--ac)', fontVariantNumeric: 'tabular-nums' }}>
          {days}
        </div>
      )}
    </div>
  )
}

export function DashboardPage() {
  const { user } = useAuthStore()
  const { data, isLoading } = useQuery<MyKpiResponse>({
    queryKey: ['my-kpi'],
    queryFn: () => api.get('/kpi/submissions').then(r => r.data),
  })

  const submission = data?.submission
  const cycle = data?.cycle

  const mainCount = submission?.tasks.filter(t => t.kpiType === 'main').length ?? 0
  const secCount = submission?.tasks.filter(t => t.kpiType === 'secondary').length ?? 0
  const coreCount = submission?.tasks.filter(t => t.kpiType === 'core').length ?? 0
  const allGraded = submission?.tasks.every(t => t.expectedGrade != null) ?? false

  return (
    <>
      <Header
        title={`Welcome back, ${user?.name?.split(' ')[0] ?? ''}`}
        subtitle={cycle ? `Period ${cycle.name} is open` : 'No active KPI cycle'}
        breadcrumb={['Workspace', 'Dashboard']}
        actions={
          <Link to="/kpi">
            <Button kind="primary" size="sm">
              {submission ? 'Continue draft' : 'Start KPI'}
            </Button>
          </Link>
        }
      />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        {isLoading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200 }}>
            <div style={{ width: 28, height: 28, border: '3px solid var(--bd-2)', borderTopColor: 'var(--ac)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
          </div>
        ) : (
          <>
            {cycle && <div style={{ marginBottom: 16 }}><DeadlineCountdown endDate={cycle.endDate} /></div>}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--gap)', marginBottom: 'var(--gap)' }}>
              <StatTile label="Submission Status" value={submission?.status ?? 'Not started'} tone={!submission ? 'neutral' : submission.status === 'approved' ? 'green' : submission.status === 'disapproved' ? 'red' : 'amber'} />
              <StatTile label="Main KPI Tasks" value={`${mainCount} / 10`} tone={mainCount > 0 ? 'blue' : 'neutral'} hint="Max 10 tasks" />
              <StatTile label="Secondary KPI Tasks" value={`${secCount} / 5`} tone={secCount > 0 ? 'blue' : 'neutral'} hint="Max 5 tasks" />
              <StatTile label="Core Tasks" value={`${coreCount} / 6`} tone={coreCount === 6 ? 'green' : 'neutral'} hint="Set by HR" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--gap)' }}>
              <Card title="KPI Submission" action={
                <Link to="/kpi">
                  <Button size="sm">
                    {submission ? (submission.status === 'submitted' ? 'View' : 'Edit Draft') : 'Start'}
                  </Button>
                </Link>
              }>
                {!submission ? (
                  <p style={{ font: '400 13px/1.6 var(--font-sans)', color: 'var(--fg-2)', margin: 0 }}>
                    ยังไม่มีการส่ง KPI สำหรับรอบนี้ คลิก "Start" เพื่อเริ่มกรอก
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ font: '500 12.5px/1 var(--font-sans)', color: 'var(--fg-1)' }}>Status:</span>
                      <StatusBadge status={submission.status} />
                    </div>
                    {submission.managerComment && (
                      <div style={{ padding: '10px 12px', background: 'color-mix(in oklab, var(--wn) 8%, transparent)', border: '1px solid color-mix(in oklab, var(--wn) 25%, transparent)', borderRadius: 6 }}>
                        <p style={{ font: '500 11.5px/1 var(--font-sans)', color: 'var(--wn)', margin: '0 0 4px' }}>Manager Comment</p>
                        <p style={{ font: '400 12.5px/1.5 var(--font-sans)', color: 'var(--fg-1)', margin: 0 }}>{submission.managerComment}</p>
                      </div>
                    )}
                    {!allGraded && submission.status === 'draft' && (
                      <p style={{ font: '400 12px/1.5 var(--font-sans)', color: 'var(--fg-2)', margin: 0 }}>
                        กรุณากรอก Expected Grade ให้ครบทุก task ก่อน Submit
                      </p>
                    )}
                  </div>
                )}
              </Card>

              <Card title="Cycle Info" padding={14}>
                {!cycle ? (
                  <p style={{ font: '400 12.5px/1.5 var(--font-sans)', color: 'var(--fg-3)', margin: 0 }}>ไม่มี cycle ที่เปิดอยู่</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <InfoRow label="Cycle" value={cycle.name} />

                    <InfoRow label="Start" value={fmtDate(cycle.startDate)} />
                    <InfoRow label="End" value={fmtDate(cycle.endDate)} />
                  </div>
                )}
              </Card>
            </div>
          </>
        )}
      </main>
    </>
  )
}

function StatTile({ label, value, tone, hint }: { label: string; value: string | number; tone?: string; hint?: string }) {
  const fg = { green: 'var(--ok)', blue: 'var(--ac)', amber: 'var(--wn)', red: 'var(--er)', neutral: 'var(--fg-0)' }[(tone ?? 'neutral')] ?? 'var(--fg-0)'
  return (
    <div style={{ background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 8, padding: '14px 16px' }}>
      <div style={{ font: '500 10.5px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>{label}</div>
      <div style={{ font: '600 20px/1.1 var(--font-sans)', color: fg, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      {hint && <div style={{ font: '400 11px/1.3 var(--font-sans)', color: 'var(--fg-3)', marginTop: 3 }}>{hint}</div>}
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
      <span style={{ font: '400 12px/1 var(--font-sans)', color: 'var(--fg-2)' }}>{label}</span>
      <span style={{ font: '500 12px/1 var(--font-mono)', color: 'var(--fg-0)' }}>{value}</span>
    </div>
  )
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })
}
