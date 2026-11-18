import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const { name, category, bio, userId = 9 } = await request.json()

    // 1. Update user name
    if (name) {
      await query(`UPDATE users SET name = $1 WHERE user_id = $2`, [name, userId]).catch(() => {})
    }

    // 2. Update creator category and bio
    if (category || bio) {
      await query(
        `UPDATE creators SET category = $1, bio = $2 WHERE user_id = $3`,
        [category || 'General', bio || '', userId]
      ).catch(() => {})
    }

    return NextResponse.json({ success: true, updated: { name, category, bio } })
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
  }
}

