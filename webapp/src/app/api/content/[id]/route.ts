import { NextResponse } from 'next/server'
import { run, transaction, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = Number(params.id)
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Bad post id' }, { status: 400 })
  const log: QueryLog = []

  try {
    const [post] = await run(log, 'Post + latest metrics + ranks', `
      SELECT v.content_id, v.creator_id, v.creator_name, v.account_id, v.platform, v.username,
             v.content_type, v.caption, v.posted_at,
             v.views, v.likes, v.comments, v.shares, v.saves,
             v.engagement_score::int AS engagement_score,
             v.engagement_rate::float8 AS engagement_rate,
             v.global_rank::int AS global_rank,
             v.creator_rank::int AS creator_rank,
             (SELECT COUNT(*)::int FROM content) AS total_posts,
             (SELECT COUNT(*)::int FROM content ct JOIN social_accounts sa ON sa.account_id = ct.account_id
               WHERE sa.creator_id = v.creator_id) AS creator_posts
        FROM view_top_content_by_engagement v
       WHERE v.content_id = $1`, [id])
    if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 })
    if (session.role !== 'Administrator' && post.creator_id !== session.creatorId) {
      return NextResponse.json({ error: 'You can only view your own posts' }, { status: 403 })
    }

    const [snapshots, keywords] = await Promise.all([
      run(log, 'All metric snapshots (time series)', `
        SELECT metric_id, recorded_at, views, likes, comments, shares, saves,
               fn_engagement_score(likes, comments, shares, saves)::int AS score
          FROM engagement_metrics
         WHERE content_id = $1
         ORDER BY recorded_at ASC`, [id]),
      run(log, 'Hashtags (content_keywords ⋈ keywords)', `
        SELECT k.keyword_id, k.keyword, k.category,
               (SELECT COUNT(*)::int FROM content_keywords x WHERE x.keyword_id = k.keyword_id) AS used_on
          FROM content_keywords ck
          JOIN keywords k ON k.keyword_id = ck.keyword_id
         WHERE ck.content_id = $1
         ORDER BY k.keyword`, [id]),
    ])

    const first = snapshots[0]
    const last = snapshots[snapshots.length - 1]
    const growth = first && last && snapshots.length > 1
      ? {
          views: last.views - first.views,
          likes: last.likes - first.likes,
          viewsPct: first.views ? Math.round(((last.views - first.views) / first.views) * 1000) / 10 : null,
          days: Math.max(1, Math.round((new Date(last.recorded_at).getTime() - new Date(first.recorded_at).getTime()) / 86400000)),
        }
      : null

    return NextResponse.json({ post, snapshots, keywords, growth, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = Number(params.id)
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Bad post id' }, { status: 400 })
  const log: QueryLog = []

  try {
    const result = await transaction(async client => {
      const t0 = performance.now()
      const countSql = `SELECT (SELECT COUNT(*)::int FROM engagement_metrics WHERE content_id = $1) AS metrics,
       (SELECT COUNT(*)::int FROM content_keywords   WHERE content_id = $1) AS tags`
      const { rows: [counts] } = await client.query(countSql, [id])
      log.push({ label: 'Count rows that will cascade', sql: countSql, ms: Math.round(performance.now() - t0), rows: 1 })

      const t1 = performance.now()
      const delSql = `DELETE FROM content ct
 USING social_accounts sa
 WHERE ct.account_id = sa.account_id
   AND ct.content_id = $1
   AND sa.creator_id = $2
RETURNING ct.content_id, ct.caption`
      const del = await client.query(delSql, [id, session.creatorId])
      log.push({ label: 'Delete post (ON DELETE CASCADE)', sql: delSql, ms: Math.round(performance.now() - t1), rows: del.rowCount ?? 0 })
      if (!del.rowCount) throw Object.assign(new Error('Post not found or not yours'), { status: 403 })
      return { deleted: del.rows[0], cascaded: counts }
    })
    return NextResponse.json({ success: true, ...result, _queries: log })
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
