import test from 'node:test'
import assert from 'node:assert/strict'
import * as front from '../../../../frontend/src/config/retiredTemplates.js'
import { CATEGORY_DEFS as FRONT_DEFS, categoryKeyFor as frontCategoryKeyFor } from '../../../../frontend/src/config/categoryTemplates.js'
import { CATEGORY_TEMPLATE_EXTRAS } from '../../../../frontend/src/lib/categoryTemplateExtras.js'
import {
  ONBOARDING_TEMPLATES,
  isOnboardingTemplateId,
  isTemplateInCategory,
  onboardingTemplateGroups,
  templateForCategory,
} from '../../../../frontend/src/lib/onboardingTemplates.js'
import * as server from '../../config/retiredTemplates.js'
import { CATEGORY_TEMPLATE_IDS } from '../../config/categoryTemplateCatalog.js'
import { ALL_TEMPLATE_IDS } from '../../constants/planEntitlements.js'
import { allowedTemplateIds, assertTemplateAllowed } from '../planEntitlements.service.js'
import {
  CATEGORY_EXTRAS_SECTION_IDS,
  categoryExtrasStorageId,
  hasExtrasData,
  mapLegacyExtras,
  planTemplateMigration,
} from '../templateMigration.js'
import { CATEGORY_EXTRAS_SCHEMAS } from '../../../../frontend/src/lib/categoryTemplateExtras.js'
import { pickTemplateForCategory } from '../../ai-builder/templates/categoryPatterns.js'
import { getAllTemplateCapabilities, isSupportedTemplate } from '../../ai-builder/templates/templateCapabilities.js'
import { websiteStateToBusinessPatch } from '../../ai-builder/state/applyWebsiteStateToProfile.js'

const LEGACY = [
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one',
].map((n) => `template-${n}`)

const LABELS = [
  '', 'Personal Care & Beauty', 'Clinics & Healthcare', 'food-dining', 'Salon', 'Bridal makeup', 'Dental clinic',
  'Restaurant', 'Cafe', 'Real estate', 'Resort', 'Plumbing', 'Gym', 'Yoga studio', 'Tuition centre',
  'IT services', 'Grocery store', 'Insurance', 'Wedding planner', 'Car wash', 'Tours & travel', 'Something else',
]

test('exactly the 21 original templates are retired; the 120 category templates stay active', () => {
  assert.deepEqual(server.RETIRED_TEMPLATE_IDS, LEGACY)
  assert.deepEqual(server.ACTIVE_TEMPLATE_IDS, CATEGORY_TEMPLATE_IDS)
  assert.equal(server.ACTIVE_TEMPLATE_IDS.length, 120)
  for (const id of LEGACY) assert.ok(ALL_TEMPLATE_IDS.includes(id), `${id} still known (old data renders)`)
})

test('server copy matches the frontend retired-templates module', () => {
  assert.deepEqual(server.RETIRED_TEMPLATE_MAP, front.RETIRED_TEMPLATE_MAP)
  assert.deepEqual(server.ACTIVE_TEMPLATE_IDS, front.ACTIVE_TEMPLATE_IDS)
  assert.equal(server.GENERIC_DEFAULT_TEMPLATE_ID, front.GENERIC_DEFAULT_TEMPLATE_ID)
  assert.deepEqual(
    server.CATEGORY_DEFS.map((c) => [c.key, c.name, c.slug, String(c.match)]),
    FRONT_DEFS.map((c) => [c.key, c.name, c.slug, String(c.match)]),
  )
  for (const label of LABELS) {
    assert.equal(server.categoryKeyFor(label), frontCategoryKeyFor(label), label)
    assert.equal(server.defaultTemplateForCategory(label), front.defaultTemplateForCategory(label), label)
    for (const id of [...LEGACY, '', 'nope', 'template-food-minimal']) {
      assert.equal(server.resolveActiveTemplateId(id, label), front.resolveActiveTemplateId(id, label), `${id} / ${label}`)
    }
  }
})

test('every retired id resolves to an active template for every category (and with none)', () => {
  for (const id of LEGACY) {
    for (const label of [...LABELS, ...server.CATEGORY_DEFS.map((c) => c.name)]) {
      const to = server.resolveActiveTemplateId(id, label)
      assert.ok(server.isActiveTemplateId(to), `${id} / ${label} → ${to}`)
    }
  }
  assert.equal(server.resolveActiveTemplateId('template-seven', 'Restaurant'), 'template-food-editorial')
  assert.equal(server.resolveActiveTemplateId('template-sixteen', 'Gym'), 'template-fitness-creative')
  assert.equal(server.resolveActiveTemplateId('template-nine', 'Salon'), 'template-beauty-corporate')
  assert.equal(server.resolveActiveTemplateId('template-nine', ''), 'template-clinic-corporate')
  assert.equal(server.resolveActiveTemplateId('template-beauty-minimal', 'Gym'), 'template-beauty-minimal')
  assert.equal(server.resolveActiveTemplateId('', ''), 'template-retail-editorial')
})

