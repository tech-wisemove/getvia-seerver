/**
 * One-off: merge legacy `BusinessContent.catalogue[]` into `coreServices[]` (Services & Products).
 *
 * - name → title, image → imageUrl, link → links; price, linkLabel, imagePublicId kept.
 * - Fills an empty corePageTitle from productsPageTitle (the section has no description any more).
 * - Idempotent: rows whose title + image already exist in coreServices are skipped.
 * - Leaves `catalogue` untouched (removed in a later change).
 *
 * Usage:
 *   node src/scripts/mergeCatalogueIntoCoreServices.js            # dry run (default)
 *   node src/scripts/mergeCatalogueIntoCoreServices.js --apply    # write changes
 */
import '../../bootstrap-env.js'
import mongoose from 'mongoose'
import { connectDb } from '../config/db.js'
import { BusinessContent } from '../models/BusinessContent.js'

const APPLY = process.argv.includes('--apply')

const str = (v) => String(v ?? '').trim()
const key = (title, image) => `${str(title).toLowerCase()}|${str(image)}`

async function main() {
  await connectDb()
  console.log(APPLY ? 'APPLY mode — writing changes' : 'DRY RUN — pass --apply to write changes')

  const cursor = BusinessContent.find({ 'catalogue.0': { $exists: true } }).cursor()
  let docs = 0
  let rowsAdded = 0
  let rowsSkipped = 0
  let headingsFilled = 0

  for await (const doc of cursor) {
    const existing = new Set((doc.coreServices || []).map((s) => key(s.title, s.imageUrl)))
    const additions = []
    for (const row of doc.catalogue || []) {
      const title = str(row.name || row.title)
      const imageUrl = str(row.image)
      if (!title && !imageUrl) continue
      const k = key(title, imageUrl)
      if (existing.has(k)) {
        rowsSkipped += 1
        continue
      }
      existing.add(k)
      additions.push({
        title,
        description: str(row.description),
        imageUrl,
        imagePublicId: str(row.imagePublicId),
        links: str(row.link),
        linkLabel: str(row.linkLabel),
        price: str(row.price),
      })
    }

    let filledHeading = false
    if (!str(doc.corePageTitle) && str(doc.productsPageTitle)) {
      doc.corePageTitle = str(doc.productsPageTitle)
      filledHeading = true
    }

    if (!additions.length && !filledHeading) continue
    docs += 1
    rowsAdded += additions.length
    if (filledHeading) headingsFilled += 1
    console.log(
      `businessId=${doc.businessId} +${additions.length} card(s)${filledHeading ? ', section heading filled' : ''}`,
    )

    if (APPLY) {
      doc.coreServices.push(...additions)
      await doc.save()
    }
  }

  console.log(
    `\nDone. businesses=${docs} cardsAdded=${rowsAdded} cardsSkipped(duplicate)=${rowsSkipped} headingsFilled=${headingsFilled}`,
  )
  await mongoose.disconnect()
}

main().catch(async (err) => {
  console.error(err)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
