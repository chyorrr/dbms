import { NextResponse } from 'next/server'
import { dbErrorMessage } from '@/lib/db'
import { idFromSlug, loadMediaKit } from '@/app/c/[slug]/_lib/load'

export const dynamic = 'force-dynamic'

// Public, no login: the same data the /c/[slug] media kit renders.
export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const id = idFromSlug(params.slug)
  if (!id) return NextResponse.json({ error: 'Bad creator link' }, { status: 400 })
  try {
    const kit = await loadMediaKit(id)
    if (!kit) return NextResponse.json({ error: 'Creator not found' }, { status: 404 })
    return NextResponse.json(kit)
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
