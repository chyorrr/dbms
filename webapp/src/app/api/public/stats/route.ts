import { NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  const log: QueryLog = []
  try {
    const [totals] = await run(log, 'Platform totals (scalar subqueries)', `
      SELECT (SELECT COUNT(*) FROM creators)::int               AS creators,
             (SELECT COUNT(*) FROM social_accounts)::int        AS accounts,
             (SELECT COUNT(*) FROM content)::int                AS posts,
             (SELECT COUNT(*) FROM engagement_metrics)::int     AS metric_snapshots,
             (SELECT COUNT(*) FROM account_growth_history)::int AS growth_snapshots,
             (SELECT COUNT(*) FROM brands)::int                 AS brands,
             (SELECT COUNT(*) FROM campaigns)::int              AS campaigns,
             (SELECT COUNT(*) FROM view_campaign_overview
               WHERE campaign_status = 'Active')::int           AS active_campaigns,
             (SELECT COALESCE(SUM(followers), 0) FROM social_accounts)::float8 AS total_followers,
             (SELECT COALESCE(SUM(views), 0) FROM view_latest_metrics)::float8 AS total_views`)

    const [schema] = await run(log, 'Schema objects from the system catalog', `
      SELECT (SELECT COUNT(*) FROM information_schema.tables
               WHERE table_schema = 'public' AND table_type = 'BASE TABLE')::int AS tables,
             (SELECT COUNT(*) FROM information_schema.views
               WHERE table_schema = 'public')::int                              AS views,
             (SELECT COUNT(*) FROM pg_trigger t
                JOIN pg_class c ON c.oid = t.tgrelid
                JOIN pg_namespace n ON n.oid = c.relnamespace
               WHERE n.nspname = 'public' AND NOT t.tgisinternal)::int          AS triggers,
             (SELECT COUNT(*) FROM pg_proc p
                JOIN pg_namespace n ON n.oid = p.pronamespace
               WHERE n.nspname = 'public' AND p.prorettype <> 'trigger'::regtype
                 AND p.proname LIKE 'fn\\_%')::int                             AS functions`)

    const creators = await run(log, 'Top creators for the marquee (view_creator_discovery)', `
      SELECT creator_id, creator_name, category,
             total_network_followers::float8 AS followers,
             growth_90d_pct::float8          AS growth_90d_pct,
             is_managed
        FROM view_creator_discovery
       ORDER BY total_network_followers DESC
       LIMIT 8`)

    const platforms = await run(log, 'Platform split (view_platform_comparison)', `
      SELECT platform,
             total_accounts::int,
             total_audience_reach::float8 AS followers,
             total_views::float8          AS views,
             avg_engagement_rate::float8  AS engagement_rate
        FROM view_platform_comparison
       ORDER BY total_audience_reach DESC`)

    const [breakout] = await run(log, 'Breakout creator — highest 90-day growth', `
      SELECT d.creator_id, d.creator_name, d.category,
             d.total_network_followers::float8 AS followers,
             d.growth_30d_pct::float8 AS growth_30d_pct,
             d.growth_90d_pct::float8 AS growth_90d_pct,
             d.avg_engagement_rate::float8 AS engagement_rate,
             d.is_managed,
             (SELECT SUM(h.follower_count) FROM account_growth_history h
                JOIN social_accounts sa ON sa.account_id = h.account_id
               WHERE sa.creator_id = d.creator_id
                 AND h.recorded_at = (SELECT MIN(recorded_at) FROM account_growth_history))::float8 AS first_snapshot
        FROM view_creator_discovery d
       ORDER BY d.growth_90d_pct DESC
       LIMIT 1`)

    return NextResponse.json({ totals, schema, creators, platforms, breakout: breakout || null, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
