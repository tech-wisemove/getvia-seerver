import OpenAI from 'openai'
import { HttpError } from '../../middleware/errorHandler.js'
import {
  isTemperatureUnsupportedError,
  modelSupportsCustomTemperature,
} from '../../lib/openai/modelCapabilities.js'

/**
 * Plain-text chat completions for product AI (owner copy, analytics insights).
 * Uses OPENAI_API_KEY, not the website-builder key.
 */

const DEFAULT_TIMEOUT_MS = 30_000
const FALLBACK_MODEL = 'gpt-4o-mini'

export const AiErrorCodes = Object.freeze({
  NOT_CONFIGURED: 'AI_NOT_CONFIGURED',
  QUOTA: 'AI_QUOTA',
  TIMEOUT: 'AI_TIMEOUT',
  PROVIDER_ERROR: 'AI_PROVIDER_ERROR',
  EMPTY_RESPONSE: 'AI_EMPTY_RESPONSE',
})

let cachedClient = null
let cachedKey = null

export function getProductOpenAiClient() {
  const apiKey = process.env.OPENAI_API_KEY?.trim()
  if (!apiKey) {
    throw new HttpError(503, 'AI is not configured. Set OPENAI_API_KEY on the server.', {
      code: AiErrorCodes.NOT_CONFIGURED,
      retryable: false,
    })
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new OpenAI({ apiKey })
    cachedKey = apiKey
  }
  return cachedClient
}

/**
 * Content-tier model for short copywriting tasks.
 * Deliberately ignores OPENAI_MODEL, which is the complex (reasoning) tier.
 */
export function resolveProductModel() {
  return (
    process.env.OPENAI_CONTENT_MODEL?.trim() ||
    process.env.OPENAI_MEDIUM_MODEL?.trim() ||
    FALLBACK_MODEL
  )
}

function isAbortError(err) {
  const name = String(err?.name || '')
  return /abort|timeout/i.test(name) || /aborted|timed out/i.test(String(err?.message || ''))
}

function toHttpError(err) {
  if (err instanceof HttpError) return err
  const status = err?.status ?? err?.statusCode
  if (status === 429) {
    const exhausted = err?.code === 'insufficient_quota'
    return new HttpError(503, 'AI is temporarily unavailable. Please try again shortly.', {
      code: AiErrorCodes.QUOTA,
      retryable: !exhausted,
    })
  }
  if (isAbortError(err)) {
    return new HttpError(504, 'The AI service took too long to respond. Please try again.', {
      code: AiErrorCodes.TIMEOUT,
      retryable: true,
    })
  }
  return new HttpError(502, 'The AI service could not complete this request. Please try again.', {
    code: AiErrorCodes.PROVIDER_ERROR,
    retryable: status == null || status >= 500,
  })
}

/**
 * @param {object} args
 * @param {string} args.system
 * @param {string} args.user
 * @param {number} [args.temperature] sent only when the model supports it
 * @param {string} args.operation label for logs
 * @param {string} [args.model] defaults to resolveProductModel()
 * @param {number} [args.timeoutMs]
 * @param {AbortSignal} [args.signal]
 * @param {object} [args.client] OpenAI-compatible client (tests)
 * @returns {Promise<{ text: string, model: string }>}
 */
export async function completeChatText({
  system,
  user,
  temperature,
  operation = 'chat',
  model = resolveProductModel(),
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal,
  client,
}) {
  const openai = client || getProductOpenAiClient()
  const timeout = AbortSignal.timeout(timeoutMs)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout

  const body = {
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  }
  if (temperature != null && modelSupportsCustomTemperature(model)) {
    body.temperature = temperature
  }

  const create = (payload) => openai.chat.completions.create(payload, { signal: combined })

  let resp
  try {
    try {
      resp = await create(body)
    } catch (err) {
      // Guard for models the capability regex does not know about yet.
      if (body.temperature == null || !isTemperatureUnsupportedError(err)) throw err
      const { temperature: _drop, ...withoutTemp } = body
      console.warn('[ai] retrying without temperature', { operation, model })
      resp = await create(withoutTemp)
    }
  } catch (err) {
    console.error('[ai]', {
      operation,
      model,
      status: err?.status ?? err?.statusCode,
      code: err?.code,
      message: err?.message,
    })
    throw toHttpError(err)
  }

  return { text: String(resp?.choices?.[0]?.message?.content || '').trim(), model }
}
