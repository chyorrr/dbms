import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Code2 } from 'lucide-react'
import { getSession, ROLE_SHORT } from '@/lib/session'
import Sidebar from '@/components/Sidebar'
import MobileNav from '@/components/MobileNav'
import Avatar from '@/components/Avatar'
import ActivityBell from '@/components/ActivityBell'
import CommandPalette, { SearchIconButton } from '@/components/CommandPalette'
import Logo from '@/components/Logo'
import SessionSync from '@/components/SessionSync'

export const dynamic = 'force-dynamic'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  let session
  try {
    session = await getSession()
  } catch {
    redirect('/login?error=db')
  }
  if (!session) redirect('/login')

  const roleLabel = ROLE_SHORT[session.role] || session.role
  const subtitle = session.brandName || session.specialization

  return (
    <div className="min-h-screen bg-cream lg:pl-64">
      <SessionSync userId={session.userId} />
      <div className="hidden lg:block">
        <Sidebar role={session.role} roleLabel={roleLabel} userName={session.name} userId={session.userId} subtitle={subtitle} />
      </div>

      <header className="lg:hidden sticky top-0 z-40 bg-paper/95 backdrop-blur border-b-2 border-ink px-4 py-2.5 flex items-center justify-between">
        <Link href="/" aria-label="socAil home"><Logo size="sm" /></Link>
        <div className="flex items-center gap-2">
          <SearchIconButton />
          <ActivityBell align="right" />
          <Link href="/under-the-hood" className="btn btn-sm bg-ink text-yellow !px-2.5" aria-label="Under the hood" title="Under the hood"><Code2 size={15} /></Link>
          <Link href={session.role === 'Creator' ? '/profile' : '/under-the-hood'} aria-label={`${session.name} · ${roleLabel}`}>
            <Avatar name={session.name} id={session.userId} size={32} />
          </Link>
        </div>
      </header>

      <main className="px-4 py-6 sm:px-6 lg:px-10 lg:py-9 pb-28 lg:pb-12">
        <div className="max-w-7xl mx-auto w-full">{children}</div>
      </main>

      <div className="lg:hidden"><MobileNav role={session.role} /></div>
      <CommandPalette role={session.role} />
    </div>
  )
}
