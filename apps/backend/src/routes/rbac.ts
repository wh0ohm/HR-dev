import { Elysia, t } from 'elysia'
import { authMiddleware, assertRole } from '@/middleware/auth'
import { db } from '@/db'
import { roles, features, rolePermissions } from '@/db/schema'
import { eq, asc } from 'drizzle-orm'
import { writeAuditLog } from '@/lib/audit'

export const rbacRoutes = new Elysia({ prefix: '/rbac' })
  .use(authMiddleware)

  // ─── Roles ────────────────────────────────────────────────────────────────────

  // GET /rbac/roles
  .get('/roles', async ({ authUser }) => {
    assertRole(authUser, 'admin', 'hr')
    return db.query.roles.findMany({
      with: { permissions: { with: { feature: true } } },
      orderBy: [asc(roles.name)],
    })
  })

  // POST /rbac/roles — create a custom (non-system) role
  .post('/roles', async ({ authUser, body, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const existing = await db.query.roles.findFirst({ where: eq(roles.name, body.name) })
    if (existing) { set.status = 409; return { error: 'Role name already exists' } }

    const [created] = await db.insert(roles).values({
      name: body.name,
      description: body.description ?? null,
      isSystem: false,
      createdBy: authUser.id,
    }).returning()

    await writeAuditLog({
      userId: authUser.id,
      action: 'role_created',
      entityType: 'role',
      entityId: created!.id,
      after: { name: body.name },
    })

    set.status = 201
    return created
  }, {
    body: t.Object({
      name: t.String({ minLength: 1, maxLength: 255 }),
      description: t.Optional(t.Nullable(t.String())),
    }),
  })

  // PATCH /rbac/roles/:id — update name/description (not system roles)
  .patch('/roles/:id', async ({ authUser, params, body, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const role = await db.query.roles.findFirst({ where: eq(roles.id, params.id) })
    if (!role) { set.status = 404; return { error: 'Role not found' } }
    if (role.isSystem) { set.status = 403; return { error: 'System roles cannot be modified' } }

    if (body.name) {
      const nameConflict = await db.query.roles.findFirst({ where: eq(roles.name, body.name) })
      if (nameConflict && nameConflict.id !== params.id) { set.status = 409; return { error: 'Role name already exists' } }
    }

    const [updated] = await db.update(roles)
      .set({
        ...(body.name !== undefined && { name: body.name }),
        ...(body.description !== undefined && { description: body.description }),
      })
      .where(eq(roles.id, params.id))
      .returning()

    await writeAuditLog({
      userId: authUser.id,
      action: 'role_updated',
      entityType: 'role',
      entityId: params.id,
      after: body,
    })

    return updated
  }, {
    body: t.Object({
      name: t.Optional(t.String({ minLength: 1, maxLength: 255 })),
      description: t.Optional(t.Nullable(t.String())),
    }),
  })

  // DELETE /rbac/roles/:id — only non-system roles
  .delete('/roles/:id', async ({ authUser, params, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const role = await db.query.roles.findFirst({ where: eq(roles.id, params.id) })
    if (!role) { set.status = 404; return { error: 'Role not found' } }
    if (role.isSystem) { set.status = 403; return { error: 'System roles cannot be deleted' } }

    await db.delete(roles).where(eq(roles.id, params.id))

    await writeAuditLog({
      userId: authUser.id,
      action: 'role_deleted',
      entityType: 'role',
      entityId: params.id,
      before: { name: role.name },
    })

    return { success: true }
  })

  // ─── Features ─────────────────────────────────────────────────────────────────

  // GET /rbac/features — read-only catalog
  .get('/features', async ({ authUser }) => {
    assertRole(authUser, 'admin', 'hr')
    return db.query.features.findMany({ orderBy: [asc(features.group), asc(features.name)] })
  })

  // ─── Role Permissions ─────────────────────────────────────────────────────────

  // GET /rbac/roles/:id/permissions
  .get('/roles/:id/permissions', async ({ authUser, params, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const role = await db.query.roles.findFirst({
      where: eq(roles.id, params.id),
      with: { permissions: { with: { feature: true } } },
    })
    if (!role) { set.status = 404; return { error: 'Role not found' } }

    return {
      roleId: role.id,
      roleName: role.name,
      isSystem: role.isSystem,
      features: role.permissions.map(p => p.feature),
    }
  })

  // PUT /rbac/roles/:id/permissions — replace the full permission set for a role
  .put('/roles/:id/permissions', async ({ authUser, params, body, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const role = await db.query.roles.findFirst({ where: eq(roles.id, params.id) })
    if (!role) { set.status = 404; return { error: 'Role not found' } }

    // Validate all featureIds exist
    const allFeatures = await db.query.features.findMany()
    const validIds = new Set(allFeatures.map(f => f.id))
    const invalid = body.featureIds.filter(id => !validIds.has(id))
    if (invalid.length > 0) { set.status = 400; return { error: 'Invalid feature IDs', invalid } }

    // Replace permissions atomically
    await db.delete(rolePermissions).where(eq(rolePermissions.roleId, params.id))

    if (body.featureIds.length > 0) {
      await db.insert(rolePermissions).values(
        body.featureIds.map(featureId => ({ roleId: params.id, featureId }))
      )
    }

    await writeAuditLog({
      userId: authUser.id,
      action: 'role_permissions_updated',
      entityType: 'role',
      entityId: params.id,
      after: { featureIds: body.featureIds },
    })

    return { success: true, roleId: params.id, featureCount: body.featureIds.length }
  }, {
    body: t.Object({
      featureIds: t.Array(t.String()),
    }),
  })
