import { Pool } from 'pg'
import fs from 'fs'
import path from 'path'

let pool: Pool | null = null
let currentPoolUrl = ''

function getPool(): Pool | null {
  // 1. Always read .env.local from disk first so credential changes are instant
  let url = ''
  try {
    const envPath = path.join(process.cwd(), '.env.local')
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf-8')
      const match = content.match(/DATABASE_URL=["']?(.*?)["']?(\r?\n|$)/)
      if (match && match[1]) url = match[1].trim()
    }
  } catch {}

  if (!url) {
    url = process.env.DATABASE_URL || ''
  }

  const isValid =
    (url.startsWith('postgresql://') || url.startsWith('postgres://')) &&
    !url.includes('[PASSWORD]')

  if (!isValid) return null

  // Re-create pool if URL changed
  if (!pool || currentPoolUrl !== url) {
    if (pool) {
      try {
        pool.end()
      } catch {}
    }
    currentPoolUrl = url
    try {
      pool = new Pool({
        connectionString: url,
        ssl: { rejectUnauthorized: false },
        max: 10,
        connectionTimeoutMillis: 5000,
      })
      console.log('[Database] Connected Pool to Supabase:', url.split('@')[1] || 'PostgreSQL')
    } catch (err: any) {
      console.warn('[Database] Failed to initialize Pool:', err.message)
      return null
    }
  }

  return pool
}

// File-backed Local Database Store (Persists even when dev server restarts)
const DB_FILE_PATH = path.join(process.cwd(), 'data', 'local_db.json')

function getInitialDbState() {
  return {
    users: [
      {
        user_id: 1,
        name: 'Admin System',
        email: 'admin@analyticsplatform.io',
        password_hash: '$2a$10$wO082wY1R8G8BwG8O1uKpew9sK2C5L0eX9pY1z8W2v1b0c9e8r7t6',
        role_id: 1,
        role_name: 'Administrator',
        brand_id: null,
      },
      {
        user_id: 2,
        name: 'Alex Rivera',
        email: 'alex.rivera@creatornexus.com',
        password_hash: '$2a$10$wO082wY1R8G8BwG8O1uKpew9sK2C5L0eX9pY1z8W2v1b0c9e8r7t6',
        role_id: 3,
        role_name: 'Manager',
        brand_id: null,
      },
      {
        user_id: 6,
        name: 'Sarah Jenkins',
        email: 'sarah.jenkins@nike.com',
        password_hash: '$2a$10$wO082wY1R8G8BwG8O1uKpew9sK2C5L0eX9pY1z8W2v1b0c9e8r7t6',
        role_id: 5,
        role_name: 'Brand marketer',
        brand_id: 1,
      },
      {
        user_id: 9,
        name: 'Naik Harsh',
        email: 'harsh.naik@creators.net',
        password_hash: '$2a$10$wO082wY1R8G8BwG8O1uKpew9sK2C5L0eX9pY1z8W2v1b0c9e8r7t6',
        role_id: 2,
        role_name: 'Creator',
        brand_id: null,
      },
      {
        user_id: 10,
        name: 'Johniton Mascarenhas',
        email: 'johniton.m@creators.net',
        password_hash: '$2a$10$wO082wY1R8G8BwG8O1uKpew9sK2C5L0eX9pY1z8W2v1b0c9e8r7t6',
        role_id: 2,
        role_name: 'Creator',
        brand_id: null,
      },
      {
        user_id: 11,
        name: 'Shreya Upadhayay',
        email: 'shreya.u@creators.net',
        password_hash: '$2a$10$wO082wY1R8G8BwG8O1uKpew9sK2C5L0eX9pY1z8W2v1b0c9e8r7t6',
        role_id: 2,
        role_name: 'Creator',
        brand_id: null,
      },
      {
        user_id: 12,
        name: 'Riya Naik',
        email: 'riya@creators.net',
        password_hash: '$2a$10$wO082wY1R8G8BwG8O1uKpew9sK2C5L0eX9pY1z8W2v1b0c9e8r7t6',
        role_id: 2,
        role_name: 'Creator',
        brand_id: null,
      },
    ],
    creators: [
      {
        creator_id: 1,
        user_id: 9,
        name: 'Naik Harsh',
        category: 'Tech & AI Engineering',
        bio: 'Building autonomous agents, full-stack architectures, and exploring frontier AI algorithms.',
      },
      {
        creator_id: 2,
        user_id: 10,
        name: 'Johniton Mascarenhas',
        category: 'Music Production & Beats',
        bio: 'Producer and sound designer creating retro-synthwave, trap beats, and Ableton workflows.',
      },
      {
        creator_id: 3,
        user_id: 11,
        name: 'Shreya Upadhayay',
        category: 'UI/UX & Product Design',
        bio: 'Designing intuitive user interfaces, design systems in Figma, and frontend web animations.',
      },
      {
        creator_id: 4,
        user_id: 12,
        name: 'Riya Naik',
        category: 'Indie Singer-songwriter',
        bio: 'Independent singer-songwriter and producer. Creating authentic music and tracking analytics.',
      },
    ],
    social_accounts: [
      { account_id: 1, creator_id: 1, platform: 'YouTube', username: 'harsh_ai_dev', followers: 85000, category: 'Tech & AI' },
      { account_id: 2, creator_id: 1, platform: 'Instagram', username: 'harsh.builds', followers: 42000, category: 'Tech & AI' },
      { account_id: 3, creator_id: 1, platform: 'TikTok', username: 'harsh_clips', followers: 121600, category: 'Tech & AI' },
      { account_id: 4, creator_id: 2, platform: 'YouTube', username: 'johniton_beats', followers: 120000, category: 'Music & Beats' },
      { account_id: 5, creator_id: 2, platform: 'Instagram', username: 'johniton_music', followers: 95000, category: 'Music & Beats' },
      { account_id: 6, creator_id: 2, platform: 'TikTok', username: 'johniton.wav', followers: 185000, category: 'Music & Beats' },
      { account_id: 7, creator_id: 3, platform: 'Instagram', username: 'shreya.designs', followers: 68000, category: 'UI/UX Design' },
      { account_id: 8, creator_id: 3, platform: 'YouTube', username: 'shreya_uiux', followers: 34000, category: 'UI/UX Design' },
    ],
    content: [
      {
        content_id: 1,
        account_id: 1,
        caption: 'Building a Full-Stack AI Agent with PostgreSQL and Next.js from Scratch',
        content_type: 'Video',
        platform: 'YouTube',
        username: 'harsh_ai_dev',
        posted_at: '2026-10-15T14:00:00Z',
        views: 84200,
        likes: 6200,
        comments: 480,
        shares: 890,
        saves: 2100,
      },
      {
        content_id: 2,
        account_id: 1,
        caption: 'How BCNF Normalization saves your database queries 10x speed',
        content_type: 'Short',
        platform: 'YouTube',
        username: 'harsh_ai_dev',
        posted_at: '2026-10-22T17:30:00Z',
        views: 115000,
        likes: 8900,
        comments: 195,
        shares: 1200,
        saves: 4300,
      },
      {
        content_id: 3,
        account_id: 2,
        caption: '3 UI tips to make your dark-mode dashboards pop',
        content_type: 'Reel',
        platform: 'Instagram',
        username: 'harsh.builds',
        posted_at: '2026-10-25T18:00:00Z',
        views: 39000,
        likes: 3150,
        comments: 142,
        shares: 410,
        saves: 1850,
      },
      {
        content_id: 4,
        account_id: 6,
        caption: 'Sample flip that went crazy on Spotify #BeatMaker #Synth',
        content_type: 'Short',
        platform: 'TikTok',
        username: 'johniton.wav',
        posted_at: '2026-10-28T20:15:00Z',
        views: 290000,
        likes: 24500,
        comments: 1830,
        shares: 6800,
        saves: 9400,
      },
      {
        content_id: 5,
        account_id: 7,
        caption: 'Micro-interactions in Figma using smart animate',
        content_type: 'Reel',
        platform: 'Instagram',
        username: 'shreya.designs',
        posted_at: '2026-11-02T18:45:00Z',
        views: 89000,
        likes: 7800,
        comments: 390,
        shares: 1100,
        saves: 5600,
      },
    ],
    campaigns: [
      {
        campaign_id: 1,
        brand_id: 2,
        brand_name: 'Spotify Music',
        name: 'Monsoon Refresh',
        start_date: '2026-09-15',
        end_date: '2026-12-15',
        status: 'Active',
        creator_count: 4,
        total_reach: '2.6M',
      },
      {
        campaign_id: 2,
        brand_id: 1,
        brand_name: 'Nike Sportswear',
        name: 'Nike Air Velocity Fall Showcase',
        start_date: '2026-10-01',
        end_date: '2026-11-30',
        status: 'Active',
        creator_count: 3,
        total_reach: '1.8M',
      },
      {
        campaign_id: 3,
        brand_id: 4,
        brand_name: 'Razer Gaming',
        name: 'Razer Viper V3 Pro Launch',
        start_date: '2026-10-05',
        end_date: '2026-11-25',
        status: 'Completed',
        creator_count: 2,
        total_reach: '950K',
      },
    ],
  }
}

let localDb: any = null

export function getLocalDb() {
  if (!localDb) {
    try {
      if (fs.existsSync(DB_FILE_PATH)) {
        const fileContent = fs.readFileSync(DB_FILE_PATH, 'utf-8')
        localDb = JSON.parse(fileContent)
      } else {
        localDb = getInitialDbState()
        saveLocalDb()
      }
    } catch {
      localDb = getInitialDbState()
    }
  }
  return localDb
}

export function saveLocalDb() {
  try {
    const dir = path.dirname(DB_FILE_PATH)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(localDb, null, 2), 'utf-8')
  } catch (e) {
    console.warn('[Database] Failed to write local_db.json:', e)
  }
}

