/**
 * Server-side copy of frontend/src/config/templateThemes.js — keep in sync.
 */

import { SEMANTIC_KEYS, SEMANTIC_SLOT_LABELS, categoryForSemanticKey } from './gvSemanticMeta.js'
import { SEMANTIC_PALETTES_BY_TEMPLATE } from './templatePalettes.js'
import { CATEGORY_TEMPLATE_CATALOG } from './categoryTemplateCatalog.js'

function buildTemplate(id, label) {
  const palette = SEMANTIC_PALETTES_BY_TEMPLATE[id]
  return {
    id,
    label,
    editableColors: SEMANTIC_KEYS.map((key) => ({
      key,
      label: SEMANTIC_SLOT_LABELS[key] || key,
      default: (palette && palette[key]) || '#FFFFFF',
      category: categoryForSemanticKey(key),
    })),
  }
}

export const TEMPLATE_THEMES = {
  'template-one': buildTemplate('template-one', 'Horizon'),
  'template-two': buildTemplate('template-two', 'Orchard'),
  'template-three': buildTemplate('template-three', 'Saffron'),
  'template-four': buildTemplate('template-four', 'Runway'),
  'template-five': buildTemplate('template-five', 'Keystone'),
  'template-six': buildTemplate('template-six', 'Hearth'),
  'template-seven': buildTemplate('template-seven', 'Feast'),
  'template-eight': buildTemplate('template-eight', 'Chrome'),
  'template-nine': buildTemplate('template-nine', 'Vital'),
  'template-ten': buildTemplate('template-ten', 'Meridian'),
  'template-eleven': buildTemplate('template-eleven', 'Craftsman'),
  'template-twelve': buildTemplate('template-twelve', 'Bloom'),
  'template-thirteen': buildTemplate('template-thirteen', 'Voyage'),
  'template-fourteen': buildTemplate('template-fourteen', 'Roast'),
  'template-fifteen': buildTemplate('template-fifteen', 'Wanderlust'),
  'template-sixteen': buildTemplate('template-sixteen', 'Kinetic'),
  'template-seventeen': buildTemplate('template-seventeen', 'Campus'),
  'template-eighteen': buildTemplate('template-eighteen', 'Soirée'),
  'template-nineteen': buildTemplate('template-nineteen', 'Atrium'),
  'template-twenty': buildTemplate('template-twenty', 'Serene'),
  'template-twenty-one': buildTemplate('template-twenty-one', 'Retreat'),
  ...Object.fromEntries(CATEGORY_TEMPLATE_CATALOG.map((t) => [t.id, buildTemplate(t.id, t.name)])),
}

export const DEFAULT_TEMPLATE_ID = 'template-one'

export function getTemplateThemeDefinition(templateId) {
  return TEMPLATE_THEMES[templateId] || TEMPLATE_THEMES[DEFAULT_TEMPLATE_ID]
}
