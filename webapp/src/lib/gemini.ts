// Server-only Gemini provider (@google/genai). Needs GEMINI_API_KEY (aistudio.google.com → Get API key; free tier).
import { GoogleGenAI, ApiError, FinishReason } from '@google/genai'
import { z } from 'zod'
import { AiError, type AiRequest, type AiResult } from './ai'

export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash'

let client: GoogleGenAI | null = null
const gemini = () => (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }))

function toAiError(err: unknown): AiError {
  if (err instanceof AiError) return err
  if (err instanceof ApiError) {
    const msg = err.message || ''
    if (err.status === 429) return new AiError('Gemini free-tier quota hit — wait a minute and try again', 429)
    if (err.status === 404) return new AiError(`Gemini model "${GEMINI_MODEL}" not found — set GEMINI_MODEL to a model your key can use`)
    if (err.status === 401 || err.status === 403 || /API key/i.test(msg)) return new AiError('The Gemini API key is invalid or not allowed to use this model')
    if (err.status === 503) return new AiError('Gemini is overloaded right now — try again in a moment', 503)
    return new AiError(`Gemini API error ${err.status}: ${msg.slice(0, 160)}`)
  }
  if (err instanceof SyntaxError) return new AiError('Gemini returned malformed JSON — try again')
  return new AiError('Could not reach the Gemini API')
}

/** zod → plain JSON Schema for responseJsonSchema (drop the $schema marker; Gemini doesn't need it). */
function jsonSchemaOf(schema: z.ZodType) {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>
  return rest
}

export async function geminiGenerate<S extends z.ZodType>(req: AiRequest<S>): Promise<AiResult<z.infer<S>>> {
  try {
    const res = await gemini().models.generateContent({
      model: GEMINI_MODEL,
      contents: req.prompt,
      config: {
        systemInstruction: req.system,
        responseMimeType: 'application/json',
        responseJsonSchema: jsonSchemaOf(req.schema),
        temperature: 0.4,
        abortSignal: AbortSignal.timeout(60_000),
      },
    })
    if (res.promptFeedback?.blockReason) throw new AiError(`Gemini blocked the request (${res.promptFeedback.blockReason})`)
    const finish = res.candidates?.[0]?.finishReason
    if (finish === FinishReason.MAX_TOKENS) throw new AiError('Gemini returned an incomplete answer — try again')
    if (finish === FinishReason.SAFETY) throw new AiError('Gemini declined to answer for this data')
    const text = res.text
    if (!text) throw new AiError('Gemini returned an empty answer — try again')
    const parsed = req.schema.safeParse(JSON.parse(text))
    if (!parsed.success) throw new AiError('Gemini\'s answer did not match the expected format — try again')
    return {
      data: parsed.data,
      model: res.modelVersion || GEMINI_MODEL,
      input: res.usageMetadata?.promptTokenCount ?? 0,
      output: (res.usageMetadata?.candidatesTokenCount ?? 0) + (res.usageMetadata?.thoughtsTokenCount ?? 0),
    }
  } catch (err) {
    throw toAiError(err)
  }
}
