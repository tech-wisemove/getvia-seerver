import { Category } from '../models/Category.js'

export function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function isLikelyMongoObjectId(id) {
  return typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id)
}

/** Case-insensitive exact match on a single string field (not substring). */
export function exactFieldRegex(value) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return null
  return new RegExp(`^${escapeRegex(trimmed)}$`, 'i')
}

/**
 * Resolve category document from id or exact name.
 * @param {{ categoryId?: string, category?: string }} params
 */
export async function resolveCategoryDoc({ categoryId, category }) {
  if (categoryId && isLikelyMongoObjectId(String(categoryId))) {
    return Category.findById(String(categoryId)).lean()
  }
  const name = String(category || '').trim()
  if (!name) return null
  const re = exactFieldRegex(name)
  if (!re) return null
  return Category.findOne({ name: re }).lean()
}

/**
 * Strict category match for business listings.
 * - Prefer categoryId when known (no loose substring on category text).
 * - Legacy rows without categoryId: exact category name only.
 *
 * @returns {Promise<object[]>} Mongo filter fragments to AND into a query
 */
export async function buildStrictCategoryClauses({ categoryId, category }) {
  const clauses = []
  const catDoc = await resolveCategoryDoc({ categoryId, category })

  if (catDoc?._id) {
    const exactNameRe = exactFieldRegex(catDoc.name)
    const legacyOr = [{ categoryId: catDoc._id }]
    if (exactNameRe) {
      legacyOr.push({
        $and: [
          { $or: [{ categoryId: null }, { categoryId: { $exists: false } }] },
          { category: exactNameRe },
        ],
      })
    }
    clauses.push({ $or: legacyOr })
  } else if (category) {
    const re = exactFieldRegex(category)
    if (re) clauses.push({ category: re })
  }

  return clauses
}

/**
 * Parent category match for listing counts (categoryId + exact legacy name).
 * @param {import('mongoose').Types.ObjectId} categoryObjectId
 * @param {string} categoryName
 */
export function buildParentCategoryMatch(categoryObjectId, categoryName) {
  const exactNameRe = exactFieldRegex(categoryName)
  const or = [{ categoryId: categoryObjectId }]
  if (exactNameRe) {
    or.push({
      $and: [
        { $or: [{ categoryId: null }, { categoryId: { $exists: false } }] },
        { category: exactNameRe },
      ],
    })
  }
  return { $or: or }
}
