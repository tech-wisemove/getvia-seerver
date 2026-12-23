import { Business } from '../models/Business.js'
import { BusinessContent } from '../models/BusinessContent.js'
import { User } from '../models/User.js'
import { HttpError } from '../middleware/errorHandler.js'
import { sanitizeBusinessGeoFields } from './businessGeoSanitize.js'
import { hasValidLatLng, parseCoord } from '../utils/parseCoord.js'
import {
  collectBusinessContentPublicIds,
  collectBusinessPublicIds,
  destroyCloudinaryPublicIds,
  publicIdsToDelete,
} from '../../services/cloudinaryCleanup.service.js'
import { normalizeServiceLinkedOffers } from './offerPricing.js'
import { assertTemplateAllowed } from './planEntitlements.service.js'
import { defaultTemplateForCategory, isActiveTemplateId } from '../config/retiredTemplates.js'

export function normalizePointLocation(raw) {
  if (!raw || typeof raw !== 'object') return undefined
  if (raw.type !== 'Point') return undefined
  const c = raw.coordinates
  if (!Array.isArray(c) || c.length !== 2) return undefined
  const lng = parseCoord(c[0])
  const lat = parseCoord(c[1])
  if (!hasValidLatLng(lat, lng)) return undefined
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return undefined
  return { type: 'Point', coordinates: [lng, lat] }
}

export function normalizeMapLocation(raw) {
  if (!raw || typeof raw !== 'object') return undefined
  const lat = parseCoord(raw?.coordinates?.lat)
  const lng = parseCoord(raw?.coordinates?.lng)
  if (!hasValidLatLng(lat, lng)) return undefined
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return undefined

  const formattedAddress = String(raw.formattedAddress || '').trim()
  const placeId = String(raw.placeId || '').trim()
  const googleMapLink = String(raw.googleMapLink || '').trim()

  return {
    formattedAddress,
    placeId,
    googleMapLink: googleMapLink || `https://www.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}`,
    coordinates: { lat, lng },
    geoPoint: { type: 'Point', coordinates: [lng, lat] },
  }
}

function countWords(text) {
  const t = String(text || '').trim()
  if (!t) return 0
  return t.split(/\s+/).length
}

/** Business tagline (stored as `business.description`): one line, max 60 characters. */
export const BUSINESS_TAGLINE_MAX_CHARS = 60

