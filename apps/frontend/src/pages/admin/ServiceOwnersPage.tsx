import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Mail, Building2, Workflow, Video, Settings, MessageSquare, Globe,
  Cloud, Database, Shield, Key, Monitor, Smartphone, Package,
  Terminal, Folder, Users, Calendar, CreditCard, BarChart2,
  FileText, Headphones, Zap, Server, Lock, GitBranch, Wifi, Link,
  type LucideIcon,
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { Modal } from '@/components/ui/Modal'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import type { Employee } from '@/types/hr'

interface ServiceOwnerRecord {
  service: string
  ownerId: string
  icon: string | null
  owner: { id: string; name: string; email: string; roleName?: string } | null
}

// ── Icon catalog ──────────────────────────────────────────────────────────────
const ICON_OPTIONS: { key: string; Icon: LucideIcon; label: string }[] = [
  { key: 'Mail',          Icon: Mail,         label: 'Email' },
  { key: 'MessageSquare', Icon: MessageSquare, label: 'Chat' },
  { key: 'Video',         Icon: Video,        label: 'Video' },
  { key: 'Headphones',    Icon: Headphones,   label: 'Support' },
  { key: 'Building2',     Icon: Building2,    label: 'Office' },
  { key: 'Users',         Icon: Users,        label: 'People' },
  { key: 'Globe',         Icon: Globe,        label: 'Web' },
  { key: 'Wifi',          Icon: Wifi,         label: 'Network' },
  { key: 'Cloud',         Icon: Cloud,        label: 'Cloud' },
  { key: 'Server',        Icon: Server,       label: 'Server' },
  { key: 'Database',      Icon: Database,     label: 'Database' },
  { key: 'Monitor',       Icon: Monitor,      label: 'Desktop' },
  { key: 'Smartphone',    Icon: Smartphone,   label: 'Mobile' },
  { key: 'Terminal',      Icon: Terminal,     label: 'Terminal' },
  { key: 'GitBranch',     Icon: GitBranch,    label: 'Dev' },
  { key: 'Package',       Icon: Package,      label: 'Package' },
  { key: 'Workflow',      Icon: Workflow,     label: 'Flow' },
  { key: 'Zap',          Icon: Zap,          label: 'Automation' },
  { key: 'Shield',        Icon: Shield,       label: 'Security' },
  { key: 'Lock',          Icon: Lock,         label: 'Access' },
  { key: 'Key',           Icon: Key,          label: 'Keys' },
  { key: 'Folder',        Icon: Folder,       label: 'Files' },
  { key: 'FileText',      Icon: FileText,     label: 'Docs' },
  { key: 'Calendar',      Icon: Calendar,     label: 'Calendar' },
  { key: 'CreditCard',    Icon: CreditCard,   label: 'Finance' },
  { key: 'BarChart2',     Icon: BarChart2,    label: 'Analytics' },
  { key: 'Link',          Icon: Link,         label: 'Link' },
  { key: 'Settings',      Icon: Settings,     label: 'Settings' },
]

const ICON_MAP = new Map(ICON_OPTIONS.map(o => [o.key, o.Icon]))

// Static fallbacks for the 4 built-in services
const STATIC_ICONS: Record<string, LucideIcon> = {
  company_email: Mail,
  hr_system: Building2,
  flow: Workflow,
  webex: Video,
}

function ServiceIcon({ iconKey, size = 18 }: { iconKey: string | null | undefined; size?: number }) {
  const Icon = (iconKey ? ICON_MAP.get(iconKey) : null)
    ?? STATIC_ICONS[iconKey ?? '']
    ?? Settings
  return <Icon size={size} />
}

