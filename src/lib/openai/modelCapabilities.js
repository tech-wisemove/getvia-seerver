/**
 * OpenAI model capability checks shared by the website builder and product AI.
 * Keep this module dependency-free so any layer can import it.
 */

const FIXED_SAMPLING_MODEL = /(gpt-5|\bsol\b|^o[1-9]|o[1-9]-)/

/** gpt-5 / o-series / sol models reject custom temperature and some json_schema payloads. */
export function modelSupportsCustomTemperature(model) {
  return !FIXED_SAMPLING_MODEL.test(String(model || '').toLowerCase())
}

export function modelPrefersJsonObject(model) {
  return FIXED_SAMPLING_MODEL.test(String(model || '').toLowerCase())
}

/** True when the provider rejected the request because of the temperature parameter. */
export function isTemperatureUnsupportedError(err) {
  if (!err) return false
  if (err.param === 'temperature') return true
  const status = err.status ?? err.statusCode
  if (status != null && status !== 400) return false
  return /temperature/i.test(String(err.message || err))
}
