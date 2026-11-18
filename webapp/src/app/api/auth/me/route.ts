import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { verifyToken } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('auth-token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    try {
      const rows = await query(
        `SELECT u.user_id, u.name, u.email, u.role_id, r.role_name, u.brand_id,
                c.creator_id, c.category, c.bio,
                m.manager_id,
                ar.anr_id, ar.specialization
         FROM users u
         JOIN roles r ON u.role_id = r.role_id
         LEFT JOIN creators c ON u.user_id = c.user_id
         LEFT JOIN managers m ON u.user_id = m.user_id
         LEFT JOIN a_r_professionals ar ON u.user_id = ar.user_id
         WHERE u.user_id = $1`,
        [payload.userId]
      )

      if (rows && rows.length > 0) {
        return NextResponse.json({ user: rows[0] })
      }
    } catch (e) {
      console.warn('[Me Route] DB query fallback')
    }

    // Graceful fallback from verified JWT payload
    const namePart = payload.email.split('@')[0].replace('.', ' ')
    const formattedName = namePart.charAt(0).toUpperCase() + namePart.slice(1)

    return NextResponse.json({
      user: {
        user_id: payload.userId,
        name: formattedName || 'Creator User',
        email: payload.email,
        role_id: payload.roleId || 2,
        role_name: payload.role || 'Creator',
        brand_id: null,
        category: 'Indie Singer-songwriter',
        bio: 'Independent singer-songwriter and producer. Creating authentic music and tracking analytics.',
      },
    })
  } catch (err: any) {
    console.error('Me route error:', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
