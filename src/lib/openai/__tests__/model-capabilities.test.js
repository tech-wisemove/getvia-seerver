import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isTemperatureUnsupportedError,
  modelPrefersJsonObject,
  modelSupportsCustomTemperature,
} from '../modelCapabilities.js'

test('reasoning-class models do not accept custom temperature', () => {
  for (const model of ['gpt-5.6-sol', 'gpt-5', 'gpt-5-mini', 'o1', 'o3-mini', 'o4-mini']) {
    assert.equal(modelSupportsCustomTemperature(model), false, model)
    assert.equal(modelPrefersJsonObject(model), true, model)
  }
})

test('gpt-4 family accepts custom temperature', () => {
  for (const model of ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini']) {
    assert.equal(modelSupportsCustomTemperature(model), true, model)
    assert.equal(modelPrefersJsonObject(model), false, model)
  }
})

test('detects temperature rejection errors', () => {
  const apiMsg = "Unsupported value: 'temperature' does not support 0.7 with this model. Only the default (1) value is supported."
  assert.equal(isTemperatureUnsupportedError({ status: 400, message: apiMsg }), true)
  assert.equal(isTemperatureUnsupportedError({ status: 400, param: 'temperature', message: 'x' }), true)
  assert.equal(isTemperatureUnsupportedError({ message: apiMsg }), true)
  assert.equal(isTemperatureUnsupportedError({ status: 500, message: apiMsg }), false)
  assert.equal(isTemperatureUnsupportedError({ status: 400, message: 'Invalid API key' }), false)
  assert.equal(isTemperatureUnsupportedError(null), false)
})
