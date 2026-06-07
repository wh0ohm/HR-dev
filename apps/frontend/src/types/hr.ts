export type OffboardingStatus = 'pending_disposition' | 'disposition_done' | 'approved' | 'completed' | 'cancelled'
export type DispositionType = 'delete_all' | 'forward_to'
export type ForwardDuration = '30_days' | '60_days' | '90_days' | 'until_stopped'

export interface Department {
  id: string
  name: string
}

export interface Employee {
  id: string
  name: string
  email: string
  roleName: string
  roleId: string
  position: string | null
  phone: string | null
  departmentId: string | null
  reportToId: string | null
  startDate: string | null
  isActive: boolean
  isLocked: boolean
  avatarUrl?: string | null
  createdAt: string
  department: Department | null
  reportTo?: { id: string; name: string; email: string } | null
  lastWorkingDate?: string | null
}

export interface EmployeeSummary {
  id: string
  name: string
  email: string
  roleName?: string
  position: string | null
  isActive: boolean
  isLocked: boolean
  departmentId: string | null
  reportToId: string | null
  startDate: string | null
  department: Department | null
}

export interface OnboardingRecord {
  id: string
  newUserName: string
  newUserEmail: string
  position: string
  departmentId: string
  roleId: string
  reportToId: string
  startDate: string
  services: string[]
  status: string
  approvedBy: string | null
  approvedAt: string | null
  createdBy: string
  createdAt: string
  createdByUser?: EmployeeSummary
  approvedByUser?: EmployeeSummary | null
  role?: { id: string; name: string }
}

export interface EmailDisposition {
  id: string
  offboardingId: string
  dispositionType: DispositionType
  forwardToId: string | null
  forwardDuration: ForwardDuration | null
  managerNote: string | null
  submittedBy: string
  submittedAt: string
  forwardTo?: EmployeeSummary | null
}

export interface OffboardingRecord {
  id: string
  userId: string
  lastWorkingDate: string
  reason: string
  handoverToId: string | null
  status: OffboardingStatus
  approvedBy: string | null
  approvedAt: string | null
  createdBy: string
  createdAt: string
  user?: EmployeeSummary
  handoverTo?: EmployeeSummary | null
  emailDisposition?: EmailDisposition | null
}

export interface GradingSubmission {
  id: string
  userId: string
  cycleId: string
  status: string
  approvedAt: string | null
  finalGrade: string | null
  finalScore: number | null
  secondaryGraderAssignedTo: string | null
  secondaryGrader: { id: string; name: string; email: string } | null
  user: EmployeeSummary
  cycle: { id: string; name: string }
  tasks: {
    id: string
    kpiType: string
    taskName: string
    expectedGrade: string | null
    actualGrade: string | null
    graderGrade: string | null
    managerComment: string | null
    order: number
    weight: number
  }[]
}
