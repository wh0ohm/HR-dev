import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthStore, homePath } from '@/stores/authStore'
import { Badge } from '@/components/ui/Badge'
import api from '@/lib/api'
import type { AuthUser } from '@/types/auth'

const IS_DEV = import.meta.env.DEV

type BackendStatus = 'checking' | 'ok' | 'error'

// Dev accounts matching seeded users
const DEV_ACCOUNTS = [
  { email: 'admin@company.co.th',   name: 'System Admin',    roleName: 'admin',   desc: 'Full system access + user management' },
  { email: 'hr@company.co.th',      name: 'Naree Prasert',   roleName: 'hr',      desc: 'Onboard, offboard, grade roster' },
  { email: 'manager@company.co.th', name: 'James Holloway',  roleName: 'manager', desc: 'Review team KPI + my own KPI' },
  { email: 'user@company.co.th',    name: 'Somporn Kaewpet', roleName: 'user',    desc: 'Submit & track my own KPI (reports to lead)' },
  { email: 'lead@company.co.th',    name: 'Dana Chen',       roleName: 'user',    desc: 'Non-manager lead — can approve Somporn\'s KPI' },
]

const ROLE_BADGE_TONE: Record<string, Parameters<typeof Badge>[0]['tone']> = {
  admin: 'amber', hr: 'purple', manager: 'blue', user: 'slate',
}

const ERROR_MESSAGES: Record<string, string> = {
  oauth_failed: 'การเข้าสู่ระบบล้มเหลว กรุณาลองใหม่',
  token_exchange_failed: 'ไม่สามารถยืนยันตัวตนได้ กรุณาลองใหม่',
  profile_fetch_failed: 'ไม่สามารถดึงข้อมูลโปรไฟล์ได้',
  user_creation_failed: 'เกิดข้อผิดพลาดในการสร้างบัญชี',
}

