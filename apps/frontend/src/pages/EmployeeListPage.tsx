import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Table } from '@/components/ui/Table'
import type { Column } from '@/components/ui/Table'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/stores/toastStore'
import { useAuthStore } from '@/stores/authStore'
import api from '@/lib/api'
import type { Employee, Department } from '@/types/hr'
import type { RoleWithPermissions } from '@/types/kpi'

type ModalType = 'edit' | 'transfer' | 'report-to' | 'role' | 'create' | null

const ROLE_TONE: Record<string, 'slate' | 'blue' | 'purple' | 'amber'> = {
  user: 'slate', manager: 'blue', hr: 'purple', admin: 'amber',
}

const inputStyle: React.CSSProperties = {
  width: '100%', height: 34, padding: '0 10px', boxSizing: 'border-box',
  background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 5,
  color: 'var(--fg-0)', font: '400 13px/1 var(--font-sans)', outline: 'none',
}

const labelStyle: React.CSSProperties = {
  font: '500 11.5px/1 var(--font-sans)', color: 'var(--fg-2)', display: 'block', marginBottom: 6,
}

export function EmployeeListPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [search, setSearch] = useState('')
  const [deptFilter, setDeptFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const [selected, setSelected] = useState<Employee | null>(null)
  const [modal, setModal] = useState<ModalType>(null)
  const [menuOpen, setMenuOpen] = useState<string | null>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = () => setMenuOpen(null)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  const [editName, setEditName] = useState('')
  const [editPosition, setEditPosition] = useState('')
  const [editPhone, setEditPhone] = useState('')

  const [newDeptId, setNewDeptId] = useState('')
  const [newReportToId, setNewReportToId] = useState('')
  const [newRole, setNewRole] = useState('')

  // Create user form state
  const [createName, setCreateName] = useState('')
  const [createEmail, setCreateEmail] = useState('')
  const [createPosition, setCreatePosition] = useState('')
  const [createRoleId, setCreateRoleId] = useState('')
  const [createDeptId, setCreateDeptId] = useState('')
  const [createReportToId, setCreateReportToId] = useState('')

  const params = new URLSearchParams()
  if (search) params.set('search', search)
  if (deptFilter) params.set('departmentId', deptFilter)
  if (roleFilter) params.set('roleName', roleFilter)
  if (statusFilter) params.set('status', statusFilter)

  const { data: employees = [], isLoading } = useQuery<Employee[]>({
    queryKey: ['employees', search, deptFilter, roleFilter, statusFilter],
    queryFn: () => api.get(`/employees?${params}`).then(r => r.data),
  })

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: () => api.get('/hr/departments').then(r => r.data),
  })

  const { data: allEmployees = [] } = useQuery<Employee[]>({
    queryKey: ['employees-all'],
    queryFn: () => api.get('/employees').then(r => r.data),
  })

  const { data: roleList = [] } = useQuery<RoleWithPermissions[]>({
    queryKey: ['rbac-roles'],
    queryFn: () => api.get('/rbac/roles').then(r => r.data),
  })

  const editMutation = useMutation({
    mutationFn: () => api.patch(`/employees/${selected!.id}`, {
      name: editName || undefined,
      position: editPosition || null,
      phone: editPhone || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      toast.success('Employee info updated')
      setModal(null)
    },
    onError: () => toast.error('Failed to update employee'),
  })

  const transferMutation = useMutation({
    mutationFn: () => api.post(`/employees/${selected!.id}/transfer`, {
      departmentId: newDeptId,
      reportToId: newReportToId,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      toast.success('Employee transferred')
      setModal(null)
    },
    onError: () => toast.error('Failed to transfer employee'),
  })

  const reportToMutation = useMutation({
    mutationFn: () => api.patch(`/employees/${selected!.id}/report-to`, { reportToId: newReportToId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      toast.success('Report-to updated')
      setModal(null)
    },
    onError: () => toast.error('Failed to update'),
  })

  const roleMutation = useMutation({
    mutationFn: () => api.patch(`/employees/${selected!.id}/role`, { roleId: newRole }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      toast.success('Role changed')
      setModal(null)
    },
    onError: () => toast.error('Failed to change role'),
  })

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/users/${id}/deactivate`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['employees'] }); toast.success('Account deactivated') },
    onError: () => toast.error('Failed to deactivate'),
  })

  const reactivateMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/users/${id}/reactivate`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['employees'] }); toast.success('Account reactivated') },
    onError: () => toast.error('Failed to reactivate'),
  })

  const createMutation = useMutation({
    mutationFn: () => api.post('/admin/users', {
      name: createName, email: createEmail,
      roleId: createRoleId || roleList.find(r => r.name === 'user')?.id,
      position: createPosition || null,
      departmentId: createDeptId || null,
      reportToId: createReportToId || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      toast.success('User created')
      setModal(null)
    },
    onError: (e: Error) => toast.error(e.message.includes('409') ? 'Email already exists' : 'Failed to create user'),
  })

  function openEdit(emp: Employee) {
    setSelected(emp); setEditName(emp.name); setEditPosition(emp.position ?? ''); setEditPhone(emp.phone ?? ''); setModal('edit')
  }
  function openTransfer(emp: Employee) {
    setSelected(emp); setNewDeptId(emp.departmentId ?? ''); setNewReportToId(emp.reportToId ?? ''); setModal('transfer')
  }
  function openReportTo(emp: Employee) {
    setSelected(emp); setNewReportToId(emp.reportToId ?? ''); setModal('report-to')
  }
  function openRole(emp: Employee) {
    setSelected(emp); setNewRole(emp.roleId); setModal('role')
  }

  const isHrAdmin = user?.roleName === 'hr' || user?.roleName === 'admin'
  const isAdmin = user?.roleName === 'admin'

  const stats = {
    total: employees.length,
    active: employees.filter(e => e.isActive).length,
    inactive: employees.filter(e => !e.isActive).length,
    locked: employees.filter(e => e.isLocked).length,
  }

  const managerPicker = allEmployees

  const baseColumns: Column<Employee>[] = [
    {
      key: 'name', header: 'Employee', width: '22%',
      render: emp => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar name={emp.name} size={28} />
          <div>
            <div style={{ font: '500 13px/1.2 var(--font-sans)' }}>{emp.name}</div>
            <div style={{ font: '400 11.5px/1.2 var(--font-sans)', color: 'var(--fg-2)' }}>{emp.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'dept', header: 'Department', width: '13%',
      render: emp => <span style={{ font: '400 12.5px/1 var(--font-sans)', color: 'var(--fg-1)' }}>{emp.department?.name ?? '—'}</span>,
    },
    {
      key: 'position', header: 'Position', width: '13%',
      render: emp => <span style={{ font: '400 12.5px/1 var(--font-sans)', color: 'var(--fg-1)' }}>{emp.position ?? '—'}</span>,
    },
    {
      key: 'reportTo', header: 'Reports To', width: '16%',
      render: emp => emp.reportTo ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Avatar name={emp.reportTo.name} size={22} />
          <div>
            <div style={{ font: '400 12.5px/1.2 var(--font-sans)', color: 'var(--fg-1)' }}>{emp.reportTo.name}</div>
            <div style={{ font: '400 11px/1.2 var(--font-sans)', color: 'var(--fg-3)' }}>{emp.reportTo.email}</div>
          </div>
        </div>
      ) : <span style={{ font: '400 12px/1 var(--font-sans)', color: 'var(--fg-3)' }}>—</span>,
    },
    {
      key: 'role', header: 'Role', width: '10%',
      render: emp => (
        <Badge tone={ROLE_TONE[emp.roleName] ?? 'slate'} size="sm">
          {emp.roleName.charAt(0).toUpperCase() + emp.roleName.slice(1)}
        </Badge>
      ),
    },
    {
      key: 'status', header: 'Status', width: '12%',
      render: emp => (
        emp.isLocked ? <Badge tone="red" size="sm">Locked</Badge>
          : emp.lastWorkingDate ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Badge tone="amber" size="sm">Offboarding</Badge>
              <span style={{ font: '400 10.5px/1 var(--font-mono)', color: 'var(--fg-3)' }}>
                Last day: {new Date(emp.lastWorkingDate).toLocaleDateString('th-TH')}
              </span>
            </div>
          )
          : emp.isActive ? <Badge tone="green" size="sm">Active</Badge>
          : <Badge tone="slate" size="sm">Inactive</Badge>
      ),
    },
  ]

  const actionColumn: Column<Employee> = {
    key: 'actions', header: '', width: '5%',
    render: emp => {
      const isOpen = menuOpen === emp.id
      const items: { label: string; action: () => void; danger?: boolean }[] = [
        { label: 'Edit info', action: () => openEdit(emp) },
        { label: 'Transfer dept.', action: () => openTransfer(emp) },
        { label: 'Change reports to', action: () => openReportTo(emp) },
        ...(isAdmin ? [{ label: 'Change role', action: () => openRole(emp) }] : []),
        ...(isAdmin ? [{
          label: emp.isActive ? 'Deactivate' : 'Reactivate',
          action: () => emp.isActive ? deactivateMutation.mutate(emp.id) : reactivateMutation.mutate(emp.id),
          danger: emp.isActive,
        }] : []),
      ]
      return (
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'flex-end' }} onClick={e => e.stopPropagation()}>
          <button
            onMouseDown={e => { e.stopPropagation(); setMenuOpen(isOpen ? null : emp.id) }}
            style={{
              width: 30, height: 30, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: isOpen ? 'var(--bg-2)' : 'transparent',
              border: '1px solid ' + (isOpen ? 'var(--bd)' : 'transparent'),
              color: 'var(--fg-2)', cursor: 'pointer', letterSpacing: 1,
              font: '600 14px/1 var(--font-sans)', fontFamily: 'inherit',
            }}
          >···</button>
          {isOpen && (
            <div
              onMouseDown={e => e.stopPropagation()}
              style={{
                position: 'absolute', right: 0, top: 34, zIndex: 50,
                background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 8,
                boxShadow: '0 4px 20px rgba(0,0,0,.12)',
                minWidth: 168, overflow: 'hidden',
              }}
            >
              {items.map((item, i) => (
                <button
                  key={i}
                  onMouseDown={() => { item.action(); setMenuOpen(null) }}
                  style={{
                    display: 'block', width: '100%', textAlign: 'left',
                    padding: '9px 14px', background: 'transparent', border: 'none',
                    borderTop: i > 0 ? '1px solid var(--bd)' : 'none',
                    color: item.danger ? 'var(--er)' : 'var(--fg-1)',
                    font: '400 13px/1 var(--font-sans)', fontFamily: 'inherit', cursor: 'pointer',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-1)' }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )
    },
  }

  const columns = isHrAdmin ? [...baseColumns, actionColumn] : baseColumns

  const filterSelectStyle: React.CSSProperties = {
    height: 32, padding: '0 8px',
    background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 5,
    color: 'var(--fg-0)', font: '400 12.5px/1 var(--font-sans)',
  }

  return (
    <>
      <Header title="Employees" breadcrumb={['Workspace', 'Employees']}
        actions={isAdmin ? <Button kind="primary" size="sm" onClick={() => { setCreateName(''); setCreateEmail(''); setCreatePosition(''); setCreateRoleId(''); setCreateDeptId(''); setCreateReportToId(''); setModal('create') }}>+ Create User</Button> : undefined}
      />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <PageHeader title="Employee Directory" subtitle={`${stats.total} employees`} />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--gap)', marginBottom: 'var(--gap)' }}>
          {[
            { label: 'Total', value: stats.total, color: 'var(--fg-0)' },
            { label: 'Active', value: stats.active, color: 'var(--ok)' },
            { label: 'Inactive', value: stats.inactive, color: 'var(--fg-2)' },
            { label: 'Locked', value: stats.locked, color: 'var(--er)' },
          ].map(s => (
            <Card key={s.label} style={{ padding: '14px 16px' }}>
              <div style={{ font: '500 11px/1 var(--font-sans)', color: 'var(--fg-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>{s.label}</div>
              <div style={{ font: '600 22px/1 var(--font-mono)', color: s.color }}>{s.value}</div>
            </Card>
          ))}
        </div>

        <Card style={{ padding: '12px 14px', marginBottom: 'var(--gap)' }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search name or email…"
              style={{ ...inputStyle, width: 'auto', flex: '1 1 220px', height: 32 }}
            />
            <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} style={filterSelectStyle}>
              <option value="">All Departments</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} style={filterSelectStyle}>
              <option value="">All Roles</option>
              {roleList.map(r => <option key={r.name} value={r.name}>{r.name.charAt(0).toUpperCase() + r.name.slice(1)}</option>)}
            </select>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={filterSelectStyle}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </Card>

        <Card>
          {isLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><LoadingSpinner /></div>
          ) : (
            <Table
              columns={columns}
              rows={employees}
              rowKey={e => e.id}
              onRowClick={e => navigate(`/employees/${e.id}`)}
              emptyState={<EmptyState title="No employees found" description="Try adjusting your filters" />}
            />
          )}
        </Card>
      </main>

      {/* Edit Modal */}
      <Modal open={modal === 'edit'} onClose={() => setModal(null)} title={`Edit — ${selected?.name ?? ''}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={labelStyle}>Name</label>
            <input value={editName} onChange={e => setEditName(e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Position</label>
            <input value={editPosition} onChange={e => setEditPosition(e.target.value)} placeholder="e.g. Software Engineer" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Phone</label>
            <input value={editPhone} onChange={e => setEditPhone(e.target.value)} placeholder="e.g. 081-234-5678" style={inputStyle} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button kind="ghost" onClick={() => setModal(null)}>Cancel</Button>
            <Button kind="primary" onClick={() => editMutation.mutate()} disabled={!editName.trim() || editMutation.isPending}>
              {editMutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Transfer Modal */}
      <Modal open={modal === 'transfer'} onClose={() => setModal(null)} title={`Transfer — ${selected?.name ?? ''}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={labelStyle}>New Department</label>
            <select value={newDeptId} onChange={e => setNewDeptId(e.target.value)} style={{ ...inputStyle, height: 34 }}>
              <option value="">Select department…</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Reports To</label>
            <select value={newReportToId} onChange={e => setNewReportToId(e.target.value)} style={{ ...inputStyle, height: 34 }}>
              <option value="">Select manager…</option>
              {managerPicker.map(m => (
                <option key={m.id} value={m.id}>{m.name} ({m.roleName})</option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button kind="ghost" onClick={() => setModal(null)}>Cancel</Button>
            <Button kind="primary" onClick={() => transferMutation.mutate()} disabled={!newDeptId || !newReportToId || transferMutation.isPending}>
              {transferMutation.isPending ? 'Transferring…' : 'Transfer'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Change Report-To Modal */}
      <Modal open={modal === 'report-to'} onClose={() => setModal(null)} title={`Change Report-To — ${selected?.name ?? ''}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={labelStyle}>Reports To</label>
            <select value={newReportToId} onChange={e => setNewReportToId(e.target.value)} style={{ ...inputStyle, height: 34 }}>
              <option value="">Select manager…</option>
              {managerPicker.map(m => (
                <option key={m.id} value={m.id}>{m.name} ({m.roleName})</option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button kind="ghost" onClick={() => setModal(null)}>Cancel</Button>
            <Button kind="primary" onClick={() => reportToMutation.mutate()} disabled={!newReportToId || reportToMutation.isPending}>
              {reportToMutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Create User Modal — Admin only */}
      <Modal open={modal === 'create'} onClose={() => setModal(null)} title="Create New User" width={520}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div><label style={labelStyle}>Full Name *</label>
              <input value={createName} onChange={e => setCreateName(e.target.value)} placeholder="e.g. Jane Doe" style={inputStyle} /></div>
            <div><label style={labelStyle}>Email *</label>
              <input type="email" value={createEmail} onChange={e => setCreateEmail(e.target.value)} placeholder="jane@company.co.th" style={inputStyle} /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div><label style={labelStyle}>Role</label>
              <select value={createRoleId} onChange={e => setCreateRoleId(e.target.value)} style={{ ...inputStyle, height: 34 }}>
                <option value="">Select role…</option>
                {roleList.map(r => <option key={r.id} value={r.id}>{r.name.charAt(0).toUpperCase() + r.name.slice(1)}</option>)}
              </select></div>
            <div><label style={labelStyle}>Position</label>
              <input value={createPosition} onChange={e => setCreatePosition(e.target.value)} placeholder="e.g. Engineer" style={inputStyle} /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div><label style={labelStyle}>Department</label>
              <select value={createDeptId} onChange={e => setCreateDeptId(e.target.value)} style={{ ...inputStyle, height: 34 }}>
                <option value="">Select…</option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select></div>
            <div><label style={labelStyle}>Reports To</label>
              <select value={createReportToId} onChange={e => setCreateReportToId(e.target.value)} style={{ ...inputStyle, height: 34 }}>
                <option value="">Select…</option>
                {managerPicker.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select></div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button kind="ghost" onClick={() => setModal(null)}>Cancel</Button>
            <Button kind="primary" onClick={() => createMutation.mutate()} disabled={!createName.trim() || !createEmail.trim() || createMutation.isPending}>
              {createMutation.isPending ? 'Creating…' : 'Create User'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Change Role Modal — Admin only */}
      <Modal open={modal === 'role'} onClose={() => setModal(null)} title={`Change Role — ${selected?.name ?? ''}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ margin: 0, font: '400 13px/1.5 var(--font-sans)', color: 'var(--fg-1)' }}>
            Current role: <strong>{selected?.roleName}</strong>
          </p>
          <div>
            <label style={labelStyle}>New Role</label>
            <select value={newRole} onChange={e => setNewRole(e.target.value)} style={{ ...inputStyle, height: 34 }}>
              <option value="">Select role…</option>
              {roleList.map(r => <option key={r.id} value={r.id}>{r.name.charAt(0).toUpperCase() + r.name.slice(1)}</option>)}
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button kind="ghost" onClick={() => setModal(null)}>Cancel</Button>
            <Button kind="primary" onClick={() => roleMutation.mutate()} disabled={newRole === selected?.roleId || roleMutation.isPending}>
              {roleMutation.isPending ? 'Saving…' : 'Change Role'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
