import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TEMPLATE_IMAGE_TEMPLATE_IDS,
  TEMPLATE_IMAGE_FIELDS,
  getImageSpec,
  imageCropKey,
  assessCropResolution,
  formatAspect,
  getGalleryEditorSlots,
  getTemplateImageSlots,
  gallerySlotCount,
  gallerySlotIndex,
  isKnownImageSlotId,
  resolveImageSlots,
  galleryFromImageSlots as frontGalleryFromImageSlots,
} from '../../../../frontend/src/lib/templateImageSpecs.js'
import { CATEGORY_TEMPLATES } from '../../../../frontend/src/config/categoryTemplates.js'
import {
  buildImageUrl,
  publicIdFromUrl,
  cropFromMeta,
  isCloudinaryUploadUrl,
  expandCropForMobile,
  isResponsiveSlot,
} from '../../../../frontend/src/lib/cloudinaryDelivery.js'
import { publicIdFromCloudinaryUrl } from '../../../services/cloudinaryCleanup.service.js'
import {
  validateImageMetaPatch,
  mergeImageMeta,
  validateImageSlotsPatch,
  mergeImageSlots,
  galleryFromImageSlots,
  resolvePatchedGallery,
  seedGallerySlots,
} from '../businessProfileMutations.js'

const URL = 'https://res.cloudinary.com/demo/image/upload/v1712345678/gallery/abc123.jpg'

test('all 141 templates (21 + 120 category templates) have a spec for every standard image field', () => {
  assert.equal(TEMPLATE_IMAGE_TEMPLATE_IDS.length, 141)
  for (const id of TEMPLATE_IMAGE_TEMPLATE_IDS) {
    for (const field of TEMPLATE_IMAGE_FIELDS) {
      const spec = getImageSpec(id, field)
      assert.ok(spec.aspect > 0 && spec.mobileAspect > 0, `${id}.${field} ratio`)
      if (spec.display !== 'hidden') {
        assert.ok(spec.minPx.w > 0 && spec.recommendedPx.w >= spec.minPx.w, `${id}.${field} sizes`)
        assert.ok(spec.deliveryWidth >= 160, `${id}.${field} delivery width`)
      }
    }
  }
  assert.ok(!TEMPLATE_IMAGE_FIELDS.includes('welcome'), 'welcome is no longer an image field')
})

test('templates show different shapes for the same field', () => {
  assert.equal(getImageSpec('template-five', 'service').display, 'icon')
  assert.equal(getImageSpec('template-seventeen', 'service').display, 'hidden')
  assert.ok(getImageSpec('template-twenty', 'gallery').aspect < 1)
  assert.ok(getImageSpec('template-one', 'gallery').aspect > 1)
  assert.ok(getImageSpec('template-thirteen', 'hero').fullBleed)
})

test('unknown templates fall back to safe defaults', () => {
  const spec = getImageSpec('template-unknown', 'hero')
  assert.ok(spec.aspect > 1)
  assert.equal(getImageSpec('template-one', 'logo').fill, false)
})

test('resolution assessment warns for small crops', () => {
  const spec = getImageSpec('template-thirteen', 'hero')
  assert.equal(assessCropResolution(spec, 400).level, 'low')
  assert.equal(assessCropResolution(spec, spec.minPx.w).level, 'soft')
  assert.equal(assessCropResolution(spec, 4000).level, 'good')
})

test('formatAspect', () => {
  assert.equal(formatAspect(16 / 9), '16:9')
  assert.equal(formatAspect(0.75), '3:4')
  assert.equal(formatAspect(2.6), '2.6:1')
})

test('publicIdFromUrl matches the server cleanup parser', () => {
  assert.equal(publicIdFromUrl(URL), 'gallery/abc123')
  assert.equal(publicIdFromUrl(URL), publicIdFromCloudinaryUrl(URL))
  const transformed = buildImageUrl(URL, { aspect: 1.5, width: 800 })
  assert.equal(publicIdFromUrl(transformed), 'gallery/abc123')
  assert.equal(publicIdFromCloudinaryUrl(transformed), 'gallery/abc123')
})

test('buildImageUrl: crop with known size uses exact pixels', () => {
  const out = buildImageUrl(URL, {
    crop: { x: 0.1, y: 0.2, w: 0.5, h: 0.25 },
    size: { w: 4000, h: 3000 },
    width: 1200,
  })
  assert.equal(
    out,
    'https://res.cloudinary.com/demo/image/upload/c_crop,x_400,y_600,w_2000,h_750/c_limit,w_1200/f_auto,q_auto/v1712345678/gallery/abc123.jpg',
  )
})

