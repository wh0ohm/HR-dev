import IORedis from 'ioredis'
import { Worker } from 'bullmq'
import { env } from '@/lib/env'
import type { EmailJobData } from '@/lib/queue'

const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null })

export const emailWorker = new Worker<EmailJobData>(
  'hr-emails',
  async (job) => {
    if (!env.RESEND_API_KEY) {
      console.log(`[email] No RESEND_API_KEY — skipping email to ${job.data.to}`)
      return
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.FROM_EMAIL,
        to: job.data.to,
        subject: job.data.subject,
        html: job.data.html,
      }),
    })

    if (!res.ok) {
      const body = await res.text()
      throw new Error(`Resend ${res.status}: ${body}`)
    }
  },
  { connection: connection as any },
)

emailWorker.on('failed', (job, err) => {
  console.error(`[email] job ${job?.id} failed: ${err.message}`)
})
