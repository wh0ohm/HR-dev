import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'

interface CoreKpi {
  id: string
  taskName: string
  description: string | null
  order: number
  isActive: boolean
}

const inputStyle: React.CSSProperties = {
  width: '100%', height: 34, padding: '0 10px', boxSizing: 'border-box',
  background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 5,
  color: 'var(--fg-0)', font: '400 13px/1 var(--font-sans)', outline: 'none',
}
const textareaStyle: React.CSSProperties = {
  ...inputStyle, height: 72, padding: '8px 10px', resize: 'vertical', lineHeight: '1.5',
}
const labelStyle: React.CSSProperties = {
  font: '500 11.5px/1 var(--font-sans)', color: 'var(--fg-2)', display: 'block', marginBottom: 6,
}

export function CoreKpiPage() {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<CoreKpi | null>(null)
  const [taskName, setTaskName] = useState('')
  const [description, setDescription] = useState('')

  const { data: templates = [], isLoading } = useQuery<CoreKpi[]>({
    queryKey: ['admin-core-kpi'],
    queryFn: () => api.get('/admin/core-kpi').then(r => r.data),
  })

  function openEdit(t: CoreKpi) {
    setSelected(t); setTaskName(t.taskName); setDescription(t.description ?? '')
  }

  const saveMutation = useMutation({
    mutationFn: () => api.patch(`/admin/core-kpi/${selected!.id}`, {
      taskName: taskName || undefined,
      description: description || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-core-kpi'] })
      qc.invalidateQueries({ queryKey: ['core-templates'] })
      toast.success('Secondary Grade task updated')
      setSelected(null)
    },
    onError: () => toast.error('Failed to update'),
  })

  return (
    <>
      <Header title="Secondary Grade Settings" breadcrumb={['HR', 'Secondary Grade Settings']} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <PageHeader title="Secondary Grade Tasks" subtitle="6 fixed tasks applied to every KPI submission" />

        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><LoadingSpinner /></div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {templates.map((t, i) => (
              <Card key={t.id} style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{
                  width: 28, height: 28, borderRadius: 6, background: 'var(--bg-2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  font: '600 12px/1 var(--font-mono)', color: 'var(--fg-2)', flexShrink: 0,
                }}>{i + 1}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ font: '500 13px/1.2 var(--font-sans)' }}>{t.taskName}</div>
                  {t.description && (
                    <div style={{ font: '400 12px/1.4 var(--font-sans)', color: 'var(--fg-2)', marginTop: 3 }}>{t.description}</div>
                  )}
                </div>
                <Button kind="ghost" size="sm" onClick={() => openEdit(t)}>Edit</Button>
              </Card>
            ))}
          </div>
        )}
      </main>

      <Modal open={!!selected} onClose={() => setSelected(null)} title={`Edit Core Task ${selected ? templates.findIndex(t => t.id === selected.id) + 1 : ''}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={labelStyle}>Task Name</label>
            <input value={taskName} onChange={e => setTaskName(e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Description <span style={{ color: 'var(--fg-3)' }}>(optional)</span></label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} style={textareaStyle} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button kind="ghost" onClick={() => setSelected(null)}>Cancel</Button>
            <Button kind="primary" onClick={() => saveMutation.mutate()} disabled={!taskName.trim() || saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
