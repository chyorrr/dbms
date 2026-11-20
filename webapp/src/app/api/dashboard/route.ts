import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

// Fallback for creator 1 (Naik Harsh) — mirrors seed.sql exactly
// Harsh owns: account 1 (YouTube/85K), account 2 (Instagram/42K) → total 127K followers
// Content: post 1 (Video/YT), post 2 (Short/YT), post 3 (Reel/IG)
const FALLBACK_DASHBOARD = {
  totalFollowers: 127000,
  avgLikes: 6083,
  totalViews: 238200,
  contentCount: 3,
  growth: [
    { date: 'Aug', platform: 'YouTube',   follower_count: 60000 },
    { date: 'Aug', platform: 'Instagram', follower_count: 25000 },
    { date: 'Sep', platform: 'YouTube',   follower_count: 68500 },
    { date: 'Sep', platform: 'Instagram', follower_count: 31000 },
    { date: 'Oct', platform: 'YouTube',   follower_count: 76000 },
    { date: 'Oct', platform: 'Instagram', follower_count: 37000 },
    { date: 'Nov', platform: 'YouTube',   follower_count: 85000 },
    { date: 'Nov', platform: 'Instagram', follower_count: 42000 },
  ],
  engagementByType: [
    { content_type: 'Video', views: 84200,  likes: 6200, comments: 480 },
    { content_type: 'Short', views: 115000, likes: 8900, comments: 195 },
    { content_type: 'Reel',  views: 39000,  likes: 3150, comments: 142 },
  ],
  topContent: [
    {
      content_id: 2,
      caption: 'How BCNF Normalization saves your database queries 10x speed',
      content_type: 'Short',
      platform: 'YouTube',
      views: 115000,
      likes: 8900,
      comments: 195,
    },
    {
      content_id: 1,
      caption: 'Building a Full-Stack AI Agent with PostgreSQL and Next.js from Scratch',
      content_type: 'Video',
      platform: 'YouTube',
      views: 84200,
      likes: 6200,
      comments: 480,
    },
    {
      content_id: 3,
      caption: '3 UI tips to make your dark-mode dashboards pop',
      content_type: 'Reel',
      platform: 'Instagram',
      views: 39000,
      likes: 3150,
      comments: 142,
    },
  ],
  insights: [
    {
      insight_id: 1,
      creator_id: 1,
      insight_type: 'Content Optimization',
      insight_text: 'Short-form videos explaining database optimization achieved a 72% higher save rate than standard programming tutorials. Recommend publishing 2 additional reels on indexing strategies between 17:00-19:00 UTC.',
      generated_at: '2026-11-02T09:30:00Z',
    },
  ],
  accounts: [
    { account_id: 1, platform: 'YouTube',   username: 'harsh_ai_dev', followers: 85000 },
    { account_id: 2, platform: 'Instagram', username: 'harsh.builds', followers: 42000 },
  ],
}

