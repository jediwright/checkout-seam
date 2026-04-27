/**
 * Volume discount calculation
 * Ported from DistinctiveFabric volume.php
 *
 * Tiers:
 *   $100–199:   $5 off
 *   $200–299:   $10 off
 *   $300–399:   $20 off
 *   $400–499:   $40 off
 *   $500–1999:  10% off
 *   $2000–4999: 15% off
 *   $5000+:     contact for quote (returns null discount)
 */

export function getVolumeDiscount(subtotal) {
  if (subtotal >= 5000) return { type: 'contact', amount: null, label: 'Contact for quote' }
  if (subtotal >= 2000) return { type: 'percent', rate: 0.15, amount: subtotal * 0.15, label: '15% off' }
  if (subtotal >= 500)  return { type: 'percent', rate: 0.10, amount: subtotal * 0.10, label: '10% off' }
  if (subtotal >= 400)  return { type: 'flat', amount: 40, label: '$40 off' }
  if (subtotal >= 300)  return { type: 'flat', amount: 20, label: '$20 off' }
  if (subtotal >= 200)  return { type: 'flat', amount: 10, label: '$10 off' }
  if (subtotal >= 100)  return { type: 'flat', amount: 5, label: '$5 off' }
  return null
}

export function applyVolumeDiscount(subtotal) {
  const discount = getVolumeDiscount(subtotal)
  if (!discount || discount.type === 'contact') return { subtotal, discount: 0, total: subtotal, discountInfo: discount }
  return {
    subtotal,
    discount: discount.amount,
    total: subtotal - discount.amount,
    discountInfo: discount,
  }
}

export function formatPrice(cents) {
  return '$' + Number(cents).toFixed(2)
}
