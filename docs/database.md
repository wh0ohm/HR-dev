# Database Schema Documentation

> **Project:** Internal HR & KPI Management System
> **Last Updated:** 2026-06-04
> **Database:** PostgreSQL

---

## Table of Contents

1. [Overview](#overview)
2. [Entity Relationship Summary](#entity-relationship-summary)
3. [Enums](#enums)
4. [Tables](#tables)
   - [departments](#departments)
   - [users](#users)
   - [roles](#roles)
   - [features](#features)
   - [role_permissions](#role_permissions)
   - [kpi_cycles](#kpi_cycles)
   - [core_kpi_templates](#core_kpi_templates)
   - [kpi_submissions](#kpi_submissions)
   - [kpi_tasks](#kpi_tasks)
   - [onboardings](#onboardings)
   - [offboardings](#offboardings)
   - [email_dispositions](#email_dispositions)
   - [service_owners](#service_owners)
   - [notifications](#notifications)
   - [audit_logs](#audit_logs)
5. [Relationships](#relationships)
6. [Design Notes](#design-notes)

---

## Overview

This schema supports an internal HR platform covering:

- **User & Organization Management** — departments, roles, reporting hierarchy
- **Role-Based Access Control** — HR-managed roles with granular feature permissions
- **KPI Lifecycle** — cycle configuration, employee submissions, task grading
- **HR Workflows** — onboarding and offboarding processes with approval flows
- **IT Service Handover** — email disposition and service ownership during offboarding
- **System Observability** — notifications and full audit trail

All primary keys use `uuid` type. Timestamps default to `now()` unless noted.

---

## Entity Relationship Summary

```
departments ──< users >── users (self-join: report_to_id)
users >── roles ──< role_permissions >── features
users ──< kpi_submissions >── kpi_cycles
kpi_submissions ──< kpi_tasks >── core_kpi_templates
users ──< onboardings
users ──< offboardings ──── email_dispositions
service_owners >── users
users ──< notifications
users ──< audit_logs
```

---

## Enums

### `kpi_status`
Tracks the lifecycle state of a KPI submission.

| Value | Description |
|-------|-------------|
| `draft` | Employee is still filling in tasks |
| `submitted` | Submitted for manager review |
| `approved` | Manager has approved the submission |
| `graded` | Core KPI grading is complete |
| `disapproved` | Returned to employee for revision |

### `kpi_type_enum`
Categorizes a KPI task within a submission.

| Value | Description |
|-------|-------------|
| `main` | Primary job responsibilities |
| `secondary` | Supporting or stretch goals |
| `core` | Company-wide mandatory KPIs (linked to `core_kpi_templates`) |

### `final_grade_enum`
Standard letter grade assigned after full evaluation.

| Value | Meaning |
|-------|---------|
| `A` | Exceptional |
| `B` | Above expectations |
| `C` | Meets expectations |
| `D` | Below expectations |
| `F` | Unsatisfactory |

### `offboarding_status`
Tracks progress through the offboarding workflow.

| Value | Description |
|-------|-------------|
| `pending_disposition` | Waiting for email disposition decision |
| `disposition_done` | Email disposition has been submitted |
| `approved` | Offboarding approved by HR/admin |
| `completed` | All steps fully completed |

---

## Tables

---

### `departments`

Organizational units that users belong to.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `name` | varchar(255) | UNIQUE, NOT NULL | Department name |
| `created_at` | timestamp | DEFAULT `now()` | Record creation time |

---

### `users`

Central table for all system users (employees and admins). Supports self-join hierarchy and Microsoft SSO integration.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `email` | varchar(255) | UNIQUE, NOT NULL | Must end with `@company.co.th` |
| `name` | varchar(255) | — | Full display name |
| `role_id` | uuid | FK → roles.id, NOT NULL | Assigned RBAC role |
| `department_id` | uuid | FK → departments.id | User's department |
| `report_to_id` | uuid | FK → users.id | Direct manager (self-join) |
| `position` | varchar(255) | — | Job title |
| `phone` | varchar(50) | — | Contact number |
| `start_date` | date | — | Employment start date |
| `is_active` | boolean | DEFAULT true | Soft-delete / active status |
| `is_locked` | boolean | DEFAULT false | Account locked due to failed logins |
| `failed_attempts` | integer | DEFAULT 0 | Consecutive failed login count |
| `microsoft_id` | varchar(255) | UNIQUE | Azure AD / Microsoft SSO ID |
| `avatar_url` | varchar(500) | — | Profile picture URL |

**Notes:**
- `is_locked` should be set to `true` when `failed_attempts` exceeds the configured threshold.
- `report_to_id` is nullable for top-level users (e.g., CEO).
- `role_id` replaces the old `users_role` enum. The 4 seed roles (admin, hr, manager, user) map to the original enum values.

---

### `roles`

HR-managed roles that can be assigned to users. Seeded with 4 default roles on first deploy.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `name` | varchar(255) | UNIQUE, NOT NULL | Role display name (e.g., "HR Staff") |
| `description` | text | — | What this role is for |
| `is_system` | boolean | DEFAULT false | `true` for seed roles; prevents deletion |
| `created_by` | uuid | FK → users.id | Who created this role (nullable for seed roles) |
| `created_at` | timestamp | DEFAULT `now()` | Record creation time |

**Seed data (inserted on first deploy):**

| name | description | is_system |
|------|-------------|-----------|
| `admin` | Full system access | true |
| `hr` | Human resources management | true |
| `manager` | Team/department management | true |
| `user` | Standard employee | true |

**Notes:**
- Rows with `is_system = true` cannot be deleted.
- HR can create additional custom roles and assign any features to them.

---

### `features`

Developer-managed catalog of all features in the system. HR assigns these to roles but cannot add or remove entries.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `key` | varchar(100) | UNIQUE, NOT NULL | Machine-readable identifier (e.g., `kpi.submit`) |
| `name` | varchar(255) | NOT NULL | Human-readable label (e.g., "ส่ง KPI") |
| `group` | varchar(100) | NOT NULL | Feature group for UI grouping (e.g., `KPI`, `Onboarding`) |
| `description` | text | — | What this feature allows |

**Seed data:**

| key | name | group |
|-----|------|-------|
| `kpi.submit` | ส่ง KPI | KPI |
| `kpi.approve` | อนุมัติ KPI (Manager) | KPI |
| `kpi.grade_core` | ให้คะแนน Core KPI | KPI |
| `kpi.view_all` | ดู KPI ทุกคน | KPI |
| `kpi.manage_cycle` | จัดการ KPI Cycle | KPI |
| `kpi.manage_templates` | จัดการ Core KPI Templates | KPI |
| `onboarding.create` | สร้าง Onboarding Request | Onboarding |
| `onboarding.approve` | อนุมัติ Onboarding | Onboarding |
| `onboarding.view_all` | ดู Onboarding ทั้งหมด | Onboarding |
| `offboarding.create` | สร้าง Offboarding Request | Offboarding |
| `offboarding.approve` | อนุมัติ Offboarding | Offboarding |
| `offboarding.view_all` | ดู Offboarding ทั้งหมด | Offboarding |
| `service_owner.manage` | จัดการ Service Owners | IT |
| `user.manage` | จัดการข้อมูล Users | Admin |
| `role.manage` | จัดการ Roles & Permissions | Admin |
| `audit_log.view` | ดู Audit Logs | Admin |

---

### `role_permissions`

Many-to-many junction between roles and features. Each row grants a role access to one feature.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `role_id` | uuid | FK → roles.id, NOT NULL | Target role |
| `feature_id` | uuid | FK → features.id, NOT NULL | Granted feature |

**Constraints:**
- `PRIMARY KEY (role_id, feature_id)` — prevents duplicate grants

---

### `kpi_cycles`

Defines a KPI evaluation period (quarterly). Only one cycle may be active at a time.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `name` | varchar(255) | — | Display name (e.g., "Q1 2026") |
| `quarter` | integer | — | Quarter number: 1–4 |
| `year` | integer | — | Calendar year |
| `start_date` | date | — | Cycle evaluation start |
| `end_date` | date | — | Cycle evaluation end |
| `is_active` | boolean | — | Only one record may be `true` at a time |
| `created_by` | uuid | FK → users.id | User who created the cycle |

**Notes:**
- Enforce `is_active` uniqueness at the application layer or via a partial unique index: `CREATE UNIQUE INDEX ON kpi_cycles (is_active) WHERE is_active = true`.

---

### `core_kpi_templates`

Company-wide standard KPI tasks that appear in every employee's submission as `core` type tasks.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `task_name` | varchar(500) | — | Short name of the core KPI |
| `description` | text | — | Detailed description |
| `order` | integer | UNIQUE | Display/sort order |
| `is_active` | boolean | — | Whether this template is currently used |
| `updated_by` | uuid | FK → users.id | Last editor |

---

### `kpi_submissions`

One submission per user per cycle. Tracks approval status, final score, and grading assignment.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `user_id` | uuid | FK → users.id | Submitting employee |
| `cycle_id` | uuid | FK → kpi_cycles.id | Associated cycle |
| `status` | kpi_status | — | Current submission status |
| `submitted_at` | timestamp | — | When employee submitted |
| `approved_at` | timestamp | — | When manager approved |
| `approved_by` | uuid | FK → users.id | Approving manager |
| `manager_comment` | text | — | Overall manager feedback |
| `final_score` | integer | — | Aggregate numeric score |
| `final_grade` | final_grade_enum | — | A / B / C / D / F |
| `core_grader_assigned_to` | uuid | FK → users.id | HR/admin assigned to grade core KPIs |

**Indexes:**
- `UNIQUE (user_id, cycle_id)` — prevents duplicate submissions per cycle

---

### `kpi_tasks`

Individual task items within a submission. Supports three types: main, secondary, and core.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `submission_id` | uuid | FK → kpi_submissions.id | Parent submission (CASCADE DELETE) |
| `kpi_type` | kpi_type_enum | — | `main`, `secondary`, or `core` |
| `task_name` | varchar(500) | — | Task title |
| `description` | text | — | Task details / expectations |
| `expected_grade` | varchar | — | Self-assessed target grade |
| `actual_grade` | varchar | — | Grade assigned by manager |
| `manager_comment` | text | — | Per-task manager feedback |
| `core_template_id` | uuid | FK → core_kpi_templates.id | Only populated for `core` type tasks |
| `order` | integer | — | Display order within submission |
| `weight` | integer | — | Percentage weight; 0–100 |

**Notes:**
- `core_template_id` must be `NULL` for `main` and `secondary` tasks.
- Sum of `weight` across tasks in a submission should equal 100 (enforce at application layer).

---

### `onboardings`

Tracks new employee onboarding requests from creation through approval and user account creation.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `new_user_name` | varchar(255) | — | Incoming employee's name |
| `new_user_email` | varchar(255) | — | Incoming employee's email |
| `position` | varchar(255) | — | Assigned job title |
| `department_id` | uuid | FK → departments.id | Target department |
| `role_id` | uuid | FK → roles.id | Initial role assignment |
| `report_to_id` | uuid | FK → users.id | Assigned manager |
| `start_date` | date | — | Employment start date |
| `services` | text[] | — | Array of IT services to provision |
| `status` | varchar(50) | — | `pending` or `approved` |
| `approved_by` | uuid | FK → users.id | Approving user |
| `created_by` | uuid | FK → users.id | Request creator |
| `created_user_id` | uuid | FK → users.id | Set to the new `users.id` after approval |

**Notes:**
- `services` stores an array (e.g., `["company_email", "hr_system", "webex"]`). Use `text[]` for native array support.
- `created_user_id` is `NULL` until the onboarding is approved and the user account is created.
- `role_id` replaces the old `role` (users_role enum) column — now references the `roles` table directly.

---

### `offboardings`

Tracks employee departure from initiation through final completion.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `user_id` | uuid | FK → users.id | Departing employee |
| `last_working_date` | date | — | Final day of work |
| `reason` | text | — | Reason for departure |
| `handover_to_id` | uuid | FK → users.id | Colleague receiving work handover |
| `status` | offboarding_status | — | Current stage of offboarding |
| `approved_by` | uuid | FK → users.id | Approving user |
| `created_by` | uuid | FK → users.id | Request initiator |

---

### `email_dispositions`

One-to-one with `offboardings`. Records what happens to the departing employee's email account.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `offboarding_id` | uuid | UNIQUE, FK → offboardings.id | Linked offboarding record |
| `disposition_type` | varchar | — | `delete_all` or `forward_to` |
| `forward_to_id` | uuid | FK → users.id | Target user for email forwarding |
| `forward_duration` | varchar | — | `30_days`, `60_days`, `90_days`, or `until_stopped` |
| `manager_note` | text | — | Additional instructions |
| `submitted_by` | uuid | FK → users.id | Who submitted the disposition |

**Notes:**
- `forward_to_id` and `forward_duration` are only relevant when `disposition_type = 'forward_to'`.
- The `UNIQUE` constraint on `offboarding_id` enforces the one-to-one relationship.

---

### `service_owners`

Maps each IT service to its responsible owner user. Used during offboarding to notify the right person.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `service` | varchar | PK | Service identifier (see values below) |
| `owner_id` | uuid | FK → users.id | Responsible user |
| `updated_by` | uuid | FK → users.id | Last modifier |

**Supported services:**

| Value | Description |
|-------|-------------|
| `company_email` | Corporate email (Google / Microsoft) |
| `hr_system` | HR platform access |
| `flow` | Internal workflow tool |
| `webex` | Cisco Webex |

---

### `notifications`

In-app notification feed for each user. Supports linking to any entity in the system.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `user_id` | uuid | FK → users.id | Notification recipient |
| `type` | varchar | NOT NULL | Notification category (e.g., `kpi_approved`, `onboarding_pending`) |
| `title` | varchar(255) | — | Short heading |
| `message` | text | — | Full notification body |
| `is_read` | boolean | DEFAULT false | Read/unread state |
| `related_entity_type` | varchar(100) | — | Entity table name (e.g., `kpi_submissions`) |
| `related_entity_id` | uuid | — | Entity PK for deep-linking |

---

### `audit_logs`

Immutable log of all system actions. Supports forensic analysis and compliance reporting.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | uuid | PK | Unique identifier |
| `user_id` | uuid | FK → users.id (nullable) | Actor; `NULL` for pre-auth events |
| `action` | varchar | NOT NULL | Action type (e.g., `LOGIN`, `KPI_SUBMITTED`) |
| `entity_type` | varchar(100) | — | Affected table (e.g., `kpi_submissions`) |
| `entity_id` | uuid | — | PK of the affected record |
| `before` | jsonb | — | State snapshot before change |
| `after` | jsonb | — | State snapshot after change |
| `ip_address` | varchar(45) | — | Supports IPv4 and IPv6 |
| `user_agent` | text | — | Browser/client string |

**Notes:**
- `user_id` is nullable to allow logging of failed logins and other unauthenticated events.
- `before` / `after` payloads should scrub sensitive fields (passwords, tokens) before storage.
- This table should be **append-only**. Never update or delete rows.

---

## Relationships

| From | Column | To | Type | Notes |
|------|--------|----|------|-------|
| users | department_id | departments.id | Many-to-one | Nullable |
| users | report_to_id | users.id | Self-join Many-to-one | Nullable; direct manager |
| users | role_id | roles.id | Many-to-one | Required |
| roles | created_by | users.id | Many-to-one | Nullable (seed roles) |
| role_permissions | role_id | roles.id | Many-to-one | Composite PK |
| role_permissions | feature_id | features.id | Many-to-one | Composite PK |
| kpi_cycles | created_by | users.id | Many-to-one | |
| core_kpi_templates | updated_by | users.id | Many-to-one | |
| kpi_submissions | user_id | users.id | Many-to-one | |
| kpi_submissions | cycle_id | kpi_cycles.id | Many-to-one | |
| kpi_submissions | approved_by | users.id | Many-to-one | Nullable |
| kpi_submissions | core_grader_assigned_to | users.id | Many-to-one | Nullable |
| kpi_tasks | submission_id | kpi_submissions.id | Many-to-one | CASCADE DELETE |
| kpi_tasks | core_template_id | core_kpi_templates.id | Many-to-one | Nullable; core type only |
| onboardings | department_id | departments.id | Many-to-one | |
| onboardings | role_id | roles.id | Many-to-one | |
| onboardings | report_to_id | users.id | Many-to-one | |
| onboardings | approved_by | users.id | Many-to-one | Nullable |
| onboardings | created_by | users.id | Many-to-one | |
| onboardings | created_user_id | users.id | Many-to-one | Nullable; set post-approval |
| offboardings | user_id | users.id | Many-to-one | |
| offboardings | handover_to_id | users.id | Many-to-one | Nullable |
| offboardings | approved_by | users.id | Many-to-one | Nullable |
| offboardings | created_by | users.id | Many-to-one | |
| email_dispositions | offboarding_id | offboardings.id | One-to-one | UNIQUE constraint |
| email_dispositions | forward_to_id | users.id | Many-to-one | Nullable |
| email_dispositions | submitted_by | users.id | Many-to-one | |
| service_owners | owner_id | users.id | Many-to-one | |
| service_owners | updated_by | users.id | Many-to-one | |
| notifications | user_id | users.id | Many-to-one | |
| audit_logs | user_id | users.id | Many-to-one | Nullable |

---

## Design Notes

### UUID Primary Keys
All tables use `uuid` PKs to support distributed generation, avoid enumerable IDs in APIs, and simplify future cross-service merges.

### Soft Deletes
Users are never hard-deleted. Use `is_active = false` to deactivate accounts. This preserves referential integrity across `kpi_submissions`, `audit_logs`, and other tables that reference `users.id`.

### RBAC Design
The `roles` → `role_permissions` → `features` chain gives HR full control over access without code changes. The permission check at the application layer is:

```sql
SELECT EXISTS (
  SELECT 1
  FROM users u
  JOIN role_permissions rp ON rp.role_id = u.role_id
  JOIN features f ON f.id = rp.feature_id
  WHERE u.id = $userId
    AND f.key = $featureKey
);
```

`features` is developer-managed (seeded via migration). HR can only assign features to roles, not create new features. System roles (`is_system = true`) cannot be deleted to prevent accidental lockout.

### Migration from `users_role` Enum
The `users_role` enum is removed. Migration steps:
1. Create `roles` table and seed the 4 default rows.
2. Add `role_id uuid` column to `users` and `onboardings`.
3. Backfill: `UPDATE users SET role_id = (SELECT id FROM roles WHERE name = users.role::text)`.
4. Drop the old `role` column and `users_role` enum.

### KPI Active Cycle Constraint
`kpi_cycles.is_active` must have at most one `true` value at a time. Enforce with a partial unique index:
```sql
CREATE UNIQUE INDEX one_active_cycle ON kpi_cycles (is_active) WHERE is_active = true;
```

### Cascade Behavior
- `kpi_tasks` → `kpi_submissions`: **CASCADE DELETE** — deleting a submission removes all its tasks.
- All other FK relationships: **RESTRICT** by default (prevent deletion of referenced records).

### Audit Log Integrity
`audit_logs` should be treated as append-only. Consider:
- Revoking `UPDATE` and `DELETE` privileges on the table for application roles.
- Using PostgreSQL row-level security or a dedicated audit user.

### Email Constraint
`users.email` must end with `@company.co.th`. Enforce at both the application layer and optionally at the database level:
```sql
ALTER TABLE users ADD CONSTRAINT chk_email_domain
  CHECK (email LIKE '%@company.co.th');
```

### `services` Field in `onboardings`
The `services` column stores an array of provisioned IT services. Use `text[]` in PostgreSQL for native array support and easier querying:
```sql
services text[]
-- Query: WHERE 'company_email' = ANY(services)
```

---

## DDL — RBAC Tables

SQL สำหรับ tables ใหม่ทั้งหมด พร้อม seed data และ migration จาก enum เดิม

```sql
-- ============================================================
-- 1. ROLES
-- ============================================================
CREATE TABLE roles (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        varchar(255) UNIQUE NOT NULL,
  description text,
  is_system   boolean     NOT NULL DEFAULT false,
  created_by  uuid        REFERENCES users(id),
  created_at  timestamp   NOT NULL DEFAULT now()
);

-- Seed: 4 default roles (mirrors old users_role enum)
INSERT INTO roles (id, name, description, is_system) VALUES
  (gen_random_uuid(), 'admin',   'Full system access',              true),
  (gen_random_uuid(), 'hr',      'Human resources management',      true),
  (gen_random_uuid(), 'manager', 'Team/department management',      true),
  (gen_random_uuid(), 'user',    'Standard employee',               true);

-- Prevent deletion of system roles
CREATE RULE no_delete_system_roles AS
  ON DELETE TO roles
  WHERE OLD.is_system = true
  DO INSTEAD NOTHING;
-- (Alternatively enforce at application layer)


-- ============================================================
-- 2. FEATURES
-- ============================================================
CREATE TABLE features (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  key         varchar(100) UNIQUE NOT NULL,
  name        varchar(255) NOT NULL,
  "group"     varchar(100) NOT NULL,
  description text
);

-- Seed: all system features
INSERT INTO features (key, name, "group") VALUES
  ('kpi.submit',            'ส่ง KPI',                    'KPI'),
  ('kpi.approve',           'อนุมัติ KPI (Manager)',       'KPI'),
  ('kpi.grade_core',        'ให้คะแนน Core KPI',           'KPI'),
  ('kpi.view_all',          'ดู KPI ทุกคน',                'KPI'),
  ('kpi.manage_cycle',      'จัดการ KPI Cycle',            'KPI'),
  ('kpi.manage_templates',  'จัดการ Core KPI Templates',   'KPI'),
  ('onboarding.create',     'สร้าง Onboarding Request',    'Onboarding'),
  ('onboarding.approve',    'อนุมัติ Onboarding',          'Onboarding'),
  ('onboarding.view_all',   'ดู Onboarding ทั้งหมด',       'Onboarding'),
  ('offboarding.create',    'สร้าง Offboarding Request',   'Offboarding'),
  ('offboarding.approve',   'อนุมัติ Offboarding',         'Offboarding'),
  ('offboarding.view_all',  'ดู Offboarding ทั้งหมด',      'Offboarding'),
  ('service_owner.manage',  'จัดการ Service Owners',       'IT'),
  ('user.manage',           'จัดการข้อมูล Users',          'Admin'),
  ('role.manage',           'จัดการ Roles & Permissions',  'Admin'),
  ('audit_log.view',        'ดู Audit Logs',               'Admin');


-- ============================================================
-- 3. ROLE_PERMISSIONS
-- ============================================================
CREATE TABLE role_permissions (
  role_id     uuid NOT NULL REFERENCES roles(id),
  feature_id  uuid NOT NULL REFERENCES features(id),
  PRIMARY KEY (role_id, feature_id)
);

-- Seed: grant permissions to default roles
-- (ใช้ subquery เพื่อ resolve id จาก name/key)
INSERT INTO role_permissions (role_id, feature_id)
SELECT r.id, f.id FROM roles r, features f
WHERE r.name = 'admin';  -- admin ได้ทุก feature

INSERT INTO role_permissions (role_id, feature_id)
SELECT r.id, f.id FROM roles r
JOIN features f ON f.key IN (
  'kpi.view_all', 'kpi.grade_core', 'kpi.manage_cycle', 'kpi.manage_templates',
  'onboarding.create', 'onboarding.approve', 'onboarding.view_all',
  'offboarding.create', 'offboarding.approve', 'offboarding.view_all',
  'service_owner.manage', 'user.manage', 'role.manage', 'audit_log.view'
)
WHERE r.name = 'hr';

INSERT INTO role_permissions (role_id, feature_id)
SELECT r.id, f.id FROM roles r
JOIN features f ON f.key IN (
  'kpi.submit', 'kpi.approve', 'kpi.grade_core',
  'onboarding.create', 'offboarding.create'
)
WHERE r.name = 'manager';

INSERT INTO role_permissions (role_id, feature_id)
SELECT r.id, f.id FROM roles r
JOIN features f ON f.key IN (
  'kpi.submit'
)
WHERE r.name = 'user';


-- ============================================================
-- 4. MIGRATE users & onboardings — DROP users_role ENUM
-- ============================================================

-- Step 1: Add new role_id columns
ALTER TABLE users ADD COLUMN role_id uuid REFERENCES roles(id);
ALTER TABLE onboardings ADD COLUMN role_id uuid REFERENCES roles(id);

-- Step 2: Backfill from old enum value
UPDATE users u
SET role_id = r.id
FROM roles r
WHERE r.name = u.role::text;

UPDATE onboardings o
SET role_id = r.id
FROM roles r
WHERE r.name = o.role::text;

-- Step 3: Set NOT NULL after backfill
ALTER TABLE users ALTER COLUMN role_id SET NOT NULL;

-- Step 4: Drop old columns and enum
ALTER TABLE users DROP COLUMN role;
ALTER TABLE onboardings DROP COLUMN role;
DROP TYPE users_role;


-- ============================================================
-- 5. HELPER: permission check function
-- ============================================================
CREATE OR REPLACE FUNCTION has_permission(p_user_id uuid, p_feature_key varchar)
RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1
    FROM users u
    JOIN role_permissions rp ON rp.role_id = u.role_id
    JOIN features f ON f.id = rp.feature_id
    WHERE u.id = p_user_id
      AND f.key = p_feature_key
      AND u.is_active = true
  );
$$;

-- Usage: SELECT has_permission('user-uuid', 'kpi.approve');
```
