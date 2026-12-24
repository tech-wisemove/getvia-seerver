import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CATEGORY_TEMPLATES,
  CATEGORY_DEFS,
  TEMPLATE_STYLE_ORDER,
  CATEGORY_TEMPLATE_PALETTES as FRONT_PALETTES,
  templatesForCategory,
} from '../../../../frontend/src/config/categoryTemplates.js'
import { CATEGORY_TEMPLATE_EXTRAS } from '../../../../frontend/src/lib/categoryTemplateExtras.js'
import { getTemplateImageSlots } from '../../../../frontend/src/lib/templateImageSpecs.js'
import { CATEGORY_TEMPLATE_CATALOG, CATEGORY_TEMPLATE_PALETTES } from '../../config/categoryTemplateCatalog.js'
import { ALL_TEMPLATE_IDS } from '../../constants/planEntitlements.js'
import { TEMPLATE_THEMES } from '../../config/templateThemes.js'
import { SEMANTIC_KEYS } from '../../config/gvSemanticMeta.js'
import { UNIFIED_CATEGORY_TAXONOMY } from '../../config/unifiedCategoryTaxonomy.js'

test('12 category templates for each of the 10 categories, one per design direction', () => {
  assert.equal(CATEGORY_DEFS.length, 10)
  assert.equal(CATEGORY_TEMPLATES.length, 120)
  for (const c of CATEGORY_DEFS) {
    const styles = CATEGORY_TEMPLATES.filter((t) => t.category === c.key).map((t) => t.style)
    assert.deepEqual(styles, TEMPLATE_STYLE_ORDER, c.key)
  }
})

test('category names match the real taxonomy (no invented categories)', () => {
  const names = new Set(UNIFIED_CATEGORY_TAXONOMY.map((c) => c.name))
  for (const c of CATEGORY_DEFS) {
    assert.ok(names.has(c.name), `${c.name} is a taxonomy category`)
    assert.equal(templatesForCategory(c.name).length, 12, `${c.name} resolves its 12 templates`)
  }
})

test('server catalog copy matches the frontend catalog', () => {
  assert.deepEqual(
    CATEGORY_TEMPLATE_CATALOG.map((t) => [t.id, t.name, t.category, t.style]),
    CATEGORY_TEMPLATES.map((t) => [t.id, t.name, t.category, t.style]),
  )
  assert.deepEqual(CATEGORY_TEMPLATE_PALETTES, FRONT_PALETTES)
})

test('category templates are registered for plans, themes and palettes', () => {
  for (const t of CATEGORY_TEMPLATES) {
    assert.ok(ALL_TEMPLATE_IDS.includes(t.id), `${t.id} in ALL_TEMPLATE_IDS`)
    assert.ok(TEMPLATE_THEMES[t.id], `${t.id} theme`)
    for (const key of SEMANTIC_KEYS) assert.ok(CATEGORY_TEMPLATE_PALETTES[t.id][key], `${t.id}.${key}`)
  }
  // Existing ordering (and so every existing plan's template set) is unchanged.
  assert.equal(ALL_TEMPLATE_IDS[0], 'template-one')
  assert.equal(ALL_TEMPLATE_IDS[20], 'template-twenty-one')
})

test('the 12 templates of a category share one extras record', () => {
  for (const c of CATEGORY_DEFS) {
    const ids = CATEGORY_TEMPLATES.filter((t) => t.category === c.key).map((t) => t.id)
    const storage = new Set(ids.map((id) => CATEGORY_TEMPLATE_EXTRAS[id].storageId))
    const keys = new Set(ids.map((id) => CATEGORY_TEMPLATE_EXTRAS[id].key))
    assert.equal(storage.size, 1, `${c.key} storage id`)
    assert.equal(keys.size, 1, `${c.key} data key`)
    assert.match([...storage][0], /^template-[a-z]+(?:-[a-z]+)*$/)
  }
})

test('category templates have their own image frames', () => {
  for (const t of CATEGORY_TEMPLATES) {
    const slots = getTemplateImageSlots(t.id)
    const hero = slots.find((s) => s.id === 'hero')
    assert.ok(hero, `${t.id} hero slot`)
    // Not the template-one fallback (1.2 hero).
    assert.notEqual(hero.spec.aspect, 1.2, `${t.id} uses its own hero frame`)
  }
})
