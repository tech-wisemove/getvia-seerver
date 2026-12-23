/**
 * Pure helpers for moving a business off a retired template (scripts/migrateRetiredTemplates.js).
 *
 * - `planTemplateMigration` picks the replacement template for one business.
 * - `mapLegacyExtras` turns a retired template's extras record (BusinessContent.templateData[oldId])
 *   into the category-template extras shape (frontend/src/lib/categoryTemplateExtras.js). The legacy
 *   record itself is never changed or removed; fields with no category equivalent are reported.
 */
import {
  RETIRED_TEMPLATE_MAP,
  TEMPLATE_STYLE_ORDER,
  categoryKeyFor,
  isActiveTemplateId,
  isRetiredTemplateId,
} from '../config/retiredTemplates.js'

const s = (v) => (v == null ? '' : String(v).trim())
const arr = (v) => (Array.isArray(v) ? v : [])
const tags = (v) => arr(v).map(s).filter(Boolean)
const join = (...parts) => parts.map(s).filter(Boolean).join(' · ')
const anyText = (o) => o && typeof o === 'object' && Object.values(o).some((v) => (Array.isArray(v) ? v.length : s(v)))

/** Shared extras storage id for a category (all 5 designs read and write this record). */
export function categoryExtrasStorageId(categoryKey) {
  return `template-${categoryKey}-${TEMPLATE_STYLE_ORDER[0]}`
}

/** True when an extras record holds anything worth keeping. */
export function hasExtrasData(value) {
  if (!value || typeof value !== 'object') return false
  return Object.values(value).some((v) => {
    if (Array.isArray(v)) return v.length > 0
    if (v && typeof v === 'object') return anyText(v)
    return Boolean(s(v))
  })
}

/**
 * Decide what one business should move to.
 * @param {{ template?: string, categoryLabels?: string[], nameHint?: string }} input  current template id, category
 *   labels to try in order, and (last resort) the business name — a name-only match is still flagged needsReview
 * @returns {null | { from: string, to: string, categoryKey: string, needsReview: boolean }}
 *   null when the business is already on an active template (nothing to do — this is what makes re-runs no-ops)
 */
export function planTemplateMigration({ template, categoryLabels = [], nameHint = '' }) {
  const from = s(template)
  if (isActiveTemplateId(from)) return null
  let categoryKey = ''
  for (const label of categoryLabels) {
    categoryKey = categoryKeyFor(label)
    if (categoryKey) break
  }
  const needsReview = !categoryKey
  if (!categoryKey && s(nameHint)) categoryKey = categoryKeyFor(nameHint)
  // An empty or unknown template rendered as template-one, so it maps like template-one.
  const legacy = isRetiredTemplateId(from) ? RETIRED_TEMPLATE_MAP[from] : RETIRED_TEMPLATE_MAP['template-one']
  const key = categoryKey || legacy.fallbackCat
  return { from: from || '(empty)', to: `template-${key}-${legacy.style}`, categoryKey: key, needsReview }
}

const team = (rows) =>
  arr(rows)
    .map((r) => ({ name: s(r?.name), role: s(r?.role), note: s(r?.note), image: s(r?.image) }))
    .filter((r) => r.name || r.role || r.image)
    .slice(0, 8)

const stats = (rows) =>
  arr(rows)
    .map((r) => ({ value: s(r?.value), label: s(r?.label) }))
    .filter((r) => r.value || r.label)
    .slice(0, 4)

const steps = (rows) =>
  arr(rows)
    .map((r) => ({ title: s(r?.title), text: s(r?.text) }))
    .filter((r) => r.title || r.text)
    .slice(0, 5)

const faq = (rows) =>
  arr(rows)
    .map((r) => ({ q: s(r?.q), a: s(r?.a) }))
    .filter((r) => r.q)
    .slice(0, 8)