/** Trim and collapse all whitespace (incl. newlines) to single spaces. */
export function normalizeTagline(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function validatedTagline(value) {
  const tagline = normalizeTagline(value)
  if (tagline.length > BUSINESS_TAGLINE_MAX_CHARS) {
    throw new HttpError(400, `Tagline must be ${BUSINESS_TAGLINE_MAX_CHARS} characters or fewer`)
  }
  return tagline
}

const LANDING_WORD_LIMITS = {
  bannerTitle: 8,
  bannerDescription: 50,
  welcomeTitle: 8,
  welcomeDescription: 50,
}

function validateLandingSectionPatch(patch) {
  if (!patch || typeof patch !== 'object') return
  for (const [key, max] of Object.entries(LANDING_WORD_LIMITS)) {
    if (patch[key] === undefined) continue
    const val = String(patch[key] || '').trim()
    if (!val) continue
    if (countWords(val) > max) {
      throw new HttpError(400, `${key} must be ${max} words or fewer`)
    }
  }
}

const OFFERS_PAGE_WORD_LIMITS = {
  offersPageTitle: 8,
  offersPageDescription: 50,
}

function validateOffersContentPatch(patch) {
  if (!patch || typeof patch !== 'object') return
  for (const [key, max] of Object.entries(OFFERS_PAGE_WORD_LIMITS)) {
    if (patch[key] === undefined) continue
    const val = String(patch[key] || '').trim()
    if (!val) continue
    if (countWords(val) > max) {
      throw new HttpError(400, `${key} must be ${max} words or fewer`)
    }
  }
  if (!Array.isArray(patch.offers)) return
  for (const offer of patch.offers) {
    if (!offer || typeof offer !== 'object') continue
    if (offer.title !== undefined) {
      const val = String(offer.title || '').trim()
      if (val && countWords(val) > 8) {
        throw new HttpError(400, 'offer title must be 8 words or fewer')
      }
    }
    if (offer.description !== undefined) {
      const val = String(offer.description || '').trim()
      if (val && countWords(val) > 50) {
        throw new HttpError(400, 'offer description must be 50 words or fewer')
      }
    }
  }
}

const CORE_PAGE_WORD_LIMITS = {
  corePageTitle: 8,
  corePageDescription: 50,
}

function validateCoreContentPatch(patch) {
  if (!patch || typeof patch !== 'object') return
  for (const [key, max] of Object.entries(CORE_PAGE_WORD_LIMITS)) {
    if (patch[key] === undefined) continue
    const val = String(patch[key] || '').trim()
    if (!val) continue
    if (countWords(val) > max) {
      throw new HttpError(400, `${key} must be ${max} words or fewer`)
    }
  }
  if (!Array.isArray(patch.coreServices)) return
  for (const service of patch.coreServices) {
    if (!service || typeof service !== 'object') continue
    if (service.title !== undefined) {
      const val = String(service.title || '').trim()
      if (val && countWords(val) > 8) {
        throw new HttpError(400, 'core service title must be 8 words or fewer')
      }
    }
    if (service.description !== undefined) {
      const val = String(service.description || '').trim()
      if (val && countWords(val) > 50) {
        throw new HttpError(400, 'core service description must be 50 words or fewer')
      }
    }
  }
}

const PRODUCTS_PAGE_WORD_LIMITS = {
  productsPageTitle: 8,
  productsPageDescription: 50,
}

function validateProductsContentPatch(patch) {
  if (!patch || typeof patch !== 'object') return
  for (const [key, max] of Object.entries(PRODUCTS_PAGE_WORD_LIMITS)) {
    if (patch[key] === undefined) continue
    const val = String(patch[key] || '').trim()
    if (!val) continue
    if (countWords(val) > max) {
      throw new HttpError(400, `${key} must be ${max} words or fewer`)
    }
  }
  if (!Array.isArray(patch.catalogue)) return
  for (const item of patch.catalogue) {
    if (!item || typeof item !== 'object') continue
    if (item.name !== undefined) {
      const val = String(item.name || '').trim()
      if (val && countWords(val) > 8) {
        throw new HttpError(400, 'catalogue item title must be 8 words or fewer')
      }
    }
    if (item.description !== undefined) {
      const val = String(item.description || '').trim()
      if (val && countWords(val) > 50) {
        throw new HttpError(400, 'catalogue item description must be 50 words or fewer')
      }
    }
  }
}

const BUSINESS_UPDATE_KEYS = [
  'name',
  'logo',
  'logoPublicId',
  'wideLogo',
  'wideLogoPublicId',
  'businessMode',
  'category',
  'categoryId',
  'address',
  'formattedAddress',
  'city',
  'state',
  'country',
  'postalCode',
  'landmark',
  'placeId',
  'googleMapLink',
  'location',
  'mapLocation',
  'openingHours',
  'description',
  'socialLinks',
  'phone',
  'phones',
  'contactName',
  'contactEmail',
  'whatsappHref',
  'themeSettings',
]

export async function applyBusinessUpdate(business, body) {
  if (body.description !== undefined) {
    body = { ...body, description: validatedTagline(body.description) }
  }

  const prevLogoId = business.logoPublicId
  const prevWideLogoId = business.wideLogoPublicId
  for (const k of BUSINESS_UPDATE_KEYS) {
    if (body[k] === undefined) continue
    if (k === 'businessMode') {
      const mode = String(body.businessMode || '').trim().toLowerCase()
      business.businessMode = ['physical', 'online', 'hybrid'].includes(mode) ? mode : 'physical'
      continue
    }
    if (k === 'location') {
      if (body.location === null || body.location === undefined) {
        business.location = undefined
      } else {
        const loc = normalizePointLocation(body.location)
        business.location = loc || undefined
      }
      continue
    }
    if (k === 'mapLocation') {
      if (body.mapLocation === null || body.mapLocation === undefined) {
        business.mapLocation = undefined
      } else {
        const ml = normalizeMapLocation(body.mapLocation)
        business.mapLocation = ml || undefined
      }
      continue
    }
    if (k === 'themeSettings') {
      const patch = body.themeSettings
      if (patch && typeof patch === 'object') {
        const cur =
          business.themeSettings && typeof business.themeSettings === 'object'
            ? typeof business.themeSettings.toObject === 'function'
              ? business.themeSettings.toObject()
              : { ...business.themeSettings }
            : {}
        // Owner and super admin edits alike: unknown and retired templates can't be assigned.
        if (patch.template !== undefined) assertTemplateAllowed(patch.template, cur.template)
        business.set('themeSettings', { ...cur, ...patch })
        business.markModified('themeSettings')
      }
      continue
    }
    if (k === 'phones') {
      const phones = Array.isArray(body.phones)
        ? body.phones
          .slice(0, 5)
          .map((phone) => String(phone || '').trim())
          .filter(Boolean)
        : []
      if (!phones[0]) {
        throw new HttpError(400, 'Phone number 1 is required')
      }
      business.phones = phones
      business.phone = phones[0]
      continue
    }
    business[k] = body[k]
  }
  sanitizeBusinessGeoFields(business)
  await business.save()
  if (body.logoPublicId !== undefined || body.wideLogoPublicId !== undefined) {
    await destroyCloudinaryPublicIds(
      publicIdsToDelete(
        collectBusinessPublicIds({ logoPublicId: prevLogoId, wideLogoPublicId: prevWideLogoId }),
        collectBusinessPublicIds(business),
      ),
    )
  }
  return business
}

export async function createBusinessForOwner(ownerId, body = {}) {
  const ownerUser = await User.findById(ownerId)
  if (ownerUser?.ownedBusinessId) {
    throw new HttpError(409, 'This account already has a business listing.')
  }

  const publicId =
    body.publicId || `biz-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`.toLowerCase()
  const exists = await Business.findOne({ publicId })
  if (exists) throw new HttpError(409, 'publicId already taken')

  const modeRaw = String(body.businessMode || '').trim().toLowerCase()
  const businessMode = ['physical', 'online', 'hybrid'].includes(modeRaw) ? modeRaw : 'physical'

  // New businesses always start on an active template (the category's design when the category is known).
  const themeIn = body.themeSettings && typeof body.themeSettings === 'object' ? body.themeSettings : {}
  const themeSettings = {
    ...themeIn,
    template: isActiveTemplateId(themeIn.template) ? themeIn.template : defaultTemplateForCategory(body.category),
  }

  const business = await Business.create({
    ownerId,
    publicId,
    name: body.name || 'New business',
    logo: body.logo || '',
    businessMode,
    category: body.category || '',
    categoryId: body.categoryId || null,
    address: body.address || '',
    formattedAddress: body.formattedAddress || '',
    city: body.city || '',
    state: body.state || '',
    country: body.country || '',
    postalCode: body.postalCode || '',
    landmark: body.landmark || '',
    placeId: body.placeId || '',
    googleMapLink: body.googleMapLink || '',
    openingHours: body.openingHours || [],
    description: validatedTagline(body.description),
    socialLinks: body.socialLinks || {},
    phone: body.phone || '',
    contactName: body.contactName || '',
    contactEmail: body.contactEmail || '',
    whatsappHref: body.whatsappHref || '',
    themeSettings,
    approvalStatus: 'PENDING',
  })

  await BusinessContent.create({
    businessId: business._id,
    landingSection: body.landingSection || {},
    welcomeSection: body.welcomeSection || {},
    corePageTitle: body.corePageTitle || '',
    corePageDescription: body.corePageDescription || '',
    productsPageTitle: body.productsPageTitle || '',
    productsPageDescription: body.productsPageDescription || '',
    offers: body.offers || [],
    coreServices: body.coreServices || [],
    catalogue: body.catalogue || [],
    gallery: body.gallery || [],
  })

  const loc = normalizePointLocation(body.location)
  const ml = normalizeMapLocation(body.mapLocation)
  if (loc) business.location = loc
  if (ml) business.mapLocation = ml
  sanitizeBusinessGeoFields(business)
  if (business.isModified()) await business.save()

  await User.findByIdAndUpdate(ownerId, { ownedBusinessId: business._id })
  return business
}

export async function getBusinessDetailBundle(businessId, options = {}) {
  const [business, content] = await Promise.all([
    options.businessLean
      ? Promise.resolve(options.businessLean)
      : Business.findById(businessId).populate('planId').lean(),
    BusinessContent.findOne({ businessId }).lean(),
  ])
  if (!business) throw new HttpError(404, 'Business not found')
  const { prepareBusinessMediaForResponse } = await import('./legacyImageUrls.service.js')
  return prepareBusinessMediaForResponse(
    businessId,
    { business, content: content || null },
    options.apiOrigin,
  )
}

// Hyphenated ids too: template-twenty-one and the category templates (template-<category>-<style>).
const TEMPLATE_DATA_KEY_RE = /^template-[a-z]+(?:-[a-z]+)*$/
// Depth counts from the per-template object (1). Deepest schema path: menu[] → row → items[] → row → text (6).
const TEMPLATE_DATA_LIMITS = { depth: 6, arrayItems: 50, stringChars: 2000, objectKeys: 40, totalBytes: 64 * 1024 }

function assertTemplateDataValue(value, depth, path) {
  if (depth > TEMPLATE_DATA_LIMITS.depth) throw new HttpError(400, `templateData is nested too deeply at ${path}`)
  if (value === null || typeof value === 'boolean' || typeof value === 'number') return
  if (typeof value === 'string') {
    if (value.length > TEMPLATE_DATA_LIMITS.stringChars) {
      throw new HttpError(400, `templateData text is too long at ${path}`)
    }
    return
  }
  if (Array.isArray(value)) {
    if (value.length > TEMPLATE_DATA_LIMITS.arrayItems) {
      throw new HttpError(400, `templateData list is too long at ${path}`)
    }
    value.forEach((v, i) => assertTemplateDataValue(v, depth + 1, `${path}[${i}]`))
    return
  }
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const keys = Object.keys(value)
    if (keys.length > TEMPLATE_DATA_LIMITS.objectKeys) throw new HttpError(400, `templateData has too many fields at ${path}`)
    for (const k of keys) {
      if (!/^[A-Za-z][A-Za-z0-9_]{0,40}$/.test(k)) throw new HttpError(400, `templateData has an invalid field name at ${path}`)
      assertTemplateDataValue(value[k], depth + 1, `${path}.${k}`)
    }
    return
  }
  throw new HttpError(400, `templateData has an unsupported value at ${path}`)
}

