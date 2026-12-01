import { redirect } from 'next/navigation'
import { getSession, homeFor } from '@/lib/session'

/** Server-side guard for a route segment: other roles are sent to their own home page. */
export default async function RoleGate({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const session = await getSession()
  if (!session) redirect('/login')
  if (!roles.includes(session.role)) redirect(homeFor(session.role))
  return <>{children}</>
}
