import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  numeric,
  timestamp,
  date,
  jsonb,
  unique,
  index,
  primaryKey,
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

// ─── Enums ────────────────────────────────────────────────────────────────────

export const kpiTypeEnum = pgEnum('kpi_type', ['main', 'secondary', 'core'])

export const submissionStatusEnum = pgEnum('submission_status', [
  'draft',
  'submitted',
  'approved',
  'disapproved',
  'graded',
])

export const gradeEnum = pgEnum('grade', ['A', 'B', 'C', 'D', 'F'])

export const offboardingStatusEnum = pgEnum('offboarding_status', [
  'pending_disposition',
  'disposition_done',
  'approved',
  'completed',
  'cancelled',
])

export const emailDispositionTypeEnum = pgEnum('email_disposition_type', [
  'delete_all',
  'forward_to',
])

export const forwardDurationEnum = pgEnum('forward_duration', [
  '30_days',
  '60_days',
  '90_days',
  'until_stopped',
])

export const notificationTypeEnum = pgEnum('notification_type', [
  'kpi_submitted',
  'kpi_approved',
  'kpi_disapproved',
  'kpi_graded',
  'kpi_deadline_reminder',
  'kpi_cycle_activated',
  'offboarding_request',
  'offboarding_disposition_needed',
  'offboarding_approved',
  'offboarding_cancelled',
  'onboarding_approved',
  'account_locked',
  'service_provisioning',
  'general',
])

export const auditActionEnum = pgEnum('audit_action', [
  'login',
  'logout',
  'login_failed',
  'account_locked',
  'kpi_draft_saved',
  'kpi_submitted',
  'kpi_approved',
  'kpi_disapproved',
  'kpi_graded',
  'kpi_finalized',
  'employee_created',
  'employee_updated',
  'employee_transferred',
  'employee_report_to_changed',
  'employee_role_changed',
  'employee_deactivated',
  'employee_reactivated',
  'onboarding_created',
  'onboarding_approved',
  'offboarding_created',
  'offboarding_disposition_submitted',
  'offboarding_approved',
  'offboarding_cancelled',
  'kpi_cycle_created',
  'kpi_cycle_updated',
  'kpi_cycle_activated',
  'core_kpi_updated',
  'service_owner_updated',
  'kpi_reopened',
  'grade_quota_applied',
  'role_created',
  'role_updated',
  'role_deleted',
  'role_permissions_updated',
])

// ─── Departments ──────────────────────────────────────────────────────────────

