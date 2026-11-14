/**
 * Recreate Firebase Auth accounts in a NEW Firebase project from the users stored in MongoDB.
 *
 * Why: the original Firebase project (get-via) was lost. MongoDB is the only remaining source of users.
 *
 * Behaviour
 *  - Reads USER and BUSINESS_OWNER accounts from MongoDB (SUPER_ADMIN is skipped — it cannot use Firebase login).
 *  - Keeps each user's existing `firebaseUid` as the UID in the new project, so the server's
 *    FIREBASE_UID_MISMATCH check keeps passing. Users without a stored UID get their Mongo _id as UID;
 *    the server links them by email on first login.
 *  - Every account gets the same default password (IMPORT_DEFAULT_PASSWORD env var).
 *  - Idempotent: accounts whose UID or email already exist in the new project are skipped.
 *  - Dry run by default. Nothing is written unless --apply is passed.
 *
 * Usage (from server/):
 *   IMPORT_DEFAULT_PASSWORD='...' node scripts/import-users-to-firebase.mjs --key=./secrets/firebase-adminsdk.json
 *   IMPORT_DEFAULT_PASSWORD='...' node scripts/import-users-to-firebase.mjs --key=./secrets/firebase-adminsdk.json --apply
 *
 * Options
 *   --key=<path>        Service-account JSON of the NEW project (default ./secrets/firebase-adminsdk.json)
 *   --apply             Actually create the accounts
 *   --email=<address>   Only process this one user (useful for a first test)
 */
import '../bootstrap-env.js'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import admin from 'firebase-admin'
import { User } from '../models/user.model.js'

const SERVER_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const PLACEHOLDER_EMAIL_DOMAIN = '@firebase.getvia.app'
const OLD_PROJECT_ID = 'get-via'

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=')
    return [k, v.length ? v.join('=') : true]
  }),
)
const apply = Boolean(args.apply)
const onlyEmail = typeof args.email === 'string' ? args.email.trim().toLowerCase() : ''
const keyPath = path.resolve(SERVER_DIR, typeof args.key === 'string' ? args.key : './secrets/firebase-adminsdk.json')

const password = process.env.IMPORT_DEFAULT_PASSWORD || ''
if (password.length < 6) {
  console.error('Set IMPORT_DEFAULT_PASSWORD (min 6 chars) in the environment.')
  process.exit(1)
}

if (!existsSync(keyPath)) {
  console.error(`Service account file not found: ${keyPath}`)
  process.exit(1)
}
const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'))
if (serviceAccount.project_id === OLD_PROJECT_ID) {
  console.error(`Key at ${keyPath} belongs to the OLD project "${OLD_PROJECT_ID}". Use the new project's key.`)
  process.exit(1)
}
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) })
const auth = admin.auth()

const uri = process.env.MONGO_URI || process.env.MONGODB_URI
if (!uri) {
  console.error('No MONGO_URI / MONGODB_URI in server/.env')
  process.exit(1)
}

const isHttpUrl = (s) => /^https?:\/\/\S+$/i.test(String(s || ''))
const toE164 = (s) => {
  const v = String(s || '').replace(/[\s()-]/g, '')
  return /^\+[1-9]\d{6,14}$/.test(v) ? v : ''
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

console.log(`Target Firebase project: ${serviceAccount.project_id}`)
console.log(`Mode: ${apply ? 'APPLY (creating accounts)' : 'DRY RUN (no changes)'}\n`)

await mongoose.connect(uri)

const filter = { role: { $in: ['USER', 'BUSINESS_OWNER'] } }
if (onlyEmail) filter.email = onlyEmail
const users = await User.find(filter).select('email name role phone photoURL firebaseUid').lean()

const stats = { created: 0, exists: 0, skipped: 0, failed: 0 }
const failures = []

for (const u of users) {
  const email = String(u.email || '').toLowerCase().trim()
  const uid = u.firebaseUid || u._id.toString()
  const label = `${email} (${u.role}, uid=${uid}${u.firebaseUid ? '' : ' [new]'})`

  if (!email || email.endsWith(PLACEHOLDER_EMAIL_DOMAIN)) {
    stats.skipped++
    console.log(`SKIP   ${label} — no real email address`)
    continue
  }

  const record = { uid, email, emailVerified: true, password, disabled: false }
  if (u.name) record.displayName = String(u.name).slice(0, 256)
  if (isHttpUrl(u.photoURL)) record.photoURL = u.photoURL
  const phone = toE164(u.phone)
  if (phone) record.phoneNumber = phone

  if (!apply) {
    stats.created++
    console.log(`WOULD CREATE ${label}`)
    continue
  }

  let attempt = { ...record }
  let done = false
  for (let tries = 0; tries < 4 && !done; tries++) {
    try {
      await auth.createUser(attempt)
      stats.created++
      console.log(`CREATED ${label}`)
      done = true
    } catch (e) {
      const code = e?.code || ''
      if (code === 'auth/uid-already-exists' || code === 'auth/email-already-exists') {
        stats.exists++
        console.log(`EXISTS  ${label}`)
        done = true
        continue
      }
      if (code === 'auth/phone-number-already-exists' || code === 'auth/invalid-phone-number') {
        delete attempt.phoneNumber
        continue
      }
      if (code === 'auth/invalid-photo-url') {
        delete attempt.photoURL
        continue
      }
      if (code === 'auth/too-many-requests' || code === 'auth/quota-exceeded') {
        await sleep(2000 * (tries + 1))
        continue
      }
      stats.failed++
      failures.push({ email, code, message: e?.message })
      console.log(`FAILED  ${label} — ${code} ${e?.message || ''}`)
      done = true
    }
  }
  if (!done) {
    stats.failed++
    failures.push({ email, code: 'retries-exhausted' })
    console.log(`FAILED  ${label} — retries exhausted`)
  }
  await sleep(100) // stay well under Admin API rate limits
}

await mongoose.disconnect()

console.log('\nSummary')
console.log(`  ${apply ? 'created' : 'would create'}: ${stats.created}`)
if (apply) console.log(`  already existed: ${stats.exists}`)
console.log(`  skipped (no email): ${stats.skipped}`)
if (apply) console.log(`  failed: ${stats.failed}`)
if (failures.length) console.log(JSON.stringify(failures, null, 2))
process.exit(stats.failed ? 1 : 0)
