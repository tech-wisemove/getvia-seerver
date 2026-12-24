/**
 * Server-side copy of frontend/src/config/retiredTemplates.js (+ the category matching from
 * frontend/src/config/categoryTemplates.js `CATEGORY_DEFS` / `categoryKeyFor`) — keep in sync.
 * services/__tests__/retiredTemplates.test.js fails when this file drifts from the frontend.
 *
 * The 21 original templates (template-one … template-twenty-one) are retired: hidden from pickers,
 * refused by the API and replaced on every business by a category template. Their layout code stays.
 */
import { CATEGORY_TEMPLATE_IDS } from './categoryTemplateCatalog.js'

export const TEMPLATE_STYLE_ORDER = ['editorial', 'minimal', 'creative', 'corporate', 'brochure', 'organic', 'boutique', 'colorblock', 'arcade', 'spotlight', 'skyline', 'lookbook']

/** Mirror of frontend CATEGORY_DEFS (key, name, slug, match). */
export const CATEGORY_DEFS = [
  { key: 'beauty', name: 'Personal Care & Beauty', slug: 'personal-care-beauty', match: /beauty|salon|spa\b|personal care|groom|makeup|bridal makeup|nail|hair|fashion/i },
  { key: 'clinic', name: 'Clinics & Healthcare', slug: 'clinics-healthcare', match: /clinic|health|hospital|doctor|dental|medical|physio|diagnos|ayurved|pharma/i },
  { key: 'food', name: 'Food & Dining', slug: 'food-dining', match: /food|dining|restaurant|caf[eé]|bakery|kitchen|bites|dessert|sweets/i },
  { key: 'property', name: 'Property & Real Estate', slug: 'property-real-estate', match: /property|real estate|realty|homes|housing|stays|rental|resort|villa/i },
  { key: 'home', name: 'Home & Repair Services', slug: 'home-repair-services', match: /home & repair|repair|maintenance|plumb|electric|clean|carpent|pest|paint/i },
  { key: 'fitness', name: 'Fitness & Training', slug: 'fitness-training', match: /fitness|gym|yoga|training|crossfit|zumba|martial|sports/i },
  { key: 'education', name: 'Education & Technology', slug: 'education-learning', match: /education|learning|tuition|coaching|school|academy|technology|software|\bit\b|marketing/i },
  { key: 'retail', name: 'Retail & Daily Needs', slug: 'retail', match: /retail|daily needs|store|shop|grocery|supermarket|mart|boutique|finance|insurance|professional/i },
  { key: 'events', name: 'Event Management', slug: 'wedding-services', match: /event|wedding|decor|party|celebration|catering/i },
  { key: 'auto', name: 'Automobile & Travel', slug: 'automobile-utility', match: /auto|car|bike|vehicle|travel|tour|taxi|cab|transport/i },
]

/** Category label / slug → category key, or '' when it cannot be resolved (mirror of frontend). */
export function categoryKeyFor(label) {
  const raw = String(label || '').trim()
  if (!raw) return ''
  const low = raw.toLowerCase()
  const exact = CATEGORY_DEFS.find((c) => c.name.toLowerCase() === low || c.slug === low || c.key === low)
  if (exact) return exact.key
  const hit = CATEGORY_DEFS.find((c) => c.match.test(raw))
  return hit ? hit.key : ''
}

export const RETIRED_TEMPLATE_MAP = {
  'template-one': { style: 'editorial', fallbackCat: 'retail' },
  'template-two': { style: 'editorial', fallbackCat: 'retail' },
  'template-three': { style: 'minimal', fallbackCat: 'retail' },
  'template-four': { style: 'corporate', fallbackCat: 'retail' },
  'template-five': { style: 'corporate', fallbackCat: 'property' },
  'template-six': { style: 'brochure', fallbackCat: 'beauty' },
  'template-seven': { style: 'editorial', fallbackCat: 'food' },
  'template-eight': { style: 'creative', fallbackCat: 'auto' },
  'template-nine': { style: 'corporate', fallbackCat: 'clinic' },
  'template-ten': { style: 'minimal', fallbackCat: 'clinic' },
  'template-eleven': { style: 'corporate', fallbackCat: 'home' },
  'template-twelve': { style: 'minimal', fallbackCat: 'home' },
  'template-thirteen': { style: 'brochure', fallbackCat: 'auto' },
  'template-fourteen': { style: 'editorial', fallbackCat: 'food' },
  'template-fifteen': { style: 'brochure', fallbackCat: 'auto' },
  'template-sixteen': { style: 'creative', fallbackCat: 'fitness' },
  'template-seventeen': { style: 'corporate', fallbackCat: 'education' },
  'template-eighteen': { style: 'editorial', fallbackCat: 'events' },
  'template-nineteen': { style: 'corporate', fallbackCat: 'property' },
  'template-twenty': { style: 'editorial', fallbackCat: 'beauty' },
  'template-twenty-one': { style: 'brochure', fallbackCat: 'property' },
}

export const RETIRED_TEMPLATE_IDS = Object.keys(RETIRED_TEMPLATE_MAP)

export const ACTIVE_TEMPLATE_IDS = [...CATEGORY_TEMPLATE_IDS]

export const GENERIC_DEFAULT_TEMPLATE_ID = 'template-retail-editorial'

export function isRetiredTemplateId(id) {
  return Object.prototype.hasOwnProperty.call(RETIRED_TEMPLATE_MAP, String(id || ''))
}

export function isActiveTemplateId(id) {
  return ACTIVE_TEMPLATE_IDS.includes(String(id || ''))
}

export function defaultTemplateForCategory(categoryLabel) {
  const key = categoryKeyFor(categoryLabel)
  return key ? `template-${key}-${TEMPLATE_STYLE_ORDER[0]}` : GENERIC_DEFAULT_TEMPLATE_ID
}

export function resolveActiveTemplateId(id, categoryLabel) {
  const tid = String(id || '')
  if (isActiveTemplateId(tid)) return tid
  const r = RETIRED_TEMPLATE_MAP[tid]
  if (r) return `template-${categoryKeyFor(categoryLabel) || r.fallbackCat}-${r.style}`
  return defaultTemplateForCategory(categoryLabel)
}