export const departments = pgTable('departments', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

// ─── Roles ────────────────────────────────────────────────────────────────────

export const roles = pgTable('roles', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull().unique(),
  description: text('description'),
  isSystem: boolean('is_system').default(false).notNull(),
  createdBy: uuid('created_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

// ─── Features ─────────────────────────────────────────────────────────────────

export const features = pgTable('features', {
  id: uuid('id').primaryKey().defaultRandom(),
  key: varchar('key', { length: 100 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  group: varchar('group', { length: 100 }).notNull(),
  description: text('description'),
})

// ─── Role Permissions ─────────────────────────────────────────────────────────

export const rolePermissions = pgTable('role_permissions', {
  roleId: uuid('role_id').references(() => roles.id, { onDelete: 'cascade' }).notNull(),
  featureId: uuid('feature_id').references(() => features.id, { onDelete: 'cascade' }).notNull(),
}, (t) => [
  primaryKey({ columns: [t.roleId, t.featureId] }),
])

// ─── Users ────────────────────────────────────────────────────────────────────

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  roleId: uuid('role_id').references(() => roles.id),
  departmentId: uuid('department_id').references(() => departments.id),
  reportToId: uuid('report_to_id'),
  position: varchar('position', { length: 255 }),
  phone: varchar('phone', { length: 50 }),
  startDate: date('start_date'),
  isActive: boolean('is_active').default(true).notNull(),
  isLocked: boolean('is_locked').default(false).notNull(),
  failedAttempts: integer('failed_attempts').default(0).notNull(),
  microsoftId: varchar('microsoft_id', { length: 255 }).unique(),
  avatarUrl: varchar('avatar_url', { length: 500 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

// ─── KPI Cycles ───────────────────────────────────────────────────────────────

export const kpiCycles = pgTable('kpi_cycles', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  isActive: boolean('is_active').default(false).notNull(),
  half: varchar('half', { length: 20 }),
  createdBy: uuid('created_by').references(() => users.id).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

// ─── Core KPI Templates ───────────────────────────────────────────────────────

export const coreKpiTemplates = pgTable('core_kpi_templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  taskName: varchar('task_name', { length: 500 }).notNull(),
  description: text('description'),
  order: integer('order').notNull().unique(),
  isActive: boolean('is_active').default(true).notNull(),
  updatedBy: uuid('updated_by').references(() => users.id),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

// ─── KPI Submissions ──────────────────────────────────────────────────────────

export const kpiSubmissions = pgTable('kpi_submissions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  cycleId: uuid('cycle_id').references(() => kpiCycles.id).notNull(),
  status: submissionStatusEnum('status').default('draft').notNull(),
  submittedAt: timestamp('submitted_at'),
  approvedAt: timestamp('approved_at'),
  approvedBy: uuid('approved_by').references(() => users.id),
  managerComment: text('manager_comment'),
  finalScore: integer('final_score'),
  finalGrade: gradeEnum('final_grade'),
  secondaryGraderAssignedTo: uuid('secondary_grader_assigned_to').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [
  unique().on(t.userId, t.cycleId),
])

// ─── KPI Tasks ────────────────────────────────────────────────────────────────

export const kpiTasks = pgTable('kpi_tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  submissionId: uuid('submission_id').references(() => kpiSubmissions.id, { onDelete: 'cascade' }).notNull(),
  kpiType: kpiTypeEnum('kpi_type').notNull(),
  taskName: varchar('task_name', { length: 500 }).notNull(),
  description: text('description'),
  expectedGrade: gradeEnum('expected_grade'),
  actualGrade: gradeEnum('actual_grade'),
  graderGrade: gradeEnum('grader_grade'),
  managerComment: text('manager_comment'),
  coreTemplateId: uuid('core_template_id').references(() => coreKpiTemplates.id),
  order: integer('order').default(0).notNull(),
  weight: integer('weight').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

// ─── Grade Thresholds ─────────────────────────────────────────────────────────

export const gradeThresholds = pgTable('grade_thresholds', {
  id: uuid('id').primaryKey().defaultRandom(),
  cycleId: uuid('cycle_id').references(() => kpiCycles.id, { onDelete: 'cascade' }).notNull(),
  grade: gradeEnum('grade').notNull(),
  minScore: numeric('min_score', { precision: 4, scale: 2 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [
  unique().on(t.cycleId, t.grade),
])

// ─── Grade Quotas ─────────────────────────────────────────────────────────────

export const gradeQuotas = pgTable('grade_quotas', {
  id: uuid('id').primaryKey().defaultRandom(),
  cycleId: uuid('cycle_id').references(() => kpiCycles.id, { onDelete: 'cascade' }).notNull(),
  grade: gradeEnum('grade').notNull(),
  maxCount: integer('max_count').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [
  unique().on(t.cycleId, t.grade),
])

// ─── On-Boarding ──────────────────────────────────────────────────────────────

export const onboardings = pgTable('onboardings', {
  id: uuid('id').primaryKey().defaultRandom(),
  newUserName: varchar('new_user_name', { length: 255 }).notNull(),
  newUserEmail: varchar('new_user_email', { length: 255 }).notNull(),
  position: varchar('position', { length: 255 }).notNull(),
  departmentId: uuid('department_id').references(() => departments.id).notNull(),
  roleId: uuid('role_id').references(() => roles.id),
  reportToId: uuid('report_to_id').references(() => users.id).notNull(),
  startDate: date('start_date').notNull(),
  services: text('services').array().notNull().default(['company_email']),
  status: varchar('status', { length: 50 }).default('pending').notNull(),
  approvedBy: uuid('approved_by').references(() => users.id),
  approvedAt: timestamp('approved_at'),
  createdBy: uuid('created_by').references(() => users.id).notNull(),
  createdUserId: uuid('created_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

// ─── Off-Boarding ─────────────────────────────────────────────────────────────

export const offboardings = pgTable('offboardings', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  lastWorkingDate: date('last_working_date').notNull(),
  reason: text('reason').notNull(),
  handoverToId: uuid('handover_to_id').references(() => users.id),
  status: offboardingStatusEnum('status').default('pending_disposition').notNull(),
  approvedBy: uuid('approved_by').references(() => users.id),
  approvedAt: timestamp('approved_at'),
  createdBy: uuid('created_by').references(() => users.id).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

// ─── Email Dispositions ───────────────────────────────────────────────────────

export const emailDispositions = pgTable('email_dispositions', {
  id: uuid('id').primaryKey().defaultRandom(),
  offboardingId: uuid('offboarding_id').references(() => offboardings.id).notNull().unique(),
  dispositionType: emailDispositionTypeEnum('disposition_type').notNull(),
  forwardToId: uuid('forward_to_id').references(() => users.id),
  forwardDuration: forwardDurationEnum('forward_duration'),
  managerNote: text('manager_note'),
  submittedBy: uuid('submitted_by').references(() => users.id).notNull(),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
})

// ─── Service Owners ───────────────────────────────────────────────────────────

export const serviceOwners = pgTable('service_owners', {
  service: varchar('service', { length: 100 }).primaryKey(),
  ownerId: uuid('owner_id').references(() => users.id).notNull(),
  icon: varchar('icon', { length: 50 }),
  updatedBy: uuid('updated_by').references(() => users.id),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

// ─── Notifications ────────────────────────────────────────────────────────────

export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  type: notificationTypeEnum('type').notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  relatedEntityType: varchar('related_entity_type', { length: 100 }),
  relatedEntityId: uuid('related_entity_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  index('notifications_user_id_idx').on(t.userId),
  index('notifications_is_read_idx').on(t.isRead),
])

// ─── Audit Logs ───────────────────────────────────────────────────────────────

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id),
  action: auditActionEnum('action').notNull(),
  entityType: varchar('entity_type', { length: 100 }),
  entityId: uuid('entity_id'),
  before: jsonb('before'),
  after: jsonb('after'),
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (t) => [
  index('audit_logs_user_id_idx').on(t.userId),
  index('audit_logs_action_idx').on(t.action),
  index('audit_logs_created_at_idx').on(t.createdAt),
])

// ─── Relations ────────────────────────────────────────────────────────────────

export const rolesRelations = relations(roles, ({ many }) => ({
  users: many(users),
  permissions: many(rolePermissions),
}))

export const featuresRelations = relations(features, ({ many }) => ({
  permissions: many(rolePermissions),
}))

export const rolePermissionsRelations = relations(rolePermissions, ({ one }) => ({
  role: one(roles, { fields: [rolePermissions.roleId], references: [roles.id] }),
  feature: one(features, { fields: [rolePermissions.featureId], references: [features.id] }),
}))

export const usersRelations = relations(users, ({ one, many }) => ({
  role: one(roles, { fields: [users.roleId], references: [roles.id] }),
  department: one(departments, { fields: [users.departmentId], references: [departments.id] }),
  reportTo: one(users, { fields: [users.reportToId], references: [users.id], relationName: 'reportTo' }),
  directReports: many(users, { relationName: 'reportTo' }),
  kpiSubmissions: many(kpiSubmissions),
  notifications: many(notifications),
}))

export const kpiSubmissionsRelations = relations(kpiSubmissions, ({ one, many }) => ({
  user: one(users, { fields: [kpiSubmissions.userId], references: [users.id] }),
  cycle: one(kpiCycles, { fields: [kpiSubmissions.cycleId], references: [kpiCycles.id] }),
  approvedByUser: one(users, { fields: [kpiSubmissions.approvedBy], references: [users.id] }),
  secondaryGrader: one(users, { fields: [kpiSubmissions.secondaryGraderAssignedTo], references: [users.id], relationName: 'secondaryGrader' }),
  tasks: many(kpiTasks),
}))

export const kpiTasksRelations = relations(kpiTasks, ({ one }) => ({
  submission: one(kpiSubmissions, { fields: [kpiTasks.submissionId], references: [kpiSubmissions.id] }),
  coreTemplate: one(coreKpiTemplates, { fields: [kpiTasks.coreTemplateId], references: [coreKpiTemplates.id] }),
}))

export const onboardingsRelations = relations(onboardings, ({ one }) => ({
  department: one(departments, { fields: [onboardings.departmentId], references: [departments.id] }),
  role: one(roles, { fields: [onboardings.roleId], references: [roles.id] }),
  reportTo: one(users, { fields: [onboardings.reportToId], references: [users.id], relationName: 'onboarding_reportTo' }),
  createdByUser: one(users, { fields: [onboardings.createdBy], references: [users.id], relationName: 'onboarding_createdBy' }),
  approvedByUser: one(users, { fields: [onboardings.approvedBy], references: [users.id], relationName: 'onboarding_approvedBy' }),
}))

export const offboardingsRelations = relations(offboardings, ({ one }) => ({
  user: one(users, { fields: [offboardings.userId], references: [users.id] }),
  handoverTo: one(users, { fields: [offboardings.handoverToId], references: [users.id] }),
  createdByUser: one(users, { fields: [offboardings.createdBy], references: [users.id] }),
  emailDisposition: one(emailDispositions),
}))

export const emailDispositionsRelations = relations(emailDispositions, ({ one }) => ({
  offboarding: one(offboardings, { fields: [emailDispositions.offboardingId], references: [offboardings.id] }),
  forwardTo: one(users, { fields: [emailDispositions.forwardToId], references: [users.id] }),
  submittedByUser: one(users, { fields: [emailDispositions.submittedBy], references: [users.id] }),
}))

export const serviceOwnersRelations = relations(serviceOwners, ({ one }) => ({
  owner: one(users, { fields: [serviceOwners.ownerId], references: [users.id] }),
  updatedByUser: one(users, { fields: [serviceOwners.updatedBy], references: [users.id] }),
}))

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, { fields: [auditLogs.userId], references: [users.id] }),
}))

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
}))

export const gradeThresholdsRelations = relations(gradeThresholds, ({ one }) => ({
  cycle: one(kpiCycles, { fields: [gradeThresholds.cycleId], references: [kpiCycles.id] }),
}))

export const gradeQuotasRelations = relations(gradeQuotas, ({ one }) => ({
  cycle: one(kpiCycles, { fields: [gradeQuotas.cycleId], references: [kpiCycles.id] }),
}))
