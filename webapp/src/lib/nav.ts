import {
  LayoutDashboard, FileText, TrendingUp, Sparkles, BarChart3, UserRound, UploadCloud,
  Users, Search, GitCompareArrows, Megaphone, DatabaseZap, ShieldCheck, CalendarDays, BadgeCheck, ScanSearch, Bookmark, Bot,
} from 'lucide-react'

export interface NavItem { href: string; label: string; icon: any }

const HOOD: NavItem = { href: '/under-the-hood', label: 'Under the Hood', icon: DatabaseZap }
const ANALYZE: NavItem = { href: '/analyze', label: 'Analyze', icon: ScanSearch }
const WATCH: NavItem = { href: '/watchlist', label: 'Watchlist', icon: Bookmark }
const AI: NavItem = { href: '/strategist', label: 'Strategist', icon: Bot }

export const NAV: Record<string, NavItem[]> = {
  'Creator': [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/content', label: 'Content', icon: FileText },
    ANALYZE,
    AI,
    { href: '/planner', label: 'Planner', icon: CalendarDays },
    { href: '/growth', label: 'Growth', icon: TrendingUp },
    { href: '/insights', label: 'AI Insights', icon: Sparkles },
    { href: '/campaigns', label: 'Campaigns', icon: Megaphone },
    { href: '/discover', label: 'Explore Creators', icon: Search },
    { href: '/reports', label: 'Reports', icon: BarChart3 },
    { href: '/import', label: 'Sync Data', icon: UploadCloud },
    { href: '/media-kit', label: 'Media Kit', icon: BadgeCheck },
    { href: '/profile', label: 'Profile', icon: UserRound },
    HOOD,
  ],
  'Manager': [
    { href: '/crew', label: 'My Crew', icon: Users },
    ANALYZE,
    WATCH,
    AI,
    { href: '/discover', label: 'Talent Discovery', icon: Search },
    { href: '/compare', label: 'Compare', icon: GitCompareArrows },
    { href: '/campaigns', label: 'Campaigns', icon: Megaphone },
    { href: '/reports', label: 'Reports', icon: BarChart3 },
    HOOD,
  ],
  'A&R / Talent Scout': [
    { href: '/discover', label: 'Talent Discovery', icon: Search },
    ANALYZE,
    WATCH,
    AI,
    { href: '/compare', label: 'Compare', icon: GitCompareArrows },
    { href: '/campaigns', label: 'Campaigns', icon: Megaphone },
    { href: '/reports', label: 'Reports', icon: BarChart3 },
    HOOD,
  ],
  'Brand / Marketing Professional': [
    { href: '/campaigns', label: 'Campaigns', icon: Megaphone },
    ANALYZE,
    WATCH,
    AI,
    { href: '/discover', label: 'Find Creators', icon: Search },
    { href: '/compare', label: 'Compare', icon: GitCompareArrows },
    { href: '/reports', label: 'Reports', icon: BarChart3 },
    HOOD,
  ],
  'Administrator': [
    HOOD,
    { href: '/users', label: 'Users & Roles', icon: ShieldCheck },
    ANALYZE,
    { href: '/discover', label: 'Creators', icon: Search },
    { href: '/campaigns', label: 'Campaigns', icon: Megaphone },
    { href: '/reports', label: 'Reports', icon: BarChart3 },
  ],
}

export function navFor(role: string) {
  return NAV[role] || NAV['Creator']
}

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + '/')
}
