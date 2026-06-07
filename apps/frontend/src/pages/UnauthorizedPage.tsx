import { useSearchParams, Link } from 'react-router-dom'

export function UnauthorizedPage() {
  const [params] = useSearchParams()
  const reason = params.get('reason')

  const messages: Record<string, { title: string; desc: string }> = {
    domain: {
      title: 'อีเมลไม่ได้รับอนุญาต',
      desc: 'ระบบรองรับเฉพาะบัญชี @company.co.th เท่านั้น',
    },
    locked: {
      title: 'บัญชีถูกล็อก',
      desc: 'บัญชีของคุณถูกล็อกชั่วคราว กรุณาติดต่อผู้ดูแลระบบ',
    },
    inactive: {
      title: 'บัญชีไม่ได้ใช้งาน',
      desc: 'บัญชีของคุณถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ',
    },
  }

  const msg = (reason ? messages[reason] : undefined) ?? {
    title: 'ไม่มีสิทธิ์เข้าถึง',
    desc: 'คุณไม่มีสิทธิ์เข้าถึงหน้านี้',
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-lg w-full max-w-md p-8 text-center">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">{msg.title}</h1>
        <p className="text-gray-500 text-sm mb-6">{msg.desc}</p>
        <Link
          to="/login"
          className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-6 rounded-lg transition-colors text-sm"
        >
          กลับหน้า Login
        </Link>
      </div>
    </div>
  )
}