export async function query<T = any>(text: string, params: any[] = []): Promise<T[]> {
  const activePool = getPool()

  // 1. Prioritize live Supabase execution
  if (activePool) {
    try {
      const client = await activePool.connect()
      try {
        const res = await client.query(text, params)
        console.log(`[Supabase Live] Executed: ${text.slice(0, 50)}... -> ${res.rowCount} row(s)`)
        return res.rows as T[]
      } finally {
        client.release()
      }
    } catch (dbErr: any) {
      console.warn('[Database] Live query failed, falling back to local store:', dbErr.message)
    }
  }

  // 2. Local Fallback Database Engine
  const db = getLocalDb()
  const lower = text.toLowerCase()

  // ── AUTH: SELECT users ───────────────────────────────────
  if (lower.includes('from users') && lower.includes('email = $1')) {
    const emailParam = String(params[0] || '').toLowerCase().trim()
    const found = db.users.filter((u: any) => u.email.toLowerCase() === emailParam)
    return found as unknown as T[]
  }

  if (lower.includes('from users') && lower.includes('user_id = $1')) {
    const idParam = Number(params[0])
    const found = db.users.filter((u: any) => u.user_id === idParam)
    return found as unknown as T[]
  }

  // ── AUTH: INSERT INTO users ──────────────────────────────
  if (lower.includes('insert into users')) {
    const [name, email, password_hash, role_id] = params
    const roleMap: Record<number, string> = {
      1: 'Administrator',
      2: 'Creator',
      3: 'Manager',
      4: 'A&R / Talent Scout',
      5: 'Brand marketer',
    }
    const newUser = {
      user_id: Date.now(),
      name: String(name),
      email: String(email).toLowerCase(),
      password_hash: String(password_hash),
      role_id: Number(role_id) || 2,
      role_name: roleMap[Number(role_id)] || 'Creator',
      brand_id: null,
    }
    db.users.push(newUser)
    saveLocalDb()
    return [newUser] as unknown as T[]
  }

  // ── SOCIAL ACCOUNTS: SELECT ──────────────────────────────
  if (lower.includes('from social_accounts')) {
    return db.social_accounts as unknown as T[]
  }

  // ── SOCIAL ACCOUNTS: INSERT ──────────────────────────────
  if (lower.includes('insert into social_accounts')) {
    const platform = params[0] || 'Instagram'
    const username = params[1] || 'creator'
    const followers = Number(params[2]) || Math.floor(Math.random() * 20000) + 5000
    const newAccount = {
      account_id: Date.now(),
      creator_id: 1,
      platform,
      username,
      followers,
      category: 'General',
    }
    db.social_accounts.push(newAccount)
    saveLocalDb()
    return [newAccount] as unknown as T[]
  }

  // ── CONTENT: SELECT ──────────────────────────────────────
  if (lower.includes('from content')) {
    return db.content as unknown as T[]
  }

  // ── CONTENT: INSERT ──────────────────────────────────────
  if (lower.includes('insert into content')) {
    // params = [content_type, caption, platform] — matches API route's VALUES ($1, $2, $3)
    const [contentType, caption, platform] = params
    const platformMap: Record<string, string> = {
      youtube: 'YouTube',
      instagram: 'Instagram',
      tiktok: 'TikTok',
      twitter: 'Twitter',
      x: 'Twitter',
    }
    const resolvedPlatform = platformMap[(String(platform || 'instagram')).toLowerCase()] || String(platform || 'Instagram')
    const usernameMap: Record<string, string> = {
      YouTube: 'harsh_ai_dev',
      Instagram: 'harsh.builds',
      TikTok: 'harsh_clips',
    }
    const newContent = {
      content_id: Date.now(),
      account_id: 1,
      caption: String(caption || 'New post'),
      content_type: String(contentType || 'Reel'),
      platform: resolvedPlatform,
      username: usernameMap[resolvedPlatform] || 'harsh.builds',
      posted_at: new Date().toISOString(),
      views: Math.floor(Math.random() * 45000) + 12000,
      likes: Math.floor(Math.random() * 3200) + 800,
      comments: Math.floor(Math.random() * 350) + 45,
      shares: Math.floor(Math.random() * 500) + 50,
      saves: Math.floor(Math.random() * 900) + 120,
    }
    db.content.unshift(newContent)
    saveLocalDb()
    return [newContent] as unknown as T[]
  }

  // ── CAMPAIGNS: SELECT ────────────────────────────────────
  if (lower.includes('from campaigns')) {
    return db.campaigns as unknown as T[]
  }

  // ── CAMPAIGNS: INSERT ────────────────────────────────────
  if (lower.includes('insert into campaigns')) {
    const [name, start_date, end_date] = params
    const newCampaign = {
      campaign_id: Date.now(),
      brand_id: 1,
      brand_name: 'Nike Sportswear',
      name: String(name),
      start_date: String(start_date || '2026-11-01'),
      end_date: String(end_date || '2026-12-31'),
      status: 'Active',
      creator_count: 1,
      total_reach: '1.2M',
    }
    db.campaigns.unshift(newCampaign)
    saveLocalDb()
    return [newCampaign] as unknown as T[]
  }

  // ── CREATORS: UPDATE (Profile Edit) ──────────────────────
  if (lower.includes('update creators')) {
    const creator = db.creators.find((c: any) => c.creator_id === 1)
    if (creator) {
      if (params[0]) creator.category = params[0]
      if (params[1]) creator.bio = params[1]
      saveLocalDb()
    }
    return [creator] as unknown as T[]
  }

  return []
}

export default pool
