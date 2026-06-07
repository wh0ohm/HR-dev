import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { jwt } from '@elysiajs/jwt'
import { cookie } from '@elysiajs/cookie'
import { authRoutes } from './routes/auth'
import { kpiRoutes } from './routes/kpi'
import { hrRoutes } from './routes/hr'
import { employeeRoutes } from './routes/employees'
import { notificationRoutes } from './routes/notifications'
import { adminRoutes } from './routes/admin'
import { rbacRoutes } from './routes/rbac'
import { env } from './lib/env'
import { setWsServer } from './lib/ws'
import { db } from './db'
import { users, roles } from './db/schema'
import { eq } from 'drizzle-orm'
import { emailWorker } from './workers/email'
import { offboardingWorker } from './workers/offboarding'
import { kpiCycleWorker, runCycleActivationCheck } from './workers/kpi-cycle'
import { kpiCycleQueue } from './lib/queue'

const app = new Elysia()
  .use(cors({
    origin: env.APP_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }))

  // Register jwt + cookie at app level so WebSocket handler can access them
  .use(jwt({ name: 'jwt', secret: env.JWT_SECRET, exp: '60m' } as Parameters<typeof jwt>[0]))
  .use(cookie())

  .get('/health', () => ({ status: 'ok', timestamp: new Date().toISOString() }))

  // WebSocket endpoint — authenticated pub/sub per user + role
  .ws('/ws', {
    async open(ws) {
      try {
        const d = ws.data as Record<string, unknown>
        const cookieJar = d['cookie'] as Record<string, { value?: string }> | undefined
        const token = cookieJar?.['auth_token']?.value
        if (!token) { ws.close(1008, 'Unauthorized'); return }

        const jwtPlugin = d['jwt'] as { verify: (token: string) => Promise<Record<string, unknown> | false | null> }
        const payload = await jwtPlugin.verify(token)
        if (!payload || typeof payload['sub'] !== 'string') { ws.close(1008, 'Invalid token'); return }

        const user = await db.query.users.findFirst({
          where: eq(users.id, payload['sub']),
          with: { role: true },
        })
        if (!user || !user.isActive || user.isLocked) { ws.close(1008, 'Forbidden'); return }

        ws.subscribe(`user:${user.id}`)
        ws.subscribe(`role:${user.role.name}`)
      } catch {
        ws.close(1008, 'Error')
      }
    },
  })

  .use(authRoutes)
  .use(kpiRoutes)
  .use(hrRoutes)
  .use(employeeRoutes)
  .use(notificationRoutes)
  .use(adminRoutes)
  .use(rbacRoutes)

  // Global error handler
  .onError(({ error, set }) => {
    const message = error instanceof Error ? error.message : 'Internal server error'

    if (message === 'Not authenticated' || message === 'Invalid token' || message === 'Unauthorized') {
      set.status = 401
      return { error: message }
    }
    if (message === 'Forbidden') {
      set.status = 403
      return { error: message }
    }

    console.error('[Error]', error)
    set.status = 500
    return { error: 'Internal server error' }
  })

  .listen(3000)

// Wire WebSocket publish to the live server
setWsServer(app.server as Parameters<typeof setWsServer>[0])

// Keep worker references alive
void emailWorker
void offboardingWorker
void kpiCycleWorker

// Schedule daily cycle activation check + run once on startup
kpiCycleQueue.add('check-cycle-activation', {}, {
  repeat: { pattern: '0 0 * * *' },
  removeOnComplete: true,
  removeOnFail: false,
}).catch(err => console.error('[kpi-cycle] failed to schedule cron:', err))

runCycleActivationCheck().catch(err => console.error('[kpi-cycle] startup check failed:', err))

console.log(`Backend running at http://localhost:${app.server?.port}`)
