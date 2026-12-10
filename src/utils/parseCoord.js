/**
 * Null-safe coordinate parse.
 * `Number(null) === 0`, so never use bare Number() for lat/lng.
 * @param {unknown} value
 * @returns {number | null}
 */
export function parseCoord(value) {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(String(value).trim())
  return Number.isFinite(n) ? n : null
}

/**
 * True when both lat and lng are finite and not the Null Island sentinel (0, 0).
 * @param {unknown} lat
 * @param {unknown} lng
 */
export function hasValidLatLng(lat, lng) {
  const a = parseCoord(lat)
  const b = parseCoord(lng)
  if (a === null || b === null) return false
  if (a === 0 && b === 0) return false
  return true
}