/** Generic shape/size checks; field-level schema lives client-side (frontend/src/lib/templateExtras.js). */
function validateTemplateDataPatch(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new HttpError(400, 'templateData must be an object keyed by template id')
  }
  for (const [templateId, value] of Object.entries(raw)) {
    if (!TEMPLATE_DATA_KEY_RE.test(templateId)) throw new HttpError(400, `Unknown template id: ${templateId}`)
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new HttpError(400, `templateData.${templateId} must be an object`)
    }
    assertTemplateDataValue(value, 1, templateId)
  }
  if (Buffer.byteLength(JSON.stringify(raw), 'utf8') > TEMPLATE_DATA_LIMITS.totalBytes) {
    throw new HttpError(400, 'templateData is too large')
  }
}

const IMAGE_META_ID_RE = /^[A-Za-z0-9_\-/]{1,200}$/
const IMAGE_META_CROP_KEY_RE = /^template-[a-z]+(?:-[a-z]+)*:[A-Za-z0-9_-]{1,40}$/
const IMAGE_META_LIMITS = { entries: 300, crops: 40, patchBytes: 128 * 1024 }

function isFraction(n) {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1
}

/**
 * `imageMeta` patch: `{ [publicId]: { w?, h?, crops?: { 'template-x:field': { x, y, w, h } | null } } | null }`.
 * Crop values are 0–1 fractions. `null` removes an entry / crop.
 */
