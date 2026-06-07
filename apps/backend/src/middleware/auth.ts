import { Elysia } from 'elysia'
import { jwt } from '@elysiajs/jwt'
import { cookie } from '@elysiajs/cookie'
import { db } from '@/db'
import { users, roles, features, rolePermissions } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { env } from '@/lib/env'

// System role names — code uses these for assertRole() guards
export type Role = 'admin' | 'hr' | 'manager' | 'user'

export type AuthUser = {
  id: string
  email: string
  name: string
  roleName: string
  roleId: string
  departmentId: string | null
  reportToId: string | null
}

export const authMiddleware = new Elysia({ name: 'auth-middleware' })
  .use(jwt({ name: 'jwt', secret: env.JWT_SECRET, exp: '60m' } as Parameters<typeof jwt>[0]))
  .use(cookie())
  .derive({ as: 'scoped' }, async ({ jwt, cookie, set }) => {
    const token = typeof cookie['auth_token']?.value === 'string' ? cookie['auth_token'].value : undefined
    if (!token) {
      set.status = 401
      throw new Error('Not authenticated')
    }

    const payload = await jwt.verify(token)
    if (!payload || typeof payload.sub !== 'string') {
      set.status = 401
      throw new Error('Invalid token')
    }

    const user = await db.query.users.findFirst({
      where: eq(users.id, payload.sub),
      with: { role: true },
    })

    if (!user || !user.isActive || user.isLocked) {
      set.status = 401
      throw new Error('Unauthorized')
    }

    return {
      authUser: {
        id: user.id,
        email: user.email,
        name: user.name,
        roleName: user.role.name,
        roleId: user.roleId,
        departmentId: user.departmentId ?? null,
        reportToId: user.reportToId ?? null,
      } satisfies AuthUser,
    }
  })

// Guard: throws 403 if authUser's role name is not in the allowed list
export function assertRole(authUser: AuthUser, ...allowedRoles: string[]): void {
  if (!allowedRoles.includes(authUser.roleName)) {
    throw Object.assign(new Error('Forbidden'), { status: 403 })
  }
}

// Guard: throws 403 if the user does not have the given feature permission
export async function assertFeature(authUser: AuthUser, featureKey: string): Promise<void> {
  const result = await db
    .select({ id: features.id })
    .from(users)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, users.roleId))
    .innerJoin(features, eq(features.id, rolePermissions.featureId))
    .where(and(eq(users.id, authUser.id), eq(features.key, featureKey)))
    .limit(1)

  if (result.length === 0) {
    throw Object.assign(new Error('Forbidden'), { status: 403 })
  }
}

// Check (non-throwing) whether a user has a feature permission
export async function hasFeature(userId: string, featureKey: string): Promise<boolean> {
  const result = await db
    .select({ id: features.id })
    .from(users)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, users.roleId))
    .innerJoin(features, eq(features.id, rolePermissions.featureId))
    .where(and(eq(users.id, userId), eq(features.key, featureKey)))
    .limit(1)

  return result.length > 0
}
