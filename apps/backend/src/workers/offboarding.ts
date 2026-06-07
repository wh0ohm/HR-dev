import IORedis from 'ioredis'
import { Worker } from 'bullmq'
import { env } from '@/lib/env'
import { db } from '@/db'
import { offboardings } from '@/db/schema'
import { eq } from 'drizzle-orm'
import type { OffboardingJobData } from '@/lib/queue'

const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null })

export const offboardingWorker = new Worker<OffboardingJobData>(
  'hr-offboarding',
  async (job) => {
    const { offboardingId } = job.data

    const record = await db.query.offboardings.findFirst({ where: eq(offboardings.id, offboardingId) })
    if (!record || record.status !== 'approved') return

    await db.update(offboardings)
      .set({ status: 'completed', updatedAt: new Date() })
      .where(eq(offboardings.id, offboardingId))

    console.log(`[offboarding] completed offboarding ${offboardingId}`)
  },
  { connection: connection as any },
)

offboardingWorker.on('failed', (job, err) => {
  console.error(`[offboarding] job ${job?.id} failed: ${err.message}`)
})
