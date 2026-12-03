// Server-only Gemini provider (@google/genai). Needs GEMINI_API_KEY (aistudio.google.com → Get API key; free tier).
// Free-tier models are often "overloaded" (503) or rate-limited (429), so every call walks a fallback
// chain of models before giving up — the user sees an answer, not an error.
import { GoogleGenAI, ApiError, FinishReason } from '@google/genai'
import { z } from 'zod'
import { AiError, type AiRequest, type AiResult, type ChatRequest, type ChatResult } from './ai'

export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash'
const FALLBACKS = [GEMINI_MODEL, ...(process.env.GEMINI_FALLBACKS || 'gemini-flash-latest,gemini-2.5-flash,gemini-flash-lite-latest').split(',')]
  .map(s => s.trim()).filter((m, i, a) => m && a.indexOf(m) === i)

let client: GoogleGenAI | null = null
const gemini = () => (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }))

function toAiError(err: unknown, model: string): AiError {
  if (err instanceof AiError) return err
  if (err instanceof ApiError) {
    const msg = err.message || ''
    if (err.status === 429) return new AiError('Gemini free-tier quota hit — wait a minute and try again', 429)
    if (err.status === 404) return new AiError(`Gemini model "${model}" not found — set GEMINI_MODEL to a model your key can use`)
    if (err.status === 401 || err.status === 403 || /API key/i.test(msg)) return new AiError('The Gemini API key is invalid or not allowed to use this model')
    if (err.status === 503) return new AiError('Gemini is overloaded right now — try again in a moment', 503)
    return new AiError(`Gemini API error ${err.status}: ${msg.slice(0, 160)}`)
  }
  if (err instanceof SyntaxError) return new AiError('Gemini returned malformed JSON — try again')
  if ((err as any)?.name === 'TimeoutError' || (err as any)?.name === 'AbortError') return new AiError('Gemini took too long — try again', 504)
  return new AiError('Could not reach the Gemini API')
}

/** Worth trying the next model? (overloaded, rate-limited, missing model, server error, bad output) */
const retryable = (e: AiError) => [429, 503, 504].includes(e.status) || /not found|malformed|incomplete|empty|did not match|API error 5/i.test(e.message)

async function withFallback<T>(fn: (model: string) => Promise<T>): Promise<T> {
  let last: AiError | null = null
  for (const model of FALLBACKS) {
    try {
      return await fn(model)
    } catch (err) {
      last = toAiError(err, model)
      if (!retryable(last)) throw last
    }
  }
  throw last || new AiError('Gemini request failed')
}

/** zod → plain JSON Schema for responseJsonSchema (drop the $schema marker; Gemini doesn't need it). */
function jsonSchemaOf(schema: z.ZodType) {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>
  return rest
}

function checkFinish(res: any) {
  if (res.promptFeedback?.blockReason) throw new AiError(`Gemini blocked the request (${res.promptFeedback.blockReason})`)
  const finish = res.candidates?.[0]?.finishReason
  if (finish === FinishReason.MAX_TOKENS) throw new AiError('Gemini returned an incomplete answer — try again')
  if (finish === FinishReason.SAFETY) throw new AiError('Gemini declined to answer for this data')
  if (!res.text) throw new AiError('Gemini returned an empty answer — try again')
}

export async function geminiGenerate<S extends z.ZodType>(req: AiRequest<S>): Promise<AiResult<z.infer<S>>> {
  return withFallback(async model => {
    const res = await gemini().models.generateContent({
      model,
      contents: req.prompt,
      config: {
        systemInstruction: req.system,
        responseMimeType: 'application/json',
        responseJsonSchema: jsonSchemaOf(req.schema),
        temperature: 0.4,
        abortSignal: AbortSignal.timeout(45_000),
      },
    })
    checkFinish(res)
    const parsed = req.schema.safeParse(JSON.parse(res.text!))
    if (!parsed.success) throw new AiError('Gemini\'s answer did not match the expected format — try again')
    return {
      data: parsed.data,
      model: res.modelVersion || model,
      input: res.usageMetadata?.promptTokenCount ?? 0,
      output: (res.usageMetadata?.candidatesTokenCount ?? 0) + (res.usageMetadata?.thoughtsTokenCount ?? 0),
    }
  })
}

export async function geminiChat(req: ChatRequest): Promise<ChatResult> {
  return withFallback(async model => {
    const res = await gemini().models.generateContent({
      model,
      contents: req.messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      config: {
        systemInstruction: req.system,
        temperature: 0.6,
        maxOutputTokens: 4096,
        abortSignal: AbortSignal.timeout(45_000),
      },
    })
    checkFinish(res)
    return { text: res.text!.trim(), model: res.modelVersion || model }
  })
}
