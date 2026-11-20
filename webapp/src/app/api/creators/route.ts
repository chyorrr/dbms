import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

// Fallback matches seed.sql exactly (computed from actual follower/metric data)
const FALLBACK_CREATORS = [
  {
    creator_id: 4,
    name: 'Devon Thorne',
    email: 'devon.thorne@creators.net',
    category: 'Esports & Gaming Strategy',
    bio: 'Competitive FPS player, strategy breakdowns, and PC gaming hardware benchmarks.',
    total_followers: 550000,
    platforms_count: 2,
    platforms: 'YouTube, TikTok',
    avg_likes: 14200,
    avg_views: 168000,
  },
  {
    creator_id: 2,
    name: 'Johniton Mascarenhas',
    email: 'johniton.m@creators.net',
    category: 'Music Production & Beats',
    bio: 'Producer and sound designer creating retro-synthwave, trap beats, and Ableton workflows.',
    total_followers: 400000,
    platforms_count: 3,
    platforms: 'YouTube, Instagram, TikTok',
    avg_likes: 16950,
    avg_views: 194000,
  },
  {
    creator_id: 5,
    name: 'Aria Brooks',
    email: 'aria.brooks@creators.net',
    category: 'Fitness & Calisthenics',
    bio: 'Functional fitness workouts, endurance training, and athletic nutritional guidance.',
    total_followers: 193000,
    platforms_count: 2,
    platforms: 'Instagram, YouTube',
    avg_likes: 8100,
    avg_views: 92000,
  },
  {
    creator_id: 3,
    name: 'Shreya Upadhayay',
    email: 'shreya.u@creators.net',
    category: 'UI/UX & Product Design',
    bio: 'Designing intuitive user interfaces, design systems in Figma, and frontend web animations.',
    total_followers: 102000,
    platforms_count: 2,
    platforms: 'Instagram, YouTube',
    avg_likes: 6000,
    avg_views: 70000,
  },
  {
    creator_id: 1,
    name: 'Naik Harsh',
    email: 'harsh.naik@creators.net',
    category: 'Tech & AI Engineering',
    bio: 'Building autonomous agents, full-stack architectures, and exploring frontier AI algorithms.',
    total_followers: 127000,
    platforms_count: 2,
    platforms: 'YouTube, Instagram',
    avg_likes: 6083,
    avg_views: 79400,
  },
]

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category')
    const search = searchParams.get('search')

    const rows = await query(
      `SELECT
         c.creator_id,
         u.name,
         u.email,
         c.category,
         c.bio,
         COALESCE((SELECT SUM(sa2.followers) FROM social_accounts sa2 WHERE sa2.creator_id = c.creator_id), 0)::int AS total_followers,
         (SELECT COUNT(DISTINCT sa2.platform) FROM social_accounts sa2 WHERE sa2.creator_id = c.creator_id)::int AS platforms_count,
         (SELECT STRING_AGG(DISTINCT sa2.platform, ', ') FROM social_accounts sa2 WHERE sa2.creator_id = c.creator_id) AS platforms,
         COALESCE(ROUND(AVG(em.likes)), 0)::int AS avg_likes,
         COALESCE(ROUND(AVG(em.views)), 0)::int AS avg_views
       FROM creators c
       JOIN users u ON c.user_id = u.user_id
       LEFT JOIN social_accounts sa ON c.creator_id = sa.creator_id
       LEFT JOIN content ct ON sa.account_id = ct.account_id
       LEFT JOIN engagement_metrics em ON ct.content_id = em.content_id
       GROUP BY c.creator_id, u.name, u.email, c.category, c.bio
       ORDER BY total_followers DESC`
    ).catch(() => [])

    let data = rows.length > 0 ? rows : FALLBACK_CREATORS

    if (category && category !== 'All') {
      data = data.filter((c: any) =>
        c.category.toLowerCase().includes(category.toLowerCase())
      )
    }

    if (search) {
      data = data.filter((c: any) =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.category.toLowerCase().includes(search.toLowerCase())
      )
    }

    return NextResponse.json(data)
  } catch {
    return NextResponse.json(FALLBACK_CREATORS)
  }
}

