import { Elysia, t } from 'elysia'
import { authMiddleware, assertRole } from '@/middleware/auth'
import { db } from '@/db'
import {
  onboardings, offboardings, emailDispositions,
  kpiSubmissions, kpiTasks, kpiCycles, users, departments, roles, serviceOwners, gradeThresholds, gradeQuotas,
} from '@/db/schema'
import { eq, and, asc, desc, inArray } from 'drizzle-orm'
import { writeAuditLog } from '@/lib/audit'
import { notify, notifyMany } from '@/lib/notify'
import { offboardingQueue } from '@/lib/queue'

// ─── Grade helpers ────────────────────────────────────────────────────────────

const GRADE_VAL: Record<string, number> = { A: 4, B: 3, C: 2, D: 1, F: 0 }

export type GradeThresholdEntry = { grade: 'A' | 'B' | 'C' | 'D'; minScore: number }

const DEFAULT_THRESHOLDS: GradeThresholdEntry[] = [
  { grade: 'A', minScore: 3.5 },
  { grade: 'B', minScore: 2.5 },
  { grade: 'C', minScore: 1.5 },
  { grade: 'D', minScore: 0.5 },
]

function scoreToGrade(score: number, thresholds?: GradeThresholdEntry[]): 'A' | 'B' | 'C' | 'D' | 'F' {
  const t = thresholds ?? DEFAULT_THRESHOLDS
  const sorted = [...t].sort((a, b) => b.minScore - a.minScore)
  for (const entry of sorted) {
    if (score >= entry.minScore) return entry.grade
  }
  return 'F'
}

async function getThresholdsForCycle(cycleId: string): Promise<GradeThresholdEntry[] | undefined> {
  const rows = await db.query.gradeThresholds.findMany({ where: eq(gradeThresholds.cycleId, cycleId) })
  if (rows.length === 0) return undefined
  return rows.map(r => ({ grade: r.grade as 'A' | 'B' | 'C' | 'D', minScore: parseFloat(r.minScore) }))
}

function calcWeightedSectionScore(tasks: Array<{ grade: number | null; weight: number }>): number | null {
  const graded = tasks.filter(t => t.grade != null && t.weight > 0)
  if (graded.length === 0) {
    const gradedAll = tasks.filter(t => t.grade != null)
    if (gradedAll.length === 0) return null
    return gradedAll.reduce((s, t) => s + t.grade!, 0) / gradedAll.length
  }
  const totalWeight = graded.reduce((s, t) => s + t.weight, 0)
  return graded.reduce((s, t) => s + t.grade! * t.weight, 0) / totalWeight
}

function calcEqualScore(tasks: Array<{ grade: number | null }>): number | null {
  const graded = tasks.filter(t => t.grade != null)
  if (graded.length === 0) return null
  return graded.reduce((s, t) => s + t.grade!, 0) / graded.length
}

// Effective grade for a task: average of manager and grader grades (if grader exists)
function effectiveGradeVal(actualGrade: string | null, graderGrade: string | null): number | null {
  if (!actualGrade) return null
  const a = GRADE_VAL[actualGrade] ?? null
  if (a === null) return null
  if (!graderGrade) return a
  const g = GRADE_VAL[graderGrade] ?? null
  return g !== null ? (a + g) / 2 : a
}

