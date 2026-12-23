/**
 * Move every business off the 21 retired templates (template-one … template-twenty-one) onto a
 * category template, keeping all of its content. See config/retiredTemplates.js.
 *
 * Per business on a retired, empty or unknown template:
 * - Category: Category document (categoryId) name/slug first, then `business.category`. When neither
 *   resolves, the old template's fallback category is used and the business is flagged `needsReview`.
 * - New template = <category> + the design style closest to the old template.
 * - themeSettings.template is replaced; themeSettings.templateMigration records { from, to, at, needsReview }.
 *   Colours, presets and every other setting are left alone.
 * - Extras: the old template's extras record is copied (mapped) into the category's shared record, but only
 *   when that record is empty. The old record is never changed or removed.
 * - AI builder: a retired templateId in Website.publishedState / WebsiteDraft.websiteState is replaced too.
 *   WebsiteVersion snapshots are history and stay as they are.
 *
 * Idempotent: only businesses still on a retired/empty/unknown template are touched, and extras are only
 * written into empty records, so a second run changes nothing. Nothing is deleted.
 *
 * Usage:
 *   node src/scripts/migrateRetiredTemplates.js                       # dry run (default) — inventory + plan
 *   node src/scripts/migrateRetiredTemplates.js --apply               # write changes
 *   node src/scripts/migrateRetiredTemplates.js --report out.json     # also save the full report as JSON
 */
import '../../bootstrap-env.js'
import fs from 'node:fs'
import mongoose from 'mongoose'
import { connectDb } from '../config/db.js'
import { Business } from '../models/Business.js'
import { BusinessContent } from '../models/BusinessContent.js'
import { Category } from '../models/Category.js'
import { Website } from '../models/Website.js'
import { WebsiteDraft } from '../models/WebsiteDraft.js'
import {
  ACTIVE_TEMPLATE_IDS,
  isActiveTemplateId,
  isRetiredTemplateId,
  RETIRED_TEMPLATE_IDS,
} from '../config/retiredTemplates.js'
import {
  categoryExtrasStorageId,
  hasExtrasData,
  mapLegacyExtras,
  planTemplateMigration,
} from '../services/templateMigration.js'

const APPLY = process.argv.includes('--apply')
const reportIdx = process.argv.indexOf('--report')
const REPORT_PATH = reportIdx > -1 ? process.argv[reportIdx + 1] : ''

const plain = (v) => (v && typeof v.toObject === 'function' ? v.toObject() : v && typeof v === 'object' ? { ...v } : {})