export function LoginPage() {
  const { isAuthenticated, isLoading, setUser, user } = useAuthStore()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const error = params.get('error')
  const [busy, setBusy] = useState<string | null>(null)
  const [devError, setDevError] = useState('')
  const [backendStatus, setBackendStatus] = useState<BackendStatus>('checking')

  useEffect(() => {
    if (!isLoading && isAuthenticated && user) {
      navigate(homePath(user.roleName), { replace: true })
    }
  }, [isAuthenticated, isLoading, user, navigate])

  useEffect(() => {
    if (!IS_DEV) return
    api.get('/health').then(() => setBackendStatus('ok')).catch(() => setBackendStatus('error'))
  }, [])

  async function handleDevLogin(email: string) {
    if (busy) return
    setBusy(email)
    setDevError('')
    try {
      const { data } = await api.post<AuthUser>('/auth/dev-login', { email })
      setUser(data)
    } catch {
      setDevError('Login failed — make sure the backend is running and the database is seeded.')
      setBusy(null)
    }
  }

  if (IS_DEV) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-1)', padding: 24 }}>
        <div style={{ width: '100%', maxWidth: 420, background: 'var(--bg-0)', border: '1px solid var(--bd)', borderRadius: 14, padding: '36px 40px', boxShadow: '0 4px 24px rgba(0,0,0,.06)' }}>
          <DevLoginForm
            backendStatus={backendStatus}
            busy={busy}
            devError={devError}
            onLogin={handleDevLogin}
          />
        </div>
      </div>
    )
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'grid',
      gridTemplateColumns: '1fr',
      background: 'var(--bg-0)',
    }}>
      {/* ── Brand / hero panel ─────────────────────────────────────────── */}
      <aside style={{
        background: 'linear-gradient(160deg, var(--ac) 0%, color-mix(in oklab, var(--ac) 70%, #0f172a) 100%)',
        color: '#fff', padding: '48px 56px',
        display: 'flex', flexDirection: 'column',
        position: 'relative', overflow: 'hidden',
      }}>
        {/* Decorative grid */}
        <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, opacity: .1, pointerEvents: 'none' }}>
          <defs>
            <pattern id="g" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(255,255,255,.6)" strokeWidth=".5"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#g)" />
        </svg>

        <header style={{ display: 'flex', alignItems: 'center', gap: 10, zIndex: 1 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: 'rgba(255,255,255,.18)', backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            font: '700 14px/1 var(--font-sans)',
          }}>K</div>
          <span style={{ font: '600 15px/1.2 var(--font-sans)' }}>KPI Portal</span>
        </header>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', zIndex: 1, maxWidth: 440 }}>
          <span style={{ font: '500 11px/1 var(--font-mono)', letterSpacing: '.16em', textTransform: 'uppercase', opacity: .8, marginBottom: 16 }}>
            Quarterly performance system
          </span>
          <h1 style={{ font: '600 36px/1.15 var(--font-sans)', margin: 0, letterSpacing: '-.02em' }}>
            Submit. Review.<br/>Get graded.
          </h1>
          <p style={{ font: '400 14px/1.6 var(--font-sans)', opacity: .88, marginTop: 16 }}>
            One workspace for KPI submission, manager review, and HR grading.
          </p>
          <ul style={{ listStyle: 'none', padding: 0, margin: '32px 0 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              ['MAIN 70%',      'Up to 10 primary objectives'],
              ['SECONDARY 20%', 'Flexible supporting work'],
              ['CORE 10%',      '6 locked competencies set by HR'],
            ].map(([k, v]) => (
              <li key={k} style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: 12, font: '400 12.5px/1.5 var(--font-sans)' }}>
                <span style={{ font: '600 11px/1 var(--font-mono)', letterSpacing: '.08em', opacity: .92, paddingTop: 3 }}>{k}</span>
                <span style={{ opacity: .82 }}>{v}</span>
              </li>
            ))}
          </ul>
        </div>

        <footer style={{ font: '400 11px/1 var(--font-mono)', opacity: .7, zIndex: 1, display: 'flex', justifyContent: 'space-between' }}>
          <span>v1.0 · Q2 / 2026</span>
          <span>@company.co.th</span>
        </footer>
      </aside>

      {/* ── PRODUCTION: Microsoft SSO ──────────────────────────────────── */}
      <main style={{
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        padding: '48px', maxWidth: 480, margin: '0 auto', width: '100%',
        background: 'var(--bg-0)',
      }}>
        <div style={{ width: '100%', maxWidth: 440, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <div style={{ width: 56, height: 56, borderRadius: 14, background: 'var(--ac)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <svg width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
            </div>
            <h1 style={{ font: '600 24px/1.2 var(--font-sans)', margin: 0 }}>HR Performance System</h1>
            <p style={{ font: '400 13.5px/1.5 var(--font-sans)', color: 'var(--fg-2)', marginTop: 6 }}>ระบบประเมินผลการปฏิบัติงาน</p>
          </div>

          {error && (
            <div style={{ marginBottom: 20, padding: '10px 14px', background: 'color-mix(in oklab, var(--er) 8%, transparent)', border: '1px solid color-mix(in oklab, var(--er) 25%, transparent)', borderRadius: 7, font: '400 13px/1.5 var(--font-sans)', color: 'var(--er)' }}>
              {ERROR_MESSAGES[error] ?? 'เกิดข้อผิดพลาด กรุณาลองใหม่'}
            </div>
          )}

          <a href="/api/auth/microsoft" style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12,
            width: '100%', padding: '12px 16px', borderRadius: 10,
            background: '#0078d4', color: '#fff', textDecoration: 'none',
            font: '500 14px/1 var(--font-sans)', fontFamily: 'var(--font-sans)',
            transition: 'background 120ms',
          }}>
            <MicrosoftIcon />
            เข้าสู่ระบบด้วย Microsoft 365
          </a>
          <p style={{ textAlign: 'center', font: '400 11.5px/1.5 var(--font-sans)', color: 'var(--fg-3)', marginTop: 20 }}>
            รองรับเฉพาะบัญชี @company.co.th เท่านั้น
          </p>
        </div>
      </main>
    </div>
  )
}

