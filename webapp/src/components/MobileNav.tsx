'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, FileText, TrendingUp, Sparkles, BarChart2, Users, Search, Megaphone } from 'lucide-react'

interface MobileNavProps {
  role?: string
}

const creatorTabs = [
  { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { href: '/content', label: 'Content', icon: FileText },
  { href: '/growth', label: 'Growth', icon: TrendingUp },
  { href: '/insights', label: 'AI Tips', icon: Sparkles },
  { href: '/reports', label: 'Reports', icon: BarChart2 },
]

const managerTabs = [
  { href: '/crew', label: 'My Crew', icon: Users },
  { href: '/discover', label: 'Discover', icon: Search },
  { href: '/compare', label: 'Compare', icon: TrendingUp },
]

const brandTabs = [
  { href: '/campaigns', label: 'Campaigns', icon: Megaphone },
  { href: '/discover', label: 'Creators', icon: Search },
]

function getTabs(role?: string) {
  if (role === 'Manager' || role === 'A&R / Talent Scout') return managerTabs
  if (role === 'Brand / Marketing Professional' || role === 'Brand marketer') return brandTabs
  return creatorTabs
}

export default function MobileNav({ role = 'Creator' }: MobileNavProps) {
  const pathname = usePathname()
  const tabs = getTabs(role)

  return (
    <nav className="fixed bottom-0 left-0 right-0 w-full bg-white/95 backdrop-blur-md border-t border-[#E0D9C8] z-50 shadow-lg">
      <div className="max-w-md mx-auto flex items-center justify-around px-2 py-1.5">
        {tabs.map(tab => {
          const isActive = pathname === tab.href || (tab.href !== '/dashboard' && pathname.startsWith(tab.href + '/'))
          const Icon = tab.icon

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex-1 flex flex-col items-center py-1 gap-0.5 rounded-xl transition-all ${
                isActive ? 'text-[#1C1A17] font-black' : 'text-[#6B6560] hover:text-[#1C1A17]'
              }`}
            >
              <div className={`p-1 rounded-full transition-transform duration-200 ${isActive ? 'scale-110' : ''}`}>
                <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} />
              </div>
              <span className="text-[10px] tracking-tight">{tab.label}</span>
              {isActive && (
                <div className="w-1.5 h-1.5 rounded-full bg-[#1C1A17]" />
              )}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