export function validateImageMetaPatch(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new HttpError(400, 'imageMeta must be an object keyed by image id')
  }
  const ids = Object.keys(raw)
  if (ids.length > IMAGE_META_LIMITS.entries) throw new HttpError(400, 'imageMeta has too many images')
  for (const id of ids) {
    if (!IMAGE_META_ID_RE.test(id)) throw new HttpError(400, 'imageMeta has an invalid image id')
    const entry = raw[id]
    if (entry === null) continue
    if (typeof entry !== 'object' || Array.isArray(entry)) throw new HttpError(400, `imageMeta.${id} must be an object`)
    for (const dim of ['w', 'h']) {
      if (entry[dim] !== undefined && entry[dim] !== null) {
        const v = entry[dim]
        if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0 || v > 100000) {
          throw new HttpError(400, `imageMeta.${id}.${dim} is invalid`)
        }
      }
    }
    if (entry.crops !== undefined) {
      const crops = entry.crops
      if (!crops || typeof crops !== 'object' || Array.isArray(crops)) {
        throw new HttpError(400, `imageMeta.${id}.crops must be an object`)
      }
      const keys = Object.keys(crops)
      if (keys.length > IMAGE_META_LIMITS.crops) throw new HttpError(400, `imageMeta.${id} has too many crops`)
      for (const k of keys) {
        if (!IMAGE_META_CROP_KEY_RE.test(k)) throw new HttpError(400, `imageMeta.${id} has an invalid crop key`)
        const c = crops[k]
        if (c === null) continue
        if (!c || typeof c !== 'object' || !['x', 'y', 'w', 'h'].every((p) => isFraction(c[p]))) {
          throw new HttpError(400, `imageMeta.${id}.crops.${k} must have x, y, w, h between 0 and 1`)
        }
        if (c.w <= 0 || c.h <= 0 || c.x + c.w > 1.0001 || c.y + c.h > 1.0001) {
          throw new HttpError(400, `imageMeta.${id}.crops.${k} is outside the image`)
        }
      }
    }
  }
  if (Buffer.byteLength(JSON.stringify(raw), 'utf8') > IMAGE_META_LIMITS.patchBytes) {
    throw new HttpError(400, 'imageMeta is too large')
  }
}

