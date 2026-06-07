import { db } from './index'
import {
  departments,
  users,
  roles,
  features,
  rolePermissions,
  coreKpiTemplates,
  serviceOwners,
  kpiCycles,
} from './schema'
import { eq, inArray } from 'drizzle-orm'

async function seed() {
  console.log('Seeding database...')

  // ── Departments ─────────────────────────────────────────────────────────────
  const deptRows = await db.insert(departments).values([
    { name: 'Engineering' },
    { name: 'Human Resources' },
    { name: 'Finance' },
    { name: 'Marketing' },
    { name: 'Operations' },
    { name: 'Product' },
    { name: 'Sales' },
    { name: 'Legal' },
    { name: 'Executive' },
  ]).onConflictDoNothing().returning()

  console.log(`Inserted ${deptRows.length} departments`)

  const getDept = async (name: string) =>
    (await db.query.departments.findFirst({ where: eq(departments.name, name) }))!

  const eng  = await getDept('Engineering')
  const hr   = await getDept('Human Resources')
  const exec = await getDept('Executive')
  const prod = await getDept('Product')
  const mkt  = await getDept('Marketing')

  // ── Roles ───────────────────────────────────────────────────────────────────
  const roleRows = await db.insert(roles).values([
    { name: 'admin',   description: 'Full system access',             isSystem: true },
    { name: 'hr',      description: 'Human resources management',     isSystem: true },
    { name: 'manager', description: 'Team/department management',     isSystem: true },
    { name: 'user',    description: 'Standard employee',              isSystem: true },
  ]).onConflictDoNothing().returning()

  console.log(`Inserted ${roleRows.length} roles`)

  const getRole = async (name: string) =>
    (await db.query.roles.findFirst({ where: eq(roles.name, name) }))!

  const adminRole   = await getRole('admin')
  const hrRole      = await getRole('hr')
  const managerRole = await getRole('manager')
  const userRole    = await getRole('user')

  // ── Features ─────────────────────────────────────────────────────────────────
  const featureRows = await db.insert(features).values([
    { key: 'kpi.submit',           name: 'ส่ง KPI',                   group: 'KPI',          description: 'Submit own KPI' },
    { key: 'kpi.approve',          name: 'อนุมัติ KPI (Manager)',      group: 'KPI',          description: 'Approve team KPI submissions' },
    { key: 'kpi.grade_core',       name: 'ให้คะแนน Secondary Grade',   group: 'KPI',          description: 'Grade as assigned secondary grader' },
    { key: 'kpi.view_all',         name: 'ดู KPI ทุกคน',               group: 'KPI',          description: 'View all KPI submissions' },
    { key: 'kpi.manage_cycle',     name: 'จัดการ KPI Cycle',           group: 'KPI',          description: 'Create and manage KPI cycles' },
    { key: 'kpi.manage_templates', name: 'จัดการ Core KPI Templates',  group: 'KPI',          description: 'Edit core KPI template tasks' },
    { key: 'onboarding.create',    name: 'สร้าง Onboarding Request',   group: 'Onboarding',   description: 'Create new hire onboarding requests' },
    { key: 'onboarding.approve',   name: 'อนุมัติ Onboarding',         group: 'Onboarding',   description: 'Approve onboarding requests' },
    { key: 'onboarding.view_all',  name: 'ดู Onboarding ทั้งหมด',      group: 'Onboarding',   description: 'View all onboarding records' },
    { key: 'offboarding.create',   name: 'สร้าง Offboarding Request',  group: 'Offboarding',  description: 'Create employee offboarding requests' },
    { key: 'offboarding.approve',  name: 'อนุมัติ Offboarding',        group: 'Offboarding',  description: 'Approve offboarding requests' },
    { key: 'offboarding.view_all', name: 'ดู Offboarding ทั้งหมด',     group: 'Offboarding',  description: 'View all offboarding records' },
    { key: 'service_owner.manage', name: 'จัดการ Service Owners',      group: 'IT',           description: 'Manage IT service owner assignments' },
    { key: 'user.manage',          name: 'จัดการข้อมูล Users',         group: 'Admin',        description: 'Create and manage user accounts' },
    { key: 'role.manage',          name: 'จัดการ Roles & Permissions', group: 'Admin',        description: 'Manage roles and feature permissions' },
    { key: 'audit_log.view',       name: 'ดู Audit Logs',              group: 'Admin',        description: 'View system audit logs' },
    { key: 'analytics.export_csv', name: 'Export Analytics CSV',       group: 'Analytics',    description: 'Export KPI analytics data as CSV' },
    { key: 'nav.my_team',           name: 'เมนู My Team',               group: 'Navigation',   description: 'Show My Team link in sidebar' },
    { key: 'nav.employees',         name: 'เมนู Employees',             group: 'Navigation',   description: 'Show Employees link in sidebar' },
    { key: 'nav.grading',           name: 'เมนู Grade Roster',          group: 'Navigation',   description: 'Show Grade Roster link in sidebar' },
    { key: 'nav.dashboard',         name: 'เมนู Dashboard',             group: 'Navigation',   description: 'Show Dashboard in sidebar' },
    { key: 'nav.kpi',               name: 'เมนู My KPI',                group: 'Navigation',   description: 'Show My KPI in sidebar' },
    { key: 'nav.history',           name: 'เมนู History',               group: 'Navigation',   description: 'Show History in sidebar' },
    { key: 'nav.secondary_grading', name: 'เมนู Secondary Grading',     group: 'Navigation',   description: 'Show Secondary Grading in sidebar' },
    { key: 'nav.submissions',       name: 'เมนู All Submissions',       group: 'Navigation',   description: 'Show All Submissions in sidebar' },
    { key: 'nav.onboarding',        name: 'เมนู Onboard',               group: 'Navigation',   description: 'Show Onboard in sidebar' },
    { key: 'nav.offboarding',       name: 'เมนู Offboard',              group: 'Navigation',   description: 'Show Offboard in sidebar' },
    { key: 'nav.core_kpi',          name: 'เมนู Core Tasks',            group: 'Navigation',   description: 'Show Core Tasks in sidebar' },
    { key: 'nav.cycles',            name: 'เมนู KPI Cycles',            group: 'Navigation',   description: 'Show KPI Cycles in sidebar' },
    { key: 'nav.services',          name: 'เมนู Service Configuration', group: 'Navigation',   description: 'Show Service Config in sidebar' },
    { key: 'nav.roles',             name: 'เมนู Roles & Permissions',   group: 'Navigation',   description: 'Show Roles & Permissions in sidebar' },
    { key: 'nav.audit',             name: 'เมนู Audit Log',             group: 'Navigation',   description: 'Show Audit Log in sidebar' },
  ]).onConflictDoNothing().returning()

  console.log(`Inserted ${featureRows.length} features`)

  // Resolve all feature IDs by key
  const allFeatures = await db.select().from(features)
  const featById = new Map(allFeatures.map(f => [f.key, f.id]))
  const feat = (key: string) => featById.get(key)!

  // ── Role Permissions ─────────────────────────────────────────────────────────
  const allFeatureIds = allFeatures.map(f => f.id)

  const hrFeatureKeys = [
    // functional (API guards)
    'kpi.view_all', 'kpi.grade_core', 'kpi.manage_cycle', 'kpi.manage_templates',
    'onboarding.create', 'onboarding.approve', 'onboarding.view_all',
    'offboarding.create', 'offboarding.approve', 'offboarding.view_all',
    'service_owner.manage', 'user.manage', 'role.manage', 'audit_log.view', 'analytics.export_csv',
    // nav keys
    'nav.dashboard', 'nav.my_team', 'nav.employees',
    'nav.submissions', 'nav.onboarding', 'nav.offboarding',
    'nav.grading', 'nav.core_kpi', 'nav.cycles',
    'nav.services', 'nav.roles', 'nav.audit',
  ]
  const managerFeatureKeys = [
    // functional (API guards)
    'kpi.submit', 'kpi.approve', 'kpi.grade_core',
    'onboarding.create', 'offboarding.create', 'offboarding.view_all',
    // nav keys
    'nav.dashboard', 'nav.kpi', 'nav.history',
    'nav.my_team', 'nav.secondary_grading', 'nav.employees',
  ]
  const userFeatureKeys = [
    // functional (API guards)
    'kpi.submit', 'kpi.grade_core',
    // nav keys
    'nav.dashboard', 'nav.kpi', 'nav.history', 'nav.secondary_grading',
  ]

  const permValues = [
    // admin gets all features
    ...allFeatureIds.map(fId => ({ roleId: adminRole.id, featureId: fId })),
    // hr
    ...hrFeatureKeys.map(k => ({ roleId: hrRole.id, featureId: feat(k) })),
    // manager
    ...managerFeatureKeys.map(k => ({ roleId: managerRole.id, featureId: feat(k) })),
    // user
    ...userFeatureKeys.map(k => ({ roleId: userRole.id, featureId: feat(k) })),
  ]

  const permRows = await db.insert(rolePermissions).values(permValues).onConflictDoNothing().returning()
  console.log(`Inserted ${permRows.length} role permissions`)

  // ── Users ────────────────────────────────────────────────────────────────────
  const sampleUsers = [
    { email: 'admin@company.co.th',   name: 'System Admin',    roleId: adminRole.id,   position: 'IT Administrator',       departmentId: exec.id },
    { email: 'hr@company.co.th',      name: 'Naree Prasert',   roleId: hrRole.id,      position: 'HR Manager',             departmentId: hr.id   },
    { email: 'manager@company.co.th', name: 'James Holloway',  roleId: managerRole.id, position: 'Engineering Manager',    departmentId: eng.id  },
    { email: 'user@company.co.th',    name: 'Somporn Kaewpet', roleId: userRole.id,    position: 'Software Engineer',      departmentId: eng.id  },
    { email: 'pm@company.co.th',      name: 'Beatriz Almeida', roleId: managerRole.id, position: 'Head of Product',        departmentId: prod.id },
    { email: 'mkt@company.co.th',     name: 'Olivia Park',     roleId: userRole.id,    position: 'Marketing Specialist',   departmentId: mkt.id  },
    { email: 'lead@company.co.th',    name: 'Dana Chen',       roleId: userRole.id,    position: 'Senior Engineer (Lead)', departmentId: eng.id  },
  ]

  const insertedUsers = await db.insert(users).values(
    sampleUsers.map(u => ({ ...u, isActive: true, isLocked: false, failedAttempts: 0 }))
  ).onConflictDoNothing().returning()

  console.log(`Inserted ${insertedUsers.length} sample users`)

  const getUser = async (email: string) =>
    (await db.query.users.findFirst({ where: eq(users.email, email) }))!

  const admin   = await getUser('admin@company.co.th')
  const manager = await getUser('manager@company.co.th')
  const lead    = await getUser('lead@company.co.th')

  await db.update(users).set({ reportToId: lead.id    }).where(eq(users.email, 'user@company.co.th'))
  await db.update(users).set({ reportToId: manager.id }).where(eq(users.email, 'lead@company.co.th'))
  await db.update(users).set({ reportToId: admin.id   }).where(eq(users.email, 'manager@company.co.th'))
  await db.update(users).set({ reportToId: admin.id   }).where(eq(users.email, 'hr@company.co.th'))

  // ── Core KPI Templates ───────────────────────────────────────────────────────
  const coreRows = await db.insert(coreKpiTemplates).values([
    { taskName: 'Company Values Alignment',     description: 'Demonstrate alignment with company core values in daily work',        order: 1, updatedBy: admin.id },
    { taskName: 'Attendance & Punctuality',     description: 'Maintain consistent attendance and punctuality standards',            order: 2, updatedBy: admin.id },
    { taskName: 'Team Collaboration',           description: 'Actively contribute to team goals and support colleagues',            order: 3, updatedBy: admin.id },
    { taskName: 'Continuous Learning',          description: 'Complete required training and seek skill development opportunities', order: 4, updatedBy: admin.id },
    { taskName: 'Compliance & Ethics',          description: 'Adhere to company policies, regulations, and ethical standards',     order: 5, updatedBy: admin.id },
    { taskName: 'Communication Effectiveness', description: 'Communicate clearly and professionally across all channels',          order: 6, updatedBy: admin.id },
  ]).onConflictDoNothing().returning()

  console.log(`Inserted ${coreRows.length} core KPI templates`)

  // ── Service Owners ───────────────────────────────────────────────────────────
  const serviceOwnerRows = await db.insert(serviceOwners).values([
    { service: 'company_email', ownerId: admin.id, updatedBy: admin.id },
    { service: 'hr_system',     ownerId: admin.id, updatedBy: admin.id },
    { service: 'flow',          ownerId: admin.id, updatedBy: admin.id },
    { service: 'webex',         ownerId: admin.id, updatedBy: admin.id },
  ]).onConflictDoNothing().returning()

  console.log(`Inserted ${serviceOwnerRows.length} service owners`)

  // ── KPI Cycles ───────────────────────────────────────────────────────────────
  const cycleRows = await db.insert(kpiCycles).values([
    {
      name: 'H1 2026',
      startDate: '2026-01-01',
      endDate: '2026-06-30',
      half: 'first_half',
      isActive: false,
      createdBy: admin.id,
    },
    {
      name: 'H2 2026',
      startDate: '2026-07-01',
      endDate: '2026-12-31',
      half: 'second_half',
      isActive: false,
      createdBy: admin.id,
    },
  ]).onConflictDoNothing().returning()

  console.log(`Inserted ${cycleRows.length} KPI cycles`)
  console.log('Seed complete.')
  process.exit(0)
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