test('retired templates are not offered or assignable', () => {
  assert.deepEqual(allowedTemplateIds(), CATEGORY_TEMPLATE_IDS)
  assert.throws(() => assertTemplateAllowed('template-seven', 'template-food-minimal'), /no longer available/)
  assert.throws(() => assertTemplateAllowed('template-seven'), /no longer available/)
  assert.throws(() => assertTemplateAllowed('template-nope'), /Unknown template/)
  // An un-migrated business can still save its other settings (same retired id sent back).
  assert.doesNotThrow(() => assertTemplateAllowed('template-seven', 'template-seven'))
  assert.doesNotThrow(() => assertTemplateAllowed('template-food-minimal', 'template-seven'))
  assert.doesNotThrow(() => assertTemplateAllowed(undefined))
})

test('pickers list only active templates and never come up empty', () => {
  assert.equal(ONBOARDING_TEMPLATES.length, 120)
  for (const id of LEGACY) assert.equal(isOnboardingTemplateId(id), false, id)
  const idsFor = (label) => onboardingTemplateGroups(label).flatMap((g) => g.items.map((t) => t.id))
  const inCategory = (key) => CATEGORY_TEMPLATE_IDS.filter((id) => id.startsWith(`template-${key}-`))
  // Each category lists exactly its own 12 designs, none labelled as recommended.
  for (const c of FRONT_DEFS) {
    for (const label of [c.name, c.slug]) {
      const ids = idsFor(label)
      assert.equal(new Set(ids).size, 12, label)
      assert.deepEqual(ids, inCategory(c.key), label)
      assert.ok(onboardingTemplateGroups(label).flatMap((g) => g.items).every((t) => !('recommended' in t)), label)
    }
  }
  assert.deepEqual(idsFor('Personal Care and Beauty'), inCategory('beauty'))
  // Categories outside the 10 (or none yet) get the Retail designs.
  for (const label of ['Something else', '', undefined]) assert.deepEqual(idsFor(label), inCategory('retail'))
})

test('the selected template follows the category during onboarding', () => {
  assert.equal(templateForCategory('template-beauty-minimal', 'Personal Care & Beauty'), 'template-beauty-minimal')
  assert.equal(templateForCategory('template-beauty-minimal', 'Food & Dining'), 'template-food-minimal')
  assert.equal(templateForCategory('template-seven', 'Restaurant'), 'template-food-editorial')
  assert.equal(templateForCategory('template-beauty-minimal', 'Something else'), 'template-retail-minimal')
  assert.equal(templateForCategory('template-nine', ''), 'template-retail-corporate')
  assert.equal(templateForCategory('', 'Gym'), 'template-fitness-editorial')
  // Every design has a counterpart in every category.
  for (const id of CATEGORY_TEMPLATE_IDS) {
    for (const c of FRONT_DEFS) {
      const to = templateForCategory(id, c.name)
      assert.ok(isTemplateInCategory(to, c.name), `${id} / ${c.name} → ${to}`)
      assert.equal(to.split('-').pop(), id.split('-').pop())
    }
  }
  assert.equal(isTemplateInCategory('template-beauty-minimal', 'Food & Dining'), false)
})

test('AI builder only proposes active templates and never writes a retired one back', () => {
  assert.equal(isSupportedTemplate('template-one'), false)
  assert.equal(isSupportedTemplate('template-food-editorial'), true)
  assert.equal(getAllTemplateCapabilities().length, 120)
  const id = pickTemplateForCategory('Restaurant', '', allowedTemplateIds(), 'template-seven')
  assert.equal(id, 'template-food-editorial')
  const patch = websiteStateToBusinessPatch({ engine: 'template', templateId: 'template-seven', theme: { colors: { brandPrimary: '#112233' } } }, 'Restaurant')
  assert.equal(patch.themeSettings.template, 'template-food-editorial')
  assert.ok(patch.themeSettings.themeColorPresets['template-food-editorial'])
})

