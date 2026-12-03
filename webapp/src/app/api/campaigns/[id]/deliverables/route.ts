import { NextRequest, NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

// A creator marks one of their posts as a deliverable for a campaign they are on.
// trg_guard_campaign_deliverable rejects posts by creators who are not Accepted / Active / Completed.
const LINK_SQL = `
INSERT INTO campaign_content (campaign_id, content_id)
SELECT $1, ct.content_id
  FROM content ct
  JOIN social_accounts sa ON sa.account_id = ct.account_id
 WHERE ct.content_id = $2 AND sa.creator_id = $3
RETURNING campaign_id, content_id, linked_at`

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'Only creators deliver posts' }, { status: 403 })
  const id = Number(params.id)
  const { contentId } = await request.json().catch(() => ({}))
  if (!Number.isInteger(id) || !Number.isInteger(Number(contentId))) return NextResponse.json({ error: 'Pick a post' }, { status: 400 })
  const log: QueryLog = []
  try {
    const rows = await run(log, 'Mark post as deliverable (INSERT → trg_guard_campaign_deliverable)', LINK_SQL, [id, Number(contentId), session.creatorId])
    if (!rows.length) return NextResponse.json({ error: 'That post is not yours' }, { status: 403 })
    return NextResponse.json({ success: true, link: rows[0], _queries: log })
  } catch (err: any) {
    if (err?.code === '23514') return NextResponse.json({ error: err.message, trigger: 'trg_guard_campaign_deliverable' }, { status: 409 })
    if (err?.code === '23505') return NextResponse.json({ error: 'Already counted for this campaign' }, { status: 409 })
    if (err?.code === '23503') return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = Number(params.id)
  const contentId = Number(request.nextUrl.searchParams.get('contentId'))
  if (!Number.isInteger(id) || !Number.isInteger(contentId)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  const log: QueryLog = []
  try {
    // The creator who posted it, or the brand that owns the campaign, can unlink.
    const rows = await run(log, 'Unlink deliverable', `
      DELETE FROM campaign_content cct
       USING content ct, social_accounts sa, campaigns c
       WHERE cct.campaign_id = $1 AND cct.content_id = $2
         AND ct.content_id = cct.content_id AND sa.account_id = ct.account_id AND c.campaign_id = cct.campaign_id
         AND (sa.creator_id = $3 OR c.brand_id = $4)
      RETURNING cct.content_id`, [id, contentId, session.creatorId ?? -1, session.role === 'Brand / Marketing Professional' ? session.brandId ?? -1 : -1])
    if (!rows.length) return NextResponse.json({ error: 'Not yours to remove' }, { status: 403 })
    return NextResponse.json({ success: true, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
