import { Business } from '../../models/Business.js'
import { validateCustomThemePatch } from '../../services/theme.service.js'
import { resolveActiveTemplateId } from '../../config/retiredTemplates.js'

export async function themeServicePut(businessId, websiteState) {
  const colors = websiteState?.theme?.colors
  const stateTemplateId = websiteState?.templateId
  if (!stateTemplateId || !colors || typeof colors !== 'object') return
  const business = await Business.findById(businessId)
  if (!business) return
  // An old draft may still name a retired template: publish onto its active replacement instead.
  const templateId = resolveActiveTemplateId(stateTemplateId, business.category)
  const { ok, sanitized } = validateCustomThemePatch(templateId, colors)
  if (!ok || !sanitized) return
  const cur =
    business.themeSettings && typeof business.themeSettings.toObject === 'function'
      ? business.themeSettings.toObject()
      : { ...(business.themeSettings || {}) }
  const presets = { ...(cur.themeColorPresets || {}) }
  const prev = presets[templateId] && typeof presets[templateId] === 'object' ? presets[templateId] : {}
  presets[templateId] = { ...prev, ...sanitized }
  business.set('themeSettings', {
    ...cur,
    template: templateId,
    themeColorPresets: presets,
  })
  business.markModified('themeSettings')
  await business.save()
}