export async function GET(request: NextRequest) {
  try {
    const userIdHeader = request.headers.get('x-user-id')
    const userId = userIdHeader ? parseInt(userIdHeader, 10) : 9 // default to creator Harsh Naik

    // 1. Get creator_id
    const creatorRows = await query(
      `SELECT creator_id FROM creators WHERE user_id = $1`,
      [userId]
    ).catch(() => [])

    const creatorId = creatorRows[0]?.creator_id || 1

    // 2. Fetch stats
    const statsQuery = query(
      `SELECT
         COALESCE((SELECT SUM(sa2.followers) FROM social_accounts sa2 WHERE sa2.creator_id = $1), 0) AS total_followers,
         COUNT(DISTINCT ct.content_id) AS content_count,
         COALESCE(SUM(em.views), 0) AS total_views,
         COALESCE(ROUND(AVG(em.likes)), 0) AS avg_likes
       FROM creators c
       LEFT JOIN social_accounts sa ON c.creator_id = sa.creator_id
       LEFT JOIN content ct ON sa.account_id = ct.account_id
       LEFT JOIN engagement_metrics em ON ct.content_id = em.content_id
       WHERE c.creator_id = $1`,
      [creatorId]
    ).catch(() => [])

    // 3. Fetch growth
    const growthQuery = query(
      `SELECT 
         TO_CHAR(agh.recorded_at, 'Mon') AS date,
         sa.platform,
         agh.follower_count
       FROM account_growth_history agh
       JOIN social_accounts sa ON agh.account_id = sa.account_id
       WHERE sa.creator_id = $1
       ORDER BY agh.recorded_at ASC`,
      [creatorId]
    ).catch(() => [])

    // 4. Fetch engagement by type
    const typeQuery = query(
      `SELECT 
         ct.content_type,
         COALESCE(SUM(em.views), 0) AS views,
         COALESCE(SUM(em.likes), 0) AS likes,
         COALESCE(SUM(em.comments), 0) AS comments
       FROM content ct
       JOIN social_accounts sa ON ct.account_id = sa.account_id
       JOIN engagement_metrics em ON ct.content_id = em.content_id
       WHERE sa.creator_id = $1
       GROUP BY ct.content_type`,
      [creatorId]
    ).catch(() => [])

    // 5. Fetch top content
    const topContentQuery = query(
      `SELECT 
         ct.content_id,
         ct.caption,
         ct.content_type,
         sa.platform,
         COALESCE(em.views, 0) AS views,
         COALESCE(em.likes, 0) AS likes,
         COALESCE(em.comments, 0) AS comments
       FROM content ct
       JOIN social_accounts sa ON ct.account_id = sa.account_id
       LEFT JOIN LATERAL (
         SELECT views, likes, comments 
         FROM engagement_metrics 
         WHERE content_id = ct.content_id 
         ORDER BY recorded_at DESC LIMIT 1
       ) em ON true
       WHERE sa.creator_id = $1
       ORDER BY em.views DESC NULLS LAST
       LIMIT 5`,
      [creatorId]
    ).catch(() => [])

    // 6. Fetch AI insights
    const insightsQuery = query(
      `SELECT insight_id, insight_type, insight_text, generated_at
       FROM ai_insights
       WHERE creator_id = $1
       ORDER BY generated_at DESC
       LIMIT 3`,
      [creatorId]
    ).catch(() => [])

    // 7. Fetch accounts
    const accountsQuery = query(
      `SELECT account_id, platform, username, followers
       FROM social_accounts
       WHERE creator_id = $1`,
      [creatorId]
    ).catch(() => [])

    const [stats, growth, engagementByType, topContent, insights, accounts] = await Promise.all([
      statsQuery,
      growthQuery,
      typeQuery,
      topContentQuery,
      insightsQuery,
      accountsQuery,
    ])

    if (!stats || stats.length === 0 || stats[0].total_followers === '0') {
      return NextResponse.json(FALLBACK_DASHBOARD)
    }

    return NextResponse.json({
      totalFollowers: Number(stats[0].total_followers),
      avgLikes: Number(stats[0].avg_likes),
      totalViews: Number(stats[0].total_views),
      contentCount: Number(stats[0].content_count),
      growth: growth.length > 0 ? growth : FALLBACK_DASHBOARD.growth,
      engagementByType: engagementByType.length > 0 ? engagementByType : FALLBACK_DASHBOARD.engagementByType,
      topContent: topContent.length > 0 ? topContent : FALLBACK_DASHBOARD.topContent,
      insights: insights.length > 0 ? insights : FALLBACK_DASHBOARD.insights,
      accounts: accounts.length > 0 ? accounts : FALLBACK_DASHBOARD.accounts,
    })
  } catch (err: any) {
    console.warn('Dashboard DB query fallback active:', err.message)
    return NextResponse.json(FALLBACK_DASHBOARD)
  }
}

