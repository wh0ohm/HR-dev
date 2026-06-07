import { Elysia } from 'elysia'
import { authMiddleware } from '@/middleware/auth'
import { db } from '@/db'
import { notifications } from '@/db/schema'
import { eq, and, desc } from 'drizzle-orm'

export const notificationRoutes = new Elysia({ prefix: '/notifications' })
  .use(authMiddleware)

  // GET /notifications — all notifications for current user
  .get('/', async ({ authUser }) => {
    return db.query.notifications.findMany({
      where: eq(notifications.userId, authUser.id),
      orderBy: [desc(notifications.createdAt)],
    })
  })

  // PATCH /notifications/:id/read — mark one as read
  .patch('/:id/read', async ({ authUser, params }) => {
    const [updated] = await db.update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, params.id), eq(notifications.userId, authUser.id)))
      .returning()
    return updated ?? { ok: true }
  })

  // POST /notifications/read-all — mark all as read
  .post('/read-all', async ({ authUser }) => {
    await db.update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, authUser.id), eq(notifications.isRead, false)))
    return { ok: true }
  })

  // DELETE /notifications/clear — delete all read notifications
  .delete('/clear', async ({ authUser }) => {
    await db.delete(notifications)
      .where(and(eq(notifications.userId, authUser.id), eq(notifications.isRead, true)))
    return { ok: true }
  })