async function main() {
  await connectDb()
  console.log(APPLY ? 'APPLY mode — writing changes\n' : 'DRY RUN — pass --apply to write changes\n')

  const categories = await Category.find({}, { name: 1, slug: 1 }).lean()
  const catById = new Map(categories.map((c) => [String(c._id), c]))

  // ── 1. Inventory ──
  const usage = {}
  const todo = []
  for await (const b of Business.find({}, { name: 1, publicId: 1, category: 1, categoryId: 1, themeSettings: 1, approvalStatus: 1 }).lean().cursor()) {
    const tid = String(b.themeSettings?.template || '').trim()
    const label = tid || '(empty)'
    usage[label] = (usage[label] || 0) + 1
    if (!isActiveTemplateId(tid)) todo.push(b)
  }
  console.log('Template usage before migration:')
  for (const [id, n] of Object.entries(usage).sort((a, b) => b[1] - a[1])) {
    const tag = isActiveTemplateId(id) ? '' : isRetiredTemplateId(id) ? '  ← retired' : '  ← empty/unknown'
    console.log(`  ${id.padEnd(30)} ${String(n).padStart(5)}${tag}`)
  }
  console.log(`\nBusinesses to migrate: ${todo.length}\n`)

  // ── 2. Businesses ──
  const report = {
    mode: APPLY ? 'apply' : 'dry-run',
    at: new Date().toISOString(),
    usageBefore: usage,
    migrated: [],
    needsReview: [],
    extrasCarried: [],
    extrasNotCarried: [],
    failed: [],
    websites: [],
  }
  const replacementByBusiness = new Map()

  for (const b of todo) {
    try {
      const cat = b.categoryId ? catById.get(String(b.categoryId)) : null
      const plan = planTemplateMigration({
        template: b.themeSettings?.template,
        categoryLabels: [cat?.name, cat?.slug, b.category].filter(Boolean),
        nameHint: b.name,
      })
      if (!plan) continue
      replacementByBusiness.set(String(b._id), { to: plan.to, category: b.category })
      const row = {
        businessId: String(b._id),
        publicId: b.publicId,
        name: b.name,
        category: cat?.name || b.category || '',
        approvalStatus: b.approvalStatus,
        from: plan.from,
        to: plan.to,
        needsReview: plan.needsReview,
      }

      // Extras carry-over (only into an empty category record; legacy record untouched).
      const content = await BusinessContent.findOne({ businessId: b._id })
      const templateData = plain(content?.get?.('templateData'))
      const storageId = categoryExtrasStorageId(plan.categoryKey)
      let extrasPatch = null
      if (isRetiredTemplateId(plan.from) && hasExtrasData(templateData[plan.from])) {
        const { value, unmapped } = mapLegacyExtras(plan.from, templateData[plan.from], plan.categoryKey)
        if (unmapped.length) report.extrasNotCarried.push({ businessId: row.businessId, name: b.name, from: plan.from, fields: unmapped })
        if (hasExtrasData(value)) {
          if (hasExtrasData(templateData[storageId])) {
            report.extrasNotCarried.push({ businessId: row.businessId, name: b.name, from: plan.from, fields: Object.keys(value), reason: `${storageId} already has content (kept)` })
          } else {
            extrasPatch = value
            report.extrasCarried.push({ businessId: row.businessId, name: b.name, from: plan.from, to: storageId, sections: Object.keys(value) })
          }
        }
      }

      console.log(`${plan.from.padEnd(20)} → ${plan.to.padEnd(30)} ${b.name} (${row.category || 'no category'})${plan.needsReview ? '  [needs review]' : ''}${extrasPatch ? `  +extras: ${Object.keys(extrasPatch).join(', ')}` : ''}`)

      if (APPLY) {
        // Targeted writes only (no full-document save). The filter re-checks the template, so a concurrent
        // change or a second run is never overwritten.
        const res = await Business.updateOne(
          { _id: b._id, 'themeSettings.template': { $nin: ACTIVE_TEMPLATE_IDS } },
          {
            $set: {
              'themeSettings.template': plan.to,
              'themeSettings.templateMigration': { from: plan.from, to: plan.to, at: new Date(), needsReview: plan.needsReview },
            },
          },
        )
        if (!res.modifiedCount) continue
        if (extrasPatch && content) {
          const fresh = await BusinessContent.findById(content._id, { templateData: 1 }).lean()
          if (!hasExtrasData(fresh?.templateData?.[storageId])) {
            await BusinessContent.updateOne({ _id: content._id }, { $set: { [`templateData.${storageId}`]: extrasPatch } })
          }
        }
      }
      report.migrated.push(row)
      if (plan.needsReview) report.needsReview.push(row)
    } catch (err) {
      console.error(`FAILED ${b._id} ${b.name}: ${err.message}`)
      report.failed.push({ businessId: String(b._id), name: b.name, error: err.message })
    }
  }

  // ── 3. AI builder records naming a retired template ──
  const retiredFilter = { $in: RETIRED_TEMPLATE_IDS }
  const sources = [
    { model: Website, field: 'publishedState', label: 'Website.publishedState' },
    { model: WebsiteDraft, field: 'websiteState', label: 'WebsiteDraft.websiteState' },
  ]
  for (const { model, field, label } of sources) {
    const rows = await model.find({ [`${field}.templateId`]: retiredFilter }, { businessId: 1, [field]: 1 }).lean()
    for (const r of rows) {
      const from = r[field].templateId
      let to = replacementByBusiness.get(String(r.businessId))?.to
      if (!to) {
        const biz = await Business.findById(r.businessId, { themeSettings: 1, category: 1 }).lean()
        const cur = String(biz?.themeSettings?.template || '')
        to = isActiveTemplateId(cur) ? cur : planTemplateMigration({ template: from, categoryLabels: [biz?.category].filter(Boolean) })?.to
      }
      if (!to) continue
      report.websites.push({ record: label, id: String(r._id), businessId: String(r.businessId), from, to })
      console.log(`${label} ${r._id}: ${from} → ${to}`)
      if (APPLY) await model.updateOne({ _id: r._id, [`${field}.templateId`]: from }, { $set: { [`${field}.templateId`]: to } })
    }
  }

  // ── Summary ──
  const byFrom = {}
  for (const m of report.migrated) {
    byFrom[m.from] ||= { count: 0, to: {} }
    byFrom[m.from].count += 1
    byFrom[m.from].to[m.to] = (byFrom[m.from].to[m.to] || 0) + 1
  }
  report.summary = byFrom
  console.log('\nSummary (old template → count → replacements):')
  for (const [from, v] of Object.entries(byFrom)) {
    console.log(`  ${from.padEnd(20)} ${String(v.count).padStart(4)}  ${Object.entries(v.to).map(([t, n]) => `${t}×${n}`).join(', ')}`)
  }
  console.log(
    `\nDone (${report.mode}). businesses=${report.migrated.length} needsReview=${report.needsReview.length} ` +
      `extrasCarried=${report.extrasCarried.length} extrasNotCarried=${report.extrasNotCarried.length} ` +
      `aiRecords=${report.websites.length} failed=${report.failed.length}`,
  )
  if (REPORT_PATH) {
    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2))
    console.log(`Report written to ${REPORT_PATH}`)
  }
  await mongoose.disconnect()
}

main().catch(async (err) => {
  console.error(err)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
