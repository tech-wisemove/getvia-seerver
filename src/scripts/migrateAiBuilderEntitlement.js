/**
 * Gate Build with AI: CORE/FREE off, PRO/PREMIUM on.
 *
 * Usage: node src/scripts/migrateAiBuilderEntitlement.js
 */
import mongoose from 'mongoose'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import { Plan } from '../models/Plan.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../../.env') })

async function main() {
  await mongoose.connect(process.env.MONGODB_URI)

  const core = await Plan.updateMany(
    { name: /^core/i },
    { $set: { 'entitlements.aiBuilderEnabled': false } },
  )
  console.log(
    `CORE aiBuilderEnabled → false: matched ${core.matchedCount}, modified ${core.modifiedCount}`,
  )

  // Match "PRO", "Pro Plan", etc. — exclude names that also contain premium/core/free.
  const pro = await Plan.updateMany(
    {
      name: /\bpro\b/i,
      $and: [{ name: { $not: /premium/i } }, { name: { $not: /core/i } }, { name: { $not: /free/i } }],
    },
    {
      $set: { 'entitlements.aiBuilderEnabled': true },
      $addToSet: { features: 'Build with AI' },
    },
  )
  console.log(
    `PRO aiBuilderEnabled → true: matched ${pro.matchedCount}, modified ${pro.modifiedCount}`,
  )

  const premium = await Plan.updateMany(
    { name: /premium/i },
    {
      $set: { 'entitlements.aiBuilderEnabled': true },
      $addToSet: { features: 'Build with AI' },
    },
  )
  console.log(
    `PREMIUM aiBuilderEnabled → true: matched ${premium.matchedCount}, modified ${premium.modifiedCount}`,
  )

  await mongoose.disconnect()
}

main().catch(async (err) => {
  console.error(err)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
