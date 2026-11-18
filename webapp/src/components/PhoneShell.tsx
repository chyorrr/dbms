'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Smartphone, Monitor, ExternalLink } from 'lucide-react'

interface PhoneShellProps {
  children: React.ReactNode
}

export default function PhoneShell({ children }: PhoneShellProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const pathname = usePathname()

  // Quick navigation destinations for rapid testing of all wireframes
  const screens = [
    { label: 'Welcome (M01)', href: '/' },
    { label: 'Login (M02)', href: '/login' },
    { label: 'Signup (M03)', href: '/signup' },
    { label: 'Dashboard (M04)', href: '/dashboard' },
    { label: 'Profile (M05)', href: '/profile' },
    { label: 'Add Account (M06)', href: '/accounts/add' },
    { label: 'My Posts (M07)', href: '/content' },
    { label: 'Post Detail (M08)', href: '/content/1' },
    { label: 'Import (M09)', href: '/import' },
    { label: 'Growth (M10)', href: '/growth' },
    { label: 'Insights (M11)', href: '/insights' },
    { label: 'Reports (M12)', href: '/reports' },
    { label: 'Crew (M13)', href: '/crew' },
    { label: 'Compare (M14)', href: '/compare' },
    { label: 'Discover (M15)', href: '/discover' },
    { label: 'Campaigns', href: '/campaigns' },
  ]

  return (
    <div className="min-h-screen bg-[#DED6C4] flex flex-col items-center justify-start text-[#1C1A17]">
      {/* Top Desktop Helper Toolbar (Only visible on tablet/laptop screens, hidden on actual mobile phones) */}
      <header className="hidden md:flex w-full bg-[#1C1A17] text-[#EDE7D6] px-6 py-2.5 items-center justify-between z-50 text-xs shadow-md">
        <div className="flex items-center gap-3">
          <span className="font-black tracking-wider uppercase text-yellow-300">
            Growth Analytics
          </span>
          <span className="text-white/40">|</span>
          <span className="text-white/70">Figma Mobile Wireframes Prototype</span>
        </div>

        {/* Screen Jump Selector */}
        <div className="flex items-center gap-2">
          <span className="text-white/50">Jump to wireframe:</span>
          <select
            value={pathname}
            onChange={e => (window.location.href = e.target.value)}
            className="bg-[#2A2723] text-white rounded-lg px-2.5 py-1 text-xs border border-white/10 focus:outline-none"
          >
            {screens.map(s => (
              <option key={s.href} value={s.href}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {/* View Mode Toggle: Phone Size vs Expanded Laptop */}
        <div className="flex items-center gap-1.5 bg-[#2A2723] p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setIsExpanded(false)}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition-colors ${
              !isExpanded
                ? 'bg-[#E9FF52] text-[#1C1A17] font-bold'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Smartphone size={13} />
            Phone (414px)
          </button>
          <button
            onClick={() => setIsExpanded(true)}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition-colors ${
              isExpanded
                ? 'bg-[#E9FF52] text-[#1C1A17] font-bold'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Monitor size={13} />
            Expanded
          </button>
        </div>
      </header>

      {/* Main Canvas Container */}
      <div className="w-full flex-1 flex justify-center py-0 md:py-8 px-0 md:px-4">
        <main
          className={`w-full bg-[#EDE7D6] min-h-screen transition-all duration-300 relative ${
            isExpanded
              ? 'max-w-5xl rounded-3xl shadow-2xl border border-[#C5BBA4] overflow-hidden'
              : 'max-w-[430px] rounded-none md:rounded-[44px] shadow-2xl border-0 md:border-[10px] border-[#1C1A17] overflow-x-hidden'
          }`}
        >
          {/* Simulated Mobile Status Bar (Visible in Phone Mode) */}
          {!isExpanded && (
            <div className="sticky top-0 left-0 right-0 h-10 bg-[#EDE7D6]/90 backdrop-blur-sm z-40 px-6 flex items-center justify-between text-xs font-bold text-[#1C1A17] select-none border-b border-[#E0D9C8]/40">
              <span>9:41</span>
              {/* Dynamic Island / Speaker Pill */}
              <div className="w-20 h-4 bg-[#1C1A17] rounded-full mx-auto hidden md:block" />
              <div className="flex items-center gap-1.5 text-[10px]">
                <span>5G</span>
                <span>100%</span>
              </div>
            </div>
          )}

          {/* Page Content with smooth animation */}
          <div className="animate-fade-in relative">
            {children}
          </div>

          {/* Simulated Mobile Home Bar at the bottom */}
          {!isExpanded && (
            <div className="hidden md:flex justify-center pb-2 pt-1 pointer-events-none sticky bottom-0 z-50">
              <div className="w-32 h-1 bg-[#1C1A17]/30 rounded-full" />
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