function DevLoginForm({
  backendStatus, busy, devError, onLogin,
}: {
  backendStatus: BackendStatus
  busy: string | null
  devError: string
  onLogin: (email: string) => void
}) {
  const [email, setEmail] = useState('')
  const [pwError, setPwError] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPwError('')
    const acc = DEV_ACCOUNTS.find(a => a.email === email.trim().toLowerCase())
    if (!acc) { setPwError('Email not found. Use one of the accounts listed below.'); return }
    onLogin(acc.email)
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '9px 12px', borderRadius: 8,
    border: '1px solid var(--bd)', background: 'var(--bg-0)',
    color: 'var(--fg-0)', font: '400 13.5px/1.3 var(--font-sans)',
    outline: 'none', boxSizing: 'border-box',
  }

  return (
    <div>
      {/* Title */}
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--ac)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12, fontSize: 20, fontWeight: 700 }}>K</div>
        <h1 style={{ font: '600 20px/1.2 var(--font-sans)', margin: 0 }}>Sign in to KPI Portal</h1>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8 }}>
          <span style={{
            width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
            background: backendStatus === 'ok' ? 'var(--ok)' : backendStatus === 'error' ? 'var(--er)' : 'var(--fg-3)',
          }} />
          <span style={{ font: '400 11.5px/1 var(--font-mono)', color: 'var(--fg-2)' }}>
            {backendStatus === 'checking' && 'Connecting…'}
            {backendStatus === 'ok' && 'Dev mode · local database'}
            {backendStatus === 'error' && 'Backend offline — run ./dev.sh'}
          </span>
        </div>
      </div>

      {/* Sign-in form */}
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20 }}>
        <div>
          <label style={{ display: 'block', font: '500 12px/1 var(--font-sans)', color: 'var(--fg-1)', marginBottom: 5 }}>
            Email
          </label>
          <input
            type="email"
            placeholder="you@company.co.th"
            value={email}
            onChange={e => setEmail(e.target.value)}
            disabled={!!busy}
            required
            autoComplete="username"
            style={inputStyle}
          />
        </div>
        {(devError || pwError) && (
          <div style={{ padding: '9px 12px', background: 'color-mix(in oklab, var(--er) 8%, transparent)', border: '1px solid color-mix(in oklab, var(--er) 25%, transparent)', borderRadius: 7, font: '400 12.5px/1.5 var(--font-sans)', color: 'var(--er)' }}>
            {devError || pwError}
          </div>
        )}

        <button
          type="submit"
          disabled={!!busy || backendStatus === 'error'}
          style={{
            width: '100%', padding: '10px 0', borderRadius: 8, border: 'none',
            background: backendStatus === 'error' ? 'var(--bg-2)' : 'var(--ac)',
            color: backendStatus === 'error' ? 'var(--fg-3)' : '#fff',
            font: '500 14px/1 var(--font-sans)', fontFamily: 'inherit',
            cursor: busy || backendStatus === 'error' ? 'not-allowed' : 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            opacity: busy ? 0.7 : 1,
          }}
        >
          {busy ? (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="14 56">
                  <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur=".8s" repeatCount="indefinite"/>
                </circle>
              </svg>
              Signing in…
            </>
          ) : 'Sign in'}
        </button>
      </form>

      {/* Credentials cheat sheet */}
      <div style={{ border: '1px solid var(--bd)', borderRadius: 8, overflow: 'hidden' }}>
        <div style={{ padding: '8px 12px', background: 'var(--bg-1)', borderBottom: '1px solid var(--bd)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ font: '600 11px/1 var(--font-mono)', color: 'var(--fg-2)', letterSpacing: '.04em', textTransform: 'uppercase' }}>Test accounts</span>
          <span style={{ font: '400 11px/1 var(--font-mono)', color: 'var(--fg-3)' }}>— click a row to fill</span>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: 'var(--bg-1)' }}>
              {['Role', 'Email', 'Description'].map(h => (
                <th key={h} style={{ padding: '6px 12px', textAlign: 'left', font: '500 10.5px/1 var(--font-mono)', color: 'var(--fg-3)', letterSpacing: '.04em', textTransform: 'uppercase', borderBottom: '1px solid var(--bd)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DEV_ACCOUNTS.map((acc, i) => (
              <tr
                key={acc.email}
                onClick={() => { setEmail(acc.email); setPwError('') }}
                style={{
                  cursor: 'pointer',
                  borderTop: i === 0 ? 'none' : '1px solid var(--bd)',
                  transition: 'background 80ms',
                }}
                onMouseEnter={e => (e.currentTarget as HTMLTableRowElement).style.background = 'color-mix(in oklab, var(--ac) 4%, var(--bg-0))'}
                onMouseLeave={e => (e.currentTarget as HTMLTableRowElement).style.background = ''}
              >
                <td style={{ padding: '7px 12px' }}>
                  <Badge tone={ROLE_BADGE_TONE[acc.roleName]}>{acc.roleName.toUpperCase()}</Badge>
                </td>
                <td style={{ padding: '7px 12px', font: '400 12px/1 var(--font-mono)', color: 'var(--fg-1)' }}>{acc.email}</td>
                <td style={{ padding: '7px 12px', font: '400 11px/1 var(--font-mono)', color: 'var(--fg-3)' }}>{acc.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p style={{ textAlign: 'center', font: '400 11px/1.5 var(--font-mono)', color: 'var(--fg-3)', marginTop: 16 }}>
        Dev-only · Production uses Microsoft 365 SSO
      </p>
    </div>
  )
}

function MicrosoftIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 21 21" fill="none">
      <rect x="1" y="1" width="9" height="9" fill="#f25022"/>
      <rect x="11" y="1" width="9" height="9" fill="#7fba00"/>
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef"/>
      <rect x="11" y="11" width="9" height="9" fill="#ffb900"/>
    </svg>
  )
}
