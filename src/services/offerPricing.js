/**
 * Offer ↔ Services & Products pricing rules.
 * Keep in sync with admin-business/src/lib/offerPricing.js and frontend/src/lib/offerPricing.js.
 */

/**
 * Parse a stored price label into a positive number. Returns null for anything that is not a
 * single fixed amount ("From ₹999", "Free", "", "0") — never silently 0.
 */
export function parsePriceAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null
  let s = String(value ?? '').trim()
  if (!s) return null
  s = s
    .replace(/^(₹|rs\.?|inr|usd|\$)\s*/i, '')
    .replace(/\s*\/-\s*$/, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const n = Number(s)
  return n > 0 ? n : null
}

/** Whole-number discount percentage, or null when the pair is not a valid discount. */
export function discountPercent(actual, offer) {
  const a = parsePriceAmount(actual)
  const o = parsePriceAmount(offer)
  if (a == null || o == null || o >= a) return null
  const pct = Math.round(((a - o) / a) * 100)
  return pct > 0 ? pct : null
}

function clampWords(text, max) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean)
  return words.slice(0, max).join(' ')
}

class OfferValidationError extends Error {
  constructor(message) {
    super(message)
    this.status = 400
  }
}

/**
 * Normalize an incoming `offers` array against the business's services.
 *
 * - Offers without `serviceId` (legacy / free text) pass through unchanged.
 * - If an incoming offer matches an existing one by `_id` and omits `serviceId`, the stored
 *   `serviceId` is carried over (callers such as the AI builder may drop the field).
 * - Linked offers keep their stored `priceActual` snapshot while the linked service is unchanged;
 *   otherwise the snapshot (and title) are taken from the service's current data.
 * - Offer price must be a positive amount lower than the original price.
 * - A service may have at most one offer.
 *
 * @param {object[]} offers incoming offers
 * @param {{ services?: object[], existingOffers?: object[] }} ctx
 * @returns {object[]}
 * @throws {OfferValidationError}
 */
export function normalizeServiceLinkedOffers(offers, { services = [], existingOffers = [] } = {}) {
  if (!Array.isArray(offers)) return offers
  const servicesById = new Map(
    (services || []).filter((s) => s && s._id != null).map((s) => [String(s._id), s]),
  )
  const existingById = new Map(
    (existingOffers || []).filter((o) => o && o._id != null).map((o) => [String(o._id), o]),
  )
  const seen = new Set()

  return offers.map((raw) => {
    if (!raw || typeof raw !== 'object') return raw
    const offer = { ...raw }
    const existing = offer._id != null ? existingById.get(String(offer._id)) : undefined

    if (offer.serviceId === undefined && existing?.serviceId) {
      offer.serviceId = existing.serviceId
    }
    const serviceId = String(offer.serviceId || '').trim()
    offer.serviceId = serviceId
    if (!serviceId) return offer

    if (seen.has(serviceId)) {
      throw new OfferValidationError('Only one offer is allowed per service.')
    }
    seen.add(serviceId)

    const keepSnapshot =
      existing &&
      String(existing.serviceId || '') === serviceId &&
      parsePriceAmount(existing.priceActual) != null

    if (keepSnapshot) {
      offer.priceActual = existing.priceActual
      const service = servicesById.get(serviceId)
      offer.title = clampWords(service?.title || existing.title || offer.title || '', 8)
    } else {
      const service = servicesById.get(serviceId)
      if (!service) {
        throw new OfferValidationError('The selected service no longer exists. Choose another service.')
      }
      if (parsePriceAmount(service.price) == null) {
        throw new OfferValidationError(
          `“${service.title || 'Selected service'}” has no valid price. Add a price in Services & Products first.`,
        )
      }
      offer.priceActual = String(service.price).trim()
      offer.title = clampWords(service.title || '', 8)
    }

    const actual = parsePriceAmount(offer.priceActual)
    const promo = parsePriceAmount(offer.priceOffer)
    if (promo == null) {
      throw new OfferValidationError('Offer price must be a number greater than zero.')
    }
    if (promo >= actual) {
      throw new OfferValidationError('Offer price must be lower than the original price.')
    }
    offer.priceOffer = String(offer.priceOffer).trim()
    return offer
  })
}
