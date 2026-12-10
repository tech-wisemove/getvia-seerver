import { hasValidLatLng, parseCoord } from '../utils/parseCoord.js'

/** Drop partial GeoJSON that breaks MongoDB 2dsphere indexes (e.g. type:"Point" without coordinates). */
export function sanitizeBusinessGeoFields(business) {
  if (!business) return

  const loc = business.location
  if (loc && typeof loc === 'object') {
    const c = loc.coordinates
    const lng = Array.isArray(c) && c.length === 2 ? parseCoord(c[0]) : null
    const lat = Array.isArray(c) && c.length === 2 ? parseCoord(c[1]) : null
    if (!hasValidLatLng(lat, lng)) {
      business.set('location', undefined)
      business.markModified('location')
    }
  }

  const ml = business.mapLocation
  if (!ml || typeof ml !== 'object') return

  const lat = parseCoord(ml.coordinates?.lat)
  const lng = parseCoord(ml.coordinates?.lng)
  if (!hasValidLatLng(lat, lng)) {
    business.set('mapLocation', undefined)
    business.markModified('mapLocation')
    return
  }

  const gpCoords = ml.geoPoint?.coordinates
  const gpLng = Array.isArray(gpCoords) && gpCoords.length === 2 ? parseCoord(gpCoords[0]) : null
  const gpLat = Array.isArray(gpCoords) && gpCoords.length === 2 ? parseCoord(gpCoords[1]) : null
  const gpValid = hasValidLatLng(gpLat, gpLng)
  if (!gpValid) {
    const plain = typeof ml.toObject === 'function' ? ml.toObject() : { ...ml }
    business.set('mapLocation', {
      ...plain,
      coordinates: { lat, lng },
      geoPoint: { type: 'Point', coordinates: [lng, lat] },
    })
    business.markModified('mapLocation')
  }
}
