import assert from 'node:assert/strict'
import test from 'node:test'
import { HttpError } from '../../middleware/errorHandler.js'
import { AiErrorCodes, completeChatText, resolveProductModel } from '../ai/openaiChat.js'

const TEMP_ERROR_MSG =
  "Unsupported value: 'temperature' does not support 0.7 with this model. Only the default (1) value is supported."

function apiError(status, message, extra = {}) {
  return Object.assign(new Error(message), { status, ...extra })
}

/** Fake OpenAI client: each call shifts the next scripted response (value or Error). */
function fakeClient(responses) {
  const calls = []
  return {
    calls,
    chat: {
      completions: {
        async create(body) {
          calls.push(body)
          const next = responses.shift()
          if (next instanceof Error) throw next
          return { choices: [{ message: { content: next } }] }
        },
      },
    },
  }
}

function quiet(fn) {
  return async () => {
    const { error, warn } = console
    console.error = () => {}
    console.warn = () => {}
    try {
      await fn()
    } finally {
      console.error = error
      console.warn = warn
    }
  }
}

const base = { system: 'sys', user: 'hello', temperature: 0.7, operation: 'test' }

test('sol model: temperature is omitted', async () => {
  const client = fakeClient(['  ok  '])
  const result = await completeChatText({ ...base, model: 'gpt-5.6-sol', client })
  assert.equal(result.text, 'ok')
  assert.equal(result.model, 'gpt-5.6-sol')
  assert.equal(Object.hasOwn(client.calls[0], 'temperature'), false)
})

test('gpt-4o: temperature is sent', async () => {
  const client = fakeClient(['ok'])
  await completeChatText({ ...base, model: 'gpt-4o', client })
  assert.equal(client.calls[0].temperature, 0.7)
})

test('temperature rejection retries once without temperature', quiet(async () => {
  const client = fakeClient([apiError(400, TEMP_ERROR_MSG), 'recovered'])
  const result = await completeChatText({ ...base, model: 'gpt-4o-future', client })
  assert.equal(result.text, 'recovered')
  assert.equal(client.calls.length, 2)
  assert.equal(client.calls[0].temperature, 0.7)
  assert.equal(Object.hasOwn(client.calls[1], 'temperature'), false)
}))

test('other 400 errors: no retry, generic 502 without provider text', quiet(async () => {
  const client = fakeClient([apiError(400, 'Secret provider detail: bad request')])
  await assert.rejects(
    completeChatText({ ...base, model: 'gpt-4o', client }),
    (err) => {
      assert.ok(err instanceof HttpError)
      assert.equal(err.status, 502)
      assert.equal(err.code, AiErrorCodes.PROVIDER_ERROR)
      assert.doesNotMatch(err.message, /Secret provider detail/)
      return true
    },
  )
  assert.equal(client.calls.length, 1)
}))

test('429 maps to 503 AI_QUOTA', quiet(async () => {
  const client = fakeClient([apiError(429, 'Rate limit reached')])
  await assert.rejects(completeChatText({ ...base, model: 'gpt-4o', client }), (err) => {
    assert.equal(err.status, 503)
    assert.equal(err.code, AiErrorCodes.QUOTA)
    assert.equal(err.retryable, true)
    return true
  })
}))

test('insufficient_quota is not retryable', quiet(async () => {
  const client = fakeClient([apiError(429, 'quota', { code: 'insufficient_quota' })])
  await assert.rejects(completeChatText({ ...base, model: 'gpt-4o', client }), (err) => {
    assert.equal(err.code, AiErrorCodes.QUOTA)
    assert.equal(err.retryable, false)
    return true
  })
}))

test('abort maps to 504 AI_TIMEOUT', quiet(async () => {
  const abort = Object.assign(new Error('Request was aborted.'), { name: 'APIUserAbortError' })
  const client = fakeClient([abort])
  await assert.rejects(completeChatText({ ...base, model: 'gpt-4o', client }), (err) => {
    assert.equal(err.status, 504)
    assert.equal(err.code, AiErrorCodes.TIMEOUT)
    return true
  })
}))

test('resolveProductModel ignores OPENAI_MODEL and prefers content > medium', () => {
  const keys = ['OPENAI_MODEL', 'OPENAI_CONTENT_MODEL', 'OPENAI_MEDIUM_MODEL']
  const previous = Object.fromEntries(keys.map((k) => [k, process.env[k]]))
  try {
    process.env.OPENAI_MODEL = 'gpt-5.6-sol'
    delete process.env.OPENAI_CONTENT_MODEL
    delete process.env.OPENAI_MEDIUM_MODEL
    assert.equal(resolveProductModel(), 'gpt-4o-mini')

    process.env.OPENAI_MEDIUM_MODEL = 'gpt-4o'
    assert.equal(resolveProductModel(), 'gpt-4o')

    process.env.OPENAI_CONTENT_MODEL = 'gpt-4.1-mini'
    assert.equal(resolveProductModel(), 'gpt-4.1-mini')
  } finally {
    for (const k of keys) {
      if (previous[k] == null) delete process.env[k]
      else process.env[k] = previous[k]
    }
  }
})
