import { db } from '@/db'
import { auditLogs } from '@/db/schema'
import type { InferInsertModel } from 'drizzle-orm'

type AuditEntry = Omit<InferInsertModel<typeof auditLogs>, 'id' | 'createdAt'>

export async function writeAuditLog(entry: AuditEntry) {
  await db.insert(auditLogs).values(entry)
}
