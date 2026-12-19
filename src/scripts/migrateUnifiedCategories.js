/**
 * Unified category taxonomy migration (parents only).
 *
 * Usage:
 *   node src/scripts/migrateUnifiedCategories.js           # dry-run (default)
 *   node src/scripts/migrateUnifiedCategories.js --apply   # write changes
 */
import '../../bootstrap-env.js'
import mongoose from 'mongoose'
import { connectDb, resolveMongoUri } from '../config/db.js'
import { Category } from '../models/Category.js'
import { Business } from '../models/Business.js'
import { OfferAdBanner } from '../models/OfferAdBanner.js'
import {
  CATEGORIES_TO_ARCHIVE,
  CATEGORY_RENAME_MAP,
  ORPHAN_BUSINESS_REMAP,
  ORPHAN_CATEGORY_ID_REMAP,
  UNIFIED_CATEGORY_TAXONOMY,
  resolveOrphanRemap,
} from '../config/unifiedCategoryTaxonomy.js'
import { slugifyParam } from '../utils/categorySlug.js'

const APPLY = process.argv.includes('--apply')

function log(section, payload) {
  console.log(`\n=== ${section} ===`)
  console.log(typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2))
}

async function renameCategories(report) {
  for (const [from, to] of Object.entries(CATEGORY_RENAME_MAP)) {
    if (from === to) continue
    const doc = await Category.findOne({ name: from })
    if (!doc) continue
    const conflict = await Category.findOne({ name: to, _id: { $ne: doc._id } })
    if (conflict) {
      report.renames.push({ from, to, status: 'skipped_conflict', conflictId: String(conflict._id) })
      continue
    }
    const taxSlug = UNIFIED_CATEGORY_TAXONOMY.find((t) => t.name === to)?.slug
    report.renames.push({ from, to, id: String(doc._id), status: APPLY ? 'applied' : 'dry-run' })
    if (APPLY) {
      doc.name = to
      doc.slug = taxSlug || slugifyParam(to)
      if (doc.subcategories !== undefined) doc.set('subcategories', undefined)
      await doc.save()
      await Business.updateMany({ categoryId: doc._id }, { $set: { category: to } })
      await Business.updateMany(
        {
          $or: [{ categoryId: null }, { categoryId: { $exists: false } }],
          category: new RegExp(`^${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
        },
        { $set: { category: to, categoryId: doc._id } },
      )
    }
  }
}

/** @type {Map<string, object>} */
const pendingCreatesByName = new Map()

async function upsertTaxonomy(report) {
  pendingCreatesByName.clear()
  for (const tax of UNIFIED_CATEGORY_TAXONOMY) {
    let doc = await Category.findOne({ name: tax.name })
    if (!doc) {
      doc = await Category.findOne({ slug: tax.slug })
    }
    const payload = {
      name: tax.name,
      slug: tax.slug,
      tier: tax.tier,
      icon: tax.icon || doc?.icon || '',
      description: doc?.description || tax.description,
      showInDailyNeeds:
        doc?.showInDailyNeeds !== undefined ? doc.showInDailyNeeds : tax.showInDailyNeeds,
      isActive: true,
      coverImageUrl: doc?.coverImageUrl || '',
      coverImagePublicId: doc?.coverImagePublicId || '',
      logoUrl: doc?.logoUrl || '',
      logoPublicId: doc?.logoPublicId || '',
    }

    if (!doc) {
      report.upserts.push({ name: tax.name, action: 'create' })
      if (APPLY) {
        doc = await Category.create(payload)
        await Category.collection.updateOne({ _id: doc._id }, { $unset: { subcategories: '' } })
      } else {
        pendingCreatesByName.set(tax.name.toLowerCase(), {
          _id: `pending:${tax.slug}`,
          ...payload,
        })
      }
    } else {
      report.upserts.push({
        name: tax.name,
        id: String(doc._id),
        action: 'update',
      })
      if (APPLY) {
        doc.set(payload)
        if (doc.subcategories !== undefined) doc.set('subcategories', undefined)
        await doc.save()
        await Category.collection.updateOne({ _id: doc._id }, { $unset: { subcategories: '' } })
      } else {
        pendingCreatesByName.set(tax.name.toLowerCase(), {
          _id: doc._id,
          ...payload,
        })
      }
    }
  }
}

async function archiveUnused(report) {
  for (const name of CATEGORIES_TO_ARCHIVE) {
    const doc = await Category.findOne({ name })
    if (!doc) continue
    const bizCount = await Business.countDocuments({
      $or: [
        { categoryId: doc._id },
        { category: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      ],
    })
    const offerCount = await OfferAdBanner.countDocuments({ categoryId: doc._id })
    report.archives.push({
      name,
      id: String(doc._id),
      bizCount,
      offerCount,
      status: bizCount || offerCount ? 'skipped_in_use' : APPLY ? 'archived' : 'dry-run',
    })
    if (APPLY && !bizCount && !offerCount) {
      doc.isActive = false
      await doc.save()
    }
  }
}

async function loadCategoryIndex() {
  const rows = await Category.find({ isActive: { $ne: false } }).lean()
  const byName = new Map()
  const byId = new Map()
  for (const c of rows) {
    byName.set(String(c.name).toLowerCase(), c)
    byId.set(String(c._id), c)
  }
  const all = await Category.find().lean()
  for (const c of all) {
    if (!byName.has(String(c.name).toLowerCase())) byName.set(String(c.name).toLowerCase(), c)
    byId.set(String(c._id), c)
  }
  for (const [key, virtual] of pendingCreatesByName.entries()) {
    byName.set(key, virtual)
    byId.set(String(virtual._id), virtual)
  }
  for (const tax of UNIFIED_CATEGORY_TAXONOMY) {
    const renamedFrom = Object.entries(CATEGORY_RENAME_MAP).find(([, to]) => to === tax.name)?.[0]
    if (renamedFrom && !APPLY) {
      const oldDoc = await Category.findOne({ name: renamedFrom }).lean()
      if (oldDoc) {
        const overlay = {
          ...oldDoc,
          name: tax.name,
          slug: tax.slug,
          tier: tax.tier,
          isActive: true,
        }
        byName.set(tax.name.toLowerCase(), overlay)
        byId.set(String(oldDoc._id), overlay)
      }
    }
  }
  return { byName, byId, all }
}

function findCanonicalCategory(index, name) {
  return index.byName.get(String(name || '').toLowerCase()) || null
}

async function remapOrphanBusinesses(report, index) {
  const businesses = await Business.find({}).select('name category subcategory categoryId').lean()
  for (const b of businesses) {
    const id = b.categoryId ? String(b.categoryId) : null
    const catDoc = id ? index.byId.get(id) : null
    const nameOk = catDoc && catDoc.isActive !== false
    const nameMatch = findCanonicalCategory(index, b.category)
    const needsOrphan =
      !b.category ||
      !id ||
      !catDoc ||
      catDoc.isActive === false ||
      Boolean(ORPHAN_CATEGORY_ID_REMAP[id || '']) ||
      (!nameOk && !nameMatch)

    const orphanTarget = resolveOrphanRemap({
      category: b.category,
      subcategory: b.subcategory,
      categoryId: id,
    })

    if (!orphanTarget && nameOk) {
      if (catDoc.name !== b.category || b.subcategory) {
        report.backfills.push({
          businessId: String(b._id),
          name: b.name,
          from: b.category,
          to: catDoc.name,
        })
        if (APPLY) {
          await Business.updateOne(
            { _id: b._id },
            { $set: { category: catDoc.name, categoryId: catDoc._id }, $unset: { subcategory: '' } },
          )
        }
      }
      continue
    }

    if (!orphanTarget && !needsOrphan) continue

    let target = orphanTarget
    if (!target && nameMatch) {
      target = { category: nameMatch.name }
    }

    if (!target) {
      report.unmapped.push({
        businessId: String(b._id),
        name: b.name,
        category: b.category,
        categoryId: id,
      })
      continue
    }

    const dest = findCanonicalCategory(index, target.category)
    if (!dest) {
      report.unmapped.push({
        businessId: String(b._id),
        name: b.name,
        reason: 'dest_category_missing',
        target,
      })
      continue
    }

    report.remaps.push({
      businessId: String(b._id),
      name: b.name,
      from: { category: b.category, categoryId: id },
      to: { category: dest.name, categoryId: String(dest._id) },
    })
    if (APPLY) {
      if (String(dest._id).startsWith('pending:')) {
        report.unmapped.push({
          businessId: String(b._id),
          name: b.name,
          reason: 'pending_create_not_persisted',
          target,
        })
        continue
      }
      await Business.updateOne(
        { _id: b._id },
        {
          $set: {
            categoryId: dest._id,
            category: dest.name,
          },
          $unset: { subcategory: '' },
        },
      )
    }
  }
}

async function remapOffers(report, index) {
  const offers = await OfferAdBanner.find({}).select('title categoryId subSlug').lean()
  for (const o of offers) {
    const id = o.categoryId ? String(o.categoryId) : ''
    const catDoc = id ? index.byId.get(id) : null
    const catName = catDoc?.name || ORPHAN_CATEGORY_ID_REMAP[id] || ''
    const mergeRemap = Boolean(catName && ORPHAN_BUSINESS_REMAP[catName])
    const inactive = !catDoc || catDoc.isActive === false
    if (!inactive && !mergeRemap) {
      if (APPLY && o.subSlug) {
        await OfferAdBanner.updateOne({ _id: o._id }, { $unset: { subSlug: '' } })
      }
      continue
    }

    const orphanKey = catName || ORPHAN_CATEGORY_ID_REMAP[id] || 'Marketing'
    const target =
      resolveOrphanRemap({
        category: orphanKey,
        subcategory: '',
        categoryId: id,
      }) || { category: 'Education & Technology' }

    const dest = findCanonicalCategory(index, target.category)
    if (!dest) {
      report.offerRemaps.push({ offerId: String(o._id), status: 'dest_missing', target })
      continue
    }

    report.offerRemaps.push({
      offerId: String(o._id),
      title: o.title,
      from: { categoryId: id, category: catName },
      to: { categoryId: String(dest._id), category: dest.name },
    })
    if (APPLY) {
      await OfferAdBanner.updateOne(
        { _id: o._id },
        { $set: { categoryId: dest._id }, $unset: { subSlug: '' } },
      )
    }
  }
}

async function backfillAllActive(report, index) {
  const fresh = APPLY ? await loadCategoryIndex() : index
  const businesses = await Business.find({
    categoryId: { $ne: null },
  })
    .select('name category subcategory categoryId')
    .lean()

  for (const b of businesses) {
    const catDoc = fresh.byId.get(String(b.categoryId))
    if (!catDoc || catDoc.isActive === false) continue
    const updates = {}
    const unset = {}
    if (b.category !== catDoc.name) updates.category = catDoc.name
    if (b.subcategory) unset.subcategory = ''
    if (Object.keys(updates).length || Object.keys(unset).length) {
      report.backfills.push({
        businessId: String(b._id),
        name: b.name,
        updates,
        unset,
      })
      if (APPLY) {
        const op = {}
        if (Object.keys(updates).length) op.$set = updates
        if (Object.keys(unset).length) op.$unset = unset
        await Business.updateOne({ _id: b._id }, op)
      }
    }
  }
}

async function ensureSlugsOnLeftovers(report) {
  const rows = await Category.find({
    $or: [{ slug: '' }, { slug: null }, { slug: { $exists: false } }],
  })
  const used = new Set(
    (await Category.find({ slug: { $gt: '' } }).select('slug').lean()).map((c) => c.slug),
  )
  for (const doc of rows) {
    let slug = slugifyParam(doc.name) || `category-${String(doc._id).slice(-6)}`
    let n = 0
    while (used.has(slug)) {
      n += 1
      slug = `${slugifyParam(doc.name)}-${n}`
    }
    used.add(slug)
    report.slugFills.push({ id: String(doc._id), name: doc.name, slug })
    if (APPLY) {
      doc.slug = slug
      if (doc.isActive === undefined) doc.isActive = true
      await doc.save()
      await Category.collection.updateOne({ _id: doc._id }, { $unset: { subcategories: '' } })
    }
  }
}

async function repairSlugIndex() {
  const col = mongoose.connection.collection('categories')
  const indexes = await col.indexes()
  for (const idx of indexes) {
    if (idx.name === 'slug_1' || (idx.key && idx.key.slug === 1)) {
      try {
        await col.dropIndex(idx.name)
        console.log(`Dropped index ${idx.name}`)
      } catch (e) {
        console.warn(`Could not drop ${idx.name}:`, e.message)
      }
    }
  }
  if (APPLY) {
    await Category.updateMany(
      { $or: [{ slug: '' }, { slug: null }] },
      { $unset: { slug: 1 } },
    )
  }
  await col.createIndex(
    { slug: 1 },
    {
      unique: true,
      name: 'slug_1',
      partialFilterExpression: { slug: { $type: 'string', $gt: '' } },
    },
  )
  console.log('Ensured partial unique slug_1 index')
}

async function main() {
  const uri = resolveMongoUri()
  await connectDb(uri)
  console.log(`Connected to ${mongoose.connection.name} (${APPLY ? 'APPLY' : 'DRY-RUN'})`)

  const report = {
    renames: [],
    upserts: [],
    archives: [],
    remaps: [],
    backfills: [],
    offerRemaps: [],
    unmapped: [],
    slugFills: [],
  }

  await repairSlugIndex()
  await ensureSlugsOnLeftovers(report)
  await renameCategories(report)
  await upsertTaxonomy(report)

  let index = await loadCategoryIndex()
  await remapOrphanBusinesses(report, index)
  index = await loadCategoryIndex()
  await remapOffers(report, index)
  await backfillAllActive(report, index)
  await archiveUnused(report)
  await ensureSlugsOnLeftovers(report)

  if (APPLY) {
    await Category.collection.updateMany({}, { $unset: { subcategories: '' } })
    await Business.collection.updateMany({}, { $unset: { subcategory: '' } })
    await OfferAdBanner.collection.updateMany({}, { $unset: { subSlug: '' } })
  }

  log('SUMMARY', {
    mode: APPLY ? 'apply' : 'dry-run',
    renames: report.renames.length,
    upserts: report.upserts.length,
    archives: report.archives.length,
    businessRemaps: report.remaps.length,
    backfills: report.backfills.length,
    offerRemaps: report.offerRemaps.length,
    unmapped: report.unmapped.length,
    slugFills: report.slugFills.length,
  })
  log('RENAMES', report.renames)
  log('UPSERTS', report.upserts)
  log('ARCHIVES', report.archives)
  log('BUSINESS REMAPS', report.remaps)
  log('OFFER REMAPS', report.offerRemaps)
  log('UNMAPPED', report.unmapped)
  log('BACKFILLS', report.backfills)
  log('SLUG FILLS', report.slugFills)

  await mongoose.disconnect()
  if (report.unmapped.length && APPLY) {
    console.warn('\nWarning: some businesses were left unmapped; review UNMAPPED section.')
  }
}

main().catch(async (err) => {
  console.error(err)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
