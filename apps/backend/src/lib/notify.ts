import { db } from '@/db'
import { notifications } from '@/db/schema'
import { wsPublish } from './ws'
import type { InferInsertModel } from 'drizzle-orm'

type NotificationInsert = Omit<InferInsertModel<typeof notifications>, 'id' | 'createdAt' | 'isRead'>

export async function notify(data: NotificationInsert): Promise<void> {
  const [record] = await db.insert(notifications).values({ ...data, isRead: false }).returning()
  if (record) wsPublish(`user:${data.userId}`, { type: 'notification', payload: record })
}

export async function notifyMany(items: NotificationInsert[]): Promise<void> {
  if (items.length === 0) return
  const records = await db.insert(notifications).values(items.map(d => ({ ...d, isRead: false }))).returning()
  records.forEach(r => wsPublish(`user:${r.userId}`, { type: 'notification', payload: r }))
}
