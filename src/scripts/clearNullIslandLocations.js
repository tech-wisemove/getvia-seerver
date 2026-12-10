/**
 * Clear businesses stuck at Null Island (0,0) from the Number(null)→0 bug.
 * Unsets `location` and `mapLocation` when coordinates are exactly 0,0.
 *
 * Dry run (default): node src/scripts/clearNullIslandLocations.js
 * Apply:             node src/scripts/clearNullIslandLocations.js --apply
 */
import mongoose from 'mongoose'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import { Business } from '../models/Business.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '../../.env') })

const apply = process.argv.includes('--apply')

function isNullIslandPoint(coordinates) {
  return (
    Array.isArray(coordinates) &&
    coordinates.length === 2 &&
    Number(coordinates[0]) === 0 &&
    Number(coordinates[1]) === 0
  )
}

function isNullIslandMapLocation(mapLocation) {
  if (!mapLocation || typeof mapLocation !== 'object') return false
  const lat = mapLocation.coordinates?.lat
  const lng = mapLocation.coordinates?.lng
  if (Number(lat) === 0 && Number(lng) === 0) return true
  return isNullIslandPoint(mapLocation.geoPoint?.coordinates)
}

async function main() {
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error('MONGODB_URI is not set')

  await mongoose.connect(uri)

  const filter = {
    $or: [
      { 'location.coordinates': [0, 0] },
      { 'mapLocation.coordinates.lat': 0, 'mapLocation.coordinates.lng': 0 },
      { 'mapLocation.geoPoint.coordinates': [0, 0] },
    ],
  }

  const hits = await Business.find(filter).select('publicId name location mapLocation').lean()
  console.log(`Found ${hits.length} business(es) with 0,0 coordinates.`)

  for (const b of hits) {
    const clearLocation = isNullIslandPoint(b.location?.coordinates)
    const clearMap = isNullIslandMapLocation(b.mapLocation)
    console.log(
      `- ${b.publicId || b._id} "${b.name || ''}"` +
        ` location=${clearLocation ? 'CLEAR' : 'keep'}` +
        ` mapLocation=${clearMap ? 'CLEAR' : 'keep'}`,
    )

    if (!apply) continue

    const unset = {}
    if (clearLocation) unset.location = 1
    if (clearMap) unset.mapLocation = 1
    if (Object.keys(unset).length) {
      await Business.updateOne({ _id: b._id }, { $unset: unset })
    }
  }

  if (!apply) {
    console.log('\nDry run only. Re-run with --apply to unset those fields.')
  } else {
    console.log(`\nDone. Cleared Null Island coords on ${hits.length} business(es).`)
  }

  await mongoose.disconnect()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