test('migration plan: retired/empty → category design; active → nothing to do', () => {
  assert.equal(planTemplateMigration({ template: 'template-food-minimal', categoryLabels: ['Restaurant'] }), null)
  assert.deepEqual(planTemplateMigration({ template: 'template-twenty', categoryLabels: ['Personal Care & Beauty'] }), {
    from: 'template-twenty', to: 'template-beauty-editorial', categoryKey: 'beauty', needsReview: false,
  })
  // First resolvable label wins (Category doc name, then slug, then business.category).
  assert.equal(planTemplateMigration({ template: 'template-four', categoryLabels: ['zzz', 'clinics-healthcare'] }).to, 'template-clinic-corporate')
  const unknown = planTemplateMigration({ template: 'template-eight', categoryLabels: ['zzz'] })
  assert.deepEqual(unknown, { from: 'template-eight', to: 'template-auto-creative', categoryKey: 'auto', needsReview: true })
  assert.equal(planTemplateMigration({ template: '', categoryLabels: ['Gym'] }).to, 'template-fitness-editorial')
  // No category: the business name is a last-resort hint, still flagged for review.
  assert.deepEqual(planTemplateMigration({ template: 'template-one', categoryLabels: [], nameHint: 'ALARA Beauty Parlour' }), {
    from: 'template-one', to: 'template-beauty-editorial', categoryKey: 'beauty', needsReview: true,
  })
  assert.equal(planTemplateMigration({ template: undefined, categoryLabels: [] }).from, '(empty)')
})

test('legacy extras map onto the category extras shape (and nothing is invented)', () => {
  const salon = mapLegacyExtras('template-twenty', {
    menu: [{ category: 'Hair', items: [{ name: 'Cut', duration: '60 min', price: '900' }] }],
    team: [{ name: 'Asha', role: 'Stylist', image: 'https://x/a.jpg' }],
    brands: ['Olaplex'],
    bridalTitle: 'Bridal collection',
  })
  assert.deepEqual(salon.value.menu, [{ category: 'Hair', items: [{ name: 'Cut', note: '60 min', price: '900' }] }])
  assert.deepEqual(salon.value.team, [{ name: 'Asha', role: 'Stylist', note: '', image: 'https://x/a.jpg' }])
  assert.deepEqual(salon.value.brands, ['Olaplex'])
  assert.deepEqual(salon.unmapped, ['bridalTitle'])

  const gym = mapLegacyExtras('template-sixteen', {
    timetable: [{ day: 'Mon', classes: [{ time: '06:00', name: 'HIIT', coach: 'Ravi' }] }],
    plans: [{ name: 'Monthly', price: '2,999', period: '/month', features: ['Gym'], featured: true }],
    transformations: [{ name: 'A', result: '-5kg', image: 'https://x/t.jpg' }],
  })
  assert.deepEqual(gym.value.schedule, [{ day: 'Mon', time: '06:00', title: 'HIIT', lead: 'Ravi' }])
  assert.deepEqual(gym.value.plans, [{ name: 'Monthly', price: '2,999', period: 'month', features: ['Gym'], featured: true }])
  assert.deepEqual(gym.unmapped, ['transformations'])

  const resort = mapLegacyExtras('template-twenty-one', {
    stays: [{ name: 'Valley Room', rate: '5000', ac: 'AC', guests: '2', description: 'View', image: 'https://x/r.jpg' }],
    included: ['Breakfast'],
    checkIn: '2 PM',
  })
  assert.equal(resort.value.listings[0].price, '₹5000 / night')
  assert.deepEqual(resort.value.listings[0].specs, ['AC', '2 guests'])
  assert.deepEqual(resort.value.highlights, ['Breakfast'])
  assert.deepEqual(resort.unmapped, ['checkIn'])

  // Every produced section exists in the target category schema.
  const targets = { 'template-twenty': 'beauty', 'template-sixteen': 'fitness', 'template-twenty-one': 'property' }
  for (const [from, out] of [['template-twenty', salon], ['template-sixteen', gym], ['template-twenty-one', resort]]) {
    const schema = CATEGORY_TEMPLATE_EXTRAS[categoryExtrasStorageId(targets[from])]
    const ids = new Set(schema.sections.map((sct) => sct.id))
    for (const k of Object.keys(out.value)) assert.ok(ids.has(k), `${from} → ${k} exists in ${targets[from]}`)
  }

  // A clinic that used the salon template: no menu / brands sections in the clinic schema.
  const clinic = mapLegacyExtras('template-twenty', { menu: [{ category: 'A', items: [{ name: 'x' }] }], team: [{ name: 'Dr A' }], brands: ['b'] }, 'clinic')
  assert.deepEqual(Object.keys(clinic.value), ['team'])
  assert.deepEqual(clinic.unmapped, ['menu (no clinic section)', 'brands (no clinic section)'])

  assert.deepEqual(mapLegacyExtras('template-one', { anything: 'x' }), { value: {}, unmapped: [] })
  assert.deepEqual(mapLegacyExtras('template-twenty', {}), { value: {}, unmapped: [] })
  assert.equal(hasExtrasData({ menu: [] , intro: '' }), false)
  assert.equal(hasExtrasData({ intro: 'Hi' }), true)
})

test('server section-id mirror matches the frontend category extras schemas', () => {
  assert.deepEqual(
    CATEGORY_EXTRAS_SECTION_IDS,
    Object.fromEntries(Object.entries(CATEGORY_EXTRAS_SCHEMAS).map(([k, v]) => [k, v.sections.map((sct) => sct.id)])),
  )
})
