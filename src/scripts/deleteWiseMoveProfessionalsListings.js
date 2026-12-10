/**
 * Delete all business listings under subcategory "WiseMove Professionals".
 *
 * Usage:
 *   node src/scripts/deleteWiseMoveProfessionalsListings.js           # dry-run
 *   node src/scripts/deleteWiseMoveProfessionalsListings.js --apply   # delete
 */
import '../../bootstrap-env.js'
import mongoose from 'mongoose'
import { connectDb, resolveMongoUri } from '../config/db.js'
import { Business } from '../models/Business.js'
import { BusinessContent } from '../models/BusinessContent.js'
import { Review } from '../models/Review.js'
import { BusinessEnquiry } from '../models/BusinessEnquiry.js'
import { BadgeRequest } from '../models/BadgeRequest.js'
import { BusinessBadgeAudit } from '../models/BusinessBadgeAudit.js'
import { BusinessPlanUsage } from '../models/BusinessPlanUsage.js'
import { Website } from '../models/Website.js'
import { WebsiteDraft } from '../models/WebsiteDraft.js'
import { WebsiteVersion } from '../models/WebsiteVersion.js'
import { WebsiteDomain } from '../models/WebsiteDomain.js'
import { WebsiteValidation } from '../models/WebsiteValidation.js'
import { AIJob } from '../models/AIJob.js'
import { AIChangeSet } from '../models/AIChangeSet.js'
import { AIConversation } from '../models/AIConversation.js'
import { AIMessage } from '../models/AIMessage.js'
import { AIUsage } from '../models/AIUsage.js'
import { AiSiteMemory } from '../models/AiSiteMemory.js'
import { Analytics } from '../models/Analytics.js'
import { BusinessAnalytics } from '../models/analytics/BusinessAnalytics.model.js'
import { AnalyticsEvent } from '../models/analytics/AnalyticsEvent.model.js'
import { AnalyticsDaily } from '../models/analytics/AnalyticsDaily.model.js'
import { AnalyticsMonthly } from '../models/analytics/AnalyticsMonthly.model.js'
import { AnalyticsRealtime } from '../models/analytics/AnalyticsRealtime.model.js'

const APPLY = process.argv.includes('--apply')
const TARGET_SUB = /^wisemove\s*professionals$/i

function matchFilter() {
  return {
    $or: [{ subcategory: { $regex: TARGET_SUB } }, { category: { $regex: TARGET_SUB } }],
  }
}

async function cascadeDelete(businessIds, siteIds) {
  const idFilter = { businessId: { $in: businessIds } }
  const siteFilter = siteIds.length ? { siteId: { $in: siteIds } } : null

  const conversationIds = (
    await AIConversation.find(idFilter).select('_id').lean()
  ).map((d) => d._id)

  const results = {}
  const run = async (label, promise) => {
    const r = await promise
    results[label] = r?.deletedCount ?? 0
  }

  await run('BusinessContent', BusinessContent.deleteMany(idFilter))
  await run('Review', Review.deleteMany(idFilter))
  await run('BusinessEnquiry', BusinessEnquiry.deleteMany(idFilter))
  await run('BadgeRequest', BadgeRequest.deleteMany(idFilter))
  await run('BusinessBadgeAudit', BusinessBadgeAudit.deleteMany(idFilter))
  await run('BusinessPlanUsage', BusinessPlanUsage.deleteMany(idFilter))
  await run('WebsiteDraft', WebsiteDraft.deleteMany(idFilter))
  await run('WebsiteVersion', WebsiteVersion.deleteMany(idFilter))
  await run('WebsiteDomain', WebsiteDomain.deleteMany(idFilter))
  await run('WebsiteValidation', WebsiteValidation.deleteMany(idFilter))
  await run('Website', Website.deleteMany(idFilter))
  await run('AIJob', AIJob.deleteMany(idFilter))
  await run('AIChangeSet', AIChangeSet.deleteMany(idFilter))
  await run('AIUsage', AIUsage.deleteMany(idFilter))
  await run('Analytics', Analytics.deleteMany(idFilter))
  await run('BusinessAnalytics', BusinessAnalytics.deleteMany(idFilter))
  await run('AnalyticsEvent', AnalyticsEvent.deleteMany(idFilter))
  await run('AnalyticsDaily', AnalyticsDaily.deleteMany(idFilter))
  await run('AnalyticsMonthly', AnalyticsMonthly.deleteMany(idFilter))
  await run('AnalyticsRealtime', AnalyticsRealtime.deleteMany(idFilter))

  if (siteFilter) {
    await run('AiSiteMemory', AiSiteMemory.deleteMany(siteFilter))
    await run('AIMessage_bySite', AIMessage.deleteMany(siteFilter))
  }
  if (conversationIds.length) {
    await run(
      'AIMessage_byConversation',
      AIMessage.deleteMany({ conversationId: { $in: conversationIds } }),
    )
  }
  await run('AIMessage_byBusiness', AIMessage.deleteMany(idFilter))
  await run('AIConversation', AIConversation.deleteMany(idFilter))

  await run('Business', Business.deleteMany({ _id: { $in: businessIds } }))
  return results
}

async function main() {
  const uri = resolveMongoUri()
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 45_000,
    connectTimeoutMS: 45_000,
    family: 4,
    retryWrites: true,
  })
  console.log(`Connected to ${mongoose.connection.name} (${APPLY ? 'APPLY' : 'DRY-RUN'})`)

  const businesses = await Business.find(matchFilter())
    .select('name publicId category subcategory approvalStatus createdAt')
    .lean()

  console.log(`Matched ${businesses.length} listing(s):`)
  for (const b of businesses) {
    console.log(
      `  - ${b.publicId} | ${b.name} | ${b.category} / ${b.subcategory} | ${b.approvalStatus}`,
    )
  }

  if (!businesses.length) {
    console.log('Nothing to delete.')
    await mongoose.disconnect()
    return
  }

  if (!APPLY) {
    console.log('\nDry-run only. Re-run with --apply to delete these listings and related data.')
    await mongoose.disconnect()
    return
  }

  const businessIds = businesses.map((b) => b._id)
  const sites = await Website.find({ businessId: { $in: businessIds } }).select('_id').lean()
  const siteIds = sites.map((s) => s._id)

  const results = await cascadeDelete(businessIds, siteIds)
  console.log('\nDeleted counts:')
  console.log(JSON.stringify(results, null, 2))

  const remaining = await Business.countDocuments(matchFilter())
  console.log(`\nRemaining WiseMove Professionals listings: ${remaining}`)
  await mongoose.disconnect()
}

main().catch(async (err) => {
  console.error(err)
  try {
    await mongoose.disconnect()
  } catch {
    /* ignore */
  }
  process.exit(1)
})