// Compute final grade from all tasks using effective grades
function computeFinalGrade(tasks: Array<{ kpiType: string; actualGrade: string | null; graderGrade: string | null; weight: number }>, thresholds?: GradeThresholdEntry[]): { finalGrade: 'A' | 'B' | 'C' | 'D' | 'F'; finalScore: number } | null {
  const mainTasks = tasks.filter(t => t.kpiType === 'main').map(t => ({
    grade: effectiveGradeVal(t.actualGrade, t.graderGrade),
    weight: t.weight,
  }))
  const secTasks = tasks.filter(t => t.kpiType === 'secondary').map(t => ({
    grade: effectiveGradeVal(t.actualGrade, t.graderGrade),
    weight: t.weight,
  }))
  const coreTasks = tasks.filter(t => t.kpiType === 'core').map(t => ({
    grade: effectiveGradeVal(t.actualGrade, t.graderGrade),
    weight: t.weight,
  }))

  const mainScore = calcWeightedSectionScore(mainTasks)
  if (mainScore === null) return null

  const secScore = secTasks.length > 0 ? calcWeightedSectionScore(secTasks) : null
  const coreScore = coreTasks.length > 0 ? calcEqualScore(coreTasks) : null

  const finalScore = mainScore * 0.70 + (secScore ?? 0) * 0.20 + (coreScore ?? 0) * 0.10
  return { finalGrade: scoreToGrade(finalScore, thresholds), finalScore: Math.round(finalScore * 100) }
}

// Helper: get all active users with a given role name
async function getUsersByRoleName(roleName: string) {
  const role = await db.query.roles.findFirst({ where: eq(roles.name, roleName) })
  if (!role) return []
  return db.query.users.findMany({
    where: and(eq(users.roleId, role.id), eq(users.isActive, true)),
  })
}

// ─── Routes ───────────────────────────────────────────────────────────────────

