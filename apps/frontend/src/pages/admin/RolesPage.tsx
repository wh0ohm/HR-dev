import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/stores/toastStore'
import api from '@/lib/api'
import type { RoleWithPermissions, Feature } from '@/types/kpi'

const MENU_HIERARCHY: { navKey: string; subKeys: string[] }[] = [
  { navKey: 'nav.dashboard',         subKeys: [] },
  { navKey: 'nav.kpi',               subKeys: ['kpi.submit'] },
  { navKey: 'nav.history',           subKeys: [] },
  { navKey: 'nav.my_team',           subKeys: ['kpi.approve'] },
  { navKey: 'nav.secondary_grading', subKeys: ['kpi.grade_core'] },
  { navKey: 'nav.employees',         subKeys: ['user.manage'] },
  { navKey: 'nav.submissions',       subKeys: ['kpi.view_all', 'analytics.export_csv'] },
  { navKey: 'nav.onboarding',        subKeys: ['onboarding.view_all', 'onboarding.create', 'onboarding.approve'] },
  { navKey: 'nav.offboarding',       subKeys: ['offboarding.view_all', 'offboarding.create', 'offboarding.approve'] },
  { navKey: 'nav.grading',           subKeys: [] },
  { navKey: 'nav.core_kpi',          subKeys: ['kpi.manage_templates'] },
  { navKey: 'nav.cycles',            subKeys: ['kpi.manage_cycle'] },
  { navKey: 'nav.services',          subKeys: ['service_owner.manage'] },
  { navKey: 'nav.roles',             subKeys: ['role.manage'] },
  { navKey: 'nav.audit',             subKeys: ['audit_log.view'] },
]

const inputStyle: React.CSSProperties = {
  width: '100%', height: 34, padding: '0 10px', boxSizing: 'border-box',
  background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 5,
  color: 'var(--fg-0)', font: '400 13px/1 var(--font-sans)', outline: 'none',
}
const labelStyle: React.CSSProperties = {
  font: '500 11.5px/1 var(--font-sans)', color: 'var(--fg-2)', display: 'block', marginBottom: 6,
}

