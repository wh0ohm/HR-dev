import { db } from './index'
import { users, kpiCycles, kpiSubmissions, kpiTasks, coreKpiTemplates } from './schema'
import { eq } from 'drizzle-orm'

async function seed() {
  console.log('Seeding KPI example data…')

  const getUser = (email: string) => db.query.users.findFirst({ where: eq(users.email, email) })

  const admin   = await getUser('admin@company.co.th')
  const somporn = await getUser('user@company.co.th')
  const dana    = await getUser('lead@company.co.th')
  const james   = await getUser('manager@company.co.th')
  const olivia  = await getUser('mkt@company.co.th')
  const beatriz = await getUser('pm@company.co.th')

  if (!admin || !somporn || !dana || !james || !olivia || !beatriz) {
    console.error('Required users not found — run db:seed first')
    process.exit(1)
  }

  const coreTemplates = await db.query.coreKpiTemplates.findMany({
    orderBy: (t, { asc }) => [asc(t.order)],
  })
  if (!coreTemplates.length) {
    console.error('No core templates found — run db:seed first')
    process.exit(1)
  }

  let cycle = await db.query.kpiCycles.findFirst({ where: eq(kpiCycles.isActive, true) })
  if (!cycle) {
    ;[cycle] = await db.insert(kpiCycles).values({
      name: 'Q1 2026', startDate: '2026-01-01', endDate: '2026-03-31',
      isActive: true, createdBy: admin.id,
    }).returning()
    console.log('Created cycle: Q1 2026')
  } else {
    console.log(`Using cycle: ${cycle.name}`)
  }

  const exampleTaskName = '[Example] KPI Task for the topic'
  const exampleDescription =
    'A well-written KPI task should cover 3 things: What you will do, How it will be measured, Your target.'

  const allUsers = [somporn, dana, james, olivia, beatriz]

  for (const user of allUsers) {
    // Clear existing submission for this user
    const existing = await db.query.kpiSubmissions.findFirst({
      where: eq(kpiSubmissions.userId, user!.id),
    })
    if (existing) {
      await db.delete(kpiSubmissions).where(eq(kpiSubmissions.id, existing.id))
    }

    const [sub] = await db.insert(kpiSubmissions).values({
      userId: user!.id, cycleId: cycle!.id, status: 'draft',
    }).returning()

    await db.insert(kpiTasks).values([
      // 1 example main task — same for everyone
      {
        submissionId: sub!.id,
        kpiType: 'main',
        order: 1,
        weight: 10,
        taskName: exampleTaskName,
        description: exampleDescription,
      },
      // Core tasks from templates — no grade set, user fills these
      ...coreTemplates.map((tmpl, i) => ({
        submissionId:   sub!.id,
        kpiType:        'core' as const,
        order:          i + 1,
        weight:         1,
        taskName:       tmpl.taskName,
        description:    tmpl.description ?? '',
        coreTemplateId: tmpl.id,
      })),
    ])

    console.log(`  ✓ ${user!.name} (${user!.email})`)
  }

  console.log('\nDone — 1 example main task + core tasks per user, all draft.')
  process.exit(0)
}

seed().catch(err => {
  console.error('Seed failed:', err)
  process.exit(1)
})
