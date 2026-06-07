import { Elysia, t } from 'elysia'
import { jwt } from '@elysiajs/jwt'
import { cookie } from '@elysiajs/cookie'
import { db } from '@/db'
import { users, roles, rolePermissions, features } from '@/db/schema'
import { eq, inArray } from 'drizzle-orm'
import { env } from '@/lib/env'
import { writeAuditLog } from '@/lib/audit'

const MICROSOFT_AUTH_URL = `https://login.microsoftonline.com/${env.MICROSOFT_TENANT_ID}/oauth2/v2.0/authorize`
const MICROSOFT_TOKEN_URL = `https://login.microsoftonline.com/${env.MICROSOFT_TENANT_ID}/oauth2/v2.0/token`
const REDIRECT_URI = `${env.API_URL}/auth/microsoft/callback`

export const authRoutes = new Elysia({ prefix: '/auth' })
  .use(jwt({ name: 'jwt', secret: env.JWT_SECRET, exp: '60m' } as Parameters<typeof jwt>[0]))
  .use(cookie())

  // ─── GET /auth/microsoft ───────────────────────────────────────────────────
  .get('/microsoft', ({ set }) => {
    const params = new URLSearchParams({
      client_id: env.MICROSOFT_CLIENT_ID,
      response_type: 'code',
      redirect_uri: REDIRECT_URI,
      response_mode: 'query',
      scope: 'openid profile email User.Read',
      state: crypto.randomUUID(),
    })
    set.redirect = `${MICROSOFT_AUTH_URL}?${params}`
  })

  // ─── GET /auth/microsoft/callback ─────────────────────────────────────────
  .get('/microsoft/callback', async ({ query, jwt, cookie, set, request }) => {
    const auth_token = cookie['auth_token']!
    const { code, error } = query as { code?: string; error?: string }

    if (error || !code) {
      set.redirect = `${env.APP_URL}/login?error=oauth_failed`
      return
    }

    // Exchange code for tokens
    const tokenRes = await fetch(MICROSOFT_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.MICROSOFT_CLIENT_ID,
        client_secret: env.MICROSOFT_CLIENT_SECRET,
        code,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code',
        scope: 'openid profile email User.Read',
      }),
    })

    if (!tokenRes.ok) {
      set.redirect = `${env.APP_URL}/login?error=token_exchange_failed`
      return
    }

    const tokens = await tokenRes.json() as { access_token: string; id_token: string }

    // Fetch user profile from Microsoft Graph
    const profileRes = await fetch('https://graph.microsoft.com/v1.0/me', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })

    if (!profileRes.ok) {
      set.redirect = `${env.APP_URL}/login?error=profile_fetch_failed`
      return
    }

    const profile = await profileRes.json() as {
      id: string
      displayName: string
      mail: string
      userPrincipalName: string
    }

    const email = (profile.mail ?? profile.userPrincipalName ?? '').toLowerCase()

    // Domain guard
    if (!email.endsWith(env.COMPANY_DOMAIN)) {
      set.redirect = `${env.APP_URL}/unauthorized?reason=domain`
      return
    }

    const ip = request.headers.get('x-forwarded-for') ?? request.headers.get('x-real-ip') ?? 'unknown'
    const userAgent = request.headers.get('user-agent') ?? ''

    // Find or create user
    let user = await db.query.users.findFirst({ where: eq(users.email, email) })

    if (!user) {
      const defaultRole = await db.query.roles.findFirst({ where: eq(roles.name, 'user') })
      if (!defaultRole) {
        set.redirect = `${env.APP_URL}/login?error=role_not_found`
        return
      }
      const [newUser] = await db.insert(users).values({
        email,
        name: profile.displayName,
        microsoftId: profile.id,
        roleId: defaultRole.id,
        isActive: true,
        isLocked: false,
        failedAttempts: 0,
      }).returning()
      user = newUser
    } else {
      // Update Microsoft ID if missing
      if (!user.microsoftId) {
        await db.update(users).set({ microsoftId: profile.id }).where(eq(users.id, user.id))
      }
    }

    if (!user) {
      set.redirect = `${env.APP_URL}/login?error=user_creation_failed`
      return
    }

    // Account locked check
    if (user.isLocked) {
      await writeAuditLog({ userId: user.id, action: 'login_failed', ipAddress: ip, userAgent })
      set.redirect = `${env.APP_URL}/unauthorized?reason=locked`
      return
    }

    // Account inactive check
    if (!user.isActive) {
      set.redirect = `${env.APP_URL}/unauthorized?reason=inactive`
      return
    }

    // Reset failed attempts on successful login
    await db.update(users).set({ failedAttempts: 0 }).where(eq(users.id, user.id))

    // Issue JWT
    const token = await jwt.sign({ sub: user.id } as Parameters<typeof jwt.sign>[0])

    auth_token.set({
      value: token,
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: env.JWT_TTL,
      path: '/',
    })

    await writeAuditLog({ userId: user.id, action: 'login', ipAddress: ip, userAgent })

    set.redirect = `${env.APP_URL}/auth/callback`
  })

  // ─── GET /auth/me ──────────────────────────────────────────────────────────
  .get('/me', async ({ jwt, cookie, set }) => {
    const token = typeof cookie['auth_token']?.value === 'string' ? cookie['auth_token'].value : undefined
    if (!token) {
      set.status = 401
      return { error: 'Not authenticated' }
    }

    const payload = await jwt.verify(token)
    if (!payload || typeof payload.sub !== 'string') {
      set.status = 401
      return { error: 'Invalid token' }
    }

    const user = await db.query.users.findFirst({
      where: eq(users.id, payload.sub),
      with: { department: true, role: true },
    })

    if (!user || !user.isActive || user.isLocked) {
      set.status = 401
      return { error: 'Unauthorized' }
    }

    const perms = await db.query.rolePermissions.findMany({
      where: eq(rolePermissions.roleId, user.roleId!),
      with: { feature: true },
    })
    const featureKeys = perms.map(p => p.feature.key)

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      roleName: user.role.name,
      roleId: user.roleId,
      departmentId: user.departmentId,
      department: user.department,
      reportToId: user.reportToId,
      position: user.position,
      avatarUrl: user.avatarUrl,
      startDate: user.startDate,
      isActive: user.isActive,
      features: featureKeys,
    }
  })

  // ─── POST /auth/dev-login (development only) ──────────────────────────────
  .post('/dev-login', async ({ jwt, cookie, body, set }) => {
    if (env.NODE_ENV === 'production') {
      set.status = 404
      return { error: 'Not found' }
    }

    const user = await db.query.users.findFirst({
      where: eq(users.email, body.email),
    })

    if (!user || !user.isActive) {
      set.status = 401
      return { error: 'User not found or inactive' }
    }

    const auth_token = cookie['auth_token']!
    const token = await jwt.sign({ sub: user.id } as Parameters<typeof jwt.sign>[0])
    auth_token.set({
      value: token,
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: env.JWT_TTL,
      path: '/',
    })

    const userWithRole = await db.query.users.findFirst({
      where: eq(users.id, user.id),
      with: { role: true },
    })

    return {
      id: user.id, email: user.email, name: user.name,
      roleName: userWithRole?.role.name ?? 'user', roleId: user.roleId,
      departmentId: user.departmentId, position: user.position,
    }
  }, {
    body: t.Object({ email: t.String() }),
  })

  // ─── POST /auth/logout ─────────────────────────────────────────────────────
  .post('/logout', async ({ jwt, cookie, request }) => {
    const auth_token = cookie['auth_token']!
    const token = typeof auth_token?.value === 'string' ? auth_token.value : undefined
    if (token) {
      const payload = await jwt.verify(token)
      if (payload && typeof payload.sub === 'string') {
        const ip = request.headers.get('x-forwarded-for') ?? 'unknown'
        const ua = request.headers.get('user-agent') ?? ''
        await writeAuditLog({ userId: payload.sub, action: 'logout', ipAddress: ip, userAgent: ua })
      }
    }

    auth_token.set({ value: '', maxAge: 0, path: '/' })
    return { success: true }
  })
