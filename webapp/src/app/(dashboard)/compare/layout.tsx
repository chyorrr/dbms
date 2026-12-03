import RoleGate from '@/components/RoleGate'

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleGate roles={['Manager', 'A&R / Talent Scout', 'Brand / Marketing Professional', 'Administrator']}>{children}</RoleGate>
}
