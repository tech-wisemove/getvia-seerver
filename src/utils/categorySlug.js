/** Shared category / subcategory slug helpers. */

export function slugifyParam(s) {
  return String(s || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Ensure unique slugs within a list. Mutates nothing; returns new array of slugs.
 * @param {string[]} titlesOrSlugs
 */
export function uniqueSlugsFromTitles(titlesOrSlugs) {
  const seen = new Set()
  const out = []
  for (const raw of titlesOrSlugs) {
    const base = slugifyParam(raw) || 'item'
    let slug = base
    let n = 0
    while (seen.has(slug)) {
      n += 1
      slug = `${base}-${n}`
    }
    seen.add(slug)
    out.push(slug)
  }
  return out
}

/**
 * Normalize a subcategory entry to an object with a stable slug.
 * Preserves existing media fields when present.
 * @param {string | object} raw
 * @param {string} [forcedSlug]
 */
export function normalizeSubcategoryWithSlug(raw, forcedSlug) {
  if (typeof raw === 'string') {
    const title = raw.trim()
    return {
      title,
      slug: forcedSlug || slugifyParam(title),
      description: '',
      logoUrl: '',
      coverImageUrl: '',
      logoPublicId: '',
      coverImagePublicId: '',
    }
  }
  const s = raw && typeof raw === 'object' ? raw : {}
  const title = String(s.title || s.name || '').trim()
  const existingSlug = typeof s.slug === 'string' ? s.slug.trim() : ''
  return {
    title,
    slug: forcedSlug || existingSlug || slugifyParam(title),
    description: s.description || '',
    logoUrl: s.logoUrl || s.logo || s.image || '',
    coverImageUrl: s.coverImageUrl || s.cover || s.coverImage || '',
    logoPublicId: s.logoPublicId || '',
    coverImagePublicId: s.coverImagePublicId || '',
  }
}

/**
 * Assign unique slugs to an array of subcategory inputs.
 * @param {Array<string | object>} list
 */
export function normalizeSubcategoriesWithSlugs(list) {
  if (!Array.isArray(list)) return []
  const titles = list.map((raw) => {
    if (typeof raw === 'string') return raw.trim()
    return String(raw?.title || raw?.name || '').trim()
  })
  const slugs = uniqueSlugsFromTitles(
    list.map((raw, i) => {
      if (raw && typeof raw === 'object' && typeof raw.slug === 'string' && raw.slug.trim()) {
        return raw.slug.trim()
      }
      return titles[i]
    }),
  )
  return list
    .map((raw, i) => {
      if (!titles[i]) return null
      return normalizeSubcategoryWithSlug(raw, slugs[i])
    })
    .filter(Boolean)
}
