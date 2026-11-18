export interface User {
  user_id: number
  name: string
  email: string
  role_id: number
  role_name: string
  brand_id: number | null
  created_at: string
}

export interface Creator {
  creator_id: number
  user_id: number
  name: string
  email: string
  category: string
  bio: string | null
}

export interface SocialAccount {
  account_id: number
  creator_id: number
  platform: string
  username: string
  followers: number
  created_at: string
}

export interface GrowthPoint {
  account_id: number
  recorded_at: string
  follower_count: number
  platform?: string
  username?: string
}

export interface Content {
  content_id: number
  account_id: number
  platform: string
  username: string
  content_type: string
  caption: string | null
  posted_at: string
  source_post_id: string | null
}

export interface EngagementMetrics {
  metric_id: number
  content_id: number
  likes: number
  comments: number
  shares: number
  views: number
  saves: number
  recorded_at: string
}

export interface Keyword {
  keyword_id: number
  keyword: string
  category: string
}

export interface Campaign {
  campaign_id: number
  brand_id: number
  brand_name: string
  name: string
  start_date: string
  end_date: string
  creator_count?: number
}

export interface CampaignCreator {
  campaign_id: number
  creator_id: number
  creator_name: string
  status: string
  joined_at: string
}

export interface AIInsight {
  insight_id: number
  creator_id: number
  insight_type: string
  insight_text: string
  generated_at: string
}

export interface DashboardStats {
  totalFollowers: number
  avgLikes: number
  totalViews: number
  contentCount: number
}

export interface ContentWithMetrics extends Content {
  likes: number
  comments: number
  shares: number
  views: number
  saves: number
  score: number
}

export interface CreatorDiscovery {
  creator_id: number
  name: string
  email: string
  category: string
  bio: string | null
  total_followers: number
  platforms_count: number
  platforms: string
  avg_likes: number
  avg_views: number
}

