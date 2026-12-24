import test from 'node:test'
import assert from 'node:assert/strict'
import { STUDIO_FRAMES, STUDIO_STYLE_ORDER, STUDIO_TEMPLATES } from '../../../../frontend/src/config/studioTemplates.js'
import { CATEGORY_DEFS, CATEGORY_TEMPLATES } from '../../../../frontend/src/config/categoryTemplates.js'
import { TEMPLATE_DISPLAY_NAMES } from '../../../../frontend/src/config/templateDisplayNames.js'
import { CATEGORY_EXTRAS_SCHEMAS } from '../../../../frontend/src/lib/categoryTemplateExtras.js'
import { getImageSpec, getTemplateImageSlots, isKnownImageSlotId, MAX_GALLERY_SLOTS } from '../../../../frontend/src/lib/templateImageSpecs.js'
import { templateRequirements } from '../../../../frontend/src/lib/templateRequirements.js'
import { assertTemplateAllowed } from '../planEntitlements.service.js'

test('7 studio templates per category, all assignable, with unique names and layouts', () => {
  assert.equal(STUDIO_TEMPLATES.length, 70)
  for (const c of CATEGORY_DEFS) {
    assert.deepEqual(STUDIO_TEMPLATES.filter((t) => t.category === c.key).map((t) => t.style), STUDIO_STYLE_ORDER, c.key)
  }
  const names = Object.values(TEMPLATE_DISPLAY_NAMES)
  assert.equal(new Set(names).size, names.length)
  assert.equal(new Set(STUDIO_TEMPLATES.map((t) => JSON.stringify(t.layout))).size, 70)
  for (const t of STUDIO_TEMPLATES) assert.doesNotThrow(() => assertTemplateAllowed(t.id))
})

test('every template card in the picker has its own photo', () => {
  const seen = new Map()
  for (const t of CATEGORY_TEMPLATES) {
    const photo = t.thumb.split('?')[0]
    assert.ok(!seen.has(photo), `${t.id} reuses the photo of ${seen.get(photo)}`)
    seen.set(photo, t.id)
  }
})

test('every section an owner can fill in has a place in the order, exactly once', () => {
  for (const t of STUDIO_TEMPLATES) {
    const fromExtras = CATEGORY_EXTRAS_SCHEMAS[t.category].sections.map((s) => s.id).filter((id) => id !== 'intro')
    const want = ['about', 'services', 'offers', 'gallery', 'reviews', 'faq', 'contact', ...fromExtras]
    assert.deepEqual([...t.layout.order].sort(), [...new Set(want)].sort(), t.id)
    assert.equal(t.layout.order.at(-1), 'contact', t.id)
    assert.ok(!t.layout.order.includes('welcome'), t.id)
  }
})

test('compositions exist and their frames are the crop specs', () => {
  const frameOf = { hero: ['hero', 'hero'], services: ['cards', 'service'], listings: ['cards', 'listings'], offers: ['offers', 'offer'], gallery: ['gallery', 'gallery'], team: ['team', 'team'] }
  for (const t of STUDIO_TEMPLATES) {
    for (const [block, [group, field]] of Object.entries(frameOf)) {
      const variant = t.layout[block]
      assert.ok(variant in STUDIO_FRAMES[group], `${t.id} ${block}: ${variant}`)
      const frame = STUDIO_FRAMES[group][variant]
      const spec = getImageSpec(t.id, field)
      if (frame) assert.equal(spec.aspect, frame[0], `${t.id} ${field}`)
      else assert.equal(spec.display, 'hidden')
    }
  }
})

test('image fields: gallery count per template, only slots the server accepts', () => {
  for (const t of STUDIO_TEMPLATES) {
    assert.ok(t.layout.photos >= 1 && t.layout.photos <= MAX_GALLERY_SLOTS)
    const slots = getTemplateImageSlots(t.id)
    assert.equal(slots.filter((s) => s.group === 'gallery').length, t.layout.photos, t.id)
    for (const s of slots.filter((x) => x.storage === 'slots')) assert.ok(isKnownImageSlotId(s.id), s.id)
    const r = templateRequirements(t.id)
    assert.ok(r.required.length && r.optional.length && r.photos.length)
    assert.ok(r.uploads > t.layout.photos)
  }
})