function pickCrop(c) {
  return { x: c.x, y: c.y, w: c.w, h: c.h }
}

/** Merge an imageMeta patch into the stored map, then drop entries no longer referenced by any image URL. */
export function mergeImageMeta(current, patch, contentPlain) {
  const next = current && typeof current === 'object' ? { ...current } : {}
  for (const [id, entry] of Object.entries(patch)) {
    if (entry === null) {
      delete next[id]
      continue
    }
    const prev = next[id] && typeof next[id] === 'object' ? next[id] : {}
    const merged = { ...(prev.crops ? { crops: { ...prev.crops } } : {}) }
    if (typeof prev.w === 'number') merged.w = prev.w
    if (typeof prev.h === 'number') merged.h = prev.h
    if (typeof entry.w === 'number') merged.w = entry.w
    if (typeof entry.h === 'number') merged.h = entry.h
    if (entry.crops) {
      merged.crops = merged.crops || {}
      for (const [k, c] of Object.entries(entry.crops)) {
        if (c === null) delete merged.crops[k]
        else merged.crops[k] = pickCrop(c)
      }
    }
    next[id] = merged
  }
  // Keep only metadata for images still used somewhere in the content (URLs contain the public_id).
  const { imageMeta: _skip, ...rest } = contentPlain || {}
  const haystack = JSON.stringify(rest)
  for (const id of Object.keys(next)) {
    if (!haystack.includes(id)) delete next[id]
  }
  return next
}

/* Image slots — ids mirror frontend/src/lib/templateImageSpecs.js (`isKnownImageSlotId`, MAX_GALLERY_SLOTS). */
const IMAGE_SLOT_ID_RE = /^(heroSecondary|contactBackground|heroBadge-[12]|gallery-([1-9]|1[0-2]))$/
const IMAGE_SLOT_GALLERY_MAX = 12
const IMAGE_SLOT_URL_MAX = 2048

