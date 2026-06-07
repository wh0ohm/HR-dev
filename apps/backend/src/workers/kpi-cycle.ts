import IORedis from 'ioredis'
import { Worker } from 'bullmq'
import { env } from '@/lib/env'
import { db } from '@/db'
import { kpiCycles, users } from '@/db/schema'
import { eq, ne } from 'drizzle-orm'
import { notifyMany } from '@/lib/notify'
import { writeAuditLog } from '@/lib/audit'

const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null })

async function runCycleActivationCheck() {
  const today = new Date().toISOString().slice(0, 10)

  const cycles = await db.query.kpiCycles.findMany()

  // If there's already a valid active cycle, do nothing
  const alreadyActive = cycles.find(c => c.isActive && c.startDate <= today && c.endDate >= today)
  if (alreadyActive) return

  // Find the most recent eligible cycle to activate (latest startDate that is <= today)
  const candidates = cycles
    .filter(c => !c.isActive && c.startDate <= today)
    .sort((a, b) => b.startDate.localeCompare(a.startDate) || b.createdAt.getTime() - a.createdAt.getTime())
  const toActivate = candidates.slice(0, 1)

  for (const cycle of toActivate) {
    // Deactivate all other cycles
    await db.update(kpiCycles)
      .set({ isActive: false, updatedAt: new Date() })
      .where(ne(kpiCycles.id, cycle.id))

    await db.update(kpiCycles)
      .set({ isActive: true, updatedAt: new Date() })
      .where(eq(kpiCycles.id, cycle.id))

    // Notify all active users
    const allActiveUsers = await db.query.users.findMany({
      where: eq(users.isActive, true),
    })

    await notifyMany(allActiveUsers.map(u => ({
      userId: u.id,
      type: 'kpi_cycle_activated' as const,
      title: 'New KPI Cycle Activated',
      message: `The ${cycle.name} KPI cycle is now active. You can start submitting your KPI.`,
      relatedEntityType: 'kpi_cycle',
      relatedEntityId: cycle.id,
    })))

    await writeAuditLog({
      action: 'kpi_cycle_activated',
      entityType: 'kpi_cycle',
      entityId: cycle.id,
    })

    console.log(`[kpi-cycle] activated cycle "${cycle.name}"`)
  }
}

export const kpiCycleWorker = new Worker(
  'hr-kpi',
  async () => {
    await runCycleActivationCheck()
  },
  { connection: connection as any },
)

kpiCycleWorker.on('failed', (job, err) => {
  console.error(`[kpi-cycle] job ${job?.id} failed: ${err.message}`)
})

export { runCycleActivationCheck }
