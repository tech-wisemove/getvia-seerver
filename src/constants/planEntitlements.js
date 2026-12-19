import { CATEGORY_TEMPLATE_IDS } from '../config/categoryTemplateCatalog.js'

/**
 * Every known template id (the original 21, then the 50 category templates).
 * All of them are available on every plan.
 */
export const ALL_TEMPLATE_IDS = [
  'template-one',
  'template-two',
  'template-three',
  'template-four',
  'template-five',
  'template-six',
  'template-seven',
  'template-eight',
  'template-nine',
  'template-ten',
  'template-eleven',
  'template-twelve',
  'template-thirteen',
  'template-fourteen',
  'template-fifteen',
  'template-sixteen',
  'template-seventeen',
  'template-eighteen',
  'template-nineteen',
  'template-twenty',
  'template-twenty-one',
  ...CATEGORY_TEMPLATE_IDS,
]

export const DEFAULT_FREE_ENTITLEMENTS = {
  galleryImageLimit: 5,
  templateCount: 2,
  aiPromptsPerMonth: 10,
  offerPostingPeriod: 'monthly',
  offerPostingLimit: 2,
  aiInsightsEnabled: false,
  aiBuilderEnabled: false,
}

export const OFFER_POSTING_PERIODS = ['daily', 'weekly', 'monthly']