/**
 * `imageSlots` patch: `{ [slotId]: url | '' | null }`. '' / null clears a slot.
 * URLs must be http(s) (blob: previews are uploaded by the client before saving).
 */
export function validateImageSlotsPatch(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new HttpError(400, 'imageSlots must be an object keyed by slot id')
  }
  for (const [id, v] of Object.entries(raw)) {
    if (!IMAGE_SLOT_ID_RE.test(id)) throw new HttpError(400, `imageSlots has an unknown slot "${id}"`)
    if (v === null || v === '') continue
    if (typeof v !== 'string' || v.length > IMAGE_SLOT_URL_MAX || !/^https?:\/\//i.test(v.trim())) {
      throw new HttpError(400, `imageSlots.${id} must be an image URL`)
    }
  }
}

/** Apply an `imageSlots` patch to the stored map (cleared slots are removed). */
export function mergeImageSlots(current, patch) {
  const next = current && typeof current === 'object' && !Array.isArray(current) ? { ...current } : {}
  for (const [id, v] of Object.entries(patch || {})) {
    const url = typeof v === 'string' ? v.trim() : ''
    if (url) next[id] = url
    else delete next[id]
  }
  return next
}

/** Whether a patch touches any `gallery-N` slot. */
export function imageSlotsPatchTouchesGallery(patch) {
  return Object.keys(patch || {}).some((k) => k.startsWith('gallery-'))
}

/** Ordered `gallery` list from the `gallery-N` slots (empty slots skipped). */
export function galleryFromImageSlots(imageSlots) {
  const out = []
  for (let i = 1; i <= IMAGE_SLOT_GALLERY_MAX; i += 1) {
    const url = imageSlots?.[`gallery-${i}`]
    if (typeof url === 'string' && url.trim()) out.push(url.trim())
  }
  return out
}

/** Replace every `gallery-N` slot with the given ordered list (other slots kept). */
export function seedGallerySlots(imageSlots, gallery) {
  const next = { ...(imageSlots || {}) }
  for (const k of Object.keys(next)) if (k.startsWith('gallery-')) delete next[k]
  ;(Array.isArray(gallery) ? gallery : [])
    .filter((u) => typeof u === 'string' && u.trim())
    .slice(0, IMAGE_SLOT_GALLERY_MAX)
    .forEach((url, i) => {
      next[`gallery-${i + 1}`] = url.trim()
    })
  return next
}

/**
 * Gallery list a content patch will produce (for plan-limit checks before saving):
 * explicit `patch.gallery` wins; otherwise derived from merged `gallery-N` slots; else undefined.
 */
export function resolvePatchedGallery(existingContent, patch) {
  if (patch?.gallery !== undefined) return patch.gallery
  if (patch?.imageSlots && imageSlotsPatchTouchesGallery(patch.imageSlots)) {
    validateImageSlotsPatch(patch.imageSlots)
    return galleryFromImageSlots(mergeImageSlots(existingContent?.imageSlots, patch.imageSlots))
  }
  return undefined
}

