import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input, Select, Field } from '@/components/ui/Input'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import type { Department, EmployeeSummary } from '@/types/hr'
import type { RoleWithPermissions } from '@/types/kpi'

const SERVICE_INFO: Record<string, { label: string; desc: string; fixed?: boolean }> = {
  company_email: { label: 'Company Email', desc: 'Microsoft 365 corporate email (required)', fixed: true },
  hr_system:     { label: 'HR System',     desc: 'Access to HR portal and leave system' },
  flow:          { label: 'Flow',          desc: 'Internal workflow and project management' },
  webex:         { label: 'Webex',         desc: 'Video conferencing and team messaging' },
}

interface FormState {
  name: string; email: string; position: string
  departmentId: string; roleId: string; reportToId: string; startDate: string
  services: string[]
}

function StepIndicator({ step }: { step: number }) {
  const steps = ['Employee Details', 'Services', 'Review']
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      {steps.map((label, i) => {
        const state = i + 1 < step ? 'done' : i + 1 === step ? 'active' : 'pending'
        return (
          <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
              <div style={{
                width: 24, height: 24, borderRadius: '50%', marginTop: 2,
                background: state === 'done' ? 'var(--ok)' : state === 'active' ? 'var(--ac)' : 'var(--bg-2)',
                border: state === 'pending' ? '2px solid var(--bd-2)' : 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: state === 'pending' ? 'var(--fg-3)' : '#fff',
                font: '600 11px/1 var(--font-sans)',
              }}>
                {state === 'done'
                  ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 12l5 5 9-11"/></svg>
                  : i + 1}
              </div>
              {i < steps.length - 1 && (
                <div style={{ width: 2, height: 32, background: state === 'done' ? 'var(--ok)' : 'var(--bd)' }} />
              )}
            </div>
            <div style={{ paddingTop: 4, paddingBottom: i < steps.length - 1 ? 8 : 0 }}>
              <div style={{ font: `${state === 'active' ? 600 : 400} 13px/1.2 var(--font-sans)`, color: state === 'pending' ? 'var(--fg-3)' : 'var(--fg-0)' }}>
                {label}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function OnboardingFormPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [submitted, setSubmitted] = useState(false)
  const [form, setForm] = useState<FormState>({
    name: '', email: '', position: '', departmentId: '', roleId: '', reportToId: '', startDate: '',
    services: ['company_email'],
  })

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: () => api.get('/hr/departments').then(r => r.data),
  })

  const { data: employees = [] } = useQuery<EmployeeSummary[]>({
    queryKey: ['employees-list'],
    queryFn: () => api.get('/hr/employees').then(r => r.data),
  })

  const { data: roleList = [] } = useQuery<RoleWithPermissions[]>({
    queryKey: ['rbac-roles'],
    queryFn: () => api.get('/rbac/roles').then(r => r.data),
  })

  const mutation = useMutation({
    mutationFn: () => api.post('/hr/onboarding', {
      name: form.name, email: form.email, position: form.position,
      departmentId: form.departmentId, roleId: form.roleId,
      reportToId: form.reportToId, startDate: form.startDate,
      services: form.services,
    }),
    onSuccess: () => setSubmitted(true),
    onError: () => toast.error('Failed to submit onboarding request'),
  })

  const set = (k: keyof FormState, v: string) => setForm(f => ({ ...f, [k]: v }))
  const toggleService = (s: string) => {
    if (s === 'company_email') return
    setForm(f => ({
      ...f,
      services: f.services.includes(s) ? f.services.filter(x => x !== s) : [...f.services, s],
    }))
  }

  const step1Valid = form.name && form.email && form.position && form.departmentId && form.reportToId && form.startDate
  const manager = employees.find(e => e.id === form.reportToId)

  if (submitted) {
    return (
      <>
        <Header title="Onboarding" breadcrumb={['HR', 'Onboarding', 'Submitted']} />
        <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
          <div style={{ maxWidth: 560, margin: '48px auto', textAlign: 'center' }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'color-mix(in oklab, var(--ok) 15%, transparent)', color: 'var(--ok)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M5 12l5 5 9-11"/></svg>
            </div>
            <h2 style={{ font: '600 22px/1.2 var(--font-sans)', margin: '0 0 8px', letterSpacing: '-.01em' }}>{form.name} sent for approval</h2>
            <p style={{ font: '400 13.5px/1.5 var(--font-sans)', color: 'var(--fg-2)', margin: '0 0 24px' }}>
              Request routed to <strong style={{ color: 'var(--fg-1)' }}>{manager?.name ?? 'the manager'}</strong> for approval.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              <Button onClick={() => { setSubmitted(false); setStep(1); setForm({ name: '', email: '', position: '', departmentId: '', roleId: '', reportToId: '', startDate: '', services: ['company_email'] }) }}>
                Onboard another
              </Button>
              <Button kind="primary" onClick={() => navigate('/hr/onboarding')}>View onboarding list</Button>
            </div>
          </div>
        </main>
      </>
    )
  }

  return (
    <>
      <Header title="Onboard Employee" breadcrumb={['HR', 'Onboarding', 'New']} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 20, maxWidth: 900, margin: '0 auto' }}>
          <div style={{ paddingTop: 4 }}>
            <div style={{ position: 'sticky', top: 20 }}>
              <StepIndicator step={step} />
            </div>
          </div>

          <Card padding={24}>
            {step === 1 && (
              <div>
                <h3 style={{ font: '600 15px/1.2 var(--font-sans)', margin: '0 0 4px' }}>Employee details</h3>
                <p style={{ font: '400 12.5px/1.5 var(--font-sans)', color: 'var(--fg-2)', margin: '0 0 20px' }}>All fields are required.</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <Field label="Full name" required>
                    <Input value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Anna Carter" />
                  </Field>
                  <Field label="Work email" required hint="Must be @company.co.th">
                    <Input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="anna.c@company.co.th" />
                  </Field>
                  <Field label="Position" required>
                    <Input value={form.position} onChange={e => set('position', e.target.value)} placeholder="e.g. Product Manager" />
                  </Field>
                  <Field label="Department" required>
                    <Select value={form.departmentId} onChange={e => set('departmentId', e.target.value)}
                      options={departments.map(d => ({ value: d.id, label: d.name }))} placeholder="Select department" />
                  </Field>
                  <Field label="Role" required>
                    <Select value={form.roleId} onChange={e => set('roleId', e.target.value)}
                      options={roleList.map(r => ({ value: r.id, label: r.name.charAt(0).toUpperCase() + r.name.slice(1) }))}
                      placeholder="Select role" />
                  </Field>
                  <Field label="Reports to" required hint="KPI approver">
                    <Select value={form.reportToId} onChange={e => set('reportToId', e.target.value)}
                      options={employees.map(e => ({ value: e.id, label: `${e.name}${e.position ? ` — ${e.position}` : ''}` }))}
                      placeholder="Select manager" />
                  </Field>
                  <Field label="Start date" required>
                    <Input type="date" value={form.startDate} onChange={e => set('startDate', e.target.value)} />
                  </Field>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--bd)' }}>
                  <Button kind="primary" disabled={!step1Valid} onClick={() => setStep(2)}>
                    Continue to services →
                  </Button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h3 style={{ font: '600 15px/1.2 var(--font-sans)', margin: '0 0 4px' }}>Service provisioning</h3>
                <p style={{ font: '400 12.5px/1.5 var(--font-sans)', color: 'var(--fg-2)', margin: '0 0 20px' }}>
                  Select services to provision for {form.name}. Owners are notified after manager approval.
                </p>
                <div style={{ border: '1px solid var(--bd)', borderRadius: 6, overflow: 'hidden' }}>
                  {Object.entries(SERVICE_INFO).map(([key, info], i, arr) => {
                    const checked = form.services.includes(key)
                    return (
                      <div key={key} onClick={() => toggleService(key)} style={{
                        display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px',
                        borderBottom: i < arr.length - 1 ? '1px solid var(--bd)' : 'none',
                        background: info.fixed ? 'var(--bg-1)' : 'var(--bg-0)',
                        cursor: info.fixed ? 'default' : 'pointer',
                      }}>
                        <div style={{
                          width: 18, height: 18, borderRadius: 4, flexShrink: 0,
                          border: `1.5px solid ${checked ? 'var(--ac)' : 'var(--bd-2)'}`,
                          background: checked ? 'var(--ac)' : 'var(--bg-0)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          {checked && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><path d="M5 12l5 5 9-11"/></svg>}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ font: '500 13px/1.2 var(--font-sans)', color: 'var(--fg-0)', display: 'flex', alignItems: 'center', gap: 8 }}>
                            {info.label}
                            {info.fixed && <span style={{ font: '500 10px/1 var(--font-sans)', color: 'var(--fg-3)', background: 'var(--bg-2)', border: '1px solid var(--bd)', borderRadius: 3, padding: '1px 5px' }}>required</span>}
                          </div>
                          <div style={{ font: '400 12px/1.4 var(--font-sans)', color: 'var(--fg-2)', marginTop: 2 }}>{info.desc}</div>
                        </div>
                      </div>
                    )
                  })}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--bd)' }}>
                  <Button onClick={() => setStep(1)}>← Back</Button>
                  <Button kind="primary" onClick={() => setStep(3)}>Review & submit →</Button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <h3 style={{ font: '600 15px/1.2 var(--font-sans)', margin: '0 0 4px' }}>Review & confirm</h3>
                <p style={{ font: '400 12.5px/1.5 var(--font-sans)', color: 'var(--fg-2)', margin: '0 0 20px' }}>Double-check before submitting for approval.</p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 0, border: '1px solid var(--bd)', borderRadius: 7, overflow: 'hidden', marginBottom: 16 }}>
                  {[
                    { label: 'Name', value: form.name },
                    { label: 'Email', value: form.email },
                    { label: 'Position', value: form.position },
                    { label: 'Department', value: departments.find(d => d.id === form.departmentId)?.name ?? '—' },
                    { label: 'Role', value: roleList.find(r => r.id === form.roleId)?.name ?? form.roleId },
                    { label: 'Reports to', value: manager?.name ?? '—' },
                    { label: 'Start date', value: form.startDate },
                    { label: 'Services', value: form.services.map(s => SERVICE_INFO[s].label).join(', ') },
                  ].map((row, i) => (
                    <div key={i} style={{ display: 'flex', padding: '10px 14px', borderBottom: i < 7 ? '1px solid var(--bd)' : 'none', background: i % 2 === 0 ? 'var(--bg-0)' : 'var(--bg-1)' }}>
                      <span style={{ font: '500 12px/1 var(--font-sans)', color: 'var(--fg-2)', width: 120, flexShrink: 0 }}>{row.label}</span>
                      <span style={{ font: '400 13px/1.3 var(--font-sans)', color: 'var(--fg-0)' }}>{row.value}</span>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, borderTop: '1px solid var(--bd)' }}>
                  <Button onClick={() => setStep(2)}>← Back</Button>
                  <Button kind="primary" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
                    {mutation.isPending ? 'Submitting…' : 'Submit for approval'}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </main>
    </>
  )
}
