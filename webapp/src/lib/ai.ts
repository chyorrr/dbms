// Provider-agnostic structured generation. Gemini (free tier) when GEMINI_API_KEY is set,
// otherwise Claude when ANTHROPIC_API_KEY is set. Set AI_PROVIDER=gemini|claude to force one.
import type { z } from 'zod'

export interface AiRequest<S extends z.ZodType> {
  system: string
  prompt: string
  schema: S
}

export interface AiResult<T> {
  data: T
  model: string
  input: number
  output: number
}

export interface ChatMessage { role: 'user' | 'assistant'; content: string }
export interface ChatRequest { system: string; messages: ChatMessage[] }
export interface ChatResult { text: string; model: string }

export class AiError extends Error {
  constructor(message: string, public status = 502) {
    super(message)
  }
}

export type Provider = 'Gemini' | 'Claude'

export function aiProvider(): Provider | null {
  const forced = process.env.AI_PROVIDER?.toLowerCase()
  const gemini = !!process.env.GEMINI_API_KEY
  const claude = !!process.env.ANTHROPIC_API_KEY
  if (forced === 'claude' && claude) return 'Claude'
  if (forced === 'gemini' && gemini) return 'Gemini'
  if (gemini) return 'Gemini'
  if (claude) return 'Claude'
  return null
}

export async function aiModel(provider: Provider | null) {
  if (provider === 'Claude') return (await import('./claude')).CLAUDE_MODEL
  if (provider === 'Gemini') return (await import('./gemini')).GEMINI_MODEL
  return null
}

export async function generateStructured<S extends z.ZodType>(req: AiRequest<S>): Promise<AiResult<z.infer<S>> & { provider: Provider }> {
  const provider = aiProvider()
  if (provider === 'Gemini') return { ...(await (await import('./gemini')).geminiGenerate(req)), provider }
  if (provider === 'Claude') return { ...(await (await import('./claude')).claudeGenerate(req)), provider }
  throw new AiError('No AI provider configured — add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY', 501)
}

/** Free-text conversation (the Strategist chat). */
export async function generateChat(req: ChatRequest): Promise<ChatResult & { provider: Provider }> {
  const provider = aiProvider()
  if (provider === 'Gemini') return { ...(await (await import('./gemini')).geminiChat(req)), provider }
  if (provider === 'Claude') return { ...(await (await import('./claude')).claudeChat(req)), provider }
  throw new AiError('No AI provider configured — add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY', 501)
}

/**
 * Tiny in-memory guard so a public expo demo can't burn through the quota:
 * one generation per creator every 20 s, and a daily cap per server instance.
 */
const COOLDOWN_MS = 20_000
const DAILY_CAP = Number(process.env.AI_DAILY_LIMIT || process.env.CLAUDE_DAILY_LIMIT || 150)
const lastRun = new Map<number, number>()
let day = ''
let usedToday = 0

export function takeBudget(creatorId: number): string | null {
  const today = new Date().toISOString().slice(0, 10)
  if (today !== day) { day = today; usedToday = 0 }
  const wait = COOLDOWN_MS - (Date.now() - (lastRun.get(creatorId) || 0))
  if (wait > 0) return `Give the AI ${Math.ceil(wait / 1000)}s to cool down`
  if (usedToday >= DAILY_CAP) return 'Daily AI limit reached for this server'
  lastRun.set(creatorId, Date.now())
  usedToday++
  return null
}
