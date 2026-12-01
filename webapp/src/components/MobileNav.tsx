'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { navFor, isActive } from '@/lib/nav'

export default function MobileNav({ role }: { role: string }) {
  const pathname = usePathname()
  const tabs = navFor(role).filter(t => t.href !== '/under-the-hood').slice(0, 5)

  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 bg-paper border-t-2 border-ink pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-md mx-auto flex items-stretch justify-around px-1 py-1.5">
        {tabs.map(tab => {
          const active = isActive(pathname, tab.href)
          const Icon = tab.icon
          return (
            <Link key={tab.href} href={tab.href} className="flex-1 flex flex-col items-center gap-0.5 py-1">
              <span className={`px-3 py-1 rounded-full border-2 transition-all ${active ? 'bg-yellow border-ink' : 'border-transparent text-ink-muted'}`}>
                <Icon size={19} strokeWidth={active ? 2.75 : 2} />
              </span>
              <span className={`text-[10px] font-bold ${active ? 'text-ink' : 'text-ink-muted'}`}>{tab.label.split(' ')[0]}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