export function RolesPage() {
  const qc = useQueryClient()

  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')

  const [editRole, setEditRole] = useState<RoleWithPermissions | null>(null)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')

  const [permRole, setPermRole] = useState<RoleWithPermissions | null>(null)
  const [selectedFeatureIds, setSelectedFeatureIds] = useState<Set<string>>(new Set())

  const { data: roles = [], isLoading } = useQuery<RoleWithPermissions[]>({
    queryKey: ['rbac-roles'],
    queryFn: () => api.get('/rbac/roles').then(r => r.data),
  })

  const { data: features = [] } = useQuery<Feature[]>({
    queryKey: ['rbac-features'],
    queryFn: () => api.get('/rbac/features').then(r => r.data),
  })

  const featByKey = useMemo(
    () => new Map(features.map(f => [f.key, f])),
    [features]
  )

  const createMutation = useMutation({
    mutationFn: () => api.post('/rbac/roles', { name: newName, description: newDesc || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rbac-roles'] })
      toast.success('Role created')
      setCreateOpen(false); setNewName(''); setNewDesc('')
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      toast.error(msg ?? 'Failed to create role')
    },
  })

  const editMutation = useMutation({
    mutationFn: () => api.patch(`/rbac/roles/${editRole!.id}`, {
      name: editName,
      description: editDesc || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rbac-roles'] })
      toast.success('Role updated')
      setEditRole(null)
    },
    onError: () => toast.error('Failed to update role'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/rbac/roles/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rbac-roles'] })
      toast.success('Role deleted')
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      toast.error(msg ?? 'Failed to delete role')
    },
  })

  const permMutation = useMutation({
    mutationFn: () => api.put(`/rbac/roles/${permRole!.id}/permissions`, {
      featureIds: [...selectedFeatureIds],
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rbac-roles'] })
      toast.success('Permissions updated')
      setPermRole(null)
    },
    onError: () => toast.error('Failed to update permissions'),
  })

  function openEdit(role: RoleWithPermissions) {
    setEditRole(role); setEditName(role.name); setEditDesc(role.description ?? '')
  }

  function openPermissions(role: RoleWithPermissions) {
    setPermRole(role)
    setSelectedFeatureIds(new Set(role.permissions.map(p => p.feature.id)))
  }

  function toggleFeature(key: string, isParent: boolean) {
    const feat = featByKey.get(key)
    if (!feat) return
    setSelectedFeatureIds(prev => {
      const next = new Set(prev)
      const children = MENU_HIERARCHY.find(m => m.navKey === key)?.subKeys ?? []
      if (isParent) {
        if (next.has(feat.id)) {
          next.delete(feat.id)
          for (const ck of children) {
            const cf = featByKey.get(ck)
            if (cf) next.delete(cf.id)
          }
        } else {
          next.add(feat.id)
        }
      } else {
        if (next.has(feat.id)) {
          next.delete(feat.id)
        } else {
          next.add(feat.id)
          const parentKey = MENU_HIERARCHY.find(m => m.subKeys.includes(key))?.navKey
          if (parentKey) {
            const pf = featByKey.get(parentKey)
            if (pf) next.add(pf.id)
          }
        }
      }
      return next
    })
  }

  return (
    <>
      <Header title="Roles & Permissions" breadcrumb={['Admin', 'Roles & Permissions']}
        actions={<Button kind="primary" size="sm" onClick={() => setCreateOpen(true)}>+ New Role</Button>} />
      <main style={{ gridArea: 'main', background: 'var(--bg-1)', overflowY: 'auto', padding: '20px 24px' }}>
        <PageHeader
          title="Role Management"
          subtitle={`${roles.length} roles — system roles cannot be deleted`}
        />

        <Card>
          {isLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><LoadingSpinner /></div>
          ) : roles.length === 0 ? (
            <EmptyState title="No roles" description="Create the first custom role" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {roles.map(role => (
                <div key={role.id} style={{
                  display: 'flex', alignItems: 'flex-start', gap: 16,
                  padding: '14px 16px',
                  background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 8,
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ font: '600 13.5px/1 var(--font-sans)' }}>{role.name}</span>
                      {role.isSystem && <Badge tone="amber" size="xs">System</Badge>}
                    </div>
                    {role.description && (
                      <div style={{ font: '400 12px/1.4 var(--font-sans)', color: 'var(--fg-2)', marginBottom: 8 }}>
                        {role.description}
                      </div>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {role.permissions.length === 0 ? (
                        <span style={{ font: '400 11px/1 var(--font-sans)', color: 'var(--fg-3)' }}>No permissions assigned</span>
                      ) : (
                        role.permissions.map(p => (
                          <span key={p.feature.id} style={{
                            display: 'inline-block', padding: '2px 7px',
                            background: 'var(--bg-1)', border: '1px solid var(--bd)',
                            borderRadius: 4, font: '400 11px/1.4 var(--font-mono)', color: 'var(--fg-1)',
                          }}>
                            {p.feature.key}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <Button kind="secondary" size="sm" onClick={() => openPermissions(role)}>
                      Edit Permissions
                    </Button>
                    {!role.isSystem && (
                      <>
                        <Button kind="ghost" size="sm" onClick={() => openEdit(role)}>Edit</Button>
                        <Button kind="ghost" size="sm" onClick={() => {
                          if (window.confirm(`Delete role "${role.name}"?`)) deleteMutation.mutate(role.id)
                        }}>Delete</Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </main>

      {/* Create Role Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Role">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={labelStyle}>Role Name</label>
            <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. Department Head" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Description</label>
            <input value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="What this role is for" style={inputStyle} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <Button kind="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button kind="primary" onClick={() => createMutation.mutate()} disabled={!newName.trim() || createMutation.isPending}>
              {createMutation.isPending ? 'Creating…' : 'Create'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Role Modal */}
      {editRole && (
        <Modal open onClose={() => setEditRole(null)} title={`Edit Role — ${editRole.name}`}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={labelStyle}>Role Name</label>
              <input value={editName} onChange={e => setEditName(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Description</label>
              <input value={editDesc} onChange={e => setEditDesc(e.target.value)} style={inputStyle} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
              <Button kind="ghost" onClick={() => setEditRole(null)}>Cancel</Button>
              <Button kind="primary" onClick={() => editMutation.mutate()} disabled={!editName.trim() || editMutation.isPending}>
                {editMutation.isPending ? 'Saving…' : 'Save'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Permissions Modal */}
      {permRole && (
        <Modal open onClose={() => setPermRole(null)} title={`Permissions — ${permRole.name}`} width={600}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p style={{ font: '400 12.5px/1.5 var(--font-sans)', color: 'var(--fg-2)', margin: '0 0 8px' }}>
              Toggle menus and permissions for the <strong>{permRole.name}</strong> role. Changes apply to all users with this role.
            </p>

            {MENU_HIERARCHY.map(({ navKey, subKeys }) => {
              const navFeat = featByKey.get(navKey)
              if (!navFeat) return null
              const isNavEnabled = selectedFeatureIds.has(navFeat.id)
              return (
                <div key={navKey} style={{ border: '1px solid var(--bd)', borderRadius: 6, overflow: 'hidden' }}>
                  <label style={{
                    display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px',
                    cursor: 'pointer',
                    background: isNavEnabled ? 'var(--bg-0)' : 'var(--bg-1)',
                    borderBottom: subKeys.length > 0 && isNavEnabled ? '1px solid var(--bd)' : 'none',
                  }}>
                    <input type="checkbox" checked={isNavEnabled}
                      onChange={() => toggleFeature(navKey, true)}
                      style={{ width: 14, height: 14, accentColor: 'var(--ac)', flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ font: '600 12.5px/1 var(--font-sans)', color: 'var(--fg-0)' }}>{navFeat.name}</div>
                      <div style={{ font: '400 11px/1 var(--font-mono)', color: 'var(--fg-3)', marginTop: 3 }}>{navFeat.key}</div>
                    </div>
                    {isNavEnabled && <span style={{ font: '500 10.5px/1 var(--font-sans)', color: 'var(--ac)' }}>Visible</span>}
                  </label>
                  {isNavEnabled && subKeys.map((ck, i) => {
                    const cf = featByKey.get(ck)
                    if (!cf) return null
                    const isEnabled = selectedFeatureIds.has(cf.id)
                    return (
                      <label key={ck} style={{
                        display: 'flex', alignItems: 'center', gap: 12,
                        padding: '9px 12px 9px 36px',
                        cursor: 'pointer',
                        background: isEnabled ? 'var(--bg-0)' : 'var(--bg-1)',
                        borderBottom: i < subKeys.length - 1 ? '1px solid var(--bd)' : 'none',
                      }}>
                        <input type="checkbox" checked={isEnabled}
                          onChange={() => toggleFeature(ck, false)}
                          style={{ width: 13, height: 13, accentColor: 'var(--ac)', flexShrink: 0 }} />
                        <div style={{ flex: 1 }}>
                          <div style={{ font: '500 12px/1 var(--font-sans)', color: 'var(--fg-0)' }}>{cf.name}</div>
                          <div style={{ font: '400 10.5px/1 var(--font-mono)', color: 'var(--fg-3)', marginTop: 3 }}>{cf.key}</div>
                        </div>
                        {isEnabled && <span style={{ font: '500 10px/1 var(--font-sans)', color: 'var(--ac)' }}>✓ Enabled</span>}
                      </label>
                    )
                  })}
                </div>
              )
            })}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4, borderTop: '1px solid var(--bd)' }}>
              <span style={{ font: '400 12px/1 var(--font-sans)', color: 'var(--fg-3)' }}>
                {selectedFeatureIds.size} of {features.length} features enabled
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button kind="ghost" onClick={() => setPermRole(null)}>Cancel</Button>
                <Button kind="primary" onClick={() => permMutation.mutate()} disabled={permMutation.isPending}>
                  {permMutation.isPending ? 'Saving…' : 'Save Permissions'}
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
