import test from 'node:test'
import assert from 'node:assert/strict'
import {
  discountPercent,
  normalizeServiceLinkedOffers,
  parsePriceAmount,
} from '../offerPricing.js'

test('parsePriceAmount accepts fixed amounts only', () => {
  assert.equal(parsePriceAmount('₹499'), 499)
  assert.equal(parsePriceAmount('Rs. 1,299'), 1299)
  assert.equal(parsePriceAmount('499/-'), 499)
  assert.equal(parsePriceAmount('$12.50'), 12.5)
  assert.equal(parsePriceAmount('From ₹999'), null)
  assert.equal(parsePriceAmount('Free'), null)
  assert.equal(parsePriceAmount(''), null)
  assert.equal(parsePriceAmount('0'), null)
})

test('discountPercent only for valid discounts', () => {
  assert.equal(discountPercent('₹500', '400'), 20)
  assert.equal(discountPercent('₹500', '500'), null)
  assert.equal(discountPercent('From ₹500', '400'), null)
})

const services = [
  { _id: 'svcA', title: 'Haircut', price: '₹500' },
  { _id: 'svcB', title: 'Facial', price: 'From ₹999' },
]

test('new linked offer snapshots service title and price', () => {
  const [o] = normalizeServiceLinkedOffers(
    [{ serviceId: 'svcA', priceOffer: '400', title: 'ignored', priceActual: '9999' }],
    { services },
  )
  assert.equal(o.title, 'Haircut')
  assert.equal(o.priceActual, '₹500')
})

test('existing linked offer keeps its price snapshot', () => {
  const changed = [{ _id: 'svcA', title: 'Haircut', price: '₹800' }]
  const [o] = normalizeServiceLinkedOffers([{ _id: 'o1', serviceId: 'svcA', priceOffer: '400' }], {
    services: changed,
    existingOffers: [{ _id: 'o1', serviceId: 'svcA', priceActual: '₹500' }],
  })
  assert.equal(o.priceActual, '₹500')
})

test('missing serviceId key carries over stored link', () => {
  const [o] = normalizeServiceLinkedOffers([{ _id: 'o1', priceOffer: '400' }], {
    services,
    existingOffers: [{ _id: 'o1', serviceId: 'svcA', priceActual: '₹500' }],
  })
  assert.equal(o.serviceId, 'svcA')
})

test('rejects invalid offers', () => {
  assert.throws(() => normalizeServiceLinkedOffers([{ serviceId: 'svcA', priceOffer: '500' }], { services }), /lower/)
  assert.throws(() => normalizeServiceLinkedOffers([{ serviceId: 'svcA', priceOffer: '0' }], { services }), /greater than zero/)
  assert.throws(() => normalizeServiceLinkedOffers([{ serviceId: 'svcB', priceOffer: '10' }], { services }), /no valid price/)
  assert.throws(() => normalizeServiceLinkedOffers([{ serviceId: 'nope', priceOffer: '10' }], { services }), /no longer exists/)
  assert.throws(
    () =>
      normalizeServiceLinkedOffers(
        [
          { serviceId: 'svcA', priceOffer: '10' },
          { serviceId: 'svcA', priceOffer: '20' },
        ],
        { services },
      ),
    /one offer/,
  )
})

test('legacy offers pass through untouched', () => {
  const legacy = { title: 'Old', description: 'd', priceOffer: 'Free', priceActual: '' }
  const [o] = normalizeServiceLinkedOffers([legacy], { services })
  assert.equal(o.priceOffer, 'Free')
  assert.equal(o.title, 'Old')
})
