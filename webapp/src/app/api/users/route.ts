import { NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (session.role !== 'Administrator') return NextResponse.json({ error: 'Administrators only' }, { status: 403 })

  const log: QueryLog = []
  try {
    const [users, roles] = await Promise.all([
      run(log, 'All users with their 1:1 specialisation (5-way LEFT JOIN)', `
        SELECT u.user_id, u.name, u.email, u.created_at,
               r.role_id, r.role_name,
               b.name AS brand_name,
               c.creator_id, c.category,
               m.manager_id,
               ar.anr_id, ar.specialization,
               (SELECT COUNT(*) FROM manager_creators mc
                 WHERE mc.manager_id = m.manager_id)::int                       AS crew_size,
               (SELECT COALESCE(SUM(sa.followers), 0) FROM social_accounts sa
                 WHERE sa.creator_id = c.creator_id)::int                       AS followers
          FROM users u
          JOIN roles r                    ON r.role_id  = u.role_id
          LEFT JOIN brands b              ON b.brand_id = u.brand_id
          LEFT JOIN creators c            ON c.user_id  = u.user_id
          LEFT JOIN managers m            ON m.user_id  = u.user_id
          LEFT JOIN a_r_professionals ar  ON ar.user_id = u.user_id
         ORDER BY r.role_id, u.name`),
      run(log, 'Users per role (GROUP BY)', `
        SELECT r.role_id, r.role_name, COUNT(u.user_id)::int AS users
          FROM roles r
          LEFT JOIN users u ON u.role_id = r.role_id
         GROUP BY r.role_id, r.role_name
         ORDER BY r.role_id`),
    ])
    return NextResponse.json({ users, roles, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
