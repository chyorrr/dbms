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
      { user_id: 1,  name: 'Admin System',          email: 'admin@analyticsplatform.io',   password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 1, role_name: 'Administrator',               brand_id: null },
      { user_id: 2,  name: 'Alex Rivera',            email: 'alex.rivera@creatornexus.com', password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 3, role_name: 'Manager',                      brand_id: null },
      { user_id: 3,  name: 'Jordan Vance',           email: 'jordan.vance@talenthub.io',    password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 3, role_name: 'Manager',                      brand_id: null },
      { user_id: 4,  name: 'Maya Chen',              email: 'maya.chen@sonymusic.com',      password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 4, role_name: 'A&R / Talent Scout',           brand_id: null },
      { user_id: 5,  name: 'Liam Gallagher',         email: 'liam.g@radarartists.co',       password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 4, role_name: 'A&R / Talent Scout',           brand_id: null },
      { user_id: 6,  name: 'Sarah Jenkins',          email: 'sarah.jenkins@nike.com',       password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 5, role_name: 'Brand / Marketing Professional', brand_id: 1 },
      { user_id: 7,  name: 'Marcus Aurel',           email: 'marcus.aurel@spotify.com',     password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 5, role_name: 'Brand / Marketing Professional', brand_id: 2 },
      { user_id: 8,  name: 'Elena Rostova',          email: 'elena.r@razer.com',            password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 5, role_name: 'Brand / Marketing Professional', brand_id: 4 },
      { user_id: 9,  name: 'Naik Harsh',             email: 'harsh.naik@creators.net',      password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 2, role_name: 'Creator',                      brand_id: null },
      { user_id: 10, name: 'Johniton Mascarenhas',   email: 'johniton.m@creators.net',      password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 2, role_name: 'Creator',                      brand_id: null },
      { user_id: 11, name: 'Shreya Upadhayay',       email: 'shreya.u@creators.net',        password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 2, role_name: 'Creator',                      brand_id: null },
      { user_id: 12, name: 'Devon Thorne',           email: 'devon.thorne@creators.net',    password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 2, role_name: 'Creator',                      brand_id: null },
      { user_id: 13, name: 'Aria Brooks',            email: 'aria.brooks@creators.net',     password_hash: '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', role_id: 2, role_name: 'Creator',                      brand_id: null },
    ],
    creators: [
      { creator_id: 1, user_id: 9,  name: 'Naik Harsh',           category: 'Tech & AI Engineering',   bio: 'Building autonomous agents, full-stack architectures, and exploring frontier AI algorithms.' },
      { creator_id: 2, user_id: 10, name: 'Johniton Mascarenhas', category: 'Music Production & Beats', bio: 'Producer and sound designer creating retro-synthwave, trap beats, and Ableton workflows.' },
      { creator_id: 3, user_id: 11, name: 'Shreya Upadhayay',     category: 'UI/UX & Product Design',   bio: 'Designing intuitive user interfaces, design systems in Figma, and frontend web animations.' },
      { creator_id: 4, user_id: 12, name: 'Devon Thorne',         category: 'Esports & Gaming Strategy', bio: 'Competitive FPS player, strategy breakdowns, and PC gaming hardware benchmarks.' },
      { creator_id: 5, user_id: 13, name: 'Aria Brooks',          category: 'Fitness & Calisthenics',   bio: 'Functional fitness workouts, endurance training, and athletic nutritional guidance.' },
    ],
    // account_id → creator mapping (matches seed.sql exactly)
    social_accounts: [
      { account_id: 1,  creator_id: 1, platform: 'YouTube',   username: 'harsh_ai_dev',    followers: 85000,  category: 'Tech & AI Engineering' },
      { account_id: 2,  creator_id: 1, platform: 'Instagram', username: 'harsh.builds',    followers: 42000,  category: 'Tech & AI Engineering' },
      { account_id: 3,  creator_id: 2, platform: 'YouTube',   username: 'johniton_beats',  followers: 120000, category: 'Music Production & Beats' },
      { account_id: 4,  creator_id: 2, platform: 'Instagram', username: 'johniton_music',  followers: 95000,  category: 'Music Production & Beats' },
      { account_id: 5,  creator_id: 2, platform: 'TikTok',   username: 'johniton.wav',    followers: 185000, category: 'Music Production & Beats' },
      { account_id: 6,  creator_id: 3, platform: 'Instagram', username: 'shreya.designs',  followers: 68000,  category: 'UI/UX & Product Design' },
      { account_id: 7,  creator_id: 3, platform: 'YouTube',   username: 'shreya_uiux',     followers: 34000,  category: 'UI/UX & Product Design' },
      { account_id: 8,  creator_id: 4, platform: 'YouTube',   username: 'devon_fragz',     followers: 210000, category: 'Esports & Gaming Strategy' },
      { account_id: 9,  creator_id: 4, platform: 'TikTok',   username: 'devonclips',      followers: 340000, category: 'Esports & Gaming Strategy' },
      { account_id: 10, creator_id: 5, platform: 'Instagram', username: 'aria_athletics',  followers: 115000, category: 'Fitness & Calisthenics' },
      { account_id: 11, creator_id: 5, platform: 'YouTube',   username: 'aria_fits',       followers: 78000,  category: 'Fitness & Calisthenics' },
    ],
    // content with latest engagement metrics embedded (matches seed.sql)
    content: [
      { content_id: 1, account_id: 1,  caption: 'Building a Full-Stack AI Agent with PostgreSQL and Next.js from Scratch', content_type: 'Video', platform: 'YouTube',   username: 'harsh_ai_dev',   posted_at: '2026-10-15T14:00:00Z', views: 84200,  likes: 6200,  comments: 480,  shares: 890,  saves: 2100 },
      { content_id: 2, account_id: 1,  caption: 'How BCNF Normalization saves your database queries 10x speed',            content_type: 'Short', platform: 'YouTube',   username: 'harsh_ai_dev',   posted_at: '2026-10-22T17:30:00Z', views: 115000, likes: 8900,  comments: 195,  shares: 1200, saves: 4300 },
      { content_id: 3, account_id: 2,  caption: '3 UI tips to make your dark-mode dashboards pop',                         content_type: 'Reel',  platform: 'Instagram', username: 'harsh.builds',   posted_at: '2026-10-25T18:00:00Z', views: 39000,  likes: 3150,  comments: 142,  shares: 410,  saves: 1850 },
      { content_id: 4, account_id: 3,  caption: 'Producing an EDM Anthem in under 60 minutes in Ableton Live 12',          content_type: 'Video', platform: 'YouTube',   username: 'johniton_beats',  posted_at: '2026-10-12T16:00:00Z', views: 98000,  likes: 9400,  comments: 720,  shares: 1450, saves: 3200 },
      { content_id: 5, account_id: 5,  caption: 'Sample flip that went crazy on Spotify #BeatMaker #Synth',                content_type: 'Short', platform: 'TikTok',   username: 'johniton.wav',   posted_at: '2026-10-28T20:15:00Z', views: 290000, likes: 24500, comments: 1830, shares: 6800, saves: 9400 },
      { content_id: 6, account_id: 6,  caption: 'Component hierarchy rules for high-conversion SaaS landing pages',        content_type: 'Post',  platform: 'Instagram', username: 'shreya.designs',  posted_at: '2026-10-19T12:00:00Z', views: 51000,  likes: 4200,  comments: 210,  shares: 580,  saves: 3100 },
      { content_id: 7, account_id: 6,  caption: 'Micro-interactions in Figma using smart animate',                         content_type: 'Reel',  platform: 'Instagram', username: 'shreya.designs',  posted_at: '2026-11-02T18:45:00Z', views: 89000,  likes: 7800,  comments: 390,  shares: 1100, saves: 5600 },
      { content_id: 8, account_id: 8,  caption: 'Top 5 Mouse Sensors in 2026: Latency and Accuracy Test',                  content_type: 'Video', platform: 'YouTube',   username: 'devon_fragz',    posted_at: '2026-10-10T19:00:00Z', views: 168000, likes: 14200, comments: 890,  shares: 1950, saves: 2800 },
      { content_id: 9, account_id: 10, caption: '5-Minute Calisthenics Core Blast for explosive endurance',                content_type: 'Reel',  platform: 'Instagram', username: 'aria_athletics', posted_at: '2026-10-30T08:00:00Z', views: 92000,  likes: 8100,  comments: 340,  shares: 920,  saves: 4500 },
    ],
    campaigns: [
      { campaign_id: 1, brand_id: 1, brand_name: 'Nike Sportswear', name: 'Nike Air Velocity Fall Showcase',      start_date: '2026-10-01', end_date: '2026-11-30', status: 'Active',    creator_count: 2 },
      { campaign_id: 2, brand_id: 2, brand_name: 'Spotify Music',   name: 'Spotify Radar: Indie Soundwaves 2026', start_date: '2026-09-15', end_date: '2026-12-15', status: 'Active',    creator_count: 1 },
      { campaign_id: 3, brand_id: 4, brand_name: 'Razer Gaming',    name: 'Razer Viper V3 Pro Esports Launch',    start_date: '2026-10-05', end_date: '2026-11-25', status: 'Completed', creator_count: 2 },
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
    // params = [account_id, content_type, caption, posted_at] — matches API route's VALUES ($1,$2,$3,$4)
    const [accountId, contentType, caption, postedAt] = params
    // Maps match seed.sql: creator 1 (Harsh) owns accounts 1 (YouTube) and 2 (Instagram)
    const PLATFORM_FOR_ACCOUNT: Record<number, string> = { 1: 'YouTube', 2: 'Instagram' }
    const USERNAME_FOR_ACCOUNT: Record<number, string> = { 1: 'harsh_ai_dev', 2: 'harsh.builds' }
    const accId = Number(accountId) || 2
    const newContent = {
      content_id: Date.now(),
      account_id: accId,
      caption: String(caption || 'New post'),
      content_type: String(contentType || 'Reel'),
      platform: PLATFORM_FOR_ACCOUNT[accId] || 'Instagram',
      username: USERNAME_FOR_ACCOUNT[accId] || 'harsh.builds',
      posted_at: String(postedAt || new Date().toISOString()),
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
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
