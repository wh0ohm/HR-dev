export type Grade = 'A' | 'B' | 'C' | 'D' | 'F'
export type KpiType = 'main' | 'secondary' | 'core'
export type SubmissionStatus = 'draft' | 'submitted' | 'approved' | 'disapproved' | 'graded'

export interface KpiCycle {
  id: string
  name: string
  startDate: string
  endDate: string
  isActive: boolean
  half: 'first_half' | 'second_half' | null
  createdAt: string
  updatedAt: string
}

export interface GradeThresholdEntry {
  grade: 'A' | 'B' | 'C' | 'D'
  minScore: number
}

export interface GradeThresholdsResponse {
  cycleId: string
  thresholds: GradeThresholdEntry[]
  isCustom: boolean
}

export interface KpiTask {
  id: string
  submissionId: string
  kpiType: KpiType
  taskName: string
  description: string | null
  expectedGrade: Grade | null
  actualGrade: Grade | null
  graderGrade: Grade | null
  managerComment: string | null
  coreTemplateId: string | null
  order: number
  weight: number
}

export interface KpiSubmission {
  id: string
  userId: string
  cycleId: string
  status: SubmissionStatus
  submittedAt: string | null
  approvedAt: string | null
  approvedBy: string | null
  managerComment: string | null
  finalScore: number | null
  finalGrade: Grade | null
  secondaryGraderAssignedTo: string | null
  tasks: KpiTask[]
  cycle?: KpiCycle
}

export interface CoreTemplate {
  id: string
  taskName: string
  description: string | null
  order: number
  isActive: boolean
}

export interface MyKpiResponse {
  cycle: KpiCycle | null
  submission: KpiSubmission | null
  coreTemplates?: CoreTemplate[]
}

// Draft form state
export interface TaskDraft {
  id?: string
  taskName: string
  description: string
  expectedGrade: Grade | null
  order: number
  weight: number
}

// RBAC types
export interface RoleWithPermissions {
  id: string
  name: string
  description: string | null
  isSystem: boolean
  createdAt: string
  permissions: Array<{ feature: Feature }>
}

export interface Feature {
  id: string
  key: string
  name: string
  group: string
  description: string | null
}