test('buildImageUrl: no crop → content-aware limit-fill (never upscales) at the slot ratio', () => {
  const out = buildImageUrl(URL, { aspect: 1.6, width: 760 })
  assert.match(out, /\/upload\/c_lfill,ar_1\.6,g_auto,w_760\/f_auto,q_auto\/v1712345678\//)
  assert.doesNotMatch(out, /c_fill/)
})

test('buildImageUrl: responsive slot without crop is not ratio-cropped on the server', () => {
  // Desktop 2.6:1, phone 0.78:1 — the browser crops once with object-cover.
  const out = buildImageUrl(URL, { aspect: 2.6, mobileAspect: 0.78, width: 2400 })
  assert.match(out, /\/upload\/c_limit,w_2400\/f_auto,q_auto\//)
  // Same ratio on both → content-aware limit-fill as before.
  assert.match(buildImageUrl(URL, { aspect: 1.6, mobileAspect: 1.6, width: 760 }), /c_lfill,ar_1\.6/)
})

test('buildImageUrl: responsive slot widens the owner crop symmetrically for phones', () => {
  // 4000×3000 image, owner crop 2000×750 (2.67:1) at x 1000, y 1200; phone box 0.8:1.
  const out = buildImageUrl(URL, {
    crop: { x: 0.25, y: 0.4, w: 0.5, h: 0.25 },
    size: { w: 4000, h: 3000 },
    aspect: 2.67,
    mobileAspect: 0.8,
    width: 2400,
  })
  // Wants height 2000/0.8 = 2500 → grow 875 each side, limited by 1200 above / 1050 below → 875.
  assert.match(out, /c_crop,x_1000,y_325,w_2000,h_2500\//)
})

test('expandCropForMobile clamps to the image and keeps the crop centred', () => {
  const px = { x: 100, y: 50, w: 800, h: 300 }
  const out = expandCropForMobile(px, { w: 1000, h: 500 }, 0.5)
  // Can only grow 50 on each side (limited by top edge) so the centre stays put.
  assert.deepEqual(out, { x: 100, y: 0, w: 800, h: 400 })
  // Wider phone box grows width.
  const wide = expandCropForMobile({ x: 400, y: 0, w: 200, h: 200 }, { w: 1000, h: 200 }, 2)
  assert.deepEqual(wide, { x: 300, y: 0, w: 400, h: 200 })
  assert.equal(isResponsiveSlot(1.6, 1.6), false)
  assert.equal(isResponsiveSlot(2.6, 0.78), true)
})

test('every template lists its images with stable slot ids', () => {
  for (const id of TEMPLATE_IMAGE_TEMPLATE_IDS) {
    const slots = getTemplateImageSlots(id)
    const ids = slots.map((s) => s.id)
    assert.equal(new Set(ids).size, ids.length, `${id} slot ids are unique`)
    assert.equal(ids[0], 'hero', `${id} starts with the banner`)
    assert.ok(!ids.includes('welcome'), `${id} has no welcome slot`)
    assert.equal(slots.filter((s) => s.group === 'gallery').length, gallerySlotCount(id))
    for (const s of slots) {
      assert.ok(s.label && s.section, `${id}.${s.id} labelled`)
      assert.ok(s.spec.aspect > 0, `${id}.${s.id} spec`)
      if (s.storage === 'slots') {
        assert.ok(isKnownImageSlotId(s.id), `${id}.${s.id} is a known slot id`)
        // Server validator must accept every slot the frontend can send.
        assert.doesNotThrow(() => validateImageSlotsPatch({ [s.id]: 'https://res.cloudinary.com/demo/image/upload/v1/x.jpg' }))
      }
    }
  }
})

test('template-specific images are collected as their own slots', () => {
  const ids = (t) => getTemplateImageSlots(t).map((s) => s.id)
  assert.ok(ids('template-three').includes('heroBadge-1') && ids('template-three').includes('heroBadge-2'))
  assert.ok(ids('template-six').includes('heroSecondary'))
  assert.ok(ids('template-twenty').includes('heroSecondary'))
  assert.ok(ids('template-nineteen').includes('contactBackground'))
  assert.ok(!ids('template-seventeen').includes('service'), 'T17 does not show service images')
  assert.ok(ids('template-sixteen').includes('trainers'))
  assert.equal(gallerySlotCount('template-sixteen'), 4)
  assert.equal(gallerySlotCount('template-one'), 6)
})

test('gallery positions follow each layout', () => {
  // T16 bento: tile 1 is the 2×2 block, tile 4 the wide one.
  assert.ok(getImageSpec('template-sixteen', 'gallery-4').aspect > 2)
  assert.ok(getImageSpec('template-sixteen', 'gallery-2').aspect < 1.5)
  // T19 alternates wide / narrow.
  assert.ok(getImageSpec('template-nineteen', 'gallery-1').aspect > 1)
  assert.ok(getImageSpec('template-nineteen', 'gallery-2').aspect < 1)
  // Uniform carousels use the template's gallery spec for every position.
  assert.equal(getImageSpec('template-one', 'gallery-5').aspect, getImageSpec('template-one', 'gallery').aspect)
  assert.equal(gallerySlotIndex('gallery-12'), 12)
  assert.equal(gallerySlotIndex('hero'), 0)
})

test('image editors offer a card for every saved photo the page draws', () => {
  const fill = (...ps) => Object.fromEntries(ps.map((p) => [`gallery-${p}`, 'https://x/y.jpg']))
  const upTo = (n) => fill(...Array.from({ length: n }, (_, i) => i + 1))
  const find = (fn) => CATEGORY_TEMPLATES.find(fn).id
  const studio = find((t) => t.layout?.photos === 3)
  const r = getGalleryEditorSlots(studio, upTo(4))
  assert.deepEqual(r.slots.map((s) => s.id), ['gallery-1', 'gallery-2', 'gallery-3', 'gallery-4'])
  assert.ok(r.slots[3].spec.aspect > 0)
  assert.deepEqual(r.hidden, [])
  assert.equal(getGalleryEditorSlots(studio, {}).slots.length, 3)
  assert.deepEqual(getGalleryEditorSlots(studio, upTo(12)).hidden, [])

  const hidden = (style, slots) => getGalleryEditorSlots(find((t) => !t.layout && t.style === style), slots).hidden
  assert.deepEqual(hidden('brochure', upTo(11)), ['gallery-11'])
  assert.deepEqual(hidden('editorial', upTo(10)), ['gallery-10'])
  assert.deepEqual(hidden('creative', upTo(7)), ['gallery-7'])
  assert.deepEqual(hidden('corporate', upTo(7)), ['gallery-7'])
  assert.deepEqual(hidden('minimal', upTo(7)), ['gallery-7'])
  assert.deepEqual(hidden('minimal', upTo(8)), [])
  // Empty positions are skipped on the page, so a late slot can still be drawn.
  assert.deepEqual(hidden('creative', fill(1, 9)), [])
})

test('legacy gallery lists seed the named gallery slots', () => {
  const a = 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg'
  const b = 'https://res.cloudinary.com/demo/image/upload/v1/b.jpg'
  assert.deepEqual(resolveImageSlots({ gallery: [a, '', b] }), { 'gallery-1': a, 'gallery-2': b })
  // Saved slots win over the legacy list.
  assert.deepEqual(resolveImageSlots({ gallery: [a], imageSlots: { 'gallery-3': b } }), { 'gallery-3': b })
  assert.deepEqual(frontGalleryFromImageSlots({ 'gallery-3': b, 'gallery-1': a, heroSecondary: a }), [a, b])
})

test('imageSlots: validation, merge and gallery derivation on the server', () => {
  const u = 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg'
  const v = 'https://res.cloudinary.com/demo/image/upload/v1/b.jpg'
  assert.doesNotThrow(() => validateImageSlotsPatch({ 'gallery-1': u, 'gallery-2': null, heroSecondary: '' }))
  assert.throws(() => validateImageSlotsPatch({ welcome: u }))
  assert.throws(() => validateImageSlotsPatch({ 'gallery-13': u }))
  assert.throws(() => validateImageSlotsPatch({ 'gallery-1': 'blob:http://x/1' }))
  assert.throws(() => validateImageSlotsPatch([]))

  const merged = mergeImageSlots({ 'gallery-1': u, 'gallery-2': v }, { 'gallery-1': null, 'gallery-3': u })
  assert.deepEqual(merged, { 'gallery-2': v, 'gallery-3': u })
  assert.deepEqual(galleryFromImageSlots(merged), [v, u])

  // Plan check sees the gallery the patch will produce.
  assert.deepEqual(resolvePatchedGallery({ imageSlots: { 'gallery-1': u } }, { imageSlots: { 'gallery-2': v } }), [u, v])
  assert.deepEqual(resolvePatchedGallery({}, { gallery: [v] }), [v])
  assert.equal(resolvePatchedGallery({}, { imageSlots: { heroSecondary: u } }), undefined)

  // A plain gallery list from an older editor re-seeds the gallery slots, keeping other slots.
  assert.deepEqual(seedGallerySlots({ 'gallery-5': u, heroSecondary: v }, [v, u]), {
    heroSecondary: v,
    'gallery-1': v,
    'gallery-2': u,
  })
})

test('buildImageUrl: fill disabled (logos) only optimises', () => {
  const out = buildImageUrl(URL, { aspect: 1.6, width: 320, fill: false })
  assert.match(out, /\/upload\/c_limit,w_320\/f_auto,q_auto\/v1712345678\//)
})

test('buildImageUrl: never stacks transforms', () => {
  const once = buildImageUrl(URL, { aspect: 2, width: 900 })
  const twice = buildImageUrl(once, { aspect: 1, width: 500 })
  assert.equal(twice, buildImageUrl(URL, { aspect: 1, width: 500 }))
})

test('buildImageUrl leaves non-Cloudinary URLs untouched', () => {
  for (const u of [
    'https://images.unsplash.com/photo-1?w=800',
    'https://api.example.com/api/uploads/x.jpg',
    'blob:http://localhost/123',
    '',
  ]) {
    assert.equal(buildImageUrl(u, { aspect: 1.5 }), u)
    assert.equal(isCloudinaryUploadUrl(u), false)
  }
})

test('cropFromMeta finds the crop for a template slot', () => {
  const meta = { 'gallery/abc123': { w: 2000, h: 1000, crops: { [imageCropKey('template-one', 'gallery')]: { x: 0, y: 0, w: 0.5, h: 1 } } } }
  const hit = cropFromMeta(meta, URL, 'template-one:gallery')
  assert.deepEqual(hit, { crop: { x: 0, y: 0, w: 0.5, h: 1 }, size: { w: 2000, h: 1000 } })
  assert.equal(cropFromMeta(meta, URL, 'template-two:gallery'), null)
  assert.equal(cropFromMeta(null, URL, 'template-one:gallery'), null)
})

test('validateImageMetaPatch accepts valid patches and rejects bad ones', () => {
  assert.doesNotThrow(() =>
    validateImageMetaPatch({ 'gallery/abc123': { w: 100, h: 50, crops: { 'template-one:gallery': { x: 0, y: 0, w: 1, h: 1 } } } }),
  )
  assert.doesNotThrow(() => validateImageMetaPatch({ 'gallery/abc123': null }))
  assert.throws(() => validateImageMetaPatch([]))
  assert.throws(() => validateImageMetaPatch({ 'bad.id': {} }))
  assert.throws(() => validateImageMetaPatch({ 'a/b': { crops: { 'nope': { x: 0, y: 0, w: 1, h: 1 } } } }))
  assert.throws(() => validateImageMetaPatch({ 'a/b': { crops: { 'template-one:hero': { x: 0.8, y: 0, w: 0.5, h: 1 } } } }))
  assert.throws(() => validateImageMetaPatch({ 'a/b': { w: -1 } }))
})

test('mergeImageMeta merges crops and prunes images no longer used', () => {
  const content = { gallery: [URL], landingSection: {} }
  const cur = {
    'gallery/abc123': { w: 10, h: 10, crops: { 'template-one:gallery': { x: 0, y: 0, w: 1, h: 1 } } },
    'gallery/removed': { w: 10, h: 10, crops: {} },
  }
  const next = mergeImageMeta(
    cur,
    { 'gallery/abc123': { crops: { 'template-two:gallery': { x: 0.1, y: 0.1, w: 0.5, h: 0.5, extra: 1 } } } },
    content,
  )
  assert.deepEqual(Object.keys(next), ['gallery/abc123'])
  assert.deepEqual(next['gallery/abc123'].crops['template-two:gallery'], { x: 0.1, y: 0.1, w: 0.5, h: 0.5 })
  assert.ok(next['gallery/abc123'].crops['template-one:gallery'])
  assert.equal(next['gallery/abc123'].w, 10)
})
