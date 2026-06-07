import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input, Select, Field } from '@/components/ui/Input'
import { Avatar } from '@/components/ui/Avatar'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import type { EmployeeSummary } from '@/types/hr'

export function OffboardingFormPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeSummary | null>(null)
  const [form, setForm] = useState({ lastWorkingDate: '', reason: '', handoverToId: '' })

  const { data: employees = [] } = useQuery<EmployeeSummary[]>({
    queryKey: ['employees-list'],
    queryFn: () => api.get('/hr/employees').then(r => r.data),
  })

  const mutation = useMutation({
    mutationFn: () => api.post('/hr/offboarding', {
      userId: selectedEmployee!.id,
      lastWorkingDate: form.lastWorkingDate,
      reason: form.reason,
      handoverToId: form.handoverToId || null,
    }),
    onSuccess: () => {
      toast.success('Offboarding request created')
      navigate('/hr/offboarding')
    },
    onError: () => toast.error('Failed to create offboarding request'),
  })

  const set = (k: keyof typeof form, v: string) => setForm(f => ({ ...f, [k]: v }))
  const filtered = employees.filter(e =>
    e.isActive && (search === '' || e.name.toLowerCase().includes(search.toLowerCase()) || e.email.toLowerCase().includes(search.toLowerCase()))
  )
  const isValid = selectedEmployee && form.lastWorkingDate && form.reason

  return (
    <>
      <Header title="Offboard Employee" breadcrumb={['HR', 'Offboarding', 'New']} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Step 1: Search employee */}
          <Card title="Select Employee" subtitle="Search for the employee being offboarded">
            <div style={{ position: 'relative', marginBottom: 12 }}>
              <svg style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--fg-3)' }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.3-4.3"/></svg>
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search name or email…"
                style={{
                  width: '100%', height: 34, paddingLeft: 32, paddingRight: 12,
                  border: '1px solid var(--bd-2)', borderRadius: 5,
                  font: '400 13px/1 var(--font-sans)', fontFamily: 'inherit',
                  background: 'var(--bg-0)', color: 'var(--fg-0)', outline: 'none',
                }}
              />
            </div>
            <div style={{ border: '1px solid var(--bd)', borderRadius: 6, overflow: 'hidden', maxHeight: 280, overflowY: 'auto' }}>
              {filtered.slice(0, 20).map((emp, i) => (
                <div
                  key={emp.id}
                  onClick={() => setSelectedEmployee(emp)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px',
                    borderBottom: i < Math.min(filtered.length, 20) - 1 ? '1px solid var(--bd)' : 'none',
                    cursor: 'pointer',
                    background: selectedEmployee?.id === emp.id ? 'color-mix(in oklab, var(--ac) 8%, transparent)' : 'var(--bg-0)',
                  }}
                >
                  <Avatar name={emp.name} size={30} />
                  <div style={{ flex: 1 }}>
                    <div style={{ font: '500 13px/1.2 var(--font-sans)', color: 'var(--fg-0)' }}>{emp.name}</div>
                    <div style={{ font: '400 11px/1.2 var(--font-mono)', color: 'var(--fg-3)' }}>{emp.email} · {emp.position}</div>
                  </div>
                  {selectedEmployee?.id === emp.id && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ac)" strokeWidth="2.5"><path d="M5 12l5 5 9-11"/></svg>
                  )}
                </div>
              ))}
              {filtered.length === 0 && (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--fg-3)', font: '400 13px/1 var(--font-sans)' }}>No employees found</div>
              )}
            </div>
          </Card>

          {/* Step 2: Details */}
          {selectedEmployee && (
            <Card title="Offboarding Details">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', background: 'var(--bg-1)', border: '1px solid var(--bd)', borderRadius: 6, marginBottom: 16 }}>
                <Avatar name={selectedEmployee.name} size={32} />
                <div>
                  <div style={{ font: '500 13.5px/1.2 var(--font-sans)' }}>{selectedEmployee.name}</div>
                  <div style={{ font: '400 11.5px/1 var(--font-mono)', color: 'var(--fg-3)', marginTop: 2 }}>{selectedEmployee.position} · {selectedEmployee.department?.name}</div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <Field label="Last working date" required>
                  <Input type="date" value={form.lastWorkingDate} onChange={e => set('lastWorkingDate', e.target.value)} />
                </Field>
                <Field label="Handover to" hint="Optional — assign tasks to another employee">
                  <Select
                    value={form.handoverToId}
                    onChange={e => set('handoverToId', e.target.value)}
                    options={employees.filter(e => e.id !== selectedEmployee.id && e.isActive).map(e => ({ value: e.id, label: e.name }))}
                    placeholder="Select employee (optional)"
                  />
                </Field>
                <Field label="Reason" required span={2}>
                  <textarea
                    value={form.reason}
                    onChange={e => set('reason', e.target.value)}
                    placeholder="Reason for offboarding…"
                    rows={3}
                    style={{
                      width: '100%', padding: '8px 10px', resize: 'vertical',
                      border: '1px solid var(--bd-2)', borderRadius: 5,
                      font: '400 13px/1.5 var(--font-sans)', fontFamily: 'inherit',
                      background: 'var(--bg-0)', color: 'var(--fg-0)', outline: 'none',
                    }}
                  />
                </Field>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--bd)' }}>
                <Button kind="secondary" onClick={() => navigate('/hr/offboarding')}>Cancel</Button>
                <Button kind="primary" disabled={!isValid || mutation.isPending} onClick={() => mutation.mutate()}>
                  {mutation.isPending ? 'Submitting…' : 'Submit offboarding request'}
                </Button>
              </div>
            </Card>
          )}
        </div>
      </main>
    </>
  )
}
