import { Elysia, t } from 'elysia'
import { authMiddleware, assertRole } from '@/middleware/auth'
import { db } from '@/db'
import {
  users, roles, departments, coreKpiTemplates, serviceOwners,
  kpiSubmissions, kpiCycles, auditLogs,
} from '@/db/schema'
import { eq, and, desc, gte, lte, inArray } from 'drizzle-orm'
import { writeAuditLog } from '@/lib/audit'
import { notify } from '@/lib/notify'

export const adminRoutes = new Elysia({ prefix: '/admin' })
  .use(authMiddleware)

  // ─── User Management ──────────────────────────────────────────────────────────

  // POST /admin/users — create user manually
  .post('/users', async ({ authUser, body, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const existing = await db.query.users.findFirst({ where: eq(users.email, body.email) })
    if (existing) { set.status = 409; return { error: 'Email already exists' } }

    const [created] = await db.insert(users).values({
      name: body.name,
      email: body.email,
      roleId: body.roleId,
      departmentId: body.departmentId ?? null,
      reportToId: body.reportToId ?? null,
      position: body.position ?? null,
      phone: body.phone ?? null,
      startDate: body.startDate ?? null,
      isActive: true,
      isLocked: false,
      failedAttempts: 0,
    }).returning()

    await writeAuditLog({ userId: authUser.id, action: 'employee_created', entityType: 'user', entityId: created!.id })
    set.status = 201
    return created
  }, {
    body: t.Object({
      name: t.String({ minLength: 1 }),
      email: t.String({ format: 'email' }),
      roleId: t.String(),
      departmentId: t.Optional(t.Nullable(t.String())),
      reportToId: t.Optional(t.Nullable(t.String())),
      position: t.Optional(t.Nullable(t.String())),
      phone: t.Optional(t.Nullable(t.String())),
      startDate: t.Optional(t.Nullable(t.String())),
    }),
  })

  // PATCH /admin/users/:id/deactivate
  .patch('/users/:id/deactivate', async ({ authUser, params, set }) => {
    assertRole(authUser, 'admin', 'hr')
    const existing = await db.query.users.findFirst({ where: eq(users.id, params.id) })
    if (!existing) { set.status = 404; return { error: 'Not found' } }
    const [updated] = await db.update(users).set({ isActive: false, updatedAt: new Date() }).where(eq(users.id, params.id)).returning()
    await writeAuditLog({ userId: authUser.id, action: 'employee_deactivated', entityType: 'user', entityId: params.id })
    await notify({ userId: params.id, type: 'general', title: 'Account Deactivated', message: 'Your account has been deactivated by an administrator.' })
    return updated
  })

  // PATCH /admin/users/:id/reactivate
  .patch('/users/:id/reactivate', async ({ authUser, params, set }) => {
    assertRole(authUser, 'admin', 'hr')
    const existing = await db.query.users.findFirst({ where: eq(users.id, params.id) })
    if (!existing) { set.status = 404; return { error: 'Not found' } }
    const [updated] = await db.update(users).set({ isActive: true, isLocked: false, failedAttempts: 0, updatedAt: new Date() }).where(eq(users.id, params.id)).returning()
    await writeAuditLog({ userId: authUser.id, action: 'employee_reactivated', entityType: 'user', entityId: params.id })
    return updated
  })

  // ─── Core KPI ─────────────────────────────────────────────────────────────────

  // GET /admin/core-kpi
  .get('/core-kpi', async ({ authUser }) => {
    assertRole(authUser, 'admin', 'hr')
    return db.query.coreKpiTemplates.findMany({ orderBy: (t, { asc }) => [asc(t.order)] })
  })

  // PATCH /admin/core-kpi/:id
  .patch('/core-kpi/:id', async ({ authUser, params, body, set }) => {
    assertRole(authUser, 'admin', 'hr')
    const existing = await db.query.coreKpiTemplates.findFirst({ where: eq(coreKpiTemplates.id, params.id) })
    if (!existing) { set.status = 404; return { error: 'Not found' } }
    const [updated] = await db.update(coreKpiTemplates)
      .set({
        taskName: body.taskName ?? existing.taskName,
        description: body.description !== undefined ? body.description : existing.description,
        updatedBy: authUser.id,
        updatedAt: new Date(),
      })
      .where(eq(coreKpiTemplates.id, params.id))
      .returning()
    await writeAuditLog({ userId: authUser.id, action: 'core_kpi_updated', entityType: 'core_kpi_template', entityId: params.id })
    return updated
  }, {
    body: t.Object({
      taskName: t.Optional(t.String({ minLength: 1, maxLength: 500 })),
      description: t.Optional(t.Nullable(t.String())),
    }),
  })

  // ─── Service Owners ───────────────────────────────────────────────────────────

  // GET /admin/service-owners
  .get('/service-owners', async ({ authUser }) => {
    assertRole(authUser, 'admin', 'hr')
    return db.query.serviceOwners.findMany({
      with: { owner: true },
      orderBy: (s, { asc }) => [asc(s.service)],
    })
  })

  // POST /admin/service-owners — add a new service entry
  .post('/service-owners', async ({ authUser, body, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const existing = await db.query.serviceOwners.findFirst({ where: eq(serviceOwners.service, body.service) })
    if (existing) { set.status = 409; return { error: 'Service already exists' } }

    const [created] = await db.insert(serviceOwners)
      .values({ service: body.service, ownerId: body.ownerId, icon: body.icon ?? null, updatedBy: authUser.id })
      .returning()

    await writeAuditLog({ userId: authUser.id, action: 'service_owner_updated', entityType: 'service_owner' })
    set.status = 201
    return created
  }, {
    body: t.Object({
      service: t.String({ minLength: 1, maxLength: 100 }),
      ownerId: t.String(),
      icon: t.Optional(t.Nullable(t.String())),
    }),
  })

  // PATCH /admin/service-owners/:service — update owner of an existing service
  .patch('/service-owners/:service', async ({ authUser, params, body, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const existing = await db.query.serviceOwners.findFirst({ where: eq(serviceOwners.service, params.service) })
    if (!existing) { set.status = 404; return { error: 'Service not found' } }

    const [updated] = await db.update(serviceOwners)
      .set({ ownerId: body.ownerId, icon: body.icon ?? existing.icon, updatedBy: authUser.id, updatedAt: new Date() })
      .where(eq(serviceOwners.service, params.service))
      .returning()

    await writeAuditLog({ userId: authUser.id, action: 'service_owner_updated', entityType: 'service_owner' })
    return updated
  }, {
    body: t.Object({
      ownerId: t.String(),
      icon: t.Optional(t.Nullable(t.String())),
    }),
  })

  // DELETE /admin/service-owners/:service — remove a non-system service
  .delete('/service-owners/:service', async ({ authUser, params, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const existing = await db.query.serviceOwners.findFirst({ where: eq(serviceOwners.service, params.service) })
    if (!existing) { set.status = 404; return { error: 'Service not found' } }

    await db.delete(serviceOwners).where(eq(serviceOwners.service, params.service))
    return { success: true }
  })

  // ─── CSV Export ───────────────────────────────────────────────────────────────

  // GET /admin/export
  .get('/export', async ({ authUser, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const cycle = await db.query.kpiCycles.findFirst({ where: eq(kpiCycles.isActive, true) })
    if (!cycle) {
      set.status = 404
      return { error: 'No active cycle' }
    }

    const subs = await db.query.kpiSubmissions.findMany({
      where: eq(kpiSubmissions.cycleId, cycle.id),
      with: {
        user: { with: { department: true } },
        tasks: true,
      },
    })

    const headers = [
      'Employee Name', 'Email', 'Department', 'Position',
      'Status', 'Final Grade',
      'Main Tasks', 'Secondary Tasks',
      'Submitted Date', 'Approved Date',
    ]

    const rows = subs.map(s => [
      s.user?.name ?? '',
      s.user?.email ?? '',
      s.user?.department?.name ?? '',
      s.user?.position ?? '',
      s.status,
      s.finalGrade ?? '',
      s.tasks.filter(t => t.kpiType === 'main').length,
      s.tasks.filter(t => t.kpiType === 'secondary').length,
      s.submittedAt ? new Date(s.submittedAt).toLocaleDateString('en-GB') : '',
      s.approvedAt  ? new Date(s.approvedAt).toLocaleDateString('en-GB')  : '',
    ])

    const escape = (v: unknown) => {
      const s = String(v)
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s
    }

    const csv = [headers, ...rows]
      .map(row => row.map(escape).join(','))
      .join('\r\n')

    const filename = `kpi-report-${cycle.name.replace(/\s+/g, '-')}.csv`

    set.headers['Content-Type'] = 'text/csv; charset=utf-8'
    set.headers['Content-Disposition'] = `attachment; filename="${filename}"`

    return csv
  })

  // ─── Reports ──────────────────────────────────────────────────────────────────

  // GET /admin/reports?cycleId=&year=
  .get('/reports', async ({ authUser, query }) => {
    assertRole(authUser, 'admin', 'hr')

    const q = query as { cycleId?: string; year?: string }

    let cycles: typeof kpiCycles.$inferSelect[] = []
    if (q.year) {
      const allCycles = await db.query.kpiCycles.findMany()
      cycles = allCycles.filter(c => c.startDate.startsWith(q.year!))
    } else if (q.cycleId) {
      const cycle = await db.query.kpiCycles.findFirst({ where: eq(kpiCycles.id, q.cycleId) })
      if (cycle) cycles = [cycle]
    } else {
      const cycle = await db.query.kpiCycles.findFirst({ where: eq(kpiCycles.isActive, true) })
      if (cycle) cycles = [cycle]
    }

    if (cycles.length === 0) return { cycles: [], total: 0, statusCounts: {}, gradeCounts: {}, departments: [] }

    const cycleIds = cycles.map(c => c.id)
    const submissions = await db.query.kpiSubmissions.findMany({
      where: inArray(kpiSubmissions.cycleId, cycleIds),
      with: { user: { with: { department: true } } },
    })

    const statusCounts: Record<string, number> = { draft: 0, submitted: 0, approved: 0, disapproved: 0, graded: 0 }
    const gradeCounts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 }
    const deptMap = new Map<string, { name: string; total: number; graded: number }>()

    for (const sub of submissions) {
      statusCounts[sub.status] = (statusCounts[sub.status] ?? 0) + 1
      if (sub.finalGrade) gradeCounts[sub.finalGrade] = (gradeCounts[sub.finalGrade] ?? 0) + 1
      const deptName = sub.user?.department?.name ?? 'Unassigned'
      if (!deptMap.has(deptName)) deptMap.set(deptName, { name: deptName, total: 0, graded: 0 })
      const dept = deptMap.get(deptName)!
      dept.total++
      if (sub.status === 'graded') dept.graded++
    }

    return {
      cycles,
      cycle: cycles[0] ?? null,
      total: submissions.length,
      statusCounts,
      gradeCounts,
      departments: [...deptMap.values()].sort((a, b) => b.total - a.total),
    }
  })

  // GET /admin/analytics?cycleId=&year=
  .get('/analytics', async ({ authUser, query }) => {
    assertRole(authUser, 'admin', 'hr')

    const q = query as { cycleId?: string; year?: string }
    const GRADE_VAL: Record<string, number> = { A: 4, B: 3, C: 2, D: 1, F: 0 }

    let activeCycles: typeof kpiCycles.$inferSelect[] = []
    if (q.year) {
      const allCycles = await db.query.kpiCycles.findMany()
      activeCycles = allCycles.filter(c => c.startDate.startsWith(q.year!))
    } else if (q.cycleId) {
      const cycle = await db.query.kpiCycles.findFirst({ where: eq(kpiCycles.id, q.cycleId) })
      if (cycle) activeCycles = [cycle]
    } else {
      const cycle = await db.query.kpiCycles.findFirst({ where: eq(kpiCycles.isActive, true) })
      if (cycle) activeCycles = [cycle]
    }

    if (activeCycles.length === 0) return { cycle: null, cycles: [], departmentScores: [], submissions: [], gradeDistribution: [], topPerformers: [], scoreDistribution: [] }

    const cycleIds = activeCycles.map(c => c.id)
    const subs = await db.query.kpiSubmissions.findMany({
      where: inArray(kpiSubmissions.cycleId, cycleIds),
      with: { user: { with: { department: true } } },
    })

    // Department performance
    const deptAccum = new Map<string, { sum: number; count: number }>()
    for (const s of subs) {
      if (!s.finalGrade) continue
      const dept = s.user?.department?.name ?? 'Unassigned'
      if (!deptAccum.has(dept)) deptAccum.set(dept, { sum: 0, count: 0 })
      const d = deptAccum.get(dept)!
      d.sum += GRADE_VAL[s.finalGrade] ?? 0
      d.count++
    }
    const departmentScores = [...deptAccum.entries()]
      .map(([name, { sum, count }]) => ({ name, avg: Math.round((sum / count) * 100) / 100, count }))
      .sort((a, b) => b.avg - a.avg)

    // Individual vs target (expected vs actual)
    const submissions = subs
      .filter(s => s.finalGrade)
      .map(s => ({
        name: s.user?.name ?? '',
        dept: s.user?.department?.name ?? 'Unassigned',
        expectedGrade: s.finalGrade ?? null,
        actualGrade: s.finalGrade ?? null,
      }))

    // Grade distribution
    const gradeOrder = ['A', 'B', 'C', 'D', 'F']
    const gradeCounts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 }
    for (const s of subs) {
      if (s.finalGrade) gradeCounts[s.finalGrade] = (gradeCounts[s.finalGrade] ?? 0) + 1
    }
    const gradeDistribution = gradeOrder.map(g => ({ grade: g, count: gradeCounts[g] ?? 0 }))

    // Score distribution (for HR threshold adjustment)
    const scoreDistribution = subs
      .filter(s => s.finalScore != null)
      .map(s => ({ score: s.finalScore! / 100 }))

    // Top performers — for whole-year view, average across cycles per employee
    const employeeScores = new Map<string, { name: string; dept: string; totalScore: number; count: number; bestGrade: string }>()
    for (const s of subs) {
      if (!s.finalGrade || s.finalScore == null) continue
      const key = s.userId
      if (!employeeScores.has(key)) {
        employeeScores.set(key, {
          name: s.user?.name ?? '',
          dept: s.user?.department?.name ?? 'Unassigned',
          totalScore: 0,
          count: 0,
          bestGrade: s.finalGrade,
        })
      }
      const e = employeeScores.get(key)!
      e.totalScore += s.finalScore
      e.count++
      if ((GRADE_VAL[s.finalGrade] ?? 0) > (GRADE_VAL[e.bestGrade] ?? 0)) e.bestGrade = s.finalGrade
    }

    const topPerformers = [...employeeScores.values()]
      .map(e => ({ name: e.name, dept: e.dept, grade: e.bestGrade, score: Math.round(e.totalScore / e.count) / 100 }))
      .sort((a, b) => (GRADE_VAL[b.grade] ?? 0) - (GRADE_VAL[a.grade] ?? 0))
      .slice(0, 10)

    return {
      cycle: activeCycles[0] ?? null,
      cycles: activeCycles,
      departmentScores,
      submissions,
      gradeDistribution,
      topPerformers,
      scoreDistribution,
    }
  })

  // ─── Audit Logs ───────────────────────────────────────────────────────────────

  // GET /admin/audit-logs
  .get('/audit-logs', async ({ authUser, query }) => {
    assertRole(authUser, 'admin')

    const q = query as { userId?: string; action?: string; from?: string; to?: string; limit?: string; offset?: string }
    const limit = Math.min(Number(q.limit ?? 100), 500)
    const offset = Number(q.offset ?? 0)

    const conditions = []
    if (q.userId) conditions.push(eq(auditLogs.userId, q.userId))
    if (q.action) conditions.push(eq(auditLogs.action, q.action as typeof auditLogs.action._.data))
    if (q.from) conditions.push(gte(auditLogs.createdAt, new Date(q.from)))
    if (q.to) conditions.push(lte(auditLogs.createdAt, new Date(q.to)))

    const rows = await db.query.auditLogs.findMany({
      where: conditions.length > 0 ? and(...conditions) : undefined,
      orderBy: [desc(auditLogs.createdAt)],
      limit,
      offset,
    })

    const userIds = [...new Set(rows.map(r => r.userId).filter(Boolean) as string[])]
    const userMap = new Map<string, { name: string; email: string }>()
    if (userIds.length > 0) {
      const userRows = await db.query.users.findMany({
        where: (u, { inArray }) => inArray(u.id, userIds),
        columns: { id: true, name: true, email: true },
      })
      userRows.forEach(u => userMap.set(u.id, { name: u.name, email: u.email }))
    }

    return rows.map(r => ({
      ...r,
      user: r.userId ? userMap.get(r.userId) ?? null : null,
    }))
  })
