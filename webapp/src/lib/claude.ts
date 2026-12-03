// Server-only Claude provider (Anthropic SDK). Needs ANTHROPIC_API_KEY (console.anthropic.com).
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import type { z } from 'zod'
import { AiError, type AiRequest, type AiResult, type ChatRequest, type ChatResult } from './ai'

export const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5'

let client: Anthropic | null = null
const claude = () => (client ??= new Anthropic({ timeout: 90_000, maxRetries: 1 }))

function toAiError(err: unknown): AiError {
  if (err instanceof AiError) return err
  if (err instanceof Anthropic.AuthenticationError) return new AiError('The Anthropic API key is invalid')
  if (err instanceof Anthropic.PermissionDeniedError) return new AiError('This Anthropic API key cannot use that model')
  if (err instanceof Anthropic.RateLimitError) return new AiError('Claude is rate-limited right now — try again in a minute', 429)
  if (err instanceof Anthropic.BadRequestError) return new AiError(`Claude rejected the request: ${err.message}`)
  if (err instanceof Anthropic.APIConnectionError) return new AiError('Could not reach the Claude API')
  if (err instanceof Anthropic.APIError) return new AiError(`Claude API error ${err.status ?? ''}`.trim())
  return new AiError('Claude request failed')
}

export async function claudeGenerate<S extends z.ZodType>(req: AiRequest<S>): Promise<AiResult<z.infer<S>>> {
  try {
    const res = await claude().beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(req.schema) },
      system: req.system,
      messages: [{ role: 'user', content: req.prompt }],
    })
    if (res.stop_reason === 'refusal') throw new AiError('Claude declined to answer for this data')
    if (res.stop_reason === 'max_tokens' || !res.parsed_output) throw new AiError('Claude returned an incomplete answer — try again')
    return {
      data: res.parsed_output as z.infer<S>,
      model: res.model,
      input: res.usage.input_tokens,
      output: res.usage.output_tokens,
    }
  } catch (err) {
    throw toAiError(err)
  }
}

export async function claudeChat(req: ChatRequest): Promise<ChatResult> {
  try {
    const res = await claude().messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 4096,
      system: req.system,
      messages: req.messages.map(m => ({ role: m.role, content: m.content })),
    })
    if (res.stop_reason === 'refusal') throw new AiError('Claude declined to answer this')
    const text = res.content.map(b => (b.type === 'text' ? b.text : '')).join('').trim()
    if (!text) throw new AiError('Claude returned an empty answer — try again')
    return { text, model: res.model }
  } catch (err) {
    throw toAiError(err)
  }
}