// ── Icon Picker ───────────────────────────────────────────────────────────────
function IconPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6,
      maxHeight: 200, overflowY: 'auto', padding: 2,
    }}>
      {ICON_OPTIONS.map(({ key, Icon, label }) => (
        <button
          key={key}
          title={label}
          onClick={() => onChange(key)}
          style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            gap: 3, padding: '8px 4px', borderRadius: 6, cursor: 'pointer',
            border: `1px solid ${value === key ? 'var(--ac)' : 'var(--bd)'}`,
            background: value === key ? 'color-mix(in oklab, var(--ac) 10%, transparent)' : 'var(--bg-0)',
            color: value === key ? 'var(--ac)' : 'var(--fg-2)',
            fontFamily: 'inherit',
          }}
        >
          <Icon size={16} />
          <span style={{ font: '400 9px/1 var(--font-sans)', color: 'var(--fg-3)', textAlign: 'center' }}>{label}</span>
        </button>
      ))}
    </div>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  width: '100%', height: 34, padding: '0 10px', boxSizing: 'border-box',
  background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 5,
  color: 'var(--fg-0)', font: '400 13px/1 var(--font-sans)',
}
const labelStyle: React.CSSProperties = {
  font: '500 11.5px/1 var(--font-sans)', color: 'var(--fg-2)', display: 'block', marginBottom: 6,
}

