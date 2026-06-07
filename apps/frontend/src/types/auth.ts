export type Role = 'admin' | 'hr' | 'manager' | 'user'

export interface Department {
  id: string
  name: string
}

export interface AuthUser {
  id: string
  email: string
  name: string
  roleName: string
  roleId: string
  departmentId: string | null
  department: Department | null
  reportToId: string | null
  position: string | null
  avatarUrl: string | null
  startDate: string | null
  isActive: boolean
  features: string[]
}
