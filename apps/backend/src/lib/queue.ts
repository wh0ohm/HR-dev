import IORedis from 'ioredis'
import { Queue } from 'bullmq'
import { env } from './env'

const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: true })

export const emailQueue = new Queue('hr-emails', { connection: connection as any })

export type EmailJobData = {
  to: string
  subject: string
  html: string
}

export const offboardingQueue = new Queue('hr-offboarding', { connection: connection as any })

export type OffboardingJobData = {
  offboardingId: string
  userId: string
}

export const kpiCycleQueue = new Queue('hr-kpi', { connection: connection as any })
