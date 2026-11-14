import { Website, AIJob } from '../../models/aiBuilderModels.js'
import { assertAiBuilderEnabled } from '../../services/planEntitlements.service.js'
import { HttpError } from '../../middleware/errorHandler.js'

/**
 * Resolve businessId for AI builder routes, then enforce aiBuilderEnabled entitlement.
 * Accepts businessId from body/query, siteId/jobId from params, or ownedBusinessId on user.
 */
export async function requireAiBuilderEnabled(req, _res, next) {
  try {
    let businessId =
      req.body?.businessId || req.query?.businessId || req.user?.ownedBusinessId || null

    if (!businessId && req.params?.siteId) {
      const site = await Website.findById(req.params.siteId).select('businessId').lean()
      if (site?.businessId) businessId = String(site.businessId)
    }

    if (!businessId && req.params?.jobId) {
      const job = await AIJob.findById(req.params.jobId).select('businessId').lean()
      if (job?.businessId) businessId = String(job.businessId)
    }

    if (!businessId) {
      throw new HttpError(400, 'businessId is required to use Build with AI.', {
        code: 'AI_BUILDER_DISABLED',
        retryable: false,
        recoveryAction: 'UPGRADE_PLAN',
      })
    }

    await assertAiBuilderEnabled(businessId)
    next()
  } catch (e) {
    next(e)
  }
}
