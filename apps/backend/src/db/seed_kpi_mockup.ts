import { db } from './index'
import { users, kpiCycles, kpiSubmissions, kpiTasks, coreKpiTemplates } from './schema'
import { eq } from 'drizzle-orm'

type Grade = 'A' | 'B' | 'C' | 'D' | 'F'
const GRADE_VAL: Record<Grade, number> = { A: 4, B: 3, C: 2, D: 1, F: 0 }

function finalGrade(mainGrades: Grade[], secGrades: Grade[], coreGrades: Grade[]): Grade {
  const avg = (gs: Grade[]) => gs.reduce((s, g) => s + GRADE_VAL[g], 0) / (gs.length || 1)
  const score = avg(mainGrades) * 0.7 + avg(secGrades) * 0.2 + avg(coreGrades) * 0.1
  if (score >= 3.5) return 'A'
  if (score >= 2.5) return 'B'
  if (score >= 1.5) return 'C'
  if (score >= 0.5) return 'D'
  return 'F'
}

async function seed() {
  const getUser = (email: string) => db.query.users.findFirst({ where: eq(users.email, email) })

  const admin   = await getUser('admin@company.co.th')
  const beatriz = await getUser('pm@company.co.th')
  const james   = await getUser('manager@company.co.th')
  const olivia  = await getUser('mkt@company.co.th')

  if (!admin || !beatriz || !james || !olivia) {
    console.error('Users not found — run db:seed first'); process.exit(1)
  }

  const coreTemplates = await db.query.coreKpiTemplates.findMany({
    orderBy: (t, { asc }) => [asc(t.order)],
  })

  const cycle = await db.query.kpiCycles.findFirst({ where: eq(kpiCycles.isActive, true) })
  if (!cycle) { console.error('No active cycle'); process.exit(1) }

  const mockups: {
    user: typeof admin
    main: { name: string; actual: Grade }[]
    sec:  { name: string; actual: Grade }[]
    core: Grade[]
    submittedAt: Date
    approvedAt: Date
  }[] = [
    {
      user: james,
      submittedAt: new Date('2026-02-10'),
      approvedAt:  new Date('2026-02-12'),
      main: [
        { name: 'Team Delivery Performance',   actual: 'A' },
        { name: 'Employee Retention',           actual: 'A' },
        { name: 'Open Position Fulfilment',     actual: 'B' },
        { name: '1-on-1 Effectiveness',         actual: 'A' },
        { name: 'OKR Alignment',                actual: 'B' },
      ],
      sec: [
        { name: 'Engineering Culture Initiative', actual: 'A' },
        { name: 'Process Improvement',            actual: 'B' },
      ],
      core: ['A', 'A', 'A', 'B', 'A', 'A'],
    },
    {
      user: olivia,
      submittedAt: new Date('2026-02-14'),
      approvedAt:  new Date('2026-02-16'),
      main: [
        { name: 'Campaign Performance Improvement',      actual: 'B' },
        { name: 'Content Output',                        actual: 'B' },
        { name: 'Marketing-Qualified Lead Generation',   actual: 'A' },
        { name: 'Social Media Growth',                   actual: 'B' },
      ],
      sec: [
        { name: 'Webinar / Event Coordination',   actual: 'B' },
        { name: 'Competitive Intelligence Report', actual: 'B' },
      ],
      core: ['B', 'A', 'B', 'B', 'B', 'A'],
    },
    {
      user: beatriz,
      submittedAt: new Date('2026-02-18'),
      approvedAt:  new Date('2026-02-20'),
      main: [
        { name: 'Product Roadmap Delivery',          actual: 'B' },
        { name: 'Customer Satisfaction Score',        actual: 'B' },
        { name: 'Discovery-to-Delivery Cycle Time',  actual: 'C' },
        { name: 'Stakeholder Alignment',             actual: 'B' },
      ],
      sec: [
        { name: 'User Research Programme',       actual: 'A' },
        { name: 'Product Analytics Dashboard',   actual: 'B' },
      ],
      core: ['B', 'B', 'A', 'B', 'B', 'B'],
    },
  ]

  for (const m of mockups) {
    const existing = await db.query.kpiSubmissions.findFirst({
      where: eq(kpiSubmissions.userId, m.user!.id),
    })
    if (existing) {
      await db.delete(kpiSubmissions).where(eq(kpiSubmissions.id, existing.id))
    }

    const grade = finalGrade(
      m.main.map(t => t.actual),
      m.sec.map(t => t.actual),
      m.core,
    )

    const [sub] = await db.insert(kpiSubmissions).values({
      userId:      m.user!.id,
      cycleId:     cycle.id,
      status:      'graded',
      finalGrade:  grade,
      submittedAt: m.submittedAt,
      approvedAt:  m.approvedAt,
      approvedBy:  admin.id,
    }).returning()

    await db.insert(kpiTasks).values([
      ...m.main.map((t, i) => ({
        submissionId: sub!.id, kpiType: 'main' as const,
        order: i + 1, weight: 10,
        taskName: t.name, expectedGrade: t.actual, actualGrade: t.actual,
      })),
      ...m.sec.map((t, i) => ({
        submissionId: sub!.id, kpiType: 'secondary' as const,
        order: i + 1, weight: 4,
        taskName: t.name, expectedGrade: t.actual, actualGrade: t.actual,
      })),
      ...coreTemplates.map((tmpl, i) => ({
        submissionId: sub!.id, kpiType: 'core' as const,
        order: i + 1, weight: 1,
        taskName: tmpl.taskName, description: tmpl.description ?? '',
        coreTemplateId: tmpl.id,
        expectedGrade: m.core[i], actualGrade: m.core[i],
      })),
    ])

    console.log(`✓ ${m.user!.name} — graded ${grade} (${m.main.length} main, ${m.sec.length} sec, ${coreTemplates.length} core)`)
  }

  console.log('\nMockup seed complete.')
  process.exit(0)
}

seed().catch(err => { console.error(err); process.exit(1) })
