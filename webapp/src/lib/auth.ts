import bcrypt from 'bcryptjs'
import crypto from 'crypto'

export interface TokenPayload {
  userId: number
  role: string
}

const SECRET = process.env.JWT_SECRET || process.env.DATABASE_URL || 'post-dev-secret'
const WEEK_MS = 7 * 24 * 3600 * 1000

function sign(data: string) {
  return crypto.createHmac('sha256', SECRET).update(data).digest('base64url')
}

export function signToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + WEEK_MS })).toString('base64url')
  return `${body}.${sign(body)}`
}

export function verifyToken(token: string | undefined): TokenPayload | null {
  if (!token) return null
  const [body, mac] = token.split('.')
  if (!body || !mac) return null
  const expected = sign(body)
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (!data.exp || data.exp < Date.now()) return null
    return { userId: Number(data.userId), role: String(data.role) }
  } catch {
    return null
  }
}

export const hashPassword = (password: string) => bcrypt.hash(password, 10)
export const comparePassword = (plain: string, hash: string) => bcrypt.compare(plain, hash).catch(() => false)

export const AUTH_COOKIE = 'auth-token'
export const cookieOptions = {
  httpOnly: true,
  path: '/',
  maxAge: WEEK_MS / 1000,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
}
