import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

const FALLBACK_CREATORS = [
  {
    creator_id: 1,
    name: 'Riya Naik',
    email: 'riya@creators.net',
    category: 'Indie Singer-songwriter',
    bio: 'Independent singer-songwriter from Goa. Creating authentic bedroom beats & melodies.',
    total_followers: 248600,
    platforms_count: 3,
    platforms: 'Instagram, YouTube, TikTok',
    avg_likes: 48200,
    avg_views: 1240000,
    growth_rate: 128,
  },
  {
    creator_id: 2,
    name: 'Johniton Mascarenhas',
    email: 'johniton.m@creators.net',
    category: 'Music Production & Beats',
    bio: 'Producer creating retro-synthwave, trap beats, and Ableton workflows.',
    total_followers: 400000,
    platforms_count: 3,
    platforms: 'YouTube, Instagram, TikTok',
    avg_likes: 24500,
    avg_views: 290000,
    growth_rate: 94,
  },
  {
    creator_id: 3,
    name: 'Shreya Upadhayay',
    email: 'shreya.u@creators.net',
    category: 'UI/UX & Product Design',
    bio: 'Designing intuitive user interfaces, design systems in Figma, and micro-interactions.',
    total_followers: 102000,
    platforms_count: 2,
    platforms: 'Instagram, YouTube',
    avg_likes: 7800,
    avg_views: 89000,
    growth_rate: 68,
  },
  {
    creator_id: 4,
    name: 'Devon Thorne',
    email: 'devon.thorne@creators.net',
    category: 'Esports & Gaming',
    bio: 'Competitive FPS strategy breakdowns and PC hardware benchmarks.',
    total_followers: 550000,
    platforms_count: 2,
    platforms: 'YouTube, TikTok',
    avg_likes: 14200,
    avg_views: 168000,
    growth_rate: 145,
  },
  {
    creator_id: 5,
    name: 'Aria Brooks',
    email: 'aria.brooks@creators.net',
    category: 'Fitness & Calisthenics',
    bio: 'Functional fitness workouts, explosive bodyweight endurance training.',
    total_followers: 193000,
    platforms_count: 2,
    platforms: 'Instagram, YouTube',
    avg_likes: 8100,
    avg_views: 92000,
    growth_rate: 85,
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
         COALESCE(SUM(sa.followers), 0)::int AS total_followers,
         COUNT(DISTINCT sa.platform)::int AS platforms_count,
         STRING_AGG(DISTINCT sa.platform, ', ') AS platforms,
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

