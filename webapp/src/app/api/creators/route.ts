import { NextRequest, NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { viewerContext, MONTHLY_SERIES_SQL, DISCOVERY_COLUMNS } from './viewer'

export const dynamic = 'force-dynamic'

const SORTS: Record<string, string> = {
  growth: 'd.growth_90d_pct DESC',
  growth30: 'd.growth_30d_pct DESC',
  followers: 'd.total_network_followers DESC',
  engagement: 'd.avg_engagement_rate DESC',
  views: 'd.avg_views DESC',
}

export async function GET(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session

  const sp = request.nextUrl.searchParams
  const where: string[] = []
  const params: any[] = []
  const add = (clause: string, value: any) => { params.push(value); where.push(clause.replace('?', `$${params.length}`)) }

  const ids = (sp.get('ids') || '').split(',').map(Number).filter(n => Number.isInteger(n) && n > 0)
  if (ids.length) add('d.creator_id = ANY(?::int[])', ids)
  if (sp.get('search')) add('(d.creator_name ILIKE ? OR d.category ILIKE $' + (params.length + 1) + ')', `%${sp.get('search')}%`)
  if (sp.get('category')) add('d.category = ?', sp.get('category'))
  if (sp.get('platform')) add('EXISTS (SELECT 1 FROM social_accounts sa WHERE sa.creator_id = d.creator_id AND sa.platform = ?)', sp.get('platform'))
  if (sp.get('unsigned') === '1') where.push('NOT d.is_managed')
  if (sp.get('minGrowth')) add('d.growth_90d_pct >= ?', Number(sp.get('minGrowth')) || 0)
  const orderBy = SORTS[sp.get('sort') || 'growth'] || SORTS.growth

  const log: QueryLog = []
  try {
    const creators = await run(log, 'Talent discovery (view_creator_discovery + filters)', `
      SELECT ${DISCOVERY_COLUMNS},
             s.total_views::int AS total_views
        FROM view_creator_discovery d
        JOIN view_creator_content_summary s ON s.creator_id = d.creator_id
       ${where.length ? 'WHERE ' + where.join('\n         AND ') : ''}
       ORDER BY ${orderBy}`, params)

    const [series, categories, viewer] = await Promise.all([
      creators.length
        ? run(log, 'Monthly audience per creator (DISTINCT ON + GROUP BY)', MONTHLY_SERIES_SQL, [creators.map(c => c.creator_id)])
        : Promise.resolve([] as any[]),
      run(log, 'Categories for the filter', `SELECT DISTINCT category FROM creators WHERE category IS NOT NULL ORDER BY category`),
      viewerContext(log, session),
    ])

    const byCreator: Record<number, { month: string; label: string; followers: number }[]> = {}
    for (const s of series) (byCreator[s.creator_id] ||= []).push({ month: s.month, label: s.label, followers: s.followers })

    return NextResponse.json({
      creators: creators.map(c => ({ ...c, series: byCreator[c.creator_id] || [], in_my_crew: viewer.crewIds.includes(c.creator_id) })),
      categories: categories.map(c => c.category),
      platforms: ['Instagram', 'YouTube', 'TikTok'],
      viewer,
      _queries: log,
    })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
