import { NextRequest, NextResponse } from 'next/server'
import { run, transaction, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const log: QueryLog = []

  try {
    const [[profile], accounts] = await Promise.all([
      run(log, 'User ⋈ role ⋈ creator profile', `
        SELECT u.user_id, u.name, u.email, u.created_at, r.role_name,
               c.creator_id, c.category, c.bio,
               (SELECT COUNT(*)::int FROM manager_creators mc WHERE mc.creator_id = c.creator_id) AS managers,
               (SELECT COUNT(*)::int FROM campaign_creators cc WHERE cc.creator_id = c.creator_id) AS campaigns
          FROM users u
          JOIN roles r ON r.role_id = u.role_id
          LEFT JOIN creators c ON c.user_id = u.user_id
         WHERE u.user_id = $1`, [session.userId]),
      session.creatorId
        ? run(log, 'Linked social accounts', `
            SELECT sa.account_id, sa.platform, sa.username, sa.followers, sa.created_at,
                   (SELECT COUNT(*)::int FROM content ct WHERE ct.account_id = sa.account_id) AS posts
              FROM social_accounts sa
             WHERE sa.creator_id = $1
             ORDER BY sa.followers DESC`, [session.creatorId])
        : Promise.resolve([]),
    ])
    return NextResponse.json({ profile, accounts, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function PUT(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const { name, category, bio } = await request.json().catch(() => ({}))
  const cleanName = String(name || '').trim()
  if (!cleanName) return NextResponse.json({ error: 'Name cannot be empty' }, { status: 400 })
  const log: QueryLog = []

  try {
    await transaction(async client => {
      const userSql = `UPDATE users SET name = $1 WHERE user_id = $2`
      let t = performance.now()
      const u = await client.query(userSql, [cleanName.slice(0, 100), session.userId])
      log.push({ label: 'Update users', sql: userSql, ms: Math.round(performance.now() - t), rows: u.rowCount ?? 0 })
      if (session.creatorId) {
        const creatorSql = `UPDATE creators SET category = $1, bio = $2 WHERE creator_id = $3`
        t = performance.now()
        const c = await client.query(creatorSql, [String(category || '').trim().slice(0, 100) || null, String(bio || '').trim() || null, session.creatorId])
        log.push({ label: 'Update creators (same transaction)', sql: creatorSql, ms: Math.round(performance.now() - t), rows: c.rowCount ?? 0 })
      }
    })
    return NextResponse.json({ success: true, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
