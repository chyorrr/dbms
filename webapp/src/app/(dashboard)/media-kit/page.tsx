import { redirect } from 'next/navigation'
import { getSession, homeFor } from '@/lib/session'
import { creatorSlug } from '@/lib/format'

export const dynamic = 'force-dynamic'

export default async function MediaKitRedirect() {
  const session = await getSession()
  if (!session) redirect('/login')
  if (!session.creatorId) redirect(homeFor(session.role))
  redirect(`/c/${creatorSlug(session.creatorId, session.name)}`)
}
