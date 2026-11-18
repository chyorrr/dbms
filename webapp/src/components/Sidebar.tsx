'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard, FileText, TrendingUp, Sparkles,
  BarChart2, User, Upload, Users, Search,
  GitCompare, Megaphone, LogOut, ExternalLink
} from 'lucide-react'

interface SidebarProps {
  role: string
  userName: string
}

const creatorNav = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/content', label: 'Content Library', icon: FileText },
  { href: '/growth', label: 'Growth History', icon: TrendingUp },
  { href: '/insights', label: 'AI Insights', icon: Sparkles },
  { href: '/reports', label: 'Reports & Analytics', icon: BarChart2 },
  { href: '/profile', label: 'Profile & Accounts', icon: User },
  { href: '/import', label: 'Import Social Data', icon: Upload },
]

const managerNav = [
  { href: '/crew', label: 'My Crew', icon: Users },
  { href: '/discover', label: 'Talent Discovery', icon: Search },
  { href: '/compare', label: 'Compare Creators', icon: GitCompare },
  { href: '/reports', label: 'Reports & Analytics', icon: BarChart2 },
]

const brandNav = [
  { href: '/campaigns', label: 'Brand Campaigns', icon: Megaphone },
  { href: '/discover', label: 'Creator Discovery', icon: Search },
  { href: '/reports', label: 'Campaign Reports', icon: BarChart2 },
]

function getNav(role: string) {
  if (role === 'Manager' || role === 'A&R / Talent Scout') return managerNav
  if (role === 'Brand / Marketing Professional' || role === 'Brand marketer') return brandNav
  return creatorNav
}

export default function Sidebar({ role, userName }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const nav = getNav(role)

  const initials = userName
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  return (
    <aside className="w-64 h-screen bg-[#1B3530] text-white flex flex-col fixed left-0 top-0 z-40 border-r border-white/5 shadow-xl">
      {/* Brand Header */}
      <div className="px-6 pt-6 pb-4 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="bg-[#FF6B8A] text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-sm">
            Post.
          </span>
          <span className="text-xs tracking-widest uppercase font-black opacity-90 text-white">
            CREATOR STUDIO
          </span>
        </div>
        <p className="text-[11px] text-[#ABFF57] font-semibold mt-2 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#ABFF57] animate-pulse" />
          Active Database Layer
        </p>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-white/40">
          Navigation
        </div>
        {nav.map(item => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'))
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-[#2F524C] text-white shadow-sm font-bold translate-x-1'
                  : 'text-white/60 hover:text-white hover:bg-[#243F3A]'
              }`}
            >
              <Icon size={16} className={isActive ? 'text-[#E9FF52]' : ''} />
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* User Footer Profile */}
      <div className="p-4 border-t border-white/10 bg-[#162B27]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#E9FF52] text-[#1C1A17] flex items-center justify-center text-xs font-black flex-shrink-0 shadow-sm">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-white truncate">{userName}</p>
            <span className="inline-block text-[10px] bg-white/10 text-white/70 px-2 py-0.2 rounded-full font-medium">
              {role}
            </span>
          </div>
        </div>
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 mt-3 text-white/50 hover:text-white text-xs font-semibold py-1.5 rounded-lg hover:bg-white/5 transition-colors"
        >
          <LogOut size={13} />
          Sign out
        </button>
      </div>
    </aside>
  )
}