// ── Page ──────────────────────────────────────────────────────────────────────
export function ServiceOwnersPage() {
  const qc = useQueryClient()

  const [editService, setEditService] = useState<string | null>(null)
  const [editOwnerId, setEditOwnerId] = useState('')
  const [editIcon, setEditIcon] = useState('')

  const [addOpen, setAddOpen] = useState(false)
  const [addServiceKey, setAddServiceKey] = useState('')
  const [addOwnerId, setAddOwnerId] = useState('')
  const [addIcon, setAddIcon] = useState('Settings')

  const { data: serviceOwners = [], isLoading } = useQuery<ServiceOwnerRecord[]>({
    queryKey: ['service-owners'],
    queryFn: () => api.get('/admin/service-owners').then(r => r.data),
  })

  const { data: employees = [] } = useQuery<Employee[]>({
    queryKey: ['employees-all'],
    queryFn: () => api.get('/employees').then(r => r.data),
  })

  function openEdit(record: ServiceOwnerRecord) {
    setEditService(record.service)
    setEditOwnerId(record.ownerId)
    setEditIcon(record.icon ?? STATIC_ICONS[record.service] ? (record.icon ?? '') : '')
  }

  function openAdd() {
    setAddServiceKey('')
    setAddOwnerId('')
    setAddIcon('Settings')
    setAddOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: () => api.patch(`/admin/service-owners/${editService}`, {
      ownerId: editOwnerId,
      icon: editIcon || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['service-owners'] })
      toast.success('Service updated')
      setEditService(null)
    },
    onError: () => toast.error('Failed to update'),
  })

  const addMutation = useMutation({
    mutationFn: () => api.post('/admin/service-owners', {
      service: addServiceKey.trim(),
      ownerId: addOwnerId,
      icon: addIcon || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['service-owners'] })
      toast.success('Service added')
      setAddOpen(false)
    },
    onError: (err: any) => toast.error(err?.response?.data?.error ?? 'Failed to add service'),
  })

  const deleteMutation = useMutation({
    mutationFn: (service: string) => api.delete(`/admin/service-owners/${service}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['service-owners'] })
      toast.success('Service removed')
    },
    onError: () => toast.error('Failed to delete service'),
  })

  return (
    <>
      <Header title="Service Configuration" breadcrumb={['Admin', 'Service Configuration']} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <PageHeader
          title="Service Configuration"
          subtitle="Assign owners for each system service"
          actions={<Button kind="primary" size="sm" onClick={openAdd}>+ Add Service</Button>}
        />

        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><LoadingSpinner /></div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--gap)' }}>
            {serviceOwners.map(record => {
              const { service, owner } = record
              const label = { company_email: 'Company Email', hr_system: 'HR System', flow: 'Flow', webex: 'Webex' }[service]
                ?? service.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())

              return (
                <Card key={service} style={{ padding: '18px 20px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{
                        width: 36, height: 36, borderRadius: 8, flexShrink: 0,
                        background: 'var(--bg-2)', border: '1px solid var(--bd)',
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        color: 'var(--fg-1)',
                      }}>
                        <ServiceIcon iconKey={record.icon ?? service} size={18} />
                      </span>
                      <div>
                        <div style={{ font: '600 13.5px/1.2 var(--font-sans)' }}>{label}</div>
                        <div style={{ font: '400 11.5px/1 var(--font-mono)', color: 'var(--fg-3)', marginTop: 3 }}>{service}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button kind="ghost" size="sm" onClick={() => openEdit(record)}>Change</Button>
                      <Button
                        kind="danger" size="sm"
                        disabled={deleteMutation.isPending}
                        onClick={() => {
                          if (window.confirm(`Remove "${label}" service?`)) deleteMutation.mutate(service)
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>

                  {owner ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px', background: 'var(--bg-1)', borderRadius: 6, border: '1px solid var(--bd)' }}>
                      <Avatar name={owner.name} size={26} />
                      <div>
                        <div style={{ font: '500 12.5px/1.2 var(--font-sans)' }}>{owner.name}</div>
                        <div style={{ font: '400 11.5px/1 var(--font-sans)', color: 'var(--fg-2)' }}>{owner.email}</div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ padding: 10, background: 'var(--bg-1)', borderRadius: 6, border: '1px dashed var(--bd)', textAlign: 'center', font: '400 12px/1 var(--font-sans)', color: 'var(--fg-3)' }}>
                      No owner assigned
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </main>

      {/* Edit modal */}
      <Modal
        open={!!editService}
        onClose={() => setEditService(null)}
        title={`Edit — ${editService?.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) ?? ''}`}
        width={480}
        footer={
          <>
            <Button kind="secondary" size="sm" onClick={() => setEditService(null)}>Cancel</Button>
            <Button kind="primary" size="sm" onClick={() => saveMutation.mutate()} disabled={!editOwnerId || saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={labelStyle}>Icon</label>
            <IconPicker value={editIcon} onChange={setEditIcon} />
          </div>
          <div>
            <label style={labelStyle}>Owner</label>
            <select value={editOwnerId} onChange={e => setEditOwnerId(e.target.value)} style={{ ...inputStyle, height: 34 }}>
              <option value="">Select employee…</option>
              {employees.filter(e => e.isActive).map(e => (
                <option key={e.id} value={e.id}>{e.name} — {e.roleName}</option>
              ))}
            </select>
          </div>
        </div>
      </Modal>

      {/* Add modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Service"
        width={480}
        footer={
          <>
            <Button kind="secondary" size="sm" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button kind="primary" size="sm" onClick={() => addMutation.mutate()} disabled={!addServiceKey.trim() || !addOwnerId || addMutation.isPending}>
              {addMutation.isPending ? 'Adding…' : 'Add Service'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={labelStyle}>Service Key</label>
            <input
              value={addServiceKey}
              onChange={e => setAddServiceKey(e.target.value.toLowerCase().replace(/\s+/g, '_'))}
              placeholder="e.g. slack, zoom, github"
              style={inputStyle}
            />
            <div style={{ font: '400 11px/1.4 var(--font-sans)', color: 'var(--fg-3)', marginTop: 5 }}>
              Lowercase with underscores. Used as the unique identifier.
            </div>
          </div>
          <div>
            <label style={labelStyle}>Icon</label>
            <IconPicker value={addIcon} onChange={setAddIcon} />
          </div>
          <div>
            <label style={labelStyle}>Owner</label>
            <select value={addOwnerId} onChange={e => setAddOwnerId(e.target.value)} style={{ ...inputStyle, height: 34 }}>
              <option value="">Select employee…</option>
              {employees.filter(e => e.isActive).map(e => (
                <option key={e.id} value={e.id}>{e.name} — {e.roleName}</option>
              ))}
            </select>
          </div>
        </div>
      </Modal>
    </>
  )
}
