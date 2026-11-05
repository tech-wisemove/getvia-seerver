import { getBusinessDashboard } from '../services/analytics/analyticsQuery.service.js'
import { completeChatText, getProductOpenAiClient } from './ai/openaiChat.js'

const INSIGHTS_TEMPERATURE = 0.4

/**
 * Build actionable suggestions from analytics KPIs (requires aiInsightsEnabled on plan).
 */
export async function generateAnalyticsInsights(businessId, preset = 'last_30d') {
  getProductOpenAiClient() // fail fast with 503 before querying analytics
  const dashboard = await getBusinessDashboard(businessId, { preset })
  const kpis = dashboard?.kpis || {}
  const topSections = dashboard?.topSections || []
  const trend = dashboard?.trend || []

  const summary = {
    preset,
    profileViews: kpis.profileViews ?? 0,
    uniqueVisitors: kpis.uniqueVisitors ?? 0,
    whatsappClicks: kpis.whatsappClicks ?? 0,
    callClicks: kpis.callClicks ?? 0,
    saveClicks: kpis.saveClicks ?? 0,
    ctr: kpis.ctr ?? 0,
    topSections: topSections.slice(0, 5),
    trendPoints: trend.length,
  }

  const { text } = await completeChatText({
    system:
      'You are a local business growth advisor. Given analytics JSON, return 4-6 short bullet suggestions to improve the business profile. Focus on concrete actions (offers, gallery, CTAs, sections with low engagement). Plain text bullets only, one per line, no markdown.',
    user: `Analytics data:\n${JSON.stringify(summary, null, 2)}`,
    temperature: INSIGHTS_TEMPERATURE,
    operation: 'analytics_insights',
  })

  const suggestions = text
    .split('\n')
    .map((line) => line.replace(/^[-*•\d.)]+\s*/, '').trim())
    .filter(Boolean)

  return { suggestions, summary }
}
