import { Elysia, t } from 'elysia'
import { authMiddleware, assertRole } from '@/middleware/auth'
import { db } from '@/db'
import {
  kpiCycles, kpiSubmissions, kpiTasks, coreKpiTemplates, users, roles,
} from '@/db/schema'
import { eq, and, inArray, desc, asc } from 'drizzle-orm'
import { writeAuditLog } from '@/lib/audit'
import { notify } from '@/lib/notify'

// ─── Types ────────────────────────────────────────────────────────────────────

const GradeEnum = t.Union([t.Literal('A'), t.Literal('B'), t.Literal('C'), t.Literal('D'), t.Literal('F')])

const TaskInput = t.Object({
  id: t.Optional(t.String()),
  taskName: t.String({ minLength: 1, maxLength: 500 }),
  description: t.Optional(t.Nullable(t.String())),
  expectedGrade: t.Optional(t.Nullable(GradeEnum)),
  order: t.Number(),
  weight: t.Optional(t.Number({ minimum: 0, maximum: 100 })),
})

// Helper: get IDs of all users with a given role name
async function getUsersByRoleName(roleName: string) {
  const role = await db.query.roles.findFirst({ where: eq(roles.name, roleName) })
  if (!role) return []
  return db.query.users.findMany({
    where: and(eq(users.roleId, role.id), eq(users.isActive, true)),
  })
}

