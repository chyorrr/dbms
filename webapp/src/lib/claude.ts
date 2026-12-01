// Server-only wrapper around the Anthropic SDK. Needs ANTHROPIC_API_KEY (console.anthropic.com).
import Anthropic from '@anthropic-ai/sdk'

export const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5'
export const claudeEnabled = () => !!process.env.ANTHROPIC_API_KEY

let client: Anthropic | null = null
export function claude() {
  if (!client) client = new Anthropic({ timeout: 90_000, maxRetries: 1 })
  return client
}

export class ClaudeError extends Error {
  constructor(message: string, public status = 502) {
    super(message)
  }
}

/** Map SDK errors to a short message the UI can show. */
export function claudeErrorMessage(err: unknown): ClaudeError {
  if (err instanceof ClaudeError) return err
  if (err instanceof Anthropic.AuthenticationError) return new ClaudeError('The Anthropic API key is invalid', 502)
  if (err instanceof Anthropic.PermissionDeniedError) return new ClaudeError('This Anthropic API key cannot use that model', 502)
  if (err instanceof Anthropic.RateLimitError) return new ClaudeError('Claude is rate-limited right now — try again in a minute', 429)
  if (err instanceof Anthropic.BadRequestError) return new ClaudeError(`Claude rejected the request: ${err.message}`, 502)
  if (err instanceof Anthropic.APIConnectionError) return new ClaudeError('Could not reach the Claude API', 502)
  if (err instanceof Anthropic.APIError) return new ClaudeError(`Claude API error ${err.status ?? ''}`.trim(), 502)
  return new ClaudeError('Claude request failed', 502)
}

/**
 * Tiny in-memory guard so a public expo demo can't burn through the API budget:
 * one generation per creator every COOLDOWN seconds, and a daily cap per server instance.
 */
const COOLDOWN_MS = 20_000
const DAILY_CAP = Number(process.env.CLAUDE_DAILY_LIMIT || 150)
const lastRun = new Map<number, number>()
let day = ''
let usedToday = 0

export function takeBudget(creatorId: number): string | null {
  const today = new Date().toISOString().slice(0, 10)
  if (today !== day) { day = today; usedToday = 0 }
  const wait = COOLDOWN_MS - (Date.now() - (lastRun.get(creatorId) || 0))
  if (wait > 0) return `Give Claude ${Math.ceil(wait / 1000)}s to cool down`
  if (usedToday >= DAILY_CAP) return 'Daily Claude limit reached for this server'
  lastRun.set(creatorId, Date.now())
  usedToday++
  return null
}
