import { cookies } from 'next/headers'
import Link from 'next/link'
import { verifyToken } from '@/lib/auth'
import Sidebar from '@/components/Sidebar'
import MobileNav from '@/components/MobileNav'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = cookies()
  const token = cookieStore.get('auth-token')?.value
  const payload = token ? verifyToken(token) : null

  const role = payload?.role || 'Creator'
  const userEmail = payload?.email || 'harsh.naik@creators.net'
  const namePart = userEmail.split('@')[0].replace('.', ' ')
  const userName = namePart.charAt(0).toUpperCase() + namePart.slice(1)

  return (
    <div className="min-h-screen bg-[#F5F2EC] flex flex-col lg:flex-row relative">
      {/* ── DESKTOP SIDEBAR (w-64 on laptop/desktop) ──────────────────── */}
      <div className="hidden lg:block w-64 flex-shrink-0">
        <Sidebar role={role} userName={userName} />
      </div>

      {/* ── MOBILE TOP BAR (hidden on laptop/desktop) ───────────────── */}
      <header className="lg:hidden sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E0D9C8] px-3.5 py-2.5 flex items-center justify-between shadow-sm">
        <Link href="/dashboard" className="flex items-center gap-2 shrink-0">
          <span className="bg-[#FF6B8A] text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-sm">
            Post.
          </span>
          <span className="font-black text-sm tracking-tight text-[#1C1A17]">
            Growth Analytics
          </span>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          <span className="bg-[#E9FF52] text-[#1C1A17] text-[10px] font-black px-2 py-0.5 rounded-full border border-[#1C1A17]/10 uppercase tracking-wider">
            {role}
          </span>
          <Link
            href="/profile"
            className="w-8 h-8 rounded-full bg-[#1C1A17] text-[#EDE7D6] text-xs font-black flex items-center justify-center shadow-sm active:scale-95 transition-transform"
          >
            {userName.slice(0, 2).toUpperCase()}
          </Link>
        </div>
      </header>

      {/* ── MAIN WORKSPACE CONTENT AREA ─────────────────────────────── */}
      <main className="flex-1 min-w-0 min-h-screen bg-[#F5F2EC] px-4 py-6 sm:px-6 lg:p-8 pb-24 lg:pb-8">
        <div className="max-w-7xl mx-auto w-full">
          {children}
        </div>
      </main>

      {/* ── MOBILE BOTTOM NAVIGATION (only visible on mobile/tablet) ──── */}
      <div className="lg:hidden">
        <MobileNav role={role} />
      </div>
    </div>
  )
}
