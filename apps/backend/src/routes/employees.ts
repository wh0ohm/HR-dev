import { Elysia, t } from 'elysia'
import { authMiddleware, assertRole } from '@/middleware/auth'
import { db } from '@/db'
import { users, offboardings } from '@/db/schema'
import { eq, and, or, ilike, inArray } from 'drizzle-orm'
import { writeAuditLog } from '@/lib/audit'
import { notify } from '@/lib/notify'

export const employeeRoutes = new Elysia({ prefix: '/employees' })
  .use(authMiddleware)

  // GET /employees — list with search + filters
  .get('/', async ({ authUser, query }) => {
    assertRole(authUser, 'hr', 'admin', 'manager')

    const q = query as { search?: string; departmentId?: string; roleName?: string; status?: string }

    const rows = await db.query.users.findMany({
      where: and(
        q.search
          ? or(ilike(users.name, `%${q.search}%`), ilike(users.email, `%${q.search}%`))
          : undefined,
        q.departmentId ? eq(users.departmentId, q.departmentId) : undefined,
        q.status === 'active' ? eq(users.isActive, true)
          : q.status === 'inactive' ? eq(users.isActive, false)
          : undefined,
      ),
      with: { department: true, reportTo: true, role: true },
      orderBy: (u, { asc }) => [asc(u.name)],
    })

    const byRole = q.roleName ? rows.filter(u => u.role.name === q.roleName) : rows

    // Fetch offboardings for all returned users
    const userIds = byRole.map(u => u.id)
    const obs = userIds.length > 0
      ? await db.query.offboardings.findMany({
          where: and(
            inArray(offboardings.userId, userIds),
            inArray(offboardings.status, ['approved', 'completed']),
          ),
        })
      : []

    const offboardingMap = new Map(obs.map(o => [o.userId, o]))

    // Exclude employees whose offboarding is completed (they are fully offboarded)
    const filtered = byRole.filter(u => offboardingMap.get(u.id)?.status !== 'completed')

    return filtered.map(u => {
      const ob = offboardingMap.get(u.id)
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        roleId: u.roleId,
        roleName: u.role.name,
        position: u.position,
        phone: u.phone,
        departmentId: u.departmentId,
        reportToId: u.reportToId,
        startDate: u.startDate,
        isActive: u.isActive,
        isLocked: u.isLocked,
        createdAt: u.createdAt,
        department: u.department,
        reportTo: u.reportTo
          ? { id: u.reportTo.id, name: u.reportTo.name, email: u.reportTo.email }
          : null,
        lastWorkingDate: ob?.status === 'approved' ? ob.lastWorkingDate : null,
      }
    })
  })

  // GET /employees/:id — detail
  .get('/:id', async ({ authUser, params, set }) => {
    if (authUser.id !== params.id) {
      assertRole(authUser, 'hr', 'admin', 'manager')
    }

    const row = await db.query.users.findFirst({
      where: eq(users.id, params.id),
      with: { department: true, reportTo: true, role: true },
    })

    if (!row) { set.status = 404; return { error: 'Employee not found' } }

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      roleId: row.roleId,
      roleName: row.role.name,
      position: row.position,
      phone: row.phone,
      departmentId: row.departmentId,
      reportToId: row.reportToId,
      startDate: row.startDate,
      isActive: row.isActive,
      isLocked: row.isLocked,
      avatarUrl: row.avatarUrl,
      createdAt: row.createdAt,
      department: row.department,
      reportTo: row.reportTo
        ? { id: row.reportTo.id, name: row.reportTo.name, email: row.reportTo.email }
        : null,
    }
  })

  // PATCH /employees/:id — edit personal info
  .patch('/:id', async ({ authUser, params, body, set }) => {
    assertRole(authUser, 'hr', 'admin')

    const existing = await db.query.users.findFirst({ where: eq(users.id, params.id) })
    if (!existing) { set.status = 404; return { error: 'Not found' } }

    const before = { name: existing.name, position: existing.position, phone: existing.phone }

    const [updated] = await db.update(users)
      .set({
        name: body.name ?? existing.name,
        position: body.position !== undefined ? body.position : existing.position,
        phone: body.phone !== undefined ? body.phone : existing.phone,
        updatedAt: new Date(),
      })
      .where(eq(users.id, params.id))
      .returning()

    await writeAuditLog({
      userId: authUser.id,
      action: 'employee_updated',
      entityType: 'user',
      entityId: params.id,
      before,
      after: { name: updated!.name, position: updated!.position, phone: updated!.phone },
    })

    return updated
  }, {
    body: t.Object({
      name: t.Optional(t.String({ minLength: 1 })),
      position: t.Optional(t.Nullable(t.String())),
      phone: t.Optional(t.Nullable(t.String())),
    }),
  })

  // POST /employees/:id/transfer — department + report-to change
  .post('/:id/transfer', async ({ authUser, params, body, set }) => {
    assertRole(authUser, 'hr', 'admin')

    const existing = await db.query.users.findFirst({ where: eq(users.id, params.id) })
    if (!existing) { set.status = 404; return { error: 'Not found' } }

    const [updated] = await db.update(users)
      .set({ departmentId: body.departmentId, reportToId: body.reportToId, updatedAt: new Date() })
      .where(eq(users.id, params.id))
      .returning()

    await writeAuditLog({
      userId: authUser.id,
      action: 'employee_transferred',
      entityType: 'user',
      entityId: params.id,
      before: { departmentId: existing.departmentId, reportToId: existing.reportToId },
      after: { departmentId: body.departmentId, reportToId: body.reportToId },
    })

    await notify({
      userId: params.id,
      type: 'general',
      title: 'Department Transfer',
      message: 'You have been transferred to a new department.',
    })

    return updated
  }, {
    body: t.Object({
      departmentId: t.String(),
      reportToId: t.String(),
    }),
  })

  // PATCH /employees/:id/report-to — change manager
  .patch('/:id/report-to', async ({ authUser, params, body, set }) => {
    assertRole(authUser, 'hr', 'admin')

    const existing = await db.query.users.findFirst({ where: eq(users.id, params.id) })
    if (!existing) { set.status = 404; return { error: 'Not found' } }

    const [updated] = await db.update(users)
      .set({ reportToId: body.reportToId, updatedAt: new Date() })
      .where(eq(users.id, params.id))
      .returning()

    await writeAuditLog({
      userId: authUser.id,
      action: 'employee_report_to_changed',
      entityType: 'user',
      entityId: params.id,
      before: { reportToId: existing.reportToId },
      after: { reportToId: body.reportToId },
    })

    return updated
  }, {
    body: t.Object({ reportToId: t.String() }),
  })

  // PATCH /employees/:id/role — change role by roleId
  .patch('/:id/role', async ({ authUser, params, body, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const existing = await db.query.users.findFirst({ where: eq(users.id, params.id) })
    if (!existing) { set.status = 404; return { error: 'Not found' } }

    const [updated] = await db.update(users)
      .set({ roleId: body.roleId, updatedAt: new Date() })
      .where(eq(users.id, params.id))
      .returning()

    await writeAuditLog({
      userId: authUser.id,
      action: 'employee_role_changed',
      entityType: 'user',
      entityId: params.id,
      before: { roleId: existing.roleId },
      after: { roleId: body.roleId },
    })

    return updated
  }, {
    body: t.Object({ roleId: t.String() }),
  })