export const hrRoutes = new Elysia({ prefix: '/hr' })
  .use(authMiddleware)

  // ── On-Boarding ──────────────────────────────────────────────────────────────

  // POST /hr/onboarding — create onboarding request
  .post('/onboarding', async ({ authUser, body, set }) => {
    assertRole(authUser, 'hr', 'admin')

    const [record] = await db.insert(onboardings).values({
      newUserName: body.name,
      newUserEmail: body.email,
      position: body.position,
      departmentId: body.departmentId,
      roleId: body.roleId,
      reportToId: body.reportToId,
      startDate: body.startDate,
      services: body.services,
      status: 'pending',
      createdBy: authUser.id,
    }).returning()

    await writeAuditLog({
      userId: authUser.id,
      action: 'onboarding_created',
      entityType: 'onboarding',
      entityId: record!.id,
    })

    // Notify service owners for every selected service
    if (body.services.length > 0) {
      const owners = await db.query.serviceOwners.findMany({
        where: inArray(serviceOwners.service, body.services),
      })
      const uniqueOwnerIds = [...new Set(owners.map(o => o.ownerId))]
      await notifyMany(uniqueOwnerIds.map(ownerId => ({
        userId: ownerId,
        type: 'service_provisioning' as const,
        title: 'New Account Provisioning Required',
        message: `Please provision services for new hire: ${body.name}`,
        relatedEntityType: 'onboarding',
        relatedEntityId: record!.id,
      })))
    }

    set.status = 201
    return record
  }, {
    body: t.Object({
      name: t.String({ minLength: 1 }),
      email: t.String({ format: 'email' }),
      position: t.String({ minLength: 1 }),
      departmentId: t.String(),
      roleId: t.String(),
      reportToId: t.String(),
      startDate: t.String(),
      services: t.Array(t.String()),
    }),
  })

  // GET /hr/onboarding — list
  .get('/onboarding', async ({ authUser, query }) => {
    assertRole(authUser, 'hr', 'admin', 'manager')

    const records = await db.query.onboardings.findMany({
      with: {
        createdByUser: true,
        approvedByUser: true,
        role: true,
      },
      orderBy: [desc(onboardings.createdAt)],
    })

    const q = (query as { status?: string }).status
    return q ? records.filter(r => r.status === q) : records
  })

  // GET /hr/onboarding/:id — detail
  .get('/onboarding/:id', async ({ authUser, params, set }) => {
    assertRole(authUser, 'hr', 'admin', 'manager')

    const record = await db.query.onboardings.findFirst({
      where: eq(onboardings.id, params.id),
      with: {
        createdByUser: true,
        approvedByUser: true,
        role: true,
      },
    })

    if (!record) { set.status = 404; return { error: 'Not found' } }
    return record
  })

  // PATCH /hr/onboarding/:id/approve
  .patch('/onboarding/:id/approve', async ({ authUser, params, set }) => {
    assertRole(authUser, 'hr', 'admin', 'manager')

    const record = await db.query.onboardings.findFirst({ where: eq(onboardings.id, params.id) })
    if (!record) { set.status = 404; return { error: 'Not found' } }
    if (record.status !== 'pending') { set.status = 422; return { error: 'Already processed' } }

    // Create the user account from onboarding data
    const existingUser = await db.query.users.findFirst({ where: eq(users.email, record.newUserEmail) })
    let createdUserId: string | null = existingUser?.id ?? null

    if (!existingUser) {
      const [newUser] = await db.insert(users).values({
        name: record.newUserName,
        email: record.newUserEmail,
        roleId: record.roleId,
        departmentId: record.departmentId,
        reportToId: record.reportToId,
        position: record.position,
        startDate: record.startDate,
        isActive: true,
        isLocked: false,
        failedAttempts: 0,
      }).returning()
      createdUserId = newUser!.id

      await writeAuditLog({
        userId: authUser.id,
        action: 'employee_created',
        entityType: 'user',
        entityId: newUser!.id,
      })
    }

    await db.update(onboardings)
      .set({ status: 'approved', approvedBy: authUser.id, approvedAt: new Date(), updatedAt: new Date(), createdUserId })
      .where(eq(onboardings.id, params.id))

    await writeAuditLog({
      userId: authUser.id,
      action: 'onboarding_approved',
      entityType: 'onboarding',
      entityId: params.id,
    })

    const hrUsers = await getUsersByRoleName('hr')
    await notifyMany(hrUsers.map(hr => ({
      userId: hr.id,
      type: 'onboarding_approved' as const,
      title: 'Onboarding Approved',
      message: `Onboarding for ${record.newUserName} has been approved`,
      relatedEntityType: 'onboarding',
      relatedEntityId: params.id,
    })))

    return { success: true }
  })

  // ── Off-Boarding ──────────────────────────────────────────────────────────────

  // POST /hr/offboarding
  .post('/offboarding', async ({ authUser, body, set }) => {
    assertRole(authUser, 'hr', 'admin')

    const employee = await db.query.users.findFirst({ where: eq(users.id, body.userId) })
    if (!employee) { set.status = 404; return { error: 'Employee not found' } }

    const [record] = await db.insert(offboardings).values({
      userId: body.userId,
      lastWorkingDate: body.lastWorkingDate,
      reason: body.reason,
      handoverToId: body.handoverToId ?? null,
      status: 'pending_disposition',
      createdBy: authUser.id,
    }).returning()

    await writeAuditLog({
      userId: authUser.id,
      action: 'offboarding_created',
      entityType: 'offboarding',
      entityId: record!.id,
    })

    if (employee.reportToId) {
      await notify({
        userId: employee.reportToId,
        type: 'offboarding_disposition_needed',
        title: 'Email Disposition Required',
        message: `${employee.name} is being offboarded. Please submit email disposition.`,
        relatedEntityType: 'offboarding',
        relatedEntityId: record!.id,
      })
    }

    set.status = 201
    return record
  }, {
    body: t.Object({
      userId: t.String(),
      lastWorkingDate: t.String(),
      reason: t.String({ minLength: 1 }),
      handoverToId: t.Optional(t.Nullable(t.String())),
    }),
  })

  // GET /hr/offboarding
  .get('/offboarding', async ({ authUser, query }) => {
    assertRole(authUser, 'hr', 'admin', 'manager')

    const records = await db.query.offboardings.findMany({
      with: { user: true, handoverTo: true, createdByUser: true, emailDisposition: true },
      orderBy: [desc(offboardings.createdAt)],
    })

    const q = (query as { status?: string }).status
    return q ? records.filter(r => r.status === q) : records
  })

  // GET /hr/offboarding/:id
  .get('/offboarding/:id', async ({ authUser, params, set }) => {
    assertRole(authUser, 'hr', 'admin', 'manager')

    const record = await db.query.offboardings.findFirst({
      where: eq(offboardings.id, params.id),
      with: {
        user: true,
        handoverTo: true,
        createdByUser: true,
        emailDisposition: { with: { forwardTo: true, submittedByUser: true } },
      },
    })

    if (!record) { set.status = 404; return { error: 'Not found' } }
    return record
  })

  // POST /hr/offboarding/:id/disposition
  .post('/offboarding/:id/disposition', async ({ authUser, body, params, set }) => {
    assertRole(authUser, 'manager', 'admin')

    const record = await db.query.offboardings.findFirst({ where: eq(offboardings.id, params.id) })
    if (!record) { set.status = 404; return { error: 'Not found' } }
    if (record.status !== 'pending_disposition') { set.status = 422; return { error: 'Disposition already submitted' } }

    const [disposition] = await db.insert(emailDispositions).values({
      offboardingId: params.id,
      dispositionType: body.dispositionType,
      forwardToId: body.forwardToId ?? null,
      forwardDuration: body.forwardDuration ?? null,
      managerNote: body.managerNote ?? null,
      submittedBy: authUser.id,
    }).returning()

    await db.update(offboardings)
      .set({ status: 'disposition_done', updatedAt: new Date() })
      .where(eq(offboardings.id, params.id))

    await writeAuditLog({
      userId: authUser.id,
      action: 'offboarding_disposition_submitted',
      entityType: 'offboarding',
      entityId: params.id,
    })

    const hrUsers = await getUsersByRoleName('hr')
    await notifyMany(hrUsers.map(hr => ({
      userId: hr.id,
      type: 'offboarding_request' as const,
      title: 'Offboarding Ready for Approval',
      message: 'Email disposition submitted — ready for HR approval',
      relatedEntityType: 'offboarding',
      relatedEntityId: params.id,
    })))

    return disposition
  }, {
    body: t.Object({
      dispositionType: t.Union([t.Literal('delete_all'), t.Literal('forward_to')]),
      forwardToId: t.Optional(t.Nullable(t.String())),
      forwardDuration: t.Optional(t.Nullable(t.Union([
        t.Literal('30_days'), t.Literal('60_days'), t.Literal('90_days'), t.Literal('until_stopped'),
      ]))),
      managerNote: t.Optional(t.Nullable(t.String())),
    }),
  })

  // PATCH /hr/offboarding/:id/approve
  .patch('/offboarding/:id/approve', async ({ authUser, params, set }) => {
    assertRole(authUser, 'manager', 'admin')

    const record = await db.query.offboardings.findFirst({
      where: eq(offboardings.id, params.id),
      with: { user: true },
    })
    if (!record) { set.status = 404; return { error: 'Not found' } }
    if (record.status !== 'disposition_done') { set.status = 422; return { error: 'Disposition must be submitted first' } }

    await db.update(offboardings)
      .set({ status: 'approved', approvedBy: authUser.id, approvedAt: new Date(), updatedAt: new Date() })
      .where(eq(offboardings.id, params.id))

    await db.update(users)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(users.id, record.userId))

    const lastWorkingMs = new Date(record.lastWorkingDate).getTime()
    const delay = Math.max(0, lastWorkingMs - Date.now())
    await offboardingQueue.add('complete', { offboardingId: params.id, userId: record.userId }, { delay })

    await writeAuditLog({
      userId: authUser.id,
      action: 'offboarding_approved',
      entityType: 'offboarding',
      entityId: params.id,
    })

    await notify({
      userId: record.userId,
      type: 'offboarding_approved',
      title: 'Offboarding Approved',
      message: 'Your offboarding has been approved',
      relatedEntityType: 'offboarding',
      relatedEntityId: params.id,
    })

    const hrUsers = await getUsersByRoleName('hr')
    await notifyMany(hrUsers.map(hr => ({
      userId: hr.id,
      type: 'offboarding_approved' as const,
      title: 'Offboarding Approved',
      message: `${record.user?.name}'s offboarding has been approved`,
      relatedEntityType: 'offboarding',
      relatedEntityId: params.id,
    })))

    return { success: true }
  })

  // PATCH /hr/offboarding/:id/cancel
  .patch('/offboarding/:id/cancel', async ({ authUser, params, set }) => {
    assertRole(authUser, 'hr', 'admin')

    const record = await db.query.offboardings.findFirst({
      where: eq(offboardings.id, params.id),
      with: { user: true },
    })
    if (!record) { set.status = 404; return { error: 'Not found' } }
    if (!['pending_disposition', 'disposition_done'].includes(record.status)) {
      set.status = 422; return { error: 'Cannot cancel an offboarding that is already approved or completed' }
    }

    await db.update(offboardings)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(eq(offboardings.id, params.id))

    await writeAuditLog({
      userId: authUser.id,
      action: 'offboarding_cancelled',
      entityType: 'offboarding',
      entityId: params.id,
    })

    await notify({
      userId: record.userId,
      type: 'offboarding_cancelled',
      title: 'Offboarding Cancelled',
      message: 'Your offboarding request has been cancelled',
      relatedEntityType: 'offboarding',
      relatedEntityId: params.id,
    })

    return { success: true }
  })

  // ── KPI Grading ───────────────────────────────────────────────────────────────

  // GET /hr/grading — list approved submissions ready for grader assignment
  .get('/grading', async ({ authUser }) => {
    assertRole(authUser, 'hr', 'admin')

    return db.query.kpiSubmissions.findMany({
      where: eq(kpiSubmissions.status, 'approved'),
      with: {
        user: { with: { department: true } },
        cycle: true,
        tasks: { orderBy: [asc(kpiTasks.kpiType), asc(kpiTasks.order)] },
        secondaryGrader: true,
      },
      orderBy: [desc(kpiSubmissions.approvedAt)],
    })
  })

  // PATCH /hr/grade/:submissionId/secondary-grader — assign secondary grader
  .patch('/grade/:submissionId/secondary-grader', async ({ authUser, body, params, set }) => {
    assertRole(authUser, 'hr', 'admin')

    const submission = await db.query.kpiSubmissions.findFirst({ where: eq(kpiSubmissions.id, params.submissionId) })
    if (!submission) { set.status = 404; return { error: 'Not found' } }
    if (submission.status !== 'approved') { set.status = 422; return { error: 'Submission must be approved' } }

    await db.update(kpiSubmissions)
      .set({ secondaryGraderAssignedTo: body.assigneeId ?? null, updatedAt: new Date() })
      .where(eq(kpiSubmissions.id, params.submissionId))

    if (body.assigneeId) {
      const sub = await db.query.kpiSubmissions.findFirst({
        where: eq(kpiSubmissions.id, params.submissionId),
        with: { user: true, cycle: true },
      })
      if (sub) {
        await notify({
          userId: body.assigneeId,
          type: 'general',
          title: 'KPI Grading Assignment',
          message: `You have been assigned to grade ${sub.user.name}'s KPI for ${sub.cycle.name}`,
          relatedEntityType: 'kpi_submission',
          relatedEntityId: params.submissionId,
        })
      }
    }

    return { success: true }
  }, {
    body: t.Object({ assigneeId: t.Nullable(t.String()) }),
  })

  // GET /hr/secondary-grading — submissions assigned to current user as secondary grader
  .get('/secondary-grading', async ({ authUser }) => {
    return db.query.kpiSubmissions.findMany({
      where: and(
        eq(kpiSubmissions.secondaryGraderAssignedTo, authUser.id),
        eq(kpiSubmissions.status, 'approved'),
      ),
      with: {
        user: { with: { department: true } },
        cycle: true,
        tasks: { orderBy: [asc(kpiTasks.kpiType), asc(kpiTasks.order)] },
      },
      orderBy: [desc(kpiSubmissions.approvedAt)],
    })
  })

  // PATCH /hr/secondary-grade2/:submissionId — secondary grader grades tasks (sets grader_grade)
  .patch('/secondary-grade2/:submissionId', async ({ authUser, body, params, set }) => {
    const submission = await db.query.kpiSubmissions.findFirst({
      where: eq(kpiSubmissions.id, params.submissionId),
      with: { tasks: true, cycle: true, user: true },
    })
    if (!submission) { set.status = 404; return { error: 'Not found' } }
    if (submission.secondaryGraderAssignedTo !== authUser.id) { set.status = 403; return { error: 'Not assigned to this submission' } }
    if (submission.status !== 'approved') { set.status = 422; return { error: 'Submission must be approved' } }

    for (const tg of body.taskGrades) {
      await db.update(kpiTasks)
        .set({ graderGrade: tg.grade, updatedAt: new Date() })
        .where(and(eq(kpiTasks.id, tg.taskId), eq(kpiTasks.submissionId, params.submissionId)))
    }

    return { success: true }
  }, {
    body: t.Object({
      taskGrades: t.Array(t.Object({
        taskId: t.String(),
        grade: t.Union([t.Literal('A'), t.Literal('B'), t.Literal('C'), t.Literal('D'), t.Literal('F')]),
      })),
    }),
  })

  // POST /hr/submissions/:id/finalize — HR explicitly finalizes, computes final grade
  .post('/submissions/:id/finalize', async ({ authUser, params, set }) => {
    assertRole(authUser, 'hr', 'admin')

    const submission = await db.query.kpiSubmissions.findFirst({
      where: eq(kpiSubmissions.id, params.id),
      with: { tasks: true, cycle: true, user: true },
    })
    if (!submission) { set.status = 404; return { error: 'Submission not found' } }
    if (submission.status !== 'approved') { set.status = 422; return { error: 'Submission must be approved before finalizing' } }

    // All tasks must have at least a manager grade
    if (submission.tasks.some(t => t.actualGrade == null)) {
      set.status = 422
      return { error: 'All tasks must have a manager grade (actual_grade) before finalizing' }
    }

    const cycleThresholds = await getThresholdsForCycle(submission.cycleId)

    const result = computeFinalGrade(
      submission.tasks.map(t => ({
        kpiType: t.kpiType,
        actualGrade: t.actualGrade,
        graderGrade: t.graderGrade,
        weight: t.weight,
      })),
      cycleThresholds,
    )

    if (!result) {
      set.status = 422
      return { error: 'Could not compute final grade — check that main tasks have grades' }
    }

    await db.update(kpiSubmissions)
      .set({
        status: 'graded',
        finalGrade: result.finalGrade,
        finalScore: result.finalScore,
        updatedAt: new Date(),
      })
      .where(eq(kpiSubmissions.id, params.id))

    await writeAuditLog({
      userId: authUser.id,
      action: 'kpi_finalized',
      entityType: 'kpi_submission',
      entityId: params.id,
    })

    await notify({
      userId: submission.userId,
      type: 'kpi_graded',
      title: 'KPI Graded',
      message: `Your KPI for ${submission.cycle.name} has been finalized: ${result.finalGrade}`,
      relatedEntityType: 'kpi_submission',
      relatedEntityId: params.id,
    })

    return { success: true, finalGrade: result.finalGrade, finalScore: result.finalScore }
  })

  // PATCH /hr/submissions/:id/reopen
  .patch('/submissions/:id/reopen', async ({ authUser, params, set }) => {
    assertRole(authUser, 'hr', 'admin')

    const submission = await db.query.kpiSubmissions.findFirst({
      where: eq(kpiSubmissions.id, params.id),
      with: { user: true, cycle: true },
    })
    if (!submission) { set.status = 404; return { error: 'Submission not found' } }
    if (submission.status === 'graded') { set.status = 422; return { error: 'Cannot reopen a graded submission' } }
    if (submission.status === 'draft') { set.status = 422; return { error: 'Submission is already in draft' } }

    await db.delete(kpiTasks).where(eq(kpiTasks.submissionId, params.id))
    await db.update(kpiSubmissions)
      .set({
        status: 'draft',
        finalGrade: null,
        submittedAt: null,
        approvedAt: null,
        approvedBy: null,
        secondaryGraderAssignedTo: null,
        updatedAt: new Date(),
      })
      .where(eq(kpiSubmissions.id, params.id))

    await writeAuditLog({ userId: authUser.id, action: 'kpi_reopened', entityType: 'kpi_submission', entityId: params.id })

    await notify({
      userId: submission.userId,
      type: 'general',
      title: 'KPI Submission Reopened',
      message: `Your KPI submission for ${submission.cycle.name} has been reopened. Please re-enter and resubmit.`,
    })

    return { success: true }
  })

  // ── Grade Thresholds ──────────────────────────────────────────────────────────

  // GET /hr/grade-thresholds/:cycleId — return thresholds (defaults if none set)
  .get('/grade-thresholds/:cycleId', async ({ authUser, params }) => {
    assertRole(authUser, 'hr', 'admin')
    const custom = await getThresholdsForCycle(params.cycleId)
    return {
      cycleId: params.cycleId,
      thresholds: custom ?? DEFAULT_THRESHOLDS,
      isCustom: custom != null,
    }
  })

  // PUT /hr/grade-thresholds/:cycleId — save thresholds and recompute all graded submissions
  .put('/grade-thresholds/:cycleId', async ({ authUser, params, body, set }) => {
    assertRole(authUser, 'hr', 'admin')

    const cycle = await db.query.kpiCycles.findFirst({ where: eq(kpiCycles.id, params.cycleId) })
    if (!cycle) { set.status = 404; return { error: 'Cycle not found' } }

    // Upsert thresholds
    for (const entry of body.thresholds) {
      await db.insert(gradeThresholds).values({
        cycleId: params.cycleId,
        grade: entry.grade,
        minScore: String(entry.minScore),
        updatedAt: new Date(),
      }).onConflictDoUpdate({
        target: [gradeThresholds.cycleId, gradeThresholds.grade],
        set: { minScore: String(entry.minScore), updatedAt: new Date() },
      })
    }

    const newThresholds = body.thresholds as GradeThresholdEntry[]

    // Recompute all graded submissions for this cycle
    const gradedSubs = await db.query.kpiSubmissions.findMany({
      where: and(eq(kpiSubmissions.cycleId, params.cycleId), eq(kpiSubmissions.status, 'graded')),
      with: { tasks: true },
    })

    for (const sub of gradedSubs) {
      const result = computeFinalGrade(
        sub.tasks.map(t => ({ kpiType: t.kpiType, actualGrade: t.actualGrade, graderGrade: t.graderGrade, weight: t.weight })),
        newThresholds,
      )
      if (result) {
        await db.update(kpiSubmissions)
          .set({ finalGrade: result.finalGrade, finalScore: result.finalScore, updatedAt: new Date() })
          .where(eq(kpiSubmissions.id, sub.id))
      }
    }

    return { success: true, recomputed: gradedSubs.length }
  }, {
    body: t.Object({
      thresholds: t.Array(t.Object({
        grade: t.Union([t.Literal('A'), t.Literal('B'), t.Literal('C'), t.Literal('D')]),
        minScore: t.Number({ minimum: 0, maximum: 4 }),
      }), { minItems: 4, maxItems: 4 }),
    }),
  })

  // ── Grade Quotas ──────────────────────────────────────────────────────────────

  // GET /hr/grade-quotas/:cycleId — return saved quotas for a cycle
  .get('/grade-quotas/:cycleId', async ({ authUser, params }) => {
    assertRole(authUser, 'hr', 'admin')
    const rows = await db.query.gradeQuotas.findMany({ where: eq(gradeQuotas.cycleId, params.cycleId) })
    return rows.map(r => ({ grade: r.grade, maxCount: r.maxCount }))
  })

  // PUT /hr/grade-quotas/:cycleId — save quotas (upsert per grade)
  .put('/grade-quotas/:cycleId', async ({ authUser, params, body, set }) => {
    assertRole(authUser, 'hr', 'admin')
    const cycle = await db.query.kpiCycles.findFirst({ where: eq(kpiCycles.id, params.cycleId) })
    if (!cycle) { set.status = 404; return { error: 'Cycle not found' } }

    for (const entry of body.quotas) {
      await db.insert(gradeQuotas).values({
        cycleId: params.cycleId,
        grade: entry.grade,
        maxCount: entry.maxCount,
        updatedAt: new Date(),
      }).onConflictDoUpdate({
        target: [gradeQuotas.cycleId, gradeQuotas.grade],
        set: { maxCount: entry.maxCount, updatedAt: new Date() },
      })
    }
    return { success: true }
  }, {
    body: t.Object({
      quotas: t.Array(t.Object({
        grade: t.Union([t.Literal('A'), t.Literal('B'), t.Literal('C'), t.Literal('D'), t.Literal('F')]),
        maxCount: t.Number({ minimum: 0 }),
      })),
    }),
  })

  // POST /hr/grade-quotas/:cycleId/apply — redistribute grades by rank using saved quotas
  .post('/grade-quotas/:cycleId/apply', async ({ authUser, params, set }) => {
    assertRole(authUser, 'hr', 'admin')

    const cycle = await db.query.kpiCycles.findFirst({ where: eq(kpiCycles.id, params.cycleId) })
    if (!cycle) { set.status = 404; return { error: 'Cycle not found' } }

    const quotas = await db.query.gradeQuotas.findMany({ where: eq(gradeQuotas.cycleId, params.cycleId) })
    if (quotas.length === 0) { set.status = 422; return { error: 'No grade quotas configured for this cycle' } }

    // Get all graded submissions sorted by score descending
    const gradedSubs = await db.query.kpiSubmissions.findMany({
      where: and(eq(kpiSubmissions.cycleId, params.cycleId), eq(kpiSubmissions.status, 'graded')),
      orderBy: [desc(kpiSubmissions.finalScore), desc(kpiSubmissions.approvedAt)],
    })
    if (gradedSubs.length === 0) { set.status = 422; return { error: 'No graded submissions for this cycle' } }

    const GRADE_ORDER: Array<'A' | 'B' | 'C' | 'D' | 'F'> = ['A', 'B', 'C', 'D', 'F']
    const quotaMap: Record<string, number> = {}
    for (const q of quotas) quotaMap[q.grade] = q.maxCount

    let idx = 0
    for (const grade of GRADE_ORDER) {
      const limit = quotaMap[grade] ?? 0
      const batch = gradedSubs.slice(idx, idx + limit)
      for (const sub of batch) {
        await db.update(kpiSubmissions)
          .set({ finalGrade: grade, updatedAt: new Date() })
          .where(eq(kpiSubmissions.id, sub.id))
      }
      idx += batch.length
    }

    // Any remaining submissions (beyond all quotas) get F
    for (; idx < gradedSubs.length; idx++) {
      await db.update(kpiSubmissions)
        .set({ finalGrade: 'F', updatedAt: new Date() })
        .where(eq(kpiSubmissions.id, gradedSubs[idx]!.id))
    }

    await writeAuditLog({
      userId: authUser.id,
      action: 'grade_quota_applied',
      entityType: 'kpi_cycle',
      entityId: params.cycleId,
    })

    return { success: true, redistributed: gradedSubs.length }
  })

  // GET /hr/departments
  .get('/departments', async () => {
    return db.query.departments.findMany({ orderBy: [asc(departments.name)] })
  })

  // GET /hr/employees
  .get('/employees', async ({ authUser }) => {
    assertRole(authUser, 'hr', 'admin', 'manager')
    return db.query.users.findMany({
      where: eq(users.isActive, true),
      with: { department: true, role: true },
      orderBy: [asc(users.name)],
    })
  })
