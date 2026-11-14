/**
 * Pricing change (Nov 2026): CORE plan → ₹1499, free (₹0) plans deactivated.
 *
 * Usage: node src/scripts/migratePricing2026.js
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

  const core = await Plan.updateMany({ name: /^core/i }, { $set: { price: 1499 } })
  console.log(`CORE price → 1499: matched ${core.matchedCount}, modified ${core.modifiedCount}`)

  const free = await Plan.updateMany(
    { price: { $lte: 0 }, isActive: true },
    { $set: { isActive: false } },
  )
  console.log(`Free plans deactivated: ${free.modifiedCount}`)

  await mongoose.disconnect()
}

main().catch(async (err) => {
  console.error(err)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