/** Each mapper returns { value, used: string[] } — `used` = legacy section ids that were carried over. */
const MAPPERS = {
  // Kinetic (fitness)
  'template-sixteen': (x) => {
    const schedule = []
    for (const day of arr(x.timetable)) {
      for (const c of arr(day?.classes)) {
        schedule.push({ day: s(day?.day), time: s(c?.time), title: s(c?.name), lead: s(c?.coach) })
      }
    }
    return {
      stats: stats(x.stats),
      plans: arr(x.plans)
        .map((p) => ({
          name: s(p?.name),
          price: s(p?.price),
          period: s(p?.period).replace(/^\//, ''),
          features: tags(p?.features).slice(0, 8),
          featured: Boolean(p?.featured),
        }))
        .filter((p) => p.name || p.price)
        .slice(0, 4),
      team: team(x.trainers),
      // transformations: one photo each, but category before/after pairs need two — left in the legacy record.
      schedule: schedule.filter((r) => r.title || r.time).slice(0, 12),
    }
  },
  // Campus (education)
  'template-seventeen': (x) => ({
    stats: stats(x.stats),
    steps: steps(x.pathway),
    team: team(x.faculty),
    schedule: arr(x.batches)
      .map((b) => ({ day: '', time: s(b?.timing), title: s(b?.course), lead: join(b?.start, b?.mode) }))
      .filter((r) => r.title)
      .slice(0, 12),
    faq: faq(x.faqs),
  }),
  // Soirée (events)
  'template-eighteen': (x) => ({ steps: steps(x.process) }),
  // Atrium (developer / realty)
  'template-nineteen': (x) => ({
    stats: stats(x.stats),
    listings: arr(x.configurations)
      .map((c) => ({
        title: s(c?.type),
        tag: '',
        location: s(c?.project),
        price: s(c?.price),
        specs: tags([c?.area]),
        description: '',
        image: '',
      }))
      .filter((r) => r.title || r.price)
      .slice(0, 12),
    highlights: arr(x.locationAdvantages)
      .map((l) => join(l?.place, l?.distance))
      .filter(Boolean)
      .slice(0, 8),
  }),
  // Serene (salon & spa)
  'template-twenty': (x) => ({
    menu: arr(x.menu)
      .map((g) => ({
        category: s(g?.category),
        items: arr(g?.items)
          .map((i) => ({ name: s(i?.name), note: s(i?.duration), price: s(i?.price) }))
          .filter((i) => i.name)
          .slice(0, 14),
      }))
      .filter((g) => g.category || g.items.length)
      .slice(0, 8),
    team: team(x.team),
    brands: tags(x.brands).slice(0, 12),
  }),
  // Retreat (resort & stays)
  'template-twenty-one': (x) => ({
    listings: arr(x.stays)
      .map((st) => ({
        title: s(st?.name),
        tag: st?.whole ? 'Whole property' : '',
        location: '',
        price: s(st?.rate) ? `₹${s(st.rate)} / night` : '',
        specs: tags([st?.ac, s(st?.guests) ? `${s(st.guests)} guests` : '']).slice(0, 5),
        description: s(st?.description),
        image: s(st?.image),
      }))
      .filter((r) => r.title)
      .slice(0, 12),
    highlights: tags(x.included).slice(0, 8),
  }),
}

/** Legacy section ids each mapper reads (anything else in the record is reported as not carried over). */
const MAPPED_SECTIONS = {
  'template-sixteen': ['stats', 'plans', 'trainers', 'timetable'],
  'template-seventeen': ['stats', 'pathway', 'faculty', 'batches', 'faqs'],
  'template-eighteen': ['process'],
  'template-nineteen': ['stats', 'configurations', 'locationAdvantages'],
  'template-twenty': ['menu', 'team', 'brands'],
  'template-twenty-one': ['stays', 'included'],
}

/**
 * Section ids of each category extras schema — mirror of frontend/src/lib/categoryTemplateExtras.js
 * (CATEGORY_EXTRAS_SCHEMAS). retiredTemplates.test.js fails when it drifts.
 */
export const CATEGORY_EXTRAS_SECTION_IDS = {
  beauty: ['intro', 'menu', 'team', 'beforeAfter', 'plans', 'brands', 'stats', 'highlights', 'faq'],
  clinic: ['intro', 'team', 'plans', 'steps', 'coverage', 'highlights', 'stats', 'faq'],
  food: ['intro', 'menu', 'team', 'highlights', 'coverage', 'stats', 'faq'],
  property: ['intro', 'listings', 'team', 'highlights', 'steps', 'stats', 'faq'],
  home: ['intro', 'menu', 'steps', 'beforeAfter', 'plans', 'coverage', 'team', 'highlights', 'stats', 'faq'],
  fitness: ['intro', 'plans', 'schedule', 'team', 'beforeAfter', 'highlights', 'stats', 'faq'],
  education: ['intro', 'listings', 'schedule', 'team', 'steps', 'coverage', 'stats', 'faq'],
  retail: ['intro', 'listings', 'brands', 'highlights', 'coverage', 'stats', 'faq'],
  events: ['intro', 'listings', 'plans', 'steps', 'coverage', 'team', 'stats', 'faq'],
  auto: ['intro', 'listings', 'plans', 'coverage', 'steps', 'brands', 'team', 'highlights', 'stats', 'faq'],
}

/**
 * @param {string} oldId retired template id
 * @param {object} legacyValue BusinessContent.templateData[oldId]
 * @param {string} [categoryKey] target category — sections its schema doesn't have are left out (and reported)
 * @returns {{ value: object, unmapped: string[] }} value = category extras (empty sections dropped);
 *   unmapped = legacy fields not carried over (still kept in the legacy record)
 */
export function mapLegacyExtras(oldId, legacyValue, categoryKey) {
  const mapper = MAPPERS[oldId]
  if (!mapper || !hasExtrasData(legacyValue)) return { value: {}, unmapped: [] }
  const raw = mapper(legacyValue)
  const allowed = categoryKey ? new Set(CATEGORY_EXTRAS_SECTION_IDS[categoryKey] || []) : null
  const value = {}
  const unmapped = []
  for (const [k, v] of Object.entries(raw)) {
    if (!(Array.isArray(v) ? v.length : s(v))) continue
    if (allowed && !allowed.has(k)) {
      unmapped.push(`${k} (no ${categoryKey} section)`)
      continue
    }
    value[k] = v
  }
  const mapped = new Set(MAPPED_SECTIONS[oldId] || [])
  for (const [k, v] of Object.entries(legacyValue)) {
    if (!mapped.has(k) && hasExtrasData({ [k]: v })) unmapped.push(k)
  }
  return { value, unmapped }
}