export async function applyBusinessContentUpdate(businessId, patch) {
  let content = await BusinessContent.findOne({ businessId })
  if (!content) {
    content = await BusinessContent.create({ businessId })
  }
  const beforeIds = collectBusinessContentPublicIds(
    typeof content.toObject === 'function' ? content.toObject() : content,
  )
  const mergeObj = (key) => {
    if (patch[key] === undefined) return
    const cur = content.get(key)
    const plain = cur && typeof cur.toObject === 'function' ? cur.toObject() : cur || {}
    content.set(key, { ...plain, ...patch[key] })
  }
  if (patch.landingSection !== undefined) {
    validateLandingSectionPatch(patch.landingSection)
  }
  validateOffersContentPatch(patch)
  validateCoreContentPatch(patch)
  validateProductsContentPatch(patch)
  if (patch.imageMeta !== undefined) validateImageMetaPatch(patch.imageMeta)
  if (patch.templateData !== undefined) {
    validateTemplateDataPatch(patch.templateData)
    // Replace only the templates named in the patch; other templates' data is kept.
    const cur = content.get('templateData')
    const plain = cur && typeof cur === 'object' ? { ...cur } : {}
    content.set('templateData', { ...plain, ...patch.templateData })
    content.markModified('templateData')
  }
  mergeObj('landingSection')
  mergeObj('welcomeSection')
  // Snapshot offers before coreServices changes so stored offer snapshots can be compared.
  const existingOffers = (() => {
    const cur = content.get('offers')
    return cur && typeof cur.toObject === 'function' ? cur.toObject() : cur || []
  })()
  if (patch.coreServices !== undefined) {
    content.set('coreServices', patch.coreServices)
    content.markModified('coreServices')
  }
  if (patch.offers !== undefined) {
    // Runs after coreServices is applied so newly assigned service `_id`s are visible.
    const services = (() => {
      const cur = content.get('coreServices')
      return cur && typeof cur.toObject === 'function' ? cur.toObject() : cur || []
    })()
    const offers = normalizeServiceLinkedOffers(patch.offers, { services, existingOffers })
    content.set('offers', offers)
    content.markModified('offers')
  }
  if (patch.catalogue !== undefined) {
    content.set('catalogue', patch.catalogue)
    content.markModified('catalogue')
  }
  if (patch.imageSlots !== undefined) {
    validateImageSlotsPatch(patch.imageSlots)
    const cur = content.get('imageSlots')
    const slots = mergeImageSlots(cur && typeof cur === 'object' ? { ...cur } : {}, patch.imageSlots)
    content.set('imageSlots', slots)
    content.markModified('imageSlots')
    // `gallery` follows the named gallery slots unless the patch sets it explicitly.
    if (patch.gallery === undefined && imageSlotsPatchTouchesGallery(patch.imageSlots)) {
      content.set('gallery', galleryFromImageSlots(slots))
      content.markModified('gallery')
    }
  }
  if (patch.gallery !== undefined) {
    content.set('gallery', patch.gallery)
    content.markModified('gallery')
    // A plain gallery list (older editors) re-seeds the named gallery slots so both stay in step.
    if (!(patch.imageSlots && imageSlotsPatchTouchesGallery(patch.imageSlots))) {
      const cur = content.get('imageSlots')
      content.set('imageSlots', seedGallerySlots(cur && typeof cur === 'object' ? { ...cur } : {}, patch.gallery))
      content.markModified('imageSlots')
    }
  }
  if (patch.corePageTitle !== undefined) content.corePageTitle = patch.corePageTitle
  if (patch.corePageDescription !== undefined) content.corePageDescription = patch.corePageDescription
  if (patch.productsPageTitle !== undefined) content.productsPageTitle = patch.productsPageTitle
  if (patch.productsPageDescription !== undefined) {
    content.productsPageDescription = patch.productsPageDescription
  }
  if (patch.offersPageTitle !== undefined) content.offersPageTitle = patch.offersPageTitle
  if (patch.offersPageDescription !== undefined) {
    content.offersPageDescription = patch.offersPageDescription
  }
  if (patch.skippedOptionalSteps !== undefined) {
    const list = Array.isArray(patch.skippedOptionalSteps)
      ? [...new Set(patch.skippedOptionalSteps.map((s) => String(s || '').trim()).filter(Boolean))]
      : []
    content.set('skippedOptionalSteps', list)
    content.markModified('skippedOptionalSteps')
  }
  if (patch.imageMeta !== undefined) {
    // Applied last so the "still referenced" prune sees this request's new image URLs.
    const plain = content.toObject()
    content.set('imageMeta', mergeImageMeta(plain.imageMeta, patch.imageMeta, plain))
    content.markModified('imageMeta')
  }
  await content.save()
  const afterIds = collectBusinessContentPublicIds(content.toObject())
  await destroyCloudinaryPublicIds(publicIdsToDelete(beforeIds, afterIds))
  return content
}

export async function completeBusinessOnboarding(business) {
  business.onboardingCompletedAt = new Date()
  if (business.approvalStatus !== 'REJECTED') {
    business.approvalStatus = 'APPROVED'
  }
  sanitizeBusinessGeoFields(business)
  await business.save()
  return business
}
