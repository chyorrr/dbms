import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { query } from './db'
import { AUTH_COOKIE, verifyToken } from './auth'

export type Role = 'Administrator' | 'Creator' | 'Manager' | 'A&R / Talent Scout' | 'Brand / Marketing Professional'

export interface Session {
  userId: number
  name: string
  email: string
  role: Role
  roleId: number
  brandId: number | null
  brandName: string | null
  creatorId: number | null
  managerId: number | null
  anrId: number | null
  specialization: string | null
}

export const SESSION_SQL = `
  SELECT u.user_id, u.name, u.email, u.role_id, r.role_name,
         u.brand_id, b.name AS brand_name,
         c.creator_id, m.manager_id, ar.anr_id, ar.specialization
    FROM users u
    JOIN roles r               ON r.role_id  = u.role_id
    LEFT JOIN brands b         ON b.brand_id = u.brand_id
    LEFT JOIN creators c       ON c.user_id  = u.user_id
    LEFT JOIN managers m       ON m.user_id  = u.user_id
    LEFT JOIN a_r_professionals ar ON ar.user_id = u.user_id
   WHERE u.user_id = $1`

export async function loadSession(userId: number): Promise<Session | null> {
  const rows = await query(SESSION_SQL, [userId])
  const u = rows[0]
  if (!u) return null
  return {
    userId: u.user_id,
    name: u.name,
    email: u.email,
    role: u.role_name,
    roleId: u.role_id,
    brandId: u.brand_id,
    brandName: u.brand_name,
    creatorId: u.creator_id,
    managerId: u.manager_id,
    anrId: u.anr_id,
    specialization: u.specialization,
  }
}

/** Reads the signed cookie and loads the user from the DB. Works in route handlers and server components. */
export async function getSession(): Promise<Session | null> {
  const payload = verifyToken(cookies().get(AUTH_COOKIE)?.value)
  if (!payload) return null
  return loadSession(payload.userId)
}

/** For route handlers: returns the session or a 401 response. */
export async function requireSession(): Promise<Session | NextResponse> {
  try {
    const s = await getSession()
    return s ?? NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Database error' }, { status: 503 })
  }
}

export function homeFor(role: string): string {
  switch (role) {
    case 'Manager': return '/crew'
    case 'A&R / Talent Scout': return '/discover'
    case 'Brand / Marketing Professional': return '/campaigns'
    case 'Administrator': return '/under-the-hood'
    default: return '/dashboard'
  }
}

export const ROLE_SHORT: Record<string, string> = {
  'Administrator': 'Admin',
  'Creator': 'Creator',
  'Manager': 'Manager',
  'A&R / Talent Scout': 'A&R Scout',
  'Brand / Marketing Professional': 'Brand',
}
