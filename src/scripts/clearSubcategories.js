/**
 * Clear legacy subcategory data (parents-only taxonomy).
 *
 * Usage:
 *   node src/scripts/clearSubcategories.js           # dry-run (default)
 *   node src/scripts/clearSubcategories.js --apply   # write changes
 */
import '../../bootstrap-env.js'
import mongoose from 'mongoose'
import { connectDb, resolveMongoUri } from '../config/db.js'
import { Category } from '../models/Category.js'
import { Business } from '../models/Business.js'
import { OfferAdBanner } from '../models/OfferAdBanner.js'

const APPLY = process.argv.includes('--apply')

function log(section, payload) {
  console.log(`\n=== ${section} ===`)
  console.log(typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2))
}

async function main() {
  const uri = resolveMongoUri()
  await connectDb(uri)

  const catsWithSubs = await Category.countDocuments({
    subcategories: { $exists: true, $not: { $size: 0 } },
  })
  const catsWithField = await Category.countDocuments({ subcategories: { $exists: true } })
  const bizWithSub = await Business.countDocuments({
    subcategory: { $exists: true, $nin: [null, ''] },
  })
  const bizWithField = await Business.countDocuments({ subcategory: { $exists: true } })
  const offersWithSub = await OfferAdBanner.countDocuments({
    subSlug: { $exists: true, $nin: [null, ''] },
  })
  const offersWithField = await OfferAdBanner.countDocuments({ subSlug: { $exists: true } })

  log('counts', {
    categoriesWithSubcategories: catsWithSubs,
    categoriesWithSubcategoriesField: catsWithField,
    businessesWithSubcategory: bizWithSub,
    businessesWithSubcategoryField: bizWithField,
    offerAdsWithSubSlug: offersWithSub,
    offerAdsWithSubSlugField: offersWithField,
    mode: APPLY ? 'apply' : 'dry-run',
  })

  if (APPLY) {
    const catResult = await Category.collection.updateMany(
      {},
      { $unset: { subcategories: '' } },
    )
    const bizResult = await Business.collection.updateMany(
      {},
      { $unset: { subcategory: '' } },
    )
    const offerResult = await OfferAdBanner.collection.updateMany(
      {},
      { $unset: { subSlug: '' } },
    )
    log('applied', {
      categoriesModified: catResult.modifiedCount,
      businessesModified: bizResult.modifiedCount,
      offerAdsModified: offerResult.modifiedCount,
    })
  } else {
    log('note', 'Re-run with --apply to unset subcategories / subcategory / subSlug.')
  }

  await mongoose.disconnect()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