export const kpiRoutes = new Elysia({ prefix: '/kpi' })
  .use(authMiddleware)

  // ─── GET /kpi/cycles ──────────────────────────────────────────────────────
  .get('/cycles', async () => {
    return db.query.kpiCycles.findMany({
      orderBy: [desc(kpiCycles.startDate)],
    })
  })

  // ─── POST /kpi/cycles (Admin/HR) ─────────────────────────────────────────
  .post('/cycles', async ({ authUser, body, set }) => {
    assertRole(authUser, 'admin', 'hr')

    const cycle = await db.insert(kpiCycles).values({
      name: body.name,
      startDate: body.startDate,
      endDate: body.endDate,
      isActive: body.isActive ?? false,
      half: body.half ?? null,
      createdBy: authUser.id,
    }).returning()

    await writeAuditLog({ userId: authUser.id, action: 'kpi_cycle_created', entityType: 'kpi_cycle', entityId: cycle[0]?.id })
    set.status = 201
    return cycle[0]
  }, {
    body: t.Object({
      name: t.String({ minLength: 1 }),
      startDate: t.String(),
      endDate: t.String(),
      isActive: t.Optional(t.Boolean()),
      half: t.Optional(t.Nullable(t.String())),
    }),
  })

  // ─── PATCH /kpi/cycles/:id (Admin/HR) ────────────────────────────────────
  .patch('/cycles/:id', async ({ authUser, params, body }) => {
    assertRole(authUser, 'admin', 'hr')

    const [updated] = await db.update(kpiCycles)
      .set({
        ...(body.name !== undefined && { name: body.name }),
        ...(body.startDate !== undefined && { startDate: body.startDate }),
        ...(body.endDate !== undefined && { endDate: body.endDate }),
        ...(body.isActive !== undefined && { isActive: body.isActive }),
        ...(body.half !== undefined && { half: body.half }),
        updatedAt: new Date(),
      })
      .where(eq(kpiCycles.id, params.id))
      .returning()

    if (!updated) return new Response('Not found', { status: 404 })

    await writeAuditLog({ userId: authUser.id, action: 'kpi_cycle_updated', entityType: 'kpi_cycle', entityId: params.id })
    return updated
  }, {
    body: t.Object({
      name: t.Optional(t.String()),
      startDate: t.Optional(t.String()),
      endDate: t.Optional(t.String()),
      isActive: t.Optional(t.Boolean()),
      half: t.Optional(t.Nullable(t.String())),
    }),
  })

  // ─── GET /kpi/submissions (current cycle, my submission) ─────────────────
  .get('/submissions', async ({ authUser }) => {
    const activeCycle = await db.query.kpiCycles.findFirst({
      where: eq(kpiCycles.isActive, true),
    })
    if (!activeCycle) return { cycle: null, submission: null }

    const submission = await db.query.kpiSubmissions.findFirst({
      where: and(
        eq(kpiSubmissions.userId, authUser.id),
        eq(kpiSubmissions.cycleId, activeCycle.id),
      ),
      with: { tasks: { orderBy: [asc(kpiTasks.kpiType), asc(kpiTasks.order)] } },
    })

    if (!submission) {
      const coreTemplates = await db.query.coreKpiTemplates.findMany({
        where: eq(coreKpiTemplates.isActive, true),
        orderBy: [asc(coreKpiTemplates.order)],
      })
      return { cycle: activeCycle, submission: null, coreTemplates }
    }

    const isHrLike = ['hr', 'admin'].includes(authUser.roleName)
    if (!isHrLike) {
      const { finalScore: _dropped, ...rest } = submission
      return { cycle: activeCycle, submission: rest }
    }

    return { cycle: activeCycle, submission }
  })

  // ─── GET /kpi/submissions/team ───────────────────────────────────────────
  .get('/submissions/team', async ({ authUser, query }) => {
    const activeCycle = await db.query.kpiCycles.findFirst({
      where: eq(kpiCycles.isActive, true),
    })
    if (!activeCycle) return []

    const isAdminLike = ['hr', 'admin'].includes(authUser.roleName)

    let teamUserIds: string[] = []
    if (!isAdminLike) {
      const directReports = await db.query.users.findMany({
        where: and(eq(users.reportToId, authUser.id), eq(users.isActive, true)),
      })
      teamUserIds = directReports.map(u => u.id)
      if (teamUserIds.length === 0) return []
    }

    const cycleId = (query as { cycleId?: string }).cycleId ?? activeCycle.id

    const subs = await db.query.kpiSubmissions.findMany({
      where: and(
        eq(kpiSubmissions.cycleId, cycleId),
        teamUserIds.length > 0 ? inArray(kpiSubmissions.userId, teamUserIds) : undefined,
      ),
      with: {
        user: { with: { department: true } },
        tasks: { orderBy: [asc(kpiTasks.kpiType), asc(kpiTasks.order)] },
        cycle: true,
      },
      orderBy: [asc(kpiSubmissions.userId)],
    })

    return subs
  })

  // ─── POST /kpi/submissions (save draft or init) ───────────────────────────
  .post('/submissions', async ({ authUser, body, set }) => {
    const activeCycle = await db.query.kpiCycles.findFirst({
      where: eq(kpiCycles.isActive, true),
    })
    if (!activeCycle) {
      set.status = 422
      return { error: 'No active KPI cycle' }
    }

    const now = new Date()
    const deadline = new Date(activeCycle.endDate)
    if (now > deadline) {
      set.status = 422
      return { error: 'Deadline has passed' }
    }

    const existing = await db.query.kpiSubmissions.findFirst({
      where: and(
        eq(kpiSubmissions.userId, authUser.id),
        eq(kpiSubmissions.cycleId, activeCycle.id),
      ),
    })

    if (existing && existing.status !== 'draft' && existing.status !== 'disapproved') {
      set.status = 422
      return { error: 'Submission already finalized' }
    }

    let submissionId: string

    if (existing) {
      submissionId = existing.id
      await db.update(kpiSubmissions)
        .set({ updatedAt: new Date() })
        .where(eq(kpiSubmissions.id, submissionId))
    } else {
      const [created] = await db.insert(kpiSubmissions).values({
        userId: authUser.id,
        cycleId: activeCycle.id,
        status: 'draft',
      }).returning()
      submissionId = created!.id
    }

    // Delete old main + secondary tasks (core tasks are separate)
    await db.delete(kpiTasks).where(
      and(
        eq(kpiTasks.submissionId, submissionId),
        inArray(kpiTasks.kpiType, ['main', 'secondary']),
      ),
    )

    // Build task list to insert
    const tasksToInsert: Array<{
      taskName: string
      description?: string | null
      expectedGrade?: 'A' | 'B' | 'C' | 'D' | 'F' | null
      submissionId: string
      kpiType: 'main' | 'secondary' | 'core'
      order: number
      weight?: number
      coreTemplateId?: string
    }> = [
      ...body.mainTasks.slice(0, 10).map((t, i) => ({ ...t, submissionId, kpiType: 'main' as const, order: i })),
      ...body.secondaryTasks.slice(0, 5).map((t, i) => ({ ...t, submissionId, kpiType: 'secondary' as const, order: i })),
    ]

    const existingCore = await db.query.kpiTasks.findMany({
      where: and(eq(kpiTasks.submissionId, submissionId), eq(kpiTasks.kpiType, 'core')),
    })

    if (existingCore.length === 0) {
      const coreTemplates = await db.query.coreKpiTemplates.findMany({
        where: eq(coreKpiTemplates.isActive, true),
        orderBy: [asc(coreKpiTemplates.order)],
      })
      const incomingGrades = body.coreTasks ?? []
      for (let i = 0; i < coreTemplates.length; i++) {
        const tmpl = coreTemplates[i]!
        const incoming = incomingGrades.find(c => c.order === tmpl.order) ?? incomingGrades[i]
        tasksToInsert.push({
          taskName: tmpl.taskName,
          description: tmpl.description ?? null,
          expectedGrade: incoming?.expectedGrade ?? null,
          submissionId,
          kpiType: 'core' as const,
          order: tmpl.order,
          coreTemplateId: tmpl.id,
        })
      }
    } else {
      for (const ct of body.coreTasks ?? []) {
        const condition = ct.id
          ? eq(kpiTasks.id, ct.id)
          : and(eq(kpiTasks.submissionId, submissionId), eq(kpiTasks.kpiType, 'core'), eq(kpiTasks.order, ct.order!))
        await db.update(kpiTasks)
          .set({ expectedGrade: ct.expectedGrade ?? null, updatedAt: new Date() })
          .where(condition)
      }
    }

    if (tasksToInsert.length > 0) {
      await db.insert(kpiTasks).values(tasksToInsert as typeof kpiTasks.$inferInsert[])
    }

    await writeAuditLog({ userId: authUser.id, action: 'kpi_draft_saved', entityType: 'kpi_submission', entityId: submissionId })

    return db.query.kpiSubmissions.findFirst({
      where: eq(kpiSubmissions.id, submissionId),
      with: { tasks: { orderBy: [asc(kpiTasks.kpiType), asc(kpiTasks.order)] } },
    })
  }, {
    body: t.Object({
      mainTasks: t.Array(TaskInput),
      secondaryTasks: t.Array(TaskInput),
      coreTasks: t.Optional(t.Array(t.Object({
        id: t.Optional(t.String()),
        order: t.Optional(t.Number()),
        expectedGrade: t.Optional(t.Nullable(GradeEnum)),
      }))),
    }),
  })

  // ─── POST /kpi/submissions/:id/submit ─────────────────────────────────────
  .post('/submissions/:id/submit', async ({ authUser, params, set }) => {
    const submission = await db.query.kpiSubmissions.findFirst({
      where: and(eq(kpiSubmissions.id, params.id), eq(kpiSubmissions.userId, authUser.id)),
      with: { tasks: true, cycle: true },
    })

    if (!submission) {
      set.status = 404
      return { error: 'Submission not found' }
    }

    if (submission.status !== 'draft' && submission.status !== 'disapproved') {
      set.status = 422
      return { error: 'Submission is not in draft state' }
    }

    const now = new Date()
    const deadline = new Date(submission.cycle.endDate)
    if (now > deadline) {
      set.status = 422
      return { error: 'Deadline has passed' }
    }

    const mainTasks = submission.tasks.filter(t => t.kpiType === 'main')
    if (mainTasks.length === 0) {
      set.status = 422
      return { error: 'At least one main KPI task is required' }
    }

    const allTasks = submission.tasks
    if (allTasks.some(t => !t.expectedGrade)) {
      set.status = 422
      return { error: 'All tasks must have an expected grade before submitting' }
    }

    await db.update(kpiSubmissions)
      .set({ status: 'submitted', submittedAt: new Date(), updatedAt: new Date() })
      .where(eq(kpiSubmissions.id, params.id))

    await writeAuditLog({ userId: authUser.id, action: 'kpi_submitted', entityType: 'kpi_submission', entityId: params.id })

    // Notify manager
    if (authUser.reportToId) {
      const user = await db.query.users.findFirst({ where: eq(users.id, authUser.id) })
      await notify({
        userId: authUser.reportToId,
        type: 'kpi_submitted',
        title: 'KPI Submitted',
        message: `${user?.name ?? authUser.email} has submitted KPI for ${submission.cycle.name}`,
        relatedEntityType: 'kpi_submission',
        relatedEntityId: params.id,
      })
    }

    return { success: true }
  })

  // ─── PATCH /kpi/submissions/:id/approve ────────────────────────────────────
  // Manager approves AND grades each task (sets actual_grade per task)
  .patch('/submissions/:id/approve', async ({ authUser, body, params, set }) => {
    const submission = await db.query.kpiSubmissions.findFirst({
      where: eq(kpiSubmissions.id, params.id),
      with: { user: true, cycle: true, tasks: true },
    })

    if (!submission) {
      set.status = 404
      return { error: 'Submission not found' }
    }

    if (submission.status !== 'submitted') {
      set.status = 422
      return { error: 'Submission must be in submitted state to approve' }
    }

    const isAdminLike = ['hr', 'admin'].includes(authUser.roleName)
    if (!isAdminLike && submission.user.reportToId !== authUser.id) {
      set.status = 403
      return { error: 'You can only approve your direct reports' }
    }

    // Validate all tasks have a grade provided
    const taskGrades = body.taskGrades ?? []
    const taskIds = submission.tasks.map(t => t.id)
    const missingGrades = taskIds.filter(id => !taskGrades.find(g => g.taskId === id))
    if (missingGrades.length > 0) {
      set.status = 422
      return { error: 'All tasks must be graded before approving', missingTaskIds: missingGrades }
    }

    // Save actual_grade + manager_comment per task
    for (const grade of taskGrades) {
      await db.update(kpiTasks)
        .set({
          actualGrade: grade.grade,
          managerComment: grade.comment ?? null,
          updatedAt: new Date(),
        })
        .where(and(eq(kpiTasks.id, grade.taskId), eq(kpiTasks.submissionId, params.id)))
    }

    await db.update(kpiSubmissions)
      .set({
        status: 'approved',
        approvedAt: new Date(),
        approvedBy: authUser.id,
        managerComment: body.comment ?? null,
        updatedAt: new Date(),
      })
      .where(eq(kpiSubmissions.id, params.id))

    await writeAuditLog({ userId: authUser.id, action: 'kpi_approved', entityType: 'kpi_submission', entityId: params.id })

    // Notify employee and all HR users
    const hrUsers = await getUsersByRoleName('hr')
    const notifs = [
      {
        userId: submission.userId,
        type: 'kpi_approved' as const,
        title: 'KPI Approved',
        message: `Your KPI submission for ${submission.cycle.name} has been approved`,
        relatedEntityType: 'kpi_submission',
        relatedEntityId: params.id,
      },
      ...hrUsers.map(hr => ({
        userId: hr.id,
        type: 'kpi_approved' as const,
        title: 'KPI Approved',
        message: `${submission.user.name}'s KPI for ${submission.cycle.name} was approved`,
        relatedEntityType: 'kpi_submission',
        relatedEntityId: params.id,
      })),
    ]
    for (const n of notifs) await notify(n)

    return { success: true }
  }, {
    body: t.Object({
      comment: t.Optional(t.Nullable(t.String())),
      taskGrades: t.Array(t.Object({
        taskId: t.String(),
        grade: GradeEnum,
        comment: t.Optional(t.Nullable(t.String())),
      })),
    }),
  })

  // ─── PATCH /kpi/submissions/:id/disapprove ─────────────────────────────────
  .patch('/submissions/:id/disapprove', async ({ authUser, body, params, set }) => {
    const submission = await db.query.kpiSubmissions.findFirst({
      where: eq(kpiSubmissions.id, params.id),
      with: { user: true, cycle: true },
    })

    if (!submission) {
      set.status = 404
      return { error: 'Submission not found' }
    }

    if (submission.status !== 'submitted') {
      set.status = 422
      return { error: 'Submission must be in submitted state to disapprove' }
    }

    const isAdminLike = ['hr', 'admin'].includes(authUser.roleName)
    if (!isAdminLike && submission.user.reportToId !== authUser.id) {
      set.status = 403
      return { error: 'You can only disapprove your direct reports' }
    }

    if (!body.comment || body.comment.trim().length === 0) {
      set.status = 422
      return { error: 'A comment is required when disapproving' }
    }

    await db.update(kpiSubmissions)
      .set({ status: 'disapproved', managerComment: body.comment, updatedAt: new Date() })
      .where(eq(kpiSubmissions.id, params.id))

    await writeAuditLog({ userId: authUser.id, action: 'kpi_disapproved', entityType: 'kpi_submission', entityId: params.id })

    await notify({
      userId: submission.userId,
      type: 'kpi_disapproved',
      title: 'KPI Needs Revision',
      message: `Your KPI submission for ${submission.cycle.name} was returned: ${body.comment}`,
      relatedEntityType: 'kpi_submission',
      relatedEntityId: params.id,
    })

    return { success: true }
  }, {
    body: t.Object({ comment: t.String({ minLength: 1 }) }),
  })

  // ─── GET /kpi/history ─────────────────────────────────────────────────────
  .get('/history', async ({ authUser, query }) => {
    const q = query as {
      cycleId?: string
      departmentId?: string
      status?: string
      userId?: string
    }

    const isAdminLike = ['admin', 'hr'].includes(authUser.roleName)

    const allSubs = await db.query.kpiSubmissions.findMany({
      with: {
        user: { with: { department: true } },
        cycle: true,
        tasks: { orderBy: [asc(kpiTasks.kpiType), asc(kpiTasks.order)] },
      },
      orderBy: [desc(kpiSubmissions.updatedAt)],
    })

    const filtered = allSubs.filter(sub => {
      if (!isAdminLike && sub.userId !== authUser.id) return false
      if (q.cycleId && sub.cycleId !== q.cycleId) return false
      if (q.departmentId && sub.user.departmentId !== q.departmentId) return false
      if (q.status && sub.status !== q.status) return false
      if (q.userId && sub.userId !== q.userId) return false
      return true
    })

    if (!isAdminLike) {
      return filtered.map(({ finalScore: _dropped, ...rest }) => rest)
    }
    return filtered
  })

  // ─── GET /kpi/core-templates ──────────────────────────────────────────────
  .get('/core-templates', async () => {
    return db.query.coreKpiTemplates.findMany({
      where: eq(coreKpiTemplates.isActive, true),
      orderBy: [asc(coreKpiTemplates.order)],
    })
  })
