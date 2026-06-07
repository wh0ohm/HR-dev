import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Table } from '@/components/ui/Table'
import type { Column } from '@/components/ui/Table'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import type { KpiCycle } from '@/types/kpi'

type ModalMode = 'create' | 'edit' | null

const inputStyle: React.CSSProperties = {
  width: '100%', height: 34, padding: '0 10px', boxSizing: 'border-box',
  background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 5,
  color: 'var(--fg-0)', font: '400 13px/1 var(--font-sans)', outline: 'none',
}
const labelStyle: React.CSSProperties = {
  font: '500 11.5px/1 var(--font-sans)', color: 'var(--fg-2)', display: 'block', marginBottom: 6,
}

export function CyclesPage() {
  const qc = useQueryClient()
  const [mode, setMode] = useState<ModalMode>(null)
  const [selected, setSelected] = useState<KpiCycle | null>(null)

  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [isActive, setIsActive] = useState(false)

  const { data: cycles = [], isLoading } = useQuery<KpiCycle[]>({
    queryKey: ['kpi-cycles'],
    queryFn: () => api.get('/kpi/cycles').then(r => r.data),
  })

  function openCreate() {
    setSelected(null); setName(''); setStartDate(''); setEndDate(''); setIsActive(false); setMode('create')
  }

  function openEdit(c: KpiCycle) {
    setSelected(c); setName(c.name); setStartDate(c.startDate); setEndDate(c.endDate)
    setIsActive(c.isActive); setMode('edit')
  }

  const createMutation = useMutation({
    mutationFn: () => api.post('/kpi/cycles', { name, startDate, endDate, isActive }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['kpi-cycles'] }); toast.success('Cycle created'); setMode(null) },
    onError: () => toast.error('Failed to create cycle'),
  })

  const editMutation = useMutation({
    mutationFn: () => api.patch(`/kpi/cycles/${selected!.id}`, { name, startDate, endDate, isActive }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['kpi-cycles'] }); toast.success('Cycle updated'); setMode(null) },
    onError: () => toast.error('Failed to update cycle'),
  })

  const HALF_LABEL: Record<string, string> = { first_half: 'First Half', second_half: 'Second Half' }

  const columns: Column<KpiCycle>[] = [
    {
      key: 'name', header: 'Name', width: '28%',
      render: c => <span style={{ font: '500 13px/1 var(--font-sans)' }}>{c.name}</span>,
    },
    {
      key: 'half', header: 'Period', width: '16%',
      render: c => c.half
        ? <Badge tone="blue" size="sm">{HALF_LABEL[c.half] ?? c.half}</Badge>
        : <span style={{ color: 'var(--fg-3)', font: '400 12px var(--font-sans)' }}>—</span>,
    },
    {
      key: 'start', header: 'Start', width: '18%',
      render: c => <span style={{ font: '400 12px/1 var(--font-mono)', color: 'var(--fg-2)' }}>{c.startDate}</span>,
    },
    {
      key: 'end', header: 'End', width: '18%',
      render: c => <span style={{ font: '400 12px/1 var(--font-mono)', color: 'var(--fg-2)' }}>{c.endDate}</span>,
    },
    {
      key: 'status', header: 'Status', width: '10%',
      render: c => c.isActive ? <Badge tone="green" size="sm">Active</Badge> : <Badge tone="slate" size="sm">Inactive</Badge>,
    },
    {
      key: 'actions', header: '', width: '10%',
      render: c => (
        <div onClick={e => e.stopPropagation()}>
          <Button kind="ghost" size="sm" onClick={() => openEdit(c)}>Edit</Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <Header title="KPI Cycles" breadcrumb={['Admin', 'KPI Cycles']}
        actions={<Button kind="primary" size="sm" onClick={openCreate}>+ New Cycle</Button>} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <PageHeader title="KPI Cycle Management" subtitle={`${cycles.length} cycles`} />
        <Card>
          {isLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><LoadingSpinner /></div>
          ) : (
            <Table columns={columns} rows={cycles} rowKey={c => c.id}
              emptyState={<EmptyState title="No cycles yet" description="Create the first KPI cycle" />} />
          )}
        </Card>
      </main>

      <Modal open={mode === 'create'} onClose={() => setMode(null)} title="Create KPI Cycle">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div><label style={labelStyle}>Cycle Name</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Q1 2026" style={inputStyle} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div><label style={labelStyle}>Start Date</label>
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={inputStyle} /></div>
            <div><label style={labelStyle}>End Date</label>
              <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={inputStyle} /></div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', font: '400 13px/1 var(--font-sans)' }}>
            <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} />
            Set as active cycle
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button kind="ghost" onClick={() => setMode(null)}>Cancel</Button>
            <Button kind="primary" onClick={() => createMutation.mutate()} disabled={!name || !startDate || !endDate || createMutation.isPending}>
              {createMutation.isPending ? 'Creating…' : 'Create'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={mode === 'edit'} onClose={() => setMode(null)} title={`Edit — ${selected?.name ?? ''}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div><label style={labelStyle}>Cycle Name</label>
            <input value={name} onChange={e => setName(e.target.value)} style={inputStyle} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div><label style={labelStyle}>Start Date</label>
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={inputStyle} /></div>
            <div><label style={labelStyle}>End Date</label>
              <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={inputStyle} /></div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', font: '400 13px/1 var(--font-sans)' }}>
            <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} />
            Set as active cycle
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button kind="ghost" onClick={() => setMode(null)}>Cancel</Button>
            <Button kind="primary" onClick={() => editMutation.mutate()} disabled={!name || editMutation.isPending}>
              {editMutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
